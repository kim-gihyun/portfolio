import { createStarBatch, type StarBatch } from "./starBatch";

export type SkyFrame = {
  state: Parameters<StarBatch["draw"]>[0];
  sparks?: Parameters<StarBatch["sparks"]>;
};
export type SkyMessage =
  | { canvas: OffscreenCanvas }
  | { size: [number, number, number]; sprite?: ImageData }
  | { data: Float32Array; home: boolean; stride: number }
  | { reuse: [boolean, number, number] }
  | SkyFrame;

let batch: StarBatch | null = null;
self.onmessage = ({ data }: MessageEvent<SkyMessage>) => {
  if ("canvas" in data) {
    data.canvas.addEventListener("webglcontextlost", () => self.postMessage("lost"));
    batch = createStarBatch(data.canvas);
    if (!batch) self.postMessage("lost");
  } else if (batch) {
    if ("size" in data) batch.resize(...data.size, data.sprite);
    else if ("reuse" in data) batch.reuse(...data.reuse);
    else if ("data" in data) batch.uploadBuffer(data.home, data.stride, data.data);
    else {
      batch.draw(data.state);
      if (data.sparks) batch.sparks(...data.sparks);
      self.postMessage("drawn");
    }
  }
};
