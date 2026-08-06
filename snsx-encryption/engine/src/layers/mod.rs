

use crate::SnsxResult;

#[derive(Debug, Clone)]
pub struct LayerState {
    pub id: u8,
    pub key: Vec<u8>,
    pub iv: Vec<u8>,
    pub round: u32,
    pub internal_state: Vec<u8>,
}

pub fn initialize_layer_states(count: u8, key_material: &[u8], iv: &[u8]) -> Vec<LayerState> {
    let mut states = Vec::with_capacity(count as usize);
    
    for i in 0..count {
        let layer_key = derive_layer_key(key_material, i);
        let layer_iv = derive_layer_iv(iv, i);
        
        states.push(LayerState {
            id: i,
            key: layer_key,
            iv: layer_iv,
            round: 0,
            internal_state: Vec::new(),
        });
    }
    
    states
}

pub fn get_layer(id: usize, _states: &[LayerState]) -> Box<dyn LayerProcessor> {
    match id {
        0 => Box::new(Layer0Symbolic),
        1 => Box::new(Layer1DynamicEncoding),
        2 => Box::new(Layer2RecursivePermutation),
        3 => Box::new(Layer3DataFragmentation),
        4 => Box::new(Layer4EntropyReshaping),
        5 => Box::new(Layer5MatrixMutation),
        6 => Box::new(Layer6BitDisplacement),
        7 => Box::new(Layer7MemoryStateObfuscation),
        8 => Box::new(Layer8ContextDependentScrambling),
        9 => Box::new(Layer9RecursiveStateLock),
        _ => Box::new(Layer0Symbolic), 
    }
}

pub trait LayerProcessor {
    fn process(&self, data: &[u8], key: &[u8], sequence: &[u8]) -> SnsxResult<Vec<u8>>;
    fn reverse(&self, data: &[u8], key: &[u8], sequence: &[u8]) -> SnsxResult<Vec<u8>>;
}

struct Layer0Symbolic;

impl LayerProcessor for Layer0Symbolic {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut sbox = build_symbolic_sbox(key);
        let mut result = Vec::with_capacity(data.len());
        
        for (i, &byte) in data.iter().enumerate() {
            let transformed = sbox[byte as usize];
            
            let diffused = transformed
                .wrapping_mul(0x6D)
                .wrapping_add(key[i % key.len()])
                .rotate_left(3);
            result.push(diffused);

            let idx = byte as usize % 256;
            let swap_idx = (byte.wrapping_mul(0xB5).wrapping_add(0x7F)) as usize % 256;
            sbox.swap(idx, swap_idx);
        }
        
        Ok(result)
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut sbox = build_symbolic_sbox(key);
        let mut inv_sbox = [0u8; 256];
        for (i, &v) in sbox.iter().enumerate() {
            inv_sbox[v as usize] = i as u8;
        }
        
        let mut result = Vec::with_capacity(data.len());
        
        for &byte in data {
            
            let undiffused = byte.rotate_right(3)
                .wrapping_sub(key[result.len() % key.len()])
                .wrapping_mul(0x65);

            let original = inv_sbox[undiffused as usize % 256];
            result.push(original);

            let idx = original as usize % 256;
            let swap_idx = (original.wrapping_mul(0xB5).wrapping_add(0x7F)) as usize % 256;
            sbox.swap(idx, swap_idx);

            for (i, &v) in sbox.iter().enumerate() {
                inv_sbox[v as usize] = i as u8;
            }
        }
        
        Ok(result)
    }
}

fn build_symbolic_sbox(key: &[u8]) -> [u8; 256] {
    let mut sbox = [0u8; 256];
    for i in 0..256 {
        sbox[i] = i as u8;
    }
    
    let mut j: u8 = 0;
    for i in 0..256 {
        j = j.wrapping_add(sbox[i]).wrapping_add(key[i % key.len()]);
        sbox.swap(i, j as usize);
    }

    for round in 0..4 {
        for i in 0usize..256 {
            let j = (i.wrapping_mul(0xB5).wrapping_add(round * 128)) % 256;
            sbox.swap(i, j);
        }
    }
    
    sbox
}

struct Layer1DynamicEncoding;

impl LayerProcessor for Layer1DynamicEncoding {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut result = Vec::with_capacity(data.len());
        
        for (i, &byte) in data.iter().enumerate() {
            let k = key[i % key.len()];
            
            let transformed = byte
                .wrapping_mul(0xB5)
                .wrapping_add(k)
                .rotate_left((i % 8) as u32);
            result.push(transformed);
        }
        
        Ok(result)
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut result = Vec::with_capacity(data.len());
        
        for (i, &byte) in data.iter().enumerate() {
            let k = key[i % key.len()];
            
            let restored = byte
                .rotate_right((i % 8) as u32)
                .wrapping_sub(k)
                .wrapping_mul(0x9D);
            result.push(restored);
        }
        
        Ok(result)
    }
}

struct Layer2RecursivePermutation;

impl LayerProcessor for Layer2RecursivePermutation {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        if data.is_empty() {
            return Ok(Vec::new());
        }
        Ok(crate::permutation::permute_bytes(data, key, 0))
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        if data.is_empty() {
            return Ok(Vec::new());
        }
        Ok(crate::permutation::reverse_permute_bytes(data, key, 0))
    }
}

struct Layer3DataFragmentation;

impl LayerProcessor for Layer3DataFragmentation {
    fn process(&self, data: &[u8], key: &[u8], sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        if data.is_empty() {
            return Ok(Vec::new());
        }
        
        let num_stripes = 4.max(sequence.len() % 8 + 2) as usize;
        let mut stripes = vec![Vec::new(); num_stripes];
        
        for (i, &byte) in data.iter().enumerate() {
            let stripe_idx = i % num_stripes;
            let key_byte = key[i % key.len()];
            stripes[stripe_idx].push(byte ^ key_byte);
        }

        let mut order: Vec<usize> = (0..num_stripes).collect();
        for i in 0..num_stripes {
            let j = key[i % key.len()] as usize % num_stripes;
            order.swap(i, j);
        }
        
        let mut result = Vec::with_capacity(data.len());
        for &idx in &order {
            result.extend_from_slice(&stripes[idx]);
        }
        
        Ok(result)
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        if data.is_empty() {
            return Ok(Vec::new());
        }
        
        let num_stripes = 4.max(sequence.len() % 8 + 2) as usize;
        let stripe_sizes = compute_stripe_sizes(data.len(), num_stripes);

        let mut order: Vec<usize> = (0..num_stripes).collect();
        for i in 0..num_stripes {
            let j = key[i % key.len()] as usize % num_stripes;
            order.swap(i, j);
        }
        
        let mut stripes = vec![Vec::new(); num_stripes];
        let mut offset = 0;
        for &idx in &order {
            let size = stripe_sizes[idx];
            stripes[idx] = data[offset..offset + size].to_vec();
            offset += size;
        }

        let mut result = vec![0u8; data.len()];
        for i in 0..data.len() {
            let stripe_idx = i % num_stripes;
            let pos_in_stripe = i / num_stripes;
            if pos_in_stripe < stripes[stripe_idx].len() {
                let key_byte = key[i % key.len()];
                result[i] = stripes[stripe_idx][pos_in_stripe] ^ key_byte;
            }
        }
        
        Ok(result)
    }
}

fn compute_stripe_sizes(total: usize, num: usize) -> Vec<usize> {
    let base = total / num;
    let rem = total % num;
    let mut sizes = vec![base; num];
    for i in 0..rem {
        sizes[i] += 1;
    }
    sizes
}

struct Layer4EntropyReshaping;

impl LayerProcessor for Layer4EntropyReshaping {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        Ok(crate::entropy::amplify_entropy(data, key, 4))
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        Ok(crate::entropy::reverse_amplify_entropy(data, key, 4))
    }
}

struct Layer5MatrixMutation;

impl LayerProcessor for Layer5MatrixMutation {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let cols = 8usize;
        let rows = (data.len() + cols - 1) / cols;
        Ok(crate::permutation::matrix_scramble(data, key, (rows, cols)))
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let cols = 8usize;
        let rows = (data.len() + cols - 1) / cols;
        Ok(crate::permutation::reverse_matrix_scramble(data, key, (rows, cols)))
    }
}

struct Layer6BitDisplacement;

impl LayerProcessor for Layer6BitDisplacement {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        Ok(crate::permutation::displace_bits(data, key, 6))
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        Ok(crate::permutation::reverse_displace_bits(data, key, 6))
    }
}

struct Layer7MemoryStateObfuscation;

impl LayerProcessor for Layer7MemoryStateObfuscation {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut result = Vec::with_capacity(data.len());
        let mut state = key.iter().copied().collect::<Vec<_>>();
        
        for (i, &byte) in data.iter().enumerate() {
            let state_byte = state[i % state.len()];
            let transformed = byte
                .wrapping_mul(0x9F)
                .wrapping_add(state_byte)
                .rotate_left((i % 8) as u32);
            
            result.push(transformed);

            let feedback = transformed.wrapping_mul(0xB5);
            let idx = i % state.len();
            state[idx] ^= feedback;
        }
        
        Ok(result)
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut result = Vec::with_capacity(data.len());
        let mut state = key.iter().copied().collect::<Vec<_>>();
        
        for (i, &byte) in data.iter().enumerate() {
            let state_byte = state[i % state.len()];

            let undiffused = byte.rotate_right((i % 8) as u32)
                .wrapping_sub(state_byte)
                .wrapping_mul(0x5F);
            
            result.push(undiffused);

            let feedback = byte.wrapping_mul(0xB5);
            let idx = i % state.len();
            state[idx] ^= feedback;
        }
        
        Ok(result)
    }
}

struct Layer8ContextDependentScrambling;

impl LayerProcessor for Layer8ContextDependentScrambling {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        if data.len() < 2 {
            return Ok(data.to_vec());
        }
        
        let mut result = data.to_vec();
        let context_window = 4usize;
        
        for i in 0..result.len() - 1 {
            let context_start = i.saturating_sub(context_window);
            let context: u8 = (context_start..=i).fold(0u8, |acc, j| {
                acc.wrapping_mul(0x6D).wrapping_add(key[j % key.len()])
            });
            
            let key_byte = key[i % key.len()];
            let scramble_amount = (context.wrapping_mul(key_byte)) as usize % 8;
            
            if scramble_amount > 0 && i + scramble_amount < result.len() {
                result.swap(i, i + scramble_amount);
            }
        }
        
        Ok(result)
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        if data.len() < 2 {
            return Ok(data.to_vec());
        }
        
        let mut result = data.to_vec();
        let context_window = 4usize;
        
        for i in (0..result.len() - 1).rev() {
            let context_start = i.saturating_sub(context_window);
            let context: u8 = (context_start..=i).fold(0u8, |acc, j| {
                acc.wrapping_mul(0x6D).wrapping_add(key[j % key.len()])
            });
            
            let key_byte = key[i % key.len()];
            let scramble_amount = (context.wrapping_mul(key_byte)) as usize % 8;
            
            if scramble_amount > 0 && i + scramble_amount < result.len() {
                result.swap(i, i + scramble_amount);
            }
        }
        
        Ok(result)
    }
}

struct Layer9RecursiveStateLock;

impl LayerProcessor for Layer9RecursiveStateLock {
    fn process(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut result = Vec::with_capacity(data.len());
        let mut lock_state: u64 = 0x9E3779B97F4A7C15;
        
        for (i, &byte) in data.iter().enumerate() {
            let k = key[i % key.len()] as u64;

            lock_state = lock_state
                .wrapping_mul(0xC6A4A7935BD1E995)
                .wrapping_add(k)
                .rotate_left(17);
            
            let lock_byte = ((lock_state ^ (lock_state >> 31)) as u8) | 1; 
            let transformed = byte
                .wrapping_mul(lock_byte)
                .wrapping_add(k as u8)
                .rotate_left(i as u32 % 8);
            
            result.push(transformed);

            lock_state ^= (transformed as u64).rotate_left(23);
        }
        
        Ok(result)
    }
    
    fn reverse(&self, data: &[u8], key: &[u8], _sequence: &[u8]) -> SnsxResult<Vec<u8>> {
        let mut result = Vec::with_capacity(data.len());
        let mut lock_state: u64 = 0x9E3779B97F4A7C15;
        
        for (i, &byte) in data.iter().enumerate() {
            let k = key[i % key.len()] as u64;

            lock_state = lock_state
                .wrapping_mul(0xC6A4A7935BD1E995)
                .wrapping_add(k)
                .rotate_left(17);
            
            let lock_byte = ((lock_state ^ (lock_state >> 31)) as u8) | 1; 

            let undiffused = byte.rotate_right(i as u32 % 8)
                .wrapping_sub(k as u8)
                .wrapping_mul(mod_inv_u8(lock_byte));
            
            result.push(undiffused);

            lock_state ^= (byte as u64).rotate_left(23);
        }
        
        Ok(result)
    }
}

fn mod_inv_u8(v: u8) -> u8 {
    debug_assert!(v % 2 == 1, "mod_inv_u8 requires odd input");
    const INV_TABLE: [u8; 128] = [
         1, 171, 205, 183,  57, 163, 197, 239,
       241,  27,  61, 167,  41,  19,  53, 223,
       225, 139, 173, 151,  25, 131, 165, 207,
       209, 251,  29, 135,   9, 243,  21, 191,
       193, 107, 141, 119, 249,  99, 133, 175,
       177, 219, 253, 103, 233, 211, 245, 159,
       161,  75, 109,  87, 217,  67, 101, 143,
       145, 187, 221,  71, 201, 179, 213, 127,
       129,  43,  77,  55, 185,  35,  69, 111,
       113, 155, 189,  39, 169, 147, 181,  95,
        97,  11,  45,  23, 153,   3,  37,  79,
        81, 123, 157,   7, 137, 115, 149,  63,
        65, 235,  13, 247, 121, 227,   5,  47,
        49,  91, 125, 231, 105,  83, 117,  31,
        33, 203, 237, 215,  89, 195, 229,  15,
        17,  59,  93, 199,  73,  51,  85, 255,
    ];
    INV_TABLE[(v >> 1) as usize]
}

fn derive_layer_key(key_material: &[u8], layer_id: u8) -> Vec<u8> {
    let mut hasher = crate::hashing::SnsxHasher::new(key_material);
    hasher.update(&[layer_id, 0xFF, layer_id.wrapping_mul(0x7D)]);
    hasher.update(&layer_id.to_le_bytes());
    let hash = hasher.finalize();
    hash.digest
}

fn derive_layer_iv(iv: &[u8], layer_id: u8) -> Vec<u8> {
    let mut hasher = crate::hashing::SnsxHasher::new(iv);
    hasher.update(&[layer_id, 0xAA, layer_id.wrapping_add(0x3F)]);
    let hash = hasher.finalize();
    hash.digest
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_all_layers_roundtrip() {
        let data = b"Testing all 10 encryption layers roundtrip";
        let key = b"layer_test_key_12345";
        let seq = b"layer_sequence";
        
        let states = initialize_layer_states(10, key, &[0u8; 32]);

        let layer4 = get_layer(4, &states);
        let l4_fwd = layer4.process(data, &states[4].key, seq).unwrap();
        let l4_rev = layer4.reverse(&l4_fwd, &states[4].key, seq).unwrap();
        assert_eq!(l4_rev, data, "Layer 4 alone fails");

        let mut current = data.to_vec();
        for i in 0..10 {
            let layer = get_layer(i, &states);
            let fwd = layer.process(&current, &states[i].key, seq).unwrap();
            let rev = layer.reverse(&fwd, &states[i].key, seq).unwrap();
            assert_eq!(rev, current, "Layer {} roundtrip failed at forward index {}", i, i);
            current = fwd;
        }

        for i in (0..10).rev() {
            let layer = get_layer(i, &states);
            current = layer.reverse(&current, &states[i].key, seq).unwrap();
        }
        
        assert_eq!(current, data);
    }
}
