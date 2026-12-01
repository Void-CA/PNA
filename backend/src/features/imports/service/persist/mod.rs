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
    pub(super) grades_allow_older: bool,
    pub(super) attendance_allow_older: bool,
}

/// Copia los archivos antes de abrir la transacción. La copia es idempotente
/// porque el destino se deriva de `file_hash`; si la transacción falla, el
/// archivo queda huérfano pero no bloquea ni corrompe la base.
pub(super) fn prepare_class_storage(
    app_data_dir: &Path,
    class: &mut ClassImport,
) -> AppResult<()> {
    for partial in class.partials.values_mut() {
        if let Some(source) = partial.grades.as_mut() {
            source.prepare_storage(app_data_dir)?;
        }
        if let Some(source) = partial.attendance.as_mut() {
            source.prepare_storage(app_data_dir)?;
        }
    }
    Ok(())
}

pub(super) async fn persist_class(
    pool: &SqlitePool,
    class: &ClassImport,
) -> AppResult<i64> {
    let period = required(&class.metadata.period, "periodo")?;
    let course_code = required(&class.metadata.course_code, "código de asignatura")?;
    let course_name = class.metadata.course_name.as_deref().unwrap_or(course_code);
    let group_label = required(&class.metadata.group_label, "grupo")?;
    let description_lines =
        serde_json::to_string(&class.metadata.description_lines).ok();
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
        description_lines.as_deref(),
        now,
    )
    .await?;

    for (ordinal, partial) in &class.partials {
        let label = format!("Parcial {ordinal}");
        let partial_id = upsert_partial(&mut tx, class_group_id, *ordinal, &label, now).await?;

        if let Some(grades) = &partial.grades {
            persist_grades(
                &mut tx,
                class_group_id,
                partial_id,
                grades,
                partial.grades_allow_older,
                now,
            )
            .await?;
        }

        if let Some(attendance) = &partial.attendance {
            persist_attendance(
                &mut tx,
                class_group_id,
                partial_id,
                attendance,
                partial.attendance_allow_older,
                now,
            )
            .await?;
        }
    }

    reconcile_class_roster(&mut tx, class_group_id).await?;
    tx.commit().await?;
    Ok(class_group_id)
}

async fn reconcile_class_roster(
    conn: &mut sqlx::SqliteConnection,
    class_group_id: i64,
) -> AppResult<()> {
    let orphan_enrollments: Vec<i64> = sqlx::query_scalar(
        "SELECT e.id FROM enrollments e \
         WHERE e.class_group_id = ? \
           AND NOT EXISTS (SELECT 1 FROM enrollment_sources es WHERE es.enrollment_id = e.id)",
    )
    .bind(class_group_id)
    .fetch_all(&mut *conn)
    .await?;

    for enrollment_id in orphan_enrollments {
        sqlx::query("DELETE FROM grades WHERE enrollment_id = ?")
            .bind(enrollment_id)
            .execute(&mut *conn)
            .await?;
        sqlx::query("DELETE FROM attendance_records WHERE enrollment_id = ?")
            .bind(enrollment_id)
            .execute(&mut *conn)
            .await?;
        sqlx::query("DELETE FROM partial_results WHERE enrollment_id = ?")
            .bind(enrollment_id)
            .execute(&mut *conn)
            .await?;
        sqlx::query("DELETE FROM enrollment_sources WHERE enrollment_id = ?")
            .bind(enrollment_id)
            .execute(&mut *conn)
            .await?;
        sqlx::query("DELETE FROM enrollments WHERE id = ?")
            .bind(enrollment_id)
            .execute(&mut *conn)
            .await?;
    }

    sqlx::query(
        "DELETE FROM partial_results \
         WHERE partial_id IN (SELECT id FROM partials WHERE class_group_id = ?) \
           AND grades_import_id IS NULL AND attendance_import_id IS NULL",
    )
    .bind(class_group_id)
    .execute(&mut *conn)
    .await?;

    Ok(())
}
