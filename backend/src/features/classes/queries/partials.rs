use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::features::classes::dto::PartialInfo;

pub async fn load_partials(pool: &SqlitePool, class_group_id: i64) -> AppResult<Vec<PartialInfo>> {
    let rows = sqlx::query(
        "SELECT pa.id, pa.ordinal, pa.label, pa.status, pa.planned_total, \
                (SELECT COUNT(*) FROM evaluations ev WHERE ev.partial_id = pa.id) AS evaluation_count, \
                (SELECT COUNT(*) FROM attendance_sessions s WHERE s.partial_id = pa.id) AS session_count, \
                (SELECT COUNT(*) FROM imports i WHERE i.partial_id = pa.id) AS import_count, \
                (SELECT MAX(i.imported_at) FROM imports i WHERE i.partial_id = pa.id) AS last_import_at \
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
                planned_total: row.try_get("planned_total")?,
                has_grades: evaluation_count > 0,
                has_attendance: session_count > 0,
                import_count: row.try_get("import_count")?,
                last_import_at: row.try_get("last_import_at")?,
            })
        })
        .collect()
}

/// Actualiza el estado y el total planificado de un parcial.
///
/// `planned_total` es opcional: `None` significa que el docente no declaró un
/// total y, por tanto, PNA no puede calcular puntos pendientes.
pub async fn update_partial_settings(
    pool: &SqlitePool,
    partial_id: i64,
    status: &str,
    planned_total: Option<f64>,
) -> AppResult<()> {
    if !matches!(status, "open" | "closed") {
        return Err(AppError::new(
            "invalid_status",
            "El estado del parcial debe ser 'open' o 'closed'.",
        ));
    }

    if let Some(total) = planned_total
        && (!total.is_finite() || total <= 0.0)
    {
        return Err(AppError::new(
            "invalid_planned_total",
            "El total planificado debe ser un número positivo.",
        ));
    }

    let result = sqlx::query("UPDATE partials SET status = ?, planned_total = ? WHERE id = ?")
        .bind(status)
        .bind(planned_total)
        .bind(partial_id)
        .execute(pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::new(
            "not_found",
            "El parcial no existe.",
        ));
    }

    Ok(())
}
