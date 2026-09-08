import { locale, type UiLocale } from "./locale";

const integerFormatters = new Map<UiLocale, Intl.NumberFormat>();
const percentFormatters = new Map<UiLocale, Intl.NumberFormat>();

function formatter(
  cache: Map<UiLocale, Intl.NumberFormat>,
  options: Intl.NumberFormatOptions,
) {
  const current = locale.value;
  let cached = cache.get(current);
  if (cached === undefined) {
    cached = new Intl.NumberFormat(current, options);
    cache.set(current, cached);
  }
  return cached;
}

export function formatInteger(value: number) {
  return formatter(integerFormatters, { maximumFractionDigits: 0 }).format(
    value,
  );
}

/** Formats a 0..1 ratio as a percentage with at most one decimal. */
export function formatPercent(ratio: number) {
  return formatter(percentFormatters, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(ratio);
}
