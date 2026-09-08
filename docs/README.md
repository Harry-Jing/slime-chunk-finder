# Project documentation

This index identifies the audience and authority of each project document. A
fact should have one primary home; other documents should link to it instead of
maintaining another copy.

## Where to start

| If you want to... | Start here |
|---|---|
| Understand or try the project | [Project README](../README.md) |
| Contribute a change | [CONTRIBUTING.md](../CONTRIBUTING.md) |
| Understand product intent and scope | [product.md](./product.md) |
| See what is implemented and what comes next | [roadmap.md](./roadmap.md) |
| Work on boundaries or data flow | [architecture.md](./architecture.md), then the relevant [ADR](./adr/) |
| Use project terminology consistently | [CONTEXT.md](../CONTEXT.md) |
| Change the slime chunk rule or its verification | [ADR 0002](./adr/0002-follow-the-java-edition-slime-chunk-rule.md) and [the fixture README](../src-tauri/testdata/slime/README.md) |

## Sources of truth

| Source | Audience and authority |
|---|---|
| [README.md](../README.md) | Public introduction: maturity, capabilities, and the shortest source-run path. |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Human contribution workflow: setup, checks, pull requests, and generated files. |
| [CONTEXT.md](../CONTEXT.md) | Project glossary. It defines shared domain terms, not implementation status. |
| [product.md](./product.md) | Durable product intent, inputs, guarantees, and non-goals. |
| [roadmap.md](./roadmap.md) | The only implementation-status and sequencing record. |
| [architecture.md](./architecture.md) | Boundaries, ownership, data flow, and cross-boundary invariants. |
| [adr/](./adr/) | Accepted decisions whose trade-offs and reasoning need to survive the implementation. |
| [`src-tauri/testdata/`](../src-tauri/testdata/) | Tool-generated verification inputs consumed by tests, with their provenance. |
| Code, tests, and configuration | Exact current mechanics, commands, versions, limits, and executable behavior. |

Add a review date to findings that can become stale; promote accepted decisions
to ADRs and implementation progress to the roadmap.
