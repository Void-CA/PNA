use serde::{Deserialize, Serialize};

/// Metadatos que acompañan a los archivos generados por el sistema académico.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct ClassMetadata {
    pub period: Option<String>,
    pub course_code: Option<String>,
    pub course_name: Option<String>,
    pub group_label: Option<String>,
    pub year_label: Option<String>,
    pub program_label: Option<String>,
    pub description_lines: Vec<String>,
}

impl ClassMetadata {
    pub fn year(&self) -> Option<i32> {
        self.period.as_deref().and_then(first_year)
    }

    pub fn variant_key(&self) -> String {
        let period = self.period.as_deref().unwrap_or("SIN-PERIODO");
        let course = self
            .course_code
            .as_deref()
            .or(self.course_name.as_deref())
            .unwrap_or("SIN-ASIGNATURA");
        let group = self.group_label.as_deref().unwrap_or("SIN-GRUPO");
        format!("{period}|{course}|{group}")
    }
}

/// Extrae los metadatos de las filas que aparecen antes del encabezado.
///
/// Los archivos reales tienen este formato:
/// `PERIODO: [IIIC-2026]`
/// `ASIGNATURA: [0406] - [Estructuras de Datos]`
/// `GRUPO: [Gpo 1] - [III AÑO]`
pub fn parse_metadata(lines: &[String]) -> ClassMetadata {
    let mut metadata = ClassMetadata {
        description_lines: lines.to_vec(),
        ..Default::default()
    };

    for line in lines {
        let upper = line.to_uppercase();

        if upper.contains("PERIODO") {
            metadata.period = extract_after_key(line, "PERIODO");
            continue;
        }

        if upper.contains("ASIGNATURA") {
            let values = extract_brackets_after_key(line, "ASIGNATURA");
            if values.len() >= 2 {
                metadata.course_code = Some(values[0].clone());
                metadata.course_name = Some(values[1].clone());
            } else if let Some(value) = values.first() {
                metadata.course_name = Some(value.clone());
            }
            continue;
        }

        if upper.contains("GRUPO") {
            let values = extract_brackets_after_key(line, "GRUPO");
            if values.len() >= 2 {
                metadata.group_label = Some(values[0].clone());
                metadata.year_label = Some(values[1].clone());
            } else if let Some(value) = values.first() {
                metadata.group_label = Some(value.clone());
            }
        }
    }

    metadata
}

fn extract_after_key(line: &str, key: &str) -> Option<String> {
    let upper = line.to_uppercase();
    let start = upper.find(key)? + key.len();
    let rest = line[start..].trim();
    let rest = rest.strip_prefix(':').unwrap_or(rest).trim();

    if let Some(value) = first_bracket(rest) {
        return Some(value);
    }

    if rest.is_empty() {
        None
    } else {
        Some(rest.to_string())
    }
}

fn extract_brackets_after_key(line: &str, key: &str) -> Vec<String> {
    let upper = line.to_uppercase();
    let Some(start) = upper.find(key) else {
        return Vec::new();
    };

    let rest = &line[start + key.len()..];
    let mut values = Vec::new();
    let mut search = rest;

    while let Some(open) = search.find('[') {
        let after_open = &search[open + 1..];
        let Some(close) = after_open.find(']') else {
            break;
        };
        values.push(after_open[..close].trim().to_string());
        search = &after_open[close + 1..];
    }

    if values.is_empty()
        && let Some(value) = extract_after_key(line, key)
    {
        values.push(value);
    }

    values
}

fn first_bracket(text: &str) -> Option<String> {
    let open = text.find('[')?;
    let after_open = &text[open + 1..];
    let close = after_open.find(']')?;
    Some(after_open[..close].trim().to_string())
}

fn first_year(text: &str) -> Option<i32> {
    let bytes = text.as_bytes();
    let mut index = 0;

    while index + 4 <= bytes.len() {
        if bytes[index..index + 4].iter().all(|b| b.is_ascii_digit()) {
            let candidate = &text[index..index + 4];
            if let Ok(year) = candidate.parse::<i32>()
                && (1900..=2200).contains(&year)
            {
                return Some(year);
            }
        }
        index += 1;
    }

    None
}

#[cfg(test)]
mod tests {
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
}
