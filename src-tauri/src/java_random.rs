//! Port of `java.util.Random`, the generator Minecraft Java Edition uses for
//! the slime chunk rule, plus `String.hashCode()` for text seeds.
//!
//! Every operation mirrors the Java semantics bit for bit, including `int`
//! wrap-around, because the slime chunk rule is only correct when the
//! generator produces the same sequence as the game.

const MULTIPLIER: u64 = 0x5_DEEC_E66D;
const ADDEND: u64 = 0xB;
const MASK: u64 = (1 << 48) - 1;

/// A `java.util.Random` instance.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct JavaRandom {
    seed: u64,
}

impl JavaRandom {
    /// Equivalent to `new Random(seed)`.
    pub fn new(seed: i64) -> Self {
        // Java XORs the signed long with the multiplier as raw bits.
        Self {
            seed: ((seed as u64) ^ MULTIPLIER) & MASK,
        }
    }

    /// Equivalent to the protected `next(bits)` for `1 <= bits <= 32`.
    fn next(&mut self, bits: u32) -> i32 {
        self.seed = self.seed.wrapping_mul(MULTIPLIER).wrapping_add(ADDEND) & MASK;
        // Java casts the shifted 48-bit state to `int`, keeping the low 32 bits.
        (self.seed >> (48 - bits)) as u32 as i32
    }

    /// Equivalent to `nextInt(bound)`.
    ///
    /// Returns `None` for a non-positive bound, where Java throws
    /// `IllegalArgumentException`.
    pub fn next_int(&mut self, bound: i32) -> Option<i32> {
        if bound <= 0 {
            return None;
        }

        if bound.isolate_lowest_one() == bound {
            // Power of two: Java scales the 31 high-quality bits instead of
            // taking a remainder.
            return Some(((i64::from(bound) * i64::from(self.next(31))) >> 31) as i32);
        }

        loop {
            let bits = self.next(31);
            let value = bits % bound;
            // Java rejects samples where `bits - value + (bound - 1)` overflows
            // `int`; that keeps the remainder uniformly distributed.
            if bits.wrapping_sub(value).wrapping_add(bound - 1) >= 0 {
                return Some(value);
            }
        }
    }
}

/// Equivalent to Java's `String.hashCode()`: a base-31 polynomial over UTF-16
/// code units with `int` wrap-around.
pub fn string_hash_code(text: &str) -> i32 {
    text.encode_utf16().fold(0_i32, |hash, unit| {
        hash.wrapping_mul(31).wrapping_add(i32::from(unit))
    })
}

#[cfg(test)]
#[path = "java_random_tests.rs"]
mod tests;
