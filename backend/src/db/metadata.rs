use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::domain::ClassMetadata;

pub async fn metadata_for_class_group(
    pool: &SqlitePool,
    class_group_id: i64,
) -> AppResult<ClassMetadata> {
    load_metadata(
        pool,
        "SELECT p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label, cg.description_lines \
         FROM class_groups cg \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE cg.id = ?",
        class_group_id,
        "La clase no existe",
    )
    .await
}

pub async fn metadata_for_partial(pool: &SqlitePool, partial_id: i64) -> AppResult<ClassMetadata> {
    load_metadata(
        pool,
        "SELECT p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label, cg.description_lines \
         FROM partials pa \
         JOIN class_groups cg ON cg.id = pa.class_group_id \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE pa.id = ?",
        partial_id,
        "El parcial no existe",
    )
    .await
}

async fn load_metadata(
    pool: &SqlitePool,
    query: &str,
    id: i64,
    not_found: &str,
) -> AppResult<ClassMetadata> {
    let row = sqlx::query(query)
        .bind(id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::new("not_found", not_found))?;

    Ok(ClassMetadata {
        period: row.try_get("period")?,
        course_code: row.try_get("course_code")?,
        course_name: row.try_get("course_name")?,
        group_label: row.try_get("group_label")?,
        year_label: row.try_get("year_label")?,
        program_label: row.try_get("program_label")?,
        description_lines: row
            .try_get::<Option<String>, _>("description_lines")?
            .and_then(|raw| serde_json::from_str(&raw).ok())
            .unwrap_or_default(),
    })
}
