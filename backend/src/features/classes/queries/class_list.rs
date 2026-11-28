use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::features::classes::dto::ClassListItem;

pub async fn load_class_list(pool: &SqlitePool, scope: &str) -> AppResult<Vec<ClassListItem>> {
    let filter = match scope {
        "archived" => "cg.archived_at IS NOT NULL",
        "all" => "1 = 1",
        _ => "cg.archived_at IS NULL",
    };
    let order = if scope == "archived" {
        "cg.archived_at DESC, c.name ASC"
    } else {
        "cg.pinned DESC, COALESCE(cg.last_opened_at, last_import_at, 0) DESC, c.name ASC"
    };

    let sql = format!(
        "SELECT cg.id, p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label, cg.pinned, cg.archived_at, \
                cg.last_opened_at, cg.open_count, \
                (SELECT COUNT(*) FROM enrollments e WHERE e.class_group_id = cg.id) AS student_count, \
                (SELECT COUNT(*) FROM partials pa WHERE pa.class_group_id = cg.id) AS partial_count, \
                (SELECT MAX(i.imported_at) FROM imports i \
                 JOIN partials pa ON pa.id = i.partial_id \
                 WHERE pa.class_group_id = cg.id) AS last_import_at \
         FROM class_groups cg \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE {filter} \
         ORDER BY {order}"
    );

    let rows = sqlx::query(&sql).fetch_all(pool).await?;
    let mut items = Vec::new();

    for row in rows {
        let class_group_id: i64 = row.try_get("id")?;

        let average_final: Option<f64> = sqlx::query_scalar(
            "SELECT AVG(final) FROM ( \
                SELECT e.id, AVG(pr.np) AS final \
                FROM enrollments e \
                JOIN partial_results pr ON pr.enrollment_id = e.id \
                WHERE e.class_group_id = ? AND pr.np IS NOT NULL \
                GROUP BY e.id \
             )",
        )
        .bind(class_group_id)
        .fetch_one(pool)
        .await?;

        let approved_count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM ( \
                SELECT e.id \
                FROM enrollments e \
                JOIN partial_results pr ON pr.enrollment_id = e.id \
                WHERE e.class_group_id = ? AND pr.np IS NOT NULL \
                GROUP BY e.id \
                HAVING AVG(pr.np) >= 70 \
             )",
        )
        .bind(class_group_id)
        .fetch_one(pool)
        .await?;

        let attendance_pct: Option<f64> = sqlx::query_scalar(
            "SELECT SUM(CASE WHEN ar.state = 'present' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0) \
             FROM attendance_records ar \
             JOIN enrollments e ON e.id = ar.enrollment_id \
             WHERE e.class_group_id = ? AND ar.state IN ('present', 'absent', 'justified')",
        )
        .bind(class_group_id)
        .fetch_one(pool)
        .await?;

        let archived_at: Option<i64> = row.try_get("archived_at")?;

        items.push(ClassListItem {
            class_group_id,
            period: row.try_get("period")?,
            course_code: row.try_get("course_code")?,
            course_name: row.try_get("course_name")?,
            group_label: row.try_get("group_label")?,
            year_label: row.try_get("year_label")?,
            program_label: row.try_get("program_label")?,
            student_count: row.try_get("student_count")?,
            partial_count: row.try_get("partial_count")?,
            average_final,
            approved_count,
            attendance_pct,
            last_import_at: row.try_get("last_import_at")?,
            last_opened_at: row.try_get("last_opened_at")?,
            pinned: row.try_get::<i64, _>("pinned")? != 0,
            archived: archived_at.is_some(),
            archived_at,
            open_count: row.try_get("open_count")?,
        });
    }

    Ok(items)
}
