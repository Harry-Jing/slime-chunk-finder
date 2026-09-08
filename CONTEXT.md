# Slime Chunk Finder Glossary

Slime Chunk Finder ranks positions in a Minecraft Java Edition world by how many
slime chunk blocks a coverage area around them contains. This glossary names the
concepts shared across product, Rust, and interface work.

## World

**World seed**:
The 64-bit number that generates a world. The app accepts a decimal seed or any
text, which it hashes with Java's `String.hashCode()` exactly as the game does.
_Avoid_: Map seed, level id

**Chunk**:
A 16×16 block column of the world, addressed by chunk coordinates
`(floor(x / 16), floor(z / 16))`.

**Slime chunk**:
A chunk the Java Edition rule marks as able to spawn slimes below Y=40. The rule
depends only on the world seed and the chunk coordinates.
_Avoid_: Slime spawn area, swamp spawning, which is a different mechanic

**Block position**:
One integer `(x, z)` column on the single modeled layer.

## Coverage

**Coverage range**:
The circle or ring around a center position that counts as covered: block
positions whose distance `d` from the center satisfies
`inner radius <= d <= outer radius`, in blocks. An inner radius of 0 is a circle.
_Avoid_: Spawn sphere, when the geometric shape is meant

**Preset**:
A named coverage range offered by the interface, such as the 128-block circle
or the 24–128 ring.

**Center position**:
The block position a coverage range is measured from; the candidate the search
ranks.
_Avoid_: AFK spot, which implies farm behavior the model does not predict

**Covered blocks**:
The score of a center: the number of covered block positions that lie in slime
chunks. Edge chunks contribute exactly the positions the range reaches.
_Avoid_: Slime blocks, which are an item

**Full chunk / partial chunk**:
A slime chunk whose 256 positions are all covered, or only some of them.

## Search

**Search region**:
The inclusive rectangle of block coordinates whose positions are candidate
centers.

**Result**:
One ranked center with its covered blocks and full and partial chunk counts.
Results closer than the outer radius to a better result are omitted because they
describe the same site.

**Chunk map**:
The chunk-level view around one center: every chunk within reach with its slime
flag and covered block count.

## Hosts

**Host**:
Where the search runs. The Tauri host evaluates the real rule in Rust; the
browser preview host returns synthetic data for interface work.
_Avoid_: Backend, when the preview is included
