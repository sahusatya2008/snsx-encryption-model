# SNSX Encryption

**Next-Generation Sovereign Cryptographic Infrastructure — Architectural Model**

This repository is published as a **public architectural model** of the SNSX Encryption system. It showcases the design of a fully proprietary, self-authored cryptographic ecosystem built from scratch: a custom 10-layer multi-dimensional encryption engine with quantum-inspired permutation architecture, recursive entropy amplification, and self-mutating encryption layers — independent of SHA-256, AES, RSA, ECC, or any existing cryptographic standard.

> **Notice**: This is a model reference only. Source in this repository has been **comment-stripped and obfuscated**, secrets have been removed, and compiled artifacts are excluded. The code is intentionally **not** published for direct reuse, copying, or production deployment.

---

## Repository Layout

| Path | Contents |
|------|----------|
| `index.html` | Standalone browser demo (loads the engine + app from `js/`) |
| `css/` | Demo stylesheet |
| `js/snsx-engine.js` | The core 10-layer encryption engine (obfuscated) |
| `js/app.js` | Browser application layer (obfuscated) |
| `test-snsx.js` | Node roundtrip test harness (obfuscated) |
| `snsx-encryption/` | Full-stack application: backend, frontend, engine, WASM bindings, deploy, docs |

---

## Feature Highlights

- **10-layer encryption pipeline** — permutation, diffusion, transformation, fragmentation, entropy amplification, symbolic encoding, self-mutation, verification, healing, and memory-state layers
- **Recursive entropy amplification** — key-derived entropy re-injected into the transform chain
- **Quantum-inspired permutation rounds** — deterministic pseudo-random permutation grid built from the session key
- **Self-mutating layers** — per-message layer parameter mutation
- **Fragment / reconstruct** — configurable fragment size across a variable number of fragments
- **Timelock, steganography, biometric binding, digital signing, secure chat, zero-trace sessions** and more

## Core Engine

The engine lives in two forms:

- **JavaScript** (`js/snsx-engine.js`) — the reference engine used by the browser demo. Exposes `SNSX.encrypt`, `SNSX.decrypt`, `SNSX.generateKey`, and byte helpers.
- **Rust** (`snsx-encryption/engine/`) — native implementation with WASM bindings (`snsx-encryption/wasm/`). Compiled artifacts are excluded.

## Full-Stack Application

| Component | Stack |
|-----------|-------|
| Frontend | Next.js / React / TypeScript, three.js, SWC, Tailwind |
| Backend | Node.js / Express / TypeScript |
| Native engine | Rust (Cargo workspace) + wasm-bindgen |
| Data | PostgreSQL, Redis, SQLite (offline mode) |
| Deploy | Docker Compose, Cloudflare Workers, WireGuard / OpenVPN / IKEv2 integration |

## Quick Start

```bash
# Standalone browser demo
# open index.html in a modern browser

# Full-stack app
cd snsx-encryption
./snsx-up.sh            # installs deps, starts backend (:8443) + frontend (:3000)
./snsx-up.sh docker     # docker-compose deployment
```

## Security Disclaimer

SNSX is an **experimental, proprietary** cryptographic design. It has not undergone independent public audit and is published here purely as an architectural model. Do not rely on it for production data. Only use cryptography that has been independently audited and standardized.

---

&copy; 2026 SNSX Encryption. All rights reserved. See [LICENSE](LICENSE).
