// Browser-only stand-in for the Rust host so the UI can be developed and
// screenshotted with `pnpm dev` alone. The data is synthetic: a small hash
// decides which chunks are "slime" chunks and the search samples a limited
// number of centers. It never claims to match the game; only the Tauri host
// implements the real rule.

import {
  AppError,
  CHUNK_SIZE,
  LIMITS,
  type AppGateway,
  type ChunkCell,
  type ChunkMapRequest,
  type ChunkMapResponse,
  type Coverage,
  type ResolvedSeed,
  type SearchRequest,
  type SearchResponse,
  type SearchResult,
} from "../gateway";

const PREVIEW_DELAY_MS = 350;
const SAMPLED_CENTERS = 400;

function hash32(...values: number[]): number {
  let hash = 0x811c_9dc5;
  for (const value of values) {
    hash ^= value & 0xffff_ffff;
    hash = Math.imul(hash, 0x0100_0193);
    hash ^= hash >>> 13;
  }
  return hash >>> 0;
}

function resolveSeed(input: string): ResolvedSeed {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new AppError("seed_empty", "Enter a world seed.");
  }
  if (/^[+-]?\d+$/.test(trimmed)) {
    return { input, value: BigInt(trimmed).toString(), source: "numeric" };
  }
  let hash = 0;
  for (let index = 0; index < trimmed.length; index += 1) {
    hash = (Math.imul(hash, 31) + trimmed.charCodeAt(index)) | 0;
  }
  return { input, value: String(hash), source: "text" };
}

function seedNumber(seed: ResolvedSeed): number {
  return Number(BigInt(seed.value) % 2_147_483_647n);
}

function isPreviewSlimeChunk(seed: number, chunkX: number, chunkZ: number) {
  return hash32(seed, chunkX, chunkZ) % 10 === 0;
}

function validateCoverage(coverage: Coverage) {
  if (coverage.outerRadius < 1 || coverage.innerRadius > coverage.outerRadius) {
    throw new AppError(
      "coverage_invalid",
      "The outer radius must be at least 1 and not smaller than the inner radius.",
    );
  }
  if (coverage.outerRadius > LIMITS.maxOuterRadius) {
    throw new AppError(
      "coverage_too_large",
      `The outer radius must be at most ${String(LIMITS.maxOuterRadius)} blocks.`,
    );
  }
}

function covers(coverage: Coverage, dx: number, dz: number) {
  const distanceSquared = dx * dx + dz * dz;
  return (
    distanceSquared >= coverage.innerRadius ** 2 &&
    distanceSquared <= coverage.outerRadius ** 2
  );
}

/** Covered block positions of one chunk around a center, from the definition. */
function coveredBlocksOfChunk(
  coverage: Coverage,
  centerX: number,
  centerZ: number,
  chunkX: number,
  chunkZ: number,
) {
  let blocks = 0;
  for (let blockX = 0; blockX < CHUNK_SIZE; blockX += 1) {
    for (let blockZ = 0; blockZ < CHUNK_SIZE; blockZ += 1) {
      const dx = chunkX * CHUNK_SIZE + blockX - centerX;
      const dz = chunkZ * CHUNK_SIZE + blockZ - centerZ;
      if (covers(coverage, dx, dz)) {
        blocks += 1;
      }
    }
  }
  return blocks;
}

function blockCount(coverage: Coverage) {
  let count = 0;
  const radius = coverage.outerRadius;
  for (let dx = -radius; dx <= radius; dx += 1) {
    for (let dz = -radius; dz <= radius; dz += 1) {
      if (covers(coverage, dx, dz)) {
        count += 1;
      }
    }
  }
  return count;
}

function chunkReach(coverage: Coverage) {
  return Math.ceil(coverage.outerRadius / CHUNK_SIZE);
}

function scoreCenter(
  seed: number,
  coverage: Coverage,
  x: number,
  z: number,
): SearchResult {
  const reach = chunkReach(coverage);
  const chunkX = Math.floor(x / CHUNK_SIZE);
  const chunkZ = Math.floor(z / CHUNK_SIZE);
  let coveredBlocks = 0;
  let fullChunks = 0;
  let partialChunks = 0;

  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      if (!isPreviewSlimeChunk(seed, chunkX + dx, chunkZ + dz)) {
        continue;
      }
      const blocks = coveredBlocksOfChunk(
        coverage,
        x,
        z,
        chunkX + dx,
        chunkZ + dz,
      );
      if (blocks === 0) {
        continue;
      }
      coveredBlocks += blocks;
      if (blocks === CHUNK_SIZE * CHUNK_SIZE) {
        fullChunks += 1;
      } else {
        partialChunks += 1;
      }
    }
  }

  return { x, z, coveredBlocks, fullChunks, partialChunks };
}

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function validateRegion(request: SearchRequest) {
  const { region } = request;
  if (region.minX > region.maxX || region.minZ > region.maxZ) {
    throw new AppError(
      "region_invalid",
      "A region minimum must not exceed its maximum.",
    );
  }
  if (
    region.maxX - region.minX + 1 > LIMITS.maxRegionSide ||
    region.maxZ - region.minZ + 1 > LIMITS.maxRegionSide
  ) {
    throw new AppError(
      "region_too_large",
      `Each region side must be at most ${String(LIMITS.maxRegionSide)} blocks.`,
    );
  }
  if (request.limit < 1 || request.limit > LIMITS.maxResultLimit) {
    throw new AppError(
      "limit_invalid",
      `The result limit must be between 1 and ${String(LIMITS.maxResultLimit)}.`,
    );
  }
}

export function createPreviewAppGateway(): AppGateway {
  return {
    async searchSlimeChunks(request: SearchRequest): Promise<SearchResponse> {
      const started = Date.now();
      const seed = resolveSeed(request.seed);
      validateRegion(request);
      validateCoverage(request.coverage);
      await delay(PREVIEW_DELAY_MS);

      const seedValue = seedNumber(seed);
      const { region, coverage } = request;
      const width = region.maxX - region.minX + 1;
      const depth = region.maxZ - region.minZ + 1;
      const candidates: SearchResult[] = [];
      for (let sample = 0; sample < SAMPLED_CENTERS; sample += 1) {
        const x = region.minX + (hash32(seedValue, sample, 1) % width);
        const z = region.minZ + (hash32(seedValue, sample, 2) % depth);
        candidates.push(scoreCenter(seedValue, coverage, x, z));
      }
      candidates.sort(
        (left, right) =>
          right.coveredBlocks - left.coveredBlocks ||
          left.x - right.x ||
          left.z - right.z,
      );

      const results: SearchResult[] = [];
      const minDistanceSquared = coverage.outerRadius ** 2;
      for (const candidate of candidates) {
        if (results.length >= request.limit) {
          break;
        }
        if (candidate.coveredBlocks === 0) {
          continue;
        }
        const separated = results.every(
          (kept) =>
            (kept.x - candidate.x) ** 2 + (kept.z - candidate.z) ** 2 >=
            minDistanceSquared,
        );
        if (separated) {
          results.push(candidate);
        }
      }

      return {
        seed,
        coverage: { ...coverage, blockCount: blockCount(coverage) },
        results,
        stats: {
          positionsEvaluated: width * depth,
          elapsedMs: Date.now() - started,
        },
      };
    },

    async getChunkMap(request: ChunkMapRequest): Promise<ChunkMapResponse> {
      const seed = resolveSeed(request.seed);
      validateCoverage(request.coverage);
      await delay(PREVIEW_DELAY_MS / 4);

      const seedValue = seedNumber(seed);
      const reach = chunkReach(request.coverage);
      const side = 2 * reach + 1;
      const chunkX = Math.floor(request.center.x / CHUNK_SIZE);
      const chunkZ = Math.floor(request.center.z / CHUNK_SIZE);
      const cells: ChunkCell[] = [];
      for (let dz = -reach; dz <= reach; dz += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          cells.push({
            slime: isPreviewSlimeChunk(seedValue, chunkX + dx, chunkZ + dz),
            coveredBlocks: coveredBlocksOfChunk(
              request.coverage,
              request.center.x,
              request.center.z,
              chunkX + dx,
              chunkZ + dz,
            ),
          });
        }
      }

      return {
        seed,
        map: {
          centerX: request.center.x,
          centerZ: request.center.z,
          originChunkX: chunkX - reach,
          originChunkZ: chunkZ - reach,
          width: side,
          height: side,
          cells,
        },
      };
    },
  };
}
