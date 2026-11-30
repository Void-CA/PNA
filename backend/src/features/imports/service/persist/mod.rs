mod attendance;
mod grades;
mod imports;
mod mapping;
mod rows;

use std::collections::BTreeMap;
use std::path::Path;

use sqlx::SqlitePool;

use crate::app::error::AppResult;
use crate::app::time::now_ms;
use crate::domain::ClassMetadata;

use super::source::required;
use attendance::persist_attendance;
use grades::persist_grades;
use rows::{upsert_class_group, upsert_course, upsert_partial, upsert_period};

#[derive(Default)]
pub(super) struct ClassImport {
    pub(super) metadata: ClassMetadata,
    pub(super) partials: BTreeMap<i64, PartialImport>,
}

#[derive(Default)]
pub(super) struct PartialImport {
    pub(super) grades: Option<super::source::SourceFile>,
    pub(super) attendance: Option<super::source::SourceFile>,
}

pub(super) async fn persist_class(
    pool: &SqlitePool,
    app_data_dir: &Path,
    class: &ClassImport,
) -> AppResult<i64> {
    let period = required(&class.metadata.period, "periodo")?;
    let course_code = required(&class.metadata.course_code, "código de asignatura")?;
    let course_name = class.metadata.course_name.as_deref().unwrap_or(course_code);
    let group_label = required(&class.metadata.group_label, "grupo")?;
    let now = now_ms();

    let mut tx = pool.begin().await?;

    let period_id = upsert_period(&mut tx, period, now).await?;
    let course_id = upsert_course(&mut tx, course_code, course_name, now).await?;
    let class_group_id = upsert_class_group(
        &mut tx,
        period_id,
        course_id,
        group_label,
        class.metadata.year_label.as_deref(),
        class.metadata.program_label.as_deref(),
        now,
    )
    .await?;

    for (ordinal, partial) in &class.partials {
        let label = format!("Parcial {ordinal}");
        let partial_id = upsert_partial(&mut tx, class_group_id, *ordinal, &label, now).await?;

        if let Some(grades) = &partial.grades {
            persist_grades(
                &mut tx,
                app_data_dir,
                class_group_id,
                partial_id,
                grades,
                now,
            )
            .await?;
        }

        if let Some(attendance) = &partial.attendance {
            persist_attendance(
                &mut tx,
                app_data_dir,
                class_group_id,
                partial_id,
                attendance,
                now,
            )
            .await?;
        }
    }

    tx.commit().await?;
    Ok(class_group_id)
}
