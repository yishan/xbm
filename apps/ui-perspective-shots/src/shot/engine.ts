export const VW = 1920;
export const VH = 1080;
export const Z = 1.5;

export type Cam = {
  rx: number;
  rz: number;
  p: number;
  dz: number;
  tx: number;
  ty: number;
  ox: number;
  oy: number;
};

export type Focus = {
  x: number;
  y: number;
  band: number;
  r1: number;
  r2: number;
  b1: number;
  b2: number;
};

export function cubicBezier(
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
): (x: number) => number {
  const B = (t: number, a: number, b: number) =>
    3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  const dB = (t: number, a: number, b: number) =>
    3 * (1 - t) * (1 - t) * a +
    6 * (1 - t) * t * (b - a) +
    3 * t * t * (1 - b);
  const N = 64;
  const table = Float64Array.from({ length: N + 1 }, (_, i) =>
    B(i / N, p1x, p2x),
  );

  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    let i = 0;
    while (i < N - 1 && table[i + 1] < x) i++;

    let t =
      (i + (x - table[i]) / (table[i + 1] - table[i] || 1)) / N;

    for (let k = 0; k < 6; k++) {
      const slope = dB(t, p1x, p2x);
      if (Math.abs(slope) < 1e-7) break;
      t = Math.min(1, Math.max(0, t - (B(t, p1x, p2x) - x) / slope));
    }

    return B(t, p1y, p2y);
  };
}

export const easeOutQuint = cubicBezier(0.23, 1, 0.32, 1);
export const easeOutQuart = cubicBezier(0.165, 0.84, 0.44, 1);
export const easeInOutCubic = cubicBezier(0.645, 0.045, 0.355, 1);

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (t: number, start: number, dur: number) =>
  clamp((t - start) / dur);

export function prng(seed: number): () => number {
  let s =
    (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0 || 1;

  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function rigTransform(c: Cam): string {
  return `translate3d(${VW / 2 + c.ox}px, ${VH / 2 + c.oy}px, ${c.dz}px) rotateX(${c.rx}deg) rotateZ(${c.rz}deg)`;
}

export function sceneTransform(c: Cam): string {
  return `translate(${-c.tx}px, ${-c.ty}px)`;
}

export function projector(
  c: Cam,
): (x: number, y: number, z?: number) => { x: number; y: number; z: number } {
  const m = new DOMMatrix()
    .translate(VW / 2 + c.ox, VH / 2 + c.oy, c.dz)
    .rotateAxisAngle(1, 0, 0, c.rx)
    .rotateAxisAngle(0, 0, 1, c.rz);

  return (x: number, y: number, z = 0) => {
    const p = m.transformPoint(new DOMPoint(x, y, z, 1));
    const k = c.p / (c.p - p.z);
    return {
      x: VW / 2 + (p.x - VW / 2) * k,
      y: VH / 2 + (p.y - VH / 2) * k,
      z: p.z,
    };
  };
}

export function unproject(
  c: Cam,
  sx: number,
  sy: number,
): { x: number; y: number } {
  const m = new DOMMatrix()
    .translate(VW / 2 + c.ox, VH / 2 + c.oy, c.dz)
    .rotateAxisAngle(1, 0, 0, c.rx)
    .rotateAxisAngle(0, 0, 1, c.rz)
    .inverse();

  const e = m.transformPoint(new DOMPoint(VW / 2, VH / 2, c.p, 1));
  const q = m.transformPoint(new DOMPoint(sx, sy, 0, 1));
  const k = e.z / (e.z - q.z);

  return {
    x: e.x + (q.x - e.x) * k + c.tx,
    y: e.y + (q.y - e.y) * k + c.ty,
  };
}

export function focusAtCenter(
  c: Cam,
  f: Omit<Focus, "x" | "y">,
): Focus {
  return { ...unproject(c, VW / 2, VH / 2), ...f };
}

export type Optics = {
  soft: string;
  heavy: string;
  light: string;
  b1: number;
  b2: number;
};

export function optics(
  c: Cam,
  f: Focus,
  blurScale: number,
  falloff: number,
): Optics {
  const proj = projector(c);
  const lx = f.x - c.tx;
  const ly = f.y - c.ty;
  const a = proj(lx, ly);
  const b = proj(lx + 1, ly);
  const d = proj(lx, ly + 1);

  let gx = b.z - a.z;
  let gy = d.z - a.z;
  const gl = Math.hypot(gx, gy);
  gx /= -gl;
  gy /= -gl;

  const at = (s: number) => proj(lx + gx * s, ly + gy * s);
  const far = at(400);
  const ang = Math.atan2(far.x - a.x, -(far.y - a.y));
  const ux = Math.sin(ang);
  const uy = -Math.cos(ang);
  const len = Math.abs(VW * ux) + Math.abs(VH * uy);

  const pos = (s: number) => {
    const p = at(s);
    if (c.p - p.z < 60) return s < 0 ? -300 : 400;
    return (((p.x - VW / 2) * ux + (p.y - VH / 2) * uy) / len + 0.5) * 100;
  };

  const deg = (ang * 180) / Math.PI;

  let last = -Infinity;
  const pct = (v: number) => {
    last = Math.max(last, v);
    return `${last.toFixed(2)}%`;
  };

  const soft = `linear-gradient(${deg}deg, #000 ${pct(pos(-f.r1))}, transparent ${pct(pos(-f.band))}, transparent ${pct(pos(f.band))}, #000 ${pct(pos(f.r1))})`;

  last = -Infinity;
  const heavy = `linear-gradient(${deg}deg, #000 ${pct(pos(-f.r2))}, transparent ${pct(pos(-f.r1))}, transparent ${pct(pos(f.r1 * 1.1))}, #000 ${pct(pos(f.r2))})`;

  const nearDarkness = falloff * (0.14 / 0.42);

  last = -Infinity;
  const light = `linear-gradient(${deg}deg, rgb(0 0 0 / ${nearDarkness}) ${pct(pos(-f.r2))}, transparent ${pct(pos(-f.band))}, transparent ${pct(pos(f.band * 0.6))}, rgb(0 0 0 / ${falloff}) ${pct(pos(f.r2 * 1.6))})`;

  return {
    soft,
    heavy,
    light,
    b1: f.b1 * blurScale,
    b2: f.b2 * blurScale,
  };
}

export const VIGNETTE =
  "radial-gradient(ellipse 80% 80% at 50% 50%, transparent 55%, rgb(0 0 0 / 0.38) 100%)";

const grainImageDataCache = new WeakMap<
  CanvasRenderingContext2D,
  ImageData
>();

export function drawGrain(
  ctx: CanvasRenderingContext2D,
  frame: number,
): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;

  let img = grainImageDataCache.get(ctx);
  if (!img || img.width !== width || img.height !== height) {
    img = ctx.createImageData(width, height);
    grainImageDataCache.set(ctx, img);
  }

  const r = prng(1000 + frame);
  const data = img.data;

  for (let i = 0; i < data.length; i += 4) {
    const v = r() * 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }

  ctx.putImageData(img, 0, 0);
}

export type Swap = {
  text: string;
  opacity: number;
  blur: number;
  rise: number;
};

export function swap(prev: string, next: string, since: number): Swap {
  if (since >= 0.32 || prev === next) {
    return { text: next, opacity: 1, blur: 0, rise: 0 };
  }

  if (since < 0.12) {
    const p = easeOutQuint(since / 0.12);
    return { text: prev, opacity: 1 - p, blur: 2 * p, rise: 0 };
  }

  const p = easeOutQuint((since - 0.12) / 0.2);
  return {
    text: next,
    opacity: p,
    blur: 2 * (1 - p),
    rise: 3 * (1 - p),
  };
}

export const pulse = (since: number) =>
  since < 0
    ? 0
    : since < 0.12
      ? easeOutQuint(since / 0.12)
      : 1 - easeInOutCubic(clamp((since - 0.12) / 0.9));

export const glowAt = (since: number) =>
  since < 0
    ? 0
    : since < 0.15
      ? easeOutQuint(since / 0.15)
      : 1 - easeInOutCubic(clamp((since - 0.5) / 1.1));

export function trackCam(
  base: Cam,
  from: number,
  to: number,
  dur: number,
  t: number,
): Cam {
  const p = clamp(t / dur);
  const ox = lerp(from, to, p);
  return { ...base, ox };
}
