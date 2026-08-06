use std::io::{self, BufRead, Write};
use snsx_core::*;
use snsx_core::composer::EncryptionRecipe;

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();

    for line in stdin.lock().lines() {
        let line = match line {
            Ok(l) => l,
            Err(_) => break,
        };
        if line.trim().is_empty() {
            continue;
        }

        let response = handle_request(&line);

        let mut out = stdout.lock();
        let _ = writeln!(out, "{}", response);
        let _ = out.flush();
    }
}

fn handle_request(line: &str) -> String {
    let req: serde_json::Value = match serde_json::from_str(line) {
        Ok(v) => v,
        Err(e) => return format!("{{\"error\":\"{}\"}}", e),
    };
    let cmd = match req["cmd"].as_str() {
        Some(c) => c,
        None => return error_with_id(&req, "missing cmd"),
    };
    let _id = req["_id"].as_str();

    let result = match cmd {
        "encrypt" => cmd_encrypt(&req),
        "decrypt" => cmd_decrypt(&req),
        "hash" => cmd_hash(&req),
        "verify" => cmd_verify(&req),
        "entropy_status" => cmd_entropy_status(&req),
        "composer_encrypt" => cmd_composer_encrypt(&req),
        "composer_decrypt" => cmd_composer_decrypt(&req),
        "composer_recipes" => cmd_composer_recipes(&req),
        "healing_encrypt" => cmd_healing_encrypt(&req),
        "healing_decrypt" => cmd_healing_decrypt(&req),
        "healing_repair" => cmd_healing_repair(&req),
        "biometric_enroll" => cmd_biometric_enroll(&req),
        "biometric_derive_key" => cmd_biometric_derive_key(&req),
        "biometric_verify" => cmd_biometric_verify(&req),
        "biometric_challenge" => cmd_biometric_challenge(&req),
        "ping" => Ok("{\"pong\":true}".into()),
        "secmail_analyze" => cmd_secmail_analyze(&req),
        _ => Err(format!("unknown cmd: {}", cmd)),
    };

    match result {
        Ok(json) => {
            if let Some(id) = _id {
                match serde_json::from_str::<serde_json::Value>(&json) {
                    Ok(mut v) => {
                        v["_id"] = serde_json::Value::String(id.to_string());
                        v.to_string()
                    }
                    Err(_) => json, 
                }
            } else {
                json
            }
        }
        Err(msg) => error_with_id(&req, &msg),
    }
}

fn error_with_id(req: &serde_json::Value, msg: &str) -> String {
    let mut err = serde_json::json!({"error": msg});
    if let Some(id) = req["_id"].as_str() {
        err["_id"] = serde_json::Value::String(id.to_string());
    }
    err.to_string()
}

fn parse_config(val: &serde_json::Value) -> SnsxConfig {
    SnsxConfig {
        layer_count: val["layerCount"].as_u64().unwrap_or(10) as u8,
        fragment_size: val["fragmentSize"].as_u64().unwrap_or(4096) as usize,
        permutation_rounds: val["permutationRounds"].as_u64().unwrap_or(32) as u32,
        entropy_amplification: val["entropyAmplification"].as_u64().unwrap_or(12) as u8,
        memory_bound: val["memoryBound"].as_bool().unwrap_or(false),
        time_dependent: val["timeDependent"].as_bool().unwrap_or(true),
        hardware_bind: val["hardwareBind"].as_bool().unwrap_or(false),
        nonce: {
            let mut n = [0u8; 32];
            if let Some(arr) = val["nonce"].as_array() {
                for (i, v) in arr.iter().enumerate().take(32) {
                    n[i] = v.as_u64().unwrap_or(0) as u8;
                }
            }
            n
        },
    }
}

fn cmd_encrypt(req: &serde_json::Value) -> Result<String, String> {
    let config = parse_config(&req["config"]);
    let key_hex = req["key"].as_str().ok_or("missing key")?;
    let data_hex = req["data"].as_str().ok_or("missing data")?;

    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;
    let data = hex::decode(data_hex).map_err(|e| e.to_string())?;

    let mut ctx = snsx_initialize(config, &key).map_err(|e| e.to_string())?;
    let encrypted = snsx_encrypt(&mut ctx, &data).map_err(|e| e.to_string())?;

    serde_json::to_string(&encrypted).map_err(|e| e.to_string())
}

fn cmd_decrypt(req: &serde_json::Value) -> Result<String, String> {
    let config = parse_config(&req["config"]);
    let key_hex = req["key"].as_str().ok_or("missing key")?;
    let payload_str = req["payload"].as_str().ok_or("missing payload")?;

    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;
    let payload: SnsxEncryptedPayload = serde_json::from_str(payload_str).map_err(|e| e.to_string())?;

    let mut ctx = snsx_initialize(config, &key).map_err(|e| e.to_string())?;
    let plaintext = snsx_decrypt(&mut ctx, &payload).map_err(|e| e.to_string())?;

    let result = serde_json::json!({
        "plaintext": hex::encode(&plaintext),
    });
    Ok(result.to_string())
}

fn cmd_hash(req: &serde_json::Value) -> Result<String, String> {
    let data_hex = req["data"].as_str().ok_or("missing data")?;
    let key_hex = req["key"].as_str().ok_or("missing key")?;

    let data = hex::decode(data_hex).map_err(|e| e.to_string())?;
    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;

    let hash = snsx_core::hashing::snsx_hash(&data, &key);

    let result = serde_json::json!({
        "hash": format!("snsx_{}", hex::encode(&hash.digest)),
        "algorithm": "SNSX-HASH-256",
        "length": hash.digest.len() * 2,
    });
    Ok(result.to_string())
}

fn cmd_entropy_status(req: &serde_json::Value) -> Result<String, String> {
    let amplification = req["amplification"].as_u64().unwrap_or(12) as u8;
    let mut pool = snsx_core::entropy::EntropyPool::new(amplification);

    let random_bytes = pool.generate(128);

    let entropy_per_byte = snsx_core::entropy::measure_entropy(&random_bytes);

    let pool_health = (entropy_per_byte / 8.0 * 100.0).min(100.0);

    let result = serde_json::json!({
        "seed": hex::encode(&pool.get_seed()),
        "entropyPerByte": (entropy_per_byte * 100.0).round() / 100.0,
        "poolHealth": (pool_health * 100.0).round() / 100.0,
        "poolSize": 4096,
        "amplificationFactor": amplification,
        "randomBytes": hex::encode(&random_bytes),
        "sourcesCollected": 5,
        "status": "operational",
    });
    Ok(result.to_string())
}

fn cmd_verify(req: &serde_json::Value) -> Result<String, String> {
    let data_hex = req["data"].as_str().ok_or("missing data")?;
    let key_hex = req["key"].as_str().ok_or("missing key")?;
    let expected_hash = req["expectedHash"].as_str().ok_or("missing expectedHash")?;

    let data = hex::decode(data_hex).map_err(|e| e.to_string())?;
    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;

    let hash = snsx_core::hashing::snsx_hash(&data, &key);
    let computed = format!("snsx_{}", hex::encode(&hash.digest));
    let verified = computed == expected_hash;

    let result = serde_json::json!({
        "verified": verified,
        "algorithm": "SNSX-HASH-256",
    });
    Ok(result.to_string())
}

fn cmd_composer_recipes(_req: &serde_json::Value) -> Result<String, String> {
    let recipes = composer::default_recipes();
    serde_json::to_string(&recipes).map_err(|e| e.to_string())
}

fn cmd_composer_encrypt(req: &serde_json::Value) -> Result<String, String> {
    let recipe_json = req["recipe"].as_str().ok_or("missing recipe")?;
    let key_hex = req["key"].as_str().ok_or("missing key")?;
    let data_hex = req["data"].as_str().ok_or("missing data")?;

    let recipe: EncryptionRecipe = serde_json::from_str(recipe_json).map_err(|e| e.to_string())?;
    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;
    let data = hex::decode(data_hex).map_err(|e| e.to_string())?;

    let nonce = {
        let mut n = [0u8; 32];
        if let Some(arr) = req["nonce"].as_array() {
            for (i, v) in arr.iter().enumerate().take(32) {
                n[i] = v.as_u64().unwrap_or(0) as u8;
            }
        }
        n
    };

    let encrypted = recipe.encrypt_with_recipe(&key, &data, nonce).map_err(|e| e.to_string())?;
    serde_json::to_string(&encrypted).map_err(|e| e.to_string())
}

fn cmd_composer_decrypt(req: &serde_json::Value) -> Result<String, String> {
    let recipe_json = req["recipe"].as_str().ok_or("missing recipe")?;
    let key_hex = req["key"].as_str().ok_or("missing key")?;
    let payload_str = req["payload"].as_str().ok_or("missing payload")?;

    let recipe: EncryptionRecipe = serde_json::from_str(recipe_json).map_err(|e| e.to_string())?;
    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;
    let payload: SnsxEncryptedPayload = serde_json::from_str(payload_str).map_err(|e| e.to_string())?;

    let nonce = {
        let mut n = [0u8; 32];
        if let Some(arr) = req["nonce"].as_array() {
            for (i, v) in arr.iter().enumerate().take(32) {
                n[i] = v.as_u64().unwrap_or(0) as u8;
            }
        }
        n
    };

    let plaintext = recipe.decrypt_with_recipe(&key, &payload, nonce).map_err(|e| e.to_string())?;
    let result = serde_json::json!({ "plaintext": hex::encode(&plaintext) });
    Ok(result.to_string())
}

fn cmd_healing_encrypt(req: &serde_json::Value) -> Result<String, String> {
    let data_hex = req["data"].as_str().ok_or("missing data")?;
    let data = hex::decode(data_hex).map_err(|e| e.to_string())?;

    let config = healing::HealingConfig {
        data_fragments: req["dataFragments"].as_u64().unwrap_or(8) as usize,
        parity_fragments: req["parityFragments"].as_u64().unwrap_or(4) as usize,
        fragment_size: req["fragmentSize"].as_u64().unwrap_or(4096) as usize,
    };

    let payload = healing::heal_encrypt(&data, &config);
    serde_json::to_string(&payload).map_err(|e| e.to_string())
}

fn cmd_healing_decrypt(req: &serde_json::Value) -> Result<String, String> {
    let payload_str = req["payload"].as_str().ok_or("missing payload")?;
    let payload: healing::HealingEncryptedPayload = serde_json::from_str(payload_str).map_err(|e| e.to_string())?;

    let plaintext = healing::heal_decrypt(&payload).map_err(|e| e.to_string())?;
    let result = serde_json::json!({ "plaintext": hex::encode(&plaintext) });
    Ok(result.to_string())
}

fn cmd_healing_repair(req: &serde_json::Value) -> Result<String, String> {
    let data_hex = req["data"].as_str().ok_or("missing data")?;
    let data = hex::decode(data_hex).map_err(|e| e.to_string())?;
    let original_size = req["originalSize"].as_u64().ok_or("missing originalSize")? as usize;

    let config = healing::HealingConfig {
        data_fragments: req["dataFragments"].as_u64().unwrap_or(8) as usize,
        parity_fragments: req["parityFragments"].as_u64().unwrap_or(4) as usize,
        fragment_size: req["fragmentSize"].as_u64().unwrap_or(4096) as usize,
    };

    let matrix_json = req["healingMatrix"].as_array().ok_or("missing healingMatrix")?;
    let healing_matrix: Vec<Vec<u8>> = matrix_json.iter()
        .map(|row| row.as_array().unwrap_or(&vec![]).iter().map(|v| v.as_u64().unwrap_or(0) as u8).collect())
        .collect();

    let available = req["availableChunks"].as_array().ok_or("missing availableChunks")?;
    let available_chunks: Vec<bool> = available.iter().map(|v| v.as_bool().unwrap_or(false)).collect();

    let repaired = healing::repair_ciphertext(
        &data, original_size, &config, &healing_matrix, &available_chunks,
    ).map_err(|e| e.to_string())?;

    let result = serde_json::json!({ "plaintext": hex::encode(&repaired) });
    Ok(result.to_string())
}

fn cmd_biometric_enroll(req: &serde_json::Value) -> Result<String, String> {
    let profile_json = req["profile"].as_str().ok_or("missing profile")?;
    let profile: biometric::BiometricProfile = serde_json::from_str(profile_json).map_err(|e| e.to_string())?;

    let entropy = profile.derive_biometric_entropy();
    let result = serde_json::json!({
        "enrolled": true,
        "entropyHash": hex::encode(&entropy),
        "entropySize": entropy.len(),
        "keystrokeCount": profile.keystroke_count,
        "mouseClicks": profile.mouse_click_count,
        "avgDwellMs": (profile.avg_dwell_time_ms * 100.0).round() / 100.0,
        "avgFlightMs": (profile.avg_flight_time_ms * 100.0).round() / 100.0,
    });
    Ok(result.to_string())
}

fn cmd_biometric_derive_key(req: &serde_json::Value) -> Result<String, String> {
    let profile_json = req["profile"].as_str().ok_or("missing profile")?;
    let key_hex = req["key"].as_str().ok_or("missing key")?;
    let salt_hex = req["salt"].as_str().ok_or("missing salt")?;

    let profile: biometric::BiometricProfile = serde_json::from_str(profile_json).map_err(|e| e.to_string())?;
    let key = hex::decode(key_hex).map_err(|e| e.to_string())?;
    let salt = hex::decode(salt_hex).map_err(|e| e.to_string())?;

    let derived = profile.derive_biometric_key(&key, &salt);
    let result = serde_json::json!({
        "derivedKey": hex::encode(&derived),
        "keyLength": derived.len(),
    });
    Ok(result.to_string())
}

fn cmd_biometric_verify(req: &serde_json::Value) -> Result<String, String> {
    let enrolled_json = req["enrolledProfile"].as_str().ok_or("missing enrolledProfile")?;
    let current_json = req["currentProfile"].as_str().ok_or("missing currentProfile")?;
    let tolerance = req["tolerance"].as_f64().unwrap_or(15.0);

    let enrolled: biometric::BiometricProfile = serde_json::from_str(enrolled_json).map_err(|e| e.to_string())?;
    let current: biometric::BiometricProfile = serde_json::from_str(current_json).map_err(|e| e.to_string())?;

    let result = enrolled.verify_biometric_profile(&current, tolerance);
    serde_json::to_string(&result).map_err(|e| e.to_string())
}

fn cmd_biometric_challenge(_req: &serde_json::Value) -> Result<String, String> {
    let challenge = biometric::generate_biometric_challenge();
    let result = serde_json::json!({ "challenge": challenge });
    Ok(result.to_string())
}

fn cmd_secmail_analyze(req: &serde_json::Value) -> Result<String, String> {
    let email_json = req["email"].as_str().ok_or("missing email")?;
    let email: secmail::EmailMessage = serde_json::from_str(email_json).map_err(|e| e.to_string())?;

    let report = secmail::analyze_email(&email);
    serde_json::to_string(&report).map_err(|e| e.to_string())
}
