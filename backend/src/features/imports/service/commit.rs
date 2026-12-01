use std::collections::BTreeMap;
use std::path::Path;

use sqlx::SqlitePool;

use crate::app::error::{AppError, AppResult};
use crate::domain::{CourseAnalysis, SheetKind};
use crate::features::classes::queries::class_detail::load_course;
use crate::features::imports::dto::{
    ClassImportFailure, CommitImportInput, ImportResult, ImportedCourse,
};

use super::persist::{ClassImport, persist_class, prepare_class_storage};
use super::source::{SourceFile, merge_metadata, read_source};

pub async fn commit_import(
    pool: &SqlitePool,
    app_data_dir: &Path,
    input: CommitImportInput,
) -> AppResult<ImportResult> {
    if input.files.is_empty() {
        return Err(AppError::new(
            "empty_import",
            "No se seleccionaron archivos",
        ));
    }

    let mut classes: BTreeMap<String, ClassImport> = BTreeMap::new();

    for assignment in &input.files {
        if !matches!(assignment.partial_ordinal, 1 | 2) {
            return Err(AppError::new(
                "invalid_partial",
                "El parcial debe ser 1 o 2",
            ));
        }

        let source = read_source(&assignment.path)?;
        let key = source.metadata().variant_key();
        let metadata = source.metadata().clone();

        let class = classes.entry(key).or_insert_with(|| ClassImport {
            metadata: metadata.clone(),
            partials: BTreeMap::new(),
        });
        merge_metadata(&mut class.metadata, &metadata);

        let partial = class
            .partials
            .entry(assignment.partial_ordinal)
            .or_default();

        match source.kind() {
            SheetKind::Grades => {
                if partial.grades.is_some() {
                    return Err(AppError::new(
                        "duplicate_kind",
                        format!(
                            "Hay más de una versión de notas para {} / parcial {}. Deja una sola.",
                            source
                                .metadata()
                                .course_name
                                .as_deref()
                                .unwrap_or("la clase"),
                            assignment.partial_ordinal
                        ),
                    ));
                }
                partial.grades_allow_older = assignment.allow_older;
                partial.grades = Some(source);
            }
            SheetKind::Attendance => {
                if partial.attendance.is_some() {
                    return Err(AppError::new(
                        "duplicate_kind",
                        format!(
                            "Hay más de una versión de asistencia para {} / parcial {}. Deja una sola.",
                            source
                                .metadata()
                                .course_name
                                .as_deref()
                                .unwrap_or("la clase"),
                            assignment.partial_ordinal
                        ),
                    ));
                }
                partial.attendance_allow_older = assignment.allow_older;
                partial.attendance = Some(source);
            }
        }
    }

    if !input.persist {
        let mut courses = Vec::new();
        for class in classes.values() {
            let partial1 = class.partials.get(&1);
            let partial2 = class.partials.get(&2);

            let course = CourseAnalysis::build(
                partial1
                    .and_then(|partial| partial.grades.as_ref())
                    .and_then(SourceFile::gradebook),
                partial2
                    .and_then(|partial| partial.grades.as_ref())
                    .and_then(SourceFile::gradebook),
                partial1
                    .and_then(|partial| partial.attendance.as_ref())
                    .and_then(SourceFile::attendance),
                partial2
                    .and_then(|partial| partial.attendance.as_ref())
                    .and_then(SourceFile::attendance),
            );

            courses.push(ImportedCourse {
                class_group_id: None,
                metadata: class.metadata.clone(),
                course,
            });
        }

        return Ok(ImportResult {
            persisted: false,
            courses,
            failures: Vec::new(),
        });
    }

    let mut courses = Vec::new();
    let mut failures = Vec::new();

    for class in classes.values_mut() {
        if let Err(error) = prepare_class_storage(app_data_dir, class) {
            failures.push(ClassImportFailure {
                metadata: class.metadata.clone(),
                code: error.code,
                message: error.message,
            });
            continue;
        }

        match persist_class(pool, class).await {
            Ok(class_group_id) => match load_course(pool, class_group_id).await {
                Ok(detail) => courses.push(ImportedCourse {
                    class_group_id: Some(class_group_id),
                    metadata: detail.metadata.clone(),
                    course: detail.course,
                }),
                Err(error) => failures.push(ClassImportFailure {
                    metadata: class.metadata.clone(),
                    code: error.code,
                    message: error.message,
                }),
            },
            Err(error) => failures.push(ClassImportFailure {
                metadata: class.metadata.clone(),
                code: error.code,
                message: error.message,
            }),
        }
    }

    Ok(ImportResult {
        persisted: !courses.is_empty(),
        courses,
        failures,
    })
}
