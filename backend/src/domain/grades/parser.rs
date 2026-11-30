use crate::domain::attendance::parser::parse_date_header;
use crate::domain::error::EngineError;
use crate::domain::grades::model::{
    AggregateColumn, AggregateKind, EvaluationColumn, GradeRecord, GradeValue, MaxScoreSource,
    ParseWarning, ParsedGradebook,
};
use crate::domain::parsing::metadata::parse_metadata;
use crate::domain::parsing::sheet::{
    Sheet, collapse_whitespace, detect_program_column, find_column, has_data, most_common_value,
    normalize_header,
};

pub fn parse_gradebook(bytes: &[u8]) -> Result<ParsedGradebook, EngineError> {
    let sheet = crate::domain::parsing::sheet::read_sheet(bytes)?;
    parse_gradebook_sheet(&sheet)
}

pub fn parse_gradebook_sheet(sheet: &Sheet) -> Result<ParsedGradebook, EngineError> {
    let carnet_index = find_column(&sheet.headers, &["CARNET"])
        .ok_or_else(|| EngineError::UnsupportedSheet("Falta la columna CARNET".to_string()))?;
    let name_index = find_column(&sheet.headers, &["ALUMNO", "NOMBRE", "ESTUDIANTE"])
        .ok_or_else(|| EngineError::UnsupportedSheet("Falta la columna Alumno".to_string()))?;
    let email_index = find_column(
        &sheet.headers,
        &["CORREO", "EMAIL", "E-MAIL", "CORREO ELECTRONICO"],
    );
    let identity_last = email_index.unwrap_or(name_index);

    let mut aggregates = Vec::new();
    let mut evaluation_candidates = Vec::new();
    let mut date_indices = Vec::new();

    for (index, header) in sheet.headers.iter().enumerate() {
        let Some(header) = header.as_deref() else {
            continue;
        };
        let header = collapse_whitespace(header);
        if header.is_empty() {
            continue;
        }

        if let Some(kind) = aggregate_kind(&header) {
            aggregates.push(AggregateColumn {
                name: header.clone(),
                index,
                kind,
                weight_percent: parse_weight_percent(&header),
            });
            continue;
        }

        if is_cec_header(&header) {
            evaluation_candidates.push(EvaluationCandidate {
                index,
                name: "Evaluación Docente".to_string(),
                weight_percent: parse_weight_percent(&header),
            });
            continue;
        }

        if parse_date_header(&header).is_some() {
            date_indices.push(index);
            continue;
        }

        if index <= identity_last || is_key_header(&header) {
            continue;
        }

        evaluation_candidates.push(EvaluationCandidate {
            index,
            name: header,
            weight_percent: None,
        });
    }

    // La carrera (IMS/IEM) viene en una columna sin encabezado.
    let excluded_for_program: Vec<usize> = aggregates
        .iter()
        .map(|column| column.index)
        .chain(evaluation_candidates.iter().map(|column| column.index))
        .chain(date_indices.iter().copied())
        .collect();
    let program_index = detect_program_column(sheet, identity_last, &excluded_for_program);

    evaluation_candidates.retain(|candidate| Some(candidate.index) != program_index);
    evaluation_candidates.sort_by_key(|candidate| candidate.index);

    if evaluation_candidates.is_empty() {
        return Err(EngineError::NoEvaluations);
    }

    let mut warnings = Vec::new();

    for (index, header) in sheet.headers.iter().enumerate() {
        if header.is_some() || Some(index) == program_index {
            continue;
        }
        if has_data(sheet, index) {
            warnings.push(
                ParseWarning::new(
                    "unclassified_column",
                    "Hay una columna sin encabezado con datos; se ignoró.",
                )
                .at_column(index),
            );
        }
    }

    let mut records = Vec::new();
    let mut seen_carnets: Vec<String> = Vec::new();

    for (row_index, row) in sheet.data_rows() {
        let carnet = sheet
            .column_value(row, carnet_index)
            .map(str::trim)
            .unwrap_or_default()
            .to_string();

        if carnet.is_empty() {
            if row.iter().any(|cell| {
                cell.as_deref()
                    .is_some_and(|value| !value.trim().is_empty())
            }) {
                warnings.push(
                    ParseWarning::new(
                        "missing_carnet",
                        "Fila con datos pero sin carnet; se ignoró.",
                    )
                    .at_row(row_index),
                );
            }
            continue;
        }

        if seen_carnets.iter().any(|seen| seen == &carnet) {
            warnings.push(
                ParseWarning::new(
                    "duplicate_carnet",
                    format!(
                        "El carnet {carnet} aparece más de una vez; se conservó la primera fila."
                    ),
                )
                .at_row(row_index),
            );
            continue;
        }
        seen_carnets.push(carnet.clone());

        let name = sheet
            .column_value(row, name_index)
            .map(|value| value.trim().to_string())
            .unwrap_or_default();

        if name.is_empty() {
            warnings.push(
                ParseWarning::new("missing_name", "Estudiante sin nombre.").at_row(row_index),
            );
        }

        let email = email_index
            .and_then(|index| sheet.column_value(row, index))
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());

        let program = program_index
            .and_then(|index| sheet.column_value(row, index))
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());

        let grades = evaluation_candidates
            .iter()
            .map(|candidate| parse_cell(sheet.column_value(row, candidate.index)))
            .collect::<Vec<_>>();

        let aggregate_values = aggregates
            .iter()
            .map(|column| parse_cell(sheet.column_value(row, column.index)))
            .collect::<Vec<_>>();

        records.push(GradeRecord {
            carnet,
            name,
            email,
            program,
            grades,
            aggregates: aggregate_values,
        });
    }

    if records.is_empty() {
        return Err(EngineError::NoStudents);
    }

    let exa_weight = aggregates
        .iter()
        .find(|column| column.kind == AggregateKind::Exa)
        .and_then(|column| column.weight_percent);

    let evaluations = evaluation_candidates
        .iter()
        .enumerate()
        .map(|(position, candidate)| {
            let values = records
                .iter()
                .filter_map(|record| record.grades.get(position))
                .cloned()
                .collect::<Vec<_>>();

            let (max_score, source) = infer_max_score(
                &values,
                candidate.weight_percent,
                &candidate.name,
                exa_weight,
            );

            EvaluationColumn {
                name: candidate.name.clone(),
                index: candidate.index,
                max_score,
                max_score_source: source,
                weight_percent: candidate.weight_percent,
            }
        })
        .collect::<Vec<_>>();

    let mut metadata = parse_metadata(&sheet.metadata_lines);
    metadata.program_label = most_common_value(sheet, program_index);

    let mut gradebook = ParsedGradebook {
        metadata,
        evaluations,
        aggregates,
        records,
        warnings,
    };

    check_consistency(&mut gradebook);
    Ok(gradebook)
}

fn check_consistency(gradebook: &mut ParsedGradebook) {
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

#[derive(Debug, Clone)]
struct EvaluationCandidate {
    index: usize,
    name: String,
    weight_percent: Option<f64>,
}

fn is_key_header(header: &str) -> bool {
    matches!(
        normalize_header(header).as_str(),
        "CARNET"
            | "ALUMNO"
            | "NOMBRE"
            | "ESTUDIANTE"
            | "CORREO"
            | "EMAIL"
            | "E-MAIL"
            | "CORREO ELECTRONICO"
            | "#"
            | "NO."
            | "N°"
            | "NUM"
            | "N"
            | "%"
            | "PORCENTAJE"
    )
}

fn aggregate_kind(header: &str) -> Option<AggregateKind> {
    let compact = normalize_header(header).replace(' ', "");
    if compact.starts_with("ACU[") {
        Some(AggregateKind::Acu)
    } else if compact.starts_with("EXA[") {
        Some(AggregateKind::Exa)
    } else if compact == "NP" || compact.starts_with("NP[") {
        Some(AggregateKind::Np)
    } else if compact.starts_with("NOTAFINAL") {
        Some(AggregateKind::Final)
    } else {
        None
    }
}

fn is_cec_header(header: &str) -> bool {
    normalize_header(header)
        .replace(' ', "")
        .starts_with("CEC[")
}

pub fn parse_weight_percent(header: &str) -> Option<f64> {
    let compact = normalize_header(header).replace(' ', "");
    let open = compact.find('[')?;
    let close = compact[open..].find(']')? + open;
    let value = compact[open + 1..close].trim_end_matches('%');
    value.parse::<f64>().ok()
}

fn infer_max_score(
    values: &[GradeValue],
    weight_percent: Option<f64>,
    name: &str,
    exa_weight: Option<f64>,
) -> (Option<f64>, MaxScoreSource) {
    let totals: Vec<f64> = values
        .iter()
        .filter_map(|value| match value {
            GradeValue::Fraction { total, .. } if *total > 0.0 => Some(*total),
            _ => None,
        })
        .collect();

    if !totals.is_empty() {
        let mut best = (0.0_f64, 0_usize);
        for total in &totals {
            let count = totals
                .iter()
                .filter(|candidate| *candidate == total)
                .count();
            if count > best.1 || (count == best.1 && *total > best.0) {
                best = (*total, count);
            }
        }
        return (Some(best.0), MaxScoreSource::Fraction);
    }

    if let Some(weight) = weight_percent {
        return (Some(weight), MaxScoreSource::Weight);
    }

    if normalize_header(name).starts_with("EXAMEN")
        && let Some(weight) = exa_weight.filter(|weight| *weight > 0.0)
    {
        return (Some(weight), MaxScoreSource::Weight);
    }

    let observed =
        values
            .iter()
            .filter_map(GradeValue::raw_score)
            .fold(None, |max, value| match max {
                Some(current) if current >= value => Some(current),
                _ => Some(value),
            });

    match observed {
        Some(value) if value > 0.0 => (Some(value), MaxScoreSource::Observed),
        _ => (None, MaxScoreSource::Unknown),
    }
}

/// Interpreta una celda de nota del sistema académico.
pub fn parse_cell(cell: Option<&str>) -> GradeValue {
    let Some(raw) = cell else {
        return GradeValue::Absent;
    };

    let value = raw.trim();
    if value.is_empty() {
        return GradeValue::Absent;
    }

    let upper = value.to_uppercase();
    if upper == "NP" || upper == "N/P" {
        return GradeValue::Absent;
    }
    if upper == "RM" {
        return GradeValue::Withdrawn;
    }

    if let Some((obtained, total)) = value.split_once('/') {
        let obtained = obtained.trim().replace(',', ".");
        let total = total.trim().replace(',', ".");
        if let (Ok(obtained), Ok(total)) = (obtained.parse::<f64>(), total.parse::<f64>())
            && total > 0.0
        {
            return GradeValue::Fraction { obtained, total };
        }
    }

    let numeric = value.replace(',', ".");
    if let Ok(number) = numeric.parse::<f64>() {
        return GradeValue::Numeric(number);
    }

    GradeValue::Label(upper)
}

#[cfg(test)]
mod tests;
