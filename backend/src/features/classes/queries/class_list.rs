use std::collections::HashMap;

use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::domain::{PASSING_SCORE, final_grade};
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
                 AND ( \
                   EXISTS ( \
                     SELECT 1 FROM aggregate_columns ac \
                     JOIN partial_results pr ON pr.partial_id = ac.partial_id \
                     WHERE ac.partial_id = pa.id AND ac.kind = 'exa' \
                       AND (ac.weight_percent IS NULL OR ac.weight_percent > 0) \
                       AND pr.exa > 0 \
                   ) \
                   OR EXISTS ( \
                     SELECT 1 FROM evaluations ev \
                     JOIN grades g ON g.evaluation_id = ev.id \
                     WHERE ev.partial_id = pa.id \
                       AND ev.kind = 'exam' \
                       AND COALESCE(g.numeric_value, g.obtained) > 0 \
                   ) \
                 )) AS closed_partials, \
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
        "SELECT e.class_group_id, e.id AS enrollment_id, pr.np \
         FROM enrollments e \
         JOIN partial_results pr ON pr.enrollment_id = e.id \
         WHERE pr.np IS NOT NULL",
    )
    .fetch_all(pool)
    .await?;

    let mut nps: HashMap<(i64, i64), Vec<f64>> = HashMap::new();
    for row in grade_rows {
        let key = (
            row.try_get::<i64, _>("class_group_id")?,
            row.try_get::<i64, _>("enrollment_id")?,
        );
        nps.entry(key).or_default().push(row.try_get("np")?);
    }

    let mut finals_by_class: HashMap<i64, Vec<f64>> = HashMap::new();
    for ((class_group_id, _), values) in &nps {
        if values.len() != 2 {
            continue;
        }
        finals_by_class
            .entry(*class_group_id)
            .or_default()
            .push(final_grade(values[0], values[1]));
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
        let finals = finals_by_class.get(&class_group_id);
        let average_final = finals.map(|values| values.iter().sum::<f64>() / values.len() as f64);
        let approved_count = finals
            .map(|values| {
                values
                    .iter()
                    .filter(|grade| **grade >= PASSING_SCORE)
                    .count() as i64
            })
            .unwrap_or(0);

        let archived_at: Option<i64> = row.try_get("archived_at")?;
        let closed_partials: i64 = row.try_get("closed_partials")?;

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
            finals_are_definitive: closed_partials >= 2,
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
