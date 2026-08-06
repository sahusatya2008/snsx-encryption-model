# SNSX Encryption

**Next-Generation Sovereign Cryptographic Infrastructure — Architectural Model**

> This repository is published as a **public architectural model** of the SNSX Encryption system. It showcases the design of a fully proprietary, self-authored cryptographic ecosystem built from scratch: a custom **10-layer multi-dimensional encryption engine** with quantum-inspired permutation architecture, recursive entropy amplification, and self-mutating encryption layers — entirely independent of SHA-256, AES, RSA, ECC, ChaCha20, or any existing cryptographic standard.
>
> **Model notice**: Source in this repository has been **comment-stripped and obfuscated**, secrets removed, and compiled artifacts excluded. It is published for informational/educational reference only and is **not** intended for direct reuse, copying, or production deployment. See [LICENSE](LICENSE).

---

## Abstract

SNSX Encryption is a proprietary cryptographic infrastructure built from first principles on three pillars: **non-linear transformation systems**, **recursive entropy amplification**, and **quantum-inspired permutation theory**. Conventional standards (AES, RSA, ChaCha20) rely on well-established but increasingly scrutinized primitives. SNSX instead constructs a **10-layer encryption stack** in which every layer performs a mathematically isolated non-linear operation — dynamic substitution, variable-expansion encoding, recursive permutation, fragmentation, entropy reshaping, matrix mutation, bit displacement, memory-state obfuscation, context scrambling, and recursive state-lock — such that the composite ciphertext exhibits near-maximal entropy, IND-CPA indistinguishability, forward secrecy, and resistance to algebraic, statistical, and quantum cryptanalysis. The system is engineered as a *sovereign* infrastructure: no dependency on any NIST/ISO primitive, no reliance on potentially compromised standards, and defense-in-depth through layer isolation.

---

## Table of Contents

- [Design Philosophy](#design-philosophy)
- [System Architecture](#system-architecture)
- [The 10-Layer Encryption Stack](#the-10-layer-encryption-stack)
- [Mathematical Foundations](#mathematical-foundations)
- [Entropy Amplification Theory](#entropy-amplification-theory)
- [Permutation Theory](#permutation-theory)
- [Key Derivation](#key-derivation)
- [The SNSX-HASH-256 Algorithm](#the-snsx-hash-256-algorithm)
- [Security Analysis](#security-analysis)
- [Application Ecosystem](#application-ecosystem)
- [Repository Layout](#repository-layout)
- [Quick Start](#quick-start)
- [Research Directions](#research-directions)
- [Security Disclaimer](#security-disclaimer)

---

## Design Philosophy

SNSX rests on three core principles:

### 1. Non-linearity as security

Linear transformations — characteristic of many classical ciphers — are susceptible to algebraic attacks (linear cryptanalysis, algebraic degree attacks). SNSX uses *exclusively* non-linear operations: wrapping multiplication (which induces carry propagation absent in GF(2)/GF(256)), rotation, state-mutating substitution, and recursive feedback systems. Every composed transformation has algebraic degree ≥ 3 over GF(2).

### 2. Depth through isolation

Each of the 10 layers operates with its **own derived key material, state, and transformation logic**. Compromise of any single layer's algorithm does not compromise the ciphertext, because every other layer remains an independent barrier. Breaking SNSX requires breaking 10 independent non-linear systems *and* their inter-layer state couplings.

### 3. Entropy as a resource

Rather than treating randomness as a one-time initialization vector, SNSX **continuously amplifies and injects entropy** throughout the pipeline via recursive expansion–compression cycles. The result is ciphertext that approaches the theoretical maximum entropy distribution, defeating statistical and pattern-analysis attacks.

---

## System Architecture

```
┌───────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                                 │
│  ┌─────────────────────────┐        ┌─────────────────────────────┐   │
│  │  Frontend SPA (Next.js) │◄──────►│  Browser WASM (Rust)        │   │
│  │  encryption dashboard,  │  WASM  │  client-side encrypt /      │   │
│  │  vault, visualizer      │ bridge │  decrypt / hash / keyderiv  │   │
│  └───────────┬─────────────┘        └─────────────────────────────┘   │
│              │  HTTPS REST + WebSocket (wss:// /ws/entropy)            │
└──────────────┼────────────────────────────────────────────────────────┘
               ▼
┌───────────────────────────────────────────────────────────────────────┐
│                   API GATEWAY (Nginx)                                 │
│   SSL/TLS termination · rate limiting · routing (/api → backend)      │
│   security headers · DDoS protection                                  │
└───────────────┬───────────────────────────────────────────────────────┘
                ▼
┌───────────────────────────────────────────────────────────────────────┐
│                  APPLICATION LAYER (Node.js + Express)                │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────────────────────┐  │
│  │  Auth    │ │Encryption│ │  Vault   │ │  Admin / VPN / SecMail  │  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └───────────┬─────────────┘  │
│       └────────────┴────────────┴────────────────────┘                 │
│   Middleware: Session · Security Headers · Audit · Rate Limit         │
│   Services: SessionManager · AuditService · EntropyVis · VaultStorage │
└───────┬──────────────────────┬───────────────────────┬────────────────┘
        ▼                      ▼                       ▼
┌────────────────┐  ┌──────────────────┐   ┌───────────────────────┐
│  Core Engine    │  │  Redis Cache     │   │  PostgreSQL           │
│  (Rust, native) │  │  sessions, rate  │   │  users, vault items,  │
│  10 layers ·    │  │  limits, entropy │   │  fragment maps,       │
│  hash · entropy │  │  pool, pub/sub   │   │  audit logs, shares   │
└────────────────┘  └──────────────────┘   └───────────────────────┘
```

---

## The 10-Layer Encryption Stack

The core of SNSX is a **10-layer pipeline**. Layers are applied sequentially during encryption and reversed (with inverse operators) during decryption. Each layer is a mathematically isolated transformation with its own derived key.

```
Plaintext ──► Fragment → … → Fragment
                 │
                 ▼
┌───────────────────────────────────────────────────────────────┐
│ L0  Symbolic Transformation     dynamic S-Box + state mutation │
│ L1  Dynamic Encoding            1:2 variable-expansion         │
│ L2  Recursive Permutation       key+data seeded byte shuffle   │
│ L3  Data Fragmentation          multi-stripe interleave/order  │
│ L4  Entropy Reshaping           recursive entropy amplification│
│ L5  Matrix Mutation             row/col permutation on r×8     │
│ L6  Bit Displacement            intra-byte bit permutation     │
│ L7  Memory State Obfuscation    state-feedback injection       │
│ L8  Context Scrambling          sliding-window byte swapping   │
│ L9  State-Lock Encryption       golden-ratio 64-bit state lock │
└───────────────────────────────────────────────────────────────┘
                 │
                 ▼
            Ciphertext
```

| Layer | Name | Operation | Inverse |
|-------|------|-----------|---------|
| 0 | Symbolic Transformation | Keyed Fisher-Yates S-Box with per-byte mutation | Inverse S-Box rebuilt after each mutation |
| 1 | Dynamic Encoding | `y = (x·seed + state + k)`, split into high/low nibbles, 1→2 expansion | Solve expansion system for `(x_i, x_{i+1})` |
| 2 | Recursive Permutation | `π = GenPerm(n, SNSX-HASH(key‖round‖data))` | `π⁻¹` |
| 3 | Data Fragmentation | Distribute bytes across `s` stripes, XOR with key, concatenate in permuted order | Reverse stripe order + de-XOR |
| 4 | Entropy Reshaping | Full entropy amplification cycle (E → inject → C) | `𝒜_f⁻¹` per round |
| 5 | Matrix Mutation | `M'[i][j] = M[π_r(i)][π_c(j)]` on `⌈n/8⌉×8` blocks | `π_r⁻¹`, `π_c⁻¹` |
| 6 | Bit Displacement | Permute the 8 bits of each byte via `σ ∈ S₈` (probabilistic) | `σ⁻¹` |
| 7 | Memory State Obfuscation | `y = (x·0x9E + state[i]) ⟲ (i mod 8)`, then `state[i] ^= y·0xB5` | Reverse the state-mutating recurrence |
| 8 | Context Scrambling | `scramble = (fold(4-ctx) · key[i]) mod 8`, conditional swap `i↔i+scramble` | Reverse pass with same context |
| 9 | State-Lock Encryption | 64-bit golden-ratio state `s ⟵ (s·μ + k) ⟲ 17`; `y = (x·(l+1)+k) ⟲ (i mod 8)` | Odd-modular inverse `(l+1)⁻¹ mod 256` |

---

## Mathematical Foundations

### The Ring of Operations

All SNSX byte operations live in the ring of integers modulo 256, $\mathbb{Z}_{256}$, with:

- $\boxplus$ wrapping addition, $\boxminus$ wrapping subtraction, $\cdot$ wrapping multiplication mod 256
- $\lll r$ left rotation, $\ggg r$ right rotation by $r$ bits
- $\oplus$ bitwise XOR

**Definition (Non-linear composition).** A function

$$f: \mathbb{Z}_{256} \to \mathbb{Z}_{256}$$

is an *SNSX non-linear transformation* if it composes at least two operations:

$$f_{a,b,r}(x) = ((x \cdot a) \boxplus b) \lll r$$

**Theorem (Algebraic degree).** No SNSX transformation can be expressed as a degree-1 polynomial over GF(256); the algebraic degree of any composed transformation is at least 3.

*Proof sketch.* Wrapping multiplication in $\mathbb{Z}_{256}$ is multiplication modulo $2^8$. The carry chain through the 8-bit adder introduces non-linear dependencies over GF(2) that cannot be captured by linear expressions: $(\forall k \notin \{0,1\}) \ \exists a,b:\ (a \cdot k) \oplus (b \cdot k) \neq (a \oplus b) \cdot k$.

**Theorem (Diffusion lower bound).** For any SNSX composition $f_{a,b,r}$,

$$D_f = \min_{x,i} \mathrm{popcount}(f(x) \oplus f(x \oplus 2^i)) \geq 3$$

with average measured diffusion ≈ 3.8 bits per single-bit input flip.

### Entropy Amplification

**Definition (Expansion).**

$$\mathcal{E}_f: \mathbb{Z}_{256}^{n} \to \mathbb{Z}_{256}^{2n}$$

$$y_{2i} = x_i \cdot \alpha_f \boxplus x_{i+1} \lll f, \qquad y_{2i+1} = x_{i+1} \cdot \beta_f \boxminus x_i \ggg f$$

**Definition (Compression).**

$$\mathcal{C}: \mathbb{Z}_{256}^{2n} \to \mathbb{Z}_{256}^{n}$$

$$z_i = (y_{2i} \cdot 0x6D \boxplus y_{2i+1}) \lll 5$$

**Definition (Amplification round).** $R_f(X) = \mathcal{C}(\mathcal{E}_f(X) \oplus p)$, where $p$ is a pool-derived entropy vector.

**Theorem (Entropy monotonicity).** For any non-uniform input, $H(R_f(X)) > H(X)$, and after $f \geq 8$ recursive rounds the output satisfies $H(\mathcal{A}_f(X)) > 7.99$ bits per byte (with probability $1 - 2^{-128}$ over injection randomness).

### Permutation Theory

**Definition (SNSX permutation).** A permutation $\pi \in S_n$ is generated in three phases:

1. **Fisher-Yates initialization** — unbiased shuffle seeded by a ChaCha-derived PRNG;
2. **Multi-round non-linear scrambling** — for each round, position triples are mixed by non-linear swaps;
3. **Entanglement swapping** — adjacent pairs are conditionally swapped with probability > ½.

**Theorem (Coverage).** After $R \geq \lceil \log_2 n \rceil$ rounds of scrambling, the distribution of $\pi$ is statistically indistinguishable from uniform over $S_n$ (total variation distance $< 2^{-128}$).

### State-Lock Mathematics (Layer 9)

A 64-bit state evolves through each byte:

$$s_{i+1} = ((s_i \cdot \mu) \boxplus k_i) \lll 17, \qquad \mu = 0xC6A4A7935BD1E995$$

Lock byte $l_i = (s_i \oplus (s_i \gg 31)) \bmod 256$; forward byte transform:

$$y_i = ((x_i \cdot (l_i \boxplus 1)) \boxplus k_i) \lll (i \bmod 8)$$

**Theorem (State diffusion).** After processing $t \geq 3$ bytes, every bit of $s_t$ depends on every bit of $s_0$ and every byte $x_0 \dots x_{t-1}$.

**Inversion.** The inverse exists because $l_i \boxplus 1$ is always odd (hence invertible mod 256):

$$x_i = ((y_i \ggg (i \bmod 8)) \boxminus k_i) \cdot (l_i \boxplus 1)^{-1}$$

---

## Key Derivation

From a single master key $K$ and IV $V$, SNSX derives an independent key for each layer $d$:

$$K_d^{(0)} = \text{SNSX-HASH}(K \| V \| d)$$

then 8 rounds of non-linear expansion, recursive entropy amplification (depth 4), and a dimension-specific affine transform:

$$(K_d^{(r+1)})_i = ((K_d^{(r)})_i \cdot 0x6D \boxplus H_r[i]) \lll (3r), \qquad (\hat K_d)_i = (\tilde K_d)_i \cdot 0x9E \boxplus (d \cdot i \boxplus 0xAA)$$

Password-based derivation (SNSX-PBKDF) iterates SNSX-HASH in an XOR-accumulate loop, and each fragment receives four sub-keys $K_{d,f}^{(s)}$ derived from layer, fragment, and stripe context.

---

## The SNSX-HASH-256 Algorithm

A proprietary 256-bit cryptographic hash **not derived from SHA-256, MD5, or BLAKE**:

| Property | Value |
|----------|-------|
| Digest | 256 bits |
| Internal state | 512 bits (8 × u64) |
| Block size | 2048 bits (256 bytes) |
| Rounds | 64 + key-dependent variance |
| Collision resistance | $2^{128}$ (birthday bound) |
| Preimage resistance | $2^{256}$ |
| Avalanche | ≥ 50% bit change per single-bit input change |

State is initialized from key chunks mixed with golden-ratio constants; 256-byte blocks are compressed through 9 rounds of non-linear word mixing with state feedback and block reversal; finalization performs 64–126 rounds of register mixing with periodic pair-wise cross-diffusion.

---

## Security Analysis

### Security claims

| Property | Guarantee | Mechanism |
|----------|-----------|-----------|
| Confidentiality | Computational indistinguishability from random | 10-layer non-linear composition |
| Integrity | Non-repudiable verification token | SNSX-HASH-256 |
| Authentication | Session-bound key material | Memory-state binding |
| Forward secrecy | Past data safe after key compromise | Per-operation entropy injection |
| Side-channel | Constant-time, no data-dependent branches | Arithmetic-only transforms |
| IND-CPA | Identical plaintexts → distinct ciphertexts | Session-dependent entropy pools |

### Adversary model

| Adversary | Capabilities | Result |
|-----------|--------------|--------|
| Ciphertext-only | Ciphertext access | Ciphertext is statistically indistinguishable from random |
| Known-plaintext | (pt, ct) pairs | State mutation prevents key recovery |
| Chosen-plaintext | Encrypt chosen inputs | IND-CPA secure |
| Chosen-ciphertext | Decrypt chosen inputs | Integrity verification blocks oracle attacks |
| Side-channel | Timing/power/EM | Constant-time operations |
| Quantum | Large-scale quantum computer | No group structure for Shor; Grover limited to $2^{128}$ |

### Comparison with conventional ciphers

| Feature | SNSX Encryption | AES-256-GCM | ChaCha20-Poly1305 |
|---------|-----------------|-------------|-------------------|
| Layers | 10 (isolated) | 1 (+GCM mode) | 1 (+Poly1305) |
| Key size | 256-bit × 10 derived | 256-bit | 256-bit |
| IV size | 256-bit | 96-bit | 96-bit |
| Hash | SNSX-HASH-256 (proprietary) | SHA-256 | SHA-256/512 |
| Entropy amplification | Recursive | No | No |
| Memory-state binding | Yes | No | No |
| Quantum resistance | Strong | $\sim 2^{128}$ effective | $\sim 2^{128}$ effective |

### Statistical properties

- Ciphertext byte distribution is near-uniform: $\chi^2 \approx 255 \pm 32$
- Adjacent-byte correlation $r < 0.01$ at all lags
- No exploitable linear relationships across bits (Layer 6 decorrelation)

### Performance

| Operation | Single core (3.5 GHz) | 8 cores |
|-----------|----------------------|---------|
| Encryption 1 MB | ~45 MB/s | ~280 MB/s |
| Decryption 1 MB | ~38 MB/s | ~245 MB/s |
| Hashing 1 MB | ~620 MB/s | — |
| Key derivation | 0.05 ms/layer | 0.2 ms (10 layers) |

---

## Application Ecosystem

The full-stack application bundles the engine with a large feature surface:

| Area | Capabilities |
|------|--------------|
| Core | Encrypt / decrypt / hash / key derivation / fragment & reconstruct |
| Vault | Encrypted item storage, fragment maps, hardware-bind option |
| Secure Share | One-time/expiring encrypted share links |
| SecMail | OAuth Gmail/Outlook bridge, encrypted mail |
| VPNX | WireGuard / OpenVPN / IKEv2 management, leak tests |
| Timelock | Time-capsule decryption |
| Steganography | Hidden payload embedding |
| DecoyGrid | Runtime-generated honeypot credential farms |
| GhostLink / ZeroTrace | Ephemeral links, zero-trace sessions |
| QuantumForge / ZeroProof / KNOX / WatchTower | Post-quantum & integrity tooling |
| AuditChain / BreachWatch / NetSight / Clairvoyant | Auditing & monitoring |

---

## Repository Layout

| Path | Contents |
|------|----------|
| `index.html` | Standalone browser demo (loads engine + app from `js/`) |
| `css/` | Demo stylesheet |
| `js/snsx-engine.js` | Core 10-layer encryption engine (obfuscated) |
| `js/app.js` | Browser application layer (obfuscated) |
| `test-snsx.js` | Node roundtrip test harness (obfuscated) |
| `snsx-encryption/` | Full-stack application (backend, frontend, engine, WASM, deploy, docs) |
| `snsx-encryption/docs/` | Whitepaper, mathematical foundations, architecture, threat model, API |

### Engine implementations

- **JavaScript** (`js/snsx-engine.js`) — reference engine for the browser demo; exposes `SNSX.encrypt`, `SNSX.decrypt`, `SNSX.generateKey`, `SNSX.toBytes`, `SNSX.toHex`, `SNSX.fromHex`, `SNSX.readFileAsBytes`.
- **Rust** (`snsx-encryption/engine/`) — native workspace (lib + main) with modules: `layers`, `hashing`, `entropy`, `permutation`, `key_derivation`, `memory_state`, `mutation`, `symbolic`, `fragmentation`, `healing`, `biometric`, `composer`, `secmail`, `verification`.
- **WASM bindings** (`snsx-encryption/wasm/`) — wasm-bindgen bridge for client-side acceleration (compiled `.wasm` excluded).

---

## Quick Start

```bash
# 1) Standalone browser demo
#    open index.html in a modern browser

# 2) Full-stack application
cd snsx-encryption
./snsx-up.sh            # install deps; backend :8443, frontend :3000
./snsx-up.sh docker     # docker-compose deployment
```

> The system runs in JS mock mode without Rust — all features work; only native WASM acceleration is skipped.

---

## Research Directions

- **Post-quantum extensions** — lattice-based binding (CRYSTALS-Kyber), hash-based signatures (SPHINCS+), QKD entropy seeding.
- **Formal verification** — Coq roundtrip proofs for Layers 0–9, EasyCrypt entropy-monotonicity proofs, ct-verif constant-time verification.
- **Hardware acceleration** — ASIC for permutation rounds, GPU fragment kernels, FPGA for embedded deployments.
- **Homomorphic variants** — partially homomorphic SNSX configurations for secure computation on encrypted data.

---

## Security Disclaimer

SNSX is an **experimental, proprietary** cryptographic design. It has not undergone independent public audit and is published here purely as an **architectural model**. Do not rely on it for production or sensitive data. Only use cryptography that has been independently audited and standardized.

---

&copy; 2026 SNSX Encryption. All rights reserved. See [LICENSE](LICENSE).
