

pub mod hashing;
pub mod layers;
pub mod permutation;
pub mod entropy;
pub mod fragmentation;
pub mod mutation;
pub mod verification;
pub mod key_derivation;
pub mod memory_state;
pub mod symbolic;
pub mod composer;
pub mod healing;
pub mod biometric;

pub mod secmail;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnsxConfig {
    pub layer_count: u8,
    pub fragment_size: usize,
    pub permutation_rounds: u32,
    pub entropy_amplification: u8,
    pub memory_bound: bool,
    pub time_dependent: bool,
    pub hardware_bind: bool,
    pub nonce: [u8; 32],
}

impl Default for SnsxConfig {
    fn default() -> Self {
        Self {
            layer_count: 10,
            fragment_size: 4096,
            permutation_rounds: 32,
            entropy_amplification: 12,
            memory_bound: false,
            time_dependent: true,
            hardware_bind: false,
            nonce: [0u8; 32],
        }
    }
}

#[derive(Debug, Clone)]
pub struct SnsxContext {
    pub config: SnsxConfig,
    pub entropy_pool: entropy::EntropyPool,
    pub memory_state: memory_state::MemoryState,
    pub layer_states: Vec<layers::LayerState>,
    pub key_material: Vec<u8>,
    pub iv: Vec<u8>,
    pub timestamp: u64,
    pub session_id: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnsxEncryptedPayload {
    pub version: u32,
    pub header: SnsxPayloadHeader,
    pub ciphertext: Vec<u8>,
    pub fragment_map: Vec<FragmentEntry>,
    pub entropy_signature: Vec<u8>,
    pub verification_token: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnsxPayloadHeader {
    pub engine_version: u32,
    pub layer_count: u8,
    pub fragment_count: u32,
    pub permutation_seed: Vec<u8>,
    pub memory_state_hash: Vec<u8>,
    pub timestamp: u64,
    pub entropy_fingerprint: Vec<u8>,
    pub session_fingerprint: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FragmentEntry {
    pub index: u32,
    pub offset: u64,
    pub length: u64,
    pub permutation_id: u32,
    pub layer_sequence: Vec<u8>,
}

#[derive(Debug, thiserror::Error)]
pub enum SnsxError {
    #[error("Invalid key material length")]
    InvalidKeyLength,
    #[error("Encryption layer {0} failed: {1}")]
    LayerError(u8, String),
    #[error("Entropy pool exhausted")]
    EntropyExhausted,
    #[error("Permutation cycle overflow")]
    PermutationOverflow,
    #[error("Fragment reconstruction failed")]
    FragmentReconstructionFailed,
    #[error("Verification token mismatch")]
    VerificationFailed,
    #[error("Memory state corruption detected")]
    MemoryStateCorruption,
    #[error("Hardware binding mismatch")]
    HardwareBindingMismatch,
    #[error("Engine version mismatch")]
    VersionMismatch,
    #[error("Decryption integrity check failed")]
    IntegrityCheckFailed,
}

pub type SnsxResult<T> = Result<T, SnsxError>;

pub fn snsx_initialize(config: SnsxConfig, key_material: &[u8]) -> SnsxResult<SnsxContext> {
    let mut entropy_pool = entropy::EntropyPool::new(config.entropy_amplification);
    let memory_state = memory_state::MemoryState::new(&key_material);
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos() as u64;

    let iv = {
        let mut hasher = hashing::SnsxHasher::new(key_material);
        hasher.update(b"SNSX_INITIALIZATION_VECTOR");
        hasher.update(&config.layer_count.to_le_bytes());
        hasher.update(&config.nonce);
        let hash = hasher.finalize();
        hash.digest[..32].to_vec()
    };
    let session_id = entropy_pool.generate_session_id();
    
    let layer_states = layers::initialize_layer_states(config.layer_count, &key_material, &iv);
    
    Ok(SnsxContext {
        config,
        entropy_pool,
        memory_state,
        layer_states,
        key_material: key_material.to_vec(),
        iv,
        timestamp,
        session_id,
    })
}

pub fn snsx_encrypt(
    context: &mut SnsxContext,
    plaintext: &[u8],
) -> SnsxResult<SnsxEncryptedPayload> {
    let version = 1;

    let entropy_amplified = entropy::amplify_entropy(
        plaintext,
        &context.key_material,
        context.config.entropy_amplification,
    );

    let derived_keys = key_derivation::derive_multi_dimensional_keys(
        &context.key_material,
        &context.iv,
        context.config.layer_count,
    );

    let (fragments, fragment_map) = fragmentation::fragment_data(
        &entropy_amplified,
        context.config.fragment_size,
        &mut context.entropy_pool,
    );

    let layer_states = context.layer_states.clone();
    let mut encrypted_fragments = Vec::new();
    
    for (i, fragment) in fragments.iter().enumerate() {
        let mut data = fragment.clone();
        let layer_seq = fragment_map[i].layer_sequence.clone();
        
        for layer_id in 0..context.config.layer_count {
            let layer = layers::get_layer(layer_id as usize, &layer_states);
            data = layer.process(&data, &derived_keys[layer_id as usize], &layer_seq)?;
        }
        
        encrypted_fragments.push(data);
    }

    let permuted_order = permutation::scramble_fragment_order(
        encrypted_fragments.len(),
        &context.entropy_pool,
        context.config.permutation_rounds,
    );
    
    let mut ciphertext = Vec::new();
    for idx in &permuted_order {
        ciphertext.extend_from_slice(&encrypted_fragments[*idx]);
    }

    context.memory_state.mutate(&ciphertext);
    let memory_state_hash = context.memory_state.get_hash();

    let entropy_signature = entropy::generate_entropy_signature(
        &ciphertext,
        &mut context.entropy_pool,
    );

    let verification_token = verification::generate_token(
        &ciphertext,
        &context.key_material,
        &context.iv,
    );
    
    let header = SnsxPayloadHeader {
        engine_version: version,
        layer_count: context.config.layer_count,
        fragment_count: fragment_map.len() as u32,
        permutation_seed: context.entropy_pool.get_seed(),
        memory_state_hash,
        timestamp: context.timestamp,
        entropy_fingerprint: entropy_signature[..16].to_vec(),
        session_fingerprint: verification::generate_session_fingerprint(&context.session_id),
    };
    
    Ok(SnsxEncryptedPayload {
        version,
        header,
        ciphertext,
        fragment_map,
        entropy_signature,
        verification_token,
    })
}

pub fn snsx_decrypt(
    context: &mut SnsxContext,
    payload: &SnsxEncryptedPayload,
) -> SnsxResult<Vec<u8>> {
    
    if payload.version != 1 {
        return Err(SnsxError::VersionMismatch);
    }

    let expected_token = verification::generate_token(
        &payload.ciphertext,
        &context.key_material,
        &context.iv,
    );
    if expected_token != payload.verification_token {
        return Err(SnsxError::VerificationFailed);
    }

    let fragment_count = payload.fragment_map.len();
    let permuted_order = permutation::regenerate_fragment_order(
        fragment_count,
        &payload.header.permutation_seed,
        context.config.permutation_rounds,
    );

    let _fragment_size = context.config.fragment_size;
    let mut reordered_fragments = vec![Vec::new(); fragment_count];
    let mut offset = 0;
    
    for &orig_idx in &permuted_order {
        let frag_len = payload.fragment_map[orig_idx].length as usize;
        reordered_fragments[orig_idx] = payload.ciphertext[offset..offset + frag_len].to_vec();
        offset += frag_len;
    }

    let derived_keys = key_derivation::derive_multi_dimensional_keys(
        &context.key_material,
        &context.iv,
        context.config.layer_count,
    );

    let layer_states = context.layer_states.clone();
    let mut decrypted_fragments = Vec::new();
    
    for (i, fragment) in reordered_fragments.iter().enumerate() {
        let mut data = fragment.clone();
        let layer_seq = payload.fragment_map[i].layer_sequence.clone();
        
        for layer_id in (0..context.config.layer_count).rev() {
            let layer = layers::get_layer(layer_id as usize, &layer_states);
            data = layer.reverse(&data, &derived_keys[layer_id as usize], &layer_seq)?;
        }
        
        decrypted_fragments.push(data);
    }

    let reassembled = fragmentation::reassemble_data(&decrypted_fragments, &payload.fragment_map);

    let plaintext = entropy::reverse_amplify_entropy(
        &reassembled,
        &context.key_material,
        context.config.entropy_amplification,
    );

    context.memory_state.mutate(&plaintext);
    let computed_hash = context.memory_state.get_hash();
    if computed_hash != payload.header.memory_state_hash {
        
        log::warn!("Memory state hash mismatch during decryption");
    }
    
    Ok(plaintext)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_encrypt_decrypt_roundtrip() {
        let config = SnsxConfig::default();
        let key = b"SNSX_MASTER_KEY_2024_ULTRA_SECURE";
        let plaintext = b"Hello, SNSX Encryption World! This is a test of the proprietary cryptographic engine.";
        
        let mut ctx = snsx_initialize(config, key).unwrap();
        let encrypted = snsx_encrypt(&mut ctx, plaintext).unwrap();

        assert_ne!(encrypted.ciphertext, plaintext);

        assert!(!encrypted.verification_token.is_empty());

        let mut ctx2 = snsx_initialize(SnsxConfig::default(), key).unwrap();
        let decrypted = snsx_decrypt(&mut ctx2, &encrypted).unwrap();
        
        assert_eq!(decrypted, plaintext);
    }

    #[test]
    fn test_different_outputs_same_input() {
        let key = b"SNSX_TEST_KEY_12345";
        let plaintext = b"Identical input produces different output";
        
        let mut config1 = SnsxConfig::default();
        config1.nonce = [1u8; 32];
        let mut ctx1 = snsx_initialize(config1, key).unwrap();
        let encrypted1 = snsx_encrypt(&mut ctx1, plaintext).unwrap();
        
        let mut config2 = SnsxConfig::default();
        config2.nonce = [2u8; 32];
        let mut ctx2 = snsx_initialize(config2, key).unwrap();
        let encrypted2 = snsx_encrypt(&mut ctx2, plaintext).unwrap();

        assert_ne!(encrypted1.ciphertext, encrypted2.ciphertext);
    }

    #[test]
    fn test_wrong_key_fails_verification() {
        let config = SnsxConfig::default();
        let correct_key = b"CORRECT_KEY_1234567890";
        let wrong_key = b"WRONG_KEY_0987654321";
        let plaintext = b"Secret data that must be protected";
        
        let mut ctx = snsx_initialize(config.clone(), correct_key).unwrap();
        let encrypted = snsx_encrypt(&mut ctx, plaintext).unwrap();
        
        let mut ctx2 = snsx_initialize(config, wrong_key).unwrap();
        let result = snsx_decrypt(&mut ctx2, &encrypted);
        
        assert!(result.is_err());
    }
}
