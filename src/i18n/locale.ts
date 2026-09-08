// The active UI language. It is a plain reactive ref (no store framework) so
// `uiText` and the Nuxt UI locale can follow it, and it survives restarts via
// localStorage when that is available.

import { ref } from "vue";

export const SUPPORTED_LOCALES = ["zh-CN", "en"] as const;

export type UiLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_STORAGE_KEY = "slime-chunk-finder.locale";

export function isUiLocale(value: unknown): value is UiLocale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

/** Picks the supported locale closest to a BCP 47 language tag. */
export function localeForLanguage(language: string | undefined): UiLocale {
  return language?.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

function readStoredLocale(): UiLocale | null {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    return isUiLocale(stored) ? stored : null;
  } catch {
    // Storage can be missing or blocked (tests, restricted webviews).
    return null;
  }
}

function writeStoredLocale(value: UiLocale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, value);
  } catch {
    // Without storage the choice simply lasts for this session.
  }
}

function applyDocumentLanguage(value: UiLocale) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = value;
  }
}

function initialLocale(): UiLocale {
  return (
    readStoredLocale() ??
    localeForLanguage(
      typeof navigator === "undefined" ? undefined : navigator.language,
    )
  );
}

export const locale = ref<UiLocale>(initialLocale());

applyDocumentLanguage(locale.value);

export function setLocale(next: UiLocale) {
  locale.value = next;
  writeStoredLocale(next);
  applyDocumentLanguage(next);
}
