# SNSX Encryption Engine v1.0.0

> **Notice**: This is a public **architectural model** of the SNSX Encryption system. Source in this repository is comment-stripped and obfuscated; secrets and compiled artifacts are excluded. It is not published for direct reuse or production deployment. See the root [README](../README.md) and [LICENSE](../LICENSE).

**Next-Generation Sovereign Cryptographic Infrastructure**

SNSX Encryption is a fully proprietary, military-grade experimental cryptographic ecosystem built completely from scratch. It features a custom 10-layer multi-dimensional encryption engine with quantum-inspired permutation architecture, recursive entropy amplification, and self-mutating encryption layers — entirely independent of SHA-256, AES, RSA, ECC, or any existing cryptographic standards.

---

## Quick Start

```bash
# One command to run the entire system:
./snsx-up.sh

# Or using Docker:
./snsx-up.sh docker
```

That's it. The script installs dependencies, starts the backend API on port **8443** and the frontend on port **3000**.

---

## Prerequisites

| Tool    | Required For          | Install                                      |
|---------|----------------------|----------------------------------------------|
| Node.js | Frontend & Backend    | `brew install node` or [nodejs.org](https://nodejs.org) |
| Docker  | Full deployment       | [docker.com](https://docker.com)             |
| Rust    | Core engine (WASM)   | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh` |

*The system runs in JS mock mode without Rust — all features work, only native WASM acceleration is skipped.*

---

## Usage

### Development Mode (default)
```bash
./snsx-up.sh               # Starts both frontend + backend
./snsx-up.sh backend       # Backend API only
./snsx-up.sh frontend      # Frontend only
```

### Docker Deployment
```bash
./snsx-up.sh docker
```

### Build & Clean
```bash
./snsx-up.sh build         # Build all production artifacts
./snsx-up.sh clean         # Remove all dependencies
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   SNSX Encryption System                      │
├─────────────────────┬───────────────────┬────────────────────┤
│   Frontend (3000)   │  Backend (8443)   │  Core Engine       │
│  ┌───────────────┐  │ ┌──────────────┐  │ ┌──────────────┐  │
│  │ Next.js 14    │  │ │ Express API  │  │ │ Rust Engine  │  │
│  │ React 18      │◄─►│ │ WebSocket    │◄─►│ │ WASM Bridge  │  │
│  │ Three.js      │  │ │ Session Mgmt │  │ │ 10 Layers    │  │
│  │ TailwindCSS   │  │ │ Audit Log    │  │ │ Hashing      │  │
│  │ Recharts      │  │ │ Rate Limit   │  │ │ Permutation  │  │
│  └───────────────┘  │ └──────┬───────┘  │ └──────────────┘  │
│                      │        │           │                   │
│                      │  ┌─────▼──────┐   │                   │
│                      │  │ PostgreSQL │   │                   │
│                      │  │ / SQLite   │   │                   │
│                      │  └────────────┘   │                   │
└──────────────────────┴───────────────────┴───────────────────┘
```

---

## 10-Layer Encryption Stack

| Layer | Name                       | Operation                       |
|-------|----------------------------|---------------------------------|
| 0     | Symbolic Transformation    | Non-linear byte substitution    |
| 1     | Dynamic Encoding           | Variable-length encoding        |
| 2     | Recursive Permutation      | Depth-dependent byte scrambling |
| 3     | Data Fragmentation         | Key-driven interleaving         |
| 4     | Entropy Reshaping          | Entropy amplification/distribution |
| 5     | Matrix Mutation            | Row/column matrix scrambling    |
| 6     | Bit Displacement           | Intra-byte bit permutation      |
| 7     | Memory State Obfuscation   | State-dependent transformation  |
| 8     | Context-Dependent Scrambling| Data-context driven swapping   |
| 9     | Recursive State-Lock       | Final state-lock encryption     |

---

## API Endpoints

| Method | Path                | Description                  |
|--------|---------------------|------------------------------|
| GET    | `/api/health`       | System health check          |
| POST   | `/api/auth/challenge`| Authentication challenge     |
| POST   | `/api/encrypt`      | Encrypt data/file            |
| POST   | `/api/decrypt`      | Decrypt data/file            |
| POST   | `/api/hash`         | Compute SNSX hash            |
| POST   | `/api/verify`       | Verify integrity             |
| GET    | `/api/vault/items`  | List vault items             |
| POST   | `/api/vault/store`  | Store encrypted item         |
| GET    | `/api/admin/metrics`| System metrics               |
| GET    | `/api/admin/layers` | Layer status                 |

---

## Security Properties

- **No identifiable ciphertext patterns** — encrypted output has no start/end signatures
- **Randomized output** — identical inputs produce different ciphertexts
- **Multi-phase verification** — integrity tokens validated across all layers
- **Ephemeral memory** — automatic wiping of sensitive data from RAM
- **Anti-timing-attack** — constant-time comparison for all verification operations
- **Zero-knowledge sessions** — no plaintext key material stored server-side

---

## Project Structure

```
snsx-encryption/
├── snsx-up.sh                 # Master orchestration script
├── docker-compose.yml         # Docker deployment
├── engine/                    # Core cryptographic engine (Rust)
│   └── src/                   # 10 modules: hashing, layers, permutation etc.
├── backend/                   # Node.js API server
│   └── src/                   # Routes, middleware, services
├── frontend/                  # Next.js web application
│   └── src/                   # Components, pages, styles
├── wasm/                      # WebAssembly bridge
├── database/                  # PostgreSQL migrations + SQLite
├── docker/                    # Dockerfiles + nginx config
├── docs/                      # Whitepaper, architecture, API docs
│   ├── whitepaper.md          # Full cryptographic specification
│   ├── architecture.md        # System architecture documentation
│   ├── api.md                 # Complete API reference
│   ├── threat-model.md        # Security threat analysis
│   ├── mathematical-concepts.md # Mathematical foundations
│   └── developer-guide.md     # Development guide
└── config/                    # Environment configurations
```

---

## License

SNSX Encryption — Proprietary. All rights reserved.

**WARNING:** This is an experimental cryptographic system. It has not undergone formal cryptographic audit. Do not use for classified or life-critical systems without independent security review.
