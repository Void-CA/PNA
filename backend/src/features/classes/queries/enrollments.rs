use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;

#[derive(Debug, Clone)]
pub(crate) struct EnrollmentRow {
    pub(crate) enrollment_id: i64,
    pub(crate) carnet: String,
    pub(crate) name: String,
    pub(crate) email: Option<String>,
    pub(crate) program: Option<String>,
}

pub(crate) async fn load_enrollments(
    pool: &SqlitePool,
    partial_id: i64,
) -> AppResult<Vec<EnrollmentRow>> {
    let rows = sqlx::query(
        "SELECT e.id AS enrollment_id, s.carnet, s.name, s.email, e.program \
         FROM enrollments e \
         JOIN students s ON s.id = e.student_id \
         WHERE e.class_group_id = (SELECT class_group_id FROM partials WHERE id = ?) \
         ORDER BY s.name",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    rows.iter()
        .map(|row| {
            Ok(EnrollmentRow {
                enrollment_id: row.try_get("enrollment_id")?,
                carnet: row.try_get("carnet")?,
                name: row.try_get("name")?,
                email: row.try_get("email")?,
                program: row.try_get("program")?,
            })
        })
        .collect()
}
