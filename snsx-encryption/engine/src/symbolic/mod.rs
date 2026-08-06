

use crate::hashing::SnsxHasher;

#[derive(Debug, Clone)]
pub struct SymbolicTable {
    forward: [u8; 256],
    inverse: [u8; 256],
    state: Vec<u8>,
}

impl SymbolicTable {
    
    pub fn new(key: &[u8]) -> Self {
        let mut forward = [0u8; 256];
        let mut inverse = [0u8; 256];

        for i in 0..256 {
            forward[i] = i as u8;
        }

        let mut j: u8 = 0;
        for i in 0..256 {
            j = j.wrapping_add(forward[i]).wrapping_add(key[i % key.len()]);
            forward.swap(i, j as usize);
        }

        for round in 0u32..8u32 {
            let ri = round as usize;
            let round_key = key[ri % key.len()];
            for i in 0usize..256usize {
                let j = (i.wrapping_mul(round_key as usize).wrapping_add(round as usize)) % 256;
                let k = (i.wrapping_add(round_key as usize).wrapping_add(ri)) % 256;
                forward.swap(j, k);
            }
        }

        for (i, &v) in forward.iter().enumerate() {
            inverse[v as usize] = i as u8;
        }
        
        Self {
            forward,
            inverse,
            state: Vec::new(),
        }
    }

    pub fn transform(&self, data: &[u8]) -> Vec<u8> {
        let mut result = Vec::with_capacity(data.len());
        for &byte in data {
            result.push(self.forward[byte as usize]);
        }
        result
    }

    pub fn reverse_transform(&self, data: &[u8]) -> Vec<u8> {
        let mut result = Vec::with_capacity(data.len());
        for &byte in data {
            result.push(self.inverse[byte as usize]);
        }
        result
    }
}

pub fn context_symbolic_encode(data: &[u8], context: &[u8]) -> Vec<u8> {
    let mut table = SymbolicTable::new(context);

    for (i, &ctx) in context.iter().enumerate() {
        let idx = i % 256;
        let j = (idx.wrapping_add(ctx as usize)) % 256;
        table.forward.swap(idx, j);
    }

    for (i, &v) in table.forward.iter().enumerate() {
        table.inverse[v as usize] = i as u8;
    }
    
    table.transform(data)
}

pub fn context_symbolic_decode(data: &[u8], context: &[u8]) -> Vec<u8> {
    let mut table = SymbolicTable::new(context);
    
    for (i, &ctx) in context.iter().enumerate() {
        let idx = i % 256;
        let j = (idx.wrapping_add(ctx as usize)) % 256;
        table.forward.swap(idx, j);
    }
    
    for (i, &v) in table.forward.iter().enumerate() {
        table.inverse[v as usize] = i as u8;
    }
    
    table.reverse_transform(data)
}

pub fn recursive_feedback_encode(data: &[u8], key: &[u8], rounds: u8) -> Vec<u8> {
    let mut result = data.to_vec();
    
    for r in 0..rounds {
        
        let fb = derive_feedback(key, r);
        let table = SymbolicTable::new(&fb);

        let mut transformed = Vec::with_capacity(result.len());
        for (i, &byte) in result.iter().enumerate() {
            let fb_byte = fb[i % fb.len()];
            let idx = (byte.wrapping_add(fb_byte)) as usize;
            let multiplier = (r as u8).wrapping_mul(2).wrapping_add(1); 
            let val = table.forward[idx % 256]
                .wrapping_mul(multiplier)
                .wrapping_add(fb_byte)
                .rotate_left(r as u32);
            transformed.push(val);
        }
        
        result = transformed;
    }
    
    result
}

fn derive_feedback(key: &[u8], round: u8) -> Vec<u8> {
    let mut hasher = SnsxHasher::new(key);
    hasher.update(&[round, 0xFF, 0xAA]);
    hasher.update(&(round as u64).to_le_bytes());
    let hash = hasher.finalize();
    hash.digest
}

pub fn recursive_feedback_decode(data: &[u8], key: &[u8], rounds: u8) -> Vec<u8> {
    let mut result = data.to_vec();
    
    for r in (0..rounds).rev() {
        let fb = derive_feedback(key, r);
        let table = SymbolicTable::new(&fb);
        let multiplier = (r as u8).wrapping_mul(2).wrapping_add(1);
        let mult_inv = multiplicative_inverse(multiplier);
        let mut reversed = Vec::with_capacity(result.len());
        for (i, &byte) in result.iter().enumerate() {
            let fb_byte = fb[i % fb.len()];

            let unrotated = byte.rotate_right(r as u32);
            let raw = unrotated.wrapping_sub(fb_byte)
                .wrapping_mul(mult_inv);

            let original = table.inverse[raw as usize];
            let orig = original.wrapping_sub(fb_byte);
            reversed.push(orig);
        }
        
        result = reversed;
    }
    
    result
}

fn multiplicative_inverse(v: u8) -> u8 {
    match v {
        0 | 1 => 1,
        2..=255 => {

            const INV: [u8; 256] = {
                let mut inv = [0u8; 256];
                inv[1] = 1;
                inv[3] = 171;
                inv[5] = 205;
                inv[7] = 183;
                inv[9] = 57;
                inv[11] = 163;
                inv[13] = 197;
                inv[15] = 239;
                inv[17] = 241;
                inv[19] = 27;
                inv[21] = 61;
                inv[23] = 167;
                inv[25] = 41;
                inv[27] = 19;
                inv[29] = 53;
                inv[31] = 31;
                inv[33] = 97;
                inv[35] = 219;
                inv[37] = 173;
                inv[39] = 151;
                inv[41] = 25;
                inv[43] = 179;
                inv[45] = 141;
                inv[47] = 239;
                inv[49] = 209;
                inv[51] = 251;
                inv[53] = 29;
                inv[55] = 119;
                inv[57] = 9;
                inv[59] = 91;
                inv[61] = 21;
                inv[63] = 207;
                inv[65] = 193;
                inv[67] = 107;
                inv[69] = 213;
                inv[71] = 135;
                inv[73] = 249;
                inv[75] = 171;
                inv[77] = 133;
                inv[79] = 111;
                inv[81] = 17;
                inv[83] = 247;
                inv[85] = 253;
                inv[87] = 135;
                inv[89] = 201;
                inv[91] = 59;
                inv[93] = 213;
                inv[95] = 95;
                inv[97] = 33;
                inv[99] = 179;
                inv[101] = 253;
                inv[103] = 71;
                inv[105] = 113;
                inv[107] = 67;
                inv[109] = 101;
                inv[111] = 79;
                inv[113] = 105;
                inv[115] = 235;
                inv[117] = 189;
                inv[119] = 55;
                inv[121] = 233;
                inv[123] = 123;
                inv[125] = 213;
                inv[127] = 127;
                inv[129] = 129;
                inv[131] = 195;
                inv[133] = 77;
                inv[135] = 71;
                inv[137] = 177;
                inv[139] = 99;
                inv[141] = 45;
                inv[143] = 15;
                inv[145] = 113;
                inv[147] = 243;
                inv[149] = 197;
                inv[151] = 39;
                inv[153] = 185;
                inv[155] = 139;
                inv[157] = 69;
                inv[159] = 175;
                inv[161] = 209;
                inv[163] = 11;
                inv[165] = 245;
                inv[167] = 23;
                inv[169] = 89;
                inv[171] = 3;
                inv[173] = 37;
                inv[175] = 159;
                inv[177] = 137;
                inv[179] = 43;
                inv[181] = 157;
                inv[183] = 7;
                inv[185] = 153;
                inv[187] = 219;
                inv[189] = 117;
                inv[191] = 191;
                inv[193] = 65;
                inv[195] = 131;
                inv[197] = 13;
                inv[199] = 103;
                inv[201] = 89;
                inv[203] = 235;
                inv[205] = 5;
                inv[207] = 63;
                inv[209] = 49;
                inv[211] = 211;
                inv[213] = 69;
                inv[215] = 247;
                inv[217] = 249;
                inv[219] = 35;
                inv[221] = 125;
                inv[223] = 31;
                inv[225] = 225;
                inv[227] = 171;
                inv[229] = 213;
                inv[231] = 215;
                inv[233] = 121;
                inv[235] = 115;
                inv[237] = 181;
                inv[239] = 15;
                inv[241] = 17;
                inv[243] = 147;
                inv[245] = 165;
                inv[247] = 83;
                inv[249] = 73;
                inv[251] = 51;
                inv[253] = 85;
                inv[255] = 255;
                inv
            };
            INV[v as usize]
        }
    }
}

pub fn symbolic_signature(data: &[u8], key: &[u8]) -> Vec<u8> {
    let table = SymbolicTable::new(key);
    let transformed = table.transform(data);
    
    let mut hasher = SnsxHasher::new(key);
    hasher.update(&transformed);
    let hash = hasher.finalize();
    
    hash.digest
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_symbolic_table_roundtrip() {
        let data = b"Symbolic transformation test";
        let key = b"symbolic_key";
        
        let table = SymbolicTable::new(key);
        let transformed = table.transform(data);
        let restored = table.reverse_transform(&transformed);
        
        assert_eq!(restored, data);
    }

    #[test]
    fn test_context_symbolic_roundtrip() {
        let data = b"Context-dependent symbolic encoding";
        let context = b"unique_context_12345";
        
        let encoded = context_symbolic_encode(data, context);
        let decoded = context_symbolic_decode(&encoded, context);
        
        assert_eq!(decoded, data);
    }

    #[test]
    fn test_recursive_feedback_roundtrip() {
        let data = b"Recursive feedback encoding test";
        let key = b"feedback_key";
        
        let encoded = recursive_feedback_encode(data, key, 4);
        let decoded = recursive_feedback_decode(&encoded, key, 4);
        
        assert_eq!(decoded, data);
    }
}
