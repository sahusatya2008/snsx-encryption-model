

use crate::entropy::EntropyPool;

pub fn fragment_data(
    data: &[u8],
    fragment_size: usize,
    pool: &mut EntropyPool,
) -> (Vec<Vec<u8>>, Vec<crate::FragmentEntry>) {
    if data.is_empty() {
        return (Vec::new(), Vec::new());
    }
    
    let effective_size = fragment_size.max(64);
    let num_fragments = (data.len() + effective_size - 1) / effective_size;
    let mut fragments = Vec::with_capacity(num_fragments);
    let mut entries = Vec::with_capacity(num_fragments);
    
    let mut offset: u64 = 0;
    
    for i in 0..num_fragments {
        let start = i * effective_size;
        let end = (start + effective_size).min(data.len());
        let chunk = data[start..end].to_vec();
        let chunk_len = chunk.len() as u64;

        let layer_seq = pool.generate(num_fragments as usize % 10 + 4);
        
        let entry = crate::FragmentEntry {
            index: i as u32,
            offset,
            length: chunk_len,
            permutation_id: pool.generate(4)[0] as u32 % 65536,
            layer_sequence: layer_seq,
        };
        
        fragments.push(chunk);
        entries.push(entry);
        offset += chunk_len;
    }

    if num_fragments > 2 {
        let scatter_order = pool.generate(num_fragments);
        for (i, &scatter) in scatter_order.iter().enumerate() {
            let src = i % num_fragments;
            let dst = scatter as usize % num_fragments;
            if src != dst {
                entries.swap(src, dst);
            }
        }
    }
    
    (fragments, entries)
}

pub fn reassemble_data(
    fragments: &[Vec<u8>],
    fragment_map: &[crate::FragmentEntry],
) -> Vec<u8> {
    if fragments.is_empty() || fragment_map.is_empty() {
        return Vec::new();
    }
    
    let total_size: usize = fragments.iter().map(|f| f.len()).sum();
    let mut result = Vec::with_capacity(total_size);

    let mut indexed: Vec<(u32, &[u8])> = fragment_map.iter()
        .zip(fragments.iter())
        .map(|(entry, data)| (entry.index, data.as_slice()))
        .collect();
    
    indexed.sort_by_key(|(idx, _)| *idx);
    
    for (_, data) in indexed {
        result.extend_from_slice(data);
    }
    
    result
}

pub fn recursive_fragment(
    data: &[u8],
    depth: u8,
    fragment_size: usize,
    pool: &mut EntropyPool,
) -> Vec<Vec<u8>> {
    if depth == 0 || data.len() <= fragment_size {
        return vec![data.to_vec()];
    }
    
    let (fragments, _) = fragment_data(data, fragment_size, pool);
    let mut all_fragments = Vec::new();
    
    for fragment in fragments {
        let sub_fragments = recursive_fragment(
            &fragment,
            depth - 1,
            fragment_size / 2,
            pool,
        );
        all_fragments.extend(sub_fragments);
    }
    
    all_fragments
}

pub fn interleave_fragments(fragments: &[Vec<u8>], _stride: usize) -> Vec<u8> {
    if fragments.is_empty() {
        return Vec::new();
    }
    
    let max_len = fragments.iter().map(|f| f.len()).max().unwrap_or(0);
    let mut result = Vec::new();
    
    for i in 0..max_len {
        for fragment in fragments {
            if i < fragment.len() {
                result.push(fragment[i]);
            }
        }
    }
    
    result
}

pub fn deinterleave_fragments(
    data: &[u8],
    fragment_sizes: &[usize],
) -> Vec<Vec<u8>> {
    let num_fragments = fragment_sizes.len();
    let mut fragments = vec![Vec::new(); num_fragments];
    
    let max_len = fragment_sizes.iter().max().unwrap_or(&0);
    let mut pos = 0;
    
    for i in 0..*max_len {
        for j in 0..num_fragments {
            if i < fragment_sizes[j] {
                if pos < data.len() {
                    fragments[j].push(data[pos]);
                    pos += 1;
                }
            }
        }
    }
    
    fragments
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::entropy::EntropyPool;

    #[test]
    fn test_fragment_reassembly_roundtrip() {
        let data = b"This is test data for fragmentation and reassembly testing purposes.";
        let mut pool = EntropyPool::new(8);
        
        let (fragments, map) = fragment_data(data, 16, &mut pool);
        let reassembled = reassemble_data(&fragments, &map);
        
        assert_eq!(reassembled, data);
    }

    #[test]
    fn test_recursive_fragmentation() {
        let data = b"Recursive fragmentation depth test with increasing complexity for verification";
        let mut pool = EntropyPool::new(4);
        
        let fragments = recursive_fragment(data, 3, 16, &mut pool);
        
        let total_size: usize = fragments.iter().map(|f| f.len()).sum();
        assert_eq!(total_size, data.len());
    }
}
