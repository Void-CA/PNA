use super::*;

#[test]
fn parses_spanish_date_headers() {
    assert_eq!(parse_date_header("Sep\n08"), Some((9, 8)));
    assert_eq!(parse_date_header("Dic 01"), Some((12, 1)));
    assert_eq!(parse_date_header("SET 09"), Some((9, 9)));
    assert_eq!(parse_date_header("Nov\n24\n"), Some((11, 24)));
    assert_eq!(parse_date_header("Práctica 1"), None);
}

#[test]
fn parses_attendance_states() {
    assert_eq!(AttendanceState::parse(" *"), AttendanceState::Present);
    assert_eq!(AttendanceState::parse(" x"), AttendanceState::Absent);
    assert_eq!(AttendanceState::parse(" ?"), AttendanceState::Justified);
    assert_eq!(AttendanceState::parse(""), AttendanceState::NotRecorded);
    assert_eq!(
        AttendanceState::parse(" J"),
        AttendanceState::Other("J".to_string())
    );
}
