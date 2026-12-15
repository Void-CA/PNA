//! Importa los datasets sintéticos de `data/synthetic` y verifica que la
//! estructura 70/30 se traduzca en puntos registrados coherentes.
//!
//! Estos archivos se regeneran con `pnpm data:synthetic`.

use std::path::PathBuf;

use pna_lib::db::schema;
use pna_lib::features::classes::queries::class_detail::load_course;
use pna_lib::features::imports::dto::{CommitImportInput, ImportAssignment};
use pna_lib::features::imports::service as import;
use sqlx::SqlitePool;
use sqlx::sqlite::SqlitePoolOptions;

fn dataset_file(folder: &str, file: &str) -> String {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("data")
        .join("synthetic")
        .join(folder)
        .join(file)
        .to_string_lossy()
        .to_string()
}

fn assignments(folder: &str) -> Vec<ImportAssignment> {
    [
        ("01-P1-notas.xlsx", 1),
        ("02-P1-asistencia.xlsx", 1),
        ("03-P2-notas.xlsx", 2),
        ("04-P2-asistencia.xlsx", 2),
    ]
    .into_iter()
    .map(|(file, partial_ordinal)| ImportAssignment {
        path: dataset_file(folder, file),
        partial_ordinal,
        allow_older: false,
    })
    .collect()
}

async fn open_dataset(folder: &str) -> (SqlitePool, PathBuf, i64) {
    let sample = dataset_file(folder, "01-P1-notas.xlsx");
    assert!(
        std::path::Path::new(&sample).exists(),
        "Falta {sample}. Ejecuta `pnpm data:synthetic` antes de correr este test."
    );

    let dir = std::env::temp_dir().join(format!(
        "pna-synthetic-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&dir).unwrap();

    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect(&format!(
            "sqlite://{}?mode=rwc",
            dir.join("test.db").display()
        ))
        .await
        .unwrap();
    schema::initialize(&pool).await.unwrap();

    let result = import::commit_import(
        &pool,
        &dir,
        CommitImportInput {
            files: assignments(folder),
            persist: true,
        },
    )
    .await
    .unwrap();

    let class_group_id = result.courses[0].class_group_id.unwrap();
    (pool, dir, class_group_id)
}

fn partial_points(
    detail: &pna_lib::features::classes::dto::ClassDetail,
    ordinal: i64,
) -> (f64, f64) {
    let partial = detail
        .partials
        .iter()
        .find(|partial| partial.ordinal == ordinal)
        .unwrap();
    (
        partial.observed_total.unwrap(),
        partial.pending_total.unwrap(),
    )
}

#[tokio::test]
async fn open_partial_reports_seventy_of_one_hundred() {
    for folder in ["dataset-01-programacion", "dataset-02-bases-de-datos"] {
        let (pool, dir, class_group_id) = open_dataset(folder).await;
        let detail = load_course(&pool, class_group_id).await.unwrap();

        assert_eq!(partial_points(&detail, 1), (100.0, 0.0), "{folder} P1");
        assert_eq!(partial_points(&detail, 2), (70.0, 30.0), "{folder} P2");
        assert!(!detail.course.class.finals_are_definitive, "{folder}");
        assert!(detail.inconsistencies.is_empty(), "{folder}");

        std::fs::remove_dir_all(dir).ok();
    }
}

#[tokio::test]
async fn closed_course_has_definitive_finals() {
    let (pool, dir, class_group_id) = open_dataset("dataset-03-redes").await;
    let detail = load_course(&pool, class_group_id).await.unwrap();

    assert_eq!(partial_points(&detail, 1), (100.0, 0.0));
    assert_eq!(partial_points(&detail, 2), (100.0, 0.0));
    assert!(detail.course.class.finals_are_definitive);
    assert!(
        detail
            .course
            .students
            .iter()
            .all(|student| student.final_is_definitive)
    );

    std::fs::remove_dir_all(dir).ok();
}

#[tokio::test]
async fn edge_dataset_keeps_unapplied_evaluation_out_of_the_total() {
    let (pool, dir, class_group_id) = open_dataset("dataset-04-casos-limite").await;
    let detail = load_course(&pool, class_group_id).await.unwrap();

    assert_eq!(partial_points(&detail, 2), (60.0, 40.0));

    let analytics = detail.analytics.partial2.as_ref().unwrap();
    let all_zero = analytics
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Práctica 3")
        .unwrap();
    assert!(all_zero.all_zero);

    let attendance = detail.course.attendance2.as_ref().unwrap();
    assert!(!attendance.sessions[2].held);

    std::fs::remove_dir_all(dir).ok();
}
