# SNSX Encryption — Developer Guide

**Version**: 1.0.0  
**Last Updated**: July 2024

---

## Table of Contents

1. Getting Started
2. Project Structure
3. Development Setup
4. Building and Testing
5. Contributing Guidelines
6. Code Style Guide
7. Architecture Decision Records
8. Performance Optimization Guide

---

## 1. Getting Started

### 1.1 Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Rust | ≥ 1.75 | Core engine compilation |
| Node.js | ≥ 20 LTS | Backend and frontend |
| npm | ≥ 10 | Package management |
| PostgreSQL | ≥ 16 (optional) | Database for full stack |
| Redis | ≥ 7 (optional) | Session caching |
| wasm-pack | ≥ 0.12 | WASM compilation |
| Docker | ≥ 24 (optional) | Containerized deployment |

### 1.2 Quick Start

```bash
# Clone the repository
git clone <repository-url>
cd snsx-encryption

# Install dependencies
npm install
cd engine && cargo build --release && cd ..
cd frontend && npm install && cd ..
cd backend && npm install && cd ..

# Build WASM bridge
cd wasm && wasm-pack build --target web && cd ..

# Start development environment
npm run dev
```

### 1.3 First Encryption

```javascript
// JavaScript (browser with WASM)
const engine = new SnsxWasmEngine();
const key = new TextEncoder().encode("my-256-bit-master-key-material-here-1234");
engine.initialize(key, 10, 4096);

const plaintext = new TextEncoder().encode("Hello, SNSX!");
const encrypted = engine.encrypt(plaintext);

// Decrypt
const decrypted = engine.decrypt(encrypted, fragmentMapJson);
console.log(new TextDecoder().decode(decrypted)); // "Hello, SNSX!"
```

```rust
// Rust (native)
use snsx_core::*;

let config = SnsxConfig::default();
let key = b"SNSX_MASTER_KEY_2024_ULTRA_SECURE";
let plaintext = b"Hello, SNSX!";

let mut ctx = snsx_initialize(config, key).unwrap();
let encrypted = snsx_encrypt(&mut ctx, plaintext).unwrap();

let mut ctx2 = snsx_initialize(SnsxConfig::default(), key).unwrap();
let decrypted = snsx_decrypt(&mut ctx2, &encrypted).unwrap();
assert_eq!(decrypted, plaintext);
```

---

## 2. Project Structure

```
snsx-encryption/
├── engine/                          # Core cryptographic engine (Rust)
│   ├── Cargo.toml                   # Rust package definition
│   └── src/
│       ├── lib.rs                   # Engine entry, encrypt/decrypt orchestration
│       ├── hashing/mod.rs           # SNSX-HASH-256 proprietary hash
│       ├── layers/mod.rs            # 10-layer encryption stack
│       ├── permutation/mod.rs       # Permutation generation algorithms
│       ├── entropy/mod.rs           # Entropy pool, amplification, measurement
│       ├── fragmentation/mod.rs     # Data fragment and reassemble
│       ├── mutation/mod.rs          # Dynamic byte mutation
│       ├── verification/mod.rs      # Integrity tokens and verification
│       ├── key_derivation/mod.rs    # Multi-dimensional key derivation
│       ├── memory_state/mod.rs      # Runtime memory state management
│       └── symbolic/mod.rs          # Symbolic transformation tables
│
├── backend/                         # Express API server (Node.js/TypeScript)
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                 # Server entry, middleware, WebSocket
│       ├── routes/
│       │   ├── auth.ts              # Challenge-response authentication
│       │   ├── encryption.ts        # Encrypt/decrypt/hash/verify endpoints
│       │   ├── vault.ts             # Vault item CRUD
│       │   ├── admin.ts             # Admin operations
│       │   └── health.ts            # Health check endpoints
│       ├── middleware/
│       │   ├── session.ts           # Session management
│       │   ├── security.ts          # Security headers
│       │   └── audit.ts             # Operation auditing
│       └── services/
│           ├── session.ts           # Session manager
│           ├── audit.ts             # Audit service
│           └── entropy-visualization.ts  # WebSocket entropy broadcast
│
├── frontend/                        # Next.js SPA (TypeScript/React)
│   ├── package.json
│   ├── next.config.js
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── src/
│       ├── app/
│       │   ├── layout.tsx           # Root layout
│       │   └── page.tsx             # Home page with loading screen
│       ├── components/
│       │   ├── layout/
│       │   │   └── EncryptionDashboard.tsx
│       │   ├── encryption/
│       │   │   ├── EncryptionPanel.tsx
│       │   │   └── FileDropZone.tsx
│       │   ├── visualization/
│       │   │   └── EntropyVisualizer.tsx
│       │   ├── vault/
│       │   │   └── VaultPanel.tsx
│       │   ├── admin/
│       │   │   └── AdminPanel.tsx
│       │   └── ui/
│       │       ├── LoadingScreen.tsx
│       │       └── ThreeBackground.tsx
│       └── styles/
│           └── globals.css
│
├── wasm/                            # WebAssembly bridge (Rust → WASM)
│   ├── package.json
│   └── src/
│       └── lib.rs                   # WASM-exposed engine functions
│
├── database/                        # Database schema and migrations
│   ├── migrations/
│   │   ├── 001_initial.sql          # Core tables
│   │   └── 002_offline.sql          # Offline extensions
│   └── seeds/
│       └── 001_admin_user.sql       # Admin seed data
│
├── docker/                          # Containerization
│   ├── Dockerfile.engine            # Engine build image
│   ├── Dockerfile.backend           # Backend runtime image
│   ├── Dockerfile.frontend          # Frontend runtime image
│   └── nginx.conf                   # Reverse proxy config
│
├── scripts/                         # Build and deployment scripts
│   ├── build.sh                     # Full build pipeline
│   ├── dev.sh                       # Development environment
│   └── deploy.sh                    # Production deployment
│
├── config/                          # Environment configuration
│   ├── development.json
│   └── production.json
│
├── docs/                            # Documentation
│   ├── whitepaper.md                # Cryptographic whitepaper
│   ├── architecture.md              # System architecture
│   ├── api.md                       # API reference
│   ├── threat-model.md              # Security threat model
│   ├── mathematical-concepts.md     # Mathematical foundations
│   └── developer-guide.md           # This guide
│
├── docker-compose.yml               # Full stack deployment
├── package.json                     # Root workspace scripts
└── .env.example                     # Environment variables template
```

---

## 3. Development Setup

### 3.1 Environment Configuration

Copy `.env.example` to `.env` and configure:

```bash
# Backend
BACKEND_PORT=8443
BACKEND_HOST=0.0.0.0

# Database
DATABASE_URL=postgresql://snsx:${POSTGRES_PASSWORD}@localhost:5432/snsx_vault

# Redis
REDIS_URL=redis://:${REDIS_PASSWORD}@localhost:6379

# CORS
CORS_ORIGIN=http://localhost:3000

# Rate Limiting
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=100

# Environment
NODE_ENV=development
```

### 3.2 Local Database Setup

```bash
# Start PostgreSQL and Redis via Docker
docker-compose up -d snsx-postgres snsx-redis

# Or use local installations:
# createdb snsx_vault
# psql -d snsx_vault -f database/migrations/001_initial.sql
```

### 3.3 Development Servers

```bash
# Start all services (frontend + backend concurrently)
npm run dev

# Or start individually:
npm run dev:frontend   # Next.js on port 3000
npm run dev:backend    # Express on port 8443

# Build engine (WASM)
npm run build:engine   # cargo build --target wasm32-unknown-unknown
npm run build:wasm     # wasm-pack build --target web
```

### 3.4 Hot Reloading

- **Frontend**: Next.js Fast Refresh (automatic)
- **Backend**: `ts-node-dev` with file watching
- **Engine**: Manual rebuild required (`cargo build`)

---

## 4. Building and Testing

### 4.1 Build Commands

```bash
# Full build pipeline
npm run build

# Individual builds
npm run build:engine       # Rust engine (native)
npm run build:wasm         # WASM bridge
npm run build:frontend     # Next.js production build
npm run build:backend      # TypeScript compilation

# Docker builds
docker build -f docker/Dockerfile.engine -t snsx-engine .
docker build -f docker/Dockerfile.backend -t snsx-backend .
docker build -f docker/Dockerfile.frontend -t snsx-frontend .
```

### 4.2 Testing

```bash
# Rust engine tests
cd engine && cargo test && cd ..

# Backend tests
cd backend && npm test && cd ..

# Frontend tests
cd frontend && npm test && cd ..

# Run all tests
npm test:engine && npm test:backend && npm test:frontend
```

### 4.3 Benchmarking

```bash
cd engine
cargo bench
# Results in target/criterion/report/index.html
```

### 4.4 Linting and Formatting

```bash
# Rust
cd engine && cargo clippy && cargo fmt --check && cd ..

# TypeScript/JavaScript
cd backend && npm run lint && cd ..
cd frontend && npm run lint && cd ..

# Format check
npm run format
```

---

## 5. Contributing Guidelines

### 5.1 Development Workflow

1. **Fork** the repository
2. **Create a feature branch**: `git checkout -b feature/your-feature`
3. **Make changes** following code style guidelines
4. **Write tests** for new functionality
5. **Run tests** to ensure nothing is broken
6. **Submit a pull request** with detailed description

### 5.2 Commit Message Convention

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Types**:
- `feat` — New feature
- `fix` — Bug fix
- `perf` — Performance improvement
- `refactor` — Code refactoring
- `test` — Test addition/modification
- `docs` — Documentation
- `security` — Security fix
- `chore` — Maintenance

**Scopes**:
- `engine` — Core cryptographic engine
- `backend` — API server
- `frontend` — Web application
- `wasm` — WebAssembly bridge
- `db` — Database migrations
- `docs` — Documentation
- `config` — Configuration

**Examples**:
```
feat(engine): add recursive entropy amplification depth parameter
fix(backend): constant-time comparison in token verification
perf(engine): parallelize fragment processing with rayon
docs(engine): add mathematical proofs for entropy monotonicity
```

### 5.3 Pull Request Process

1. Ensure all tests pass
2. Update documentation if API or behavior changes
3. Add or update tests for new functionality
4. Request review from at least one maintainer
5. Squash commits before merge

### 5.4 Security Vulnerabilities

**Do not** open public issues for security vulnerabilities. Email security@snsx.local instead.

---

## 6. Code Style Guide

### 6.1 Rust

- **Formatting**: `rustfmt` with default settings
- **Linting**: `clippy` with `#![deny(clippy::all)]`
- **Naming**: `snake_case` for functions/variables, `PascalCase` for types/traits
- **Error handling**: Use `SnsxResult<T>` and `SnsxError` enum
- **Documentation**: All public items must have doc comments (`///`)
- **Unsafe**: Minimize `unsafe` blocks; document safety invariants
- **Imports**: Standard library → External crates → Internal modules (blank line separated)

```rust
// Good
use std::collections::VecDeque;

use serde::{Deserialize, Serialize};

use crate::hashing::SnsxHasher;
use crate::SnsxResult;

/// Process data through the symbolic transformation layer.
pub fn process(data: &[u8], key: &[u8]) -> SnsxResult<Vec<u8>> {
    // ...
}
```

### 6.2 TypeScript

- **Formatting**: Prettier with default settings
- **Linting**: ESLint with TypeScript rules
- **Naming**: `camelCase` for variables/functions, `PascalCase` for types/interfaces
- **Types**: Prefer `interface` over `type` for object shapes
- **Null handling**: Use `??` and optional chaining; avoid `null`
- **Async**: Use `async/await` over raw promises

```typescript
// Good
interface EncryptionConfig {
  layerCount: number;
  fragmentSize: number;
  permutationRounds: number;
  entropyAmplification: number;
}

async function encryptData(
  plaintext: Buffer,
  config: EncryptionConfig
): Promise<EncryptedPayload> {
  // ...
}
```

### 6.3 General Principles

- **No commented-out code** — delete it
- **No magic numbers** — use named constants
- **Functions do one thing** — single responsibility
- **Test names describe behavior**: `test_encrypt_decrypt_roundtrip`
- **Keep modules focused** — one module, one concern

---

## 7. Architecture Decision Records

### ADR-001: Rust as Core Engine Language

**Status**: Accepted  
**Context**: Need for high-performance, memory-safe cryptographic primitives with WASM compatibility.  
**Decision**: Use Rust for all cryptographic operations.  
**Consequences**: 
- Memory safety without garbage collection
- Direct WASM compilation via `wasm-bindgen`
- Higher initial development cost vs. C/C++ for crypto
- Access to excellent testing infrastructure (`cargo test`, `proptest`)

### ADR-002: 10-Layer Isolated Architecture

**Status**: Accepted  
**Context**: Need for defense-in-depth against cryptanalytic attacks.  
**Decision**: Implement 10 mathematically isolated encryption layers.  
**Consequences**:
- Each layer uses independent key material
- Compromise of one layer does not compromise others
- Higher computational overhead (~10× single-pass)
- Modular design allows individual layer testing

### ADR-003: Proprietary Hashing (Non-SHA)

**Status**: Accepted  
**Context**: Dependency on NIST-standardized algorithms introduces systemic risk.  
**Decision**: Develop proprietary SNSX-HASH-256 algorithm.  
**Consequences**:
- No reliance on potentially compromised standards
- Requires extensive internal testing and validation
- Non-standard algorithm may face adoption resistance
- Mathematical properties require ongoing research

### ADR-004: Client-Side Key Material

**Status**: Accepted  
**Context**: Keys must never transit the network to maintain zero-knowledge architecture.  
**Decision**: Key material is loaded client-side only, never sent to backend.  
**Consequences**:
- Backend never has access to plaintext keys
- Server-side encryption requires different pattern (envelope encryption)
- WASM bridge must be trusted for client-side crypto
- Session tokens used for API authentication instead

### ADR-005: WebSocket for Real-Time Visualization

**Status**: Accepted  
**Context**: Need to stream entropy visualization data without polling.  
**Decision**: Use WebSocket at `/ws/entropy` for real-time entropy data.  
**Consequences**:
- Persistent connections required (scaling consideration)
- Pub/sub pattern for broadcasting to multiple subscribers
- Binary message format considered but JSON chosen for compatibility

### ADR-006: Node.js/Express Backend

**Status**: Accepted  
**Context**: Need for rapid API development with WebSocket support and existing ecosystem.  
**Decision**: Use Node.js with Express for backend API.  
**Consequences**:
- Fast development cycle with TypeScript
- npm ecosystem for middleware (helmet, cors, rate-limit)
- Single-threaded event loop sufficient for control-plane operations
- CPU-intensive crypto operations offloaded to Rust/WASM

### ADR-007: PostgreSQL + Redis Dual Storage

**Status**: Accepted  
**Context**: Need for persistent encrypted storage with fast session management.  
**Decision**: PostgreSQL for persistent data, Redis for ephemeral sessions/cache.  
**Consequences**:
- ACID compliance for vault item management
- Fast session TTL management via Redis
- Two data stores increase operational complexity
- Migration scripts for schema versioning

---

## 8. Performance Optimization Guide

### 8.1 Engine Optimization

#### Parallel Fragment Processing

The encryption pipeline processes fragments sequentially by default. For large data, enable Rayon parallel processing:

```rust
// In Cargo.toml — rayon already included
// [dependencies]
// rayon = "1.7"

// In lib.rs — parallel fragment processing
use rayon::prelude::*;

let encrypted_fragments: Vec<Vec<u8>> = fragments
    .par_iter()
    .enumerate()
    .map(|(i, fragment)| {
        let mut data = fragment.clone();
        let layer_seq = fragment_map[i].layer_sequence.clone();
        
        for layer_id in 0..context.config.layer_count {
            let layer = layers::get_layer(layer_id, &layer_states);
            data = layer.process(&data, &derived_keys[layer_id], &layer_seq)?;
        }
        
        Ok(data)
    })
    .collect::<SnsxResult<Vec<_>>>()?;
```

**Performance gain**: ~6× speedup on 8-core systems.

#### Buffer Reuse

Avoid repeated allocations by reusing buffers:

```rust
// Good: pre-allocate
let mut result = Vec::with_capacity(data.len());
result.resize(data.len(), 0);

// Bad: repeated push
let mut result = Vec::new();
for byte in data {
    result.push(transform(byte));
}
```

#### Layer Configuration Tuning

| Use Case | Layer Count | Fragment Size | Entropy Factor | Permutation Rounds |
|----------|-------------|---------------|----------------|-------------------|
| Maximum security | 10 | 4096 | 12 | 32 |
| Balanced | 8 | 8192 | 8 | 16 |
| Performance | 4 | 16384 | 4 | 8 |
| High throughput | 2 | 65536 | 2 | 4 |

#### Avoid Expensive Operations in Hot Paths

- **S-Box inverse rebuild** (Layer 0): Rebuild inverse only when needed, cache if possible
- **Hash recomputation**: Cache hash outputs where inputs are deterministic
- **Permutation generation**: Deterministic permutations can be precomputed for known sizes

### 8.2 Backend Optimization

#### Connection Pooling

```typescript
// Good: with pooling
import { Pool } from 'pg';
const pool = new Pool({
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
});

// Bad: new connection per request
const client = new Client();
```

#### Response Compression

Enabled by default with `compression` middleware (level 9).

#### Streaming for Large Files

For files > 100 MB, use streaming rather than buffering:

```typescript
// Backend: stream chunks
router.post('/encrypt/stream', (req, res) => {
    const stream = req.pipe(encryptionTransform);
    stream.pipe(res);
});
```

### 8.3 Frontend Optimization

#### WASM Loading

Load WASM module asynchronously with preloading:

```typescript
// Pre-load WASM module
const enginePromise = import('@snsx/wasm').then(m => new m.SnsxWasmEngine());

// Use when needed
const engine = await enginePromise;
```

#### Debounce Visualization Updates

```typescript
// Limit visualization updates to ~30fps
const throttledUpdate = throttle((data) => {
    updateEntropyGraph(data);
}, 33); // ~30fps
```

#### Memory Management

Large files should be processed in chunks to avoid browser memory limits:

```typescript
const CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB chunks

async function encryptLargeFile(file: File, engine: SnsxWasmEngine) {
    const chunks = [];
    for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
        const chunk = file.slice(offset, offset + CHUNK_SIZE);
        const buffer = await chunk.arrayBuffer();
        const encrypted = engine.encrypt(new Uint8Array(buffer));
        chunks.push(encrypted);
        
        // Allow garbage collection
        buffer = null;
    }
    return concatenateChunks(chunks);
}
```

### 8.4 Database Optimization

#### Indexing

All queries should leverage the defined indexes:
- `idx_snsx_vault_user` for user vault queries
- `idx_snsx_sessions_expires` for session cleanup
- `idx_snsx_audit_created` for audit time-range queries

#### Query Patterns

```sql
-- Good: uses index
SELECT * FROM snsx_vault_items 
WHERE user_id = $1 
ORDER BY created_at DESC 
LIMIT 20;

-- Bad: full table scan
SELECT * FROM snsx_vault_items 
WHERE metadata->>'tag' = 'important';
```

### 8.5 Profiling Tools

```bash
# Rust engine profiling
cargo build --release
perf record ./target/release/snsx-bench
perf report

# Flamegraphs
cargo flamegraph --bin snsx-bench

# Backend profiling
node --prof backend/dist/index.js
node --prof-process isolate-*.log > processed.txt

# Frontend profiling
# Chrome DevTools → Performance tab
# React DevTools Profiler
```

---

## Appendix A: Common Development Tasks

### Adding a New Layer

1. Create layer processor in `engine/src/layers/mod.rs`
2. Implement `LayerProcessor` trait (process + reverse)
3. Add mapping in `get_layer()` function
4. Add roundtrip test
5. Update documentation

### Adding a New API Endpoint

1. Create handler in appropriate `backend/src/routes/*.ts`
2. Add route in `backend/src/index.ts`
3. Add middleware if needed
4. Add error code to error reference
5. Update API documentation

### Running the Full Test Suite

```bash
# Engine
cd engine && cargo test && cd ..

# Backend
cd backend && npm test && cd ..

# Frontend
cd frontend && npm test && cd ..

# Integration
docker-compose up -d
npm run test:integration
```

---

## Appendix B: Useful Commands

```bash
# Watch engine tests
cargo watch -x test

# Check WASM size
wasm-pack build --target web --release
ls -lh pkg/snsx_wasm_bg.wasm
twiggy top pkg/snsx_wasm_bg.wasm

# Database migrations
psql -d snsx_vault -f database/migrations/001_initial.sql

# Clean build artifacts
cargo clean
rm -rf frontend/.next backend/dist

# Security audit
cd engine && cargo audit && cd ..
cd backend && npm audit && cd ..
cd frontend && npm audit && cd ..
```

---

*SNSX Encryption v1.0.0 — Developer Guide*  
*Copyright 2024 SNSX Encryption. All Rights Reserved.*
