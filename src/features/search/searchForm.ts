// The search form model and its validation. Validation is a plain function so
// it can feed Nuxt UI's `UForm` (`validate` prop) and be unit-tested directly.

import { formatInteger } from "../../i18n/format";
import { uiText } from "../../i18n/uiText";
import { LIMITS, type SearchRequest } from "../../platform/gateway";
import type { CoveragePresetId } from "./coveragePresets";

export type SearchFormModel = {
  seed: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  preset: CoveragePresetId;
  innerRadius: number;
  outerRadius: number;
  limit: number;
};

export type SearchFormField = keyof SearchFormModel;

/** Matches Nuxt UI's `FormError`, so the list can be returned to `UForm`. */
export type FormError = Readonly<{
  name: SearchFormField;
  message: string;
}>;

export const DEFAULT_REGION_HALF_SIZE = 2_000;
export const DEFAULT_RESULT_LIMIT = 20;

export function createDefaultSearchForm(): SearchFormModel {
  return {
    seed: "",
    minX: -DEFAULT_REGION_HALF_SIZE,
    maxX: DEFAULT_REGION_HALF_SIZE,
    minZ: -DEFAULT_REGION_HALF_SIZE,
    maxZ: DEFAULT_REGION_HALF_SIZE,
    preset: "spawnSphere",
    innerRadius: 0,
    outerRadius: 128,
    limit: DEFAULT_RESULT_LIMIT,
  };
}

const AXES = ["X", "Z"] as const;

// Number inputs hand back `undefined` or NaN once the user clears them, so
// every numeric rule starts from this check instead of trusting the type.
function isInteger(value: number): boolean {
  return Number.isInteger(value);
}

export function validateSearchForm(model: SearchFormModel): FormError[] {
  const errors: FormError[] = [];
  const fail = (name: SearchFormField, message: string) => {
    errors.push({ name, message });
  };

  if (model.seed.trim().length === 0) {
    fail("seed", uiText("validation.seedRequired"));
  }

  for (const axis of AXES) {
    const minField = `min${axis}` as const;
    const maxField = `max${axis}` as const;
    let bothValid = true;

    for (const field of [minField, maxField]) {
      const value = model[field];
      if (!isInteger(value)) {
        fail(field, uiText("validation.integer"));
        bothValid = false;
      } else if (Math.abs(value) > LIMITS.maxCoordinate) {
        fail(
          field,
          uiText("validation.coordinateOutOfBounds", {
            max: formatInteger(LIMITS.maxCoordinate),
          }),
        );
        bothValid = false;
      }
    }

    if (!bothValid) {
      continue;
    }
    const min = model[minField];
    const max = model[maxField];
    if (min > max) {
      fail(maxField, uiText("validation.maxBelowMin", { axis }));
    } else if (max - min + 1 > LIMITS.maxRegionSide) {
      fail(
        maxField,
        uiText("validation.regionSideTooLarge", {
          axis,
          max: formatInteger(LIMITS.maxRegionSide),
        }),
      );
    }
  }

  let outerValid = false;
  if (!isInteger(model.outerRadius)) {
    fail("outerRadius", uiText("validation.integer"));
  } else if (
    model.outerRadius < 1 ||
    model.outerRadius > LIMITS.maxOuterRadius
  ) {
    fail(
      "outerRadius",
      uiText("validation.outerRadiusRange", {
        max: formatInteger(LIMITS.maxOuterRadius),
      }),
    );
  } else {
    outerValid = true;
  }

  if (!isInteger(model.innerRadius)) {
    fail("innerRadius", uiText("validation.integer"));
  } else if (
    model.innerRadius < 0 ||
    (outerValid && model.innerRadius > model.outerRadius)
  ) {
    fail("innerRadius", uiText("validation.innerRadiusRange"));
  }

  if (!isInteger(model.limit)) {
    fail("limit", uiText("validation.integer"));
  } else if (model.limit < 1 || model.limit > LIMITS.maxResultLimit) {
    fail(
      "limit",
      uiText("validation.limitRange", {
        max: formatInteger(LIMITS.maxResultLimit),
      }),
    );
  }

  return errors;
}

/** Builds the host request from a model that passed `validateSearchForm`. */
export function toSearchRequest(model: SearchFormModel): SearchRequest {
  return {
    seed: model.seed,
    region: {
      minX: model.minX,
      maxX: model.maxX,
      minZ: model.minZ,
      maxZ: model.maxZ,
    },
    coverage: {
      innerRadius: model.innerRadius,
      outerRadius: model.outerRadius,
    },
    limit: model.limit,
  };
}
