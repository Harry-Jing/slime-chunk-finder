import { beforeAll, expect, test } from "vitest";
import { setLocale } from "../../i18n/uiText";
import { LIMITS } from "../../platform/gateway";
import { coverageForPreset } from "./coveragePresets";
import {
  createDefaultSearchForm,
  toSearchRequest,
  validateSearchForm,
  type SearchFormField,
  type SearchFormModel,
} from "./searchForm";

type NumericField = Exclude<SearchFormField, "seed" | "preset">;

const NUMERIC_FIELDS: readonly NumericField[] = [
  "minX",
  "maxX",
  "minZ",
  "maxZ",
  "innerRadius",
  "outerRadius",
  "limit",
];

beforeAll(() => {
  setLocale("en");
});

function validModel(overrides: Partial<SearchFormModel> = {}): SearchFormModel {
  return { ...createDefaultSearchForm(), seed: "8675309", ...overrides };
}

function withNumber(field: NumericField, value: number): SearchFormModel {
  const model = validModel();
  model[field] = value;
  return model;
}

function errorNames(model: SearchFormModel): SearchFormField[] {
  return validateSearchForm(model).map((error) => error.name);
}

test("defaults to a 4001-block square around the origin and the spawn sphere", () => {
  const form = createDefaultSearchForm();

  expect(form).toEqual({
    seed: "",
    minX: -2000,
    maxX: 2000,
    minZ: -2000,
    maxZ: 2000,
    preset: "spawnSphere",
    innerRadius: 0,
    outerRadius: 128,
    limit: 20,
  });
  expect(coverageForPreset(form.preset)).toEqual({
    innerRadius: form.innerRadius,
    outerRadius: form.outerRadius,
  });
});

test("accepts a valid model", () => {
  expect(validateSearchForm(validModel())).toEqual([]);
});

test.each(["", "   ", "\t\n"])("rejects the blank seed %j", (seed) => {
  expect(validateSearchForm(validModel({ seed }))).toEqual([
    { name: "seed", message: "Enter a world seed." },
  ]);
});

test.each(NUMERIC_FIELDS)("requires %s to be a whole number", (field) => {
  expect(errorNames(withNumber(field, 1.5))).toEqual([field]);
  expect(errorNames(withNumber(field, Number.NaN))).toEqual([field]);
  // A cleared number input hands back undefined despite the model's type.
  expect(errorNames(withNumber(field, undefined as unknown as number))).toEqual(
    [field],
  );
  expect(validateSearchForm(withNumber(field, 1.5))[0]?.message).toBe(
    "Enter a whole number.",
  );
});

test.each(["minX", "maxX", "minZ", "maxZ"] as const)(
  "keeps %s within the host coordinate bounds",
  (field) => {
    const sign = field.startsWith("min") ? -1 : 1;
    const outside = sign * (LIMITS.maxCoordinate + 1);

    expect(validateSearchForm(withNumber(field, outside))).toEqual([
      { name: field, message: "Must be within ±30,000,000." },
    ]);
  },
);

test("accepts coordinates on the bounds", () => {
  expect(
    validateSearchForm(
      validModel({
        minX: -LIMITS.maxCoordinate,
        maxX: -LIMITS.maxCoordinate + 100,
        minZ: LIMITS.maxCoordinate - 100,
        maxZ: LIMITS.maxCoordinate,
      }),
    ),
  ).toEqual([]);
});

test.each([
  ["X", { minX: 10, maxX: 9 }],
  ["Z", { minZ: 0, maxZ: -1 }],
] as const)(
  "requires the %s minimum not to exceed its maximum",
  (axis, region) => {
    expect(validateSearchForm(validModel(region))).toEqual([
      {
        name: `max${axis}`,
        message: `${axis} max must not be less than ${axis} min.`,
      },
    ]);
    expect(validateSearchForm(validModel({ minX: 5, maxX: 5 }))).toEqual([]);
  },
);

test.each(["X", "Z"] as const)(
  "limits the %s side to the host's maximum region side",
  (axis) => {
    const largest = {
      [`min${axis}`]: 0,
      [`max${axis}`]: LIMITS.maxRegionSide - 1,
    };
    const tooLarge = {
      [`min${axis}`]: 0,
      [`max${axis}`]: LIMITS.maxRegionSide,
    };

    expect(validateSearchForm(validModel(largest))).toEqual([]);
    expect(validateSearchForm(validModel(tooLarge))).toEqual([
      {
        name: `max${axis}`,
        message: `The ${axis} range spans more than 32,768 blocks.`,
      },
    ]);
  },
);

test("keeps the outer radius between 1 and the host maximum", () => {
  expect(validateSearchForm(withNumber("outerRadius", 0))).toEqual([
    { name: "outerRadius", message: "Outer radius must be between 1 and 512." },
  ]);
  expect(
    errorNames(withNumber("outerRadius", LIMITS.maxOuterRadius + 1)),
  ).toEqual(["outerRadius"]);
  expect(validateSearchForm(withNumber("outerRadius", 1))).toEqual([]);
  expect(
    validateSearchForm(withNumber("outerRadius", LIMITS.maxOuterRadius)),
  ).toEqual([]);
});

test("keeps the inner radius between 0 and the outer radius", () => {
  expect(validateSearchForm(withNumber("innerRadius", -1))).toEqual([
    {
      name: "innerRadius",
      message: "Inner radius must be between 0 and the outer radius.",
    },
  ]);
  expect(errorNames(withNumber("innerRadius", 129))).toEqual(["innerRadius"]);
  expect(validateSearchForm(withNumber("innerRadius", 128))).toEqual([]);
  // An invalid outer radius is reported once, not again through the inner one.
  expect(errorNames(validModel({ innerRadius: 5, outerRadius: 0 }))).toEqual([
    "outerRadius",
  ]);
});

test("keeps the result limit between 1 and the host maximum", () => {
  expect(validateSearchForm(withNumber("limit", 0))).toEqual([
    { name: "limit", message: "Result limit must be between 1 and 100." },
  ]);
  expect(errorNames(withNumber("limit", LIMITS.maxResultLimit + 1))).toEqual([
    "limit",
  ]);
  expect(validateSearchForm(withNumber("limit", 1))).toEqual([]);
  expect(
    validateSearchForm(withNumber("limit", LIMITS.maxResultLimit)),
  ).toEqual([]);
});

test("reports independent problems together", () => {
  expect(
    errorNames(
      validModel({ seed: " ", maxZ: -3000, outerRadius: 0, limit: 0 }),
    ),
  ).toEqual(["seed", "maxZ", "outerRadius", "limit"]);
});

test("localizes messages through the active locale", () => {
  setLocale("zh-CN");
  try {
    expect(validateSearchForm(validModel({ seed: "" }))).toEqual([
      { name: "seed", message: "请输入世界种子。" },
    ]);
  } finally {
    setLocale("en");
  }
});

test("builds the host request from the model verbatim", () => {
  expect(
    toSearchRequest(
      validModel({
        seed: " Glacier ",
        minX: -10,
        maxX: 20,
        minZ: 30,
        maxZ: 40,
        preset: "custom",
        innerRadius: 8,
        outerRadius: 64,
        limit: 3,
      }),
    ),
  ).toEqual({
    seed: " Glacier ",
    region: { minX: -10, maxX: 20, minZ: 30, maxZ: 40 },
    coverage: { innerRadius: 8, outerRadius: 64 },
    limit: 3,
  });
});
