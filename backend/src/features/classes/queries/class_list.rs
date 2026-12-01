use std::collections::HashMap;

use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::domain::{PASSING_SCORE, course_result};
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
                (SELECT COUNT(*) FROM partials pa WHERE pa.class_group_id = cg.id \
                 AND pa.status = 'closed') AS closed_partials, \
                (SELECT MAX(i.imported_at) FROM imports i \
                 JOIN partials pa ON pa.id = i.partial_id \
                 WHERE pa.class_group_id = cg.id AND i.active = 1) AS last_import_at \
         FROM class_groups cg \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE {filter} \
         ORDER BY {order}"
    );

    let rows = sqlx::query(&sql).fetch_all(pool).await?;

    // Notas por clase y matrícula. La nota final se calcula en el dominio para
    // que la lista use exactamente la misma regla que el detalle de la clase.
    let grade_rows = sqlx::query(
        "SELECT e.class_group_id, e.id AS enrollment_id, pa.ordinal, pr.np, pr.final_grade \
         FROM enrollments e \
         JOIN partial_results pr ON pr.enrollment_id = e.id \
         JOIN partials pa ON pa.id = pr.partial_id \
         WHERE pr.np IS NOT NULL OR pr.final_grade IS NOT NULL \
         ORDER BY pa.ordinal",
    )
    .fetch_all(pool)
    .await?;

    #[derive(Default)]
    struct CourseInputs {
        np1: Option<f64>,
        np2: Option<f64>,
        official_final: Option<f64>,
    }

    let mut inputs: HashMap<(i64, i64), CourseInputs> = HashMap::new();
    for row in grade_rows {
        let key = (
            row.try_get::<i64, _>("class_group_id")?,
            row.try_get::<i64, _>("enrollment_id")?,
        );
        let ordinal: i64 = row.try_get("ordinal")?;
        let np: Option<f64> = row.try_get("np")?;
        let official_final: Option<f64> = row.try_get("final_grade")?;
        let entry = inputs.entry(key).or_default();
        match ordinal {
            1 => entry.np1 = np,
            2 => entry.np2 = np,
            _ => {}
        }
        if entry.official_final.is_none() {
            entry.official_final = official_final;
        }
    }

    // Asistencia agregada por clase. `other` cuenta como registrada, igual que
    // en `AttendanceAnalysis`; `not_recorded` queda fuera del denominador.
    let attendance_rows = sqlx::query(
        "SELECT e.class_group_id, \
                SUM(CASE WHEN ar.state = 'present' THEN 1 ELSE 0 END) AS present, \
                SUM(CASE WHEN ar.state != 'not_recorded' THEN 1 ELSE 0 END) AS recorded \
         FROM attendance_records ar \
         JOIN enrollments e ON e.id = ar.enrollment_id \
         GROUP BY e.class_group_id",
    )
    .fetch_all(pool)
    .await?;

    let attendance_pct_by_class: HashMap<i64, Option<f64>> = attendance_rows
        .into_iter()
        .map(|row| {
            let class_group_id: i64 = row.try_get("class_group_id")?;
            let present: i64 = row.try_get("present")?;
            let recorded: i64 = row.try_get("recorded")?;
            let pct = if recorded > 0 {
                Some(present as f64 / recorded as f64 * 100.0)
            } else {
                None
            };
            Ok((class_group_id, pct))
        })
        .collect::<AppResult<HashMap<_, _>>>()?;

    let mut items = Vec::new();

    for row in rows {
        let class_group_id: i64 = row.try_get("id")?;
        let archived_at: Option<i64> = row.try_get("archived_at")?;
        let closed_partials: i64 = row.try_get("closed_partials")?;
        let finals_are_definitive = closed_partials >= 2;

        let mut finals = inputs
            .iter()
            .filter(|((class_id, _), _)| *class_id == class_group_id)
            .map(|(_, input)| {
                course_result(
                    input.np1,
                    input.np2,
                    input.official_final,
                    finals_are_definitive,
                )
            })
            .filter_map(|result| result.final_grade)
            .collect::<Vec<_>>();
        finals.sort_by(|left, right| {
            left.partial_cmp(right)
                .unwrap_or(std::cmp::Ordering::Equal)
        });

        let average_final = if finals.is_empty() {
            None
        } else {
            Some(finals.iter().sum::<f64>() / finals.len() as f64)
        };
        let approved_count = finals
            .iter()
            .filter(|grade| **grade >= PASSING_SCORE)
            .count() as i64;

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
            finals_are_definitive,
            attendance_pct: attendance_pct_by_class
                .get(&class_group_id)
                .copied()
                .flatten(),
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
