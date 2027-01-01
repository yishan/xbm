import type { FrameState, Renderer } from "./types";
import { createWebGLRenderer } from "./webgl";
import { createCanvas2DRenderer } from "./canvas2d";

interface Size {
  width: number;
  height: number;
  dpr: number;
}

function makeCanvas(host: HTMLElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  return canvas;
}

function force2D(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("renderer") === "2d";
  } catch {
    return false;
  }
}

export function createRenderer(host: HTMLElement): Renderer {
  let current: Renderer | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let size: Size | null = null;
  let frame: FrameState | null = null;
  let disposed = false;
  let onLost: ((event: Event) => void) | null = null;

  const detach = (): void => {
    if (canvas && onLost) canvas.removeEventListener("webglcontextlost", onLost);
    onLost = null;
    if (current) {
      try {
        current.dispose();
      } catch {
        // ignore
      }
      current = null;
    }
    if (canvas) {
      canvas.remove();
      canvas = null;
    }
  };

  const applyState = (r: Renderer): void => {
    if (size) r.resize(size.width, size.height, size.dpr);
    if (frame) r.render(frame);
  };

  const switchTo2D = (): void => {
    if (disposed) return;
    detach();
    const c = makeCanvas(host);
    const r = createCanvas2DRenderer(c);
    canvas = c;
    current = r;
    host.dataset.renderer = "canvas2d";
    applyState(r);
  };

  const handleLost = (event: Event): void => {
    event.preventDefault();
    switchTo2D();
  };

  if (!force2D()) {
    const c = makeCanvas(host);
    try {
      const r = createWebGLRenderer(c);
      canvas = c;
      current = r;
      host.dataset.renderer = "webgl2";
      onLost = handleLost;
      c.addEventListener("webglcontextlost", onLost);
    } catch {
      c.remove();
    }
  }
  if (!current) switchTo2D();

  return {
    get kind() {
      return current ? current.kind : "canvas2d";
    },
    resize(width, height, dpr) {
      size = { width, height, dpr };
      current?.resize(width, height, dpr);
    },
    render(f) {
      frame = f;
      current?.render(f);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      detach();
    },
  };
}
