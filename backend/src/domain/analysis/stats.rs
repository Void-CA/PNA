const SCORE_EPSILON: f64 = 1e-9;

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

/// Posición densa por nota: los empates comparten el mismo top y el
/// siguiente valor distinto avanza solo una posición.
pub(crate) fn compute_dense_tops(values: &[f64]) -> Vec<u32> {
    let count = values.len();
    if count == 0 {
        return Vec::new();
    }

    let mut indexed = values
        .iter()
        .copied()
        .enumerate()
        .collect::<Vec<(usize, f64)>>();
    indexed.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));

    let mut result = vec![0; count];
    let mut current_top = 0u32;
    let mut previous: Option<f64> = None;

    for (index, value) in indexed {
        if previous.is_none_or(|prev| (value - prev).abs() > SCORE_EPSILON) {
            current_top += 1;
            previous = Some(value);
        }
        result[index] = current_top;
    }

    result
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

    let mut position = 0usize;
    while position < count {
        let value = indexed[position].1;
        let mut end = position;
        while end + 1 < count && (indexed[end + 1].1 - value).abs() <= SCORE_EPSILON {
            end += 1;
        }
        let percentile = end as f64 / (count - 1) as f64 * 100.0;
        for (index, _) in &indexed[position..=end] {
            result[*index] = Some(percentile);
        }
        position = end + 1;
    }

    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dense_tops_share_ties_and_advance_by_one() {
        let tops = compute_dense_tops(&[88.0, 88.0, 65.0, 29.0]);
        assert_eq!(tops, vec![1, 1, 2, 3]);
    }

    #[test]
    fn dense_tops_handle_empty_and_single_values() {
        assert!(compute_dense_tops(&[]).is_empty());
        assert_eq!(compute_dense_tops(&[72.0]), vec![1]);
    }

    #[test]
    fn dense_tops_tolerate_float_noise() {
        let tops = compute_dense_tops(&[70.0, 70.0 + 1e-12, 69.999_999]);
        assert_eq!(tops, vec![1, 1, 2]);
    }

    #[test]
    fn percentiles_keep_the_scale_for_distinct_values() {
        let percentiles = compute_percentiles(&[10.0, 20.0, 30.0]);
        assert_eq!(percentiles, vec![Some(0.0), Some(50.0), Some(100.0)]);
    }

    #[test]
    fn percentiles_share_the_last_position_for_ties() {
        let percentiles = compute_percentiles(&[10.0, 20.0, 20.0, 30.0]);
        let expected = 2.0 / 3.0 * 100.0;
        assert_eq!(percentiles[0], Some(0.0));
        assert_eq!(percentiles[1], Some(expected));
        assert_eq!(percentiles[2], Some(expected));
        assert_eq!(percentiles[3], Some(100.0));
    }

    #[test]
    fn percentiles_of_a_single_value_are_full() {
        assert_eq!(compute_percentiles(&[72.0]), vec![Some(100.0)]);
    }
}
