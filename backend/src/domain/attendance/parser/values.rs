pub(super) fn parse_percent(value: &str) -> Option<f64> {
    let value = value.trim().trim_end_matches('%').replace(',', ".");
    let parsed = value.parse::<f64>().ok()?;
    if parsed > 0.0 && parsed <= 1.0 {
        Some(parsed * 100.0)
    } else {
        Some(parsed)
    }
}
