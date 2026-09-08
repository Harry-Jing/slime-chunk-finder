// @vitest-environment happy-dom

import { beforeEach, expect, test } from "vitest";
import { APP_ERROR_CODES, AppError } from "../platform/gateway";
import { LOCALE_STORAGE_KEY } from "./locale";
import {
  appErrorMessage,
  locale,
  localeForLanguage,
  setLocale,
  SUPPORTED_LOCALES,
  uiMessageTables,
  uiText,
} from "./uiText";

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
});

test("every locale defines exactly the English keys", () => {
  const englishKeys = Object.keys(uiMessageTables.en).sort();

  for (const supported of SUPPORTED_LOCALES) {
    expect(Object.keys(uiMessageTables[supported]).sort()).toEqual(englishKeys);
  }
});

test("every static message is non-empty and formatters agree on their kind", () => {
  for (const supported of SUPPORTED_LOCALES) {
    for (const [key, message] of Object.entries(uiMessageTables[supported])) {
      const english =
        uiMessageTables.en[key as keyof typeof uiMessageTables.en];
      expect(typeof message, `${supported} ${key}`).toBe(typeof english);
      if (typeof message === "string") {
        expect(message.trim().length, `${supported} ${key}`).toBeGreaterThan(0);
      }
    }
  }
});

test("formatted messages interpolate their parameters in both locales", () => {
  expect(uiText("results.summary.seedNumeric", { value: "42" })).toBe(
    "Seed 42",
  );
  expect(
    uiText("validation.regionSideTooLarge", { axis: "Z", max: "32,768" }),
  ).toBe("The Z range spans more than 32,768 blocks.");

  setLocale("zh-CN");

  expect(uiText("results.summary.seedNumeric", { value: "42" })).toBe(
    "种子 42",
  );
  expect(
    uiText("validation.regionSideTooLarge", { axis: "Z", max: "32,768" }),
  ).toBe("Z 方向的跨度超过 32,768 方块。");
});

test("setLocale switches messages, persists the choice, and tags the document", () => {
  setLocale("zh-CN");

  expect(locale.value).toBe("zh-CN");
  expect(uiText("form.submit")).toBe("搜索");
  expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh-CN");
  expect(document.documentElement.lang).toBe("zh-CN");

  setLocale("en");

  expect(uiText("form.submit")).toBe("Search");
  expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  expect(document.documentElement.lang).toBe("en");
});

test.each([
  ["zh-CN", "zh-CN"],
  ["zh", "zh-CN"],
  ["ZH-Hant-TW", "zh-CN"],
  ["en-US", "en"],
  ["fr", "en"],
  [undefined, "en"],
] as const)("localeForLanguage(%j) picks %s", (language, expected) => {
  expect(localeForLanguage(language)).toBe(expected);
});

test("maps every host error code to a localized message in both locales", () => {
  for (const supported of SUPPORTED_LOCALES) {
    setLocale(supported);
    for (const code of APP_ERROR_CODES) {
      const message = appErrorMessage(new AppError(code, "host message"));
      expect(message.trim().length, `${supported} ${code}`).toBeGreaterThan(0);
      expect(message, `${supported} ${code}`).not.toBe(code);
    }
  }
});

test("keeps the host message for unknown codes and quotes it for internal ones", () => {
  expect(appErrorMessage(new AppError("unknown", "Something odd."))).toBe(
    "Something odd.",
  );
  expect(appErrorMessage(new AppError("internal", "disk on fire"))).toBe(
    "The search failed unexpectedly: disk on fire",
  );
});

test("limit messages carry the host limits", () => {
  expect(appErrorMessage(new AppError("region_too_large", ""))).toContain(
    "32,768",
  );
  expect(appErrorMessage(new AppError("coverage_too_large", ""))).toContain(
    "512",
  );
  expect(appErrorMessage(new AppError("limit_invalid", ""))).toContain("100");
  expect(
    appErrorMessage(new AppError("coordinate_out_of_bounds", "")),
  ).toContain("30,000,000");
});
