//! Utilidades para la identidad del carnet.
//!
//! El carnet del sistema académico tiene tres segmentos:
//! `YY-CCCCC-NNNN`. De forma excepcional puede llevar un cuarto segmento
//! cuando el estudiante cambia de carrera, por ejemplo
//! `23-A0400-0249-A02`. Ese cuarto segmento describe la carrera nueva, no
//! una persona nueva: la identidad estable son los primeros tres segmentos.

/// Devuelve el carnet sin espacios sobrantes.
pub fn clean_carnet(carnet: &str) -> String {
    carnet.trim().to_string()
}

/// Número de segmentos no vacíos del carnet.
pub fn carnet_segments(carnet: &str) -> usize {
    clean_carnet(carnet)
        .split('-')
        .filter(|segment| !segment.is_empty())
        .count()
}

/// Extrae la identidad estable del carnet: los primeros tres segmentos.
///
/// Si el carnet no tiene la forma esperada se devuelve completo en mayúsculas
/// para no mezclar identidades por accidente.
pub fn carnet_identity(carnet: &str) -> String {
    let value = clean_carnet(carnet);
    let parts: Vec<&str> = value
        .split('-')
        .filter(|segment| !segment.is_empty())
        .collect();

    if parts.len() <= 3 {
        return value.to_uppercase();
    }

    let [year, career, number, ..] = parts.as_slice() else {
        return value.to_uppercase();
    };

    if looks_like_base(year, career, number) {
        format!("{year}-{career}-{number}").to_uppercase()
    } else {
        value.to_uppercase()
    }
}

/// Conserva la forma más específica del carnet.
///
/// Un carnet con cuarto segmento describe un cambio de carrera y no debe
/// perderse al reimportar un archivo antiguo. Si el archivo entrante trae la
/// misma cantidad de segmentos, se prefiere el entrante porque representa la
/// versión más reciente.
pub fn prefer_carnet(current: &str, incoming: &str) -> String {
    let current = clean_carnet(current);
    let incoming = clean_carnet(incoming);

    if incoming.is_empty() {
        return current;
    }

    if carnet_segments(&incoming) >= carnet_segments(&current) {
        incoming
    } else {
        current
    }
}

fn looks_like_base(year: &str, career: &str, number: &str) -> bool {
    year.len() == 2
        && year.chars().all(|character| character.is_ascii_digit())
        && career.len() == 5
        && career
            .chars()
            .next()
            .is_some_and(|character| character.is_ascii_alphabetic())
        && career
            .chars()
            .skip(1)
            .all(|character| character.is_ascii_digit())
        && number.len() == 4
        && number.chars().all(|character| character.is_ascii_digit())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identity_ignores_the_career_change_segment() {
        assert_eq!(
            carnet_identity("23-A0400-0249"),
            carnet_identity("23-A0400-0249-A02")
        );
        assert_eq!(carnet_identity("23-A0400-0249-A02"), "23-A0400-0249");
        assert_eq!(carnet_identity("22-A0101-0169-A10"), "22-A0101-0169");
    }

    #[test]
    fn identity_keeps_unexpected_carnets() {
        assert_eq!(carnet_identity(" 24-A0201-0203 "), "24-A0201-0203");
        assert_eq!(carnet_identity("SIN-CARNET"), "SIN-CARNET");
        assert_eq!(carnet_identity("123"), "123");
    }

    #[test]
    fn prefer_carnet_does_not_downgrade_a_career_change() {
        assert_eq!(
            prefer_carnet("23-A0400-0249", "23-A0400-0249-A02"),
            "23-A0400-0249-A02"
        );
        assert_eq!(
            prefer_carnet("23-A0400-0249-A02", "23-A0400-0249"),
            "23-A0400-0249-A02"
        );
        assert_eq!(
            prefer_carnet("23-A0400-0249-A02", "23-A0400-0249-A10"),
            "23-A0400-0249-A10"
        );
    }
}
