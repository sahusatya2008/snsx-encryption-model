

use std::collections::VecDeque;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SnsxHash {
    pub digest: Vec<u8>,
    pub state: [u64; 8],
    pub rounds: u32,
}

pub struct SnsxHasher {
    state: [u64; 8],
    buffer: VecDeque<u8>,
    processed: u64,
    rounds: u32,
    phase: u8,
}

impl SnsxHasher {
    
    pub fn new(key: &[u8]) -> Self {
        let mut state = [0u64; 8];

        for (i, chunk) in key.chunks(8).enumerate() {
            if i >= 8 { break; }
            let mut val = 0u64;
            for (j, &byte) in chunk.iter().enumerate() {
                val |= (byte as u64) << (j * 8);
            }
            
            let phi: u64 = 0x9E3779B97F4A7C15;
            state[i] = val.wrapping_mul(phi)
                .rotate_left(13)
                .wrapping_add(val ^ phi);
        }

        let constants: [u64; 8] = [
            0xC6A4A7935BD1E995, 0xF8D4A3B2C1E6F709,
            0xA5B7C3D1E9F20846, 0x1234567890ABCDEF,
            0xFEDCBA0987654321, 0xDEADBEEFCAFEBABE,
            0xBAADF00DABADCAFE, 0x1A2B3C4D5E6F7890,
        ];
        
        for i in 0..8 {
            state[i] ^= constants[i].rotate_left((i as u32 * 7) % 64);
        }
        
        let rounds = 64 + (key.len() as u32 % 32) * 2;
        
        Self {
            state,
            buffer: VecDeque::with_capacity(256),
            processed: 0,
            rounds,
            phase: 0,
        }
    }

    pub fn update(&mut self, data: &[u8]) {
        for &byte in data {
            self.buffer.push_back(byte);
            if self.buffer.len() >= 256 {
                self.compress_block();
            }
        }
    }

    pub fn finalize(mut self) -> SnsxHash {
        
        if !self.buffer.is_empty() {
            
            let padding_byte = 0x80 ^ (self.processed as u8 & 0xFF);
            self.buffer.push_back(padding_byte);
            
            while self.buffer.len() < 256 {
                
                let feedback = self.state[0]
                    .wrapping_add(self.state[3])
                    .rotate_left(17)
                    .wrapping_mul(0x9E3779B9);
                self.buffer.push_back((feedback & 0xFF) as u8);
            }
            self.compress_block();
        }

        for round in 0..self.rounds {
            let mix = round as u64;
            for i in 0..8 {
                let j = (i + 1) % 8;
                let k = (i + 3) % 8;

                self.state[i] = self.state[i]
                    .wrapping_add(self.state[j])
                    .rotate_left(13 + mix as u32 % 51)
                    .wrapping_mul(self.state[k].wrapping_add(mix));
                
                self.state[i] ^= self.state[j]
                    .rotate_right(7)
                    .wrapping_sub(self.state[k]);
            }

            if round % 4 == 0 {
                for pair in [(0,4), (1,5), (2,6), (3,7)] {
                    let (a, b) = pair;
                    let swap = self.state[a] ^ self.state[b];
                    self.state[a] = self.state[b].wrapping_add(swap.rotate_left(19));
                    self.state[b] = self.state[a].wrapping_sub(swap.rotate_right(23));
                }
            }
        }

        let mut digest = Vec::with_capacity(64);
        for &s in &self.state {
            digest.extend_from_slice(&s.to_le_bytes());
        }

        digest.truncate(32);
        
        SnsxHash {
            digest,
            state: self.state,
            rounds: self.rounds,
        }
    }

    fn compress_block(&mut self) {
        let mut block = [0u64; 32];

        let drained: Vec<u8> = self.buffer.drain(..).collect();
        let chunks: Vec<&[u8]> = drained.chunks(8).collect();
        for (i, chunk) in chunks.iter().enumerate() {
            if i >= 32 { break; }
            let mut val = 0u64;
            for (j, &byte) in chunk.iter().enumerate() {
                if j < 8 {
                    val |= (byte as u64) << (j * 8);
                }
            }
            block[i] = val;
        }
        self.processed += 256;

        for round in 0..8 {
            for i in 0..32 {
                let i1 = (i + 1) % 32;
                let i2 = (i + 7) % 32;
                let i3 = (i + 13) % 32;

                let a = block[i].wrapping_mul(0x9E3779B97F4A7C15);
                let b = block[i1].rotate_left(17).wrapping_add(block[i2]);
                let c = block[i3].rotate_right(23).wrapping_sub(a);
                
                block[i] = a ^ b ^ c;

                let state_idx = i % 8;
                let state_val = self.state[state_idx]
                    .rotate_left(round as u32 * 3 + i as u32)
                    .wrapping_add(block[i].rotate_right(11));
                
                block[i] ^= state_val;
                self.state[state_idx] = self.state[state_idx]
                    .wrapping_add(block[i])
                    .rotate_left(7);
            }

            block.reverse();
            for i in 0..16 {
                block.swap(i, 31 - i);
            }
        }

        for i in 0..8 {
            let mut acc = 0u64;
            for j in 0..4 {
                acc ^= block[i * 4 + j];
            }
            self.state[i] = self.state[i]
                .wrapping_add(acc)
                .rotate_left(11 * i as u32 % 64);
        }
    }
}

pub fn snsx_hash(data: &[u8], key: &[u8]) -> SnsxHash {
    let mut hasher = SnsxHasher::new(key);
    hasher.update(data);
    hasher.finalize()
}

pub fn recursive_entropy_hash(data: &[u8], key: &[u8], depth: u8) -> Vec<u8> {
    let mut current = data.to_vec();
    
    for d in 0..depth {
        let mut hasher = SnsxHasher::new(&key);
        
        hasher.update(&current);
        
        hasher.update(&[d, d.wrapping_mul(0x5C), d.wrapping_add(0xA3)]);
        
        let hash = hasher.finalize();
        current = hash.digest;

        for i in 0..current.len() {
            let feedback = current[i]
                .wrapping_mul(0xB5)
                .wrapping_add(d)
                .rotate_left(d as u32);
            current[i] ^= feedback as u8;
        }
    }
    
    current
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hash_consistency() {
        let data = b"test data";
        let key = b"test key";
        let h1 = snsx_hash(data, key);
        let h2 = snsx_hash(data, key);
        assert_eq!(h1.digest, h2.digest);
    }

    #[test]
    fn test_hash_avalanche() {
        let data1 = b"Hello World";
        let data2 = b"Hello WorlD";
        let key = b"SNSX_KEY";
        
        let h1 = snsx_hash(data1, key);
        let h2 = snsx_hash(data2, key);

        let diff: u32 = h1.digest.iter()
            .zip(h2.digest.iter())
            .map(|(a, b)| (a ^ b).count_ones())
            .sum();

        assert!(diff > 76, "Avalanche effect too weak: {} bits differ", diff);
    }

    #[test]
    fn test_recursive_entropy_hash() {
        let data = b"recursive test";
        let key = b"entropy key";
        let result = recursive_entropy_hash(data, key, 8);
        assert_eq!(result.len(), 32);
    }
}
