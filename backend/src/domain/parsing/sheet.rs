use std::io::Cursor;

use calamine::{Data, Reader, Sheets, open_workbook_auto_from_rs};

use crate::domain::error::EngineError;

/// Hoja de cálculo leída con los índices originales de columna preservados.
#[derive(Debug, Clone)]
pub struct Sheet {
    pub name: String,
    pub rows: Vec<Vec<Option<String>>>,
    pub header_index: usize,
    pub headers: Vec<Option<String>>,
    pub metadata_lines: Vec<String>,
}

impl Sheet {
    pub fn data_rows(&self) -> impl Iterator<Item = (usize, &Vec<Option<String>>)> {
        self.rows.iter().enumerate().skip(self.header_index + 1)
    }

    pub fn header(&self, index: usize) -> Option<&str> {
        self.headers.get(index).and_then(|value| value.as_deref())
    }

    pub fn normalized_header(&self, index: usize) -> Option<String> {
        self.header(index).map(normalize_header)
    }

    pub fn column_value<'a>(&self, row: &'a [Option<String>], index: usize) -> Option<&'a str> {
        row.get(index).and_then(|value| value.as_deref())
    }
}

pub fn read_sheet(bytes: &[u8]) -> Result<Sheet, EngineError> {
    if bytes.is_empty() {
        return Err(EngineError::EmptyInput);
    }

    let cursor = Cursor::new(bytes);
    let mut workbook: Sheets<_> = open_workbook_auto_from_rs(cursor)
        .map_err(|error| EngineError::ExcelError(error.to_string()))?;

    let sheet_names = workbook.sheet_names();
    if sheet_names.is_empty() {
        return Err(EngineError::ExcelError(
            "El libro no tiene hojas".to_string(),
        ));
    }

    let mut selected: Option<(String, Vec<Vec<Option<String>>>)> = None;

    for name in sheet_names {
        let range = workbook
            .worksheet_range(&name)
            .map_err(|error| EngineError::ExcelError(error.to_string()))?;
        let rows = into_rows(&range);

        if find_header_index(&rows).is_some() {
            selected = Some((name, rows));
            break;
        }
    }

    let Some((name, rows)) = selected else {
        return Err(EngineError::UnsupportedSheet(
            "No se encontró una fila de encabezado con CARNET y Alumno".to_string(),
        ));
    };

    let header_index = find_header_index(&rows).ok_or_else(|| {
        EngineError::UnsupportedSheet("No se encontró la fila de encabezado".to_string())
    })?;

    let headers = rows[header_index].clone();
    let metadata_lines = rows[..header_index]
        .iter()
        .flat_map(|row| row.iter().filter_map(|cell| cell.clone()))
        .collect();

    Ok(Sheet {
        name,
        rows,
        header_index,
        headers,
        metadata_lines,
    })
}

fn into_rows(range: &calamine::Range<Data>) -> Vec<Vec<Option<String>>> {
    range
        .rows()
        .map(|row| {
            row.iter()
                .map(|cell| {
                    let value = cell.to_string();
                    let value = value.trim();
                    if value.is_empty() {
                        None
                    } else {
                        Some(value.to_string())
                    }
                })
                .collect()
        })
        .collect()
}

fn find_header_index(rows: &[Vec<Option<String>>]) -> Option<usize> {
    rows.iter().position(|row| {
        let normalized = row
            .iter()
            .filter_map(|cell| cell.as_deref())
            .map(normalize_header);
        let mut has_carnet = false;
        let mut has_name = false;

        for header in normalized {
            if header == "CARNET" {
                has_carnet = true;
            }
            if header == "ALUMNO" || header == "NOMBRE" || header == "ESTUDIANTE" {
                has_name = true;
            }
        }

        has_carnet && has_name
    })
}

pub fn normalize_header(value: &str) -> String {
    collapse_whitespace(value).to_uppercase()
}

pub fn collapse_whitespace(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

pub fn find_column(headers: &[Option<String>], candidates: &[&str]) -> Option<usize> {
    headers.iter().position(|header| {
        header
            .as_deref()
            .map(normalize_header)
            .is_some_and(|header| candidates.iter().any(|candidate| header == *candidate))
    })
}

pub fn has_data(sheet: &Sheet, index: usize) -> bool {
    sheet.data_rows().any(|(_, row)| {
        sheet
            .column_value(row, index)
            .is_some_and(|value| !value.trim().is_empty())
    })
}

/// Encuentra la columna que contiene la carrera o programa (IMS, IEM, ...).
///
/// Los archivos oficiales la dejan sin encabezado, entre `Correo`/`Alumno` y
/// las primeras evaluaciones o fechas.
pub fn detect_program_column(
    sheet: &Sheet,
    identity_last_index: usize,
    excluded: &[usize],
) -> Option<usize> {
    let mut best: Option<(usize, usize)> = None;

    for (index, header) in sheet.headers.iter().enumerate() {
        if index <= identity_last_index || excluded.contains(&index) {
            continue;
        }

        let explicit = header
            .as_deref()
            .map(normalize_header)
            .is_some_and(|header| {
                matches!(
                    header.as_str(),
                    "GRUPO" | "CARRERA" | "PROGRAMA" | "GRUPO/CARRERA" | "PROGRAMA ACADEMICO"
                )
            });

        let blank = header
            .as_deref()
            .is_none_or(|value| value.trim().is_empty());
        if !explicit && !blank {
            continue;
        }

        let mut count = 0;
        let mut valid = true;

        for (_, row) in sheet.data_rows() {
            if let Some(value) = sheet.column_value(row, index) {
                let value = value.trim();
                if value.is_empty() {
                    continue;
                }
                if value.chars().count() > 16 {
                    valid = false;
                    break;
                }
                count += 1;
            }
        }

        if valid && count > 0 && best.is_none_or(|(_, best_count)| count > best_count) {
            best = Some((index, count));
        }
    }

    best.map(|(index, _)| index)
}

/// Valor más frecuente de una columna (para IMS/IEM).
pub fn most_common_value(sheet: &Sheet, index: Option<usize>) -> Option<String> {
    let index = index?;
    let mut counts: Vec<(String, usize)> = Vec::new();

    for (_, row) in sheet.data_rows() {
        let Some(value) = sheet.column_value(row, index) else {
            continue;
        };
        let value = value.trim();
        if value.is_empty() {
            continue;
        }

        if let Some(entry) = counts.iter_mut().find(|(candidate, _)| candidate == value) {
            entry.1 += 1;
        } else {
            counts.push((value.to_string(), 1));
        }
    }

    counts
        .into_iter()
        .max_by_key(|(_, count)| *count)
        .map(|(value, _)| value)
}
