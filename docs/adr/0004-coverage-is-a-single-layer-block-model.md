# Coverage is a single-layer block model

Coverage counts integer block positions `(x, z)` on one horizontal plane whose
distance from the center satisfies `inner <= d <= outer`; an inner radius of 0
is a circle. A center's score is the number of covered positions inside slime
chunks, so an edge chunk contributes exactly the positions the range reaches
instead of counting as a whole chunk or not at all.

This measures theoretical coverage, which is what the search can rank
objectively. Spawn rates depend on light, blocks, mob caps, player position in
three dimensions, and farm design, none of which the app models; the interface
therefore never presents covered blocks as expected output. Presets encode the
common single-layer approximations (a 128-block circle for the spawn range, a
24–128 ring that excludes the no-spawn distance).
