const EPSILON: f64 = 1e-9;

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

fn average_ranks(values: &[f64]) -> Vec<f64> {
    let count = values.len();
    let mut order = (0..count).collect::<Vec<_>>();
    order.sort_by(|&left, &right| {
        values[left]
            .partial_cmp(&values[right])
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let mut ranks = vec![0.0; count];
    let mut index = 0;
    while index < count {
        let mut end = index;
        while end + 1 < count && (values[order[end + 1]] - values[order[index]]).abs() < EPSILON {
            end += 1;
        }
        let rank = (index + end) as f64 / 2.0 + 1.0;
        for position in index..=end {
            ranks[order[position]] = rank;
        }
        index = end + 1;
    }
    ranks
}

fn pearson(x: &[f64], y: &[f64]) -> Option<f64> {
    if x.len() != y.len() || x.len() < 2 {
        return None;
    }
    let mean_x = mean(x)?;
    let mean_y = mean(y)?;
    let mut numerator = 0.0;
    let mut denominator_x = 0.0;
    let mut denominator_y = 0.0;

    for (left, right) in x.iter().zip(y.iter()) {
        let dx = left - mean_x;
        let dy = right - mean_y;
        numerator += dx * dy;
        denominator_x += dx * dx;
        denominator_y += dy * dy;
    }

    let denominator = (denominator_x * denominator_y).sqrt();
    if denominator <= EPSILON {
        None
    } else {
        Some(numerator / denominator)
    }
}

/// Correlación de Spearman con corrección de empates (rangos promedio).
pub(crate) fn spearman(x: &[f64], y: &[f64]) -> Option<f64> {
    if x.len() != y.len() || x.len() < 2 {
        return None;
    }
    let ranks_x = average_ranks(x);
    let ranks_y = average_ranks(y);
    pearson(&ranks_x, &ranks_y)
}

/// Kendall tau-b, que descuenta explícitamente los empates en ambas series.
pub(crate) fn kendall_tau_b(x: &[f64], y: &[f64]) -> Option<f64> {
    if x.len() != y.len() || x.len() < 2 {
        return None;
    }

    let mut concordant = 0usize;
    let mut discordant = 0usize;
    let mut ties_x = 0usize;
    let mut ties_y = 0usize;
    let mut ties_both = 0usize;

    for left in 0..x.len() {
        for right in (left + 1)..x.len() {
            let dx = x[left] - x[right];
            let dy = y[left] - y[right];
            let tied_x = dx.abs() < EPSILON;
            let tied_y = dy.abs() < EPSILON;

            if tied_x && tied_y {
                ties_both += 1;
            } else if tied_x {
                ties_x += 1;
            } else if tied_y {
                ties_y += 1;
            } else if dx * dy > 0.0 {
                concordant += 1;
            } else {
                discordant += 1;
            }
        }
    }

    let total = concordant + discordant + ties_x + ties_y + ties_both;
    let adjusted_x = total - (ties_x + ties_both);
    let adjusted_y = total - (ties_y + ties_both);
    let denominator = ((adjusted_x as f64) * (adjusted_y as f64)).sqrt();

    if denominator <= EPSILON {
        None
    } else {
        Some((concordant as f64 - discordant as f64) / denominator)
    }
}

pub(crate) struct SplitMix64(pub(crate) u64);

impl SplitMix64 {
    pub(crate) fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut value = self.0;
        value = (value ^ (value >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        value = (value ^ (value >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        value ^ (value >> 31)
    }

    pub(crate) fn index(&mut self, length: usize) -> usize {
        (self.next_u64() % length as u64) as usize
    }
}

pub(crate) fn percentile_interval(samples: &mut [f64], level: f64) -> Option<(f64, f64)> {
    if samples.len() < 100 {
        return None;
    }
    samples.sort_by(|left, right| left.partial_cmp(right).unwrap_or(std::cmp::Ordering::Equal));
    let tail = (1.0 - level) / 2.0;
    let low_index = ((samples.len() as f64) * tail) as usize;
    let high_index = (((samples.len() as f64) * (1.0 - tail)) as usize).min(samples.len() - 1);
    Some((samples[low_index], samples[high_index]))
}

/// Intervalo percentil 95 % para Spearman, remuestreando pares completos.
pub(crate) fn bootstrap_spearman_ci(x: &[f64], y: &[f64], iterations: usize) -> Option<(f64, f64)> {
    if x.len() != y.len() || x.len() < 3 {
        return None;
    }

    let mut rng = SplitMix64(0xA076_1D64_78BD_642F ^ x.len() as u64);
    let mut samples = Vec::with_capacity(iterations);

    for _ in 0..iterations {
        let mut sampled_x = Vec::with_capacity(x.len());
        let mut sampled_y = Vec::with_capacity(y.len());
        for _ in 0..x.len() {
            let index = rng.index(x.len());
            sampled_x.push(x[index]);
            sampled_y.push(y[index]);
        }
        if let Some(rho) = spearman(&sampled_x, &sampled_y) {
            samples.push(rho);
        }
    }

    if samples.len() < 100 {
        return None;
    }

    samples.sort_by(|left, right| left.partial_cmp(right).unwrap_or(std::cmp::Ordering::Equal));
    let low_index = ((samples.len() as f64) * 0.025) as usize;
    let high_index = (((samples.len() as f64) * 0.975) as usize).min(samples.len() - 1);
    Some((samples[low_index], samples[high_index]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spearman_is_one_for_monotone_series() {
        let x = [1.0, 2.0, 3.0, 4.0];
        let y = [10.0, 20.0, 30.0, 40.0];
        assert!((spearman(&x, &y).unwrap() - 1.0).abs() < 1e-9);
    }

    #[test]
    fn spearman_is_minus_one_for_inverse_series() {
        let x = [1.0, 2.0, 3.0, 4.0];
        let y = [40.0, 30.0, 20.0, 10.0];
        assert!((spearman(&x, &y).unwrap() + 1.0).abs() < 1e-9);
    }

    #[test]
    fn spearman_handles_ties() {
        let x = [1.0, 2.0, 2.0, 3.0];
        let y = [1.0, 2.0, 2.0, 3.0];
        assert!((spearman(&x, &y).unwrap() - 1.0).abs() < 1e-9);
    }

    #[test]
    fn zero_variance_is_undefined() {
        let x = [1.0, 1.0, 1.0];
        let y = [1.0, 2.0, 3.0];
        assert!(spearman(&x, &y).is_none());
        assert!(kendall_tau_b(&x, &y).is_none());
    }

    #[test]
    fn kendall_matches_spearman_for_simple_series() {
        let x = [1.0, 2.0, 3.0, 4.0];
        let y = [1.0, 3.0, 2.0, 4.0];
        let tau = kendall_tau_b(&x, &y).unwrap();
        assert!(tau > 0.6 && tau < 0.7, "tau inesperado: {tau}");
    }

    #[test]
    fn bootstrap_interval_contains_the_estimate() {
        let x = (0..30).map(|value| value as f64).collect::<Vec<_>>();
        let y = (0..30)
            .map(|value| (value as f64) + ((value * 7) % 5) as f64)
            .collect::<Vec<_>>();
        let estimate = spearman(&x, &y).unwrap();
        let (low, high) = bootstrap_spearman_ci(&x, &y, 500).unwrap();
        assert!(low <= estimate + 1e-9);
        assert!(high >= estimate - 1e-9);
    }
}
