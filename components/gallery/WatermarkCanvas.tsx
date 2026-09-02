"use client";

import { useEffect, useRef } from "react";
import type { WatermarkSettings } from "@/lib/watermark-settings";
import { drawWatermark } from "@/lib/watermark-renderer";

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
 * Vẽ watermark trên vùng ảnh thực tế bằng Canvas API.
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
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;
      if (!width || !height) return;

      // Tăng độ phân giải cho màn hình retina.
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      drawWatermark(ctx, {
        width,
        height,
        text,
        settings,
        mode,
        imageAspectRatio,
      });
    };

    draw();

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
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
