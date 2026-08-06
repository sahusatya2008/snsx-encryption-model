

use rand::Rng;
use rand_chacha::ChaChaRng;
use rand::SeedableRng;

use crate::entropy::EntropyPool;

#[derive(Debug, Clone)]
pub struct PermutationState {
    pub order: Vec<usize>,
    pub inverse_order: Vec<usize>,
    pub seed: Vec<u8>,
    pub rounds: u32,
}

pub fn generate_permutation(n: usize, seed: &[u8], rounds: u32) -> Vec<usize> {
    let mut indices: Vec<usize> = (0..n).collect();
    let seed_u64 = seed_to_u64(seed);
    let mut rng = ChaChaRng::seed_from_u64(seed_u64);

    for i in (1..n).rev() {
        let j = rng.gen_range(0..=i);
        indices.swap(i, j);
    }

    for round in 0..rounds {
        let round_seed = seed_u64.wrapping_add(round as u64).wrapping_mul(0x9E3779B9);
        let mut round_rng = ChaChaRng::seed_from_u64(round_seed);

        for _ in 0..3 {
            for i in 0..n {
                let j = round_rng.gen::<usize>() % n;
                let k = round_rng.gen::<usize>() % n;
                
                let temp = indices[i];
                indices[i] = indices[k];
                indices[k] = indices[j];
                indices[j] = temp;
            }
        }

        for i in (0..n).step_by(2) {
            if i + 1 < n {
                if round_rng.gen::<f64>() > 0.5 {
                    indices.swap(i, i + 1);
                }
            }
        }
    }
    
    indices
}

pub fn inverse_permutation(perm: &[usize]) -> Vec<usize> {
    let mut inv = vec![0usize; perm.len()];
    for (i, &p) in perm.iter().enumerate() {
        inv[p] = i;
    }
    inv
}

pub fn scramble_fragment_order(
    fragment_count: usize,
    pool: &EntropyPool,
    rounds: u32,
) -> Vec<usize> {
    let seed = pool.get_seed();
    generate_permutation(fragment_count, &seed, rounds)
}

pub fn regenerate_fragment_order(
    fragment_count: usize,
    seed: &[u8],
    rounds: u32,
) -> Vec<usize> {
    generate_permutation(fragment_count, seed, rounds)
}

pub fn permute_bytes(data: &[u8], key: &[u8], round: u32) -> Vec<u8> {
    let n = data.len();
    if n <= 1 {
        return data.to_vec();
    }
    
    let mut combined = Vec::new();
    combined.extend_from_slice(key);
    combined.extend_from_slice(&round.to_le_bytes());
    combined.extend_from_slice(&(n as u64).to_le_bytes());
    
    let hasher = crate::hashing::SnsxHasher::new(&combined);
    let hash = hasher.finalize();
    
    let seed = seed_from_hash(&hash.digest);
    let perm = generate_permutation(n, &seed, 1);
    
    let mut result = vec![0u8; n];
    for (i, &src) in perm.iter().enumerate() {
        result[i] = data[src];
    }
    
    result
}

pub fn reverse_permute_bytes(data: &[u8], key: &[u8], round: u32) -> Vec<u8> {
    let n = data.len();
    if n <= 1 {
        return data.to_vec();
    }

    let mut combined = Vec::new();
    combined.extend_from_slice(key);
    combined.extend_from_slice(&round.to_le_bytes());
    combined.extend_from_slice(&(n as u64).to_le_bytes());
    
    let hasher = crate::hashing::SnsxHasher::new(&combined);
    let hash = hasher.finalize();
    
    let seed = seed_from_hash(&hash.digest);
    let perm = generate_permutation(n, &seed, 1);
    let inv = inverse_permutation(&perm);
    
    let mut result = vec![0u8; n];
    for (i, &src) in inv.iter().enumerate() {
        result[i] = data[src];
    }
    
    result
}

pub fn matrix_scramble(data: &[u8], key: &[u8], dimensions: (usize, usize)) -> Vec<u8> {
    let (rows, cols) = dimensions;
    let total = rows * cols;
    let data_len = data.len();
    
    if data_len == 0 || total == 0 {
        return Vec::new();
    }
    
    let full_blocks = data_len / total;
    let remainder = data_len % total;
    let mut result = Vec::with_capacity(data_len);
    
    for m in 0..full_blocks {
        let offset = m * total;
        let block = &data[offset..offset + total];
        
        let row_seed = key.iter().chain(&(m as u64).to_le_bytes()).copied().collect::<Vec<_>>();
        let col_seed = key.iter().chain(&(m as u64 + 1000).to_le_bytes()).copied().collect::<Vec<_>>();
        
        let row_perm = generate_permutation(rows, &row_seed, 3);
        let col_perm = generate_permutation(cols, &col_seed, 3);
        
        let mut scrambled = vec![0u8; total];
        for r in 0..rows {
            for c in 0..cols {
                let src_r = row_perm[r] % rows;
                let src_c = col_perm[c] % cols;
                let src = src_r * cols + src_c;
                let dst = r * cols + c;
                scrambled[dst] = block[src];
            }
        }
        
        result.extend_from_slice(&scrambled);
    }

    if remainder > 0 {
        result.extend_from_slice(&data[data_len - remainder..]);
    }
    
    result
}

pub fn reverse_matrix_scramble(data: &[u8], key: &[u8], dimensions: (usize, usize)) -> Vec<u8> {
    let (rows, cols) = dimensions;
    let total = rows * cols;
    let data_len = data.len();
    
    if data_len == 0 || total == 0 {
        return Vec::new();
    }
    
    let full_blocks = data_len / total;
    let remainder = data_len % total;
    let mut result = Vec::with_capacity(data_len);
    
    for m in 0..full_blocks {
        let offset = m * total;
        let block = &data[offset..offset + total];
        
        let row_seed = key.iter().chain(&(m as u64).to_le_bytes()).copied().collect::<Vec<_>>();
        let col_seed = key.iter().chain(&(m as u64 + 1000).to_le_bytes()).copied().collect::<Vec<_>>();
        
        let row_perm = generate_permutation(rows, &row_seed, 3);
        let col_perm = generate_permutation(cols, &col_seed, 3);
        
        let mut unscrambled = vec![0u8; total];
        for r in 0..rows {
            for c in 0..cols {
                let src = r * cols + c;
                let dst = row_perm[r] * cols + col_perm[c];
                unscrambled[dst] = block[src];
            }
        }
        
        result.extend_from_slice(&unscrambled);
    }

    if remainder > 0 {
        result.extend_from_slice(&data[data_len - remainder..]);
    }
    
    result
}

pub fn displace_bits(data: &[u8], key: &[u8], round: u32) -> Vec<u8> {
    let mut rng_seed = Vec::new();
    rng_seed.extend_from_slice(key);
    rng_seed.extend_from_slice(&round.to_le_bytes());
    let seed_u64 = seed_to_u64(&rng_seed);
    let mut rng = ChaChaRng::seed_from_u64(seed_u64);
    
    let mut result = Vec::with_capacity(data.len());
    
    for &byte in data {
        if rng.gen::<f64>() > 0.3 {
            
            let order = generate_permutation(8, &rng_seed, 1);
            let mut new_byte = 0u8;
            for i in 0..8 {
                let src_bit = (byte >> (order[i] % 8)) & 1;
                new_byte |= src_bit << i;
            }
            result.push(new_byte);
        } else {
            result.push(byte ^ rng.gen::<u8>());
        }
    }
    
    result
}

pub fn reverse_displace_bits(data: &[u8], key: &[u8], round: u32) -> Vec<u8> {
    let mut rng_seed = Vec::new();
    rng_seed.extend_from_slice(key);
    rng_seed.extend_from_slice(&round.to_le_bytes());
    let seed_u64 = seed_to_u64(&rng_seed);
    let mut rng = ChaChaRng::seed_from_u64(seed_u64);
    let order = generate_permutation(8, &rng_seed, 1);
    let mut inv_order = vec![0usize; 8];
    for (i, &src) in order.iter().enumerate() {
        if src < 8 {
            inv_order[src] = i;
        }
    }
    
    let mut result = Vec::with_capacity(data.len());
    
    for &byte in data {
        if rng.gen::<f64>() > 0.3 {
            let mut new_byte = 0u8;
            for i in 0..8 {
                let src_bit = (byte >> (inv_order[i] % 8)) & 1;
                new_byte |= src_bit << i;
            }
            result.push(new_byte);
        } else {
            result.push(byte ^ rng.gen::<u8>());
        }
    }
    
    result
}

fn seed_to_u64(seed: &[u8]) -> u64 {
    let mut val = 0u64;
    for (i, &byte) in seed.iter().take(8).enumerate() {
        val |= (byte as u64) << (i * 8);
    }
    
    val = val.wrapping_mul(0x9E3779B97F4A7C15).rotate_left(31);
    val ^= val >> 17;
    val.wrapping_mul(0xC6A4A7935BD1E995)
}

fn seed_from_hash(hash: &[u8]) -> Vec<u8> {
    let mut seed = hash.to_vec();
    
    while seed.len() < 8 {
        seed.push(0);
    }
    seed
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_permutation_reversibility() {
        let data = b"Hello World! This is a test of permutation.";
        let key = b"perm_key";
        
        let permuted = permute_bytes(data, key, 1);
        let restored = reverse_permute_bytes(&permuted, key, 1);
        
        assert_eq!(restored, data);
    }

    #[test]
    fn test_matrix_scramble_reversibility() {
        let data = b"Matrix scrambling test data block for verification";
        let key = b"matrix_key";
        
        let scrambled = matrix_scramble(data, key, (4, 8));
        let restored = reverse_matrix_scramble(&scrambled, key, (4, 8));
        
        assert_eq!(restored, data);
    }
}
