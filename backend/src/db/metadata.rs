use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::domain::ClassMetadata;

pub async fn metadata_for_class_group(
    pool: &SqlitePool,
    class_group_id: i64,
) -> AppResult<ClassMetadata> {
    let row = sqlx::query(
        "SELECT p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label \
         FROM class_groups cg \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE cg.id = ?",
    )
    .bind(class_group_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::new("not_found", "La clase no existe"))?;

    Ok(ClassMetadata {
        period: row.try_get("period")?,
        course_code: row.try_get("course_code")?,
        course_name: row.try_get("course_name")?,
        group_label: row.try_get("group_label")?,
        year_label: row.try_get("year_label")?,
        program_label: row.try_get("program_label")?,
        description_lines: Vec::new(),
    })
}

pub async fn metadata_for_partial(pool: &SqlitePool, partial_id: i64) -> AppResult<ClassMetadata> {
    let row = sqlx::query(
        "SELECT p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label \
         FROM partials pa \
         JOIN class_groups cg ON cg.id = pa.class_group_id \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE pa.id = ?",
    )
    .bind(partial_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::new("not_found", "El parcial no existe"))?;

    Ok(ClassMetadata {
        period: row.try_get("period")?,
        course_code: row.try_get("course_code")?,
        course_name: row.try_get("course_name")?,
        group_label: row.try_get("group_label")?,
        year_label: row.try_get("year_label")?,
        program_label: row.try_get("program_label")?,
        description_lines: Vec::new(),
    })
}
