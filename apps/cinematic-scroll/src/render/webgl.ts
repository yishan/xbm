// apps/cinematic-scroll/src/render/webgl.ts
//
// Native WebGL2 renderer for the Ambrel Grid cinematic scroll.
// Throws from createWebGLRenderer when WebGL2 is missing or init fails, so the
// caller (render/index.ts) can fall back to Canvas 2D.

import type { FrameState, Renderer } from "./types";
import { PALETTES } from "../config";
import {
  FIBRE_VERT,
  FIBRE_FRAG,
  SPRITE_VERT,
  SPRITE_FRAG,
  FULLSCREEN_VERT,
  BLUR_FRAG,
  COMPOSITE_FRAG,
} from "./shaders";

const DPR_CAP = 1.6;
const SEGMENTS = 64;
const RIBBON_WIDTH = 1.6;
const DOF = 0.55;

// Instance counts at density 1 (each fibre mode is faded by uTau in the shader).
const STRAND_COUNT = {
  fan: 520,
  brush: 440,
  beam: 420,
  glass: 432,
  tube: 480,
  iris: 500,
} as const;

const SPRITE_COUNT = { bokeh: 30, fan: 260, brush: 180 } as const;

const SHARED_UNIFORMS = [
  "uRes",
  "uDpr",
  "uTau",
  "uTime",
  "uIntro",
  "uPortrait",
  "uAlpha",
  "uWidth",
  "uDof",
  "uMode",
  "uColHigh",
  "uColMain",
  "uColDeep",
  "uSegments",
] as const;

const BLUR_UNIFORMS = ["uTex", "uDir"] as const;
const COMPOSITE_UNIFORMS = ["uScene", "uBlur1", "uBlur2", "uBloom", "uExposure", "uLight", "uBg"] as const;

type RGB = [number, number, number];
type Loc = WebGLUniformLocation | null;

interface Prog {
  program: WebGLProgram;
  loc: Record<string, Loc>;
}

interface Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

interface FrameTargets {
  scene: Target;
  b1h: Target;
  b1v: Target;
  b2h: Target;
  b2v: Target;
}

/** Palette strings are sRGB hex; the shader contract wants sRGB channels squared. */
function hexToLinear(hex: string): RGB {
  const v = Number.parseInt(hex.slice(1), 16);
  const r = ((v >> 16) & 0xff) / 255;
  const g = ((v >> 8) & 0xff) / 255;
  const b = (v & 0xff) / 255;
  return [r * r, g * g, b * b];
}

export function createWebGLRenderer(canvas: HTMLCanvasElement): Renderer {
  const ctx = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
  if (!ctx) throw new Error("WebGL2 is not available");
  const gl = ctx;

  let lost = false;
  let disposed = false;
  let halfFloat = false;

  let fibre!: Prog;
  let sprite!: Prog;
  let blur!: Prog;
  let comp!: Prog;
  let vao: WebGLVertexArrayObject | null = null;
  let T: FrameTargets | null = null;

  const S = {
    pxW: 0,
    pxH: 0,
    dpr: 1,
    portrait: 0,
    tau: 0,
    time: 0,
    intro: 1,
    colHigh: [1, 1, 1] as RGB,
    colMain: [1, 1, 1] as RGB,
    colDeep: [1, 1, 1] as RGB,
    bg: [0, 0, 0] as RGB,
    light: 0,
    bloom: 1,
    exposure: 1,
  };

  // ---- shader plumbing ----------------------------------------------------

  function compile(type: number, src: string, label: string): WebGLShader {
    const sh = gl.createShader(type);
    if (!sh) throw new Error(`WebGL: createShader failed (${label})`);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) ?? "(no log)";
      gl.deleteShader(sh);
      throw new Error(`WebGL: shader compile failed (${label}): ${log}`);
    }
    return sh;
  }

  function link(vsSrc: string, fsSrc: string, names: readonly string[], label: string): Prog {
    const vs = compile(gl.VERTEX_SHADER, vsSrc, `${label}.vert`);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc, `${label}.frag`);
    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error(`WebGL: createProgram failed (${label})`);
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) ?? "(no log)";
      gl.deleteProgram(program);
      throw new Error(`WebGL: program link failed (${label}): ${log}`);
    }
    const loc: Record<string, Loc> = {};
    for (const name of names) loc[name] = gl.getUniformLocation(program, name);
    return { program, loc };
  }

  // ---- render targets -----------------------------------------------------

  function createTarget(w: number, h: number, internalFormat: number, type: number): Target {
    const tex = gl.createTexture();
    if (!tex) throw new Error("WebGL: createTexture failed");
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, type, null);

    const fbo = gl.createFramebuffer();
    if (!fbo) {
      gl.deleteTexture(tex);
      throw new Error("WebGL: createFramebuffer failed");
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    return { fbo, tex, w, h };
  }

  function targetList(t: FrameTargets): Target[] {
    return [t.scene, t.b1h, t.b1v, t.b2h, t.b2v];
  }

  function releaseTargets(t: FrameTargets): void {
    for (const x of targetList(t)) {
      gl.deleteFramebuffer(x.fbo);
      gl.deleteTexture(x.tex);
    }
  }

  function allComplete(t: FrameTargets): boolean {
    let ok = true;
    for (const x of targetList(t)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, x.fbo);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) ok = false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok;
  }

  function allocateTargets(): FrameTargets {
    const w = S.pxW;
    const h = S.pxH;
    const qw = Math.max(1, w >> 2);
    const qh = Math.max(1, h >> 2);
    const ew = Math.max(1, w >> 3);
    const eh = Math.max(1, h >> 3);

    const make = (internalFormat: number, type: number): FrameTargets => ({
      scene: createTarget(w, h, internalFormat, type),
      b1h: createTarget(qw, qh, internalFormat, type),
      b1v: createTarget(qw, qh, internalFormat, type),
      b2h: createTarget(ew, eh, internalFormat, type),
      b2v: createTarget(ew, eh, internalFormat, type),
    });

    if (halfFloat) {
      const hdr = make(gl.RGBA16F, gl.HALF_FLOAT);
      if (allComplete(hdr)) return hdr;
      releaseTargets(hdr);
      halfFloat = false;
    }

    const ldr = make(gl.RGBA8, gl.UNSIGNED_BYTE);
    if (!allComplete(ldr)) {
      releaseTargets(ldr);
      throw new Error("WebGL: offscreen framebuffers are incomplete");
    }
    return ldr;
  }

  // ---- program construction ----------------------------------------------

  function buildPrograms(): void {
    halfFloat = !!gl.getExtension("EXT_color_buffer_float");
    fibre = link(FIBRE_VERT, FIBRE_FRAG, SHARED_UNIFORMS, "fibre");
    sprite = link(SPRITE_VERT, SPRITE_FRAG, SHARED_UNIFORMS, "sprite");
    blur = link(FULLSCREEN_VERT, BLUR_FRAG, BLUR_UNIFORMS, "blur");
    comp = link(FULLSCREEN_VERT, COMPOSITE_FRAG, COMPOSITE_UNIFORMS, "composite");
    vao = gl.createVertexArray();
    if (!vao) throw new Error("WebGL: createVertexArrayFailed");
  }

  // Null uniform locations are silently ignored by uniform* calls (WebGL spec).
  function applyShared(p: Prog): void {
    const l = p.loc;
    gl.uniform2f(l.uRes, S.pxW, S.pxH);
    gl.uniform1f(l.uDpr, S.dpr);
    gl.uniform1f(l.uTau, S.tau);
    gl.uniform1f(l.uTime, S.time);
    gl.uniform1f(l.uIntro, S.intro);
    gl.uniform1f(l.uPortrait, S.portrait);
    gl.uniform1f(l.uAlpha, 1);
    gl.uniform1f(l.uWidth, RIBBON_WIDTH);
    gl.uniform1f(l.uDof, DOF);
    gl.uniform3f(l.uColHigh, S.colHigh[0], S.colHigh[1], S.colHigh[2]);
    gl.uniform3f(l.uColMain, S.colMain[0], S.colMain[1], S.colMain[2]);
    gl.uniform3f(l.uColDeep, S.colDeep[0], S.colDeep[1], S.colDeep[2]);
  }

  // ---- Renderer API -------------------------------------------------------

  function resize(width: number, height: number, dpr: number): void {
    if (disposed || lost) return;

    const cssW = Math.max(1, Math.round(width));
    const cssH = Math.max(1, Math.round(height));
    const d = Math.min(Math.max(dpr > 0 ? dpr : 1, 0.5), DPR_CAP);
    const bw = Math.max(1, Math.round(cssW * d));
    const bh = Math.max(1, Math.round(cssH * d));

    S.dpr = d;
    S.portrait = cssW / cssH < 0.95 ? 1 : 0;

    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;

    if (T && bw === S.pxW && bh === S.pxH) return;

    S.pxW = bw;
    S.pxH = bh;
    if (T) {
      releaseTargets(T);
      T = null;
    }
    T = allocateTargets();
  }

  function render(frame: FrameState): void {
    if (disposed || lost) return;
    const t = T;
    if (!t || S.pxW <= 0 || S.pxH <= 0) return;

    const cfg = frame.config;
    const pal = PALETTES[cfg.palette];
    const isLight = frame.theme === "light";

    S.tau = frame.tau;
    S.time = frame.time;
    S.intro = Math.min(1, Math.max(0, frame.intro));
    S.colHigh = hexToLinear(pal.highlight);
    S.colMain = hexToLinear(pal.main);
    S.colDeep = hexToLinear(pal.deep);
    S.bg = hexToLinear(isLight ? pal.lightBg : pal.darkBg);
    S.light = isLight ? 1 : 0;
    S.bloom = Math.min(2, Math.max(0, cfg.bloom));
    S.exposure = Math.min(2, Math.max(0.4, cfg.exposure));

    const density = Math.min(2, Math.max(0.25, cfg.density));
    const instances = (base: number) => Math.max(1, Math.round(base * density));

    gl.bindVertexArray(vao);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.colorMask(true, true, true, true);

    // ---- scene pass: additive accumulation into the offscreen target ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.scene.fbo);
    gl.viewport(0, 0, t.scene.w, t.scene.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);

    const visible = (from: number, to: number): boolean => S.tau >= from && S.tau <= to;

    // sprites: bokeh, then the ragged-wall beads for fan and brush
    gl.useProgram(sprite.program);
    applyShared(sprite);
    if (visible(3.0, 4.55)) {
      gl.uniform1i(sprite.loc.uMode, 2);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances(SPRITE_COUNT.bokeh));
    }
    if (visible(4.0, 6.1)) {
      gl.uniform1i(sprite.loc.uMode, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances(SPRITE_COUNT.fan));
    }
    if (visible(8.4, 10.35)) {
      gl.uniform1i(sprite.loc.uMode, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances(SPRITE_COUNT.brush));
    }

    // fibre ribbons: each mode fades itself from uTau, so skip the invisible ones
    gl.useProgram(fibre.program);
    applyShared(fibre);
    gl.uniform1i(fibre.loc.uSegments, SEGMENTS);
    const ribbonVerts = (SEGMENTS + 1) * 2;
    const modes: Array<[number, number, number, number]> = [
      [0, instances(STRAND_COUNT.fan), 3.2, 6.65],
      [1, instances(STRAND_COUNT.brush), 4.1, 10.25],
      [2, instances(STRAND_COUNT.beam), 8.95, 13.25],
      [3, instances(STRAND_COUNT.glass), 11.95, 16.55],
      [4, instances(STRAND_COUNT.tube), 15.9, 18.7],
      [5, instances(STRAND_COUNT.iris), 18.5, 99],
    ];
    for (const [mode, count, from, to] of modes) {
      if (!visible(from, to)) continue;
      gl.uniform1i(fibre.loc.uMode, mode);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ribbonVerts, count);
    }

    // ---- bloom: separable 9-tap Gaussian at 1/4 and 1/8 resolution -------
    gl.disable(gl.BLEND);
    gl.useProgram(blur.program);
    gl.uniform1i(blur.loc.uTex, 0);

    const blurPass = (dst: Target, src: Target, dx: number, dy: number): void => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(blur.loc.uDir, dx, dy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    blurPass(t.b1h, t.scene, 1 / t.b1h.w, 0);
    blurPass(t.b1v, t.b1h, 0, 1 / t.b1v.h);
    blurPass(t.b2h, t.b1v, 1 / t.b2h.w, 0);
    blurPass(t.b2v, t.b2h, 0, 1 / t.b2v.h);

    // ---- composite to the default framebuffer ----------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, S.pxW, S.pxH);
    gl.useProgram(comp.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.scene.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, t.b1v.tex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, t.b2v.tex);

    gl.uniform1i(comp.loc.uScene, 0);
    gl.uniform1i(comp.loc.uBlur1, 1);
    gl.uniform1i(comp.loc.uBlur2, 2);
    gl.uniform1f(comp.loc.uBloom, S.bloom);
    gl.uniform1f(comp.loc.uExposure, S.exposure);
    gl.uniform1f(comp.loc.uLight, S.light);
    gl.uniform3f(comp.loc.uBg, S.bg[0], S.bg[1], S.bg[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // never leave a render target bound to a sampler across frames
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    if (lost) return;

    if (T) {
      releaseTargets(T);
      T = null;
    }
    gl.deleteProgram(fibre.program);
    gl.deleteProgram(sprite.program);
    gl.deleteProgram(blur.program);
    gl.deleteProgram(comp.program);
    if (vao) {
      gl.deleteVertexArray(vao);
      vao = null;
    }
  }

  // ---- context loss -------------------------------------------------------

  const onLost = (e: Event): void => {
    e.preventDefault();
    lost = true;
  };

  const onRestored = (): void => {
    if (disposed) return;
    try {
      T = null;
      buildPrograms();
      if (S.pxW > 0 && S.pxH > 0) T = allocateTargets();
      lost = false;
    } catch {
      lost = true;
    }
  };

  buildPrograms();
  canvas.addEventListener("webglcontextlost", onLost, false);
  canvas.addEventListener("webglcontextrestored", onRestored, false);

  return { kind: "webgl2", resize, render, dispose };
}
