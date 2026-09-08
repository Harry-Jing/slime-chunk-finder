# Product

## Vision

Slime Chunk Finder answers one question for Minecraft Java Edition players: in
this world, where should I stand so that a circle or ring around me covers as
many slime chunk blocks as possible? It is deliberately small: a seed, a region,
a coverage range, ranked positions, and a chunk map. Simple function and
intuitive operation come before breadth.

The project is also a Tauri 2 practice ground. Desktop and mobile share one
feature set; only the layout adapts.

## Product principles

- **Correct first.** The slime chunk rule matches the game bit for bit and is
  verified against a JVM-generated fixture
  ([ADR 0002](./adr/0002-follow-the-java-edition-slime-chunk-rule.md)). A fast
  but approximate answer is not acceptable.
- **Exact, then fast.** The search evaluates every block position in the region
  ([ADR 0005](./adr/0005-search-exactly-over-in-chunk-offsets.md)); performance
  work must keep that guarantee.
- **Honest numbers.** Covered blocks measure theoretical single-layer coverage
  ([ADR 0004](./adr/0004-coverage-is-a-single-layer-block-model.md)). The app
  never presents them as spawn rates or farm output.
- **One feature set.** Anything the desktop app can do, the phone app can do.
- **Explicit failures.** Invalid input and oversized searches produce a specific
  message; nothing is silently clamped or approximated.

## Inputs

- **World seed**: a decimal 64-bit number, or any text hashed with Java's
  `String.hashCode()` exactly as the game does. Blank input is an error rather
  than a random seed. The resolved numeric seed is shown with the results.
- **Search region**: an inclusive rectangle of block coordinates, `X min/max`
  and `Z min/max`, whose positions are the candidate centers.
- **Coverage range**: an inner and an outer radius in blocks. Presets cover the
  common cases (a 128-block circle; a 24–128 ring that excludes the no-spawn
  zone) and custom radii are always available. Inner radius 0 means a circle.
- **Result limit**: how many ranked positions to show.

## Search rule

A block position is covered when its distance from the center satisfies
`inner <= d <= outer`. A center's score is the number of covered positions that
lie in slime chunks; edge chunks contribute exactly the positions the range
reaches. The search ranks centers by score and keeps positions at least the
outer radius apart so the list shows distinct sites.

## Results

Results are listed best first with center X/Z, covered blocks, the theoretical
maximum for the range, fully covered slime chunks, partially covered slime
chunks, and a simple chunk map of the selected result. Search statistics
(positions evaluated, elapsed time) are shown for transparency.

## Platforms

Windows, macOS, and Linux desktops and Android and iOS phones and tablets. The
interface is localized in the frontend
([ADR 0003](./adr/0003-localize-the-ui-in-the-frontend.md)); Simplified Chinese
and English are the first languages.

## Non-goals

- Predicting spawn rates or farm output; multi-layer or Y-aware models.
- Base management, favorites, history, or cross-device sync.
- Construction planning or farm design guidance.
- Bedrock Edition, whose slime chunks follow a different rule.
