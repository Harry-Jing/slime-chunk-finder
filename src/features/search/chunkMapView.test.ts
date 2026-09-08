import { expect, test } from "vitest";
import type { ChunkMap } from "../../platform/gateway";
import {
  axisLabels,
  cellKind,
  cellOpacity,
  chunkCellViews,
  mapCenter,
  MIN_PARTIAL_OPACITY,
} from "./chunkMapView";

test.each([
  [{ slime: true, coveredBlocks: 256 }, "slimeFull"],
  [{ slime: true, coveredBlocks: 255 }, "slimePartial"],
  [{ slime: true, coveredBlocks: 1 }, "slimePartial"],
  [{ slime: true, coveredBlocks: 0 }, "uncovered"],
  [{ slime: false, coveredBlocks: 256 }, "coveredOther"],
  [{ slime: false, coveredBlocks: 1 }, "coveredOther"],
  [{ slime: false, coveredBlocks: 0 }, "uncovered"],
] as const)("classifies %o as %s", (cell, kind) => {
  expect(cellKind(cell)).toBe(kind);
});

test("fades partially covered slime chunks by their share, never below the floor", () => {
  expect(cellOpacity({ slime: true, coveredBlocks: 256 })).toBe(1);
  expect(cellOpacity({ slime: true, coveredBlocks: 128 })).toBe(0.5);
  expect(cellOpacity({ slime: true, coveredBlocks: 10 })).toBe(
    MIN_PARTIAL_OPACITY,
  );
  expect(cellOpacity({ slime: false, coveredBlocks: 10 })).toBe(1);
  expect(cellOpacity({ slime: false, coveredBlocks: 0 })).toBe(1);
});

test("lays cells out row-major from the origin chunk", () => {
  const map: ChunkMap = {
    centerX: 5,
    centerZ: 20,
    originChunkX: -1,
    originChunkZ: 1,
    width: 3,
    height: 2,
    cells: [
      { slime: true, coveredBlocks: 256 },
      { slime: false, coveredBlocks: 0 },
      { slime: false, coveredBlocks: 12 },
      { slime: true, coveredBlocks: 64 },
      { slime: false, coveredBlocks: 0 },
      { slime: true, coveredBlocks: 0 },
    ],
  };

  const views = chunkCellViews(map);

  expect(views.map((view) => [view.x, view.y])).toEqual([
    [0, 0],
    [16, 0],
    [32, 0],
    [0, 16],
    [16, 16],
    [32, 16],
  ]);
  expect(views.map((view) => [view.chunkX, view.chunkZ])).toEqual([
    [-1, 1],
    [0, 1],
    [1, 1],
    [-1, 2],
    [0, 2],
    [1, 2],
  ]);
  expect(views.map((view) => view.kind)).toEqual([
    "slimeFull",
    "uncovered",
    "coveredOther",
    "slimePartial",
    "uncovered",
    "uncovered",
  ]);
  expect(views[3]?.opacity).toBe(MIN_PARTIAL_OPACITY);
  expect(mapCenter(map)).toEqual({ x: 21.5, y: 4.5 });
});

test("labels every chunk on small maps and every fourth on large ones", () => {
  expect(axisLabels(-8, 17)).toHaveLength(17);
  expect(axisLabels(-8, 17)[0]).toEqual({ index: 0, chunk: -8 });
  expect(axisLabels(-8, 17)[16]).toEqual({ index: 16, chunk: 8 });

  expect(axisLabels(-10, 21).map((label) => label.chunk)).toEqual([
    -10, -6, -2, 2, 6, 10,
  ]);
});
