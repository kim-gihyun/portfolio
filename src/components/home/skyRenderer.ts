import { createStarBatch, packStars, type StarBatch } from "./starBatch";
import type { SkyFrame, SkyMessage } from "./stars.worker";

type Renderer = Omit<StarBatch, "uploadBuffer">;

export function skyRenderer(field: HTMLCanvasElement): Renderer | null {
  if (!field.transferControlToOffscreen || typeof Worker === "undefined") return createStarBatch(field);
  let worker: Worker | undefined;
  try {
    worker = new Worker(new URL("./stars.worker.ts", import.meta.url), { type: "module" });
    const canvas = field.transferControlToOffscreen();
    worker.postMessage({ canvas }, [canvas]);
  } catch {
    worker?.terminate();
    try { return createStarBatch(field); } catch { return null; }
  }
  const thread = worker;
  let sentSprite = false;
  let storedStride = 0;
  let storedHome = false;
  let pending: SkyFrame | undefined;
  let busy = false;
  // At most one frame in flight. Keep only the latest pointer and burst state.
  function flush() {
    if (busy || !pending) return;
    busy = true;
    thread.postMessage(pending);
    pending = undefined;
  }
  function lost() { field.dispatchEvent(new Event("webglcontextlost")); }
  thread.onerror = lost;
  thread.onmessage = ({ data }) => {
    if (data === "lost") return lost();
    busy = false;
    flush();
  };
  const renderer: Renderer = {
    resize(width, height, dpr, sprite) {
      const image = !sentSprite && sprite instanceof HTMLCanvasElement
        ? sprite.getContext("2d")?.getImageData(0, 0, sprite.width, sprite.height) : undefined;
      thread.postMessage({ size: [width, height, dpr], sprite: image } satisfies SkyMessage);
      sentSprite ||= !!image;
    },
    reuse(home, stride, count) {
      if (storedStride !== stride || (home && !storedHome)) return false;
      thread.postMessage({ reuse: [home, stride, count] } satisfies SkyMessage);
      return true;
    },
    upload(home, stride, stars) {
      storedHome = home;
      storedStride = stride;
      const data = packStars(stars);
      thread.postMessage({ data, home, stride } satisfies SkyMessage, [data.buffer]);
    },
    draw(state) {
      const targets = state.targets.map(({x,y,radius,focus}) => ({x,y,radius,focus}));
      pending = { state: { ...state, targets } };
      queueMicrotask(flush);
    },
    sparks(...args) {
      if (pending) pending.sparks = args;
    },
    dispose() {
      pending = undefined;
      thread.terminate();
    },
  };
  return renderer;
}
