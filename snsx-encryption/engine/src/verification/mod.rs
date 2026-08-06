

use crate::hashing::SnsxHasher;

pub fn generate_token(
    ciphertext: &[u8],
    key: &[u8],
    iv: &[u8],
) -> Vec<u8> {
    let mut hasher = SnsxHasher::new(key);

    hasher.update(ciphertext);

    hasher.update(key);

    hasher.update(iv);

    let length_bytes = (ciphertext.len() as u64).to_le_bytes();
    hasher.update(&length_bytes);
    
    let hash = hasher.finalize();

    let mut token = hash.digest;
    for i in 0..token.len() {
        let feedback = token[i]
            .wrapping_mul(0x9E)
            .wrapping_add(key[i % key.len()])
            .rotate_left((i as u32) % 8);
        token[i] = feedback;
    }
    
    token
}

pub fn generate_session_fingerprint(session_id: &[u8]) -> Vec<u8> {
    let mut hasher = SnsxHasher::new(b"SNSX_SESSION_FINGERPRINT");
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

pub fn verify_integrity(
    ciphertext: &[u8],
    expected_token: &[u8],
    key: &[u8],
    iv: &[u8],
) -> bool {
    let computed = generate_token(ciphertext, key, iv);

    if computed.len() != expected_token.len() {
        return false;
    }
    
    let mut result: u8 = 0;
    for (a, b) in computed.iter().zip(expected_token.iter()) {
        result |= a ^ b;
    }
    
    result == 0
}

pub fn generate_integrity_hash(data: &[u8]) -> Vec<u8> {
    let mut hasher = SnsxHasher::new(b"SNSX_INTEGRITY_HASH");
    hasher.update(data);

    let chunk_size = 1024 * 1024; 
    for chunk in data.chunks(chunk_size) {
        hasher.update(chunk);
        
        let idx = (chunk.as_ptr() as u64).to_le_bytes();
        hasher.update(&idx);
    }
    
    let hash = hasher.finalize();
    hash.digest
}

pub fn verify_file_integrity(data: &[u8], expected_hash: &[u8]) -> bool {
    let computed = generate_integrity_hash(data);
    
    if computed.len() != expected_hash.len() {
        return false;
    }
    
    let mut result: u8 = 0;
    for (a, b) in computed.iter().zip(expected_hash.iter()) {
        result |= a ^ b;
    }
    
    result == 0
}

pub fn generate_audit_entry(
    action: &str,
    user_id: &str,
    resource_id: &str,
    metadata: &[u8],
) -> Vec<u8> {
    let mut hasher = SnsxHasher::new(b"SNSX_AUDIT_TRAIL");
    hasher.update(action.as_bytes());
    hasher.update(user_id.as_bytes());
    hasher.update(resource_id.as_bytes());
    hasher.update(metadata);
    
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos()
        .to_le_bytes();
    hasher.update(&now);
    
    let hash = hasher.finalize();
    hash.digest
}

#[cfg(not(target_arch = "wasm32"))]
pub fn generate_hardware_fingerprint() -> Vec<u8> {
    let mut material = Vec::new();

    material.extend_from_slice(&std::process::id().to_le_bytes());

    if let Ok(hostname) = std::env::var("HOSTNAME").or_else(|_| std::env::var("COMPUTERNAME")) {
        material.extend_from_slice(hostname.as_bytes());
    }

    material.extend_from_slice(std::env::consts::OS.as_bytes());
    material.extend_from_slice(std::env::consts::ARCH.as_bytes());

    let stack_var: u64 = 0xCAFEBABE;
    material.extend_from_slice(&stack_var.to_le_bytes());
    
    let mut hasher = SnsxHasher::new(b"SNSX_HARDWARE_FINGERPRINT");
    hasher.update(&material);
    let hash = hasher.finalize();
    
    hash.digest
}

#[cfg(target_arch = "wasm32")]
pub fn generate_hardware_fingerprint() -> Vec<u8> {
    
    vec![]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_token_verification() {
        let data = b"test ciphertext data";
        let key = b"test key material";
        let iv = b"test initialization vector";
        
        let token = generate_token(data, key, iv);
        assert!(verify_integrity(data, &token, key, iv));
        assert!(!verify_integrity(data, &token, b"wrong key", iv));
    }

    #[test]
    fn test_integrity_hash() {
        let data = b"file integrity test data";
        let hash = generate_integrity_hash(data);
        assert!(verify_file_integrity(data, &hash));
        assert!(!verify_file_integrity(b"tampered data", &hash));
    }
}
