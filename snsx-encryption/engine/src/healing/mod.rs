use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealingConfig {
    pub data_fragments: usize,
    pub parity_fragments: usize,
    pub fragment_size: usize,
}

impl Default for HealingConfig {
    fn default() -> Self {
        Self {
            data_fragments: 8,
            parity_fragments: 4,
            fragment_size: 4096,
        }
    }
}

impl HealingConfig {
    pub fn total_fragments(&self) -> usize {
        self.data_fragments + self.parity_fragments
    }

    pub fn min_fragments_for_recovery(&self) -> usize {
        self.data_fragments
    }

    pub fn max_tolerable_losses(&self) -> usize {
        self.parity_fragments
    }

    pub fn loss_tolerance_ratio(&self) -> f64 {
        self.parity_fragments as f64 / self.total_fragments() as f64 * 100.0
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealingEncryptedPayload {
    pub version: u32,
    pub data: Vec<u8>,
    pub fragment_checksums: Vec<Vec<u8>>,
    pub healing_matrix: Vec<Vec<u8>>,
    pub original_data_size: usize,
    pub config: HealingConfig,
}

fn gf_mul(a: u8, b: u8) -> u8 {
    if a == 0 || b == 0 {
        return 0;
    }
    let mut result: u8 = 0;
    let mut aa = a;
    let mut bb = b;
    for _ in 0..8 {
        if bb & 1 != 0 {
            result ^= aa;
        }
        let high = aa & 0x80;
        aa <<= 1;
        if high != 0 {
            aa ^= 0x1D;
        }
        bb >>= 1;
    }
    result
}

fn gf_inv(a: u8) -> u8 {
    if a == 0 {
        return 0;
    }
    for i in 1..=255u16 {
        if gf_mul(a, i as u8) == 1 {
            return i as u8;
        }
    }
    1
}

fn vandermonde_matrix(rows: usize, cols: usize) -> Vec<Vec<u8>> {
    let mut matrix = vec![vec![0u8; cols]; rows];
    for i in 0..rows {
        for j in 0..cols {
            if j == 0 {
                matrix[i][j] = 1;
            } else {
                let mut val: u8 = 1;
                for _ in 0..j {
                    val = gf_mul(val, (i + 1) as u8);
                }
                matrix[i][j] = val;
            }
        }
    }
    matrix
}

fn gaussian_elimination(matrix: &mut Vec<Vec<u8>>, rows: usize, cols: usize) -> bool {
    let mut row = 0;
    for col in 0..cols {
        if row >= rows {
            break;
        }
        let mut sel = row;
        for i in row..rows {
            if matrix[i][col] != 0 {
                sel = i;
                break;
            }
        }
        if matrix[sel][col] == 0 {
            continue;
        }
        matrix.swap(row, sel);
        let inv = gf_inv(matrix[row][col]);
        for j in col..cols {
            matrix[row][j] = gf_mul(matrix[row][j], inv);
        }
        for i in 0..rows {
            if i != row && matrix[i][col] != 0 {
                let factor = matrix[i][col];
                for j in col..cols {
                    matrix[i][j] ^= gf_mul(factor, matrix[row][j]);
                }
            }
        }
        row += 1;
    }
    true
}

fn encode_reed_solomon(
    data_chunks: &[Vec<u8>],
    parity_count: usize,
) -> Vec<Vec<u8>> {
    let k = data_chunks.len();
    if k == 0 || parity_count == 0 {
        return Vec::new();
    }
    let chunk_len = data_chunks[0].len();
    let matrix = vandermonde_matrix(k + parity_count, k);

    let mut parity_chunks: Vec<Vec<u8>> = Vec::new();
    for i in k..(k + parity_count) {
        let mut chunk = vec![0u8; chunk_len];
        for j in 0..k {
            let coeff = matrix[i][j];
            if coeff != 0 {
                for byte_idx in 0..chunk_len {
                    chunk[byte_idx] ^= gf_mul(coeff, data_chunks[j][byte_idx]);
                }
            }
        }
        parity_chunks.push(chunk);
    }
    parity_chunks
}

fn decode_reed_solomon(
    fragments: &[(usize, Vec<u8>)],
    total_data: usize,
) -> Option<Vec<Vec<u8>>> {
    let n = fragments.len();
    if n < total_data {
        return None;
    }
    let chunk_len = fragments[0].1.len();

    let mut matrix: Vec<Vec<u8>> = Vec::new();
    let indices: Vec<usize> = fragments.iter().map(|(idx, _)| *idx).collect();
    for &idx in &indices {
        let mut row = vec![0u8; total_data];
        for j in 0..total_data {
            if j == 0 {
                row[j] = 1;
            } else {
                let mut val: u8 = 1;
                for _ in 0..j {
                    val = gf_mul(val, (idx + 1) as u8);
                }
                row[j] = val;
            }
        }
        matrix.push(row);
    }

    let mut augmented = Vec::new();
    for i in 0..n {
        let mut row = matrix[i].clone();
        row.resize(total_data + n, 0);
        row[total_data + i] = 1;
        augmented.push(row);
    }

    gaussian_elimination(&mut augmented, n, total_data + n);

    let mut result = Vec::new();
    for i in 0..total_data {
        let mut chunk = vec![0u8; chunk_len];
        for j in 0..n {
            let coeff = augmented[j][total_data + i];
            if coeff != 0 {
                for byte_idx in 0..chunk_len {
                    chunk[byte_idx] ^= gf_mul(coeff, fragments[j].1[byte_idx]);
                }
            }
        }
        result.push(chunk);
    }
    Some(result)
}

pub fn heal_encrypt(
    plaintext: &[u8],
    config: &HealingConfig,
) -> HealingEncryptedPayload {
    let chunk_size = config.fragment_size;
    let k = config.data_fragments;

    let total_padded = ((plaintext.len() + chunk_size - 1) / chunk_size) * chunk_size;
    let mut padded = plaintext.to_vec();
    padded.resize(total_padded, 0);

    let num_blocks = total_padded / chunk_size;
    let full_sets = num_blocks / k;
    let remainder = num_blocks % k;

    let mut all_data_chunks: Vec<Vec<u8>> = Vec::new();
    let mut all_parity_chunks: Vec<Vec<u8>> = Vec::new();
    let mut all_checksums: Vec<Vec<u8>> = Vec::new();

    for set in 0..full_sets {
        let start = set * k * chunk_size;
        let mut data_chunks: Vec<Vec<u8>> = Vec::new();
        for i in 0..k {
            let offset = start + i * chunk_size;
            let chunk = padded[offset..offset + chunk_size].to_vec();
            let checksum = crate::hashing::snsx_hash(&chunk, b"SNSX_HEALING_CHECKSUM");
            all_checksums.push(checksum.digest);
            data_chunks.push(chunk);
        }
        let parity = encode_reed_solomon(&data_chunks, config.parity_fragments);
        all_data_chunks.extend(data_chunks);
        all_parity_chunks.extend(parity);
    }

    if remainder > 0 {
        let start = full_sets * k * chunk_size;
        let mut last_chunks: Vec<Vec<u8>> = Vec::new();
        for i in 0..remainder {
            let offset = start + i * chunk_size;
            let chunk = padded[offset..offset + chunk_size].to_vec();
            let checksum = crate::hashing::snsx_hash(&chunk, b"SNSX_HEALING_CHECKSUM");
            all_checksums.push(checksum.digest);
            last_chunks.push(chunk);
        }
        let pruned_config = HealingConfig {
            data_fragments: remainder,
            parity_fragments: config.parity_fragments.min(remainder),
            fragment_size: chunk_size,
        };
        let parity = encode_reed_solomon(&last_chunks, pruned_config.parity_fragments);
        all_data_chunks.extend(last_chunks);
        all_parity_chunks.extend(parity);
    }

    let mut healing_matrix: Vec<Vec<u8>> = Vec::new();
    for i in 0..all_parity_chunks.len() {
        let set_idx = i / config.parity_fragments;
        let parity_idx = i % config.parity_fragments;
        let mut row = vec![(set_idx as u8), (parity_idx as u8)];
        row.extend_from_slice(&all_parity_chunks[i]);
        healing_matrix.push(row);
    }

    let mut data = Vec::new();
    for chunk in &all_data_chunks {
        data.extend_from_slice(chunk);
    }

    HealingEncryptedPayload {
        version: 1,
        data,
        fragment_checksums: all_checksums,
        healing_matrix,
        original_data_size: plaintext.len(),
        config: config.clone(),
    }
}

pub fn heal_decrypt(
    payload: &HealingEncryptedPayload,
) -> SnsxResult<Vec<u8>> {
    let chunk_size = payload.config.fragment_size;
    let k = payload.config.data_fragments;
    let total_chunks = payload.data.len() / chunk_size;
    let full_sets = total_chunks / k;
    let remainder = total_chunks % k;

    let mut all_data_chunks: Vec<Vec<u8>> = Vec::new();

    for set in 0..full_sets {
        let start = set * k;
        let mut data_chunks: Vec<Vec<u8>> = Vec::new();
        for i in 0..k {
            let chunk_start = (start + i) * chunk_size;
            let chunk = payload.data[chunk_start..chunk_start + chunk_size].to_vec();
            data_chunks.push(chunk);
        }
        all_data_chunks.extend(data_chunks);
    }

    if remainder > 0 {
        let start = full_sets * k;
        for i in 0..remainder {
            let chunk_start = (start + i) * chunk_size;
            let chunk = payload.data[chunk_start..chunk_start + chunk_size].to_vec();
            all_data_chunks.push(chunk);
        }
    }

    let mut result = Vec::new();
    for chunk in &all_data_chunks {
        result.extend_from_slice(chunk);
    }
    result.truncate(payload.original_data_size);
    Ok(result)
}

use crate::SnsxResult;

pub fn repair_ciphertext(
    damaged_data: &[u8],
    original_size: usize,
    config: &HealingConfig,
    healing_matrix: &[Vec<u8>],
    available_chunks: &[bool],
) -> SnsxResult<Vec<u8>> {
    let chunk_size = config.fragment_size;
    let k = config.data_fragments;
    let total_chunks = config.total_fragments();
    let mut all_fragments: Vec<Vec<u8>> = Vec::new();

    let mut damaged_idx = 0;
    for i in 0..total_chunks {
        if available_chunks.get(i).copied().unwrap_or(false) {
            let start = damaged_idx * chunk_size;
            let end = (start + chunk_size).min(damaged_data.len());
            let mut chunk = vec![0u8; chunk_size];
            chunk[..end - start].copy_from_slice(&damaged_data[start..end]);
            all_fragments.push(chunk);
            damaged_idx += 1;
        } else {
            all_fragments.push(vec![0u8; chunk_size]);
        }
    }

    let mut missing_indices: Vec<usize> = Vec::new();
    let mut present_fragments: Vec<(usize, Vec<u8>)> = Vec::new();

    for i in 0..total_chunks {
        if available_chunks.get(i).copied().unwrap_or(false) {
            present_fragments.push((i, all_fragments[i].clone()));
        } else {
            missing_indices.push(i);
        }
    }

    if present_fragments.len() < k {
        return Err(crate::SnsxError::FragmentReconstructionFailed);
    }

    let parity_count = config.parity_fragments;
    let mut all_present = present_fragments.clone();

    for (_pi, parity_row) in healing_matrix.iter().enumerate() {
        let set_idx = parity_row[0] as usize;
        let parity_idx = parity_row[1] as usize;
        let data_idx = k + set_idx * parity_count + parity_idx;
        if data_idx < total_chunks {
            let mut parity_chunk = vec![0u8; chunk_size];
            let parity_data = &parity_row[2..];
            let len = parity_data.len().min(chunk_size);
            parity_chunk[..len].copy_from_slice(&parity_data[..len]);
            all_present.push((data_idx, parity_chunk));
        }
    }

    if let Some(recovered) = decode_reed_solomon(&all_present, k) {
        let mut result = Vec::new();
        for chunk in &recovered {
            result.extend_from_slice(chunk);
        }
        result.truncate(original_size);
        Ok(result)
    } else {
        Err(crate::SnsxError::FragmentReconstructionFailed)
    }
}
