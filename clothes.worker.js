import { keepLargest } from "./garment.js";
import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
env.wasm.wasmPaths = { wasm: new URL(wasm, location.href).href };
env.wasm.numThreads = 1;
const labels = [[4], [4], [5, 6], [9, 10], [16], [1, 3, 8, 17], [7]];
let model;
self.onmessage = async ({ data: { input, type, resolution } }) => {
  try {
    model ??= InferenceSession.create("/segformer.onnx");
    const session = await model;
    const result = await session.run({
      [session.inputNames[0]]: new Tensor("float32", input, [
        1,
        3,
        resolution,
        resolution,
      ]),
    });
    const { dims, data } = result[session.outputNames[0]];
    const n = dims[3],
      size = n * n;
    const mask = new Uint8ClampedArray(size);
    let body = 0,
      area = 0;
    for (let j = 0; j < size; j++) {
      let best = 0;
      for (let k = 1; k < dims[1]; k++)
        if (data[k * size + j] > data[best * size + j]) best = k;
      if (labels[type].includes(best)) {
        mask[j] = 255;
        area++;
      } else if (best === 2 || (best >= 11 && best <= 15)) body++;
    }
    if (type === 0 || type === 1 || type === 6) keepLargest(mask, n);
    self.postMessage({ mask, n, area, body }, [mask.buffer]);
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
