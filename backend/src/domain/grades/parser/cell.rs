use crate::domain::grades::model::GradeValue;

/// Interpreta una celda de nota del sistema académico.
pub fn parse_cell(cell: Option<&str>) -> GradeValue {
    let Some(raw) = cell else {
        return GradeValue::NotRecorded;
    };

    let value = raw.trim();
    if value.is_empty() {
        return GradeValue::NotRecorded;
    }

    let upper = value.to_uppercase();
    if upper == "NP" || upper == "N/P" {
        return GradeValue::Absent;
    }
    if upper == "RM" {
        return GradeValue::Withdrawn;
    }

    if let Some((obtained, total)) = value.split_once('/') {
        let obtained = obtained.trim().replace(',', ".");
        let total = total.trim().replace(',', ".");
        if let (Ok(obtained), Ok(total)) = (obtained.parse::<f64>(), total.parse::<f64>())
            && total > 0.0
        {
            return GradeValue::Fraction { obtained, total };
        }
    }

    let numeric = value.replace(',', ".");
    if let Ok(number) = numeric.parse::<f64>() {
        return GradeValue::Numeric(number);
    }

    GradeValue::Label(upper)
}
