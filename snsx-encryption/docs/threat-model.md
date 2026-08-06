# SNSX Encryption — Threat Model

**Document Version**: 1.0.0  
**Classification**: Confidential  
**Last Updated**: July 2024  
**Review Cycle**: Quarterly

---

## Table of Contents

1. Asset Classification
2. Trust Boundaries
3. Threat Agents and Capabilities
4. Attack Surface Analysis
5. Mitigation Strategies
6. Residual Risk Assessment
7. Security Assumptions

---

## 1. Asset Classification

### 1.1 Asset Inventory

| Asset ID | Asset | Classification | Description |
|----------|-------|---------------|-------------|
| A-001 | Master Key Material | **Critical** | 256-bit key material used for all encryption operations |
| A-002 | Derived Layer Keys | **Critical** | 10 per-session keys derived from master key |
| A-003 | Plaintext Data | **Critical** | User data before encryption or after decryption |
| A-004 | Ciphertext | **Sensitive** | Encrypted output stored in vault |
| A-005 | Entropy Pool State | **High** | Randomness state used for permutation and IV generation |
| A-006 | Memory State | **High** | Runtime state vector mutated during operations |
| A-007 | Session Tokens | **High** | Authentication tokens granting API access |
| A-008 | User Credentials | **Critical** | User passwords and password hashes |
| A-009 | Audit Logs | **Medium** | Operational audit trail |
| A-010 | Encryption Configuration | **Low** | Layer count, fragment size, etc. |
| A-011 | Fragment Map | **High** | Permutation order and fragment layout |
| A-012 | Verification Token | **Medium** | Integrity verification token |

### 1.2 Asset Valuation

| Classification | Impact (Confidentiality) | Impact (Integrity) | Impact (Availability) |
|---------------|--------------------------|---------------------|----------------------|
| **Critical** | Severe: Systemic compromise of all encryption | Severe: Undetectable data tampering | High: System inoperable |
| **High** | High: Partial key material disclosure | High: Limited data corruption | Moderate: Degraded operation |
| **Medium** | Moderate: Metadata exposure | Moderate: Log tampering | Low: Minor disruption |
| **Low** | Low: Configuration disclosure | Low: Non-critical data | Low: Cosmetic issues |

---

## 2. Trust Boundaries

### 2.1 Trust Zone Definitions

```
Zone 0: UNTRUSTED (Internet)
  │
  │ Boundary B0: TLS Termination
  ▼
Zone 1: DMZ (Limited Trust)
  │
  │ Boundary B1: Internal Network
  ▼
Zone 2: APPLICATION (Service Trust)
  │
  │ Boundary B2: Database Authentication
  ▼
Zone 3: DATA (Strict Access)
```

### 2.2 Trust Boundary Map

| Boundary ID | Name | From Zone | To Zone | Trust Level | Protection Mechanism |
|-------------|------|-----------|---------|-------------|---------------------|
| B0 | Internet Edge | 0 (Untrusted) | 1 (DMZ) | None | TLS 1.3, WAF, DDoS mitigation |
| B1 | API Gateway | 1 (DMZ) | 2 (Application) | Authenticated | Session tokens, rate limiting |
| B2 | Service Internal | 2 (Application) | 2 (Application) | Service-to-Service | mTLS (optional), network isolation |
| B3 | Database Access | 2 (Application) | 3 (Data) | Authenticated & Authorized | Database credentials, IAM roles |
| B4 | Cache Access | 2 (Application) | 3 (Data) | Authenticated | Redis password, network ACLs |
| B5 | Client Application | 0 (Untrusted) | 2 (Application) | Session | WebSocket with session binding |
| B6 | WASM Execution | 0 (Untrusted) | 0 (Browser) | Sandboxed | Browser same-origin policy |

### 2.3 Data Flow Across Boundaries

| Flow | Source | Dest | Data Types | Boundary | Protection |
|------|--------|------|------------|----------|------------|
| User authentication | Client (Zone 0) | Auth service (Zone 2) | Credentials, tokens | B0, B1 | TLS, challenge-response |
| Encrypt operation | WASM (Zone 0) | Backend (Zone 2) | Ciphertext, metadata | B1, B5 | Session auth, HTTPS |
| Key material loading | Client (Zone 0) | WASM (Zone 0) | Key material | — | In-browser only, no network transit |
| Vault storage | Backend (Zone 2) | DB (Zone 3) | Ciphertext, fragment map | B3 | DB encryption at rest, TLS |
| Session management | Backend (Zone 2) | Redis (Zone 3) | Session data | B4 | Redis password, in-memory only |

---

## 3. Threat Agents and Capabilities

### 3.1 Threat Agent Taxonomy

| Agent ID | Agent | Motivation | Skill Level | Resources | Access |
|----------|-------|------------|-------------|-----------|--------|
| T-001 | Casual Attacker | Curiosity, low-effort exploitation | Low | Commodity hardware, public tools | Internet |
| T-002 | Hacktivist | Political/message motivation | Medium | Botnets, commercial tools | Internet |
| T-003 | Cybercriminal | Financial gain | Medium-High | VPS, custom malware, darknet | Internet + phishing |
| T-004 | State-Sponsored Actor | Intelligence gathering, strategic advantage | Very High | Advanced persistent threat, zero-days | Internet + physical |
| T-005 | Insider (Malicious) | Personal gain, disgruntlement | High | Legitimate access | Internal network |
| T-006 | Insider (Accidental) | No malicious intent | Variable | N/A | Internal network |
| T-007 | Supply Chain Attacker | Insert backdoors, compromise supply | Very High | Advanced | Development pipeline |
| T-008 | Nation-State (Strategic) | Long-term strategic cryptanalytic break | Extreme | Academic, supercomputing, ASICs | Offline |

### 3.2 Agent Capability Matrix

| Capability | T-001 | T-002 | T-003 | T-004 | T-005 | T-006 | T-007 | T-008 |
|------------|-------|-------|-------|-------|-------|-------|-------|-------|
| Network scanning | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ |
| Web app exploitation | Limited | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ |
| Phishing/social engineering | — | ✓ | ✓ | ✓ | — | — | ✓ | — |
| Malware deployment | — | ✓ | ✓ | ✓ | — | — | ✓ | — |
| Protocol analysis | — | Limited | ✓ | ✓ | — | — | ✓ | ✓ |
| Cryptanalysis (classical) | — | — | — | ✓ | — | — | ✓ | ✓ |
| Cryptanalysis (quantum) | — | — | — | — | — | — | — | ✓ |
| Side-channel attacks | — | — | Limited | ✓ | ✓ | — | ✓ | ✓ |
| Physical access | — | — | — | ✓ | ✓ | — | — | — |
| Code review | — | — | — | ✓ | ✓ | — | ✓ | ✓ |
| Supply chain compromise | — | — | — | ✓ | — | — | ✓ | ✓ |

---

## 4. Attack Surface Analysis

### 4.1 Attack Surface Enumeration

#### External Attack Surface (Internet-facing)

| Entry Point | Protocol | Ports | Service | Attack Value |
|-------------|----------|-------|---------|--------------|
| API Gateway | HTTPS | 443 | Nginx | High |
| API Endpoints | HTTPS | 8443 | Express | Critical |
| WebSocket | WSS | 8443 | Express (ws) | High |
| Frontend | HTTPS | 3000 | Next.js | Medium |

#### Internal Attack Surface

| Entry Point | Protocol | Ports | Service | Attack Value |
|-------------|----------|-------|---------|--------------|
| PostgreSQL | TCP | 5432 | PostgreSQL | Critical |
| Redis | TCP | 6379 | Redis | High |
| Docker socket | Unix | — | Docker daemon | Critical |
| Internal APIs | HTTP | — | Service mesh | High |

### 4.2 Attack Vectors

#### Vector V-001: Brute Force Key Recovery

**Description**: Attacker attempts to recover the master key material by exhaustive search or dictionary attack.

**Target**: A-001 (Master Key Material)  
**Prerequisites**: Access to ciphertext and fragment map  
**Difficulty**: Extreme ($2^{256}$ search space)  
**Applicable Agents**: T-008

#### Vector V-002: Timing Side-Channel

**Description**: Attacker measures operation timing to infer key material or plaintext values.

**Target**: A-001, A-003  
**Prerequisites**: Ability to execute code in same execution environment or measure network latency precisely  
**Difficulty**: Very High (constant-time operations)  
**Applicable Agents**: T-004, T-005, T-008

#### Vector V-003: Memory Dump / Cold Boot

**Description**: Attacker extracts key material from memory after compromise.

**Target**: A-001, A-002, A-003  
**Prerequisites**: Physical access or kernel-level compromise  
**Difficulty**: High  
**Applicable Agents**: T-004, T-005

#### Vector V-004: Ciphertext-Only Statistical Analysis

**Description**: Attacker analyzes ciphertext for statistical patterns.

**Target**: A-004  
**Prerequisites**: Access to ciphertext  
**Difficulty**: Very High (ciphertext is near-uniform)  
**Applicable Agents**: T-004, T-008

#### Vector V-005: Chosen-Plaintext Attack

**Description**: Attacker encrypts chosen plaintexts to analyze ciphertext patterns.

**Target**: A-001, A-002  
**Prerequisites**: Access to encryption oracle  
**Difficulty**: High (IND-CPA secure)  
**Applicable Agents**: T-004, T-008

#### Vector V-006: Replay Attack

**Description**: Attacker captures and replays encrypted payloads.

**Target**: A-004, A-007  
**Prerequisites**: Network interception  
**Difficulty**: Low  
**Mitigation**: Temporal binding, session fingerprints

#### Vector V-007: Session Hijacking

**Description**: Attacker steals or forges session tokens.

**Target**: A-007  
**Prerequisites**: Network interception or XSS  
**Difficulty**: Medium  
**Applicable Agents**: T-003, T-004

#### Vector V-008: Supply Chain Compromise

**Description**: Attacker introduces backdoor into SNSX dependencies or build pipeline.

**Target**: A-001 through A-012 (systemic)  
**Prerequisites**: Compromise of npm, crates.io, or CI/CD  
**Difficulty**: Very High  
**Applicable Agents**: T-007, T-008

#### Vector V-009: Man-in-the-Middle (API)

**Description**: Attacker intercepts and modifies API traffic.

**Target**: A-003, A-004  
**Prerequisites**: Network position (compromised router, rogue CA)  
**Difficulty**: High (TLS 1.3, certificate pinning)  
**Applicable Agents**: T-004

#### Vector V-010: Quantum Cryptanalysis

**Description**: Attacker uses quantum computer to break mathematical foundations.

**Target**: A-001  
**Prerequisites**: Large-scale fault-tolerant quantum computer  
**Difficulty**: Extreme (no group structure for Shor, Grover limited to $2^{128}$)  
**Applicable Agents**: T-008

#### Vector V-011: WASM Memory Inspection

**Description**: Attacker inspects WASM linear memory to extract keys or plaintext.

**Target**: A-001, A-003  
**Prerequisites**: Ability to execute JavaScript in the same browser context  
**Difficulty**: Medium  
**Applicable Agents**: T-003, T-004

#### Vector V-012: Database Exfiltration

**Description**: Attacker gains unauthorized access to PostgreSQL database.

**Target**: A-004, A-011, A-012  
**Prerequisites**: SQL injection, compromised credentials, or network access  
**Difficulty**: Medium  
**Applicable Agents**: T-003, T-004, T-005

---

## 5. Mitigation Strategies

### 5.1 Cryptographic Mitigations

| Threat / Attack Vector | Mitigation | Implementation | Effectiveness |
|------------------------|------------|----------------|---------------|
| V-001: Brute force | 256-bit key space, multi-layer derivation | `engine/src/key_derivation/mod.rs` | Complete (computationally infeasible) |
| V-002: Timing side-channel | Constant-time arithmetic, no data-dependent branches | All `process()` and `reverse()` functions | Complete |
| V-004: Statistical analysis | Entropy amplification, uniform ciphertext distribution | `engine/src/entropy/mod.rs` | Complete |
| V-005: Chosen-plaintext | Dynamic IV, S-Box mutation, session binding | `engine/src/layers/mod.rs` | Complete |
| V-010: Quantum cryptanalysis | Non-linear permutations, no group structure | `engine/src/permutation/mod.rs` | Strong ($2^{128}$ effective) |

### 5.2 Infrastructure Mitigations

| Threat / Attack Vector | Mitigation | Implementation | Effectiveness |
|------------------------|------------|----------------|---------------|
| V-006: Replay attacks | Temporal binding in IV, session fingerprints | `engine/src/lib.rs:123-127` | Complete |
| V-007: Session hijacking | Secure session ID generation, HTTPS-only, short TTL | `backend/src/middleware/session.ts` | Strong |
| V-009: MITM | TLS 1.3, HSTS, certificate pinning | Nginx config, `backend/src/index.ts:38-49` | Strong |
| V-012: Database exfiltration | Encrypted connections, parameterized queries, IAM | Database migrations, backend services | Strong |

### 5.3 Operational Mitigations

| Threat / Attack Vector | Mitigation | Implementation | Effectiveness |
|------------------------|------------|----------------|---------------|
| V-003: Memory dump | Ephemeral key storage, secure wipe, memory state encryption | `engine/src/memory_state/mod.rs:181-192` | Strong |
| V-008: Supply chain | Dependency pinning, lockfiles, CI/CD integrity checks | `Cargo.lock`, `package-lock.json`, CI pipeline | Moderate |
| V-011: WASM inspection | No keys in WASM memory during idle, ephemeral usage pattern | Application-level guidance | Moderate |

### 5.4 Mitigation Detail: Key Protection

```
Key Protection Strategy
├── In Transit: Never transmitted over network
│   ├── Master key loaded client-side only
│   └── WASM bridge receives key via constructor, not API
├── At Rest: Never persisted
│   ├── Ephemeral memory only
│   ├── Wiped after operation (secure_wipe)
│   └── No key material in database
├── In Use:
│   ├── Memory state encryption for derived keys
│   ├── Multi-pass wipe on session end
│   └── Allocator zeroing
└── On Compromise:
    ├── Forward secrecy: past ciphertexts remain secure
    └── Session isolation: one session cannot decrypt another
```

### 5.5 Mitigation Detail: Side-Channel Hardening

```
Constant-Time Operations Checklist
✓ No data-dependent loop boundaries
✓ No secret-dependent memory accesses
✓ No conditional branches on secret data
✓ XOR-accumulate comparison (not short-circuit)
✓ Fixed iteration counts in all transformations
✓ Arithmetic operations only (no table lookups by secret index)
```

---

## 6. Residual Risk Assessment

### 6.1 Risk Matrix

| Risk ID | Threat | Likelihood | Impact | Risk Level | Residual Controls |
|---------|--------|------------|--------|------------|-------------------|
| R-001 | Weak key material chosen by user | Medium | Critical | **High** | Guidance in documentation, entropy strength meter in UI |
| R-002 | Compromised client machine | Medium | Critical | **High** | Client-side only keys, no key transmission |
| R-003 | Zero-day in Node.js/Express | Low | High | **Medium** | Regular patching, WAF, minimal attack surface |
| R-004 | Browser extension exfiltrating WASM memory | Low | High | **Medium** | CSP headers, same-origin policy |
| R-005 | Quantum computer breaking SHA-256 (if used) | Very Low | Medium | **Low** | SNSX uses proprietary hash, not SHA |
| R-006 | Academic cryptanalysis of SNSX algorithm | Very Low | Critical | **Medium** | Algorithm diversity, defense-in-depth |
| R-007 | Social engineering of administrators | Medium | High | **High** | MFA, audit trails, least privilege |
| R-008 | Physical server seizure | Low | Critical | **Medium** | Data encrypted at rest, keys ephemeral |
| R-009 | Vulnerable dependency introduced | Medium | High | **Medium** | Dependabot, regular audits |
| R-010 | Misconfiguration of deployment | Medium | Medium | **Medium** | Security scanning, IaC reviews |

### 6.2 Residual Risk Evaluation

**High Residual Risks** (require acceptance or additional controls):

1. **R-001 (Weak Keys)**: User may provide weak key material. The system has no control over user-chosen keys. Mitigation: entropy strength meter in the UI, minimum key length enforcement, and user education.

2. **R-007 (Social Engineering)**: Administrative accounts can bypass all cryptographic protections. Mitigation: MFA, hardware security keys, session auditing, and separation of duties.

**Medium Residual Risks** (monitored and mitigated to acceptable level):

3. **R-004 (Browser Extension)**: Malicious browser extensions could potentially read WASM memory. Mitigation: CSP headers, SNSX runs in isolated scope, sensitive data is ephemeral.

4. **R-006 (Cryptanalysis)**: As a proprietary algorithm, SNSX has not undergone the same level of public cryptanalysis as established standards. Mitigation: defense-in-depth with 10 layers, mathematical diversity, ongoing research.

### 6.3 Risk Acceptance Criteria

| Risk Level | Required Approval | Review Frequency | Action Required |
|------------|-------------------|------------------|-----------------|
| Low | Engineering lead | Annual | None |
| Medium | Security team | Quarterly | Document and monitor |
| High | CISO / Security director | Monthly | Active mitigation plan |
| Critical | Executive leadership | Continuous | Immediate remediation |

---

## 7. Security Assumptions

### 7.1 Foundational Assumptions

1. **ASM-01: Key source entropy** — The user-provided key material contains at least 256 bits of entropy. Weak keys (dictionary words, low-entropy phrases) reduce security proportionally.

2. **ASM-02: Execution environment integrity** — The runtime environment (browser, server, WASM VM) is free of hardware-level trojans and kernel-level rootkits. Persistent kernel compromise bypasses all user-space protections.

3. **ASM-03: Random number generator correctness** — The system entropy sources (ChaCha20-based CSPRNG) produce statistically random output. The implementation of `ChaChaRng` is assumed to be correct.

4. **ASM-04: No classical cryptanalysis of core algorithm** — No practical attack exists against the SNSX 10-layer stack. This is an unproven assumption pending formal cryptanalysis.

5. **ASM-05: Algorithm implementation correctness** — The Rust implementation of all cryptographic primitives is free of implementation bugs. Formal verification is ongoing.

6. **ASM-06: No quantum advantage for SNSX structure** — The non-linear permutation-based structure does not admit quantum speedups beyond Grover's algorithm.

### 7.2 Explicit Non-Assumptions

The following are **not** assumed and are therefore within scope:

- Network security (MITM is possible, mitigated by TLS)
- User opsec (user may save keys insecurely, mitigated by documentation)
- Browser security (XSS is possible, mitigated by CSP)
- Third-party library security (dependencies may have vulnerabilities, mitigated by auditing)

### 7.3 Assumption Verification Methods

| Assumption | Verification Method | Frequency |
|------------|-------------------|-----------|
| ASM-01 | Entropy measurement of key material upon input | Per operation |
| ASM-02 | Integrity measurement (planned) | Runtime |
| ASM-03 | Entropy pool statistical tests | CI pipeline |
| ASM-04 | Third-party cryptanalysis engagement | Annual |
| ASM-05 | Fuzz testing, formal verification | CI pipeline |
| ASM-06 | Academic monitoring of quantum cryptanalysis | Ongoing |

---

## Appendix A: Attack Tree — Key Recovery

```
Goal: Recover Master Key Material
├── 1.0 Brute Force
│   ├── 1.1 Exhaustive search (2^256 — INFEASIBLE)
│   ├── 1.2 Dictionary attack (user-dependent)
│   └── 1.3 Meet-in-the-middle (not applicable — non-linear derivation)
├── 2.0 Side-Channel
│   ├── 2.1 Timing (constant-time — blocked)
│   ├── 2.2 Power analysis (hardware-dependent)
│   ├── 2.3 Cache timing (no secret-dependent lookups — blocked)
│   └── 2.4 EM analysis (hardware-dependent)
├── 3.0 Memory Extraction
│   ├── 3.1 Cold boot (ephemeral — window limited)
│   ├── 3.2 Core dump (prevented by secure wipe)
│   └── 3.3 DMA attack (hardware-dependent protection)
├── 4.0 Cryptanalysis
│   ├── 4.1 Linear cryptanalysis (non-linear transformations — blocked)
│   ├── 4.2 Differential cryptanalysis (dynamic S-Box — blocked)
│   ├── 4.3 Algebraic attack (non-linear over Z_256 — blocked)
│   └── 4.4 Quantum (Grover — limited to 2^128)
└── 5.0 Implementation Attack
    ├── 5.1 WASM memory inspection (browser sandbox)
    ├── 5.2 API vulnerability (session required)
    └── 5.3 Dependency exploit (regular auditing)
```

## Appendix B: Security Assumptions Quick Reference

| ID | Assumption | Impact if Broken | Mitigation |
|----|------------|------------------|------------|
| ASM-01 | Key entropy ≥ 256 bits | Proportional key strength reduction | User education, entropy meter |
| ASM-02 | Runtime integrity | Complete compromise | Defense-in-depth limits blast radius |
| ASM-03 | RNG correctness | Predictable IVs, permutations | Multiple entropy sources |
| ASM-04 | No practical cryptanalysis | Layer-by-layer break | 10-layer defense-in-depth |
| ASM-05 | Implementation correctness | Algorithmic vulnerabilities | Testing, formal verification |
| ASM-06 | No quantum advantage | Reduced security | $2^{128}$ minimum even with Grover |

---

*SNSX Encryption v1.0.0 — Threat Model*  
*Copyright 2024 SNSX Encryption. All Rights Reserved.*
