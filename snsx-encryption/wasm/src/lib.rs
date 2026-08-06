use wasm_bindgen::prelude::*;
use snsx_core::*;

#[wasm_bindgen]
pub struct SnsxWasmEngine {
    context: Option<SnsxContext>,
    config: SnsxConfig,
}

#[wasm_bindgen]
impl SnsxWasmEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            context: None,
            config: SnsxConfig::default(),
        }
    }

    #[wasm_bindgen]
    pub fn initialize(&mut self, key_material: &[u8], layer_count: u8, fragment_size: usize) -> Result<(), JsValue> {
        let mut config = SnsxConfig::default();
        config.layer_count = layer_count;
        config.fragment_size = fragment_size;
        
        match snsx_initialize(config, key_material) {
            Ok(context) => {
                self.context = Some(context);
                self.config = config;
                Ok(())
            }
            Err(e) => Err(JsValue::from_str(&format!("Initialization failed: {}", e))),
        }
    }

    #[wasm_bindgen]
    pub fn encrypt(&mut self, plaintext: &[u8]) -> Result<js_sys::Uint8Array, JsValue> {
        let context = self.context.as_mut().ok_or_else(|| JsValue::from_str("Engine not initialized"))?;
        
        match snsx_encrypt(context, plaintext) {
            Ok(payload) => {
                let result = payload.ciphertext;
                Ok(js_sys::Uint8Array::from(&result[..]))
            }
            Err(e) => Err(JsValue::from_str(&format!("Encryption failed: {}", e))),
        }
    }

    #[wasm_bindgen]
    pub fn decrypt(&mut self, ciphertext: &[u8], fragment_map_json: &str) -> Result<js_sys::Uint8Array, JsValue> {
        let context = self.context.as_mut().ok_or_else(|| JsValue::from_str("Engine not initialized"))?;

        let fragment_map: Vec<FragmentEntry> = serde_json::from_str(fragment_map_json)
            .map_err(|e| JsValue::from_str(&format!("Invalid fragment map: {}", e)))?;
        
        let payload = SnsxEncryptedPayload {
            version: 1,
            header: SnsxPayloadHeader {
                engine_version: 1,
                layer_count: self.config.layer_count,
                fragment_count: fragment_map.len() as u32,
                permutation_seed: vec![],
                memory_state_hash: vec![],
                timestamp: 0,
                entropy_fingerprint: vec![],
                session_fingerprint: vec![],
            },
            ciphertext: ciphertext.to_vec(),
            fragment_map,
            entropy_signature: vec![],
            verification_token: vec![],
        };
        
        match snsx_decrypt(context, &payload) {
            Ok(plaintext) => Ok(js_sys::Uint8Array::from(&plaintext[..])),
            Err(e) => Err(JsValue::from_str(&format!("Decryption failed: {}", e))),
        }
    }

    #[wasm_bindgen]
    pub fn hash(&self, data: &[u8], key: &[u8]) -> js_sys::Uint8Array {
        let hash = snsx_core::hashing::snsx_hash(data, key);
        js_sys::Uint8Array::from(&hash.digest[..])
    }

    #[wasm_bindgen]
    pub fn get_entropy_seed(&self) -> js_sys::Uint8Array {
        match &self.context {
            Some(ctx) => js_sys::Uint8Array::from(&ctx.entropy_pool.get_seed()[..]),
            None => js_sys::Uint8Array::new_with_length(0),
        }
    }
}
