use super::*;

#[test]
fn parses_official_metadata() {
    let lines = vec![
        "PERIODO: [IIIC-2026]".to_string(),
        "ASIGNATURA: [0406] - [Estructuras de Datos]".to_string(),
        "GRUPO: [Gpo 1] - [III AÑO]".to_string(),
    ];

    let metadata = parse_metadata(&lines);
    assert_eq!(metadata.period.as_deref(), Some("IIIC-2026"));
    assert_eq!(metadata.course_code.as_deref(), Some("0406"));
    assert_eq!(
        metadata.course_name.as_deref(),
        Some("Estructuras de Datos")
    );
    assert_eq!(metadata.group_label.as_deref(), Some("Gpo 1"));
    assert_eq!(metadata.year_label.as_deref(), Some("III AÑO"));
    assert_eq!(metadata.year(), Some(2026));
}
