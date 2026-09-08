import { expect, test } from "vitest";
import {
  COVERAGE_PRESET_IDS,
  COVERAGE_PRESETS,
  coverageForPreset,
  presetForCoverage,
} from "./coveragePresets";

test("lists every preset once, in display order", () => {
  expect(COVERAGE_PRESETS.map((preset) => preset.id)).toEqual([
    ...COVERAGE_PRESET_IDS,
  ]);
});

test.each([
  ["spawnSphere", { innerRadius: 0, outerRadius: 128 }],
  ["spawnRing", { innerRadius: 24, outerRadius: 128 }],
] as const)(
  "%s stands for fixed radii and is recognized from them",
  (id, coverage) => {
    expect(coverageForPreset(id)).toEqual(coverage);
    expect(presetForCoverage(coverage)).toBe(id);
  },
);

test("custom has no fixed radii", () => {
  expect(coverageForPreset("custom")).toBeNull();
});

test.each([
  { innerRadius: 0, outerRadius: 127 },
  { innerRadius: 1, outerRadius: 128 },
  { innerRadius: 24, outerRadius: 129 },
  { innerRadius: Number.NaN, outerRadius: 128 },
])("falls back to custom for %o", (coverage) => {
  expect(presetForCoverage(coverage)).toBe("custom");
});
