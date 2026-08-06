

use crate::hashing::{SnsxHasher, recursive_entropy_hash};

pub fn derive_multi_dimensional_keys(
    master_key: &[u8],
    iv: &[u8],
    layer_count: u8,
) -> Vec<Vec<u8>> {
    let mut derived_keys = Vec::with_capacity(layer_count as usize);
    
    for layer in 0..layer_count {
        let key = derive_dimension_key(master_key, iv, layer);
        derived_keys.push(key);
    }
    
    derived_keys
}

fn derive_dimension_key(master_key: &[u8], iv: &[u8], dimension: u8) -> Vec<u8> {
    
    let mut hasher = SnsxHasher::new(master_key);
    hasher.update(iv);
    hasher.update(&[dimension, 0x7D, dimension.wrapping_mul(0x9E)]);
    hasher.update(&dimension.to_le_bytes());
    
    let base_hash = hasher.finalize();
    let mut key = base_hash.digest;

    for round in 0..8 {
        let mut round_hasher = SnsxHasher::new(&key);
        round_hasher.update(&[round, round.wrapping_mul(0xB5), round.wrapping_add(0x3F)]);
        round_hasher.update(master_key);
        round_hasher.update(&dimension.to_le_bytes());
        
        let round_hash = round_hasher.finalize();

        for (i, &rh) in round_hash.digest.iter().enumerate() {
            if i < key.len() {
                key[i] = key[i]
                    .wrapping_mul(0x6D)
                    .wrapping_add(rh)
                    .rotate_left(round as u32 * 3);
            }
        }
    }

    let amplified = recursive_entropy_hash(&key, master_key, 4);

    let mut final_key = amplified;
    for i in 0..final_key.len() {
        let dim_byte = dimension.wrapping_mul(i as u8).wrapping_add(0xAA);
        final_key[i] = final_key[i].wrapping_mul(0x9E).wrapping_add(dim_byte);
    }
    
    final_key
}

pub fn derive_fragment_keys(
    layer_key: &[u8],
    fragment_index: u32,
    num_fragments: u32,
) -> Vec<Vec<u8>> {
    let num_sub_keys = 4;
    let mut sub_keys = Vec::with_capacity(num_sub_keys);
    
    for i in 0..num_sub_keys {
        let mut hasher = SnsxHasher::new(layer_key);
        hasher.update(&fragment_index.to_le_bytes());
        hasher.update(&num_fragments.to_le_bytes());
        hasher.update(&[i as u8, 0xC5, (i as u8).wrapping_mul(0x7F)]);
        
        let hash = hasher.finalize();
        sub_keys.push(hash.digest);
    }
    
    sub_keys
}

pub fn generate_session_key(master_key: &[u8], session_id: &[u8]) -> Vec<u8> {
    let mut hasher = SnsxHasher::new(master_key);
    hasher.update(session_id);
    
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos()
        .to_le_bytes();
    hasher.update(&now);
    
    let hash = hasher.finalize();
    hash.digest
}

pub fn derive_key_from_password(
    password: &[u8],
    salt: &[u8],
    iterations: u32,
    output_length: usize,
) -> Vec<u8> {
    let mut key = Vec::new();
    let mut block: u32 = 0;
    
    while key.len() < output_length {
        let mut hasher = SnsxHasher::new(password);
        hasher.update(salt);
        hasher.update(&block.to_le_bytes());

        let mut state = Vec::new();
        for i in 0..iterations {
            let mut iter_hasher = SnsxHasher::new(if state.is_empty() { password } else { &state });
            iter_hasher.update(salt);
            iter_hasher.update(&i.to_le_bytes());
            iter_hasher.update(&block.to_le_bytes());
            
            if !state.is_empty() {
                iter_hasher.update(&state);
            }
            
            let hash = iter_hasher.finalize();
            state = hash.digest;
        }
        
        key.extend_from_slice(&state);
        block += 1;
    }
    
    key.truncate(output_length);
    key
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_multi_dimensional_derivation() {
        let master = b"SNSX_MASTER_KEY_MATERIAL_2024";
        let iv = b"INITIALIZATION_VECTOR_1234567890";
        
        let keys = derive_multi_dimensional_keys(master, iv, 10);
        
        assert_eq!(keys.len(), 10);

        for i in 0..keys.len() {
            for j in i + 1..keys.len() {
                assert_ne!(keys[i], keys[j]);
            }
        }
    }

    #[test]
    fn test_password_derivation() {
        let password = b"SNSX_User_Password_2024!";
        let salt = b"UniqueSaltValue12345";
        
        let key = derive_key_from_password(password, salt, 1000, 32);
        assert_eq!(key.len(), 32);

        let key2 = derive_key_from_password(password, salt, 1000, 32);
        assert_eq!(key, key2);
    }
}
