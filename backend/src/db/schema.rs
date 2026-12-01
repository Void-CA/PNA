use magic_orm::schema::create_all;
use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::domain::carnet::{carnet_identity, carnet_segments};

use super::models::*;

pub async fn initialize(pool: &SqlitePool) -> AppResult<()> {
    // Las tablas y sus índices se declaran en `models.rs`; `create_all` los crea.
    let previous_version: i64 = sqlx::query_scalar("PRAGMA user_version")
        .fetch_one(pool)
        .await?;

    create_all::<_, AppModels>(pool).await?;
    ensure_columns(pool).await?;
    if previous_version < 7 {
        backfill_evaluation_kind(pool).await?;
    }
    migrate_student_identity(pool).await?;
    // El índice se crea después de la migración para que las bases existentes
    // ya tengan la columna `content_hash`.
    sqlx::query("CREATE INDEX IF NOT EXISTS ix_imports_content_hash ON imports(content_hash)")
        .execute(pool)
        .await?;
    sqlx::query("PRAGMA user_version = 7").execute(pool).await?;
    Ok(())
}

async fn ensure_columns(pool: &SqlitePool) -> AppResult<()> {
    ensure_columns_for(
        pool,
        "class_groups",
        &[
            ("pinned", "INTEGER NOT NULL DEFAULT 0"),
            ("archived_at", "INTEGER"),
            ("last_opened_at", "INTEGER"),
            ("open_count", "INTEGER NOT NULL DEFAULT 0"),
        ],
    )
    .await?;

    ensure_columns_for(pool, "imports", &[("content_hash", "TEXT")]).await?;

    ensure_columns_for(
        pool,
        "evaluations",
        &[("kind", "TEXT NOT NULL DEFAULT 'ordinary'")],
    )
    .await?;

    ensure_columns_for(pool, "students", &[("carnet_base", "TEXT")]).await?;

    ensure_columns_for(
        pool,
        "partials",
        &[
            ("status", "TEXT NOT NULL DEFAULT 'open'"),
            ("planned_total", "REAL"),
        ],
    )
    .await?;

    Ok(())
}

/// Migración única para bases anteriores a la identidad canónica del examen.
/// Los datos nuevos ya llegan clasificados desde el parser; esto solo evita
/// perder la convención histórica de nombres al abrir una base existente.
async fn backfill_evaluation_kind(pool: &SqlitePool) -> AppResult<()> {
    sqlx::query(
        "UPDATE evaluations SET kind = 'exam' \
         WHERE kind = 'ordinary' AND lower(name) LIKE '%examen%'",
    )
    .execute(pool)
    .await?;
    Ok(())
}

async fn ensure_columns_for(
    pool: &SqlitePool,
    table: &str,
    additions: &[(&str, &str)],
) -> AppResult<()> {
    let rows = sqlx::query(&format!("PRAGMA table_info({table})"))
        .fetch_all(pool)
        .await?;
    let existing: Vec<String> = rows
        .iter()
        .filter_map(|row| row.try_get::<String, _>("name").ok())
        .collect();

    for (name, definition) in additions {
        if !existing.iter().any(|column| column == name) {
            sqlx::query(&format!(
                "ALTER TABLE {table} ADD COLUMN {name} {definition}"
            ))
            .execute(pool)
            .await?;
        }
    }

    Ok(())
}

async fn migrate_student_identity(pool: &SqlitePool) -> AppResult<()> {
    backfill_carnet_base(pool).await?;
    dedupe_students(pool).await?;

    sqlx::query(
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_students_carnet_base ON students(carnet_base)",
    )
    .execute(pool)
    .await?;

    Ok(())
}

async fn backfill_carnet_base(pool: &SqlitePool) -> AppResult<()> {
    let rows = sqlx::query("SELECT id, carnet FROM students")
        .fetch_all(pool)
        .await?;

    for row in rows {
        let id: i64 = row.try_get("id")?;
        let carnet: String = row.try_get("carnet")?;
        let base = carnet_identity(&carnet);
        let base = if base.is_empty() { None } else { Some(base) };

        sqlx::query("UPDATE students SET carnet_base = ? WHERE id = ?")
            .bind(base)
            .bind(id)
            .execute(pool)
            .await?;
    }

    Ok(())
}

async fn dedupe_students(pool: &SqlitePool) -> AppResult<()> {
    let bases: Vec<String> = sqlx::query_scalar(
        "SELECT carnet_base FROM students \
         WHERE carnet_base IS NOT NULL \
         GROUP BY carnet_base HAVING COUNT(*) > 1",
    )
    .fetch_all(pool)
    .await?;

    for base in bases {
        let rows = sqlx::query("SELECT id, carnet, updated_at FROM students WHERE carnet_base = ?")
            .bind(&base)
            .fetch_all(pool)
            .await?;

        let mut candidates: Vec<(i64, String, i64)> = rows
            .iter()
            .map(|row| {
                Ok((
                    row.try_get::<i64, _>("id")?,
                    row.try_get::<String, _>("carnet")?,
                    row.try_get::<i64, _>("updated_at")?,
                ))
            })
            .collect::<AppResult<Vec<_>>>()?;

        candidates.sort_by(|left, right| {
            carnet_segments(&right.1)
                .cmp(&carnet_segments(&left.1))
                .then_with(|| right.2.cmp(&left.2))
                .then_with(|| right.0.cmp(&left.0))
        });

        let Some((canonical_id, canonical_carnet, canonical_updated)) = candidates.first() else {
            continue;
        };
        let canonical_id = *canonical_id;
        let mut best_carnet = canonical_carnet.clone();
        let mut best_updated = *canonical_updated;

        for (duplicate_id, duplicate_carnet, duplicate_updated) in candidates.iter().skip(1) {
            merge_student(pool, canonical_id, *duplicate_id).await?;

            if carnet_segments(duplicate_carnet) > carnet_segments(&best_carnet)
                || (carnet_segments(duplicate_carnet) == carnet_segments(&best_carnet)
                    && *duplicate_updated > best_updated)
            {
                best_carnet = duplicate_carnet.clone();
                best_updated = *duplicate_updated;
            }

            sqlx::query("DELETE FROM students WHERE id = ?")
                .bind(duplicate_id)
                .execute(pool)
                .await?;
        }

        sqlx::query("UPDATE students SET carnet = ?, carnet_base = ?, updated_at = ? WHERE id = ?")
            .bind(&best_carnet)
            .bind(&base)
            .bind(best_updated)
            .bind(canonical_id)
            .execute(pool)
            .await?;
    }

    Ok(())
}

async fn merge_student(pool: &SqlitePool, canonical_id: i64, duplicate_id: i64) -> AppResult<()> {
    let enrollments =
        sqlx::query("SELECT id, class_group_id FROM enrollments WHERE student_id = ?")
            .bind(duplicate_id)
            .fetch_all(pool)
            .await?;

    for enrollment in enrollments {
        let duplicate_enrollment_id: i64 = enrollment.try_get("id")?;
        let class_group_id: i64 = enrollment.try_get("class_group_id")?;

        let canonical_enrollment_id: Option<i64> = sqlx::query_scalar(
            "SELECT id FROM enrollments WHERE class_group_id = ? AND student_id = ? LIMIT 1",
        )
        .bind(class_group_id)
        .bind(canonical_id)
        .fetch_optional(pool)
        .await?;

        if let Some(canonical_enrollment_id) = canonical_enrollment_id {
            merge_enrollment(pool, canonical_enrollment_id, duplicate_enrollment_id).await?;
            delete_enrollment(pool, duplicate_enrollment_id).await?;
        } else {
            sqlx::query("UPDATE enrollments SET student_id = ? WHERE id = ?")
                .bind(canonical_id)
                .bind(duplicate_enrollment_id)
                .execute(pool)
                .await?;
        }
    }

    Ok(())
}

async fn merge_enrollment(
    pool: &SqlitePool,
    canonical_enrollment_id: i64,
    duplicate_enrollment_id: i64,
) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO attendance_records (enrollment_id, session_id, state) \
         SELECT ?, session_id, state FROM attendance_records \
         WHERE enrollment_id = ? AND true \
         ON CONFLICT(enrollment_id, session_id) DO UPDATE SET state = \
            CASE WHEN attendance_records.state = 'not_recorded' \
                 THEN excluded.state ELSE attendance_records.state END",
    )
    .bind(canonical_enrollment_id)
    .bind(duplicate_enrollment_id)
    .execute(pool)
    .await?;

    sqlx::query(
        "INSERT INTO grades \
         (enrollment_id, evaluation_id, status, numeric_value, obtained, total, label) \
         SELECT ?, evaluation_id, status, numeric_value, obtained, total, label FROM grades \
         WHERE enrollment_id = ? AND true \
         ON CONFLICT(enrollment_id, evaluation_id) DO NOTHING",
    )
    .bind(canonical_enrollment_id)
    .bind(duplicate_enrollment_id)
    .execute(pool)
    .await?;

    sqlx::query(
        "INSERT INTO partial_results \
         (enrollment_id, partial_id, acu, cec, exa, np, final_grade, official_attendance_pct) \
         SELECT ?, partial_id, acu, cec, exa, np, final_grade, official_attendance_pct \
         FROM partial_results WHERE enrollment_id = ? AND true \
         ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
            acu = COALESCE(partial_results.acu, excluded.acu), \
            cec = COALESCE(partial_results.cec, excluded.cec), \
            exa = COALESCE(partial_results.exa, excluded.exa), \
            np = COALESCE(partial_results.np, excluded.np), \
            final_grade = COALESCE(partial_results.final_grade, excluded.final_grade), \
            official_attendance_pct = COALESCE( \
                partial_results.official_attendance_pct, excluded.official_attendance_pct)",
    )
    .bind(canonical_enrollment_id)
    .bind(duplicate_enrollment_id)
    .execute(pool)
    .await?;

    Ok(())
}

async fn delete_enrollment(pool: &SqlitePool, enrollment_id: i64) -> AppResult<()> {
    sqlx::query("DELETE FROM grades WHERE enrollment_id = ?")
        .bind(enrollment_id)
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM attendance_records WHERE enrollment_id = ?")
        .bind(enrollment_id)
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM partial_results WHERE enrollment_id = ?")
        .bind(enrollment_id)
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM enrollments WHERE id = ?")
        .bind(enrollment_id)
        .execute(pool)
        .await?;
    Ok(())
}
