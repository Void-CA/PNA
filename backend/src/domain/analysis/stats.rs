pub(crate) fn mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        None
    } else {
        Some(values.iter().sum::<f64>() / values.len() as f64)
    }
}

pub(crate) fn sample_std_dev(values: &[f64]) -> Option<f64> {
    if values.len() < 2 {
        return None;
    }
    let average = mean(values)?;
    let variance = values
        .iter()
        .map(|value| (value - average).powi(2))
        .sum::<f64>()
        / (values.len() as f64 - 1.0);
    Some(variance.sqrt())
}

pub(crate) fn compute_percentiles(values: &[f64]) -> Vec<Option<f64>> {
    let count = values.len();
    if count == 0 {
        return Vec::new();
    }

    let mut indexed = values
        .iter()
        .copied()
        .enumerate()
        .collect::<Vec<(usize, f64)>>();
    indexed.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal));

    let mut result = vec![None; count];
    if count == 1 {
        result[0] = Some(100.0);
        return result;
    }

    for (rank, (index, _)) in indexed.iter().enumerate() {
        result[*index] = Some(rank as f64 / (count - 1) as f64 * 100.0);
    }

    result
}
