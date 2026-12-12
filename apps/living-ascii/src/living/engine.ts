import * as THREE from "three";
import { deriveMaps } from "./maps.js";
import { buildField } from "./field.js";
import { makePost } from "./post.js";
import { DEFAULTS, type Params } from "./params.js";

export type EngineSource = HTMLImageElement | HTMLCanvasElement;
export type EngineSettings = Params & { paper: boolean };

export function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return canvas.getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

export function isSoftwareRenderer(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): boolean {
  try {
    const rendererConstant =
      gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ??
      gl.RENDERER;
    const renderer = gl.getParameter(rendererConstant);
    if (typeof renderer !== "string") return false;
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

export class LivingEngine {
  get canvas(): HTMLCanvasElement {
    return this.canvasEl;
  }

  get strandCount(): number {
    return this.field?.count ?? 0;
  }

  get outputSize(): { width: number; height: number } {
    return { width: this.W, height: this.H };
  }

  get isSoftware(): boolean {
    return this.software;
  }

  onFrame: ((phase: number) => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private canvasEl: HTMLCanvasElement;
  private source: EngineSource | null = null;
  private cropped: HTMLCanvasElement | null = null;
  private maps: ReturnType<typeof deriveMaps> | null = null;
  private field: ReturnType<typeof buildField> | null = null;
  private post: ReturnType<typeof makePost> | null = null;
  private W = 0;
  private H = 0;
  private cssW = 0;
  private cssH = 0;
  public settings: EngineSettings;
  private playing = true;
  private reduced = false;
  private software = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId: number | null = null;
  private frame = 0;
  private maxPixels: number;
  private lastSource: EngineSource | null = null;
  private lastW = 0;
  private lastH = 0;
  private drawCost = 0;
  private lastDrawEnd = 0;

  constructor(
    canvas: HTMLCanvasElement,
    options?: { maxPixels?: number },
  ) {
    if (!hasWebGL2()) {
      throw new Error("WebGL2 not supported");
    }

    this.canvasEl = canvas;
    this.maxPixels = options?.maxPixels ?? 2_000_000;
    this.settings = { ...DEFAULTS, paper: false };

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(1);

    // Software WebGL (SwiftShader, llvmpipe, etc.) can saturate the GPU
    // process even with frame pacing. Cap pixels and flag software mode
    // unless the debug `full` query parameter is present.
    const gl = this.renderer.getContext();
    if (
      isSoftwareRenderer(gl) &&
      !new URLSearchParams(window.location.search).has("full")
    ) {
      this.maxPixels = Math.min(this.maxPixels, 300_000);
      this.software = true;
      this.playing = false;
    }

    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    canvas.addEventListener("webglcontextlost", this.handleContextLost);
  }

  setSource(src: EngineSource): void {
    this.source = src;
    this.lastSource = null;
    this.rebuild();
  }

  setSize(cssW: number, cssH: number): boolean {
    if (cssW < 2 || cssH < 2) return false;

    const scale =
      this.settings.mode === "flow"
        ? Math.min(window.devicePixelRatio || 1, 2)
        : 1;
    let W = Math.round((cssW * scale) / this.settings.glyph);
    let H = Math.round((cssH * scale) / this.settings.glyph);

    if (W * H > this.maxPixels) {
      const fit = Math.sqrt(this.maxPixels / (W * H));
      W = Math.floor(W * fit);
      H = Math.floor(H * fit);
    }

    W = Math.max(2, W % 2 === 0 ? W : W - 1);
    H = Math.max(2, H % 2 === 0 ? H : H - 1);

    if (W === this.W && H === this.H && cssW === this.cssW && cssH === this.cssH) {
      return false;
    }

    this.cssW = cssW;
    this.cssH = cssH;
    this.W = W;
    this.H = H;
    this.renderer.setSize(W, H, false);
    this.rebuild();
    return true;
  }

  setSettings(next: EngineSettings): void {
    const previous = this.settings;
    const densityChanged = next.density !== previous.density;
    const glyphChanged = next.glyph !== previous.glyph;
    const modeChanged = next.mode !== previous.mode;
    const loopChanged = next.loop !== previous.loop;

    if (loopChanged) {
      const phase = this.getPhase();
      this.elapsed = phase * next.loop;
      this.settings.loop = next.loop;
    }

    this.settings = { ...next };

    if (glyphChanged || modeChanged) {
      const rebuilt = this.setSize(this.cssW, this.cssH);
      if (!rebuilt) {
        this.applyUniforms();
        this.drawCurrentFrame();
      }
      return;
    }

    if (densityChanged) {
      this.rebuild();
      return;
    }

    this.applyUniforms();

    if (this.rafId === null) {
      this.drawCurrentFrame();
    }
  }

  getPhase(): number {
    if (this.settings.loop <= 0) return 0;
    return (this.elapsed % this.settings.loop) / this.settings.loop;
  }

  setPhase(t: number): void {
    this.elapsed = t * this.settings.loop;
    this.drawCurrentFrame();
  }

  draw(t: number): void {
    if (!this.field || !this.post) return;
    this.field.update(t);
    this.post.renderScene(this.frame++);
    this.post.output(this.settings.mode);
    this.onFrame?.(t);
  }

  play(): void {
    this.playing = true;
    if (!this.reduced && !document.hidden) this.startLoop();
  }

  pause(): void {
    this.playing = false;
    this.stopLoop();
  }

  isPlaying(): boolean {
    return this.playing;
  }

  isReduced(): boolean {
    return this.reduced;
  }

  setReduced(r: boolean): void {
    if (this.reduced === r) return;
    this.reduced = r;
    if (r) {
      this.stopLoop();
      this.drawCurrentFrame();
    } else if (this.playing && !document.hidden) {
      this.startLoop();
    }
  }

  start(): void {
    if (this.playing && !this.reduced && !document.hidden) {
      this.startLoop();
    }
  }

  snapshot(): Promise<Blob | null> {
    this.drawCurrentFrame();

    const factor =
      this.settings.mode === "flow"
        ? 1
        : Math.max(
            1,
            Math.round(
              this.settings.glyph * Math.min(window.devicePixelRatio || 1, 2),
            ),
          );
    const canvas = document.createElement("canvas");
    canvas.width = this.W * factor;
    canvas.height = this.H * factor;
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.resolve(null);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, 0, 0, canvas.width, canvas.height);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  dispose(): void {
    this.stopLoop();
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    this.canvasEl.removeEventListener("webglcontextlost", this.handleContextLost);
    this.disposeFieldAndPost();
    this.disposeMaps();
    this.renderer.dispose();
  }

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.stopLoop();
    else if (this.playing && !this.reduced) this.startLoop();
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.pause();
  };

  private startLoop = (): void => {
    if (this.rafId !== null) return;

    const tick = (ts: number) => {
      if (this.lastTs === 0) this.lastTs = ts;
      const dt = Math.min(0.1, (ts - this.lastTs) / 1000);
      this.lastTs = ts;

      if (!this.playing || this.reduced || document.hidden) {
        this.stopLoop();
        return;
      }

      // On slow GPUs a single draw can block the main thread for most of the
      // frame budget. Pace draws so rendering never occupies more than about
      // half of the main thread, leaving the rest for input and React.
      // Software mode needs a stricter gap: rendering takes at most a third
      // of the main thread, leaving more time for input/React.
      const shouldDraw = this.software
        ? ts - this.lastDrawEnd >= 2 * this.drawCost
        : this.drawCost < 12 || ts - this.lastDrawEnd >= this.drawCost;

      this.elapsed += dt;

      if (shouldDraw) {
        const drawStart = performance.now();
        this.drawCurrentFrame();
        const drawEnd = performance.now();
        const cost = drawEnd - drawStart;
        this.drawCost = this.drawCost ? this.drawCost * 0.7 + cost * 0.3 : cost;
        this.lastDrawEnd = drawEnd;
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  };

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTs = 0;
  }

  private drawCurrentFrame(): void {
    this.draw(this.reduced ? 0.25 : this.getPhase());
  }

  private applyUniforms(): void {
    if (!this.field || !this.post || !this.maps) return;

    const windRad =
      this.settings.wind === null
        ? this.maps.dominant
        : (this.settings.wind * Math.PI) / 180;

    this.field.uniforms.uWind.value.set(Math.cos(windRad), Math.sin(windRad));
    this.field.uniforms.uLight.value = (this.settings.light * Math.PI) / 180;
    this.field.uniforms.uAmp.value = this.settings.amp;
    this.field.uniforms.uDrift.value = this.settings.drift;
    this.field.uniforms.uLean.value = this.settings.lean;
    this.post.ascii.drawMat.uniforms.uWeight.value = this.settings.weight;
    this.post.ascii.drawMat.uniforms.uPaperOn.value = this.settings.paper ? 1 : 0;
    this.post.finalMat.uniforms.uPaperOn.value = this.settings.paper ? 1 : 0;
  }

  private rebuild(): void {
    if (!this.source || this.W < 2 || this.H < 2) return;

    const sameSourceAndSize =
      this.source === this.lastSource && this.W === this.lastW && this.H === this.lastH;

    if (!sameSourceAndSize) {
      this.cropped = this.cropToCover(this.source, this.W, this.H);
      this.disposeFieldAndPost();
      this.disposeMaps();
      this.maps = deriveMaps(this.cropped);
      this.lastSource = this.source;
      this.lastW = this.W;
      this.lastH = this.H;
    } else {
      this.disposeFieldAndPost();
    }

    const windRad =
      this.settings.wind === null
        ? this.maps!.dominant
        : (this.settings.wind * Math.PI) / 180;

    this.field = buildField(this.renderer, {
      image: this.cropped!,
      maps: this.maps!,
      width: this.W,
      height: this.H,
      wind: windRad,
      light: (this.settings.light * Math.PI) / 180,
      amp: this.settings.amp,
      density: this.settings.density,
      drift: this.settings.drift,
      lean: this.settings.lean,
    });

    this.post = makePost(this.renderer, this.W, this.H, this.field);
    this.applyUniforms();
    this.drawCurrentFrame();
  }

  private cropToCover(
    source: EngineSource,
    targetW: number,
    targetH: number,
  ): HTMLCanvasElement {
    const srcW =
      source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const srcH =
      source instanceof HTMLImageElement ? source.naturalHeight : source.height;

    const longSide = Math.max(targetW, targetH);
    const scale = Math.min(1, 1600 / longSide);
    const cw = Math.max(2, Math.round(targetW * scale));
    const ch = Math.max(2, Math.round(targetH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2d context not available");

    const targetAspect = targetW / targetH;
    const srcAspect = srcW / srcH;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (srcAspect > targetAspect) {
      sw = srcH * targetAspect;
      sx = (srcW - sw) / 2;
    } else {
      sh = srcW / targetAspect;
      sy = (srcH - sh) / 2;
    }

    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, cw, ch);
    return canvas;
  }

  private disposeFieldAndPost(): void {
    this.field?.dispose();
    this.post?.dispose();
    this.field = null;
    this.post = null;
  }

  private disposeMaps(): void {
    if (this.maps) {
      this.maps.tex.dispose();
      this.maps = null;
    }
  }
}

export function canRecord(): boolean {
  return (
    typeof MediaRecorder !== "undefined" &&
    "captureStream" in HTMLCanvasElement.prototype &&
    (MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ||
      MediaRecorder.isTypeSupported("video/webm"))
  );
}

export function recordLoop(
  engine: LivingEngine,
  onProgress?: (fraction: number) => void,
): { done: Promise<Blob>; cancel: () => void } {
  engine.setPhase(0);
  engine.play();

  const stream = engine.canvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 8_000_000,
  });

  const chunks: Blob[] = [];
  const previousOnFrame = engine.onFrame;

  let finished = false;
  let cancelled = false;
  let hasDrawn = false;
  let previousPhase: number | null = null;
  let resolveDone!: (blob: Blob) => void;
  let rejectDone!: (reason?: unknown) => void;

  const handleVisibility = () => {
    if (document.hidden) {
      if (recorder.state === "recording") recorder.pause();
    } else if (
      !cancelled &&
      !finished &&
      recorder.state === "paused"
    ) {
      recorder.resume();
    }
  };

  const cleanup = () => {
    document.removeEventListener("visibilitychange", handleVisibility);
    engine.onFrame = previousOnFrame;
    stream.getTracks().forEach((track) => track.stop());
  };

  const done = new Promise<Blob>((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });

  recorder.ondataavailable = (event: BlobEvent) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  recorder.onstop = () => {
    if (cancelled) {
      cleanup();
      rejectDone(new DOMException("Recording cancelled", "AbortError"));
      return;
    }
    cleanup();
    const blob = new Blob(chunks, { type: "video/webm" });
    resolveDone(blob);
  };

  engine.onFrame = (phase: number): void => {
    if (cancelled || finished) return;

    onProgress?.(phase);

    if (hasDrawn && previousPhase !== null && phase < previousPhase) {
      finished = true;
      previousOnFrame?.(phase);
      recorder.stop();
      return;
    }

    previousPhase = phase;
    hasDrawn = true;
    previousOnFrame?.(phase);
  };

  document.addEventListener("visibilitychange", handleVisibility);
  recorder.start();

  const cancel = (): void => {
    if (cancelled || finished) return;
    cancelled = true;
    recorder.stop();
  };

  return { done, cancel };
}
