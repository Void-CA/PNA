use std::collections::BTreeSet;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};

use magic_orm::sqlite::Sqlite;
use pna_lib::db::schema;
use pna_lib::domain::{DataStatus, PartialStatus, ProjectionStatus};
use pna_lib::features::classes::lifecycle as classes;
use pna_lib::features::attendance::read::load_attendance;
use pna_lib::features::classes::queries::class_detail::load_course;
use pna_lib::features::classes::queries::class_list::load_class_list;
use pna_lib::features::classes::queries::gradebook::load_gradebook;
use pna_lib::features::imports::dto::{CommitImportInput, ImportAssignment};
use pna_lib::features::imports::service as import;

fn fixture(name: &str) -> String {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("tests")
        .join("fixtures")
        .join(name)
        .to_string_lossy()
        .to_string()
}

fn assignments() -> Vec<ImportAssignment> {
    vec![
        ImportAssignment {
            path: fixture("grades_p1_estructuras.xls"),
            partial_ordinal: 1,
            allow_older: false,
        },
        ImportAssignment {
            path: fixture("attendance_p1_estructuras.xls"),
            partial_ordinal: 1,
            allow_older: false,
        },
        ImportAssignment {
            path: fixture("grades_p2_estructuras.xls"),
            partial_ordinal: 2,
            allow_older: false,
        },
        ImportAssignment {
            path: fixture("attendance_p2_estructuras.xls"),
            partial_ordinal: 2,
            allow_older: false,
        },
    ]
}

fn temp_dir() -> PathBuf {
    let dir = std::env::temp_dir().join(format!("pna-db-test-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

async fn database() -> (sqlx::SqlitePool, PathBuf) {
    let dir = temp_dir();
    let path = dir.join("test.db");
    let pool = Sqlite::pool(path.to_string_lossy().as_ref()).await.unwrap();
    schema::initialize(&pool).await.unwrap();
    (pool, dir)
}

#[tokio::test]
async fn schema_creates_expected_indexes() {
    let (pool, dir) = database().await;

    let rows: Vec<(String, String)> = sqlx::query_as(
        "SELECT name, sql FROM sqlite_master \
         WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .fetch_all(&pool)
    .await
    .unwrap();

    let names: BTreeSet<&str> = rows.iter().map(|(name, _)| name.as_str()).collect();
    let expected: BTreeSet<&str> = [
        "ix_enrollment_sources_import",
        "ix_import_warnings_import",
        "ix_imports_content_hash",
        "ix_imports_hash",
        "ix_imports_partial",
        "ux_aggregate_columns_identity",
        "ux_attendance_records_identity",
        "ux_attendance_sessions_identity",
        "ux_class_groups_identity",
        "ux_courses_code",
        "ux_enrollment_sources_identity",
        "ux_enrollments_identity",
        "ux_evaluations_identity",
        "ux_grades_identity",
        "ux_imports_active_source",
        "ux_partial_results_identity",
        "ux_partials_identity",
        "ux_periods_code",
        "ux_students_carnet",
        "ux_students_carnet_base",
    ]
    .into_iter()
    .collect();

    assert_eq!(names, expected);

    let unique_count = rows
        .iter()
        .filter(|(_, sql)| sql.to_ascii_lowercase().contains("unique index"))
        .count();
    assert_eq!(unique_count, 15);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn migrates_existing_imports_table_to_content_hash() {
    let (pool, dir) = database().await;

    sqlx::query("DROP INDEX IF EXISTS ix_imports_content_hash")
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query("ALTER TABLE imports DROP COLUMN content_hash")
        .execute(&pool)
        .await
        .unwrap();

    schema::initialize(&pool).await.unwrap();

    let has_column: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM pragma_table_info('imports') WHERE name = 'content_hash'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(has_column, 1);

    let has_index: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM sqlite_master \
         WHERE type = 'index' AND name = 'ix_imports_content_hash'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(has_index, 1);

    let version: i64 = sqlx::query_scalar("PRAGMA user_version")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(version, 10);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn migrates_existing_evaluations_to_canonical_kind() {
    let (pool, dir) = database().await;
    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    sqlx::query("ALTER TABLE evaluations DROP COLUMN kind")
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query("PRAGMA user_version = 6")
        .execute(&pool)
        .await
        .unwrap();

    schema::initialize(&pool).await.unwrap();

    let exam_kind: String =
        sqlx::query_scalar("SELECT kind FROM evaluations WHERE name = 'Examen' LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    let ordinary_kind: String =
        sqlx::query_scalar("SELECT kind FROM evaluations WHERE name = 'Práctica 1' LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(exam_kind, "exam");
    assert_eq!(ordinary_kind, "ordinary");

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn migrates_v7_sources_to_current_provenance() {
    let (pool, dir) = database().await;
    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    for statement in [
        "DROP TABLE IF EXISTS enrollment_sources",
        "DROP TABLE IF EXISTS import_warnings",
        "DROP INDEX IF EXISTS ux_imports_active_source",
        "ALTER TABLE imports DROP COLUMN active",
        "ALTER TABLE imports DROP COLUMN superseded_at",
        "ALTER TABLE imports DROP COLUMN source_modified_at",
        "ALTER TABLE evaluations DROP COLUMN import_id",
        "ALTER TABLE attendance_sessions DROP COLUMN import_id",
        "ALTER TABLE partial_results DROP COLUMN official_np",
        "ALTER TABLE partial_results DROP COLUMN computed_np",
        "ALTER TABLE partial_results DROP COLUMN np_source",
        "ALTER TABLE partial_results DROP COLUMN final_source",
        "ALTER TABLE partial_results DROP COLUMN grades_import_id",
        "ALTER TABLE partial_results DROP COLUMN attendance_import_id",
        "ALTER TABLE class_groups DROP COLUMN description_lines",
        "ALTER TABLE enrollments DROP COLUMN program",
        "PRAGMA user_version = 7",
    ] {
        sqlx::query(statement).execute(&pool).await.unwrap();
    }

    schema::initialize(&pool).await.unwrap();

    let version: i64 = sqlx::query_scalar("PRAGMA user_version")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(version, 10);

    let active_imports: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM imports WHERE active = 1")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(active_imports, 4);

    let links: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM enrollment_sources")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert!(links > 0);

    let provenance: (i64, i64, i64) = sqlx::query_as(
        "SELECT COUNT(*), COUNT(official_np), COUNT(grades_import_id) FROM partial_results",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert!(provenance.0 > 0);
    assert_eq!(provenance.1, provenance.0);
    assert_eq!(provenance.2, provenance.0);

    let statuses: Vec<String> =
        sqlx::query_scalar("SELECT status FROM partials ORDER BY ordinal")
            .fetch_all(&pool)
            .await
            .unwrap();
    assert_eq!(statuses, vec!["open".to_string(), "closed".to_string()]);

    let program: Option<String> =
        sqlx::query_scalar("SELECT program FROM enrollments LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(program.as_deref(), Some("IMS"));

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn imports_and_reloads_a_full_class() {
    let (pool, dir) = database().await;

    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    assert!(result.persisted);
    assert_eq!(result.courses.len(), 1);

    let imported = &result.courses[0];
    assert!(imported.class_group_id.is_some());
    assert_eq!(imported.course.class.student_count, 31);
    assert_eq!(imported.course.class.partial1_students, 31);
    assert_eq!(imported.course.class.partial2_students, 31);

    let first = imported
        .course
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(first.np1, Some(36.0));
    assert_eq!(first.np2, Some(72.0));
    assert_eq!(first.final_grade, Some(54.0));
    assert_eq!(first.official_final, Some(54.0));
    assert!(first.attendance_pct.is_some());

    let classes = load_class_list(&pool, "active").await.unwrap();
    assert_eq!(classes.len(), 1);
    assert_eq!(classes[0].student_count, 31);
    assert_eq!(classes[0].partial_count, 2);

    let finals = imported
        .course
        .students
        .iter()
        .filter_map(|student| student.final_grade)
        .collect::<Vec<_>>();
    let expected_average = finals.iter().sum::<f64>() / finals.len() as f64;
    assert!(
        (classes[0].average_final.unwrap() - expected_average).abs() < 1e-9,
        "la lista debe usar la misma nota final que el detalle"
    );
    assert_eq!(
        classes[0].approved_count,
        imported.course.class.approved_count as i64
    );

    let detail = load_course(&pool, imported.class_group_id.unwrap())
        .await
        .unwrap();
    assert_eq!(detail.metadata.course_code.as_deref(), Some("0406"));
    assert!(
        detail
            .metadata
            .description_lines
            .iter()
            .any(|line| line.contains("PERIODO")),
        "los metadatos originales deben sobrevivir a la relectura"
    );
    assert!(
        detail
            .course
            .students
            .iter()
            .all(|student| student.program.as_deref() == Some("IMS")),
        "el programa por estudiante no debe reemplazarse por el del curso"
    );
    assert_eq!(detail.partials.len(), 2);
    assert!(detail.partials.iter().all(|partial| partial.has_grades));
    assert!(detail.partials.iter().all(|partial| partial.has_attendance));
    assert_eq!(detail.imports.len(), 4);
    let exam_kind: String =
        sqlx::query_scalar("SELECT kind FROM evaluations WHERE name = 'Examen' LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(exam_kind, "exam");
    let ordinary_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM evaluations WHERE kind = 'ordinary'")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(ordinary_count, 15, "solo el examen tiene identidad propia");
    assert!(!detail.course.class.finals_are_definitive);
    assert!(
        detail
            .course
            .students
            .iter()
            .all(|student| !student.final_is_definitive)
    );

    let partial_two = detail.analytics.partial2.as_ref().unwrap();
    assert!(partial_two.exam.is_some());
    let exam = partial_two
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Examen")
        .unwrap();
    assert!(
        exam.concentration.as_ref().unwrap().share.unwrap() > 0.6,
        "el examen debe concentrar la mayor pérdida"
    );
    assert!(
        exam.alignment.as_ref().unwrap().rho.unwrap() < -0.5,
        "el examen se alinea negativamente con las prácticas"
    );
    assert_eq!(partial_two.consistency.len(), 31);
    assert!(
        partial_two
            .consistency
            .iter()
            .any(|student| student.sd_pct.is_some())
    );

    let student = detail
        .course
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(student.final_grade, Some(54.0));
    assert!(student.attendance_pct.is_some());

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn reimport_recomputes_persisted_partial_status() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();

    sqlx::query(
        "UPDATE partials SET status = 'closed' WHERE class_group_id = ? AND ordinal = 1",
    )
    .bind(class_group_id)
    .execute(&pool)
    .await
    .unwrap();

    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    let statuses: Vec<(i64, String)> = sqlx::query_as(
        "SELECT ordinal, status FROM partials WHERE class_group_id = ? ORDER BY ordinal",
    )
    .bind(class_group_id)
    .fetch_all(&pool)
    .await
    .unwrap();
    assert_eq!(
        statuses,
        vec![(1, "open".to_string()), (2, "closed".to_string())],
        "la reimportación idéntica vuelve a derivar el estado desde el examen"
    );

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn official_final_governs_detail_and_class_list() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();

    let enrollment_id: i64 = sqlx::query_scalar(
        "SELECT e.id FROM enrollments e JOIN students s ON s.id = e.student_id \
         WHERE e.class_group_id = ? AND s.carnet = '24-A0201-0203'",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    let partial1_id: i64 = sqlx::query_scalar(
        "SELECT id FROM partials WHERE class_group_id = ? AND ordinal = 1",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();

    sqlx::query("UPDATE partial_results SET final_grade = 80 WHERE enrollment_id = ? AND partial_id = ?")
        .bind(enrollment_id)
        .bind(partial1_id)
        .execute(&pool)
        .await
        .unwrap();

    let detail = load_course(&pool, class_group_id).await.unwrap();
    let student = detail
        .course
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(student.computed_final, Some(54.0));
    assert_eq!(student.official_final, Some(80.0));
    assert_eq!(student.final_grade, Some(80.0));
    assert_eq!(student.final_source, pna_lib::domain::GradeSource::Official);
    assert_eq!(student.final_discrepancy, Some(26.0));
    assert_eq!(student.passed, Some(true));
    assert_eq!(student.outcome, pna_lib::domain::AcademicStatus::Approved);

    let classes = load_class_list(&pool, "active").await.unwrap();
    let class = classes.iter().find(|item| item.class_group_id == class_group_id).unwrap();
    let expected_average = detail
        .course
        .students
        .iter()
        .filter_map(|student| student.final_grade)
        .sum::<f64>()
        / detail
            .course
            .students
            .iter()
            .filter(|student| student.final_grade.is_some())
            .count() as f64;
    assert!((class.average_final.unwrap() - expected_average).abs() < 1e-9);
    assert_eq!(
        class.approved_count,
        detail.course.class.approved_count as i64
    );

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn partial_status_is_derived_from_exam_grades() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();

    let detail = load_course(&pool, class_group_id).await.unwrap();
    let partial_one = detail
        .partials
        .iter()
        .find(|partial| partial.ordinal == 1)
        .unwrap();
    let partial_two = detail
        .partials
        .iter()
        .find(|partial| partial.ordinal == 2)
        .unwrap();

    assert_eq!(partial_one.status, "open");
    assert_eq!(partial_one.status_reason, None);
    assert_eq!(partial_one.expected_total, 100.0);
    assert_eq!(partial_one.observed_total, Some(40.0));
    assert_eq!(partial_one.pending_total, Some(60.0));
    assert!(partial_one.has_applied_grades);

    assert_eq!(partial_two.status, "closed");
    assert_eq!(partial_two.status_reason.as_deref(), Some("exam"));
    assert_eq!(partial_two.observed_total, Some(100.0));
    assert_eq!(partial_two.pending_total, Some(0.0));

    assert_eq!(
        detail
            .inconsistencies
            .first()
            .map(|item| item.code.as_str()),
        Some("second_partial_before_first_closed"),
        "el segundo parcial no puede iniciar sin cerrar el primero"
    );
    assert!(!detail.course.class.finals_are_definitive);

    let analytics = detail.analytics.partial2.as_ref().unwrap();
    assert_eq!(analytics.status, PartialStatus::Closed);
    assert_eq!(analytics.planned_total, Some(100.0));
    assert_eq!(analytics.observed_weight, 100.0);
    assert_eq!(analytics.pending_weight, Some(0.0));
    assert_eq!(analytics.data_status, DataStatus::Complete);

    let projection = detail.analytics.projection.as_ref().unwrap();
    assert_eq!(projection.partial2_status, PartialStatus::Closed);
    assert!(
        projection
            .students
            .iter()
            .all(|student| student.status == ProjectionStatus::Unknown),
        "con el primer parcial abierto y el segundo cerrado no hay un final definitivo"
    );

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn quick_check_does_not_persist() {
    let (pool, dir) = database().await;

    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: false,
        },
    )
    .await
    .unwrap();

    assert!(!result.persisted);
    assert_eq!(result.courses.len(), 1);
    assert!(result.courses[0].class_group_id.is_none());
    assert_eq!(result.courses[0].course.class.student_count, 31);

    let classes = load_class_list(&pool, "active").await.unwrap();
    assert!(classes.is_empty());

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn reimport_is_idempotent() {
    let (pool, dir) = database().await;

    for _ in 0..2 {
        import::commit_import(
            &pool,
            &dir,
            CommitImportInput {
                files: assignments(),
                persist: true,
            },
        )
        .await
        .unwrap();
    }

    let classes = load_class_list(&pool, "active").await.unwrap();
    assert_eq!(classes.len(), 1);
    assert_eq!(classes[0].student_count, 31);

    let enrollment_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM enrollments")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(enrollment_count, 31);

    let evaluation_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM evaluations")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(evaluation_count, 8 + 8);

    let import_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM imports")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(import_count, 4);

    let distinct_session_dates: Vec<(String, i64)> = sqlx::query_as(
        "SELECT session_date, COUNT(*) FROM attendance_sessions GROUP BY session_date",
    )
    .fetch_all(&pool)
    .await
    .unwrap();
    let duplicates: BTreeSet<String> = distinct_session_dates
        .iter()
        .filter(|(_, count)| *count > 1)
        .map(|(date, _)| date.clone())
        .collect();
    assert!(duplicates.is_empty());

    // 31 estudiantes × 25 sesiones = 775 registros como máximo.
    let attendance_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM attendance_records")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(attendance_count, 31 * 25);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn import_persists_active_sources_and_provenance() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    assert!(result.failures.is_empty());
    let class_group_id = result.courses[0].class_group_id.unwrap();

    let sources: Vec<(String, i64, i64)> = sqlx::query_as(
        "SELECT i.kind, i.active, COUNT(es.id) \
         FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         LEFT JOIN enrollment_sources es ON es.import_id = i.id \
         WHERE pa.class_group_id = ? AND i.active = 1 \
         GROUP BY i.id ORDER BY i.kind, pa.ordinal",
    )
    .bind(class_group_id)
    .fetch_all(&pool)
    .await
    .unwrap();

    assert_eq!(sources.len(), 4);
    assert!(sources.iter().all(|(_, active, links)| *active == 1 && *links == 31));

    let source_links: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM enrollment_sources es \
         JOIN imports i ON i.id = es.import_id \
         JOIN partials pa ON pa.id = i.partial_id \
         WHERE pa.class_group_id = ?",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(source_links, 124);

    let unbound_evaluations: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM evaluations WHERE import_id IS NULL")
            .fetch_one(&pool)
            .await
            .unwrap();
    let unbound_sessions: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM attendance_sessions WHERE import_id IS NULL")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(unbound_evaluations, 0);
    assert_eq!(unbound_sessions, 0);

    let grade_sources: (i64, i64, i64, String) = sqlx::query_as(
        "SELECT COUNT(*), COUNT(official_np), COUNT(computed_np), MIN(np_source) \
         FROM partial_results pr \
         JOIN partials pa ON pa.id = pr.partial_id \
         WHERE pa.class_group_id = ? AND pr.grades_import_id IS NOT NULL",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(grade_sources.0, 62);
    assert_eq!(grade_sources.1, 62);
    assert_eq!(grade_sources.2, 62);
    assert_eq!(grade_sources.3, "official");

    let attendance_sources: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM partial_results pr \
         JOIN partials pa ON pa.id = pr.partial_id \
         WHERE pa.class_group_id = ? AND pr.attendance_import_id IS NOT NULL",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(attendance_sources, 62);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn read_models_keep_the_active_source_identity() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();
    let partial2_id: i64 = sqlx::query_scalar(
        "SELECT id FROM partials WHERE class_group_id = ? AND ordinal = 2",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();

    let stored_gradebook = load_gradebook(&pool, partial2_id).await.unwrap().unwrap();
    assert!(stored_gradebook.active_import_id.is_some());
    assert_eq!(stored_gradebook.gradebook.records.len(), 31);
    assert!(!stored_gradebook.gradebook.evaluations.is_empty());

    let stored_attendance = load_attendance(&pool, partial2_id)
        .await
        .unwrap()
        .unwrap();
    assert!(stored_attendance.active_import_id.is_some());
    assert_eq!(stored_attendance.attendance.records.len(), 31);
    assert!(!stored_attendance.attendance.sessions.is_empty());

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn reimport_reconciles_a_removed_student() {
    let (pool, dir) = database().await;
    let full = vec![ImportAssignment {
        path: fixture("grades_p2_estructuras.xls"),
        partial_ordinal: 2,
        allow_older: false,
    }];
    let first = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: full,
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = first.courses[0].class_group_id.unwrap();
    assert_eq!(first.courses[0].course.class.student_count, 31);

    let subset = vec![ImportAssignment {
        path: fixture("grades_p2_estructuras_subset.xlsx"),
        partial_ordinal: 2,
        allow_older: false,
    }];
    let second = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: subset,
            persist: true,
        },
    )
    .await
    .unwrap();
    assert!(second.failures.is_empty());
    assert_eq!(second.courses[0].course.class.student_count, 30);

    let enrollment_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM enrollments WHERE class_group_id = ?")
            .bind(class_group_id)
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(enrollment_count, 30);

    let removed_enrollment: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM enrollments e JOIN students s ON s.id = e.student_id \
         WHERE e.class_group_id = ? AND s.carnet = '24-A0201-0203'",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(removed_enrollment, 0);

    let versions: (i64, i64) = sqlx::query_as(
        "SELECT COUNT(*), SUM(i.active) FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         WHERE pa.class_group_id = ? AND i.kind = 'grades'",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(versions, (2, 1), "se conserva historial y solo una versión activa");

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn reimport_keeps_attendance_when_grades_remove_a_student() {
    let (pool, dir) = database().await;
    let full = vec![
        ImportAssignment {
            path: fixture("grades_p2_estructuras.xls"),
            partial_ordinal: 2,
            allow_older: false,
        },
        ImportAssignment {
            path: fixture("attendance_p2_estructuras.xls"),
            partial_ordinal: 2,
            allow_older: false,
        },
    ];
    let first = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: full,
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = first.courses[0].class_group_id.unwrap();

    let subset = vec![ImportAssignment {
        path: fixture("grades_p2_estructuras_subset.xlsx"),
        partial_ordinal: 2,
        allow_older: false,
    }];
    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: subset,
            persist: true,
        },
    )
    .await
    .unwrap();

    let enrollment_id: i64 = sqlx::query_scalar(
        "SELECT e.id FROM enrollments e JOIN students s ON s.id = e.student_id \
         WHERE e.class_group_id = ? AND s.carnet = '24-A0201-0203'",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();

    let grade_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM grades WHERE enrollment_id = ?")
            .bind(enrollment_id)
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(grade_count, 0);

    let attendance_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM attendance_records WHERE enrollment_id = ?",
    )
    .bind(enrollment_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert!(attendance_count > 0);

    let provenance: (Option<i64>, Option<i64>, Option<f64>, Option<f64>) = sqlx::query_as(
        "SELECT grades_import_id, attendance_import_id, np, official_attendance_pct \
         FROM partial_results WHERE enrollment_id = ?",
    )
    .bind(enrollment_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(provenance.0, None);
    assert!(provenance.1.is_some());
    assert_eq!(provenance.2, None);
    assert!(provenance.3.is_some());

    let detail = load_course(&pool, class_group_id).await.unwrap();
    assert!(
        detail
            .course
            .partial2
            .as_ref()
            .unwrap()
            .students
            .iter()
            .all(|student| student.carnet != "24-A0201-0203"),
        "sin notas no debe aparecer en el análisis de notas"
    );
    assert!(
        detail
            .course
            .attendance2
            .as_ref()
            .unwrap()
            .students
            .iter()
            .any(|student| student.carnet == "24-A0201-0203"),
        "la asistencia sigue siendo su fuente vigente"
    );

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn older_file_requires_confirmation_and_keeps_previous_version() {
    let (pool, dir) = database().await;
    let first = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: vec![ImportAssignment {
                path: fixture("grades_p2_estructuras.xls"),
                partial_ordinal: 2,
                allow_older: false,
            }],
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = first.courses[0].class_group_id.unwrap();

    let old_dir = temp_dir();
    let old_path = old_dir.join("grades_p2_estructuras_subset.xlsx");
    std::fs::copy(
        fixture("grades_p2_estructuras_subset.xlsx"),
        &old_path,
    )
    .unwrap();
    let old_file = std::fs::OpenOptions::new().write(true).open(&old_path).unwrap();
    old_file
        .set_times(
            std::fs::FileTimes::new()
                .set_modified(SystemTime::UNIX_EPOCH + Duration::from_secs(1_000_000)),
        )
        .unwrap();
    drop(old_file);

    let preview = import::preview_import(
        &pool,
        &[old_path.to_string_lossy().to_string()],
    )
    .await
    .unwrap();
    let preview_file = &preview.files[0];
    let active = preview_file
        .existing_imports
        .iter()
        .find(|item| item.active)
        .unwrap();
    assert!(
        preview_file.source_modified_at.unwrap() < active.source_modified_at.unwrap(),
        "el preview debe exponer la comparación de fechas"
    );

    let rejected = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: vec![ImportAssignment {
                path: old_path.to_string_lossy().to_string(),
                partial_ordinal: 2,
                allow_older: false,
            }],
            persist: true,
        },
    )
    .await
    .unwrap();
    assert_eq!(rejected.courses.len(), 0);
    assert_eq!(rejected.failures.len(), 1);
    assert_eq!(rejected.failures[0].code, "older_version");

    let detail = load_course(&pool, class_group_id).await.unwrap();
    assert_eq!(detail.course.class.student_count, 31);
    assert_eq!(detail.dataset.students.len(), 31);
    assert_eq!(
        detail.dataset.profiles.len(),
        detail.course.students.len(),
        "el dataset debe cubrir el roster del curso"
    );
    assert!(
        !detail.dataset.evaluations.is_empty(),
        "el dataset debe incluir las evaluaciones del parcial"
    );
    assert!(
        !detail.dataset.scores.is_empty(),
        "el dataset debe incluir la matriz normalizada"
    );
    let active_versions: (i64, i64) = sqlx::query_as(
        "SELECT COUNT(*), SUM(i.active) FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         WHERE pa.class_group_id = ? AND i.kind = 'grades'",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(active_versions, (1, 1));

    let accepted = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: vec![ImportAssignment {
                path: old_path.to_string_lossy().to_string(),
                partial_ordinal: 2,
                allow_older: true,
            }],
            persist: true,
        },
    )
    .await
    .unwrap();
    assert!(accepted.failures.is_empty());
    assert_eq!(accepted.courses[0].course.class.student_count, 30);

    std::fs::remove_dir_all(old_dir).ok();
    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn warnings_survive_reload() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: vec![ImportAssignment {
                path: fixture("attendance_p2_estructuras_unknown.xlsx"),
                partial_ordinal: 2,
                allow_older: false,
            }],
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();

    let warning_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM import_warnings")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert!(warning_count > 0);

    let detail = load_course(&pool, class_group_id).await.unwrap();
    assert!(
        detail
            .course
            .attendance2
            .as_ref()
            .unwrap()
            .warnings
            .iter()
            .any(|warning| warning.code == "unknown_attendance_symbol")
    );

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn preview_detects_identical_files_and_existing_versions() {
    let (pool, dir) = database().await;

    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    let paths = assignments()
        .into_iter()
        .map(|assignment| assignment.path)
        .collect::<Vec<_>>();
    let preview = import::preview_import(&pool, &paths).await.unwrap();

    assert_eq!(preview.files.len(), 4);
    assert_eq!(preview.groups.len(), 1);
    assert!(
        preview
            .files
            .iter()
            .all(|file| !file.content_hash.is_empty())
    );
    assert!(preview.files.iter().all(|file| {
        file.existing_imports
            .iter()
            .any(|existing| existing.identical)
    }));
    assert_eq!(preview.files[0].existing_imports.len(), 4);
    assert!(preview.files[0].existing_imports.iter().any(|existing| {
        existing.kind == "grades" && existing.partial_ordinal == 2 && !existing.identical
    }));
    assert_eq!(preview.files[0].suggested_partial, Some(1));
    assert_eq!(preview.files[2].suggested_partial, Some(2));

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn delete_class_removes_data() {
    let (pool, dir) = database().await;

    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();

    classes::delete_class(&pool, class_group_id).await.unwrap();

    let classes = load_class_list(&pool, "active").await.unwrap();
    assert!(classes.is_empty());

    let partial_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM partials")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(partial_count, 0);

    let grade_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM grades")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(grade_count, 0);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn merges_students_with_same_carnet_base() {
    let (pool, dir) = database().await;

    sqlx::query("DROP INDEX IF EXISTS ux_students_carnet_base")
        .execute(&pool)
        .await
        .unwrap();

    let period_id: i64 = sqlx::query_scalar(
        "INSERT INTO periods (code, created_at) VALUES ('IIIC-2026', 0) RETURNING id",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    let course_id: i64 = sqlx::query_scalar(
        "INSERT INTO courses (code, name, created_at) VALUES ('0406', 'Estructuras', 0) RETURNING id",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    let class_group_id: i64 = sqlx::query_scalar(
        "INSERT INTO class_groups \
         (period_id, course_id, group_label, pinned, open_count, created_at, updated_at) \
         VALUES (?, ?, 'Gpo 1', 0, 0, 0, 0) RETURNING id",
    )
    .bind(period_id)
    .bind(course_id)
    .fetch_one(&pool)
    .await
    .unwrap();

    let base_student: i64 = sqlx::query_scalar(
        "INSERT INTO students (carnet, carnet_base, name, created_at, updated_at) \
         VALUES ('23-A0400-0249', '23-A0400-0249', 'CHEVEZ GARCIA NOHELIA', 0, 0) RETURNING id",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    let changed_student: i64 = sqlx::query_scalar(
        "INSERT INTO students (carnet, carnet_base, name, created_at, updated_at) \
         VALUES ('23-A0400-0249-A02', '23-A0400-0249', 'CHEVEZ GARCIA NOHELIA', 0, 1) RETURNING id",
    )
    .fetch_one(&pool)
    .await
    .unwrap();

    let base_enrollment: i64 = sqlx::query_scalar(
        "INSERT INTO enrollments (class_group_id, student_id, created_at) \
         VALUES (?, ?, 0) RETURNING id",
    )
    .bind(class_group_id)
    .bind(base_student)
    .fetch_one(&pool)
    .await
    .unwrap();
    let changed_enrollment: i64 = sqlx::query_scalar(
        "INSERT INTO enrollments (class_group_id, student_id, created_at) \
         VALUES (?, ?, 0) RETURNING id",
    )
    .bind(class_group_id)
    .bind(changed_student)
    .fetch_one(&pool)
    .await
    .unwrap();

    let partial_id: i64 = sqlx::query_scalar(
        "INSERT INTO partials (class_group_id, ordinal, label, status, created_at) \
         VALUES (?, 1, 'Parcial 1', 'open', 0) RETURNING id",
    )
    .bind(class_group_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    let session_id: i64 = sqlx::query_scalar(
        "INSERT INTO attendance_sessions (partial_id, session_date, label, position, held) \
         VALUES (?, '2026-09-08', 'Sep 08', 0, 1) RETURNING id",
    )
    .bind(partial_id)
    .fetch_one(&pool)
    .await
    .unwrap();
    let evaluation_id: i64 = sqlx::query_scalar(
        "INSERT INTO evaluations \
         (partial_id, name, position, kind, max_score, max_score_source, weight_percent) \
         VALUES (?, 'Prueba', 0, 'ordinary', 100, 'observed', NULL) RETURNING id",
    )
    .bind(partial_id)
    .fetch_one(&pool)
    .await
    .unwrap();

    sqlx::query(
        "INSERT INTO grades \
         (enrollment_id, evaluation_id, status, numeric_value, obtained, total, label) \
         VALUES (?, ?, 'numeric', 80, NULL, NULL, NULL)",
    )
    .bind(base_enrollment)
    .bind(evaluation_id)
    .execute(&pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO partial_results \
         (enrollment_id, partial_id, acu, cec, exa, np, final_grade, official_attendance_pct) \
         VALUES (?, ?, 10, NULL, NULL, 80, NULL, 90)",
    )
    .bind(base_enrollment)
    .bind(partial_id)
    .execute(&pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO partial_results \
         (enrollment_id, partial_id, acu, cec, exa, np, final_grade, official_attendance_pct) \
         VALUES (?, ?, NULL, NULL, NULL, 75, NULL, 85)",
    )
    .bind(changed_enrollment)
    .bind(partial_id)
    .execute(&pool)
    .await
    .unwrap();

    sqlx::query(
        "INSERT INTO attendance_records (enrollment_id, session_id, state) VALUES (?, ?, 'present')",
    )
    .bind(base_enrollment)
    .bind(session_id)
    .execute(&pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO attendance_records (enrollment_id, session_id, state) \
         VALUES (?, ?, 'not_recorded')",
    )
    .bind(changed_enrollment)
    .bind(session_id)
    .execute(&pool)
    .await
    .unwrap();

    sqlx::query("PRAGMA user_version = 5")
        .execute(&pool)
        .await
        .unwrap();
    schema::initialize(&pool).await.unwrap();

    let students: Vec<(String, String)> =
        sqlx::query_as("SELECT carnet, carnet_base FROM students")
            .fetch_all(&pool)
            .await
            .unwrap();
    assert_eq!(students.len(), 1);
    assert_eq!(students[0].0, "23-A0400-0249-A02");
    assert_eq!(students[0].1, "23-A0400-0249");

    let enrollment_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM enrollments")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(enrollment_count, 1);

    let state: String = sqlx::query_scalar("SELECT state FROM attendance_records LIMIT 1")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(state, "present");

    let grade_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM grades")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(grade_count, 1);
    let numeric_value: f64 = sqlx::query_scalar("SELECT numeric_value FROM grades LIMIT 1")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(numeric_value, 80.0);

    let result: (Option<f64>, Option<f64>, Option<f64>) =
        sqlx::query_as("SELECT acu, np, official_attendance_pct FROM partial_results LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(result.0, Some(10.0));
    assert_eq!(result.1, Some(75.0));
    assert_eq!(result.2, Some(85.0));

    let index_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM sqlite_master \
         WHERE type = 'index' AND name = 'ux_students_carnet_base'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(index_count, 1);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn migrates_students_table_without_carnet_base() {
    let (pool, dir) = database().await;

    sqlx::query("DROP INDEX IF EXISTS ux_students_carnet_base")
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query("ALTER TABLE students DROP COLUMN carnet_base")
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query(
        "INSERT INTO students (carnet, name, created_at, updated_at) \
         VALUES ('23-A0400-0249-A02', 'CHEVEZ GARCIA NOHELIA', 0, 0)",
    )
    .execute(&pool)
    .await
    .unwrap();

    sqlx::query("PRAGMA user_version = 5")
        .execute(&pool)
        .await
        .unwrap();
    schema::initialize(&pool).await.unwrap();

    let base: String = sqlx::query_scalar("SELECT carnet_base FROM students LIMIT 1")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(base, "23-A0400-0249");

    let index_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM sqlite_master \
         WHERE type = 'index' AND name = 'ux_students_carnet_base'",
    )
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(index_count, 1);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn attendance_is_replaced_on_reimport() {
    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_group_id = result.courses[0].class_group_id.unwrap();
    let detail = load_course(&pool, class_group_id).await.unwrap();
    let partial = detail
        .partials
        .iter()
        .find(|partial| partial.ordinal == 1)
        .unwrap();

    let session_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM attendance_sessions WHERE partial_id = ?")
            .bind(partial.id)
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(session_count, 11);

    let enrollment_id: i64 =
        sqlx::query_scalar("SELECT id FROM enrollments WHERE class_group_id = ? LIMIT 1")
            .bind(class_group_id)
            .fetch_one(&pool)
            .await
            .unwrap();

    let stale = sqlx::query(
        "INSERT INTO attendance_sessions (partial_id, session_date, label, position, held) \
         VALUES (?, '2099-01-01', 'Sesión vieja', 99, 1)",
    )
    .bind(partial.id)
    .execute(&pool)
    .await
    .unwrap();
    let stale_id = stale.last_insert_rowid();
    sqlx::query(
        "INSERT INTO attendance_records (enrollment_id, session_id, state) VALUES (?, ?, 'absent')",
    )
    .bind(enrollment_id)
    .bind(stale_id)
    .execute(&pool)
    .await
    .unwrap();

    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    let sessions_after: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM attendance_sessions WHERE partial_id = ?")
            .bind(partial.id)
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(sessions_after, 11);

    let stale_after: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM attendance_sessions WHERE partial_id = ? AND session_date = '2099-01-01'",
    )
    .bind(partial.id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(stale_after, 0);

    let records_after: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM attendance_records ar \
         JOIN attendance_sessions s ON s.id = ar.session_id \
         WHERE s.partial_id = ?",
    )
    .bind(partial.id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert!(records_after > 0);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn generated_backup_is_readable() {
    let (pool, dir) = database().await;
    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    let backup_path = dir.join("backup.db");
    sqlx::query("VACUUM INTO ?")
        .bind(backup_path.to_string_lossy().to_string())
        .execute(&pool)
        .await
        .unwrap();
    assert!(backup_path.exists());
    assert!(std::fs::metadata(&backup_path).unwrap().len() > 0);

    let backup_pool = Sqlite::pool(backup_path.to_string_lossy().as_ref())
        .await
        .unwrap();
    let class_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM class_groups")
        .fetch_one(&backup_pool)
        .await
        .unwrap();
    assert_eq!(class_count, 1);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn class_lifecycle_pin_archive_and_touch() {
    use pna_lib::features::classes::lifecycle as classes;

    let (pool, dir) = database().await;
    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();
    let class_id = result.courses[0].class_group_id.unwrap();

    classes::set_pinned(&pool, class_id, true).await.unwrap();
    classes::touch(&pool, class_id).await.unwrap();
    let active = load_class_list(&pool, "active").await.unwrap();
    assert_eq!(active.len(), 1);
    assert!(active[0].pinned);
    assert!(active[0].last_opened_at.is_some());
    assert_eq!(active[0].open_count, 1);

    classes::set_archived(&pool, class_id, true).await.unwrap();
    assert!(load_class_list(&pool, "active").await.unwrap().is_empty());
    let archived = load_class_list(&pool, "archived").await.unwrap();
    assert_eq!(archived.len(), 1);
    assert!(archived[0].archived);
    assert!(!archived[0].pinned);

    classes::set_archived(&pool, class_id, false).await.unwrap();
    let active = load_class_list(&pool, "active").await.unwrap();
    assert_eq!(active.len(), 1);
    assert!(!active[0].archived);

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn backup_can_be_inspected_and_staged() {
    use pna_lib::features::settings::backup as restore;

    let (pool, dir) = database().await;
    import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(),
            persist: true,
        },
    )
    .await
    .unwrap();

    let backup_path = dir.join("backup.db");
    sqlx::query("VACUUM INTO ?")
        .bind(backup_path.to_string_lossy().to_string())
        .execute(&pool)
        .await
        .unwrap();

    let info = restore::inspect_backup(backup_path.to_string_lossy().as_ref())
        .await
        .unwrap();
    assert_eq!(info.class_count, 1);
    assert_eq!(info.student_count, 31);
    assert_eq!(info.partial_count, 2);

    restore::stage_restore(&dir, backup_path.to_string_lossy().as_ref())
        .await
        .unwrap();
    assert!(dir.join("pna.db.restore").exists());

    pool.close().await;
    let applied = restore::apply_pending_restore(&dir).await.unwrap();
    assert!(applied);

    let reopened = Sqlite::pool(dir.join("pna.db").to_string_lossy().as_ref())
        .await
        .unwrap();
    let class_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM class_groups")
        .fetch_one(&reopened)
        .await
        .unwrap();
    assert_eq!(class_count, 1);

    std::fs::remove_dir_all(dir).ok();
}
