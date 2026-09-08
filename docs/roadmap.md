# Roadmap

This is the only implementation-status document. Product intent lives in
[product.md](./product.md), boundaries in [architecture.md](./architecture.md),
and durable decisions in [adr/](./adr/).

Current state: **Phase 0 is complete; Phase 1 is next.** The app builds from
source on desktop; mobile projects are generated but not yet exercised on
devices. There is no release.

## Phase 0: Skeleton (complete)

- Tauri 2 + Vue 3 + TypeScript + Vite + Nuxt UI + Tailwind CSS scaffold from
  `create-tauri-app`, with pnpm scripts, ESLint, Prettier, Vitest, lefthook,
  commitlint, and GitHub Actions quality and native-build workflows.
- Rust core: `java.util.Random` port, Minecraft seed parsing, the Java Edition
  slime chunk rule, circle/ring coverage kernels, and an exact search with
  result separation and a work budget, all verified against a JVM-generated
  fixture and an exhaustive naive cross-check.
- Two Tauri commands (`search_slime_chunks`, `get_chunk_map`) behind an
  explicit capability, mirrored by a typed frontend gateway with a synthetic
  browser preview.
- Search page: form with presets and validation, ranked results, chunk map,
  Simplified Chinese and English interface, responsive desktop and mobile
  layout.
- Android and iOS projects generated with the Tauri CLI; icon set generated
  from `src-tauri/icons/app-icon.svg`.

### Performance baseline

Measured on 2026-09-07 with a release build on a 10-core Apple Silicon laptop,
seed `20260907`, 20 results:

| Region (blocks) | Coverage | Time |
|---|---|---|
| ±2000 | 24–128 ring | 0.09 s |
| ±5000 | 128 circle | 0.39 s |
| ±10000 | 128 circle | 1.5 s |
| ±2000 | 512 circle | 1.2 s |
| ±16383 (largest side) | 16 circle | 0.58 s |

The work budget in `src-tauri/src/search.rs` admits the largest region at the
128-block presets (about four seconds here) and rejects combinations beyond it
with a specific error.

## Phase 1: Verification and polish

- Run the app on an Android emulator and the iOS simulator; fix layout and
  safe-area issues on phones.
- Add a mobile build job to CI once signing and SDK setup are settled.
- Review copy in both languages with real users.

## Phase 2: Performance

- Report progress and support cancellation so the work budget can grow.
- Optimize the offset passes (row-wise scatter, SIMD, or FFT convolution) and
  raise the region and radius limits.
- Cache the slime chunk grid between searches with the same seed.

## Phase 3: Interface depth

- Show nearby alternatives for a selected site and allow looking up an
  arbitrary position.
- Copy coordinates and export the result list.
- Let the chunk map zoom and show block-level coverage of a chunk.
