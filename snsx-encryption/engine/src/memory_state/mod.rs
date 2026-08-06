

use crate::hashing::SnsxHasher;

#[derive(Debug, Clone)]
pub struct MemoryState {
    state: Vec<u8>,
    hash: Vec<u8>,
    mutations: u64,
    checksum: u64,
}

impl MemoryState {
    
    pub fn new(key_material: &[u8]) -> Self {
        let mut hasher = SnsxHasher::new(key_material);
        hasher.update(b"SNSX_MEMORY_STATE_INIT");
        
        let hash = hasher.finalize();
        let state = hash.digest.clone();
        
        let checksum = calculate_checksum(&state);
        
        Self {
            state,
            hash: hash.digest,
            mutations: 0,
            checksum,
        }
    }

    pub fn mutate(&mut self, data: &[u8]) {
        let mut hasher = SnsxHasher::new(&self.state);
        hasher.update(data);
        hasher.update(&self.mutations.to_le_bytes());

        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
            .to_le_bytes();
        hasher.update(&now);
        
        let hash = hasher.finalize();
        self.state = hash.digest;
        self.hash = self.state.clone();
        self.mutations += 1;

        self.checksum = calculate_checksum(&self.state);
    }

    pub fn get_hash(&self) -> Vec<u8> {
        self.hash.clone()
    }

    pub fn get_mutation_count(&self) -> u64 {
        self.mutations
    }

    pub fn get_checksum(&self) -> u64 {
        self.checksum
    }

    pub fn verify_integrity(&self) -> bool {
        let computed = calculate_checksum(&self.state);
        computed == self.checksum
    }

    pub fn generate_ephemeral_key(&self, context: &[u8]) -> Vec<u8> {
        let mut hasher = SnsxHasher::new(&self.state);
        hasher.update(context);
        hasher.update(&self.mutations.to_le_bytes());
        
        let hash = hasher.finalize();
        hash.digest
    }

    pub fn snapshot(&self) -> MemoryStateSnapshot {
        MemoryStateSnapshot {
            state: self.state.clone(),
            hash: self.hash.clone(),
            mutations: self.mutations,
            checksum: self.checksum,
        }
    }

    pub fn restore(&mut self, snapshot: &MemoryStateSnapshot) {
        self.state = snapshot.state.clone();
        self.hash = snapshot.hash.clone();
        self.mutations = snapshot.mutations;
        self.checksum = snapshot.checksum;
    }

    pub fn wipe(&mut self) {
        for byte in self.state.iter_mut() {
            *byte = 0;
        }
        for byte in self.hash.iter_mut() {
            *byte = 0;
        }
        self.state.clear();
        self.hash.clear();
        self.mutations = 0;
        self.checksum = 0;
    }
}

#[derive(Debug, Clone)]
pub struct MemoryStateSnapshot {
    state: Vec<u8>,
    hash: Vec<u8>,
    mutations: u64,
    checksum: u64,
}

fn calculate_checksum(state: &[u8]) -> u64 {
    let mut checksum: u64 = 0x9E3779B97F4A7C15;
    
    for (i, &byte) in state.iter().enumerate() {
        let val = byte as u64;
        checksum = checksum
            .wrapping_mul(0xC6A4A7935BD1E995)
            .wrapping_add(val)
            .rotate_left((i as u32) % 64);
        checksum ^= val.wrapping_mul(0x9E3779B9);
    }
    
    checksum
}

pub fn ephemeral_encrypt(data: &[u8], state: &MemoryState) -> Vec<u8> {
    let key = state.generate_ephemeral_key(b"EPHEMERAL_ENCRYPT");
    let mut result = Vec::with_capacity(data.len());
    
    for (i, &byte) in data.iter().enumerate() {
        let k = key[i % key.len()];
        let transformed = byte
            .wrapping_mul(0x6D)
            .wrapping_add(k)
            .rotate_left((i % 8) as u32);
        result.push(transformed);
    }
    
    result
}

pub fn ephemeral_decrypt(data: &[u8], state: &MemoryState) -> Vec<u8> {
    let key = state.generate_ephemeral_key(b"EPHEMERAL_ENCRYPT");
    let mut result = Vec::with_capacity(data.len());
    
    for (i, &byte) in data.iter().enumerate() {
        let k = key[i % key.len()];
        let untransformed = byte
            .rotate_right((i % 8) as u32)
            .wrapping_sub(k)
            .wrapping_mul(0x65); 
        result.push(untransformed);
    }
    
    result
}

pub fn secure_wipe(data: &mut Vec<u8>) {
    for byte in data.iter_mut() {
        *byte = byte.wrapping_mul(0xFF).rotate_left(3);
    }
    for byte in data.iter_mut() {
        *byte ^= 0xFF;
    }
    for byte in data.iter_mut() {
        *byte = 0;
    }
    data.clear();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_memory_state_mutation() {
        let key = b"memory_state_key";
        let mut state = MemoryState::new(key);
        
        let hash1 = state.get_hash();
        state.mutate(b"data block 1");
        let hash2 = state.get_hash();
        
        assert_ne!(hash1, hash2);
        assert!(state.verify_integrity());
    }

    #[test]
    fn test_ephemeral_encrypt_decrypt() {
        let key = b"ephemeral_test_key";
        let state = MemoryState::new(key);
        let data = b"ephemeral test data";
        
        let encrypted = ephemeral_encrypt(data, &state);
        let decrypted = ephemeral_decrypt(&encrypted, &state);
        
        assert_eq!(decrypted, data);
    }
}
