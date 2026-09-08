# Architecture Decision Records

ADRs record costly-to-reverse choices whose rationale is not obvious from code.
They explain **why**; [architecture](../architecture.md) owns system boundaries,
the [roadmap](../roadmap.md) owns implementation status, and code owns mechanics.

After merging to `main`, ADR numbers are stable identifiers.

## Foundations

- [0001 — Use Tauri, Vue, and Rust](./0001-use-tauri-vue-and-rust.md)
- [0002 — Follow the Java Edition slime chunk rule and verify it against a JVM](./0002-follow-the-java-edition-slime-chunk-rule.md)
- [0003 — Localize the UI in the frontend](./0003-localize-the-ui-in-the-frontend.md)

## Search model

- [0004 — Coverage is a single-layer block model](./0004-coverage-is-a-single-layer-block-model.md)
- [0005 — Search exactly over in-chunk offsets](./0005-search-exactly-over-in-chunk-offsets.md)
