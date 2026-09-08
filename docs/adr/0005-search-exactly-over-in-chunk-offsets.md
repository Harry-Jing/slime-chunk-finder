# Search exactly over in-chunk offsets

The search scores every block position in the region rather than sampling
chunk centers and refining. Because chunks are 16×16 blocks, a center's score
depends only on its chunk and its in-chunk offset, so the search runs one pass
per offset: a precomputed coverage kernel lists, for each chunk offset, how many
positions of that chunk the range covers; every slime chunk scatters those
counts onto the center chunks it can serve. The passes are independent and run
in parallel, and the result is exact for every position.

Results are sorted by covered blocks and kept at least the outer radius apart,
because positions closer than that share most of their slime chunks and would
crowd the list with one site. A work budget rejects region and radius
combinations that would run for more than a few seconds, with a specific
error, until progress reporting and cancellation exist. Limits (outer radius 512, region
side 32768, world border, result count 100) live in Rust and are mirrored in
the frontend only for early feedback.
