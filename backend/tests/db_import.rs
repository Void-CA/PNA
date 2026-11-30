use std::collections::BTreeSet;
use std::path::PathBuf;

use magic_orm::sqlite::Sqlite;
use pna_lib::db::schema;
use pna_lib::features::classes::lifecycle as classes;
use pna_lib::features::classes::queries::class_detail::load_course;
use pna_lib::features::classes::queries::class_list::load_class_list;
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
        },
        ImportAssignment {
            path: fixture("attendance_p1_estructuras.xls"),
            partial_ordinal: 1,
        },
        ImportAssignment {
            path: fixture("grades_p2_estructuras.xls"),
            partial_ordinal: 2,
        },
        ImportAssignment {
            path: fixture("attendance_p2_estructuras.xls"),
            partial_ordinal: 2,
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
        "ix_imports_content_hash",
        "ix_imports_hash",
        "ix_imports_partial",
        "ux_aggregate_columns_identity",
        "ux_attendance_records_identity",
        "ux_attendance_sessions_identity",
        "ux_class_groups_identity",
        "ux_courses_code",
        "ux_enrollments_identity",
        "ux_evaluations_identity",
        "ux_grades_identity",
        "ux_partial_results_identity",
        "ux_partials_identity",
        "ux_periods_code",
        "ux_students_carnet",
    ]
    .into_iter()
    .collect();

    assert_eq!(names, expected);

    let unique_count = rows
        .iter()
        .filter(|(_, sql)| sql.to_ascii_lowercase().contains("unique index"))
        .count();
    assert_eq!(unique_count, 12);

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
    assert_eq!(version, 4);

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
    assert_eq!(detail.partials.len(), 2);
    assert!(detail.partials.iter().all(|partial| partial.has_grades));
    assert!(detail.partials.iter().all(|partial| partial.has_attendance));
    assert_eq!(detail.imports.len(), 4);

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
async fn edits_attendance_sessions_and_states() {
    use pna_lib::domain::AttendanceState;
    use pna_lib::features::attendance;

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

    let sheet = attendance::load_sheet(&pool, partial.id).await.unwrap();
    assert_eq!(sheet.sessions.len(), 11);
    assert_eq!(sheet.students.len(), 31);

    let session = sheet.sessions[0].clone();
    let student = sheet.students[0].clone();

    let updated = attendance::set_state(
        &pool,
        partial.id,
        session.id,
        student.enrollment_id,
        "absent",
    )
    .await
    .unwrap();
    let updated_student = updated
        .students
        .iter()
        .find(|candidate| candidate.enrollment_id == student.enrollment_id)
        .unwrap();
    assert_eq!(updated_student.states[0], AttendanceState::Absent);

    let updated = attendance::bulk_set_state(&pool, partial.id, session.id, "present")
        .await
        .unwrap();
    assert!(
        updated
            .students
            .iter()
            .all(|candidate| candidate.states[0] == AttendanceState::Present)
    );

    let updated = attendance::create_session(&pool, partial.id, "2026-12-10", Some("Dic 10"))
        .await
        .unwrap();
    assert_eq!(updated.sessions.len(), 12);
    let created = updated
        .sessions
        .iter()
        .find(|candidate| candidate.date == "2026-12-10")
        .unwrap()
        .clone();

    let updated = attendance::update_session(&pool, created.id, "2026-12-11", Some("Dic 11"))
        .await
        .unwrap();
    let renamed = updated
        .sessions
        .iter()
        .find(|candidate| candidate.id == created.id)
        .unwrap();
    assert_eq!(renamed.date, "2026-12-11");
    assert_eq!(renamed.label, "Dic 11");

    let updated = attendance::delete_session(&pool, created.id).await.unwrap();
    assert_eq!(updated.sessions.len(), 11);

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
