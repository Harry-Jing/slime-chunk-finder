use super::*;
use crate::test_support::java_reference;

fn numeric(value: i64) -> AppResult<WorldSeed> {
    Ok(WorldSeed {
        value,
        source: SeedSource::Numeric,
    })
}

#[test]
fn decimal_longs_are_used_directly() {
    assert_eq!(WorldSeed::parse("42"), numeric(42));
    assert_eq!(WorldSeed::parse("0"), numeric(0));
    assert_eq!(WorldSeed::parse("-7"), numeric(-7));
    assert_eq!(WorldSeed::parse("+5"), numeric(5));
    assert_eq!(WorldSeed::parse(" 42 \t\n"), numeric(42));
    assert_eq!(WorldSeed::parse("9223372036854775807"), numeric(i64::MAX));
    assert_eq!(WorldSeed::parse("-9223372036854775808"), numeric(i64::MIN));
}

#[test]
fn empty_input_is_an_error_instead_of_a_random_seed() {
    for input in ["", "   ", "\t\n", "\u{0}"] {
        let error = WorldSeed::parse(input).err();
        assert_eq!(
            error.map(|error| error.code),
            Some(ErrorCode::SeedEmpty),
            "input {input:?}"
        );
    }
}

#[test]
fn other_text_is_hashed_like_java_strings() -> Result<(), serde_json::Error> {
    for case in java_reference()?.string_hash_code {
        // Hashing applies to the trimmed text and only to non-numeric input,
        // so skip fixture entries that trim differently or parse as a long.
        let trimmed = case
            .text
            .trim_matches(|character: char| character <= '\u{20}');
        if trimmed != case.text || trimmed.is_empty() || parse_java_long(trimmed).is_some() {
            continue;
        }

        assert_eq!(
            WorldSeed::parse(&case.text),
            Ok(WorldSeed {
                value: i64::from(case.hash),
                source: SeedSource::Text,
            }),
            "text {:?}",
            case.text
        );
    }
    Ok(())
}

#[test]
fn numbers_outside_the_long_range_or_with_other_characters_are_text() {
    for input in [
        "9223372036854775808",
        "12abc",
        "1 2",
        "1_000",
        "0x10",
        "１２",
    ] {
        assert_eq!(
            WorldSeed::parse(input).map(|seed| seed.source),
            Ok(SeedSource::Text),
            "input {input:?}"
        );
    }
}

#[test]
fn negative_text_hashes_are_sign_extended_to_a_long() -> Result<(), serde_json::Error> {
    let negative_cases: Vec<_> = java_reference()?
        .string_hash_code
        .into_iter()
        .filter(|case| case.hash < 0 && parse_java_long(&case.text).is_none())
        .collect();
    assert!(
        !negative_cases.is_empty(),
        "fixture needs a text with a negative hash"
    );

    for case in negative_cases {
        let seed = WorldSeed::parse(&case.text).map(|seed| seed.value);
        assert_eq!(seed, Ok(i64::from(case.hash)), "text {:?}", case.text);
        assert!(seed.is_ok_and(|value| value < 0));
    }
    Ok(())
}
