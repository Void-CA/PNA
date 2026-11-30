use super::*;

use crate::domain::grades::model::GradeValue;

#[test]
fn parses_cell_variants() {
    assert_eq!(
        parse_cell(Some("9/10")),
        GradeValue::Fraction {
            obtained: 9.0,
            total: 10.0
        }
    );
    assert_eq!(parse_cell(Some("RM")), GradeValue::Withdrawn);
    assert_eq!(parse_cell(Some("np")), GradeValue::Absent);
    assert_eq!(parse_cell(Some("85.5")), GradeValue::Numeric(85.5));
    assert_eq!(
        parse_cell(Some("NSP")),
        GradeValue::Label("NSP".to_string())
    );
    assert_eq!(parse_cell(Some("AR")), GradeValue::Label("AR".to_string()));
    assert_eq!(parse_cell(Some("")), GradeValue::NotRecorded);
    assert_eq!(parse_cell(None), GradeValue::NotRecorded);
}
