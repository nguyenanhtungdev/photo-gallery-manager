"use client";

import { fetchOriginalPhoto } from "@/lib/gallery-download";
import type { Photo } from "@/lib/mock-data";
import type { WatermarkSettings } from "@/lib/watermark-settings";
import { drawWatermark } from "@/lib/watermark-renderer";

// 26px is the renderer's maximum preview font size and 5.5% is its target
// ratio. Rendering in this logical viewport keeps the same visual proportions,
// while the backing canvas still contains every original image pixel.
const WATERMARK_LOGICAL_SHORT_EDGE = 26 / 0.055;

export async function copyPhotoWithWatermark(
  photo: Photo,
  settings?: Partial<WatermarkSettings> | null,
) {
  await writePngToClipboard(createWatermarkedPng(photo, settings));
}

/** Copies the original image pixels without adding the project's watermark. */
export async function copyPhotoHd(photo: Photo) {
  await writePngToClipboard(createHdPng(photo));
}

async function writePngToClipboard(pngBlob: Promise<Blob>) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error(
      "Trình duyệt này chưa hỗ trợ copy ảnh. Vui lòng dùng Chrome hoặc Edge qua HTTPS.",
    );
  }

  // Construct ClipboardItem and call write during the click's user activation.
  // The image can continue loading and rendering through the promised PNG blob.
  await navigator.clipboard.write([
    new ClipboardItem({
      "image/png": pngBlob,
    }),
  ]);
}

async function createHdPng(photo: Photo) {
  const sourceBlob = await fetchOriginalPhoto(photo);

  // PNG is the clipboard's broadly supported lossless image format. Reuse an
  // original PNG byte-for-byte; only decode other formats when conversion is
  // required by the Clipboard API.
  if (sourceBlob.type.split(";")[0]?.toLowerCase() === "image/png") {
    return sourceBlob;
  }

  return renderPng(sourceBlob);
}

async function createWatermarkedPng(
  photo: Photo,
  settings?: Partial<WatermarkSettings> | null,
) {
  const sourceBlob = await fetchOriginalPhoto(photo);
  return renderPng(sourceBlob, true, settings);
}

async function renderPng(
  sourceBlob: Blob,
  includeWatermark = false,
  settings?: Partial<WatermarkSettings> | null,
) {
  const source = await decodeImage(sourceBlob);

  try {
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;

    if (canvas.width !== source.width || canvas.height !== source.height) {
      throw new Error("Kích thước ảnh quá lớn để xử lý trên trình duyệt này.");
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Không thể xử lý ảnh trên trình duyệt này.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source.image, 0, 0, source.width, source.height);

    if (includeWatermark) {
      const shortEdge = Math.min(source.width, source.height);
      const renderScale = Math.max(1, shortEdge / WATERMARK_LOGICAL_SHORT_EDGE);
      const logicalWidth = source.width / renderScale;
      const logicalHeight = source.height / renderScale;

      ctx.save();
      ctx.scale(renderScale, renderScale);
      drawWatermark(ctx, {
        width: logicalWidth,
        height: logicalHeight,
        settings,
        mode: "cover",
        clear: false,
      });
      ctx.restore();
    }

    return await canvasToPng(canvas);
  } finally {
    source.dispose();
  }
}

async function decodeImage(blob: Blob): Promise<{
  image: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    return {
      image: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      dispose: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(blob);
  const image = new Image();
  image.src = objectUrl;

  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(objectUrl);
    throw new Error("Không thể đọc định dạng ảnh này.");
  }

  return {
    image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    dispose: () => URL.revokeObjectURL(objectUrl),
  };
}

function canvasToPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }

      reject(new Error("Không thể tạo ảnh HD để copy."));
    }, "image/png");
  });
}
