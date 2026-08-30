export type WatermarkPosition =
  | "bottom-corners"
  | "top-corners"
  | "all-corners"
  | "center"
  | "diagonal"
  | "custom";

export type WatermarkStyle = "light" | "dark" | "outline" | "badge";

export type WatermarkTextLayer = {
  id: string;
  text: string;
  x: number;
  y: number;
  scale: number;
};

export type WatermarkSettings = {
  text: string;
  opacity: number;
  textScale: number;
  rotationDegrees: number;
  textsPerLine: number;
  lineCount: number;
  customX: number;
  customY: number;
  position: WatermarkPosition;
  style: WatermarkStyle;
  textLayers: WatermarkTextLayer[];
};

export const MAX_WATERMARK_TEXT_LAYERS = 12;

export const DEFAULT_WATERMARK_SETTINGS: WatermarkSettings = {
  text: "kim cảnh · 0867177174",
  opacity: 0.4,
  textScale: 1,
  rotationDegrees: 0,
  textsPerLine: 1,
  lineCount: 1,
  customX: 0.5,
  customY: 0.5,
  position: "all-corners",
  style: "light",
  textLayers: [],
};

export const WATERMARK_POSITION_OPTIONS: Array<{
  value: WatermarkPosition;
  label: string;
  description: string;
}> = [
  {
    value: "bottom-corners",
    label: "Hai góc dưới",
    description: "Gọn, ít che ảnh nhất",
  },
  {
    value: "top-corners",
    label: "Hai góc trên",
    description: "Phù hợp ảnh có chủ thể ở dưới",
  },
  {
    value: "all-corners",
    label: "Bốn góc",
    description: "Cân bằng giữa bảo vệ và thẩm mỹ",
  },
  {
    value: "center",
    label: "Giữa ảnh",
    description: "Dễ nhận diện trên mọi ảnh",
  },
  {
    value: "diagonal",
    label: "Chéo giữa",
    description: "Bảo vệ mạnh khi gửi preview",
  },
  {
    value: "custom",
    label: "Tùy chỉnh",
    description: "Kéo trực tiếp trên ảnh mẫu",
  },
];

export const WATERMARK_STYLE_OPTIONS: Array<{
  value: WatermarkStyle;
  label: string;
}> = [
  { value: "light", label: "Trắng" },
  { value: "dark", label: "Đen" },
  { value: "outline", label: "Viền chữ" },
  { value: "badge", label: "Nhãn nền" },
];

export function normalizeWatermarkSettings(
  value?: Partial<WatermarkSettings> | null,
): WatermarkSettings {
  const text = value?.text?.trim() || DEFAULT_WATERMARK_SETTINGS.text;
  const opacity =
    typeof value?.opacity === "number" && Number.isFinite(value.opacity)
      ? Math.min(1, Math.max(0.1, value.opacity))
      : DEFAULT_WATERMARK_SETTINGS.opacity;
  const position = isWatermarkPosition(value?.position)
    ? value.position
    : DEFAULT_WATERMARK_SETTINGS.position;
  const style = isWatermarkStyle(value?.style)
    ? value.style
    : DEFAULT_WATERMARK_SETTINGS.style;
  const textScale = normalizeWatermarkNumber(
    value?.textScale,
    DEFAULT_WATERMARK_SETTINGS.textScale,
    0.5,
    3,
  );
  const rotationDegrees = normalizeWatermarkNumber(
    value?.rotationDegrees,
    DEFAULT_WATERMARK_SETTINGS.rotationDegrees,
    -180,
    180,
  );
  const textsPerLine = normalizeWatermarkCount(
    value?.textsPerLine,
    DEFAULT_WATERMARK_SETTINGS.textsPerLine,
    1,
    6,
  );
  const lineCount = normalizeWatermarkCount(
    value?.lineCount,
    DEFAULT_WATERMARK_SETTINGS.lineCount,
    1,
    5,
  );
  const customX = normalizeWatermarkCoordinate(
    value?.customX,
    DEFAULT_WATERMARK_SETTINGS.customX,
  );
  const customY = normalizeWatermarkCoordinate(
    value?.customY,
    DEFAULT_WATERMARK_SETTINGS.customY,
  );
  const textLayers = normalizeWatermarkTextLayers(value?.textLayers);

  return {
    text,
    opacity,
    textScale,
    rotationDegrees,
    textsPerLine,
    lineCount,
    customX,
    customY,
    position,
    style,
    textLayers,
  };
}

function normalizeWatermarkTextLayers(value: unknown): WatermarkTextLayer[] {
  if (!Array.isArray(value)) return [];

  const usedIds = new Set<string>();

  return value.slice(0, MAX_WATERMARK_TEXT_LAYERS).flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];

    const layer = item as Partial<WatermarkTextLayer>;
    const baseId =
      typeof layer.id === "string" && layer.id.trim()
        ? layer.id.trim().slice(0, 80)
        : `text-layer-${index + 1}`;
    let id = baseId;
    let duplicateIndex = 2;
    while (usedIds.has(id)) {
      id = `${baseId.slice(0, 72)}-${duplicateIndex}`;
      duplicateIndex += 1;
    }
    usedIds.add(id);

    return [{
      id,
      text: typeof layer.text === "string" ? layer.text.slice(0, 80) : "",
      x: normalizeWatermarkCoordinate(layer.x, 0.5),
      y: normalizeWatermarkCoordinate(layer.y, 0.5),
      scale: normalizeWatermarkNumber(layer.scale, 1, 0.5, 3),
    }];
  });
}

function normalizeWatermarkCount(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  const numericValue =
    typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, numericValue));
}

function normalizeWatermarkNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  const numericValue =
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, numericValue));
}

function normalizeWatermarkCoordinate(value: unknown, fallback: number) {
  const numericValue =
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(0.95, Math.max(0.05, numericValue));
}

function isWatermarkPosition(value: unknown): value is WatermarkPosition {
  return WATERMARK_POSITION_OPTIONS.some((option) => option.value === value);
}

function isWatermarkStyle(value: unknown): value is WatermarkStyle {
  return WATERMARK_STYLE_OPTIONS.some((option) => option.value === value);
}
