import { VisualAnalysis } from "../types";

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeKB: number;
}

/**
 * Compresses an uploaded image file to max 1200px dimension (JPEG 0.8)
 * using an offscreen Canvas before storing in localStorage.
 */
export function compressImageToJpeg(
  file: File,
  maxDimension = 1200,
  quality = 0.8
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không thể đọc tệp ảnh đã chọn."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không được trình duyệt hỗ trợ."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ xử lý Canvas."));
          return;
        }

        // Fill ivory backdrop for transparent PNGs converted to JPEG
        ctx.fillStyle = "#F5F3EF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const sizeKB = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, width, height, sizeKB });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Extracts brightness (0-100), warm/cool tone, and 3 distinct dominant colors
 * directly from image pixels using Canvas.
 */
export function analyzeImageVisuals(imageSrc: string): Promise<VisualAnalysis> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => {
      resolve({
        brightness: 55,
        brightnessLabel: "Trung tính",
        tone: "Tông trung tính",
        dominantColors: ["#8A6B49", "#C5BEB4", "#2E2B27"],
      });
    };
    img.onload = () => {
      const sampleSize = 64;
      const canvas = document.createElement("canvas");
      canvas.width = sampleSize;
      canvas.height = sampleSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          brightness: 55,
          brightnessLabel: "Trung tính",
          tone: "Tông trung tính",
          dominantColors: ["#8A6B49", "#C5BEB4", "#2E2B27"],
        });
        return;
      }

      ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

      let totalLuminance = 0;
      let totalWarmth = 0;
      const pixelCount = sampleSize * sampleSize;
      const buckets = new Map<
        string,
        { count: number; rSum: number; gSum: number; bSum: number }
      >();

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        totalLuminance += lum;
        totalWarmth += r - b;

        // Quantize into 24-step buckets for dominant cluster detection
        const qr = Math.floor(r / 24);
        const qg = Math.floor(g / 24);
        const qb = Math.floor(b / 24);
        const key = `${qr}-${qg}-${qb}`;
        const existing = buckets.get(key);
        if (existing) {
          existing.count += 1;
          existing.rSum += r;
          existing.gSum += g;
          existing.bSum += b;
        } else {
          buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
        }
      }

      const avgLumPct = Math.round((totalLuminance / pixelCount / 255) * 100);
      const avgWarmth = totalWarmth / pixelCount;

      let brightnessLabel = "Trung tính";
      if (avgLumPct >= 72) brightnessLabel = "Rực rỡ";
      else if (avgLumPct >= 56) brightnessLabel = "Sáng dịu";
      else if (avgLumPct >= 40) brightnessLabel = "Trung tính";
      else if (avgLumPct >= 25) brightnessLabel = "Trầm ấm";
      else brightnessLabel = "Tối dịu";

      let tone: VisualAnalysis["tone"] = "Tông trung tính";
      if (avgWarmth > 10) tone = "Tông ấm";
      else if (avgWarmth < -8) tone = "Tông lạnh";

      const sortedBuckets = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
      const chosenRgb: [number, number, number][] = [];

      for (const bucket of sortedBuckets) {
        const avgRgb: [number, number, number] = [
          bucket.rSum / bucket.count,
          bucket.gSum / bucket.count,
          bucket.bSum / bucket.count,
        ];
        if (chosenRgb.every((c) => colorDistance(c, avgRgb) >= 44)) {
          chosenRgb.push(avgRgb);
        }
        if (chosenRgb.length === 3) break;
      }

      // Fill up if image is very monochromatic
      for (const bucket of sortedBuckets) {
        if (chosenRgb.length === 3) break;
        const avgRgb: [number, number, number] = [
          bucket.rSum / bucket.count,
          bucket.gSum / bucket.count,
          bucket.bSum / bucket.count,
        ];
        if (chosenRgb.every((c) => colorDistance(c, avgRgb) >= 16)) {
          chosenRgb.push(avgRgb);
        }
      }

      while (chosenRgb.length < 3) {
        chosenRgb.push([138, 107, 73]);
      }

      resolve({
        brightness: Math.max(5, Math.min(98, avgLumPct)),
        brightnessLabel,
        tone,
        dominantColors: [
          rgbToHex(chosenRgb[0][0], chosenRgb[0][1], chosenRgb[0][2]),
          rgbToHex(chosenRgb[1][0], chosenRgb[1][1], chosenRgb[1][2]),
          rgbToHex(chosenRgb[2][0], chosenRgb[2][1], chosenRgb[2][2]),
        ],
      });
    };
    img.src = imageSrc;
  });
}

/**
 * Aggregates visual metrics (brightness, warm/cool tone, and 3 distinct
 * dominant colors) across 1 or more images in a multi-photo moment.
 */
export async function analyzeMultipleImageVisuals(
  imageSrcs: string[]
): Promise<VisualAnalysis> {
  const valid = imageSrcs.filter(Boolean).slice(0, 8);
  if (valid.length === 0) {
    return {
      brightness: 55,
      brightnessLabel: "Trung tính",
      tone: "Tông trung tính",
      dominantColors: ["#8A6B49", "#C5BEB4", "#2E2B27"],
    };
  }
  if (valid.length === 1) {
    return analyzeImageVisuals(valid[0]);
  }

  const results = await Promise.all(valid.map((src) => analyzeImageVisuals(src)));
  const avgBrightness = Math.round(
    results.reduce((acc, r) => acc + r.brightness, 0) / results.length
  );

  let brightnessLabel = "Trung tính";
  if (avgBrightness >= 72) brightnessLabel = "Rực rỡ";
  else if (avgBrightness >= 56) brightnessLabel = "Sáng dịu";
  else if (avgBrightness >= 40) brightnessLabel = "Trung tính";
  else if (avgBrightness >= 25) brightnessLabel = "Trầm ấm";
  else brightnessLabel = "Tối dịu";

  const toneCounts: Record<VisualAnalysis["tone"], number> = {
    "Tông ấm": 0,
    "Tông trung tính": 0,
    "Tông lạnh": 0,
  };
  for (const r of results) {
    toneCounts[r.tone] = (toneCounts[r.tone] ?? 0) + 1;
  }
  const tone = (
    Object.entries(toneCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    "Tông trung tính"
  ) as VisualAnalysis["tone"];

  const uniqueColors: string[] = [];
  for (let slot = 0; slot < 3; slot++) {
    for (const r of results) {
      const hex = r.dominantColors[slot];
      if (hex && !uniqueColors.includes(hex)) {
        uniqueColors.push(hex);
      }
      if (uniqueColors.length === 3) break;
    }
    if (uniqueColors.length === 3) break;
  }
  while (uniqueColors.length < 3) {
    uniqueColors.push("#8A6B49");
  }

  return {
    brightness: Math.max(5, Math.min(98, avgBrightness)),
    brightnessLabel,
    tone,
    dominantColors: [uniqueColors[0], uniqueColors[1], uniqueColors[2]],
  };
}

