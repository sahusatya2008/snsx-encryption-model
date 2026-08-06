

use rand::RngCore;
use rand_chacha::ChaChaRng;
use rand::SeedableRng;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone)]
pub struct EntropyPool {
    inner: ChaChaRng,
    seed: Vec<u8>,
    pool_size: usize,
    amplification_factor: u8,
    collected_entropy: Vec<u8>,
}

impl EntropyPool {
    
    pub fn new(amplification_factor: u8) -> Self {
        
        let mut seed_material = Vec::new();

        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        seed_material.extend_from_slice(&now.to_le_bytes());

        seed_material.push((std::process::id() & 0xFF) as u8);
        seed_material.push(((std::process::id() >> 8) & 0xFF) as u8);

        let stack_var: u64 = 0xDEADBEEFCAFEBABE;
        seed_material.extend_from_slice(&stack_var.to_le_bytes());

        let heap_ptr = Box::into_raw(Box::new(0u64));
        let ptr_val = heap_ptr as u64;
        seed_material.extend_from_slice(&ptr_val.to_le_bytes());
        let _ = unsafe { Box::from_raw(heap_ptr) };

        for _ in 0..64 {
            let start = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .subsec_nanos();
            let _ = (0u64..100).map(|i| i.wrapping_mul(7)).sum::<u64>();
            let end = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .subsec_nanos();
            seed_material.push(((end.wrapping_sub(start)) & 0xFF) as u8);
        }

        for _ in 0..amplification_factor {
            let mut amplified = Vec::new();
            for window in seed_material.windows(2) {
                let val = window[0].wrapping_mul(0xB5)
                    .wrapping_add(window[1])
                    .rotate_left(3);
                amplified.push(val);
            }
            seed_material = amplified;
        }
        
        let seed_u64 = seed_to_u64(&seed_material);
        let inner = ChaChaRng::seed_from_u64(seed_u64);
        
        Self {
            inner,
            seed: seed_material,
            pool_size: 4096,
            amplification_factor,
            collected_entropy: Vec::new(),
        }
    }

    pub fn get_seed(&self) -> Vec<u8> {
        self.seed.clone()
    }

    pub fn generate(&mut self, count: usize) -> Vec<u8> {
        let mut result = vec![0u8; count];
        for chunk in result.chunks_mut(32) {
            let mut buf = [0u8; 32];
            self.inner.fill_bytes(&mut buf);
            let len = chunk.len().min(32);
            chunk.copy_from_slice(&buf[..len]);
        }
        result
    }

    pub fn generate_iv(&mut self, length: usize) -> Vec<u8> {
        self.generate(length)
    }

    pub fn generate_session_id(&mut self) -> Vec<u8> {
        let mut id = self.generate(32);
        
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let time_bytes = now.to_le_bytes();
        for (i, &t) in time_bytes.iter().enumerate() {
            let mix = (t as u32).wrapping_mul(0x9E3779B9);
            id[i % 32] ^= (mix & 0xFF) as u8;
        }
        id
    }

    pub fn refill(&mut self) {
        let new_seed = self.generate(64);
        let seed_u64 = seed_to_u64(&new_seed);
        self.inner = ChaChaRng::seed_from_u64(seed_u64);
        self.seed = new_seed;
    }
}

pub fn amplify_entropy(data: &[u8], key: &[u8], factor: u8) -> Vec<u8> {
    if data.is_empty() {
        return Vec::new();
    }
    
    let mut current = data.to_vec();
    
    for f in 0..factor {
        
        let round_key = (f.wrapping_mul(0x7D)).wrapping_add(key[(f as usize) % key.len()]);
        let mut perm: Vec<usize> = (0..current.len()).collect();
        let perm_seed = round_key as usize;
        for i in (1..perm.len()).rev() {
            let j = (perm_seed.wrapping_mul(i).wrapping_add(f as usize)) % (i + 1);
            perm.swap(i, j);
        }

        let orig = current.clone();
        for i in 0..current.len() {
            let k = round_key.wrapping_mul((i + 1) as u8).wrapping_add(f);
            let src_val = orig[perm[i]];
            current[i] = src_val
                .wrapping_mul(0xB5)
                .wrapping_add(k)
                .rotate_left(f as u32 % 8);
        }
    }
    
    current
}

pub fn reverse_amplify_entropy(data: &[u8], key: &[u8], factor: u8) -> Vec<u8> {
    let mut current = data.to_vec();
    
    for f in (0..factor).rev() {
        let round_key = (f.wrapping_mul(0x7D)).wrapping_add(key[(f as usize) % key.len()]);
        let mut perm: Vec<usize> = (0..current.len()).collect();
        let perm_seed = round_key as usize;
        for i in (1..perm.len()).rev() {
            let j = (perm_seed.wrapping_mul(i).wrapping_add(f as usize)) % (i + 1);
            perm.swap(i, j);
        }
        let mut inv = vec![0usize; perm.len()];
        for (i, &p) in perm.iter().enumerate() {
            inv[p] = i;
        }

        let orig = current.clone();
        for i in 0..current.len() {
            let k = round_key.wrapping_mul((inv[i] + 1) as u8).wrapping_add(f);
            let reversed = orig[inv[i]]
                .rotate_right(f as u32 % 8)
                .wrapping_sub(k)
                .wrapping_mul(0x9D);
            current[i] = reversed;
        }
    }
    
    current
}

pub fn generate_entropy_signature(data: &[u8], pool: &mut EntropyPool) -> Vec<u8> {
    let mut hasher = crate::hashing::SnsxHasher::new(&pool.generate(32));
    hasher.update(data);
    hasher.update(&pool.generate(16));
    let hash = hasher.finalize();
    
    let mut signature = hash.digest;

    let pool_bytes = pool.generate(32);
    for (i, &pb) in pool_bytes.iter().enumerate() {
        if i < signature.len() {
            signature[i] = signature[i].wrapping_mul(0x9E)
                .wrapping_add(pb)
                .rotate_left(i as u32 % 8);
        }
    }
    
    signature
}

pub fn measure_entropy(data: &[u8]) -> f64 {
    if data.is_empty() {
        return 0.0;
    }
    
    let mut frequency = [0u64; 256];
    for &byte in data {
        frequency[byte as usize] += 1;
    }
    
    let len = data.len() as f64;
    let mut entropy = 0.0f64;
    
    for &count in frequency.iter() {
        if count > 0 {
            let p = count as f64 / len;
            entropy -= p * p.log2();
        }
    }
    
    entropy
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_entropy_pool_generation() {
        let mut pool = EntropyPool::new(12);
        let random = pool.generate(256);
        assert_eq!(random.len(), 256);

        assert!(random.iter().any(|&b| b != 0));
    }

    #[test]
    fn test_entropy_measurement() {
        let low_entropy = vec![0u8; 1024];
        let high_entropy = (0..1024).map(|i| (i & 0xFF) as u8).collect::<Vec<_>>();
        
        let low = measure_entropy(&low_entropy);
        let high = measure_entropy(&high_entropy);
        
        assert!(low < high);
    }
}
