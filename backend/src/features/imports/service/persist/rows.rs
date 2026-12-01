use sqlx::SqliteConnection;

use crate::app::error::AppResult;
use crate::domain::carnet::{carnet_identity, prefer_carnet};

pub(super) async fn upsert_period(
    conn: &mut SqliteConnection,
    code: &str,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO periods (code, created_at) VALUES (?, ?) \
         ON CONFLICT(code) DO UPDATE SET code = excluded.code RETURNING id",
    )
    .bind(code)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

pub(super) async fn upsert_course(
    conn: &mut SqliteConnection,
    code: &str,
    name: &str,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO courses (code, name, created_at) VALUES (?, ?, ?) \
         ON CONFLICT(code) DO UPDATE SET name = excluded.name RETURNING id",
    )
    .bind(code)
    .bind(name)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

#[allow(clippy::too_many_arguments)]
pub(super) async fn upsert_class_group(
    conn: &mut SqliteConnection,
    period_id: i64,
    course_id: i64,
    group_label: &str,
    year_label: Option<&str>,
    program_label: Option<&str>,
    description_lines: Option<&str>,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO class_groups \
         (period_id, course_id, group_label, year_label, program_label, description_lines, \
          pinned, archived_at, last_opened_at, open_count, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, ?, 0, NULL, NULL, 0, ?, ?) \
         ON CONFLICT(period_id, course_id, group_label) DO UPDATE SET \
            year_label = COALESCE(excluded.year_label, class_groups.year_label), \
            program_label = COALESCE(excluded.program_label, class_groups.program_label), \
            description_lines = COALESCE(excluded.description_lines, class_groups.description_lines), \
            updated_at = excluded.updated_at \
         RETURNING id",
    )
    .bind(period_id)
    .bind(course_id)
    .bind(group_label)
    .bind(year_label)
    .bind(program_label)
    .bind(description_lines)
    .bind(now)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

pub(super) async fn upsert_student(
    conn: &mut SqliteConnection,
    carnet: &str,
    name: &str,
    email: Option<&str>,
    now: i64,
) -> AppResult<i64> {
    let carnet = carnet.trim();
    let carnet_base = carnet_identity(carnet);

    let existing: Option<(i64, String)> =
        sqlx::query_as("SELECT id, carnet FROM students WHERE carnet_base = ? LIMIT 1")
            .bind(&carnet_base)
            .fetch_optional(&mut *conn)
            .await?;

    if let Some((id, current_carnet)) = existing {
        let display_carnet = prefer_carnet(&current_carnet, carnet);
        sqlx::query(
            "UPDATE students SET carnet = ?, carnet_base = ?, name = ?, \
             email = COALESCE(?, email), updated_at = ? WHERE id = ?",
        )
        .bind(display_carnet)
        .bind(&carnet_base)
        .bind(name)
        .bind(email)
        .bind(now)
        .bind(id)
        .execute(&mut *conn)
        .await?;
        return Ok(id);
    }

    // Compatibilidad con filas anteriores a la migración de identidad.
    let legacy_id: Option<i64> =
        sqlx::query_scalar("SELECT id FROM students WHERE carnet = ? LIMIT 1")
            .bind(carnet)
            .fetch_optional(&mut *conn)
            .await?;

    if let Some(id) = legacy_id {
        sqlx::query(
            "UPDATE students SET carnet_base = ?, name = ?, \
             email = COALESCE(?, email), updated_at = ? WHERE id = ?",
        )
        .bind(&carnet_base)
        .bind(name)
        .bind(email)
        .bind(now)
        .bind(id)
        .execute(&mut *conn)
        .await?;
        return Ok(id);
    }

    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO students (carnet, carnet_base, name, email, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, ?) \
         ON CONFLICT(carnet) DO UPDATE SET \
            carnet_base = excluded.carnet_base, \
            name = excluded.name, \
            email = COALESCE(excluded.email, students.email), \
            updated_at = excluded.updated_at \
         RETURNING id",
    )
    .bind(carnet)
    .bind(&carnet_base)
    .bind(name)
    .bind(email)
    .bind(now)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

pub(super) async fn upsert_enrollment(
    conn: &mut SqliteConnection,
    class_group_id: i64,
    student_id: i64,
    program: Option<&str>,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO enrollments (class_group_id, student_id, program, created_at) \
         VALUES (?, ?, ?, ?) \
         ON CONFLICT(class_group_id, student_id) DO UPDATE SET \
            program = COALESCE(excluded.program, enrollments.program) \
         RETURNING id",
    )
    .bind(class_group_id)
    .bind(student_id)
    .bind(program)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

pub(super) async fn upsert_partial(
    conn: &mut SqliteConnection,
    class_group_id: i64,
    ordinal: i64,
    label: &str,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO partials \
         (class_group_id, ordinal, label, status, planned_total, created_at) \
         VALUES (?, ?, ?, 'open', 100, ?) \
         ON CONFLICT(class_group_id, ordinal) DO UPDATE SET label = excluded.label RETURNING id",
    )
    .bind(class_group_id)
    .bind(ordinal)
    .bind(label)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::SqlitePoolOptions;

    #[tokio::test]
    async fn upsert_student_matches_the_career_change_suffix() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        crate::db::schema::initialize(&pool).await.unwrap();

        let mut conn = pool.acquire().await.unwrap();
        let first = upsert_student(
            &mut conn,
            "23-A0400-0249",
            "CHEVEZ GARCIA NOHELIA",
            Some("nohelia@est.ulsa.edu.ni"),
            1,
        )
        .await
        .unwrap();
        let second = upsert_student(
            &mut conn,
            "23-A0400-0249-A02",
            "CHEVEZ GARCIA NOHELIA DEL SOCORRO",
            None,
            2,
        )
        .await
        .unwrap();
        drop(conn);

        assert_eq!(first, second);

        let students: Vec<(String, String, Option<String>, String)> = sqlx::query_as(
            "SELECT carnet, carnet_base, email, name FROM students",
        )
        .fetch_all(&pool)
        .await
        .unwrap();
        assert_eq!(students.len(), 1);
        assert_eq!(students[0].0, "23-A0400-0249-A02");
        assert_eq!(students[0].1, "23-A0400-0249");
        assert_eq!(
            students[0].2.as_deref(),
            Some("nohelia@est.ulsa.edu.ni")
        );
        assert_eq!(students[0].3, "CHEVEZ GARCIA NOHELIA DEL SOCORRO");

        let mut conn = pool.acquire().await.unwrap();
        let third = upsert_student(
            &mut conn,
            "23-A0400-0249",
            "CHEVEZ GARCIA NOHELIA DEL SOCORRO",
            None,
            3,
        )
        .await
        .unwrap();
        drop(conn);
        assert_eq!(first, third);

        let carnet: String = sqlx::query_scalar("SELECT carnet FROM students LIMIT 1")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(carnet, "23-A0400-0249-A02");
    }
}
