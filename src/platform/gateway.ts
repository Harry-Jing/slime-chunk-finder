// Typed boundary between feature code and the host. It is implemented once
// per environment (Tauri IPC, browser-only preview) and selected a single time
// at startup, so components never branch on the execution environment.
//
// Every shape here mirrors the Rust payloads in `src-tauri/src/commands.rs`.

export type Region = Readonly<{
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}>;

/** Radii in blocks; an inner radius of 0 is a full circle. */
export type Coverage = Readonly<{
  innerRadius: number;
  outerRadius: number;
}>;

export type SearchRequest = Readonly<{
  /** Raw seed text; a decimal long is used as is, anything else is hashed. */
  seed: string;
  region: Region;
  coverage: Coverage;
  /** Maximum number of results, 1..=LIMITS.maxResultLimit. */
  limit: number;
}>;

export type SeedSource = "numeric" | "text";

export type ResolvedSeed = Readonly<{
  input: string;
  /** Decimal text because JSON numbers lose precision beyond 2^53. */
  value: string;
  source: SeedSource;
}>;

export type CoverageSummary = Readonly<{
  innerRadius: number;
  outerRadius: number;
  /** Covered block positions, the theoretical maximum score. */
  blockCount: number;
}>;

export type SearchResult = Readonly<{
  x: number;
  z: number;
  /** Covered block positions that lie in slime chunks. */
  coveredBlocks: number;
  /** Slime chunks whose 256 positions are all covered. */
  fullChunks: number;
  /** Slime chunks with some but not all positions covered. */
  partialChunks: number;
}>;

export type SearchStats = Readonly<{
  positionsEvaluated: number;
  elapsedMs: number;
}>;

export type SearchResponse = Readonly<{
  seed: ResolvedSeed;
  coverage: CoverageSummary;
  /** Best positions first; nearby positions of one site are merged. */
  results: readonly SearchResult[];
  stats: SearchStats;
}>;

export type Position = Readonly<{ x: number; z: number }>;

export type ChunkMapRequest = Readonly<{
  seed: string;
  center: Position;
  coverage: Coverage;
}>;

export type ChunkCell = Readonly<{
  slime: boolean;
  /** Covered block positions in this chunk, 0..=256, regardless of `slime`. */
  coveredBlocks: number;
}>;

export type ChunkMap = Readonly<{
  centerX: number;
  centerZ: number;
  /** Chunk coordinates of the first cell (lowest x and z). */
  originChunkX: number;
  originChunkZ: number;
  /** Cells per row; rows are indexed by chunk z. */
  width: number;
  height: number;
  /** Row-major cells, width * height entries. */
  cells: readonly ChunkCell[];
}>;

export type ChunkMapResponse = Readonly<{
  seed: ResolvedSeed;
  map: ChunkMap;
}>;

/** Stable failure identifiers emitted by the host; see `src-tauri/src/error.rs`. */
export const APP_ERROR_CODES = [
  "seed_empty",
  "region_invalid",
  "coordinate_out_of_bounds",
  "region_too_large",
  "coverage_invalid",
  "coverage_too_large",
  "limit_invalid",
  "search_too_large",
  "internal",
  // Frontend-only: the app is running outside Tauri without a preview host.
  "host_unsupported",
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

export class AppError extends Error {
  readonly code: AppErrorCode | "unknown";

  constructor(code: AppErrorCode | "unknown", message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

/** Validation limits enforced by the host; mirrored here for early feedback. */
export const LIMITS = {
  maxOuterRadius: 512,
  maxRegionSide: 32_768,
  maxCoordinate: 30_000_000,
  maxResultLimit: 100,
} as const;

export const CHUNK_SIZE = 16;

export type AppGateway = Readonly<{
  searchSlimeChunks: (request: SearchRequest) => Promise<SearchResponse>;
  getChunkMap: (request: ChunkMapRequest) => Promise<ChunkMapResponse>;
}>;

export function isAppErrorCode(value: unknown): value is AppErrorCode {
  return (
    typeof value === "string" &&
    (APP_ERROR_CODES as readonly string[]).includes(value)
  );
}

/** Wraps any thrown value in an AppError so callers only handle one shape. */
export function toAppError(cause: unknown): AppError {
  if (cause instanceof AppError) {
    return cause;
  }

  if (
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    "message" in cause &&
    typeof cause.message === "string"
  ) {
    return new AppError(
      isAppErrorCode(cause.code) ? cause.code : "unknown",
      cause.message,
    );
  }

  return new AppError(
    "unknown",
    cause instanceof Error ? cause.message : String(cause),
  );
}
