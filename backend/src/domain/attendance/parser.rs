use crate::domain::attendance::model::{
    AttendanceRecord, AttendanceSession, AttendanceState, ParsedAttendance,
};
use crate::domain::error::EngineError;
use crate::domain::grades::model::ParseWarning;
use crate::domain::parsing::metadata::parse_metadata;
use crate::domain::parsing::sheet::{
    Sheet, collapse_whitespace, detect_program_column, find_column, most_common_value,
    normalize_header,
};

pub fn parse_attendance(bytes: &[u8]) -> Result<ParsedAttendance, EngineError> {
    let sheet = crate::domain::parsing::sheet::read_sheet(bytes)?;
    parse_attendance_sheet(&sheet)
}

pub fn parse_attendance_sheet(sheet: &Sheet) -> Result<ParsedAttendance, EngineError> {
    let carnet_index = find_column(&sheet.headers, &["CARNET"])
        .ok_or_else(|| EngineError::UnsupportedSheet("Falta la columna CARNET".to_string()))?;
    let name_index = find_column(&sheet.headers, &["ALUMNO", "NOMBRE", "ESTUDIANTE"])
        .ok_or_else(|| EngineError::UnsupportedSheet("Falta la columna Alumno".to_string()))?;
    let email_index = find_column(
        &sheet.headers,
        &["CORREO", "EMAIL", "E-MAIL", "CORREO ELECTRONICO"],
    );
    let percent_index = find_column(&sheet.headers, &["%", "PORCENTAJE", "ASISTENCIA"]);
    let identity_last = email_index.unwrap_or(name_index);

    let metadata = parse_metadata(&sheet.metadata_lines);
    let year = metadata.year();

    let mut session_columns: Vec<(usize, String, (u32, u32))> = Vec::new();
    let mut date_indices = Vec::new();

    for (index, header) in sheet.headers.iter().enumerate() {
        let Some(header) = header.as_deref() else {
            continue;
        };
        let header = collapse_whitespace(header);
        if header.is_empty() {
            continue;
        }
        if Some(index) == percent_index {
            continue;
        }
        if let Some((month, day)) = parse_date_header(&header) {
            date_indices.push(index);
            session_columns.push((index, header, (month, day)));
        }
    }

    if session_columns.is_empty() {
        return Err(EngineError::NoSessions);
    }

    let excluded_for_program: Vec<usize> = session_columns
        .iter()
        .map(|(index, _, _)| *index)
        .chain(percent_index.iter().copied())
        .collect();
    let program_index = detect_program_column(sheet, identity_last, &excluded_for_program);

    let mut warnings = Vec::new();
    let mut sessions = Vec::new();
    let mut valid_columns = Vec::new();
    let mut used_dates: Vec<String> = Vec::new();

    for (index, label, (month, day)) in session_columns {
        let date = iso_date(year, month, day);

        if let Some(date) = &date {
            if used_dates.iter().any(|used| used == date) {
                warnings.push(
                    ParseWarning::new(
                        "duplicate_session",
                        format!("La fecha {date} aparece más de una vez; se ignoró la segunda."),
                    )
                    .at_column(index),
                );
                continue;
            }
            used_dates.push(date.clone());
        }

        let position = sessions.len();
        sessions.push(AttendanceSession {
            date,
            label: label.clone(),
            position,
            held: false,
        });
        valid_columns.push((index, label, (month, day)));
    }

    let mut records = Vec::new();
    let mut seen_carnets: Vec<String> = Vec::new();
    let mut unknown_symbols: Vec<String> = Vec::new();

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

        let program = program_index
            .and_then(|index| sheet.column_value(row, index))
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());

        let states = valid_columns
            .iter()
            .map(|(index, _, _)| {
                let raw = sheet.column_value(row, *index).unwrap_or_default();
                let state = AttendanceState::parse(raw);
                if let AttendanceState::Other(symbol) = &state
                    && !unknown_symbols.iter().any(|known| known == symbol)
                {
                    unknown_symbols.push(symbol.clone());
                }
                state
            })
            .collect::<Vec<_>>();

        let official_percent = percent_index
            .and_then(|index| sheet.column_value(row, index))
            .and_then(parse_percent);

        records.push(AttendanceRecord {
            carnet,
            name,
            program,
            states,
            official_percent,
        });
    }

    if records.is_empty() {
        return Err(EngineError::NoStudents);
    }

    for (position, session) in sessions.iter_mut().enumerate() {
        session.held = records.iter().any(|record| {
            record
                .states
                .get(position)
                .is_some_and(AttendanceState::is_recorded)
        });
    }

    for symbol in unknown_symbols {
        warnings.push(ParseWarning::new(
            "unknown_attendance_symbol",
            format!("Símbolo de asistencia no reconocido: '{symbol}'."),
        ));
    }

    if let Some(index) = program_index
        && sheet
            .headers
            .get(index)
            .and_then(|header| header.as_deref())
            .is_none()
    {
        warnings.push(
            ParseWarning::new(
                "program_column",
                "La carrera se detectó en una columna sin encabezado.",
            )
            .at_column(index),
        );
    }

    let mut metadata = parse_metadata(&sheet.metadata_lines);
    metadata.program_label = most_common_value(sheet, program_index);

    Ok(ParsedAttendance {
        metadata,
        sessions,
        records,
        warnings,
    })
}

fn parse_percent(value: &str) -> Option<f64> {
    let value = value.trim().trim_end_matches('%').replace(',', ".");
    let parsed = value.parse::<f64>().ok()?;
    if parsed > 0.0 && parsed <= 1.0 {
        Some(parsed * 100.0)
    } else {
        Some(parsed)
    }
}

pub fn looks_like_attendance_sheet(sheet: &Sheet) -> bool {
    let has_percent = find_column(&sheet.headers, &["%", "PORCENTAJE", "ASISTENCIA"]).is_some();
    let date_columns = sheet
        .headers
        .iter()
        .filter(|header| {
            header
                .as_deref()
                .map(collapse_whitespace)
                .and_then(|header| parse_date_header(&header))
                .is_some()
        })
        .count();

    date_columns >= 2 && (has_percent || !has_grade_columns(sheet))
}

fn has_grade_columns(sheet: &Sheet) -> bool {
    sheet.headers.iter().any(|header| {
        header
            .as_deref()
            .map(normalize_header)
            .is_some_and(|header| {
                let compact = header.replace(' ', "");
                compact.starts_with("ACU[")
                    || compact.starts_with("EXA[")
                    || compact.starts_with("CEC[")
                    || compact == "NP"
                    || compact.starts_with("NOTAFINAL")
            })
    })
}

/// Parsea una fecha de encabezado como `Sep 08`, `Set 08` o `Dic 01`.
///
/// Devuelve `(mes, día)`. El año se resuelve con el periodo de la hoja.
pub fn parse_date_header(header: &str) -> Option<(u32, u32)> {
    let normalized = header.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut parts = normalized.split(' ');
    let month = parts.next()?;
    let day = parts.next()?;

    let month = month_number(month)?;
    let day = day.trim_end_matches(['.', ',']).parse::<u32>().ok()?;

    if !(1..=31).contains(&day) {
        return None;
    }

    Some((month, day))
}

fn month_number(value: &str) -> Option<u32> {
    let prefix = value
        .chars()
        .filter(|c| c.is_ascii_alphabetic())
        .take(3)
        .collect::<String>()
        .to_uppercase();

    match prefix.as_str() {
        "ENE" | "JAN" => Some(1),
        "FEB" => Some(2),
        "MAR" => Some(3),
        "ABR" | "APR" => Some(4),
        "MAY" => Some(5),
        "JUN" => Some(6),
        "JUL" => Some(7),
        "AGO" | "AUG" => Some(8),
        "SEP" | "SET" => Some(9),
        "OCT" => Some(10),
        "NOV" => Some(11),
        "DIC" | "DEC" => Some(12),
        _ => None,
    }
}

pub fn iso_date(year: Option<i32>, month: u32, day: u32) -> Option<String> {
    let year = year?;
    Some(format!("{year:04}-{month:02}-{day:02}"))
}

#[cfg(test)]
mod tests;
