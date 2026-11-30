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
