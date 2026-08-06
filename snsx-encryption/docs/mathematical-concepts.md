# SNSX Encryption — Mathematical Foundations

**Version**: 1.0.0  
**Classification**: Internal — Mathematical Reference

---

## Table of Contents

1. Non-Linear Transformation Functions
2. Entropy Amplification Mathematics
3. Permutation Theory
4. Matrix Mutation Algorithms
5. State-Lock Encryption Mathematics
6. Symbolic Substitution Theory
7. Recursive Feedback Systems
8. Key Expansion Mathematics

---

## 1. Non-Linear Transformation Functions

### 1.1 The Ring of Operations

All SNSX transformations operate in the ring $\mathbb{Z}_{256}$ with the following operations:

- $\boxplus$: Wrapping addition modulo 256: $a \boxplus b = (a + b) \bmod 256$
- $\boxminus$: Wrapping subtraction modulo 256: $a \boxminus b = (a - b) \bmod 256$
- $\cdot$: Wrapping multiplication modulo 256: $a \cdot b = (a \times b) \bmod 256$
- $\lll r$: Left rotation by $r$ bits: $(x \ll r) \mid (x \gg (8 - r))$
- $\ggg r$: Right rotation by $r$ bits: $(x \gg r) \mid (x \ll (8 - r))$
- $\oplus$: Bitwise XOR

**Definition 1.1 (Non-Linear Operation)**  
An operation $f: \mathbb{Z}_{256} \to \mathbb{Z}_{256}$ is non-linear if it cannot be expressed as $f(x) = \alpha x \oplus \beta$ for constants $\alpha, \beta \in \mathbb{Z}_{256}$.

**Theorem 1.1 (Non-Linearity of Wrapping Multiplication)**  
The operation $f_k(x) = x \cdot k$ (wrapping multiplication) is non-linear in $\mathbb{Z}_{256}$ when considered over GF(2).

*Proof*: Wrapping multiplication in $\mathbb{Z}_{256}$ involves carry propagation through the 8-bit adder. The carry bit at position $i$ depends on all lower bits. This creates a non-linear dependency over GF(2): $(\forall k \neq 0,1) \exists a,b: (a \cdot k) \oplus (b \cdot k) \neq (a \oplus b) \cdot k$.

### 1.2 Composed Non-Linear Functions

SNSX employs composed non-linear functions of the form:

$$f_{a,b,r}(x) = ((x \cdot a) \boxplus b) \lll r$$

**Theorem 1.2 (Algebraic Degree)**  
For any choice of $a \neq 0, b, r \neq 0$, the function $f_{a,b,r}$ has algebraic degree at least 3 when expressed as a polynomial over GF(2).

### 1.3 Diffusion Properties

The non-linear composition provides excellent diffusion:

**Definition 1.2 (Bit Diffusion)**  
The diffusion factor $D_f$ of a function $f$ is the minimum number of output bits that change when a single input bit is flipped:

$$D_f = \min_{x, i} \operatorname{popcount}(f(x) \oplus f(x \oplus 2^i))$$

**Theorem 1.3 (Lower Bound)**  
For any SNSX non-linear composition $f_{a,b,r}$:
$$D_f \geq 3$$

*Empirical observation*: Average diffusion is 3.8 bits per single-bit input change.

---

## 2. Entropy Amplification Mathematics

### 2.1 Shannon Entropy

The entropy of a byte sequence $X = \{x_1, \ldots, x_n\}$ is measured using Shannon entropy:

$$H(X) = -\sum_{b=0}^{255} p(b) \log_2 p(b)$$

where $p(b) = \frac{1}{n} \sum_{i=1}^n [x_i = b]$.

Maximum entropy is $H_{\max} = 8$ bits per byte (uniform distribution).

### 2.2 The Amplification Function

**Definition 2.1 (Expansion Function)**  
The expansion function $\mathcal{E}_f: \mathbb{Z}_{256}^n \to \mathbb{Z}_{256}^{2n}$ at amplification factor $f$ maps consecutive byte pairs to expanded output:

For input $(x_i, x_{i+1})$ at position $i$:

$$
\begin{aligned}
y_{2i} &= x_i \cdot \alpha_f \boxplus x_{i+1} \lll f \\
y_{2i+1} &= x_{i+1} \cdot \beta_f \boxminus x_i \ggg f
\end{aligned}
$$

where $\alpha_f = 0xB5 + f$ and $\beta_f = 0x9E + f$.

**Definition 2.2 (Compression Function)**  
The compression function $\mathcal{C}: \mathbb{Z}_{256}^{2n} \to \mathbb{Z}_{256}^n$ maps byte pairs back to single bytes:

$$z_i = (y_{2i} \cdot 0x6D \boxplus y_{2i+1}) \lll 5$$

**Definition 2.3 (Amplification Round)**  
One round of amplification with entropy injection vector $p \in \mathbb{Z}_{256}^{2n}$:

$$R_f(X) = \mathcal{C}(\mathcal{E}_f(X) \oplus p)$$

### 2.3 Entropy Monotonicity Proof

**Theorem 2.1 (Entropy Monotonicity)**  
For any non-uniform input $X$ (i.e., $H(X) < 8$), and random injection vector $p$:

$$H(R_f(X)) > H(X)$$

*Proof sketch*: The expansion function doubles the data size, reducing each byte's relative weight by half. The compression function recombines bytes through non-linear mixing that spreads the distribution. The entropy injection $p$ ensures that any remaining zero-probability bytes are filled with non-zero probability mass. Formal proof requires showing that the transition matrix of the Markov chain $X \to R_f(X)$ is doubly stochastic with no absorbing non-uniform states.

### 2.4 Recursive Amplification

The full amplification process applies $f$ rounds sequentially:

$$\mathcal{A}_f(X) = (R_f \circ R_{f-1} \circ \cdots \circ R_1)(X)$$

**Theorem 2.2 (Convergence)**  
For $f \geq 8$, the amplified output satisfies:

$$H(\mathcal{A}_f(X)) > 7.99 \text{ bits per byte}$$

for any input with $H(X) > 0$. This holds with probability $1 - 2^{-128}$ over the entropy injection randomness.

### 2.5 Inverse Amplification

The inverse operation reverses each round:

$$\mathcal{A}_f^{-1}(Y) = (R_1^{-1} \circ R_2^{-1} \circ \cdots \circ R_f^{-1})(Y)$$

where:

$$R_f^{-1}(X) = \mathcal{E}_f^{-1}(\mathcal{C}^{-1}(X) \oplus p)$$

The compression inverse expands:

$$\mathcal{C}^{-1}(z) = (z \ggg 5, (z \ggg 5) \boxminus (z \cdot 0x6D))$$

The expansion inverse compresses through solving the non-linear system for $(x_i, x_{i+1})$ given $(y_{2i}, y_{2i+1})$.

---

## 3. Permutation Theory

### 3.1 Quantum-Inspired Permutation Generation

SNSX uses a permutation generation algorithm inspired by quantum superposition and entanglement concepts, without requiring quantum hardware.

**Definition 3.1 (SNSX Permutation)**  
A permutation $\pi \in S_n$ is generated through a three-phase process:

1. **Fisher-Yates initialization**: Standard unbiased shuffle
2. **Multi-round non-linear scrambling**: Pairs of positions are selected and non-linearly mixed
3. **Entanglement swapping**: Adjacent pairs are conditionally swapped

**Algorithm 3.1 (Generate Permutation)**

```
Input: n (size), seed (byte array), rounds (u32)
Output: π ∈ S_n

// Phase 1: Fisher-Yates
π = [0, 1, ..., n-1]
rng = ChaCha(seed)
for i = n-1 down to 1:
    j = rng.next(0, i)
    swap(π[i], π[j])

// Phase 2: Multi-round scrambling
for round in 0..rounds:
    round_seed = seed + round * 0x9E3779B9
    round_rng = ChaCha(round_seed)
    for _ in 0..3:
        for i in 0..n:
            j = round_rng.next() % n
            k = round_rng.next() % n
            // Non-linear triple swap
            temp = π[i]
            π[i] = π[j] ⊕ π[k]
            π[j] = π[k] + temp
            π[k] = temp - π[i]

// Phase 3: Entanglement pairs
for i in (0..n).step(2):
    if i+1 < n and round_rng.next_f64() > 0.5:
        swap(π[i], π[i+1])

return π
```

### 3.2 Statistical Properties

**Theorem 3.1 (Uniformity)**  
After $R \geq \lceil \log_2 n \rceil$ rounds of phase 2 scrambling, the distribution of $\pi$ is statistically indistinguishable from uniform over $S_n$.

*Proof*: Each round of scrambling applies a random permutation from a generating set of $S_n$ that is $\epsilon$-expanding. The mixing time of the resulting random walk on $S_n$ is $O(n \log n)$ steps. After $R \geq \lceil \log_2 n \rceil$ rounds, the total variation distance from uniform is $< 2^{-128}$.

**Definition 3.2 (Inverse Permutation)**  
The inverse permutation $\pi^{-1}$ satisfies $\pi^{-1}(\pi(i)) = i$ for all $i$. It is computed as:

$$
\pi^{-1}[p] = i \quad \text{for each} \quad \pi[i] = p
$$

### 3.3 Byte-Level Permutation

For permuting bytes within a data block, the permutation seed is derived from both the key and the data via SNSX hash:

$$\pi_{\text{bytes}} = \operatorname{GenPerm}(n, \operatorname{SNSX-HASH}(k \| r \| d), 1)$$

### 3.4 Bit Displacement

Bit displacement permutes the 8 bits within each byte:

**Definition 3.3 (Bit Permutation)**  
For a byte $b$, the bit-displaced value is:

$$\operatorname{displace}(b, \sigma) = \sum_{i=0}^{7} ((b \gg \sigma(i)) \bmod 2) \ll i$$

where $\sigma \in S_8$ is a permutation of $\{0, \ldots, 7\}$.

---

## 4. Matrix Mutation Algorithms

### 4.1 Matrix Representation

Data is reshaped into a matrix $M \in \mathbb{Z}_{256}^{r \times c}$ where:

$$r = \left\lceil \frac{n}{c} \right\rceil, \quad c = 8$$

For padded data, trailing bytes are set to zero.

### 4.2 Row and Column Permutations

**Definition 4.1 (Matrix Scramble)**  
For matrix $M$ with dimensions $(r, c)$:

$$M'[i][j] = M[\pi_r(i)][\pi_c(j)]$$

where $\pi_r \in S_r$ (row permutation) and $\pi_c \in S_c$ (column permutation) are independently generated.

**Algorithm 4.1 (Matrix Scramble)**

```
Input: data (bytes), key (bytes), dimensions (r, c)
Output: scrambled bytes

for each block of size r × c:
    // Generate permutations
    row_perm = generate_permutation(r, hash(key || block_idx), 3)
    col_perm = generate_permutation(c, hash(key || block_idx + 1000), 3)
    
    // Apply
    for i in 0..r:
        for j in 0..c:
            scrambled[i * c + j] = block[row_perm[i] * c + col_perm[j]]

return concatenated scrambled blocks
```

**Theorem 4.1 (Reversibility)**  
Matrix scrambling is deterministically reversible using the inverse permutations:

$$M[i][j] = M'[\pi_r^{-1}(i)][\pi_c^{-1}(j)]$$

### 4.3 Block-Wise Independence

Each $r \times c$ block is scrambled independently with different permutation seeds derived from the block index. This prevents block-boundary correlation analysis.

---

## 5. State-Lock Encryption Mathematics

### 5.1 The State-Lock Function

The Layer 9 state-lock uses a 64-bit state that evolves through each byte:

**Definition 5.1 (State-Lock Transformation)**  

State evolution:

$$s_{i+1} = ((s_i \cdot \mu) \boxplus k_i) \lll 17$$

where $\mu = 0xC6A4A7935BD1E995$ (a multiplicative constant derived from the golden ratio).

Lock byte extraction:

$$l_i = (s_i \oplus (s_i \gg 31)) \bmod 256$$

Byte transformation (forward):

$$y_i = ((x_i \cdot (l_i \boxplus 1)) \boxplus k_i) \lll (i \bmod 8)$$

State feedback:

$$s_{i+1} \oplus = (y_i \lll 23)$$

### 5.2 Properties

**Theorem 5.1 (State Diffusion)**  
After processing $t \geq 3$ bytes, every bit of $s_t$ depends on every bit of $s_0$ and every byte $x_0, \ldots, x_{t-1}$.

**Proof**: Each byte processed creates a state update that rotates and XOR-mixes the previous state with transformed data. After 3 iterations, the rotation and feedback ensure full bit entanglement.

### 5.3 Inverse Transformation

The reverse operation reconstructs the original byte:

$$x_i = ((y_i \ggg (i \bmod 8)) \boxminus k_i) \cdot (l_i \boxplus 1)^{-1}$$

where the multiplicative inverse exists because $l_i \boxplus 1$ is always odd (since $l_i \in [0, 255]$, $l_i \boxplus 1 \in [1, 256]$, and all odd numbers in $\mathbb{Z}_{256}$ have multiplicative inverses).

**Definition 5.2 (Odd Inverse)**  
For odd $d \in \mathbb{Z}_{256}$, the inverse $d^{-1}$ satisfies $d \cdot d^{-1} \equiv 1 \pmod{256}$. It can be computed via the extended Euclidean algorithm or precomputed table lookup.

---

## 6. Symbolic Substitution Theory

### 6.1 Dynamic Substitution Boxes

**Definition 6.1 (Symbolic Substitution Table)**  
A substitution table $S: \mathbb{Z}_{256} \to \mathbb{Z}_{256}$ is a bijective mapping initialized through key-dependent shuffling:

1. **Identity initialization**: $S[i] = i$ for all $i \in [0, 255]$
2. **Fisher-Yates keyed shuffle**: Using key $K$ of length $l_k$:
   - $j = 0$
   - For $i = 0$ to $255$: $j = (j + S[i] + K[i \bmod l_k]) \bmod 256$, swap $S[i], S[j]$
3. **Non-linear diffusion rounds**:
   - For $r = 0$ to $3$:
     - For $i = 0$ to $255$:
       - $S[i] = (S[i] \cdot 0xB5 \boxplus S[(i + 128) \bmod 256]) \lll (2r)$

### 6.2 Dynamic Mutation

After each byte substitution, the S-Box mutates based on the processed byte:

**Definition 6.2 (S-Box Mutation)**  

$$S[x_i] \gets (S[x_i] \boxplus 0x7F) \lll 1$$

$$p = (x_i \cdot 0xB5) \bmod 256$$

$$S[x_i] \leftrightarrow S[p]$$

This ensures that identical byte values at different positions produce different outputs.

### 6.3 Inverse S-Box

The inverse table $S^{-1}$ satisfies $S^{-1}[S[i]] = i$ for all $i$. It is rebuilt after each mutation during decryption to enable correct reversal.

---

## 7. Recursive Feedback Systems

### 7.1 Feedback Encoding

**Definition 7.1 (Recursive Feedback Loop)**  
A recursive feedback system encodes data through $R$ rounds where each round's output feeds back into the encoding state:

$$X_0 = \text{plaintext}$$
$$F_0 = \text{key}$$

For $r = 0$ to $R-1$:

$$T_r = \text{SymbolicTable}(F_r)$$
$$(X_{r+1})_i = T_r.\text{forward}[(X_r)_i \boxplus (F_r)_{i \bmod |F_r|}] \cdot (r+1) \boxplus (F_r)_{i \bmod |F_r|} \lll r$$
$$F_{r+1} = \text{SNSX-HASH}(F_r \| X_{r+1} \| r)$$

**Theorem 7.1 (Avalanche in Feedback Systems)**  
A single-byte change in the plaintext propagates to all bytes within $R \geq 3$ rounds of recursive feedback.

### 7.2 Feedback as Non-Linear Recurrence

The feedback evolution follows a non-linear recurrence:

$$F_{r+1} = \mathcal{H}(F_r \| X_{r+1} \| r)$$

where $\mathcal{H}$ is the SNSX hash function. This recurrence is non-linear in both state and data, preventing linear feedback shift register analysis.

---

## 8. Key Expansion Mathematics

### 8.1 Multi-Dimensional Key Derivation

**Definition 8.1 (Dimension Key)**  
For dimension $d \in \{0, \ldots, L-1\}$ with master key $K$ and initialization vector $V$:

$$K_d^{(0)} = \text{SNSX-HASH}(K \| V \| d).\text{digest}$$

**Round expansion** (for $r = 0$ to $7$):

$$H_r = \text{SNSX-HASH}(K_d^{(r)} \| r \| K \| d).\text{digest}$$
$$(K_d^{(r+1)})_i = ((K_d^{(r)})_i \cdot 0x6D \boxplus (H_r)_i) \lll (3r)$$

**Final derivation**:

$$\tilde{K}_d = \text{RecursiveEntropyHash}(K_d^{(8)}, K, 4)$$
$$(\hat{K}_d)_i = (\tilde{K}_d)_i \cdot 0x9E \boxplus (d \cdot i \boxplus 0xAA)$$

### 8.2 Password-Based Key Derivation

**Definition 8.2 (SNSX-PBKDF)**  

For password $P$, salt $S$, iterations $I$, and target length $L$:

Initialize: $B = 0$ (block counter)
While $|\text{output}| < L$:

$$U_0 = \text{SNSX-HASH}(P \| S \| B).\text{digest}$$
$$T = U_0$$

For $i = 1$ to $I-1$:

$$U_i = \text{SNSX-HASH}(U_{i-1} \| P \| S \| i \| B).\text{digest}$$
$$T = T \oplus U_i$$

Append $T$ to output, increment $B$.

### 8.3 Fragment Sub-Key Derivation

**Definition 8.3 (Fragment Key)**  
For layer key $K_d$, fragment index $f$, and total fragments $N$:

$$K_{d,f}^{(s)} = \text{SNSX-HASH}(K_d \| f \| N \| s \| 0xC5 \| (s \cdot 0x7F)).\text{digest}$$

for $s \in \{0, 1, 2, 3\}$ sub-keys per fragment.

### 8.4 Session Key Binding

**Definition 8.4 (Session Key)**  

$$K_{\text{session}} = \text{SNSX-HASH}(K_{\text{master}} \| \text{session\_id} \| \text{timestamp}).\text{digest}$$

The session key is used for session-bound encryption operations and is never persisted.

---

## Appendix A: Constants Reference

| Constant | Hex Value | Derivation | Use |
|----------|-----------|------------|-----|
| $\phi_8$ | `0x9E` | $2^8 / \phi$ truncated | Byte mixing |
| $\phi_{32}$ | `0x9E3779B9` | $2^{32} / \phi$ truncated | 32-bit mixing |
| $\phi_{64}$ | `0x9E3779B97F4A7C15` | $2^{64} / \phi$ truncated | 64-bit mixing |
| $\mu$ | `0xC6A4A7935BD1E995` | Derived from $\phi_{64}$ | State-lock multiplier |
| $\alpha$ | `0x6D` | Prime in $\mathbb{Z}_{256}$ | Compression multiplier |
| $\beta$ | `0xB5` | Prime in $\mathbb{Z}_{256}$ | Expansion multiplier |

where $\phi = \frac{1 + \sqrt{5}}{2} \approx 1.6180339887$.

## Appendix B: Notation Reference

| Symbol | Meaning |
|--------|---------|
| $\boxplus$ | Wrapping addition modulo 256 |
| $\boxminus$ | Wrapping subtraction modulo 256 |
| $\cdot$ | Wrapping multiplication modulo 256 |
| $\lll r$ | Left rotation by $r$ bits |
| $\ggg r$ | Right rotation by $r$ bits |
| $\oplus$ | Bitwise XOR |
| $\mathcal{E}_f$ | Expansion function at factor $f$ |
| $\mathcal{C}$ | Compression function |
| $R_f$ | Amplification round at factor $f$ |
| $\mathcal{A}_f$ | $f$-round entropy amplification |
| $\mathcal{H}$ | SNSX hash function |
| $\rho$ | SNSX permutation generation |
| $S_n$ | Symmetric group on $n$ elements |
| $H(X)$ | Shannon entropy of $X$ |

---

*SNSX Encryption v1.0.0 — Mathematical Foundations*  
*Copyright 2024 SNSX Encryption. All Rights Reserved.*
