# SNSX Encryption — API Reference

**Version**: 1.0.0  
**Base URL**: `https://api.snsx.local`  
**Protocol**: HTTPS (REST), WSS (WebSocket)  
**Content Type**: `application/json` (default), `application/octet-stream` (file operations)

---

## Table of Contents

1. Authentication
2. Encryption Endpoints
3. Vault Endpoints
4. Admin Endpoints
5. Health Endpoints
6. WebSocket Protocol
7. Error Codes
8. Rate Limiting
9. File Upload Specification
10. Security Headers
11. Request/Response Schemas

---

## 1. Authentication

### 1.1 Authentication Flow

SNSX uses a challenge-response authentication protocol. The flow is:

1. Client requests a challenge from the server
2. Server returns a random 32-byte challenge (hex-encoded)
3. Client computes response using SNSX hash of challenge + shared secret
4. Server verifies response and issues a session token

### 1.2 Endpoints

#### POST /api/auth/challenge

Initiates authentication by requesting a challenge.

**Request**:
```json
{}
```

**Response** (`200 OK`):
```json
{
    "challenge": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2",
    "type": "snsx-auth-challenge",
    "expiresIn": 300
}
```

**Error Responses**:
- `429 Too Many Requests` — Rate limit exceeded

#### POST /api/auth/verify

Verifies the authentication response.

**Request**:
```json
{
    "challenge": "a1b2c3d4...",
    "response": "snsx_<computed_hash>"
}
```

**Response** (`200 OK`):
```json
{
    "authenticated": true,
    "sessionId": "snsx_f7e6d5c4b3a2...",
    "token": "snsx_sessionId_timestamp",
    "expiresIn": 3600
}
```

**Error Responses**:
| Status | Code | Description |
|--------|------|-------------|
| `400` | `AUTH_001` | Missing challenge or response |
| `401` | `AUTH_002` | Authentication failed |

#### POST /api/auth/logout

Terminates the current session.

**Request**:
```json
{}
```

**Response** (`200 OK`):
```json
{
    "status": "session_terminated"
}
```

---

## 2. Encryption Endpoints

### 2.1 POST /api/encrypt/initialize

Initializes the SNSX engine with key material and configuration. Must be called before any encrypt/decrypt operations.

**Request**:
```json
{
    "keyMaterial": "hex_encoded_256_bit_key",
    "config": {
        "layerCount": 10,
        "fragmentSize": 4096,
        "permutationRounds": 32,
        "entropyAmplification": 12
    }
}
```

**Fields**:
| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `keyMaterial` | string (hex) | **Yes** | — | 256-bit (64 hex chars) master key material |
| `config.layerCount` | integer | No | 10 | Number of encryption layers (1-10) |
| `config.fragmentSize` | integer | No | 4096 | Fragment size in bytes (64-65536) |
| `config.permutationRounds` | integer | No | 32 | Permutation scrambling rounds |
| `config.entropyAmplification` | integer | No | 12 | Entropy amplification factor |

**Response** (`200 OK`):
```json
{
    "status": "initialized",
    "engineVersion": "1.0.0",
    "sessionId": "uuid-v4",
    "layers": 10
}
```

**Error Responses**:
| Status | Code | Description |
|--------|------|-------------|
| `400` | `ENC_001` | Key material required |

### 2.2 POST /api/encrypt/encrypt

Encrypts data using the initialized engine. Accepts file upload via `multipart/form-data` or inline data via JSON.

**Request** (JSON):
```json
{
    "data": "base64_encoded_plaintext",
    "filename": "optional_name.txt"
}
```

**Request** (multipart/form-data):
```
Content-Type: multipart/form-data
Body: file=<binary data>
Field: filename=document.pdf
```

**Response** (`200 OK`):
```json
{
    "status": "encrypted",
    "operationId": "uuid-v4",
    "filename": "document.pdf",
    "originalSize": 1024000,
    "encryptedSize": 4096000,
    "layers": 10,
    "fragmentCount": 1000,
    "timestamp": 1720123456789
}
```

**Response Fields**:
| Field | Type | Description |
|-------|------|-------------|
| `operationId` | string (uuid) | Unique identifier for this encryption operation |
| `originalSize` | integer | Size of plaintext in bytes |
| `encryptedSize` | integer | Approximate size of ciphertext (typically 4× original) |
| `fragmentCount` | integer | Number of ciphertext fragments created |
| `timestamp` | integer (epoch ms) | Operation timestamp |

**Error Responses**:
| Status | Code | Description |
|--------|------|-------------|
| `400` | `ENC_002` | Engine not initialized |
| `500` | `ENC_003` | Encryption failed |
| `415` | `SNSX_SEC_001` | Unsupported media type |

### 2.3 POST /api/encrypt/decrypt

Decrypts data using the initialized engine.

**Request** (JSON):
```json
{
    "data": "base64_encoded_ciphertext",
    "fragmentMap": [
        {"index": 0, "offset": 0, "length": 4096, "permutationId": 12345, "layerSequence": [1,2,3]},
        ...
    ]
}
```

**Request** (multipart/form-data):
```
Content-Type: multipart/form-data
Body: file=<encrypted binary data>
```

**Response** (`200 OK`):
```json
{
    "status": "decrypted",
    "operationId": "uuid-v4",
    "originalSize": 1024000,
    "layers": 10,
    "timestamp": 1720123456789
}
```

**Error Responses**:
| Status | Code | Description |
|--------|------|-------------|
| `400` | `ENC_002` | Engine not initialized |
| `500` | `ENC_004` | Decryption failed |

### 2.4 POST /api/encrypt/hash

Computes the SNSX-HASH-256 of input data.

**Request**:
```json
{
    "data": "base64_encoded_data"
}
```

**Response** (`200 OK`):
```json
{
    "hash": "snsx_a1b2c3d4e5f6...",
    "algorithm": "SNSX-HASH-256",
    "length": 64,
    "timestamp": 1720123456789
}
```

**Error Responses**:
| Status | Code | Description |
|--------|------|-------------|
| `400` | `ENC_005` | Data required |

### 2.5 POST /api/encrypt/verify

Verifies data integrity against a previously computed SNSX hash.

**Request**:
```json
{
    "data": "base64_encoded_data",
    "expectedHash": "snsx_a1b2c3d4e5f6..."
}
```

**Response** (`200 OK`):
```json
{
    "verified": true,
    "algorithm": "SNSX-HASH-256",
    "timestamp": 1720123456789
}
```

**Error Responses**:
| Status | Code | Description |
|--------|------|-------------|
| `400` | `ENC_006` | Data and hash required |

---

## 3. Vault Endpoints

### 3.1 GET /api/vault

Lists vault items for the authenticated user.

**Query Parameters**:
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Items per page |
| `sort` | string | "created_at" | Sort field |
| `order` | string | "desc" | Sort order |

**Response** (`200 OK`):
```json
{
    "items": [
        {
            "id": "uuid",
            "name": "document.pdf",
            "mimeType": "application/pdf",
            "originalSize": 1024000,
            "encryptedSize": 4096000,
            "fragmentCount": 1000,
            "layerCount": 10,
            "createdAt": "2024-07-04T12:00:00Z",
            "expiresAt": null,
            "accessCount": 5,
            "selfDestruct": false
        }
    ],
    "total": 42,
    "page": 1,
    "limit": 20
}
```

### 3.2 GET /api/vault/:id

Retrieves a specific vault item's metadata.

**Response** (`200 OK`):
```json
{
    "id": "uuid",
    "name": "document.pdf",
    "mimeType": "application/pdf",
    "originalSize": 1024000,
    "encryptedSize": 4096000,
    "fragmentCount": 1000,
    "layerCount": 10,
    "permutationSeed": "hex_encoded",
    "verificationToken": "hex_encoded",
    "fragments": [
        {"index": 0, "size": 4096, "permutationId": 12345}
    ],
    "isDistributed": false,
    "selfDestruct": false,
    "accessCount": 5,
    "createdAt": "2024-07-04T12:00:00Z",
    "expiresAt": null,
    "lastAccessedAt": "2024-07-04T14:00:00Z"
}
```

### 3.3 POST /api/vault

Creates a new vault item (stores encrypted data reference).

**Request**:
```json
{
    "name": "document.pdf",
    "mimeType": "application/pdf",
    "originalSize": 1024000,
    "encryptedSize": 4096000,
    "fragmentCount": 1000,
    "layerCount": 10,
    "permutationSeed": "hex_encoded",
    "verificationToken": "hex_encoded",
    "fragmentMap": [...],
    "selfDestruct": false,
    "expiresAt": null
}
```

**Response** (`201 Created`):
```json
{
    "id": "uuid",
    "status": "created"
}
```

### 3.4 DELETE /api/vault/:id

Deletes a vault item and its associated data.

**Response** (`200 OK`):
```json
{
    "status": "deleted",
    "id": "uuid"
}
```

---

## 4. Admin Endpoints

### 4.1 GET /api/admin/stats

Returns system statistics.

**Response** (`200 OK`):
```json
{
    "totalUsers": 150,
    "totalVaultItems": 3200,
    "totalEncryptionOps": 45000,
    "activeSessions": 23,
    "storageUsed": "45.2 GB",
    "uptime": "72h 34m 12s",
    "engineVersion": "1.0.0"
}
```

### 4.2 GET /api/admin/users

Lists all users (admin only).

**Query Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | integer | Page number |
| `limit` | integer | Items per page |

**Response** (`200 OK`):
```json
{
    "users": [
        {
            "id": "uuid",
            "username": "user@example.com",
            "role": "user",
            "createdAt": "2024-01-01T00:00:00Z",
            "lastLogin": "2024-07-04T12:00:00Z",
            "isActive": true
        }
    ],
    "total": 150,
    "page": 1,
    "limit": 20
}
```

---

## 5. Health Endpoints

### 5.1 GET /api/health

Basic health check.

**Response** (`200 OK`):
```json
{
    "status": "healthy",
    "engine": "1.0.0",
    "database": "connected",
    "redis": "connected",
    "uptime": "72h 34m 12s",
    "timestamp": 1720123456789
}
```

### 5.2 GET /api/health/detailed

Detailed health check with component status.

**Response** (`200 OK`):
```json
{
    "status": "healthy",
    "components": {
        "api": { "status": "up", "latency_ms": 2 },
        "database": { "status": "up", "connections": 5, "latency_ms": 3 },
        "redis": { "status": "up", "connections": 2, "latency_ms": 1 },
        "engine": { "status": "loaded", "layers": 10 }
    },
    "timestamp": 1720123456789
}
```

---

## 6. WebSocket Protocol

### 6.1 Connection

```
wss://api.snsx.local/ws/entropy
```

### 6.2 Client-to-Server Messages

#### Subscribe to Entropy Stream
```json
{
    "type": "subscribe_entropy",
    "sessionId": "snsx_session_id"
}
```

#### Send Encryption Stream Data
```json
{
    "type": "encryption_stream",
    "data": {
        "operationId": "uuid",
        "layers": [
            {
                "layer": 0,
                "entropy": 7.92,
                "byteDistribution": [0.0039, 0.0039, ...],
                "duration": 0.45
            },
            {
                "layer": 1,
                "entropy": 7.95,
                "byteDistribution": [...],
                "duration": 0.38
            }
        ]
    }
}
```

### 6.3 Server-to-Client Messages

#### Entropy Update
```json
{
    "type": "entropy_update",
    "operationId": "uuid",
    "layer": 3,
    "entropyValue": 7.98,
    "byteDistribution": [0.0039, 0.0039, ...],
    "timestamp": 1720123456789
}
```

#### Error
```json
{
    "type": "error",
    "message": "Invalid message format"
}
```

### 6.4 WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `subscribe_entropy` | Client → Server | Subscribe to real-time entropy updates |
| `encryption_stream` | Client → Server | Stream encryption progress data |
| `entropy_update` | Server → Client | Real-time entropy measurement update |
| `error` | Server → Client | Error notification |

---

## 7. Error Codes

### 7.1 Error Response Format

All errors follow this schema:

```json
{
    "error": "Human-readable error message",
    "code": "ERR_CODE",
    "message": "Detailed message (development mode only)"
}
```

### 7.2 Error Code Reference

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `ENC_001` | 400 | Key material required |
| `ENC_002` | 400 | Engine not initialized |
| `ENC_003` | 500 | Encryption failed |
| `ENC_004` | 500 | Decryption failed |
| `ENC_005` | 400 | Data required for hash |
| `ENC_006` | 400 | Data and hash required for verification |
| `AUTH_001` | 400 | Missing challenge or response |
| `AUTH_002` | 401 | Authentication failed |
| `RATE_LIMIT` | 429 | Rate limit exceeded |
| `SNSX_001` | 500 | Internal server error |
| `SNSX_SEC_001` | 415 | Unsupported media type for sensitive operation |
| `VAULT_001` | 404 | Vault item not found |
| `VAULT_002` | 403 | Access denied to vault item |
| `VAULT_003` | 409 | Vault item expired or self-destructed |
| `ADMIN_001` | 403 | Admin privileges required |
| `SESSION_001` | 401 | Session expired |
| `SESSION_002` | 401 | Invalid session token |

### 7.3 Engine Error Codes (Rust-level)

| Error | Description |
|-------|-------------|
| `InvalidKeyLength` | Key material does not meet minimum length |
| `LayerError(id, msg)` | Specific layer processing failure |
| `EntropyExhausted` | Entropy pool depleted (refill required) |
| `PermutationOverflow` | Permutation cycle exceeded maximum rounds |
| `FragmentReconstructionFailed` | Fragment reassembly integrity failure |
| `VerificationFailed` | Verification token mismatch |
| `MemoryStateCorruption` | Memory state integrity checksum failure |
| `HardwareBindingMismatch` | Hardware fingerprint mismatch |
| `VersionMismatch` | Engine version incompatibility |
| `IntegrityCheckFailed` | Decryption integrity check failed |

---

## 8. Rate Limiting

### 8.1 Rate Limit Specification

| Scope | Window | Max Requests | Basis |
|-------|--------|-------------|-------|
| Global API | 15 minutes | 100 | Per IP address |
| Auth endpoints | 15 minutes | 20 | Per IP address |
| Encryption endpoints | 15 minutes | 50 | Per session |
| Vault endpoints | 15 minutes | 200 | Per user |

### 8.2 Rate Limit Headers

All responses include rate limit headers:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1720123556
Retry-After: 45
```

### 8.3 Rate Limit Response

When exceeded, the API returns:

```json
{
    "error": "Rate limit exceeded",
    "code": "RATE_LIMIT"
}
```

Status: `429 Too Many Requests`

---

## 9. File Upload Specification

### 9.1 Upload Constraints

| Constraint | Limit |
|------------|-------|
| Maximum file size | 1 GB (1073741824 bytes) |
| Chunked upload | Supported (optional) |
| Chunk size | 1 MB - 50 MB |
| Accepted MIME types | All (application/octet-stream default) |
| Storage format | Multer memory storage (in-memory buffering) |

### 9.2 Multipart Upload

File uploads use `multipart/form-data` with the field name `file`.

**Example** (curl):
```bash
curl -X POST https://api.snsx.local/api/encrypt/encrypt \
  -H "x-snsx-session: snsx_session_id" \
  -F "file=@document.pdf" \
  -F "filename=document.pdf"
```

### 9.3 Binary Upload

Raw binary uploads use `application/octet-stream`:

```bash
curl -X POST https://api.snsx.local/api/encrypt/encrypt \
  -H "Content-Type: application/octet-stream" \
  -H "x-snsx-session: snsx_session_id" \
  --data-binary @document.pdf
```

---

## 10. Security Headers

### 10.1 Response Headers

All API responses include the following security headers:

| Header | Value | Purpose |
|--------|-------|---------|
| `X-SNSX-Engine` | `1.0.0` | Engine version identifier |
| `X-SNSX-Security-Protocol` | `quantum-resistant` | Security protocol declaration |
| `X-SNSX-Memory-Mode` | `ephemeral` | Memory management mode |
| `X-Content-Type-Options` | `nosniff` | MIME sniffing prevention |
| `X-Frame-Options` | `DENY` | Clickjacking protection |
| `X-XSS-Protection` | `1; mode=block` | XSS filter |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | HSTS |
| `Cache-Control` | `no-store, no-cache, must-revalidate, proxy-revalidate` | Cache prevention |
| `Pragma` | `no-cache` | HTTP/1.0 cache prevention |
| `Expires` | `0` | Immediate expiry |

### 10.2 Session Header

All requests should include the session header:

```
x-snsx-session: snsx_<64-char-hex-session-id>
```

This header is set by the server in responses and should be echoed by the client on subsequent requests.

---

## 11. Request/Response Schemas

### 11.1 SNSX Encryption Payload (Internal)

```rust
pub struct SnsxEncryptedPayload {
    pub version: u32,                    // Payload format version
    pub header: SnsxPayloadHeader,       // Encryption metadata
    pub ciphertext: Vec<u8>,             // Encrypted bytes
    pub fragment_map: Vec<FragmentEntry>, // Fragment layout
    pub entropy_signature: Vec<u8>,       // 32-byte entropy signature
    pub verification_token: Vec<u8>,      // 32-byte integrity token
}

pub struct SnsxPayloadHeader {
    pub engine_version: u32,             // Engine version
    pub layer_count: u8,                 // Layers used (1-10)
    pub fragment_count: u32,             // Number of fragments
    pub permutation_seed: Vec<u8>,       // 32-byte permutation seed
    pub memory_state_hash: Vec<u8>,       // 32-byte state hash
    pub timestamp: u64,                  // Encryption timestamp (ns)
    pub entropy_fingerprint: Vec<u8>,     // 16-byte entropy fingerprint
    pub session_fingerprint: Vec<u8>,     // 32-byte session binding
}

pub struct FragmentEntry {
    pub index: u32,                      // Original fragment index
    pub offset: u64,                     // Offset in ciphertext
    pub length: u64,                     // Fragment length
    pub permutation_id: u32,             // Scrambling permutation ID
    pub layer_sequence: Vec<u8>,         // Layer application order
}
```

### 11.2 Configuration Schema

```json
{
    "layerCount": 10,
    "fragmentSize": 4096,
    "permutationRounds": 32,
    "entropyAmplification": 12,
    "memoryBound": false,
    "timeDependent": true,
    "hardwareBind": false
}
```

### 11.3 WebSocket Message Schema

```typescript
type WSMessage = 
    | { type: "subscribe_entropy"; sessionId: string }
    | { type: "encryption_stream"; data: EntropyStreamData }
    | { type: "entropy_update"; operationId: string; layer: number; entropyValue: number; byteDistribution: number[]; timestamp: number }
    | { type: "error"; message: string }
```

---

## Appendix A: Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-07-04 | Initial API specification |

## Appendix B: Client Libraries

- **JavaScript/TypeScript**: `@snsx/client` (npm)
- **Rust**: `snsx-core` (crates.io)
- **Python**: `snsx-client` (PyPI) — *pending*
- **Go**: `go-snsx` — *pending*

---

*SNSX Encryption v1.0.0 — API Reference*  
*Copyright 2024 SNSX Encryption. All Rights Reserved.*
