use serde::{Deserialize, Serialize};
use crate::hashing::SnsxHasher;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeystrokeDatum {
    pub key: char,
    pub dwell_time_ms: f64,
    pub flight_time_ms: f64,
    pub position: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MouseDatum {
    pub x: f64,
    pub y: f64,
    pub timestamp_ms: f64,
    pub button: u8,
    pub speed_px_per_ms: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BiometricProfile {
    pub keystroke_samples: Vec<KeystrokeDatum>,
    pub mouse_samples: Vec<MouseDatum>,
    pub total_input_time_ms: f64,
    pub avg_dwell_time_ms: f64,
    pub avg_flight_time_ms: f64,
    pub dwell_stddev: f64,
    pub flight_stddev: f64,
    pub keystroke_count: usize,
    pub mouse_click_count: usize,
    pub avg_mouse_speed: f64,
}

impl BiometricProfile {
    pub fn new() -> Self {
        Self {
            keystroke_samples: Vec::new(),
            mouse_samples: Vec::new(),
            total_input_time_ms: 0.0,
            avg_dwell_time_ms: 0.0,
            avg_flight_time_ms: 0.0,
            dwell_stddev: 0.0,
            flight_stddev: 0.0,
            keystroke_count: 0,
            mouse_click_count: 0,
            avg_mouse_speed: 0.0,
        }
    }

    pub fn add_keystroke(&mut self, datum: KeystrokeDatum) {
        self.keystroke_samples.push(datum);
        self.keystroke_count = self.keystroke_samples.len();
        self.recalculate_stats();
    }

    pub fn add_mouse_event(&mut self, datum: MouseDatum) {
        let btn = datum.button;
        self.mouse_samples.push(datum);
        if btn > 0 {
            self.mouse_click_count += 1;
        }
        self.recalculate_stats();
    }

    fn recalculate_stats(&mut self) {
        if !self.keystroke_samples.is_empty() {
            let dwell_sum: f64 = self.keystroke_samples.iter().map(|k| k.dwell_time_ms).sum();
            let flight_sum: f64 = self.keystroke_samples.iter().map(|k| k.flight_time_ms).sum();
            let n = self.keystroke_samples.len() as f64;
            self.avg_dwell_time_ms = dwell_sum / n;
            self.avg_flight_time_ms = flight_sum / n;

            let dwell_var: f64 = self.keystroke_samples.iter()
                .map(|k| (k.dwell_time_ms - self.avg_dwell_time_ms).powi(2)).sum::<f64>() / n;
            let flight_var: f64 = self.keystroke_samples.iter()
                .map(|k| (k.flight_time_ms - self.avg_flight_time_ms).powi(2)).sum::<f64>() / n;
            self.dwell_stddev = dwell_var.sqrt();
            self.flight_stddev = flight_var.sqrt();
        }

        if !self.mouse_samples.is_empty() {
            let speed_sum: f64 = self.mouse_samples.iter().map(|m| m.speed_px_per_ms).sum();
            self.avg_mouse_speed = speed_sum / self.mouse_samples.len() as f64;
        }

        if let (Some(_first_k), Some(last_k)) = (self.keystroke_samples.first(), self.keystroke_samples.last()) {
            self.total_input_time_ms = last_k.position as f64 * self.avg_flight_time_ms + last_k.dwell_time_ms;
        }
    }

    pub fn derive_biometric_entropy(&self) -> Vec<u8> {
        let mut material = Vec::new();

        material.extend_from_slice(&(self.avg_dwell_time_ms as u64).to_le_bytes());
        material.extend_from_slice(&(self.avg_flight_time_ms as u64).to_le_bytes());
        material.extend_from_slice(&(self.dwell_stddev as u64).to_le_bytes());
        material.extend_from_slice(&(self.flight_stddev as u64).to_le_bytes());
        material.extend_from_slice(&(self.keystroke_count as u64).to_le_bytes());
        material.extend_from_slice(&(self.mouse_click_count as u64).to_le_bytes());
        material.extend_from_slice(&(self.avg_mouse_speed as u64).to_le_bytes());
        material.extend_from_slice(&(self.total_input_time_ms as u64).to_le_bytes());

        for k in self.keystroke_samples.iter().take(50) {
            let encoded = (k.key as u64)
                .wrapping_mul((k.dwell_time_ms as u64).wrapping_add(1))
                .wrapping_mul((k.flight_time_ms as u64).wrapping_add(1))
                .rotate_left((k.position as u32) % 64);
            material.extend_from_slice(&encoded.to_le_bytes());
        }

        for m in self.mouse_samples.iter().take(20) {
            let encoded = ((m.x as u64).wrapping_mul(0x9E3779B9))
                .wrapping_add((m.y as u64).wrapping_mul(0xC6A4A793))
                .wrapping_add((m.timestamp_ms as u64).rotate_left(17));
            material.extend_from_slice(&encoded.to_le_bytes());
        }

        let mut hasher = SnsxHasher::new(b"SNSX_BIOMETRIC_ENTROPY");
        hasher.update(&material);
        let hash = hasher.finalize();
        hash.digest
    }

    pub fn derive_biometric_key(
        &self,
        base_key: &[u8],
        salt: &[u8],
    ) -> Vec<u8> {
        let bio_entropy = self.derive_biometric_entropy();

        let mut combined = Vec::new();
        combined.extend_from_slice(base_key);
        combined.extend_from_slice(&bio_entropy);
        combined.extend_from_slice(salt);

        let mut hasher = SnsxHasher::new(&combined);
        hasher.update(b"SNSX_BIOMETRIC_KEY_DERIVATION");
        hasher.update(&(self.keystroke_count as u64).to_le_bytes());
        hasher.update(&(self.mouse_click_count as u64).to_le_bytes());

        for round in 0..16 {
            let round_bytes = (round as u64).to_le_bytes();
            hasher.update(&round_bytes);
            let intermediate = hasher.finalize();
            if round < 15 {
                hasher = SnsxHasher::new(&intermediate.digest);
            } else {
                return intermediate.digest;
            }
        }

        let hash = hasher.finalize();
        hash.digest
    }

    pub fn verify_biometric_profile(
        &self,
        other: &BiometricProfile,
        tolerance: f64,
    ) -> BiometricMatchResult {
        let dwell_diff = (self.avg_dwell_time_ms - other.avg_dwell_time_ms).abs();
        let flight_diff = (self.avg_flight_time_ms - other.avg_flight_time_ms).abs();
        let dwell_std_diff = (self.dwell_stddev - other.dwell_stddev).abs();
        let flight_std_diff = (self.flight_stddev - other.flight_stddev).abs();
        let speed_diff = (self.avg_mouse_speed - other.avg_mouse_speed).abs();

        let max_dwell = self.avg_dwell_time_ms.max(other.avg_dwell_time_ms).max(1.0);
        let max_flight = self.avg_flight_time_ms.max(other.avg_flight_time_ms).max(1.0);
        let max_speed = self.avg_mouse_speed.max(other.avg_mouse_speed).max(1.0);

        let dwell_score = (1.0 - (dwell_diff / max_dwell).min(1.0)) * 30.0;
        let flight_score = (1.0 - (flight_diff / max_flight).min(1.0)) * 30.0;
        let dwell_std_score = (1.0 - (dwell_std_diff / max_dwell).min(1.0)) * 15.0;
        let flight_std_score = (1.0 - (flight_std_diff / max_flight).min(1.0)) * 15.0;
        let speed_score = (1.0 - (speed_diff / max_speed).min(1.0)) * 10.0;

        let total_score = dwell_score + flight_score + dwell_std_score + flight_std_score + speed_score;

        BiometricMatchResult {
            match_score: total_score,
            is_match: total_score >= (100.0 - tolerance),
            dwell_deviation: dwell_diff,
            flight_deviation: flight_diff,
            speed_deviation: speed_diff,
            confidence: if total_score >= 90.0 { "Very High" }
                       else if total_score >= 75.0 { "High" }
                       else if total_score >= 60.0 { "Moderate" }
                       else if total_score >= 40.0 { "Low" }
                       else { "Very Low" }.to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BiometricMatchResult {
    pub match_score: f64,
    pub is_match: bool,
    pub dwell_deviation: f64,
    pub flight_deviation: f64,
    pub speed_deviation: f64,
    pub confidence: String,
}

impl Default for BiometricProfile {
    fn default() -> Self {
        Self::new()
    }
}

pub fn generate_biometric_challenge() -> String {
    let phrases = [
        "The quick brown fox jumps over the lazy dog 2024",
        "SNSX encryption is the future of sovereign security",
        "Biometric entropy creates unbreakable key material",
        "Type this sentence to generate your unique pattern",
        "Every person types with a unique rhythmic signature",
    ];
    let idx = (std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos() as usize) % phrases.len();
    phrases[idx].to_string()
}
