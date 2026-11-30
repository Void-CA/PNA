use crate::domain::grades::model::{GradeValue, ParseWarning, ParsedGradebook};

pub(super) fn check_consistency(gradebook: &mut ParsedGradebook) {
    let mut warnings = Vec::new();

    for (row_index, record) in gradebook.records.iter().enumerate() {
        if let Some(official) = gradebook.official_np(record) {
            let computed = gradebook.computed_np(record);
            if (official - computed).abs() > 0.01 {
                warnings.push(
                    ParseWarning::new(
                        "np_mismatch",
                        format!(
                            "{}: NP oficial {official} no coincide con la suma calculada {computed}.",
                            record.carnet
                        ),
                    )
                    .at_row(row_index),
                );
            }
        }
    }

    if let Some(cec_position) = gradebook
        .evaluations
        .iter()
        .position(|evaluation| evaluation.name == "Evaluación Docente")
    {
        let applied = gradebook
            .records
            .iter()
            .filter_map(|record| record.grades.get(cec_position))
            .any(GradeValue::is_applied);

        if !applied {
            warnings.push(ParseWarning::new(
                "cec_not_applied",
                "La evaluación docente (CEC) está como NSP en todas las filas.",
            ));
        }
    }

    gradebook.warnings.extend(warnings);
}
