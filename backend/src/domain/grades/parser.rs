mod cell;
mod columns;
mod consistency;

use crate::domain::attendance::parser::parse_date_header;
use crate::domain::error::EngineError;
pub use cell::parse_cell;
use columns::{
    EvaluationCandidate, aggregate_kind, infer_max_score, is_cec_header, is_exam_header,
    is_key_header,
};
use consistency::check_consistency;

use crate::domain::grades::model::{
    AggregateColumn, AggregateKind, EvaluationColumn, EvaluationKind, GradeRecord, ParseWarning,
    ParsedGradebook,
};
use crate::domain::parsing::metadata::parse_metadata;
use crate::domain::parsing::sheet::{
    Sheet, collapse_whitespace, detect_program_column, find_column, has_data, most_common_value,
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
                kind: EvaluationKind::Ordinary,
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
            kind: if is_exam_header(&header) {
                EvaluationKind::Exam
            } else {
                EvaluationKind::Ordinary
            },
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
                kind: candidate.kind,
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

pub use columns::parse_weight_percent;

#[cfg(test)]
mod tests;
