use super::*;
use crate::test_support::java_reference;

#[test]
fn next_int_10_matches_java_util_random() -> Result<(), serde_json::Error> {
    for sequence in java_reference()?.next_int_10 {
        let mut random = JavaRandom::new(sequence.seed);
        let produced: Vec<Option<i32>> = sequence
            .values
            .iter()
            .map(|_| random.next_int(10))
            .collect();
        let expected: Vec<Option<i32>> = sequence.values.iter().map(|&value| Some(value)).collect();

        assert_eq!(produced, expected, "seed {}", sequence.seed);
    }

    Ok(())
}

#[test]
fn next_int_matches_java_for_power_of_two_and_rejection_bounds() -> Result<(), serde_json::Error> {
    for sequence in java_reference()?.next_int_bounds {
        let mut random = JavaRandom::new(sequence.seed);
        let produced: Vec<Option<i32>> = sequence
            .values
            .iter()
            .map(|_| random.next_int(sequence.bound))
            .collect();
        let expected: Vec<Option<i32>> = sequence.values.iter().map(|&value| Some(value)).collect();

        assert_eq!(
            produced, expected,
            "seed {} bound {}",
            sequence.seed, sequence.bound
        );
    }

    Ok(())
}

#[test]
fn next_int_rejects_non_positive_bounds_like_java_throws() {
    let mut random = JavaRandom::new(7);

    assert_eq!(random.next_int(0), None);
    assert_eq!(random.next_int(-10), None);
    assert_eq!(random.next_int(i32::MIN), None);
}

#[test]
fn next_int_stays_inside_the_bound() {
    let mut random = JavaRandom::new(-6_149_067_968_769_052_617);

    for bound in [1, 2, 3, 10, 1_000, i32::MAX] {
        for _ in 0..200 {
            let value = random.next_int(bound);
            assert!(
                matches!(value, Some(v) if (0..bound).contains(&v)),
                "bound {bound}"
            );
        }
    }
}

#[test]
fn string_hash_code_matches_java() -> Result<(), serde_json::Error> {
    for case in java_reference()?.string_hash_code {
        assert_eq!(
            string_hash_code(&case.text),
            case.hash,
            "text {:?}",
            case.text
        );
    }

    Ok(())
}
