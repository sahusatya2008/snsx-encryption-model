# SNSX Encryption — System Architecture Document

**Version**: 1.0.0  
**Classification**: Internal  
**Last Updated**: July 2024

---

## Table of Contents

1. High-Level Architecture
2. Component Breakdown
3. Data Flow Diagrams
4. Memory State Diagrams
5. Key Lifecycle Management
6. Session Management Flow
7. File Processing Pipeline
8. Real-Time Visualization Data Flow
9. Security Boundaries and Trust Zones
10. Deployment Architecture
11. Scaling Considerations

---

## 1. High-Level System Architecture

### 1.1 Architecture Diagram (ASCII)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│                                                                              │
│  ┌──────────────────────────┐          ┌──────────────────────────┐         │
│  │     Frontend SPA          │          │     Browser WASM          │         │
│  │  (Next.js + TypeScript)   │◄────────►│  (Rust → WebAssembly)     │         │
│  │                          │   WASM    │                          │         │
│  │  - Encryption Dashboard  │  Bridge   │  - Client-side encrypt   │         │
│  │  - Vault Panel           │          │  - Client-side decrypt   │         │
│  │  - Admin Panel           │          │  - Hash computation       │         │
│  │  - Entropy Visualizer    │          │  - Key derivation         │         │
│  │  - File Drop Zone        │          │                          │         │
│  └──────────┬───────────────┘          └──────────────────────────┘         │
│             │                                                                 │
│    HTTPS    │  WebSocket (wss://)                                             │
│    REST API │  /ws/entropy                                                    │
└─────────────┼─────────────────────────────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            API GATEWAY (Nginx)                                │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │  - SSL/TLS Termination                                                │   │
│  │  - Rate Limiting                                                      │   │
│  │  - Request Routing (/api/* → backend, / → frontend)                   │   │
│  │  - Security Headers Injection                                         │   │
│  │  - DDoS Protection                                                    │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└────────────────────────────┬────────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         APPLICATION LAYER                                     │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   Backend API (Node.js + Express)                      │   │
│  │                                                                        │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────────────┐  │   │
│  │  │ Auth     │  │Encryption│  │  Vault   │  │   Admin Routes      │  │   │
│  │  │ Routes   │  │ Routes   │  │  Routes  │  │                     │  │   │
│  │  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────────┬──────────┘  │   │
│  │       │              │              │                   │             │   │
│  │  ┌────▼──────────────▼──────────────▼───────────────────▼──────────┐  │   │
│  │  │                    Middleware Stack                              │  │   │
│  │  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────────┐  │  │   │
│  │  │  │ Session  │ │ Security │ │  Audit   │ │  Rate Limiter    │  │  │   │
│  │  │  │ Mgmt     │ │ Headers  │ │  Logging │ │                  │  │  │   │
│  │  │  └──────────┘ └──────────┘ └──────────┘ └──────────────────┘  │  │   │
│  │  └───────────────────────────────────────────────────────────────┘  │   │
│  │                                                                      │   │
│  │  ┌──────────────────────────────────────────────────────────────┐   │   │
│  │  │                    Services Layer                              │   │   │
│  │  │  ┌────────────────┐ ┌────────────────┐ ┌────────────────┐   │   │   │
│  │  │  │ SessionManager │ │  AuditService  │ │EntropyVis.     │   │   │   │
│  │  │  │                │ │                │ │Service         │   │   │   │
│  │  │  └────────────────┘ └────────────────┘ └────────────────┘   │   │   │
│  │  └──────────────────────────────────────────────────────────────┘   │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└────────────────────────────┬────────────────────────────────────────────────┘
                             │
           ┌─────────────────┼─────────────────────┐
           │                 │                      │
           ▼                 ▼                      ▼
┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│  Core Engine      │ │  Redis Cache     │ │  PostgreSQL      │
│  (Rust Library)   │ │  (Session Store) │ │  (Vault DB)      │
│                   │ │                  │ │                  │
│  - snsx_core lib  │ │  - Session cache │ │  - User accounts │
│  - 10 encryption  │ │  - Rate limit    │ │  - Encrypted     │
│    layers         │ │    counters       │ │    vault items   │
│  - Hashing engine │ │  - Temporary     │ │  - Fragment map  │
│  - Key derivation │ │    entropy pool  │ │  - Audit logs    │
│  - Entropy pool   │ │  - Pub/sub for   │ │  - Key material  │
│  - Memory state   │ │    real-time vis  │ │  - Share tokens  │
│  - Permutation    │ │                  │ │                  │
│  - Fragmentation  │ │                  │ │                  │
└──────────────────┘ └──────────────────┘ └──────────────────┘
```

### 1.2 System Overview

The SNSX Encryption system follows a **client-server architecture** with client-side WebAssembly acceleration for cryptographic operations. The system is composed of five primary components:

1. **Core Engine** — Rust library implementing all cryptographic primitives
2. **Backend API** — Node.js/Express server providing REST endpoints and WebSocket support
3. **Frontend SPA** — Next.js single-page application with interactive encryption dashboard
4. **WebAssembly Bridge** — Rust-to-WASM compiled engine for client-side operations
5. **Database Layer** — PostgreSQL for persistent storage, Redis for caching/sessions

---

## 2. Component Breakdown

### 2.1 Core Engine (`engine/`)

**Language**: Rust  
**Target**: Library (`cdylib`, `staticlib`, `lib`)  
**Location**: `engine/src/`

| Module | File | Responsibility |
|--------|------|----------------|
| `lib.rs` | Entry point | Engine initialization, encrypt/decrypt orchestration |
| `hashing/` | `mod.rs` | SNSX-HASH-256 proprietary hashing algorithm |
| `layers/` | `mod.rs` | 10-layer encryption stack implementation |
| `permutation/` | `mod.rs` | Quantum-inspired permutation engine |
| `entropy/` | `mod.rs` | Entropy generation, amplification, measurement |
| `fragmentation/` | `mod.rs` | Data fragmentation and reassembly |
| `mutation/` | `mod.rs` | Dynamic byte mutation and adaptive transforms |
| `verification/` | `mod.rs` | Integrity tokens, verification, hardware binding |
| `key_derivation/` | `mod.rs` | Multi-dimensional key derivation |
| `memory_state/` | `mod.rs` | Runtime memory state management |
| `symbolic/` | `mod.rs` | Symbolic transformation tables and recursive feedback |

**Key Design Decisions**:
- Pure Rust with no `unsafe` blocks except for entropy collection
- WASM-compatible through conditional compilation (`cfg(target_arch = "wasm32")`)
- `rayon` for parallel fragment processing on multi-core systems
- `thiserror` for structured error handling

### 2.2 Backend API (`backend/`)

**Runtime**: Node.js 20+  
**Framework**: Express 4.x  
**Location**: `backend/src/`

| Module | File | Endpoints | Responsibility |
|--------|------|-----------|----------------|
| `index.ts` | Entry | — | Server initialization, middleware registration, WebSocket server |
| `routes/auth.ts` | Auth | `POST /api/auth/challenge`, `POST /api/auth/verify`, `POST /api/auth/logout` | Challenge-response authentication |
| `routes/encryption.ts` | Encryption | `POST /api/encrypt/initialize`, `POST /api/encrypt/encrypt`, `POST /api/encrypt/decrypt`, `POST /api/encrypt/hash`, `POST /api/encrypt/verify` | Encryption operations |
| `routes/vault.ts` | Vault | CRUD on `/api/vault/**` | Encrypted file storage management |
| `routes/admin.ts` | Admin | `GET/POST /api/admin/**` | Admin operations |
| `routes/health.ts` | Health | `GET /api/health` | Health checks |
| `middleware/session.ts` | Session | — | Session creation, expiry, ID generation |
| `middleware/security.ts` | Security | — | Security headers, content-type validation |
| `middleware/audit.ts` | Audit | — | Operation audit logging |
| `services/session.ts` | Session Manager | — | Session lifecycle management |
| `services/audit.ts` | Audit Service | — | Audit log persistence |
| `services/entropy-visualization.ts` | Entropy Viz | — | Real-time entropy data broadcasting via WebSocket |

### 2.3 Frontend SPA (`frontend/`)

**Framework**: Next.js 14 (App Router)  
**Styling**: Tailwind CSS + CSS Modules  
**Location**: `frontend/src/`

| Component | Path | Responsibility |
|-----------|------|----------------|
| `app/page.tsx` | `/` | Root page with loading screen |
| `app/layout.tsx` | Layout | Root layout with metadata |
| `components/layout/EncryptionDashboard.tsx` | Dashboard | Main dashboard container |
| `components/encryption/EncryptionPanel.tsx` | Encryption Panel | Encryption/decryption controls |
| `components/encryption/FileDropZone.tsx` | File Drop | File upload interface |
| `components/visualization/EntropyVisualizer.tsx` | Entropy Viz | Real-time entropy visualization |
| `components/vault/VaultPanel.tsx` | Vault Panel | Encrypted file management |
| `components/admin/AdminPanel.tsx` | Admin Panel | Administrative controls |
| `components/ui/LoadingScreen.tsx` | Loading | Initial loading animation |
| `components/ui/ThreeBackground.tsx` | Background | 3D animated background |

### 2.4 WebAssembly Bridge (`wasm/`)

**Source Language**: Rust  
**Compilation Target**: `wasm32-unknown-unknown`  
**Build Tool**: `wasm-pack`  
**Location**: `wasm/src/lib.rs`

The WASM bridge exposes the following JavaScript-accessible functions:

| Function | Parameters | Returns | Description |
|----------|------------|---------|-------------|
| `SnsxWasmEngine.new()` | — | Engine instance | Create new engine |
| `initialize(key_material, layer_count, fragment_size)` | Uint8Array, u8, usize | void | Initialize engine with key |
| `encrypt(plaintext)` | Uint8Array | Uint8Array | Encrypt data |
| `decrypt(ciphertext, fragment_map_json)` | Uint8Array, String | Uint8Array | Decrypt data |
| `hash(data, key)` | Uint8Array, Uint8Array | Uint8Array | Compute SNSX hash |
| `get_entropy_seed()` | — | Uint8Array | Get current entropy seed |

### 2.5 Database Layer

**Primary**: PostgreSQL 16  
**Cache**: Redis 7  
**Migration location**: `database/migrations/`

**PostgreSQL Tables**:
- `snsx_users` — User accounts with encrypted password hashes
- `snsx_sessions` — Encryption sessions with entropy seeds
- `snsx_vault_items` — Encrypted file metadata
- `snsx_fragments` — Fragment storage mapping
- `snsx_audit_log` — Immutable audit trail
- `snsx_key_material` — Encrypted key storage
- `snsx_shares` — Shared access tokens

**Redis Usage**:
- Session cache (TTL: 1 hour)
- Rate limit counters
- Temporary entropy pool storage
- Pub/sub for real-time visualization data

---

## 3. Data Flow Diagrams

### 3.1 Encryption Flow

```
Plaintext (bytes)
    │
    ├──→ [Entropy Amplification] Phase 1
    │      │
    │      ├── Expand data (1:2 ratio)
    │      ├── Inject pool entropy
    │      ├── Compress (2:1 ratio)
    │      └── Repeat × amplification_factor
    │
    ├──→ [Key Derivation] Phase 2
    │      │
    │      ├── Derive 10 layer keys from master key + IV
    │      ├── 8 rounds of non-linear expansion per key
    │      └── Recursive entropy hash amplification
    │
    ├──→ [Fragmentation] Phase 3
    │      │
    │      ├── Split into variable-size fragments
    │      ├── Generate per-fragment permutation sequences
    │      └── Non-linear scattering of fragment order
    │
    ├──→ [Multi-Layer Encryption] Phase 4
    │      │
    │      ├── For each fragment:
    │      │     ├── Layer 0: Symbolic Transformation
    │      │     ├── Layer 1: Dynamic Encoding
    │      │     ├── Layer 2: Recursive Permutation
    │      │     ├── Layer 3: Data Fragmentation
    │      │     ├── Layer 4: Entropy Reshaping
    │      │     ├── Layer 5: Matrix Mutation
    │      │     ├── Layer 6: Bit Displacement
    │      │     ├── Layer 7: Memory State Obfuscation
    │      │     ├── Layer 8: Context-Dependent Scrambling
    │      │     └── Layer 9: Recursive State-Lock
    │      └── Collect encrypted fragments
    │
    ├──→ [Permutation Scrambling] Phase 5
    │      │
    │      ├── Generate permutation of fragment order
    │      ├── Rounds: config.permutation_rounds
    │      └── Assemble ciphertext in permuted order
    │
    ├──→ [Memory State Update] Phase 6
    │      │
    │      ├── Mutate memory state with ciphertext
    │      └── Capture memory state hash
    │
    ├──→ [Entropy Signature] Phase 7
    │      │
    │      ├── Hash ciphertext with pool-derived key
    │      └── Amplify with pool entropy
    │
    └──→ [Verification Token] Phase 8
             │
             ├── Hash ciphertext + key + IV
             └── Non-linear token expansion

Output: SnsxEncryptedPayload
├── version: u32
├── header: SnsxPayloadHeader
│   ├── engine_version
│   ├── layer_count
│   ├── fragment_count
│   ├── permutation_seed
│   ├── memory_state_hash
│   ├── timestamp
│   ├── entropy_fingerprint
│   └── session_fingerprint
├── ciphertext: Vec<u8>
├── fragment_map: Vec<FragmentEntry>
│   ├── index
│   ├── offset
│   ├── length
│   ├── permutation_id
│   └── layer_sequence
├── entropy_signature: Vec<u8>
└── verification_token: Vec<u8>
```

### 3.2 Decryption Flow

```
SnsxEncryptedPayload
    │
    ├── [Version Check] Verify engine compatibility
    │
    ├── [Verification] Recompute and compare token
    │
    ├── [Reverse Permutation] Regenerate fragment order
    │      └── Reorder fragments by inverse permutation
    │
    ├── [Key Derivation] Same as encryption (deterministic)
    │
    ├── [Reverse Multi-Layer] Phase 4 (inverse order)
    │      │
    │      └── For each fragment (reverse layer order):
    │             ├── Layer 9: Reverse State-Lock
    │             ├── Layer 8: Reverse Context Scrambling
    │             ├── ...
    │             └── Layer 0: Reverse Symbolic
    │
    ├── [Reassembly] Sort fragments by original index
    │
    ├── [Reverse Entropy Amplification] Remove amplification
    │
    └── [Memory State Verification] Compare state hash

Output: Plaintext (Vec<u8>)
```

### 3.3 Hashing Flow

```
Input Data + Key
    │
    ├── [SnsxHasher Initialization]
    │      ├── Initialize 8 u64 state registers
    │      ├── Key-dependent non-linear constants
    │      └── Set round count (64–120)
    │
    ├── [Update Phase]
    │      ├── Buffer input data (256-byte blocks)
    │      ├── For each full block:
    │      │     ├── Convert to 32 × u64
    │      │     ├── 8 rounds of non-linear mixing
    │      │     ├── State feedback injection
    │      │     └── Block permutation
    │      └── Absorb transformed block into state
    │
    └── [Finalization]
           ├── Pad remaining buffer (non-linear)
           ├── Process final block
           ├── 64+ mixing rounds with state diffusion
           └── Output 32 bytes truncated from 64 bytes state

Output: 32-byte digest
```

---

## 4. Memory State Diagrams

### 4.1 Memory State Lifecycle

```
                    ┌──────────────────┐
                    │  Key Material    │
                    │  (input bytes)   │
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │  SNSX_HASH(key   │
                    │  || "SNSX_MEMORY │
                    │  _STATE_INIT")   │
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │  Initial State   │
                    │  (32 bytes)      │
                    │  mutations = 0   │
                    │  checksum = Σ    │
                    └────────┬─────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
    ┌────────────────┐ ┌────────────┐ ┌──────────────┐
    │ encrypt(data)  │ │ decrypt(   │ │ ephemeral_   │
    │                │ │ payload)   │ │ encrypt(data)│
    │ mutate(       │ │ mutate(   │ │              │
    │  ciphertext)  │ │ plaintext)│ │ state->key   │
    └───────┬────────┘ └─────┬──────┘ └──────┬───────┘
            │               │               │
            └───────────────┼───────────────┘
                            │
                            ▼
                   ┌────────────────┐
                   │  mutate()      │
                   │                │
                   │  new_state =   │
                   │  SNSX_HASH(    │
                   │    state ||    │
                   │    data ||     │
                   │    mutations|| │
                   │    timestamp)  │
                   │                │
                   │  mutations++   │
                   │  checksum = Σ  │
                   └────────────────┘
                            │
                            ▼
                   ┌────────────────┐
                   │  New State     │
                   │  (32 bytes)    │
                   │  mutations +=1 │
                   └────────────────┘
```

### 4.2 Ephemeral Memory Encryption

```
Memory State (32 bytes)
    │
    ├── generate_ephemeral_key(context_bytes)
    │      │
    │      └── SNSX_HASH(state || context || mutations)
    │
    ▼
Ephemeral Key (32 bytes)
    │
    ├── ephemeral_encrypt(data, key)
    │      │
    │      └── For each byte:
    │             result = (byte * 0x6D + key[i]) rol (i mod 8)
    │
    └── ephemeral_decrypt(data, key)
           │
           └── For each byte:
                  result = (byte ror (i mod 8) - key[i]) * 0x6D
```

---

## 5. Key Lifecycle Management

### 5.1 Key States

```
┌─────────────────────────────────────────────────────────────────────┐
│                        KEY LIFECYCLE                                 │
└─────────────────────────────────────────────────────────────────────┘

    ┌──────────┐
    │  Created  │ ← Master key material provided by user
    └────┬─────┘
         │
         ▼
    ┌──────────┐
    │  Derived  │ ← Multi-dimensional keys derived (10 layer keys)
    └────┬─────┘
         │
         ├─────────────────────┬──────────────────────┐
         ▼                     ▼                      ▼
    ┌──────────┐        ┌──────────┐           ┌──────────┐
    │  Active   │        │  Session │           │  Stored  │
    │ (in-mem) │        │  (bound) │           │  (DB)    │
    └────┬─────┘        └────┬─────┘           └────┬─────┘
         │                    │                      │
         ▼                    ▼                      │
    ┌──────────┐        ┌──────────┐                │
    │  Expired  │        │  Revoked │                │
    └────┬─────┘        └────┬─────┘                │
         │                    │                      │
         └────────────────────┼──────────────────────┘
                              │
                              ▼
                         ┌──────────┐
                         │  Wiped   │
                         │ (secure) │
                         └──────────┘
```

### 5.2 Key Derivation Chain

```
Master Key (256 bits)
    │
    ├── SNSX_HASH(master || iv || 0x00) → Layer 0 Key (256 bits)
    ├── SNSX_HASH(master || iv || 0x01) → Layer 1 Key (256 bits)
    ├── ...
    ├── SNSX_HASH(master || iv || 0x09) → Layer 9 Key (256 bits)
    │
    ├── SNSX_HASH(master || session_id) → Session Key (256 bits)
    │
    └── SNSX_HASH(master || "SNSX_MEMORY_STATE_INIT") → Initial Memory State
```

### 5.3 Key Storage Policy

| Key Type | Storage | Lifetime | Wipe Policy |
|----------|---------|----------|-------------|
| Master key material | In-memory only | Session duration | Ephemeral wipe on session end |
| Derived layer keys | In-memory only | Single encrypt/decrypt | Zeroed after operation |
| Session key | Redis (encrypted) | 1 hour TTL | Redis key expiry |
| Stored key material | PostgreSQL (encrypted at rest) | User-defined | Manual revocation |
| Password-derived key | Never stored | Generation lifetime | Immediately wiped |

---

## 6. Session Management Flow

### 6.1 Session Creation

```
Client                          Backend
  │                                │
  │  GET /api/*                    │
  │───────────────────────────────►│
  │                                │  ┌─ sessionMiddleware()
  │                                │  │
  │                                │  ├─ Check x-snsx-session header
  │                                │  │
  │                                │  ├─ If no session:
  │                                │  │    └─ Generate session ID
  │                                │  │       snsx_<64-char-hex>
  │                                │  │
  │                                │  └─ Store in Redis:
  │                                │      Key: session:{id}
  │                                │      TTL: 3600s
  │                                │
  │  Response headers:             │
  │  x-snsx-session: <id>         │
  │◄───────────────────────────────│
```

### 6.2 Session Authentication

```
Client                          Backend
  │                                │
  │  POST /api/auth/challenge      │
  │───────────────────────────────►│
  │                                │  └─ Generate random challenge (32 bytes)
  │  { challenge, type, expires } │
  │◄───────────────────────────────│
  │                                │
  │  POST /api/auth/verify         │
  │  { challenge, response }       │
  │───────────────────────────────►│
  │                                │
  │                                │  └─ SNSX verify response
  │  { authenticated, sessionId,   │
  │    token, expiresIn }         │
  │◄───────────────────────────────│
```

---

## 7. File Processing Pipeline

### 7.1 File Upload and Encryption

```
┌──────────┐    ┌────────────┐    ┌───────────┐    ┌───────────┐    ┌──────────┐
│  User    │    │  Frontend  │    │  WASM     │    │  Backend  │    │Database  │
│  Browser │    │  (Next.js) │    │  Engine   │    │  (Node)   │    │(Postgres)│
└────┬─────┘    └─────┬──────┘    └─────┬─────┘    └─────┬─────┘    └────┬─────┘
     │                │                  │                │               │
     │  Drop file     │                  │                │               │
     │────────────────►│                 │                │               │
     │                │                  │                │               │
     │                │  Initialize WASM │                │               │
     │                │─────────────────►│                │               │
     │                │  Engine ready    │                │               │
     │                │◄─────────────────│                │               │
     │                │                  │                │               │
     │                │  Read file       │                │               │
     │                │  (Uint8Array)    │                │               │
     │                │                  │                │               │
     │                │  encrypt(data)   │                │               │
     │                │─────────────────►│                │               │
     │                │                  │                │               │
     │                │                  │  ├─ Amplify    │               │
     │                │                  │  ├─ Fragment   │               │
     │                │                  │  ├─ 10 layers  │               │
     │                │                  │  ├─ Permute    │               │
     │                │                  │  └─ Sign       │               │
     │                │                  │                │               │
     │                │  Encrypted data  │                │               │
     │                │◄─────────────────│                │               │
     │                │                  │                │               │
     │                │  POST /api/vault │                │               │
     │                │─────────────────────────────────►│               │
     │                │                  │                │               │
     │                │                  │                │  INSERT INTO  │
     │                │                  │                │  vault_items  │
     │                │                  │                │──────────────►│
     │                │                  │                │               │
     │                │  { id, status }  │                │               │
     │                │◄─────────────────────────────────│               │
     │                │                  │                │               │
     │  Success       │                  │                │               │
     │◄───────────────│                  │                │               │
```

### 7.2 File Download and Decryption

```
┌──────────┐    ┌────────────┐    ┌───────────┐    ┌───────────┐    ┌──────────┐
│  User    │    │  Frontend  │    │  WASM     │    │  Backend  │    │Database  │
│  Browser │    │  (Next.js) │    │  Engine   │    │  (Node)   │    │(Postgres)│
└────┬─────┘    └─────┬──────┘    └─────┬─────┘    └─────┬─────┘    └────┬─────┘
     │                │                  │                │               │
     │  Click vault   │                  │                │               │
     │  item          │                  │                │               │
     │────────────────►│                 │                │               │
     │                │                  │                │               │
     │                │  GET /api/vault/ │                │               │
     │                │  {id}           │                │               │
     │                │─────────────────────────────────►│               │
     │                │                  │                │               │
     │                │                  │                │  SELECT *     │
     │                │                  │                │  FROM vault   │
     │                │                  │                │──────────────►│
     │                │                  │                │               │
     │                │  Vault item      │                │               │
     │                │  + fragment_map  │                │               │
     │                │◄─────────────────────────────────│               │
     │                │                  │                │               │
     │                │  Initialize WASM │                │               │
     │                │  (same key)     │                │               │
     │                │─────────────────►│                │               │
     │                │                  │                │               │
     │                │  decrypt(data,   │                │               │
     │                │   fragment_map)  │                │               │
     │                │─────────────────►│                │               │
     │                │                  │                │               │
     │                │                  │  ├─ Reverse    │               │
     │                │                  │  ├─ Verify     │               │
     │                │                  │  ├─ 10 layers  │               │
     │                │                  │  ├─ Reassemble │               │
     │                │                  │  └─ Reverse    │               │
     │                │                  │     amplify    │               │
     │                │                  │                │               │
     │                │  Plaintext       │                │               │
     │                │◄─────────────────│                │               │
     │                │                  │                │               │
     │  Download      │                  │                │               │
     │◄───────────────│                  │                │               │
```

---

## 8. Real-Time Visualization Data Flow

The entropy visualization system uses WebSocket connections to stream live entropy data during encryption operations.

```
┌─────────────────────────────────────────────────────────────────────┐
│                       REAL-TIME ENTROPY FLOW                         │
└─────────────────────────────────────────────────────────────────────┘

Encryption Operation (WASM)
    │
    │  Layer 0: Symbolic → entropy value 1
    │  Layer 1: Dynamic Encoding → entropy value 2
    │  Layer 2: Recursive Permutation → entropy value 3
    │  ...
    │  Layer 9: State-Lock → entropy value 10
    │
    ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Entropy Measurement Engine                                          │
│                                                                      │
│  For each layer output:                                              │
│    H(X) = -Σ p(b) * log2(p(b))                                      │
│                                                                      │
│  Output: { layer_id, entropy_value, timestamp, byte_distribution }   │
└──────────────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Backend EntropyVisualizationService                                 │
│                                                                      │
│  Receives entropy data via:                                          │
│    - WebSocket message: { type: "encryption_stream", data: ... }     │
│    - Internal hook from WASM bridge                                  │
│                                                                      │
│  Broadcasts to subscribed clients                                    │
└──────────────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Frontend EntropyVisualizer Component                                │
│                                                                      │
│  Renders:                                                            │
│    - Real-time entropy graph (H vs layers)                           │
│    - Byte distribution heatmap (256×1)                               │
│    - Entropy amplification animation                                 │
│    - Layer-by-layer transformation visualization                     │
│                                                                      │
│  Update rate: ~60fps                                                 │
│  Data format: JSON array of { layer, H, distribution }               │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 9. Security Boundaries and Trust Zones

### 9.1 Trust Zone Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                   PUBLIC ZONE                                  │    │
│  │  (Internet-facing, no trust)                                  │    │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐                    │    │
│  │  │  User    │  │  Client  │  │  CDN     │                    │    │
│  │  │  Browser │  │  App     │  │  (static)│                    │    │
│  │  └──────────┘  └──────────┘  └──────────┘                    │    │
│  └─────────────────────────┬────────────────────────────────────┘    │
│                            │                                         │
│                            ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                   DMZ ZONE                                     │    │
│  │  (Authenticated traffic, limited trust)                       │    │
│  │                                                               │    │
│  │  ┌────────────────────────────────────────────────────────┐   │    │
│  │  │  Nginx Reverse Proxy                                    │   │    │
│  │  │  - TLS termination                                      │   │    │
│  │  │  - Rate limiting                                        │   │    │
│  │  │  - Request validation                                   │   │    │
│  │  │  - WAF rules                                            │   │    │
│  │  └────────────────────────────────────────────────────────┘   │    │
│  └─────────────────────────┬────────────────────────────────────┘    │
│                            │                                         │
│                            ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                 APPLICATION ZONE                               │    │
│  │  (Service trust, encrypted internal communication)            │    │
│  │                                                               │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │    │
│  │  │  Backend API  │  │  WASM        │  │  Engine      │        │    │
│  │  │  (Node.js)    │  │  (in browser)│  │  (Rust lib)  │        │    │
│  │  └──────┬───────┘  └──────────────┘  └──────────────┘        │    │
│  └─────────┼────────────────────────────────────────────────────┘    │
│            │                                                         │
│            ▼                                                         │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                    DATA ZONE                                   │    │
│  │  (Encrypted storage, strict access control)                   │    │
│  │                                                               │    │
│  │  ┌──────────────┐  ┌──────────────┐                          │    │
│  │  │  PostgreSQL   │  │  Redis       │                          │    │
│  │  │  (encrypted)  │  │  (ephemeral) │                          │    │
│  │  └──────────────┘  └──────────────┘                          │    │
│  └──────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
```

### 9.2 Security Boundaries

| Boundary | From | To | Protection |
|----------|------|----|------------|
| **B1** | Public Internet | DMZ | TLS 1.3, WAF, DDoS protection |
| **B2** | DMZ | Application | Internal network, mTLS, API keys |
| **B3** | Application | Data | Encrypted connections, IAM roles |
| **B4** | Browser | WASM | Same-origin policy, CSP headers |
| **B5** | Client | Backend | Session tokens, CSRF tokens |

---

## 10. Deployment Architecture

### 10.1 Docker Deployment

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           DOCKER COMPOSE                                 │
│                                                                         │
│  ┌────────────────┐    ┌────────────────┐    ┌────────────────┐        │
│  │  nginx:1.25     │    │  snsx-frontend  │    │  snsx-backend   │        │
│  │  Alpine         │◄───►│  Node:20-alpine │◄───►│  Node:20-alpine │        │
│  │  Ports: 80/443 │    │  Next.js SPA    │    │  Express API    │        │
│  └────────────────┘    └────────────────┘    └───────┬──────────┘        │
│                                                        │                  │
│                                                        ▼                  │
│                                               ┌────────────────┐        │
│                                               │  snsx-postgres  │        │
│                                               │  PG 16 Alpine   │        │
│                                               │  Port: 5432     │        │
│                                               └────────────────┘        │
│                                               ┌────────────────┐        │
│                                               │  snsx-redis     │        │
│                                               │  Redis 7 Alpine │        │
│                                               │  Port: 6379     │        │
│                                               └────────────────┘        │
└─────────────────────────────────────────────────────────────────────────┘

Network: snsx-network (bridge)
Volumes: snsx-pgdata, snsx-redisdata
```

### 10.2 Environment Configuration

**Backend** (`config/`):
- `development.json` — Local development settings
- `production.json` — Production deployment settings

**Key environment variables**:
```
BACKEND_PORT=8443
BACKEND_HOST=0.0.0.0
DATABASE_URL=postgresql://snsx:${POSTGRES_PASSWORD}@snsx-postgres:5432/snsx_vault
REDIS_URL=redis://:${REDIS_PASSWORD}@snsx-redis:6379
NODE_ENV=production
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=100
CORS_ORIGIN=https://app.snsx.local
```

---

## 11. Scaling Considerations

### 11.1 Horizontal Scaling

| Component | Scaling Strategy | Session Affinity |
|-----------|-----------------|------------------|
| Frontend | Stateless, CDN-cacheable | None |
| Backend | Multiple instances behind load balancer | Redis session store |
| Engine | WASM runs client-side; Rust lib per instance | Key-based sharding |
| PostgreSQL | Read replicas, connection pooling | None |
| Redis | Cluster mode for session distribution | Required for sessions |

### 11.2 Performance Bottlenecks

| Bottleneck | Limit | Mitigation |
|------------|-------|------------|
| Engine throughput | ~45 MB/s (single core) | Rayon parallel fragment processing |
| Fragment map size | ~4 GB max data | Chunked processing for larger data |
| Memory (encryption) | ~8× plaintext size | Streaming for files > 100 MB |
| WebSocket connections | ~10k per node | Horizontal scaling |
| Database I/O | Vault item metadata | Read replicas, caching |

### 11.3 Resource Estimates

| Deployment Scale | Users | Data Volume | Instances | Memory | Storage |
|-----------------|-------|-------------|-----------|--------|---------|
| Development | 1-10 | < 1 GB | 2-3 | 2 GB each | 10 GB |
| Small Production | 100-1000 | < 100 GB | 4-6 | 4 GB each | 100 GB |
| Medium Production | 1000-10000 | < 1 TB | 8-12 | 8 GB each | 1 TB |
| Large Production | 10000+ | > 1 TB | 16+ | 16 GB each | Multi-TB |

---

## Appendix A: Configuration Reference

**Engine Configuration** (`SnsxConfig`):
```rust
pub struct SnsxConfig {
    pub layer_count: u8,           // Default: 10
    pub fragment_size: usize,      // Default: 4096
    pub permutation_rounds: u32,   // Default: 32
    pub entropy_amplification: u8, // Default: 12
    pub memory_bound: bool,        // Default: false
    pub time_dependent: bool,      // Default: true
    pub hardware_bind: bool,       // Default: false
}
```

**Database Connection Pool**:
```
Min Pool: 2
Max Pool: 20
Idle Timeout: 30000ms
Connection Timeout: 5000ms
```

---

*SNSX Encryption v1.0.0 — System Architecture Document*  
*Copyright 2024 SNSX Encryption. All Rights Reserved.*
