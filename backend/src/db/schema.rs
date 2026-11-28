use magic_orm::schema::create_all;
use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;

use super::models::*;

pub async fn initialize(pool: &SqlitePool) -> AppResult<()> {
    create_all::<_, AppModels>(pool).await?;
    ensure_columns(pool).await?;
    ensure_indexes(pool).await?;
    sqlx::query("PRAGMA user_version = 3").execute(pool).await?;
    Ok(())
}

async fn ensure_columns(pool: &SqlitePool) -> AppResult<()> {
    let rows = sqlx::query("PRAGMA table_info(class_groups)")
        .fetch_all(pool)
        .await?;
    let existing: Vec<String> = rows
        .iter()
        .filter_map(|row| row.try_get::<String, _>("name").ok())
        .collect();

    let additions = [
        ("pinned", "INTEGER NOT NULL DEFAULT 0"),
        ("archived_at", "INTEGER"),
        ("last_opened_at", "INTEGER"),
        ("open_count", "INTEGER NOT NULL DEFAULT 0"),
    ];

    for (name, definition) in additions {
        if !existing.iter().any(|column| column == name) {
            sqlx::query(&format!(
                "ALTER TABLE class_groups ADD COLUMN {name} {definition}"
            ))
            .execute(pool)
            .await?;
        }
    }

    Ok(())
}

async fn ensure_indexes(pool: &SqlitePool) -> AppResult<()> {
    let statements = [
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_periods_code ON periods(code)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_courses_code ON courses(code)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_class_groups_identity \
         ON class_groups(period_id, course_id, group_label)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_students_carnet ON students(carnet)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_enrollments_identity \
         ON enrollments(class_group_id, student_id)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_partials_identity \
         ON partials(class_group_id, ordinal)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_evaluations_identity \
         ON evaluations(partial_id, name)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_aggregate_columns_identity \
         ON aggregate_columns(partial_id, name)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_grades_identity \
         ON grades(enrollment_id, evaluation_id)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_attendance_sessions_identity \
         ON attendance_sessions(partial_id, session_date)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_attendance_records_identity \
         ON attendance_records(enrollment_id, session_id)",
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_partial_results_identity \
         ON partial_results(enrollment_id, partial_id)",
        "CREATE INDEX IF NOT EXISTS ix_imports_hash ON imports(file_hash)",
        "CREATE INDEX IF NOT EXISTS ix_imports_partial ON imports(partial_id)",
    ];

    for statement in statements {
        sqlx::query(statement).execute(pool).await?;
    }

    Ok(())
}
