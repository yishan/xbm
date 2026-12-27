import { PALETTES } from "../config";
import { TAU_END, TAU_START } from "../timeline";
import type { FrameState, Renderer } from "./types";

export function createCanvas2DRenderer(canvas: HTMLCanvasElement): Renderer {
  const ctx2d = canvas.getContext("2d", { alpha: false });
  if (!ctx2d) throw new Error("Canvas 2D context unavailable");
  const ctx: CanvasRenderingContext2D = ctx2d;

  let width = 1;
  let height = 1;
  let ratio = 1;
  let portrait = false;
  let kx = 1;
  let yInset = 0;
  let yScale = 1;

  let isDark = true;
  let inkMain = "#ffffff";
  let inkBright = "#ffffff";
  let inkSoft = "#ffffff";
  let curDens = 1;
  let curEx = 1;
  let curBloom = 1;
  let curFade = 1;

  const rgbs = new Map<string, [number, number, number]>();
  const RT: number[][] = [];
  for (let i = 0; i < 256; i++) {
    const row: number[] = [];
    for (let k = 0; k < 8; k++) {
      const v = Math.sin((i + 1) * 127.1 + (k + 3) * 311.7) * 43758.5453;
      row.push(v - Math.floor(v));
    }
    RT.push(row);
  }
  const rnd = (i: number, k: number): number => RT[((i % 256) + 256) % 256][k & 7];
  const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const smoothstep = (a: number, b: number, x: number): number => {
    if (a === b) return x < a ? 0 : 1;
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const env = (tau: number, i0: number, i1: number, o0: number, o1: number): number =>
    smoothstep(i0, i1, tau) * (1 - smoothstep(o0, o1, tau));
  const baseCount = (base: number): number =>
    Math.max(6, Math.min(220, Math.round(base * curDens)));

  const X = (x: number): number => (0.5 + (x - 0.5) * kx) * width;
  const Y = (y: number): number => (yInset + y * yScale) * height;

  const TUBE: number[][] = [
    [0.0, 0.86],
    [0.16, 0.8],
    [0.32, 0.36],
    [0.46, 0.24],
    [0.62, 0.4],
    [0.58, 0.68],
    [0.74, 0.78],
    [1.0, 0.48],
  ];

  function crPoint(pts: number[][], t: number): [number, number] {
    const n = pts.length;
    const c = clamp01(t) * (n - 1);
    const i = Math.min(n - 2, Math.floor(c));
    const f = c - i;
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const f2 = f * f;
    const f3 = f2 * f;
    const x =
      0.5 *
      (2 * p1[0] + (-p0[0] + p2[0]) * f +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3);
    const y =
      0.5 *
      (2 * p1[1] + (-p0[1] + p2[1]) * f +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3);
    return [x, y];
  }

  function rgba(hex: string, alpha: number): string {
    let c = rgbs.get(hex);
    if (!c) {
      let h = hex.replace("#", "").trim();
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16);
      c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      rgbs.set(hex, c);
    }
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + clamp01(alpha).toFixed(3) + ")";
  }

  function strokeFibre(pts: number[], color: string, w: number, alpha: number): void {
    const a = alpha * curEx;
    if (a <= 0.004 || pts.length < 4) return;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (curBloom > 0.01) {
      const ga = clamp01(a * (isDark ? 0.16 + 0.2 * curBloom : 0.1 + 0.12 * curBloom));
      if (ga > 0.004) {
        ctx.strokeStyle = rgba(color, ga);
        ctx.lineWidth = w * (2.6 + 4 * curBloom);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = rgba(color, a * (isDark ? 1 : 0.9));
    ctx.lineWidth = w;
    ctx.stroke();
  }

  function bead(x: number, y: number, r: number, alpha: number, color: string): void {
    const a = clamp01(alpha * curEx);
    if (a <= 0.004) return;
    if (curBloom > 0.01) {
      const ga = clamp01(a * (isDark ? 0.2 + 0.25 * curBloom : 0.12 + 0.1 * curBloom));
      if (ga > 0.004) {
        ctx.fillStyle = rgba(color, ga);
        ctx.beginPath();
        ctx.arc(x, y, r * (2 + 2.5 * curBloom), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = rgba(color, a);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFan(t: number, w: number): void {
    const n = baseCount(60);
    const ox = width * 0.995;
    const oy = Y(0.55);
    const maxAng = Math.min(0.55, 0.47 / Math.max(0.35, width / height));
    const pulse = 0.82 + 0.18 * Math.sin(t * 0.8);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a = (u - 0.5 + (rnd(i, 0) - 0.5) * 0.1) * 2 * maxAng;
      const len = width * (0.58 + 0.4 * rnd(i, 1)) * 0.95;
      const bend =
        (rnd(i, 2) - 0.5) * 0.13 * width +
        Math.sin(t * (0.45 + rnd(i, 3)) + rnd(i, 4) * 6.283) * 0.035 * width;
      const dx = -Math.cos(a);
      const dy = Math.sin(a);
      const nx = -dy;
      const ny = dx;
      const segs = 14;
      const pts: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const s = j / segs;
        const l = len * s;
        const bow = Math.sin(s * Math.PI) * bend;
        pts.push(ox + dx * l + nx * bow, oy + dy * l + ny * bow);
      }
      const tone = rnd(i, 5);
      const col = tone < 0.22 ? inkSoft : tone > 0.82 ? inkBright : inkMain;
      strokeFibre(pts, col, 0.75 + 0.75 * rnd(i, 7), (0.2 + 0.32 * rnd(i, 6)) * pulse * w * curFade);
    }
  }

  function drawWall(t: number, w: number): void {
    const n = baseCount(54);
    const ox = width * 0.995;
    const oy = Y(0.55);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const wy = 0.08 + 0.84 * (u + (rnd(i, 0) - 0.5) * 0.07);
      const wx = 0.5 + (rnd(i, 1) - 0.5) * 0.1 + Math.sin(u * Math.PI * 3 + t * 0.5) * 0.01;
      const ex = X(wx);
      const ey = Y(wy);
      const cxp = lerp(ox, ex, 0.58);
      const cyp = lerp(oy, ey, 0.62) + (rnd(i, 2) - 0.5) * 0.1 * height;
      const segs = 12;
      const pts: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const s = j / segs;
        const is = 1 - s;
        pts.push(
          is * is * ox + 2 * is * s * cxp + s * s * ex,
          is * is * oy + 2 * is * s * cyp + s * s * ey,
        );
      }
      const tone = rnd(i, 3);
      const col = tone < 0.25 ? inkSoft : tone > 0.84 ? inkBright : inkMain;
      strokeFibre(pts, col, 0.75 + 0.7 * rnd(i, 5), (0.18 + 0.28 * rnd(i, 4)) * w * curFade);
    }
    const nb = baseCount(40);
    for (let k = 0; k < nb; k++) {
      const v = (k + 0.5) / nb;
      const bx = X(0.5 + (rnd(k, 6) - 0.5) * 0.055);
      const by = Y(0.07 + 0.86 * v + (rnd(k, 7) - 0.5) * 0.02);
      const tw = 0.55 + 0.45 * Math.sin(t * 1.6 + k * 1.9);
      bead(bx, by, 1.1 + 2.4 * rnd(k, 2), (0.35 + 0.55 * tw) * w * curFade, inkBright);
    }
  }

  function drawBrush(t: number, tau: number, w: number): void {
    const open = smoothstep(6.7, 8.5, tau);
    const nx = X(0.72);
    const ny = Y(0.45);
    const x0 = width;
    const y0 = Y(0.42);
    const linePts: number[] = [];
    for (let j = 0; j <= 10; j++) {
      const s = j / 10;
      linePts.push(
        lerp(x0, nx, s),
        lerp(y0, ny, s) + Math.sin(s * Math.PI) * 0.02 * height,
      );
    }
    strokeFibre(linePts, inkBright, 2.2, 0.85 * w * curFade);

    const n = baseCount(52);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const o = clamp01(open + (rnd(i, 0) - 0.5) * 0.14);
      const droopX = 0.44 - 0.3 * u;
      const droopY = 0.58 + 0.18 * u + 0.06 * rnd(i, 1);
      const openX = 0.08 + 0.2 * u + 0.05 * rnd(i, 2);
      const openY = 0.16 + 0.64 * u;
      const ex = X(lerp(droopX, openX, o));
      const ey = Y(lerp(droopY, openY, o));
      const sag = lerp(0.24, 0.035, o) * height * (0.6 + 0.8 * rnd(i, 3));
      const cxp = lerp(nx, ex, 0.55);
      const cyp = lerp(ny, ey, 0.42) + sag;
      const segs = 14;
      const pts: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const s = j / segs;
        const is = 1 - s;
        pts.push(
          is * is * nx + 2 * is * s * cxp + s * s * ex,
          is * is * ny + 2 * is * s * cyp + s * s * ey + Math.sin(t * 0.9 + i * 0.7) * 0.004 * height,
        );
      }
      const tone = rnd(i, 4);
      const col = tone < 0.25 ? inkSoft : tone > 0.8 ? inkBright : inkMain;
      strokeFibre(pts, col, 0.8 + 0.7 * rnd(i, 6), (0.2 + 0.32 * rnd(i, 5)) * w * curFade);
    }
    bead(nx, ny, 3.2, 0.9 * w * curFade, inkBright);

    const wallX = lerp(0.4, 0.26, open);
    const nb = baseCount(34);
    for (let k = 0; k < nb; k++) {
      const v = (k + 0.5) / nb;
      const bx = X(wallX + (rnd(k, 1) - 0.5) * 0.05 + Math.sin(t * 0.6 + k) * 0.006);
      const by = Y(0.1 + 0.8 * v + (rnd(k, 2) - 0.5) * 0.02);
      const tw = 0.5 + 0.5 * Math.sin(t * 1.4 + k * 2.3);
      bead(bx, by, 1 + 2 * rnd(k, 3), (0.3 + 0.5 * tw) * w * curFade, inkBright);
    }
  }

  function drawBeam(t: number, w: number): void {
    const n = baseCount(26);
    const cx = X(0.07);
    const cy = Y(0.5);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const spread = 0.46 * (u - 0.5) * (0.85 + 0.3 * rnd(i, 0));
      const ex = X(0.955 + (rnd(i, 1) - 0.5) * 0.05);
      const ey = Y(0.5 + spread);
      const cxp = lerp(cx, ex, 0.34);
      const cyp = lerp(cy, ey, 0.12);
      const segs = 12;
      const pts: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const s = j / segs;
        const is = 1 - s;
        const wob = Math.sin(t * 1.3 + i * 0.6 + s * 3) * 0.006 * height * s;
        pts.push(
          is * is * cx + 2 * is * s * cxp + s * s * ex,
          is * is * cy + 2 * is * s * cyp + s * s * ey + wob,
        );
      }
      const col = rnd(i, 2) > 0.7 ? inkBright : inkMain;
      strokeFibre(pts, col, 0.8 + 0.8 * rnd(i, 4), (0.22 + 0.3 * rnd(i, 3)) * w * curFade);
    }
    const core: number[] = [];
    for (let j = 0; j <= 8; j++) {
      const s = j / 8;
      core.push(lerp(X(0.05), X(0.96), s), Y(0.5) + Math.sin(t * 1.1 + s * 4) * 0.004 * height);
    }
    strokeFibre(core, inkBright, 2.2, 0.8 * w * curFade);
  }

  function drawHourglass(t: number, w: number): void {
    const n = baseCount(64);
    const segs = 24;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const off = (u - 0.5) * 0.78 + (rnd(i, 0) - 0.5) * 0.015;
      const pts: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const s = j / segs;
        const wob = Math.sin(s * Math.PI * 3 + off * 10 + t * 0.9) * 0.02 * Math.sin(s * Math.PI);
        const xN = 0.02 + 0.96 * s;
        const yN = 0.5 + off * (1 - 2 * s) + wob;
        pts.push(X(xN), Y(yN));
      }
      const tone = rnd(i, 1);
      const col = tone < 0.3 ? inkSoft : tone > 0.82 ? inkBright : inkMain;
      strokeFibre(pts, col, 0.7 + 0.8 * rnd(i, 2), (0.14 + 0.22 * rnd(i, 3)) * w * curFade);
    }
    const rings = 8;
    for (let r = 0; r < rings; r++) {
      const s = (r + 0.5) / rings;
      const h = 0.39 * Math.abs(1 - 2 * s);
      if (h < 0.02) continue;
      const pts: number[] = [];
      for (let j = 0; j <= 12; j++) {
        const v = j / 12;
        const yN = 0.5 - h + 2 * h * v;
        const xN = 0.02 + 0.96 * s + 0.02 * Math.sin(v * Math.PI);
        pts.push(X(xN), Y(yN));
      }
      strokeFibre(pts, inkSoft, 0.9, 0.22 * w * curFade);
    }
  }

  function drawTube(t: number, tau: number, w: number): void {
    const S = 30;
    const z = 1 + 3.4 * smoothstep(16.5, 18.55, tau);
    const fT = 0.22 + 0.58 * smoothstep(16.8, 18.45, tau);
    const fn = crPoint(TUBE, fT);
    const fx = X(fn[0]);
    const fy = Y(fn[1]);
    const pan = smoothstep(16.9, 18.4, tau);
    const shiftX = (width * 0.5 - fx) * pan;
    const shiftY = (height * 0.5 - fy) * pan;
    const cx0 = fx + shiftX;
    const cy0 = fy + shiftY;
    const R = width * (portrait ? 0.11 : 0.075);

    const sx: number[] = [];
    const sy: number[] = [];
    const nx: number[] = [];
    const ny: number[] = [];
    for (let k = 0; k <= S; k++) {
      const s = k / S;
      const p = crPoint(TUBE, s);
      const pa = crPoint(TUBE, Math.max(0, s - 0.012));
      const pb = crPoint(TUBE, Math.min(1, s + 0.012));
      let tx = X(pb[0]) - X(pa[0]);
      let ty = Y(pb[1]) - Y(pa[1]);
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      sx.push(X(p[0]));
      sy.push(Y(p[1]));
      nx.push(-ty);
      ny.push(tx);
    }

    const n = baseCount(54);
    const twist = Math.PI * 2 * 1.25;
    for (let i = 0; i < n; i++) {
      const theta = ((i + 0.5) / n) * Math.PI * 2 + rnd(i, 0) * 0.08;
      const depth = 0.5 + 0.5 * Math.cos(theta);
      const col = depth > 0.72 ? inkBright : depth < 0.28 ? inkSoft : inkMain;
      const alpha = (0.12 + 0.34 * depth) * w * curFade;
      const lw = 0.7 + 0.9 * rnd(i, 1) + depth * 0.4;
      const pts: number[] = [];
      for (let k = 0; k <= S; k++) {
        const s = k / S;
        const a = theta + s * twist + t * 0.4 + Math.sin(t * 1.2 + i) * 0.02;
        const o = Math.cos(a) * R;
        pts.push(
          fx + (sx[k] + nx[k] * o - fx) * z + shiftX,
          fy + (sy[k] + ny[k] * o - fy) * z + shiftY,
        );
      }
      strokeFibre(pts, col, lw, alpha);
    }

    const approach = smoothstep(17.2, 18.55, tau);
    if (approach > 0.01) {
      const ns = baseCount(26);
      const diag = Math.max(width, height) * 1.25;
      for (let i = 0; i < ns; i++) {
        const a = (i / ns) * Math.PI * 2 + rnd(i, 2) * 0.25 + t * 0.05;
        const r0 = (0.1 + 0.18 * rnd(i, 3)) * diag * (0.6 + z * 0.25);
        const r1 = r0 + (0.35 + 0.5 * rnd(i, 4)) * diag * (0.5 + approach);
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const pts = [cx0 + dx * r0, cy0 + dy * r0, cx0 + dx * r1, cy0 + dy * r1];
        const col = rnd(i, 5) > 0.7 ? inkBright : inkMain;
        strokeFibre(pts, col, 0.9 + rnd(i, 6), (0.1 + 0.28 * rnd(i, 7)) * approach * w * curFade);
      }
    }
  }

  function drawIris(t: number, w: number): void {
    const cx = X(0.5);
    const cy = Y(0.35);
    const unit = Math.min(width, height);
    const r0 = unit * 0.185;
    const n = baseCount(74);
    const spin = t * 0.07;
    const pulse = 0.9 + 0.1 * Math.sin(t * 1.1);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a0 = u * Math.PI * 2 + spin + (rnd(i, 0) - 0.5) * 0.05;
      const len = unit * (0.09 + 0.14 * rnd(i, 1));
      const swirl = (rnd(i, 2) - 0.35) * 0.3;
      const startR = r0 * (1 + 0.05 * rnd(i, 3));
      const pts: number[] = [];
      for (let j = 0; j <= 7; j++) {
        const s = j / 7;
        const ang = a0 + swirl * s + Math.sin(t * 0.8 + i) * 0.03 * s;
        const r = startR + len * s;
        pts.push(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      }
      const col = rnd(i, 4) > 0.72 ? inkBright : inkMain;
      strokeFibre(pts, col, 0.8 + 0.8 * rnd(i, 6), (0.24 + 0.34 * rnd(i, 5)) * pulse * w * curFade);
    }
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, r0, 0, Math.PI * 2);
    if (curBloom > 0.01) {
      ctx.strokeStyle = rgba(inkBright, (0.16 + 0.2 * curBloom) * w * curFade * curEx);
      ctx.lineWidth = 1.6 * (3 + 3 * curBloom);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(inkBright, clamp01(0.85 * w * curFade * curEx));
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r0 + unit * 0.035, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(inkSoft, clamp01(0.32 * w * curFade * curEx));
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function resize(w: number, h: number, dpr: number): void {
    width = Math.max(1, w);
    height = Math.max(1, h);
    ratio = Math.max(1, Math.min(1.6, dpr || 1));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    portrait = width < height * 1.04;
    kx = portrait ? 0.82 : 1;
    yInset = portrait ? 0.05 : 0;
    yScale = portrait ? 0.9 : 1;
  }

  function render(frame: FrameState): void {
    if (width < 2 || height < 2) return;
    const tau = frame.tau < TAU_START ? TAU_START : frame.tau > TAU_END ? TAU_END : frame.tau;
    const t = frame.time;
    const cfg = frame.config;
    const pal = PALETTES[cfg.palette] ?? PALETTES.gold;
    isDark = frame.theme !== "light";
    inkMain = isDark ? pal.main : pal.deep;
    inkBright = isDark ? pal.highlight : pal.deep;
    inkSoft = isDark ? pal.deep : pal.main;
    curDens = Math.max(0.25, Math.min(2, cfg.density));
    curEx = Math.max(0.05, Math.min(2.5, cfg.exposure));
    curBloom = Math.max(0, Math.min(2, cfg.bloom));
    curFade = 0.32 + 0.68 * clamp01(frame.intro);

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = isDark ? pal.darkBg : pal.lightBg;
    ctx.fillRect(0, 0, width, height);
    if (isDark) ctx.globalCompositeOperation = "lighter";

    const zoom = 1 + 0.16 * env(tau, 4.0, 4.9, 5.25, 6.05);
    ctx.save();
    if (zoom !== 1) {
      const mx = width * 0.5;
      const my = height * 0.5;
      ctx.translate(mx, my);
      ctx.scale(zoom, zoom);
      ctx.translate(-mx, -my);
    }

    const wFan = env(tau, 3.05, 3.5, 4.15, 4.85);
    if (wFan > 0.004) drawFan(t, wFan);
    const wWall = env(tau, 4.15, 4.85, 5.35, 6.15);
    if (wWall > 0.004) drawWall(t, wWall);
    const wBrush = env(tau, 5.75, 6.35, 8.7, 10.4);
    if (wBrush > 0.004) drawBrush(t, tau, wBrush);
    const wBeam = env(tau, 9.9, 10.7, 12.2, 14.55);
    if (wBeam > 0.004) drawBeam(t, wBeam);
    const wHour = env(tau, 14.0, 14.7, 15.4, 16.3);
    if (wHour > 0.004) drawHourglass(t, wHour);
    const wTube = env(tau, 15.85, 16.5, 18.4, 19.1);
    if (wTube > 0.004) drawTube(t, tau, wTube);
    const wIris = smoothstep(18.5, 19.3, tau);
    if (wIris > 0.004) drawIris(t, wIris);

    ctx.restore();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function dispose(): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return { kind: "canvas2d", resize, render, dispose };
}
