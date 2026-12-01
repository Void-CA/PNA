use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::domain::TOTAL_PARTIAL_POINTS;
use crate::features::classes::dto::PartialInfo;

pub async fn load_partials(pool: &SqlitePool, class_group_id: i64) -> AppResult<Vec<PartialInfo>> {
    let rows = sqlx::query(
        "SELECT pa.id, pa.ordinal, pa.label, pa.status, pa.planned_total, \
                (SELECT COUNT(*) FROM evaluations ev WHERE ev.partial_id = pa.id) AS evaluation_count, \
                (SELECT COUNT(*) FROM attendance_sessions s WHERE s.partial_id = pa.id) AS session_count, \
                (SELECT COUNT(*) FROM imports i WHERE i.partial_id = pa.id AND i.active = 1) AS import_count, \
                (SELECT MAX(i.imported_at) FROM imports i WHERE i.partial_id = pa.id AND i.active = 1) AS last_import_at \
         FROM partials pa \
         WHERE pa.class_group_id = ? ORDER BY pa.ordinal",
    )
    .bind(class_group_id)
    .fetch_all(pool)
    .await?;

    rows.iter()
        .map(|row| {
            let evaluation_count: i64 = row.try_get("evaluation_count")?;
            let session_count: i64 = row.try_get("session_count")?;
            Ok(PartialInfo {
                id: row.try_get("id")?,
                ordinal: row.try_get("ordinal")?,
                label: row.try_get("label")?,
                status: row.try_get("status")?,
                status_reason: None,
                planned_total: row.try_get("planned_total")?,
                expected_total: TOTAL_PARTIAL_POINTS,
                observed_total: None,
                pending_total: None,
                has_grades: evaluation_count > 0,
                has_applied_grades: false,
                has_attendance: session_count > 0,
                import_count: row.try_get("import_count")?,
                last_import_at: row.try_get("last_import_at")?,
            })
        })
        .collect()
}
