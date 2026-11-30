use sqlx::SqliteConnection;

use crate::app::error::AppResult;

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

pub(super) async fn upsert_class_group(
    conn: &mut SqliteConnection,
    period_id: i64,
    course_id: i64,
    group_label: &str,
    year_label: Option<&str>,
    program_label: Option<&str>,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO class_groups \
         (period_id, course_id, group_label, year_label, program_label, \
          pinned, archived_at, last_opened_at, open_count, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, 0, NULL, NULL, 0, ?, ?) \
         ON CONFLICT(period_id, course_id, group_label) DO UPDATE SET \
            year_label = COALESCE(excluded.year_label, class_groups.year_label), \
            program_label = COALESCE(excluded.program_label, class_groups.program_label), \
            updated_at = excluded.updated_at \
         RETURNING id",
    )
    .bind(period_id)
    .bind(course_id)
    .bind(group_label)
    .bind(year_label)
    .bind(program_label)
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
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO students (carnet, name, email, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?) \
         ON CONFLICT(carnet) DO UPDATE SET \
            name = excluded.name, \
            email = COALESCE(excluded.email, students.email), \
            updated_at = excluded.updated_at \
         RETURNING id",
    )
    .bind(carnet)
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
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO enrollments (class_group_id, student_id, created_at) VALUES (?, ?, ?) \
         ON CONFLICT(class_group_id, student_id) DO UPDATE SET class_group_id = excluded.class_group_id \
         RETURNING id",
    )
    .bind(class_group_id)
    .bind(student_id)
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
        "INSERT INTO partials (class_group_id, ordinal, label, created_at) VALUES (?, ?, ?, ?) \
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
