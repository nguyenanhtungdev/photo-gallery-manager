"use client";

import { useEffect, useRef } from "react";
import {
  DEFAULT_WATERMARK_SETTINGS,
  normalizeWatermarkSettings,
  type WatermarkSettings,
} from "@/lib/watermark-settings";

interface WatermarkCanvasProps {
  /** Text watermark hiển thị */
  text?: string;
  /** Cấu hình watermark do user chọn khi share khách */
  settings?: Partial<WatermarkSettings> | null;
  /**
   * Chế độ layout của ảnh gốc bên dưới.
   * - 'cover'   → ảnh fill toàn bộ container (grid card)
   * - 'contain' → ảnh thu nhỏ vừa container, có thể có letterbox (lightbox)
   */
  mode?: "cover" | "contain";
  /** Tỉ lệ width/height của ảnh gốc (dùng cho mode contain để tính vùng ảnh thực) */
  imageAspectRatio?: number;
}

/**
 * Vẽ watermark text nhỏ ở góc dưới-phải của vùng ảnh thực tế bằng Canvas API.
 * Không bị ảnh hưởng bởi kích thước container — luôn nằm trên ảnh.
 */
export default function WatermarkCanvas({
  text,
  settings,
  mode = "cover",
  imageAspectRatio,
}: WatermarkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      if (!W || !H) return;

      // Tăng độ phân giải cho màn hình retina
      const dpr = window.devicePixelRatio || 1;
      canvas.width = W * dpr;
      canvas.height = H * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      // ── Tính vùng ảnh thực tế (cho mode contain) ──────────────────
      let imgX = 0,
        imgY = 0,
        imgW = W,
        imgH = H;

      if (mode === "contain" && imageAspectRatio) {
        const containerRatio = W / H;
        if (imageAspectRatio > containerRatio) {
          // letterbox trên-dưới
          imgW = W;
          imgH = W / imageAspectRatio;
          imgX = 0;
          imgY = (H - imgH) / 2;
        } else {
          // pillarbox trái-phải
          imgH = H;
          imgW = H * imageAspectRatio;
          imgX = (W - imgW) / 2;
          imgY = 0;
        }
      }

      const watermark = normalizeWatermarkSettings({
        ...settings,
        text: text ?? settings?.text ?? DEFAULT_WATERMARK_SETTINGS.text,
      });

      // ── Vẽ watermark ───────────────────────────────────────────────
      // Dùng cạnh ngắn để ảnh dọc, ảnh ngang và panorama có cỡ chữ tương đương nhau.
      const shortEdge = Math.min(imgW, imgH);
      const fontSize = Math.max(8, Math.min(shortEdge * 0.055, 26)) * watermark.textScale;
      const customRotation = (watermark.rotationDegrees * Math.PI) / 180;
      ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;

      const paddingX = Math.max(8, Math.min(imgW * 0.05, shortEdge * 0.08));
      const paddingY = Math.max(8, Math.min(imgH * 0.08, shortEdge * 0.08));
      const left = imgX + paddingX;
      const right = imgX + imgW - paddingX;
      const top = imgY + paddingY;
      const bottom = imgY + imgH - paddingY;
      const centerX = imgX + imgW / 2;
      const centerY = imgY + imgH / 2;

      const drawLabel = (
        x: number,
        y: number,
        align: CanvasTextAlign,
        baseline: CanvasTextBaseline,
        rotation = 0,
        scale = 1,
        maxWidth = imgW - paddingX * 2,
        maxHeight = imgH - paddingY * 2,
        labelText = watermark.text,
      ) => {
        ctx.save();
        ctx.textAlign = align;
        ctx.textBaseline = baseline;
        ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;

        const metrics = ctx.measureText(labelText);
        const textHeight = fontSize * 1.25;
        const textWidth = metrics.width;
        const originX =
          align === "center" ? -textWidth / 2 : align === "right" ? -textWidth : 0;
        const originY =
          baseline === "middle"
            ? -textHeight / 2
            : baseline === "bottom"
              ? -textHeight
              : 0;
        const labelPaddingX = watermark.style === "badge" ? fontSize * 0.7 : 0;
        const labelPaddingY = watermark.style === "badge" ? fontSize * 0.38 : 0;
        const labelWidth = textWidth + labelPaddingX * 2;
        const labelHeight = textHeight + labelPaddingY * 2;
        const rotatedWidth =
          Math.abs(labelWidth * Math.cos(rotation)) +
          Math.abs(labelHeight * Math.sin(rotation));
        const rotatedHeight =
          Math.abs(labelWidth * Math.sin(rotation)) +
          Math.abs(labelHeight * Math.cos(rotation));
        // textScale is an explicit user choice. On narrow mobile cards, fitting the
        // scaled text back into the original cell made 300% look almost identical
        // to 100%. Let larger text use more of the image before fitting it down.
        const fitExpansion = Math.max(1, watermark.textScale);
        const fittedMaxWidth = Math.min(
          Math.max(0.01, imgW - paddingX * 2),
          Math.max(0.01, maxWidth) * fitExpansion,
        );
        const fittedMaxHeight = Math.min(
          Math.max(0.01, imgH - paddingY * 2),
          Math.max(0.01, maxHeight) * fitExpansion,
        );
        const fittedScale = Math.min(
          scale,
          fittedMaxWidth / Math.max(1, rotatedWidth),
          fittedMaxHeight / Math.max(1, rotatedHeight),
        );

        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.scale(fittedScale, fittedScale);

        if (watermark.style === "badge") {
          const radius = Math.min(10, fontSize * 0.45);
          ctx.shadowColor = "rgba(0,0,0,0.25)";
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 1;
          ctx.fillStyle = `rgba(15,23,42,${Math.min(0.85, watermark.opacity + 0.25)})`;
          drawRoundRect(
            ctx,
            originX - labelPaddingX,
            originY - labelPaddingY,
            labelWidth,
            labelHeight,
            radius,
          );
          ctx.fill();
          ctx.shadowColor = "transparent";
          ctx.fillStyle = `rgba(255,255,255,${Math.min(1, watermark.opacity + 0.35)})`;
          ctx.fillText(labelText, 0, 0);
        } else if (watermark.style === "dark") {
          ctx.shadowColor = `rgba(255,255,255,${Math.min(0.65, watermark.opacity + 0.15)})`;
          ctx.shadowBlur = 3;
          ctx.fillStyle = `rgba(0,0,0,${watermark.opacity})`;
          ctx.fillText(labelText, 0, 0);
        } else if (watermark.style === "outline") {
          ctx.lineWidth = Math.max(2, fontSize * 0.12);
          ctx.strokeStyle = `rgba(0,0,0,${Math.min(0.8, watermark.opacity + 0.25)})`;
          ctx.fillStyle = `rgba(255,255,255,${watermark.opacity})`;
          ctx.strokeText(labelText, 0, 0);
          ctx.fillText(labelText, 0, 0);
        } else {
          ctx.shadowColor = "rgba(0,0,0,0.5)";
          ctx.shadowBlur = 3;
          ctx.shadowOffsetY = 1;
          ctx.fillStyle = `rgba(255,255,255,${watermark.opacity})`;
          ctx.fillText(labelText, 0, 0);
        }

        ctx.restore();
      };

      // Không cho watermark tràn sang phần letterbox của ảnh khi dùng mode contain.
      ctx.save();
      ctx.beginPath();
      ctx.rect(imgX, imgY, imgW, imgH);
      ctx.clip();

      const cornerMaxWidth = Math.max(1, (imgW - paddingX * 3) / 2);
      const cornerMaxHeight = Math.max(1, (imgH - paddingY * 3) / 2);

      if (watermark.position === "bottom-corners") {
        drawLabel(left, bottom, "left", "bottom", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
        drawLabel(right, bottom, "right", "bottom", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
      } else if (watermark.position === "top-corners") {
        drawLabel(left, top, "left", "top", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
        drawLabel(right, top, "right", "top", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
      } else if (watermark.position === "center") {
        drawRepeatedLabels(customRotation, 1.2);
      } else if (watermark.position === "diagonal") {
        drawRepeatedLabels(-Math.PI / 7 + customRotation, 1.35);
      } else if (watermark.position === "custom") {
        drawRepeatedLabels(
          customRotation,
          1.2,
          imgX + imgW * watermark.customX,
          imgY + imgH * watermark.customY,
        );
      } else {
        drawLabel(left, top, "left", "top", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
        drawLabel(right, top, "right", "top", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
        drawLabel(left, bottom, "left", "bottom", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
        drawLabel(right, bottom, "right", "bottom", customRotation, 1, cornerMaxWidth, cornerMaxHeight);
      }

      for (const layer of watermark.textLayers) {
        if (!layer.text.trim()) continue;

        drawLabel(
          imgX + imgW * layer.x,
          imgY + imgH * layer.y,
          "center",
          "middle",
          customRotation,
          1.2 * layer.scale,
          imgW * 0.86,
          imgH * 0.86,
          layer.text,
        );
      }

      ctx.restore();

      function drawRepeatedLabels(
        rotation: number,
        scale: number,
        originX = centerX,
        originY = centerY,
      ) {
        const columns = Math.max(1, Math.min(6, watermark.textsPerLine));
        const rows = Math.max(1, Math.min(5, watermark.lineCount));
        const availableWidth = Math.max(1, imgW - paddingX * 2);
        const availableHeight = Math.max(1, imgH - paddingY * 2);
        const cellWidth = availableWidth / columns;
        const cellHeight = availableHeight / rows;
        const xSpan = availableWidth - cellWidth;
        const ySpan = availableHeight - cellHeight;

        for (let row = 0; row < rows; row += 1) {
          const yOffset = rows === 1 ? 0 : (row / (rows - 1) - 0.5) * ySpan;

          for (let column = 0; column < columns; column += 1) {
            const xOffset = columns === 1 ? 0 : (column / (columns - 1) - 0.5) * xSpan;
            drawLabel(
              originX + xOffset,
              originY + yOffset,
              "center",
              "middle",
              rotation,
              scale,
              cellWidth * 0.88,
              cellHeight * 0.82,
            );
          }
        }
      }
    };

    draw();

    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [text, settings, mode, imageAspectRatio]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        userSelect: "none",
        zIndex: 10,
      }}
    />
  );
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
