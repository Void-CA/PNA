use std::fs;
use std::path::Path;

use crate::app::error::{AppError, AppResult};
use crate::domain::ClassMetadata;

use super::SourceFile;

impl SourceFile {
    pub(crate) fn prepare_storage(&mut self, app_data_dir: &Path) -> AppResult<()> {
        if self.stored_path.is_none() {
            self.stored_path = Some(copy_source_file(app_data_dir, self)?);
        }
        Ok(())
    }
}

pub(crate) fn copy_source_file(app_data_dir: &Path, source: &SourceFile) -> AppResult<String> {
    let imports_dir = app_data_dir.join("imports");
    fs::create_dir_all(&imports_dir)?;

    let extension = Path::new(&source.file_name)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("xls");
    let destination = imports_dir.join(format!("{}.{}", source.file_hash, extension));

    if !destination.exists() {
        fs::copy(&source.path, &destination)
            .map_err(|error| {
                AppError::from(error)
                    .with_file(&source.file_name)
                    .with_operation("guardar copia del archivo importado")
            })?;
    }

    Ok(destination.to_string_lossy().to_string())
}

pub(crate) fn merge_metadata(target: &mut ClassMetadata, source: &ClassMetadata) {
    if target.period.is_none() {
        target.period = source.period.clone();
    }
    if target.course_code.is_none() {
        target.course_code = source.course_code.clone();
    }
    if target.course_name.is_none() {
        target.course_name = source.course_name.clone();
    }
    if target.group_label.is_none() {
        target.group_label = source.group_label.clone();
    }
    if target.year_label.is_none() {
        target.year_label = source.year_label.clone();
    }
    if target.program_label.is_none() {
        target.program_label = source.program_label.clone();
    }
    if target.description_lines.is_empty() {
        target.description_lines = source.description_lines.clone();
    }
}

pub(crate) fn required<'a>(value: &'a Option<String>, field: &str) -> AppResult<&'a str> {
    value
        .as_deref()
        .ok_or_else(|| AppError::new("missing_metadata", format!("Falta el {field}")))
}
