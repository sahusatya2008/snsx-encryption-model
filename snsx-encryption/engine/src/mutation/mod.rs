

use crate::hashing::SnsxHasher;

#[derive(Debug, Clone)]
pub struct MutationContext {
    pub round: u32,
    pub mutation_vector: Vec<u8>,
    pub feedback_state: Vec<u8>,
    pub adaptation_rate: f64,
}

impl MutationContext {
    pub fn new(key: &[u8], round: u32) -> Self {
        let mut hasher = SnsxHasher::new(key);
        hasher.update(&round.to_le_bytes());
        hasher.update(b"MUTATION_CONTEXT");
        
        let hash = hasher.finalize();
        
        Self {
            round,
            mutation_vector: hash.digest.clone(),
            feedback_state: hash.digest,
            adaptation_rate: 0.5,
        }
    }

    pub fn mutate(&mut self, data: &[u8]) -> Vec<u8> {
        let mut result = Vec::with_capacity(data.len());
        
        for (i, &byte) in data.iter().enumerate() {
            let vec_byte = self.mutation_vector[i % self.mutation_vector.len()];
            let feedback = self.feedback_state[i % self.feedback_state.len()];

            let mutated = byte
                .wrapping_mul(0xB5)
                .wrapping_add(vec_byte)
                .wrapping_sub(feedback)
                .rotate_left((i as u32) % 8);
            
            result.push(mutated);

            let idx = i % self.mutation_vector.len();
            self.mutation_vector[idx] = self.mutation_vector[idx]
                .wrapping_add(mutated)
                .rotate_left(3);
        }

        self.adaptation_rate = self.adaptation_rate * 0.9 + 0.1 * (data.len() as f64 / 256.0).min(1.0);
        self.round += 1;
        
        result
    }

    pub fn reverse_mutate(&mut self, data: &[u8]) -> Vec<u8> {
        
        let mut result = Vec::with_capacity(data.len());
        let mut temp_vector = self.mutation_vector.clone();
        let temp_feedback = self.feedback_state.clone();
        
        for (i, &byte) in data.iter().enumerate() {
            let vec_byte = temp_vector[i % temp_vector.len()];
            let feedback = temp_feedback[i % temp_feedback.len()];

            let unmuted = byte
                .rotate_right((i as u32) % 8)
                .wrapping_add(feedback)
                .wrapping_sub(vec_byte)
                .wrapping_mul(0x9D);
            
            result.push(unmuted);

            let idx = i % temp_vector.len();
            temp_vector[idx] = temp_vector[idx]
                .wrapping_add(byte)
                .rotate_left(3);
        }
        
        self.mutation_vector = temp_vector;
        self.feedback_state = temp_feedback;
        
        result
    }
}

pub fn adaptive_transform(data: &[u8], key: &[u8], round: u32) -> Vec<u8> {
    let mut ctx = MutationContext::new(key, round);
    ctx.mutate(data)
}

pub fn reverse_adaptive_transform(data: &[u8], key: &[u8], round: u32) -> Vec<u8> {
    let mut ctx = MutationContext::new(key, round);
    ctx.reverse_mutate(data)
}

fn build_permutation_table(key: &[u8]) -> [u8; 256] {
    let mut table: [u8; 256] = core::array::from_fn(|i| i as u8);
    let mut seed = Vec::new();
    seed.extend_from_slice(key);
    seed.extend_from_slice(b"SUBST_TABLE");
    let hasher = crate::hashing::SnsxHasher::new(&seed);
    let hash = hasher.finalize();
    
    let mut rng_state = u64::from_le_bytes([
        hash.digest[0], hash.digest[1], hash.digest[2], hash.digest[3],
        hash.digest[4], hash.digest[5], hash.digest[6], hash.digest[7],
    ]);
    for i in (1..256).rev() {
        rng_state = rng_state.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        let j = ((rng_state >> 32) as usize) % (i + 1);
        table.swap(i, j);
    }
    table
}

pub fn dynamic_substitution(data: &[u8], key: &[u8]) -> Vec<u8> {
    let mut result = Vec::with_capacity(data.len());
    let mut table = build_permutation_table(key);
    
    for (i, &byte) in data.iter().enumerate() {
        let key_byte = key[i % key.len()];
        let idx = byte.wrapping_add(key_byte) as usize;
        let substituted = table[idx];
        
        result.push(substituted);

        let adapt_idx = (substituted.wrapping_add(key_byte)) as usize;
        let swap_idx = (byte.wrapping_mul(0x9D)) as usize;
        table.swap(adapt_idx % 256, swap_idx % 256);
    }
    
    result
}

pub fn reverse_dynamic_substitution(data: &[u8], key: &[u8]) -> Vec<u8> {
    let mut result = Vec::with_capacity(data.len());
    let mut table = build_permutation_table(key);
    
    for (i, &byte) in data.iter().enumerate() {
        let key_byte = key[i % key.len()];

        let mut original_idx = 0usize;
        for (j, &v) in table.iter().enumerate() {
            if v == byte {
                original_idx = j;
                break;
            }
        }
        let result_byte = (original_idx as u8).wrapping_sub(key_byte);
        
        result.push(result_byte);

        let adapt_idx = (byte.wrapping_add(key_byte)) as usize;
        let swap_idx = (result_byte.wrapping_mul(0x9D)) as usize;
        table.swap(adapt_idx % 256, swap_idx % 256);
    }
    
    result
}

pub fn recursive_diffuse(data: &[u8], key: &[u8], depth: u8) -> Vec<u8> {
    let mut current = data.to_vec();
    
    for d in 0..depth {
        let mut diffused = Vec::with_capacity(current.len());
        let key_byte = key[d as usize % key.len()];
        
        for i in 0..current.len() {
            let left = if i > 0 { current[i - 1] } else { 0 };
            let right = if i + 1 < current.len() { current[i + 1] } else { 0 };
            let center = current[i];

            let result = center
                .wrapping_mul(0x6D)
                .wrapping_add(left)
                .wrapping_sub(right)
                .wrapping_add(key_byte)
                .rotate_left(d as u32 * 2);
            
            diffused.push(result);
        }
        
        current = diffused;
    }
    
    current
}

pub fn reverse_recursive_diffuse(data: &[u8], key: &[u8], depth: u8) -> Vec<u8> {
    let mut current = data.to_vec();
    
    for d in (0..depth).rev() {
        let mut undiffused = Vec::with_capacity(current.len());
        let key_byte = key[d as usize % key.len()];
        
        for i in 0..current.len() {
            let raw = current[i]
                .rotate_right(d as u32 * 2)
                .wrapping_sub(key_byte)
                .wrapping_add(0); 
            undiffused.push(raw);
        }

        let mut solved = vec![0u8; current.len()];
        solved[0] = undiffused[0]
            .wrapping_sub(0)
            .wrapping_add(0)
            .wrapping_mul(0x6D);
        
        for i in 1..solved.len() {
            let left = solved[i - 1];
            let right = if i + 1 < current.len() { undiffused[i + 1] } else { 0 };
            
            solved[i] = undiffused[i]
                .wrapping_sub(left)
                .wrapping_add(right)
                .wrapping_sub(key_byte)
                .wrapping_mul(0x6D);
        }
        
        current = solved;
    }
    
    current
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mutation_roundtrip() {
        let data = b"Mutation engine test data for roundtrip verification";
        let key = b"mutation_key";
        
        let mut ctx = MutationContext::new(key, 0);
        let mutated = ctx.mutate(data);
        
        let mut ctx2 = MutationContext::new(key, 0);
        let restored = ctx2.reverse_mutate(&mutated);
        
        assert_eq!(restored, data);
    }

    #[test]
    fn test_dynamic_substitution_roundtrip() {
        let data = b"Dynamic substitution test vector";
        let key = b"substitution_key";
        
        let substituted = dynamic_substitution(data, key);
        let restored = reverse_dynamic_substitution(&substituted, key);
        
        assert_eq!(restored, data);
    }
}
