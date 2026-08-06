use serde::{Deserialize, Serialize};
use crate::{SnsxConfig, SnsxEncryptedPayload, SnsxResult};
use crate::hashing::SnsxHasher;
use crate::layers::{self, LayerState};
use crate::key_derivation;
use crate::entropy;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayerRecipe {
    pub id: u8,
    pub enabled: bool,
    pub params: LayerParams,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayerParams {
    pub rounds: u32,
    pub key_derivation_rounds: u8,
    pub entropy_amplification: u8,
    pub matrix_cols: u8,
    pub bit_displacement_rounds: u8,
    pub feedback_rounds: u8,
}

impl Default for LayerParams {
    fn default() -> Self {
        Self {
            rounds: 32,
            key_derivation_rounds: 8,
            entropy_amplification: 4,
            matrix_cols: 8,
            bit_displacement_rounds: 6,
            feedback_rounds: 4,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EncryptionRecipe {
    pub name: String,
    pub description: String,
    pub layers: Vec<LayerRecipe>,
    pub global_fragment_size: usize,
    pub global_permutation_rounds: u32,
    pub global_entropy_amplification: u8,
    pub use_temporal_binding: bool,
    pub use_hardware_binding: bool,
    pub memory_bound_mode: bool,
}

impl Default for EncryptionRecipe {
    fn default() -> Self {
        Self {
            name: "Default SNSX 10-Layer".into(),
            description: "Standard SNSX encryption with all 10 layers".into(),
            layers: (0..10u8).map(|id| LayerRecipe {
                id,
                enabled: true,
                params: LayerParams::default(),
            }).collect(),
            global_fragment_size: 4096,
            global_permutation_rounds: 32,
            global_entropy_amplification: 12,
            use_temporal_binding: true,
            use_hardware_binding: false,
            memory_bound_mode: false,
        }
    }
}

impl EncryptionRecipe {
    pub fn enabled_layer_ids(&self) -> Vec<u8> {
        self.layers.iter()
            .filter(|l| l.enabled)
            .map(|l| l.id)
            .collect()
    }

    pub fn to_snsx_config(&self, nonce: [u8; 32]) -> SnsxConfig {
        SnsxConfig {
            layer_count: self.enabled_layer_ids().len() as u8,
            fragment_size: self.global_fragment_size,
            permutation_rounds: self.global_permutation_rounds,
            entropy_amplification: self.global_entropy_amplification,
            memory_bound: self.memory_bound_mode,
            time_dependent: self.use_temporal_binding,
            hardware_bind: self.use_hardware_binding,
            nonce,
        }
    }

    pub fn encrypt_with_recipe(
        &self,
        key_material: &[u8],
        plaintext: &[u8],
        nonce: [u8; 32],
    ) -> SnsxResult<SnsxEncryptedPayload> {
        let config = self.to_snsx_config(nonce);
        let layer_ids = self.enabled_layer_ids();
        let effective_layer_count = layer_ids.len() as u8;

        let mut entropy_pool = entropy::EntropyPool::new(config.entropy_amplification);
        let timestamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos() as u64;

        let iv = {
            let mut hasher = SnsxHasher::new(key_material);
            hasher.update(b"SNSX_COMPOSER_IV");
            hasher.update(&effective_layer_count.to_le_bytes());
            hasher.update(&nonce);
            let hash = hasher.finalize();
            hash.digest[..32].to_vec()
        };

        let layer_states: Vec<LayerState> = layers::initialize_layer_states(
            effective_layer_count, key_material, &iv
        );

        let derived_keys = key_derivation::derive_multi_dimensional_keys(
            key_material, &iv, effective_layer_count,
        );

        let entropy_amplified = entropy::amplify_entropy(
            plaintext, key_material, config.entropy_amplification,
        );

        let (fragments, fragment_map) = crate::fragmentation::fragment_data(
            &entropy_amplified,
            config.fragment_size,
            &mut entropy_pool,
        );

        let mut encrypted_fragments = Vec::new();
        for (i, fragment) in fragments.iter().enumerate() {
            let mut data = fragment.clone();
            let layer_seq = fragment_map[i].layer_sequence.clone();

            for (layer_idx, &layer_id) in layer_ids.iter().enumerate() {
                if let Some(recipe) = self.layers.iter().find(|r| r.id == layer_id) {
                    if recipe.enabled {
                        let layer = layers::get_layer(layer_id as usize, &layer_states);
                        let layer_key = Self::derive_layer_key_with_params(
                            &derived_keys[layer_idx],
                            &recipe.params,
                        );
                        data = layer.process(&data, &layer_key, &layer_seq)?;
                    }
                }
            }
            encrypted_fragments.push(data);
        }

        let permuted_order = crate::permutation::scramble_fragment_order(
            encrypted_fragments.len(),
            &entropy_pool,
            config.permutation_rounds,
        );

        let mut ciphertext = Vec::new();
        for &idx in &permuted_order {
            ciphertext.extend_from_slice(&encrypted_fragments[idx]);
        }

        let entropy_signature = entropy::generate_entropy_signature(
            &ciphertext, &mut entropy_pool,
        );

        use crate::verification;
        let verification_token = verification::generate_token(
            &ciphertext, key_material, &iv,
        );

        let header = crate::SnsxPayloadHeader {
            engine_version: 1,
            layer_count: effective_layer_count,
            fragment_count: fragment_map.len() as u32,
            permutation_seed: entropy_pool.get_seed(),
            memory_state_hash: vec![],
            timestamp,
            entropy_fingerprint: entropy_signature[..16].to_vec(),
            session_fingerprint: verification::generate_session_fingerprint(&entropy_pool.generate_session_id()),
        };

        Ok(SnsxEncryptedPayload {
            version: 1,
            header,
            ciphertext,
            fragment_map,
            entropy_signature,
            verification_token,
        })
    }

    fn derive_layer_key_with_params(base_key: &[u8], params: &LayerParams) -> Vec<u8> {
        let mut key = base_key.to_vec();
        for r in 0..params.key_derivation_rounds {
            let mut hasher = SnsxHasher::new(&key);
            hasher.update(&[r, params.rounds as u8, params.entropy_amplification]);
            let hash = hasher.finalize();
            for (i, &b) in hash.digest.iter().enumerate() {
                if i < key.len() {
                    key[i] = key[i].wrapping_mul(0x6D).wrapping_add(b).rotate_left(r as u32 * 3);
                }
            }
        }
        key
    }

    pub fn decrypt_with_recipe(
        &self,
        key_material: &[u8],
        payload: &SnsxEncryptedPayload,
        nonce: [u8; 32],
    ) -> SnsxResult<Vec<u8>> {
        let config = self.to_snsx_config(nonce);
        let layer_ids = self.enabled_layer_ids();
        let effective_layer_count = layer_ids.len() as u8;

        let iv = {
            let mut hasher = SnsxHasher::new(key_material);
            hasher.update(b"SNSX_COMPOSER_IV");
            hasher.update(&effective_layer_count.to_le_bytes());
            hasher.update(&nonce);
            let hash = hasher.finalize();
            hash.digest[..32].to_vec()
        };

        let layer_states = layers::initialize_layer_states(
            effective_layer_count, key_material, &iv
        );

        let derived_keys = key_derivation::derive_multi_dimensional_keys(
            key_material, &iv, effective_layer_count,
        );

        let permuted_order = crate::permutation::regenerate_fragment_order(
            payload.fragment_map.len(),
            &payload.header.permutation_seed,
            config.permutation_rounds,
        );

        let fragment_count = payload.fragment_map.len();
        let mut reordered_fragments = vec![Vec::new(); fragment_count];
        let mut offset = 0;
        for &orig_idx in &permuted_order {
            let frag_len = payload.fragment_map[orig_idx].length as usize;
            reordered_fragments[orig_idx] = payload.ciphertext[offset..offset + frag_len].to_vec();
            offset += frag_len;
        }

        let mut decrypted_fragments = Vec::new();
        for (i, fragment) in reordered_fragments.iter().enumerate() {
            let mut data = fragment.clone();
            let layer_seq = payload.fragment_map[i].layer_sequence.clone();

            for (layer_idx, &layer_id) in layer_ids.iter().enumerate().rev() {
                if let Some(recipe) = self.layers.iter().find(|r| r.id == layer_id) {
                    if recipe.enabled {
                        let layer = layers::get_layer(layer_id as usize, &layer_states);
                        let layer_key = Self::derive_layer_key_with_params(
                            &derived_keys[layer_idx],
                            &recipe.params,
                        );
                        data = layer.reverse(&data, &layer_key, &layer_seq)?;
                    }
                }
            }
            decrypted_fragments.push(data);
        }

        let reassembled = crate::fragmentation::reassemble_data(&decrypted_fragments, &payload.fragment_map);
        let plaintext = entropy::reverse_amplify_entropy(
            &reassembled, key_material, config.entropy_amplification,
        );

        Ok(plaintext)
    }
}

pub fn default_recipes() -> Vec<EncryptionRecipe> {
    vec![
        EncryptionRecipe::default(),
        EncryptionRecipe {
            name: "Lightning Fast".into(),
            description: "3 layers optimized for speed — low latency, low overhead".into(),
            layers: vec![
                LayerRecipe { id: 0, enabled: true, params: LayerParams { rounds: 8, ..Default::default() } },
                LayerRecipe { id: 1, enabled: true, params: LayerParams { rounds: 8, ..Default::default() } },
                LayerRecipe { id: 9, enabled: true, params: LayerParams { rounds: 8, ..Default::default() } },
            ],
            global_fragment_size: 16384,
            global_permutation_rounds: 8,
            global_entropy_amplification: 4,
            ..Default::default()
        },
        EncryptionRecipe {
            name: "Maximum Security".into(),
            description: "All 10 layers with maximum rounds — strongest protection".into(),
            layers: (0..10u8).map(|id| LayerRecipe {
                id,
                enabled: true,
                params: LayerParams {
                    rounds: 64,
                    key_derivation_rounds: 16,
                    entropy_amplification: 8,
                    ..Default::default()
                },
            }).collect(),
            global_fragment_size: 1024,
            global_permutation_rounds: 64,
            global_entropy_amplification: 20,
            use_temporal_binding: true,
            memory_bound_mode: true,
            ..Default::default()
        },
        EncryptionRecipe {
            name: "Minimal Footprint".into(),
            description: "5 core layers — balanced security and performance".into(),
            layers: vec![0, 1, 3, 5, 7].into_iter().map(|id| LayerRecipe {
                id,
                enabled: true,
                params: LayerParams::default(),
            }).collect(),
            global_fragment_size: 8192,
            global_permutation_rounds: 16,
            global_entropy_amplification: 8,
            ..Default::default()
        },
        EncryptionRecipe {
            name: "Quantum-Resistant Max".into(),
            description: "10 layers with high entropy amplification, hardware binding".into(),
            layers: (0..10u8).map(|id| LayerRecipe {
                id,
                enabled: true,
                params: LayerParams {
                    rounds: 48,
                    key_derivation_rounds: 12,
                    entropy_amplification: 6,
                    matrix_cols: 16,
                    bit_displacement_rounds: 12,
                    feedback_rounds: 8,
                },
            }).collect(),
            global_fragment_size: 512,
            global_permutation_rounds: 48,
            global_entropy_amplification: 16,
            use_temporal_binding: true,
            use_hardware_binding: true,
            memory_bound_mode: true,
            ..Default::default()
        },
    ]
}
