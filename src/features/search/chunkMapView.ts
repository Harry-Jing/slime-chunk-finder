// Pure helpers that turn a `ChunkMap` into what the SVG map draws. Kept out
// of the component so the classification and layout can be unit-tested.

import {
  CHUNK_SIZE,
  type ChunkCell,
  type ChunkMap,
} from "../../platform/gateway";

export const BLOCKS_PER_CHUNK = CHUNK_SIZE * CHUNK_SIZE;

/** Partially covered slime chunks never fade below this opacity. */
export const MIN_PARTIAL_OPACITY = 0.3;

/** Maps with more columns than this label only every fourth chunk. */
export const DENSE_LABEL_THRESHOLD = 20;

export type CellKind =
  "slimeFull" | "slimePartial" | "coveredOther" | "uncovered";

export const CELL_FILLS: Readonly<Record<CellKind, string>> = {
  slimeFull: "var(--ui-primary)",
  slimePartial: "var(--ui-primary)",
  coveredOther: "var(--ui-bg-accented)",
  uncovered: "var(--ui-bg-elevated)",
};

export function cellKind(cell: ChunkCell): CellKind {
  if (cell.coveredBlocks <= 0) {
    return "uncovered";
  }
  if (!cell.slime) {
    return "coveredOther";
  }
  return cell.coveredBlocks >= BLOCKS_PER_CHUNK ? "slimeFull" : "slimePartial";
}

export function cellOpacity(cell: ChunkCell): number {
  return cellKind(cell) === "slimePartial"
    ? Math.max(MIN_PARTIAL_OPACITY, cell.coveredBlocks / BLOCKS_PER_CHUNK)
    : 1;
}

export type ChunkCellView = Readonly<{
  key: number;
  /** Top-left corner in block units relative to the map origin. */
  x: number;
  y: number;
  chunkX: number;
  chunkZ: number;
  kind: CellKind;
  fill: string;
  opacity: number;
  cell: ChunkCell;
}>;

export function chunkCellViews(map: ChunkMap): ChunkCellView[] {
  return map.cells.map((cell, index) => {
    const column = index % map.width;
    const row = Math.floor(index / map.width);
    const kind = cellKind(cell);
    return {
      key: index,
      x: column * CHUNK_SIZE,
      y: row * CHUNK_SIZE,
      chunkX: map.originChunkX + column,
      chunkZ: map.originChunkZ + row,
      kind,
      fill: CELL_FILLS[kind],
      opacity: cellOpacity(cell),
      cell,
    };
  });
}

export type AxisLabel = Readonly<{
  /** Cell index along the axis. */
  index: number;
  /** Chunk coordinate shown to the user. */
  chunk: number;
}>;

export function axisLabelStep(cellCount: number): number {
  return cellCount <= DENSE_LABEL_THRESHOLD ? 1 : 4;
}

export function axisLabels(origin: number, cellCount: number): AxisLabel[] {
  const step = axisLabelStep(cellCount);
  const labels: AxisLabel[] = [];
  for (let index = 0; index < cellCount; index += step) {
    labels.push({ index, chunk: origin + index });
  }
  return labels;
}

/** The center block's middle in map units, for the circles and marker. */
export function mapCenter(map: ChunkMap): Readonly<{ x: number; y: number }> {
  return {
    x: map.centerX - map.originChunkX * CHUNK_SIZE + 0.5,
    y: map.centerZ - map.originChunkZ * CHUNK_SIZE + 0.5,
  };
}
