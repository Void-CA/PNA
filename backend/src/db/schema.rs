use magic_orm::schema::create_all;
use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::domain::carnet::{carnet_identity, carnet_segments};

use super::models::*;

const CURRENT_VERSION: i64 = 10;

#[derive(Clone, Copy)]
struct Migration {
    version: i64,
    name: &'static str,
    kind: MigrationKind,
}

#[derive(Clone, Copy)]
enum MigrationKind {
    StudentIdentity,
    EvaluationKind,
    SourceProvenance,
    PartialStatus,
    EnrollmentProgram,
}

const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 6,
        name: "student_identity",
        kind: MigrationKind::StudentIdentity,
    },
    Migration {
        version: 7,
        name: "evaluation_kind",
        kind: MigrationKind::EvaluationKind,
    },
    Migration {
        version: 8,
        name: "source_provenance",
        kind: MigrationKind::SourceProvenance,
    },
    Migration {
        version: 9,
        name: "partial_status",
        kind: MigrationKind::PartialStatus,
    },
    Migration {
        version: 10,
        name: "enrollment_program",
        kind: MigrationKind::EnrollmentProgram,
    },
];

pub async fn initialize(pool: &SqlitePool) -> AppResult<()> {
    // Las tablas y sus índices se declaran en `models.rs`; `create_all` los crea.
    let previous_version = current_version(pool).await?;

    create_all::<_, AppModels>(pool)
        .await
        .map_err(|error| AppError::from(error).with_operation("crear esquema"))?;
    ensure_columns(pool)
        .await
        .map_err(|error| error.with_operation("actualizar columnas"))?;
    run_migrations(pool, previous_version).await?;
    ensure_indexes(pool)
        .await
        .map_err(|error| error.with_operation("crear índices"))?;
    set_version(pool, CURRENT_VERSION)
        .await
        .map_err(|error| error.with_operation("actualizar versión del esquema"))?;
    Ok(())
}

async fn current_version(pool: &SqlitePool) -> AppResult<i64> {
    Ok(sqlx::query_scalar("PRAGMA user_version")
        .fetch_one(pool)
        .await?)
}

async fn set_version(pool: &SqlitePool, version: i64) -> AppResult<()> {
    sqlx::query(&format!("PRAGMA user_version = {version}"))
        .execute(pool)
        .await?;
    Ok(())
}

async fn run_migrations(pool: &SqlitePool, previous_version: i64) -> AppResult<()> {
    let mut version = previous_version;

    for migration in MIGRATIONS {
        if migration.version <= version {
            continue;
        }
        apply_migration(pool, migration.kind)
            .await
            .map_err(|error| error.with_operation(format!("migración {}", migration.name)))?;
        set_version(pool, migration.version).await?;
        version = migration.version;
    }

    Ok(())
}

async fn apply_migration(pool: &SqlitePool, kind: MigrationKind) -> AppResult<()> {
    match kind {
        MigrationKind::StudentIdentity => migrate_student_identity(pool).await,
        MigrationKind::EvaluationKind => backfill_evaluation_kind(pool).await,
        MigrationKind::SourceProvenance => backfill_source_provenance(pool).await,
        MigrationKind::PartialStatus => backfill_partial_status(pool).await,
        MigrationKind::EnrollmentProgram => backfill_enrollment_program(pool).await,
    }
}

async fn ensure_indexes(pool: &SqlitePool) -> AppResult<()> {
    // El índice se crea después de la migración para que las bases existentes
    // ya tengan la columna `content_hash`.
    sqlx::query("CREATE INDEX IF NOT EXISTS ix_imports_content_hash ON imports(content_hash)")
        .execute(pool)
        .await?;
    sqlx::query(
        "CREATE UNIQUE INDEX IF NOT EXISTS ux_imports_active_source \
         ON imports(partial_id, kind) WHERE active = 1",
    )
    .execute(pool)
    .await?;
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

    ensure_columns_for(
        pool,
        "imports",
        &[
            ("content_hash", "TEXT"),
            ("active", "INTEGER NOT NULL DEFAULT 1"),
            ("superseded_at", "INTEGER"),
            ("source_modified_at", "INTEGER"),
        ],
    )
    .await?;

    ensure_columns_for(
        pool,
        "evaluations",
        &[
            ("kind", "TEXT NOT NULL DEFAULT 'ordinary'"),
            ("import_id", "INTEGER"),
        ],
    )
    .await?;

    ensure_columns_for(pool, "attendance_sessions", &[("import_id", "INTEGER")]).await?;

    ensure_columns_for(
        pool,
        "partial_results",
        &[
            ("official_np", "REAL"),
            ("computed_np", "REAL"),
            ("np_source", "TEXT"),
            ("final_source", "TEXT"),
            ("grades_import_id", "INTEGER"),
            ("attendance_import_id", "INTEGER"),
        ],
    )
    .await?;

    ensure_columns_for(
        pool,
        "class_groups",
        &[("description_lines", "TEXT")],
    )
    .await?;

    ensure_columns_for(pool, "enrollments", &[("program", "TEXT")]).await?;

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

/// Migración de procedencia para bases anteriores al versionado de fuentes.
/// Es conservadora: marca todas las importaciones existentes como activas y
/// vincula el roster completo de la clase a cada fuente. Las reimportaciones
/// nuevas ya construyen vínculos exactos.
async fn backfill_source_provenance(pool: &SqlitePool) -> AppResult<()> {
    // Si una base antigua tuviera más de una fila activa para la misma fuente,
    // se conserva la más reciente y el resto pasa a historial.
    sqlx::query(
        "UPDATE imports SET active = 0, superseded_at = COALESCE(superseded_at, imported_at) \
         WHERE active = 1 AND id NOT IN ( \
            SELECT MAX(id) FROM imports WHERE active = 1 GROUP BY partial_id, kind \
         )",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "INSERT OR IGNORE INTO enrollment_sources (enrollment_id, import_id, created_at) \
         SELECT e.id, i.id, 0 \
         FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         JOIN enrollments e ON e.class_group_id = pa.class_group_id \
         WHERE i.active = 1",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "UPDATE evaluations SET import_id = ( \
            SELECT i.id FROM imports i \
            WHERE i.active = 1 AND i.partial_id = evaluations.partial_id \
              AND i.kind = 'grades' LIMIT 1 \
         ) WHERE import_id IS NULL",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "UPDATE attendance_sessions SET import_id = ( \
            SELECT i.id FROM imports i \
            WHERE i.active = 1 AND i.partial_id = attendance_sessions.partial_id \
              AND i.kind = 'attendance' LIMIT 1 \
         ) WHERE import_id IS NULL",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "UPDATE partial_results SET grades_import_id = ( \
            SELECT i.id FROM imports i \
            WHERE i.active = 1 AND i.partial_id = partial_results.partial_id \
              AND i.kind = 'grades' LIMIT 1 \
         ) WHERE acu IS NOT NULL OR cec IS NOT NULL OR exa IS NOT NULL \
                 OR np IS NOT NULL OR final_grade IS NOT NULL",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "UPDATE partial_results SET attendance_import_id = ( \
            SELECT i.id FROM imports i \
            WHERE i.active = 1 AND i.partial_id = partial_results.partial_id \
              AND i.kind = 'attendance' LIMIT 1 \
         ) WHERE official_attendance_pct IS NOT NULL",
    )
    .execute(pool)
    .await?;

    // Datos legacy: no había distinción entre NP oficial y calculada. Se
    // conserva el valor autoritativo y se marca como legacy para no fingir
    // una procedencia que el archivo no permitía conocer.
    sqlx::query(
        "UPDATE partial_results \
         SET official_np = np, np_source = 'legacy' \
         WHERE np IS NOT NULL AND official_np IS NULL AND np_source IS NULL",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "UPDATE partial_results SET final_source = 'official' \
         WHERE final_grade IS NOT NULL AND final_source IS NULL",
    )
    .execute(pool)
    .await?;

    Ok(())
}

/// Migración única: persiste el estado de cierre que antes se recalculaba en
/// cada consulta. A partir de aquí `partials.status` es la autoridad de lectura.
async fn backfill_partial_status(pool: &SqlitePool) -> AppResult<()> {
    sqlx::query("UPDATE partials SET planned_total = 100 WHERE planned_total IS NULL")
        .execute(pool)
        .await?;

    sqlx::query(
        "UPDATE partials SET status = CASE WHEN \
            EXISTS ( \
                SELECT 1 FROM aggregate_columns ac \
                JOIN partial_results pr ON pr.partial_id = ac.partial_id \
                WHERE ac.partial_id = partials.id AND ac.kind = 'exa' \
                  AND (ac.weight_percent IS NULL OR ac.weight_percent > 0) \
                  AND pr.exa > 0 \
            ) OR EXISTS ( \
                SELECT 1 FROM evaluations ev \
                JOIN grades g ON g.evaluation_id = ev.id \
                WHERE ev.partial_id = partials.id AND ev.kind = 'exam' \
                  AND COALESCE(g.numeric_value, g.obtained) > 0 \
            ) THEN 'closed' ELSE 'open' END",
    )
    .execute(pool)
    .await?;

    Ok(())
}

/// Migración de completitud: el programa por estudiante antes se descartaba y
/// se reemplazaba por el programa del curso al leer.
async fn backfill_enrollment_program(pool: &SqlitePool) -> AppResult<()> {
    sqlx::query(
        "UPDATE enrollments SET program = ( \
            SELECT cg.program_label FROM class_groups cg \
            WHERE cg.id = enrollments.class_group_id \
         ) WHERE program IS NULL",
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
        "INSERT OR IGNORE INTO enrollment_sources (enrollment_id, import_id, created_at) \
         SELECT ?, import_id, created_at FROM enrollment_sources WHERE enrollment_id = ?",
    )
    .bind(canonical_enrollment_id)
    .bind(duplicate_enrollment_id)
    .execute(pool)
    .await?;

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
         (enrollment_id, partial_id, acu, cec, exa, np, official_np, computed_np, np_source, \
          final_grade, final_source, official_attendance_pct, grades_import_id, attendance_import_id) \
         SELECT ?, partial_id, acu, cec, exa, np, official_np, computed_np, np_source, \
                final_grade, final_source, official_attendance_pct, grades_import_id, attendance_import_id \
         FROM partial_results WHERE enrollment_id = ? AND true \
         ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
            acu = COALESCE(partial_results.acu, excluded.acu), \
            cec = COALESCE(partial_results.cec, excluded.cec), \
            exa = COALESCE(partial_results.exa, excluded.exa), \
            np = COALESCE(partial_results.np, excluded.np), \
            official_np = COALESCE(partial_results.official_np, excluded.official_np), \
            computed_np = COALESCE(partial_results.computed_np, excluded.computed_np), \
            np_source = COALESCE(partial_results.np_source, excluded.np_source), \
            final_grade = COALESCE(partial_results.final_grade, excluded.final_grade), \
            final_source = COALESCE(partial_results.final_source, excluded.final_source), \
            official_attendance_pct = COALESCE( \
                partial_results.official_attendance_pct, excluded.official_attendance_pct), \
            grades_import_id = COALESCE(partial_results.grades_import_id, excluded.grades_import_id), \
            attendance_import_id = COALESCE( \
                partial_results.attendance_import_id, excluded.attendance_import_id)",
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
    sqlx::query("DELETE FROM enrollment_sources WHERE enrollment_id = ?")
        .bind(enrollment_id)
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM enrollments WHERE id = ?")
        .bind(enrollment_id)
        .execute(pool)
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_are_ordered_and_end_at_the_current_version() {
        assert!(!MIGRATIONS.is_empty());
        let mut previous = 0;
        for migration in MIGRATIONS {
            assert!(
                migration.version > previous,
                "las migraciones deben ser estrictamente crecientes"
            );
            assert!(!migration.name.is_empty());
            previous = migration.version;
        }
        assert_eq!(previous, CURRENT_VERSION);
    }
}
