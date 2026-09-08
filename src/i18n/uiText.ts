// Every user-visible string lives here so the UI can be localized in the
// frontend. `uiText` reads the reactive locale, so templates and computed
// values re-render when the user switches language.

import { formatInteger } from "./format";
import { locale } from "./locale";
import { LIMITS, type AppError } from "../platform/gateway";

export {
  locale,
  setLocale,
  SUPPORTED_LOCALES,
  localeForLanguage,
  type UiLocale,
} from "./locale";

const englishMessages = {
  "app.name": "Slime Chunk Finder",
  "app.tagline":
    "Find the center that covers the most slime-chunk blocks for a world seed.",
  "app.previewData": "Preview data",
  "app.previewData.description":
    "Running in a browser without the app host: results are synthetic and do not match the game.",
  "app.disclaimer":
    "Coverage is a single-layer 2D model of theoretical coverage; it does not predict farm rates.",

  "locale.switchLabel": "中文",
  "locale.switchDescription": "Switch the interface to Simplified Chinese",

  "error.seedEmpty": "Enter a world seed.",
  "error.regionInvalid":
    "The search region is invalid: each minimum must not exceed its maximum.",
  "error.coordinateOutOfBounds": ({ max }: { max: string }) =>
    `Coordinates must stay within ±${max} blocks.`,
  "error.regionTooLarge": ({ max }: { max: string }) =>
    `Each side of the search region must be at most ${max} blocks.`,
  "error.coverageInvalid":
    "The coverage radii are invalid: the outer radius must be at least 1 and not smaller than the inner radius.",
  "error.coverageTooLarge": ({ max }: { max: string }) =>
    `The outer radius must be at most ${max} blocks.`,
  "error.limitInvalid": ({ max }: { max: string }) =>
    `The result limit must be between 1 and ${max}.`,
  "error.searchTooLarge":
    "This search is too large. Shrink the region or the coverage and try again.",
  "error.internal": ({ message }: { message: string }) =>
    `The search failed unexpectedly: ${message}`,
  "error.hostUnsupported":
    "This page must run inside the Slime Chunk Finder app.",

  "validation.seedRequired": "Enter a world seed.",
  "validation.integer": "Enter a whole number.",
  "validation.coordinateOutOfBounds": ({ max }: { max: string }) =>
    `Must be within ±${max}.`,
  "validation.maxBelowMin": ({ axis }: { axis: string }) =>
    `${axis} max must not be less than ${axis} min.`,
  "validation.regionSideTooLarge": ({
    axis,
    max,
  }: {
    axis: string;
    max: string;
  }) => `The ${axis} range spans more than ${max} blocks.`,
  "validation.outerRadiusRange": ({ max }: { max: string }) =>
    `Outer radius must be between 1 and ${max}.`,
  "validation.innerRadiusRange":
    "Inner radius must be between 0 and the outer radius.",
  "validation.limitRange": ({ max }: { max: string }) =>
    `Result limit must be between 1 and ${max}.`,

  "form.title": "Search",
  "form.description":
    "Enter a seed and a region; every center position inside it is scored.",
  "form.seed.label": "World seed",
  "form.seed.placeholder": "e.g. 8675309 or any text",
  "form.seed.description": "Text seeds are hashed the way the game does it.",
  "form.region.legend": "Search region",
  "form.region.description": "Block coordinates, inclusive.",
  "form.region.minX": "X min",
  "form.region.maxX": "X max",
  "form.region.minZ": "Z min",
  "form.region.maxZ": "Z max",
  "form.coverage.legend": "Coverage",
  "form.coverage.description":
    "Radii in blocks; an inner radius of 0 is a full circle.",
  "form.coverage.presetLegend": "Preset",
  "form.coverage.preset.spawnSphere": "128 circle",
  "form.coverage.preset.spawnSphere.description":
    "The player spawn range: a 128-block circle around the center.",
  "form.coverage.preset.spawnRing": "24–128 ring",
  "form.coverage.preset.spawnRing.description":
    "The spawn range without the 24-block no-spawn zone around the center.",
  "form.coverage.preset.custom": "Custom",
  "form.coverage.preset.custom.description":
    "Set the inner and outer radius below.",
  "form.coverage.innerRadius": "Inner radius",
  "form.coverage.outerRadius": "Outer radius",
  "form.limit.label": "Result limit",
  "form.limit.description": ({ max }: { max: string }) =>
    `Best positions to list, 1–${max}.`,
  "form.submit": "Search",
  "form.submitting": "Searching…",

  "results.title": "Results",
  "results.description": "Best centers first, by covered slime-chunk blocks.",
  "results.empty": "Run a search to list the best center positions.",
  "results.searching": "Searching…",
  "results.none": "No position in this region covers a slime chunk.",
  "results.errorTitle": "Search failed",
  "results.summary.seedNumeric": ({ value }: { value: string }) =>
    `Seed ${value}`,
  "results.summary.seedText": ({
    input,
    value,
  }: {
    input: string;
    value: string;
  }) => `Seed ${value} (hashed from “${input}”)`,
  "results.summary.coverage": ({
    blocks,
    inner,
    outer,
  }: {
    blocks: string;
    inner: string;
    outer: string;
  }) => `Coverage ${inner}–${outer} blocks · ${blocks} block positions max`,
  "results.summary.stats": ({
    ms,
    positions,
  }: {
    ms: string;
    positions: string;
  }) => `${positions} positions evaluated in ${ms} ms`,
  "results.tableLabel": "Best center positions",
  "results.selectHint": "Select a row to view its chunk map.",
  "results.columns.rank": "Rank",
  "results.columns.x": "X",
  "results.columns.z": "Z",
  "results.columns.coveredBlocks": "Covered blocks",
  "results.columns.fullChunks": "Full chunks",
  "results.columns.partialChunks": "Partial chunks",
  "results.coveredShare": ({ percent }: { percent: string }) =>
    `${percent} of max`,

  "map.title": "Chunk map",
  "map.description":
    "Chunks around the selected center; labels are chunk coordinates.",
  "map.empty": "Select a result to see its chunks.",
  "map.loading": "Loading chunk map…",
  "map.errorTitle": "Chunk map failed",
  "map.ariaLabel": ({ x, z }: { x: string; z: string }) =>
    `Chunk map around ${x}, ${z}`,
  "map.cellTitle": ({
    chunkX,
    chunkZ,
    coveredBlocks,
    slime,
  }: {
    chunkX: string;
    chunkZ: string;
    coveredBlocks: string;
    slime: string;
  }) =>
    `Chunk ${chunkX}, ${chunkZ} · ${slime} · ${coveredBlocks} covered blocks`,
  "map.slimeYes": "slime chunk",
  "map.slimeNo": "not a slime chunk",
  "map.legend.slimeFull": "Slime chunk, fully covered",
  "map.legend.slimePartial": "Slime chunk, partially covered",
  "map.legend.coveredOther": "Covered, not a slime chunk",
  "map.legend.uncovered": "Not covered",
  "map.legend.center": "Center and coverage boundary",

  "notFound.eyebrow": "Page not found",
  "notFound.title": "This route does not exist",
  "notFound.backToSearch": "Back to search",
} as const;

type EnglishMessages = typeof englishMessages;

export type UiMessageKey = keyof EnglishMessages;

type UiMessageFormatter = (...parameters: never[]) => string;

export type UiFormattedMessageKey = {
  [Key in UiMessageKey]: EnglishMessages[Key] extends UiMessageFormatter
    ? Key
    : never;
}[UiMessageKey];

export type UiStaticMessageKey = Exclude<UiMessageKey, UiFormattedMessageKey>;

type UiFormattedMessageArguments<Key extends UiFormattedMessageKey> =
  EnglishMessages[Key] extends (...parameters: infer Arguments) => string
    ? Arguments
    : never;

/** Every other locale must define exactly the English keys and signatures. */
export type UiMessageTable = {
  readonly [
    Key in UiMessageKey
  ]: EnglishMessages[Key] extends UiMessageFormatter
    ? EnglishMessages[Key]
    : string;
};

const chineseMessages: UiMessageTable = {
  "app.name": "史莱姆区块查找器",
  "app.tagline": "为任意世界种子找出覆盖史莱姆区块方块最多的中心点。",
  "app.previewData": "预览数据",
  "app.previewData.description":
    "当前在浏览器中运行，未连接应用宿主：结果为合成数据，与游戏不符。",
  "app.disclaimer": "覆盖范围是单层二维的理论模型，不预测刷怪塔的产率。",

  "locale.switchLabel": "English",
  "locale.switchDescription": "将界面切换为英文",

  "error.seedEmpty": "请输入世界种子。",
  "error.regionInvalid": "搜索范围无效：最小值不能大于最大值。",
  "error.coordinateOutOfBounds": ({ max }) => `坐标必须在 ±${max} 方块以内。`,
  "error.regionTooLarge": ({ max }) => `搜索范围每边最多 ${max} 方块。`,
  "error.coverageInvalid": "覆盖半径无效：外半径至少为 1，且不能小于内半径。",
  "error.coverageTooLarge": ({ max }) => `外半径最多 ${max} 方块。`,
  "error.limitInvalid": ({ max }) => `结果数量必须在 1 到 ${max} 之间。`,
  "error.searchTooLarge": "本次搜索规模过大，请缩小搜索范围或覆盖半径后重试。",
  "error.internal": ({ message }) => `搜索意外失败：${message}`,
  "error.hostUnsupported": "此页面必须在史莱姆区块查找器应用内运行。",

  "validation.seedRequired": "请输入世界种子。",
  "validation.integer": "请输入整数。",
  "validation.coordinateOutOfBounds": ({ max }) => `必须在 ±${max} 以内。`,
  "validation.maxBelowMin": ({ axis }) =>
    `${axis} 最大值不能小于 ${axis} 最小值。`,
  "validation.regionSideTooLarge": ({ axis, max }) =>
    `${axis} 方向的跨度超过 ${max} 方块。`,
  "validation.outerRadiusRange": ({ max }) => `外半径必须在 1 到 ${max} 之间。`,
  "validation.innerRadiusRange": "内半径必须在 0 到外半径之间。",
  "validation.limitRange": ({ max }) => `结果数量必须在 1 到 ${max} 之间。`,

  "form.title": "搜索",
  "form.description": "输入种子和搜索范围，范围内的每个中心点都会被评分。",
  "form.seed.label": "世界种子",
  "form.seed.placeholder": "例如 8675309 或任意文本",
  "form.seed.description": "文本种子会按游戏的方式转换为数字种子。",
  "form.region.legend": "搜索范围",
  "form.region.description": "方块坐标，包含边界。",
  "form.region.minX": "X 最小值",
  "form.region.maxX": "X 最大值",
  "form.region.minZ": "Z 最小值",
  "form.region.maxZ": "Z 最大值",
  "form.coverage.legend": "覆盖范围",
  "form.coverage.description": "半径单位为方块；内半径为 0 时为完整圆形。",
  "form.coverage.presetLegend": "预设",
  "form.coverage.preset.spawnSphere": "128 圆形",
  "form.coverage.preset.spawnSphere.description":
    "玩家生成范围：以中心为圆心、半径 128 格的圆形。",
  "form.coverage.preset.spawnRing": "24–128 圆环",
  "form.coverage.preset.spawnRing.description":
    "生成范围中排除中心周围 24 格禁刷区后的圆环。",
  "form.coverage.preset.custom": "自定义",
  "form.coverage.preset.custom.description": "在下方设置内半径和外半径。",
  "form.coverage.innerRadius": "内半径",
  "form.coverage.outerRadius": "外半径",
  "form.limit.label": "结果数量",
  "form.limit.description": ({ max }) => `列出的最佳位置数，1–${max}。`,
  "form.submit": "搜索",
  "form.submitting": "搜索中…",

  "results.title": "结果",
  "results.description": "按覆盖的史莱姆区块方块数从高到低排列。",
  "results.empty": "运行搜索以列出最佳中心点。",
  "results.searching": "搜索中…",
  "results.none": "该范围内没有任何位置能覆盖史莱姆区块。",
  "results.errorTitle": "搜索失败",
  "results.summary.seedNumeric": ({ value }) => `种子 ${value}`,
  "results.summary.seedText": ({ input, value }) =>
    `种子 ${value}（由文本“${input}”转换）`,
  "results.summary.coverage": ({ blocks, inner, outer }) =>
    `覆盖 ${inner}–${outer} 方块 · 最多 ${blocks} 个方块位置`,
  "results.summary.stats": ({ ms, positions }) =>
    `已评估 ${positions} 个位置，耗时 ${ms} 毫秒`,
  "results.tableLabel": "最佳中心点",
  "results.selectHint": "选择一行以查看其区块地图。",
  "results.columns.rank": "排名",
  "results.columns.x": "X",
  "results.columns.z": "Z",
  "results.columns.coveredBlocks": "覆盖方块",
  "results.columns.fullChunks": "完整区块",
  "results.columns.partialChunks": "部分区块",
  "results.coveredShare": ({ percent }) => `占最大值 ${percent}`,

  "map.title": "区块地图",
  "map.description": "所选中心周围的区块；标注为区块坐标。",
  "map.empty": "选择一个结果以查看其区块。",
  "map.loading": "正在加载区块地图…",
  "map.errorTitle": "区块地图加载失败",
  "map.ariaLabel": ({ x, z }) => `以 ${x}, ${z} 为中心的区块地图`,
  "map.cellTitle": ({ chunkX, chunkZ, coveredBlocks, slime }) =>
    `区块 ${chunkX}, ${chunkZ} · ${slime} · 覆盖 ${coveredBlocks} 方块`,
  "map.slimeYes": "史莱姆区块",
  "map.slimeNo": "非史莱姆区块",
  "map.legend.slimeFull": "史莱姆区块，完全覆盖",
  "map.legend.slimePartial": "史莱姆区块，部分覆盖",
  "map.legend.coveredOther": "已覆盖，非史莱姆区块",
  "map.legend.uncovered": "未覆盖",
  "map.legend.center": "中心与覆盖边界",

  "notFound.eyebrow": "页面不存在",
  "notFound.title": "该路径不存在",
  "notFound.backToSearch": "返回搜索",
};

export const uiMessageTables: Readonly<Record<"en" | "zh-CN", UiMessageTable>> =
  {
    en: englishMessages,
    "zh-CN": chineseMessages,
  };

export function uiText(key: UiStaticMessageKey): string;
export function uiText<Key extends UiFormattedMessageKey>(
  key: Key,
  ...args: UiFormattedMessageArguments<Key>
): string;
export function uiText(key: UiMessageKey, ...args: unknown[]): string {
  const message = uiMessageTables[locale.value][key];

  if (typeof message === "function") {
    // The overloads preserve exact key/argument checking for callers. This
    // implementation only dispatches values from the private typed catalog.
    const formatMessage = message as unknown as (
      ...parameters: unknown[]
    ) => string;

    return formatMessage(...args);
  }

  return message;
}

/**
 * Localizes a host failure by its stable code. Unknown codes keep the host's
 * own (English) message because nothing better is known about them.
 */
export function appErrorMessage(error: AppError): string {
  switch (error.code) {
    case "seed_empty":
      return uiText("error.seedEmpty");
    case "region_invalid":
      return uiText("error.regionInvalid");
    case "coordinate_out_of_bounds":
      return uiText("error.coordinateOutOfBounds", {
        max: formatInteger(LIMITS.maxCoordinate),
      });
    case "region_too_large":
      return uiText("error.regionTooLarge", {
        max: formatInteger(LIMITS.maxRegionSide),
      });
    case "coverage_invalid":
      return uiText("error.coverageInvalid");
    case "coverage_too_large":
      return uiText("error.coverageTooLarge", {
        max: formatInteger(LIMITS.maxOuterRadius),
      });
    case "limit_invalid":
      return uiText("error.limitInvalid", {
        max: formatInteger(LIMITS.maxResultLimit),
      });
    case "search_too_large":
      return uiText("error.searchTooLarge");
    case "internal":
      return uiText("error.internal", { message: error.message });
    case "host_unsupported":
      return uiText("error.hostUnsupported");
    case "unknown":
      return error.message;
  }
}
