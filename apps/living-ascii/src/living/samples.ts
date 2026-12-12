import type { SampleId } from "./params.js";

const sampleCache = new Map<string, HTMLCanvasElement>();

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(seed: number, x: number, y: number): number {
  let h = seed + x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return (h >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function makeNoise2D(seed: number): (x: number, y: number) => number {
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = smooth(fx);
    const sy = smooth(fy);
    const v00 = hash2(seed, x0, y0);
    const v10 = hash2(seed, x0 + 1, y0);
    const v01 = hash2(seed, x0, y0 + 1);
    const v11 = hash2(seed, x0 + 1, y0 + 1);
    return (
      v00 * (1 - sx) * (1 - sy) +
      v10 * sx * (1 - sy) +
      v01 * (1 - sx) * sy +
      v11 * sx * sy
    );
  };
}

type Bucket = {
  path: Path2D;
  color: string;
  width: number;
};

function makeBuckets(
  colors: string[],
  widths: number[],
): Bucket[] {
  const buckets: Bucket[] = [];
  for (const color of colors) {
    for (const width of widths) {
      buckets.push({ path: new Path2D(), color, width });
    }
  }
  return buckets;
}

function drawMeadow(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context not available");

  ctx.fillStyle = "#17220f";
  ctx.fillRect(0, 0, width, height);

  const baseColors = ["#23361a", "#3f6a24", "#78a83a"];
  const tipColors = ["#3f6a24", "#78a83a", "#c9d98a"];
  const baseWidths = [1.8, 2.2, 2.6];
  const tipWidths = [1.2, 1.6, 2.0];
  const baseBuckets = makeBuckets(baseColors, baseWidths);
  const tipBuckets = makeBuckets(tipColors, tipWidths);

  const rand = mulberry32(42);
  const noise = makeNoise2D(101);

  const target = 70000;
  const ROWS = 190;
  const rowWeights: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    const t = r / (ROWS - 1);
    rowWeights.push(0.45 + 0.9 * t);
  }
  const weightSum = rowWeights.reduce((a, b) => a + b, 0);
  const rowTotals: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    rowTotals.push(Math.max(0, Math.round((target * rowWeights[r]) / weightSum)));
  }
  const assigned = rowTotals.reduce((a, b) => a + b, 0);
  rowTotals[ROWS - 1] += target - assigned;

  for (let r = 0; r < ROWS; r++) {
    const t = r / (ROWS - 1);
    const yBase = t * height;
    const rowJitter = (height / ROWS) * 1.1;
    const count = rowTotals[r];
    if (count <= 0) continue;

    for (let i = 0; i < count; i++) {
      const x = ((i + rand()) / count) * width;
      const y = Math.min(height - 0.5, Math.max(0.5, yBase + (rand() - 0.5) * rowJitter));

      const angle = (72 + (rand() * 2 - 1) * 15) * (Math.PI / 180);
      const len = 26 + t * 44;
      const dx = Math.cos(angle);
      const dy = -Math.sin(angle);
      const curl = (rand() - 0.5) * 0.7;
      const perpX = -dy;
      const perpY = dx;

      const half = len * 0.5;
      const baseEndX = x + dx * half;
      const baseEndY = y + dy * half;
      const cpBaseX = x + dx * len * 0.22 + perpX * curl;
      const cpBaseY = y + dy * len * 0.22 + perpY * curl;
      const endX = x + dx * len;
      const endY = y + dy * len;
      const cpTipX = baseEndX + dx * len * 0.28 - perpX * curl * 0.4;
      const cpTipY = baseEndY + dy * len * 0.28 - perpY * curl * 0.4;

      const patch = noise(x * 0.0012, y * 0.0012);
      const toneRaw = patch * 0.85 + (rand() - 0.5) * 0.35;
      const tone = Math.max(0, Math.min(1, toneRaw));
      const baseColorIndex = Math.min(
        baseColors.length - 1,
        Math.floor(tone * baseColors.length),
      );
      const widthIndex = Math.min(
        baseWidths.length - 1,
        Math.floor((t * 0.65 + rand() * 0.35) * baseWidths.length),
      );
      const base = baseBuckets[baseColorIndex * baseWidths.length + widthIndex];
      base.path.moveTo(x, y);
      base.path.quadraticCurveTo(cpBaseX, cpBaseY, baseEndX, baseEndY);

      const litTips = patch > 0.62;
      const tipColorIndex = litTips
        ? tipColors.length - 1
        : Math.min(tipColors.length - 2, Math.floor(tone * tipColors.length));
      const tipWidthIndex = Math.min(
        tipWidths.length - 1,
        Math.max(0, widthIndex - (rand() < 0.65 ? 1 : 0)),
      );
      const tip = tipBuckets[tipColorIndex * tipWidths.length + tipWidthIndex];
      tip.path.moveTo(baseEndX, baseEndY);
      tip.path.quadraticCurveTo(cpTipX, cpTipY, endX, endY);
    }
  }

  for (const bucket of baseBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }
  for (const bucket of tipBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }

  return canvas;
}

function drawWheat(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context not available");

  ctx.fillStyle = "#24170a";
  ctx.fillRect(0, 0, width, height);

  const baseColors = ["#6b4a1c", "#8d5d20", "#b8862f", "#d6a842"];
  const tipColors = ["#b8862f", "#d6a842", "#ead9a0"];
  const baseWidths = [1.6, 2.0, 2.4];
  const tipWidths = [1.3, 1.7, 2.0];
  const baseBuckets = makeBuckets(baseColors, baseWidths);
  const tipBuckets = makeBuckets(tipColors, tipWidths);

  const earColors = ["#b8862f", "#d6a842", "#ead9a0"];
  const earWidths = [2.2, 2.6, 2.8];
  const earBuckets = makeBuckets(earColors, earWidths);

  const rand = mulberry32(77);
  const noise = makeNoise2D(202);

  const target = 55000;
  const ROWS = 170;
  const rowWeights: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    const t = r / (ROWS - 1);
    rowWeights.push(0.6 + 0.7 * t);
  }
  const weightSum = rowWeights.reduce((a, b) => a + b, 0);
  const rowTotals: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    rowTotals.push(Math.max(0, Math.round((target * rowWeights[r]) / weightSum)));
  }
  const assigned = rowTotals.reduce((a, b) => a + b, 0);
  rowTotals[ROWS - 1] += target - assigned;

  const earChance = 0.25;

  for (let r = 0; r < ROWS; r++) {
    const t = r / (ROWS - 1);
    const yBase = t * height;
    const rowJitter = (height / ROWS) * 1.1;
    const count = rowTotals[r];
    if (count <= 0) continue;

    for (let i = 0; i < count; i++) {
      const x = ((i + rand()) / count) * width;
      const y = Math.min(height - 0.5, Math.max(0.5, yBase + (rand() - 0.5) * rowJitter));

      const angle = (62 + (rand() * 2 - 1) * 10) * (Math.PI / 180);
      const len = 40 + t * 50;
      const dx = Math.cos(angle);
      const dy = -Math.sin(angle);
      const curl = (rand() - 0.5) * 0.5;
      const perpX = -dy;
      const perpY = dx;

      const half = len * 0.5;
      const baseEndX = x + dx * half;
      const baseEndY = y + dy * half;
      const cpBaseX = x + dx * len * 0.22 + perpX * curl;
      const cpBaseY = y + dy * len * 0.22 + perpY * curl;
      const endX = x + dx * len;
      const endY = y + dy * len;
      const cpTipX = baseEndX + dx * len * 0.28 - perpX * curl * 0.4;
      const cpTipY = baseEndY + dy * len * 0.28 - perpY * curl * 0.4;

      const band = noise(x * 0.0022 - y * 0.0041, x * 0.0035 + y * 0.0035);
      const toneRaw = band * 0.85 + (rand() - 0.5) * 0.35;
      const tone = Math.max(0, Math.min(1, toneRaw));
      const baseColorIndex = Math.min(
        baseColors.length - 1,
        Math.floor(tone * baseColors.length),
      );
      const widthIndex = Math.min(
        baseWidths.length - 1,
        Math.floor((t * 0.7 + rand() * 0.3) * baseWidths.length),
      );
      const base = baseBuckets[baseColorIndex * baseWidths.length + widthIndex];
      base.path.moveTo(x, y);
      base.path.quadraticCurveTo(cpBaseX, cpBaseY, baseEndX, baseEndY);

      const tipColorIndex = band > 0.6
        ? tipColors.length - 1
        : Math.min(tipColors.length - 2, Math.floor(tone * tipColors.length));
      const tipWidthIndex = Math.min(
        tipWidths.length - 1,
        Math.max(0, widthIndex - (rand() < 0.65 ? 1 : 0)),
      );
      const tip = tipBuckets[tipColorIndex * tipWidths.length + tipWidthIndex];
      tip.path.moveTo(baseEndX, baseEndY);
      tip.path.quadraticCurveTo(cpTipX, cpTipY, endX, endY);

      if (rand() < earChance) {
        const earLength = 7 + 10 * rand();
        const earSteps = 3 + Math.floor(rand() * 2);
        const earColorIndex = band > 0.58
          ? earColors.length - 1
          : Math.min(earColors.length - 1, Math.floor(tone * earColors.length));
        const earWidthIndex = Math.min(
          earWidths.length - 1,
          Math.floor((t + rand()) * earWidths.length),
        );
        const ear = earBuckets[earColorIndex * earWidths.length + earWidthIndex];
        for (let e = 0; e < earSteps; e++) {
          const ex = endX + dx * earLength * (e / earSteps) + perpX * (rand() - 0.5) * 2.5;
          const ey = endY + dy * earLength * (e / earSteps) + perpY * (rand() - 0.5) * 2.5;
          ear.path.moveTo(endX, endY);
          ear.path.lineTo(ex, ey);
        }
      }
    }
  }

  for (const bucket of baseBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }
  for (const bucket of tipBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }
  for (const bucket of earBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }

  return canvas;
}

function drawHall(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context not available");

  ctx.fillStyle = "#070b11";
  ctx.fillRect(0, 0, width, height);

  const screenLeft = width * 0.2;
  const screenRight = width * 0.8;
  const screenTop = height * 0.22;
  const screenBottom = height * 0.67;
  const screenW = screenRight - screenLeft;
  const screenH = screenBottom - screenTop;

  ctx.fillStyle = "#06111c";
  ctx.fillRect(screenLeft, screenTop, screenW, screenH);

  ctx.strokeStyle = "#1b2b33";
  ctx.lineWidth = 2;
  ctx.strokeRect(screenLeft, screenTop, screenW, screenH);

  const hexToRgb = (hex: string): [number, number, number] => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mix = (a: string, b: string, t: number): string => {
    const ca = hexToRgb(a);
    const cb = hexToRgb(b);
    const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
  };

  const deepTeal = "#0f6b66";
  const cyan = "#43c6c0";
  const amber = "#e0a24a";
  const white = "#ffffff";
  const colCount = 10;
  const rowCount = 14;
  const ribbonColors: string[] = [];
  for (let col = 0; col < colCount; col++) {
    const p = col / (colCount - 1);
    let color = p < 0.5
      ? mix(deepTeal, cyan, p * 2)
      : mix(cyan, amber, (p - 0.5) * 2);
    const center = Math.abs(p - 0.5);
    const boost = Math.max(0, 1 - center / 0.28);
    color = mix(color, white, 0.18 * boost);
    ribbonColors.push(color);
  }

  const ribbonWidths = [3, 4, 5];
  const ribbonBuckets = makeBuckets(ribbonColors, ribbonWidths);
  const reflectionBuckets = makeBuckets(ribbonColors, ribbonWidths);
  const rand = mulberry32(999);

  for (let row = 0; row < rowCount; row++) {
    for (let col = 0; col < colCount; col++) {
      const yBase = screenTop + ((row + 0.5) / rowCount) * screenH;
      const startX = screenLeft + ((col + 0.5) / colCount) * screenW + (rand() - 0.5) * 8;
      const startY = yBase + (rand() - 0.5) * 12;
      const x1 = screenRight + rand() * 18;
      const y1 = screenTop + ((row + 0.5 + Math.sin(col * 0.25) * 0.22) / rowCount) * screenH;
      const cpx = (startX + x1) / 2 + (rand() - 0.5) * 30;
      const cpy = (startY + y1) / 2 + Math.sin(col * 0.55 + row * 0.35 + rand() * 0.2) * 20;
      const widthIndex = (row + col) % ribbonWidths.length;
      const bucket = ribbonBuckets[col * ribbonWidths.length + widthIndex];

      bucket.path.moveTo(startX, startY);
      bucket.path.quadraticCurveTo(cpx, cpy, x1, y1);

      const reflectStartY = screenBottom + (screenBottom - startY) * 0.42;
      const reflectEndY = screenBottom + (screenBottom - y1) * 0.42;
      const reflectCpY = screenBottom + (screenBottom - cpy) * 0.42;
      const rBucket = reflectionBuckets[col * ribbonWidths.length + widthIndex];
      rBucket.path.moveTo(startX, reflectStartY);
      rBucket.path.quadraticCurveTo(cpx, reflectCpY, x1, reflectEndY);
    }
  }

  for (const bucket of ribbonBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }

  const vpX = (screenLeft + screenRight) / 2;
  const vpY = (screenTop + screenBottom) / 2;

  const ceilingPath = new Path2D();
  for (let i = 0; i < 40; i++) {
    const x0 = ((i + 0.5) / 40) * width;
    ceilingPath.moveTo(x0, 0);
    ceilingPath.lineTo(vpX, vpY);
  }
  ctx.strokeStyle = "#506576";
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.38;
  ctx.lineCap = "round";
  ctx.stroke(ceilingPath);
  ctx.globalAlpha = 1;

  const floorPath = new Path2D();
  for (let i = 0; i < 300; i++) {
    const x0 = (i / 300) * width;
    floorPath.moveTo(x0, height);
    floorPath.lineTo(vpX, vpY);
  }
  ctx.strokeStyle = "#26313b";
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.24;
  ctx.stroke(floorPath);
  ctx.globalAlpha = 1;

  const reflection = ctx.createLinearGradient(0, screenBottom, 0, height);
  reflection.addColorStop(0, "rgba(75,125,130,0.22)");
  reflection.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = reflection;
  ctx.fillRect(screenLeft, screenBottom, screenW, height - screenBottom);

  ctx.globalAlpha = 0.25;
  for (const bucket of reflectionBuckets) {
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = bucket.width;
    ctx.lineCap = "round";
    ctx.stroke(bucket.path);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#0a1116";
  ctx.beginPath();
  ctx.ellipse(width * 0.22, height * 0.94, 140, 32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(width * 0.78, height * 0.93, 160, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function getFontString(size: number): string {
  return `800 ${size}px "Geist Variable", "PingFang SC", "Noto Sans SC", system-ui, sans-serif`;
}

export function makeTextMark(
  text: string,
  width: number,
  height: number,
): HTMLCanvasElement {
  const trimmed = (text ?? "").trim();
  const content = trimmed.length > 0 ? trimmed.slice(0, 8) : "欢迎参观";

  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const maskCtx = mask.getContext("2d");
  if (!maskCtx) throw new Error("2d context not available");

  let fontSize = Math.max(8, Math.floor(Math.min(width * 0.8, height * 0.55)));
  maskCtx.font = getFontString(fontSize);
  maskCtx.textAlign = "center";
  maskCtx.textBaseline = "middle";

  while (fontSize > 12) {
    maskCtx.font = getFontString(fontSize);
    const metrics = maskCtx.measureText(content);
    if (
      metrics.width <= width * 0.8 &&
      metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent <= height * 0.55
    ) {
      break;
    }
    fontSize -= 2;
  }

  maskCtx.clearRect(0, 0, width, height);
  maskCtx.fillStyle = "#fff";
  maskCtx.font = getFontString(fontSize);
  maskCtx.fillText(content, width / 2, height / 2);

  const strokes = document.createElement("canvas");
  strokes.width = width;
  strokes.height = height;
  const strokeCtx = strokes.getContext("2d");
  if (!strokeCtx) throw new Error("2d context not available");

  const colors = ["#efe6c8", "#e5dfb0", "#cfe0b0", "#b8d9c9"];
  const buckets = makeBuckets(colors, [1.3, 1.6, 1.9, 2.2]);
  const rand = mulberry32(1234);

  const target = Math.round((width * height) / 55);
  for (let i = 0; i < target; i++) {
    const x = (i + rand()) / target * width;
    const y = ((rand() * 0.95 + 0.02) * height);
    const angle = (80 + rand() * 20) * (Math.PI / 180);
    const len = 6 + rand() * 18;
    const dx = Math.cos(angle);
    const dy = -Math.sin(angle);
    const startX = x - dx * len * 0.35;
    const startY = y - dy * len * 0.35;
    const endX = startX + dx * len;
    const endY = startY + dy * len;
    const bucketIndex = Math.floor(rand() * buckets.length);
    const bucket = buckets[bucketIndex];
    bucket.path.moveTo(startX, startY);
    bucket.path.quadraticCurveTo(x, y, endX, endY);
  }

  for (const bucket of buckets) {
    strokeCtx.strokeStyle = bucket.color;
    strokeCtx.lineWidth = bucket.width;
    strokeCtx.lineCap = "round";
    strokeCtx.stroke(bucket.path);
  }

  strokeCtx.globalCompositeOperation = "destination-in";
  strokeCtx.drawImage(mask, 0, 0);

  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const outCtx = out.getContext("2d");
  if (!outCtx) throw new Error("2d context not available");

  outCtx.fillStyle = "#0d1210";
  outCtx.fillRect(0, 0, width, height);

  const hatchPath = new Path2D();
  for (let i = 0; i < 2600; i++) {
    const x0 = (i % 65) / 65 * width;
    const y0 = Math.floor(i / 65) / 40 * height;
    const angle = 30 * (Math.PI / 180);
    const len = 18;
    const x1 = x0 + Math.cos(angle) * len;
    const y1 = y0 + Math.sin(angle) * len;
    hatchPath.moveTo(x0, y0);
    hatchPath.lineTo(x1, y1);
  }
  outCtx.strokeStyle = "#232e28";
  outCtx.lineWidth = 1;
  outCtx.stroke(hatchPath);

  outCtx.drawImage(strokes, 0, 0);

  return out;
}

export function makeSample(
  id: SampleId,
  width = 1600,
  height = 1000,
): HTMLCanvasElement {
  const key = `${id}:${width}x${height}`;
  const cached = sampleCache.get(key);
  if (cached) return cached;

  let canvas: HTMLCanvasElement;
  if (id === "meadow") {
    canvas = drawMeadow(width, height);
  } else if (id === "wheat") {
    canvas = drawWheat(width, height);
  } else {
    canvas = drawHall(width, height);
  }

  sampleCache.set(key, canvas);
  return canvas;
}
