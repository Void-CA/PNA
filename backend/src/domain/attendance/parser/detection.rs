use crate::domain::attendance::parser::dates::parse_date_header;
use crate::domain::parsing::sheet::{Sheet, collapse_whitespace, find_column, normalize_header};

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
