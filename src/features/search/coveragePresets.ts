import type { UiStaticMessageKey } from "../../i18n/uiText";
import type { Coverage } from "../../platform/gateway";

export const COVERAGE_PRESET_IDS = [
  "spawnSphere",
  "spawnRing",
  "custom",
] as const;

export type CoveragePresetId = (typeof COVERAGE_PRESET_IDS)[number];

export type CoveragePreset = Readonly<{
  id: CoveragePresetId;
  /** Fixed radii, or null for the custom preset that keeps what the user typed. */
  coverage: Coverage | null;
  labelKey: UiStaticMessageKey;
  descriptionKey: UiStaticMessageKey;
}>;

export const COVERAGE_PRESETS: readonly CoveragePreset[] = [
  {
    id: "spawnSphere",
    coverage: { innerRadius: 0, outerRadius: 128 },
    labelKey: "form.coverage.preset.spawnSphere",
    descriptionKey: "form.coverage.preset.spawnSphere.description",
  },
  {
    id: "spawnRing",
    coverage: { innerRadius: 24, outerRadius: 128 },
    labelKey: "form.coverage.preset.spawnRing",
    descriptionKey: "form.coverage.preset.spawnRing.description",
  },
  {
    id: "custom",
    coverage: null,
    labelKey: "form.coverage.preset.custom",
    descriptionKey: "form.coverage.preset.custom.description",
  },
];

/** The radii a preset stands for; null for `custom`. */
export function coverageForPreset(id: CoveragePresetId): Coverage | null {
  return COVERAGE_PRESETS.find((preset) => preset.id === id)?.coverage ?? null;
}

/** The preset matching a pair of radii exactly, otherwise `custom`. */
export function presetForCoverage(coverage: Coverage): CoveragePresetId {
  const match = COVERAGE_PRESETS.find(
    (preset) =>
      preset.coverage !== null &&
      preset.coverage.innerRadius === coverage.innerRadius &&
      preset.coverage.outerRadius === coverage.outerRadius,
  );
  return match?.id ?? "custom";
}
