import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
env.wasm.wasmPaths = { wasm: new URL(wasm, location.href).href };
env.wasm.numThreads = 1;
let model;
let worker;
function segment(input, type, resolution) {
  return new Promise((resolve, reject) => {
    worker ??= new Worker(new URL("./clothes.worker.js", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) =>
      data.error ? reject(Error(data.error)) : resolve(data);
    worker.onerror = reject;
    worker.postMessage({ input, type, resolution }, [input.buffer]);
  });
}
async function pixels(src, n) {
  const img = new Image();
  img.src = src;
  await img.decode();

  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  const size = n * n;
  canvas.width = canvas.height = n;
  ctx.drawImage(img, 0, 0, n, n);
  const frame = ctx.getImageData(0, 0, n, n),
    rgb = frame.data;
  const input = new Float32Array(3 * size);
  for (let c = 0; c < 3; c++) {
    const mean = [0.485, 0.456, 0.406][c],
      std = [0.229, 0.224, 0.225][c];
    for (let j = 0; j < size; j++)
      input[c * size + j] = (rgb[j * 4 + c] / 255 - mean) / std;
  }
  return { img, input, canvas, ctx, frame };
}
export async function inspect(src, type) {
  const { img, input } = await pixels(src, 320);
  const { body, area, n } = await segment(input, type, 320);
  return {
    person: body / (n * n) >= 30 / (128 * 128),
    area: area / (n * n),
    quality: Math.min(img.width, img.height),
  };
}
export async function cut(src, type) {
  const n = type == null ? 320 : 512,
    size = n * n;
  const { img, input, canvas, ctx, frame } = await pixels(src, n);
  const rgb = frame.data;
  if (type != null) {
    const { mask, n: width, area, body } = await segment(input, type, n);
    if (body < 30) return cut(src);
    if (area < 40) throw Error("Не видно выбранную вещь");
    const alpha = ctx.createImageData(width, width);
    for (let j = 0; j < mask.length; j++) alpha.data[j * 4 + 3] = mask[j];
    return crop(img, canvas, alpha);
  }
  model ??= InferenceSession.create("/u2netp.onnx");
  const session = await model;
  const result = await session.run({
    [session.inputNames[0]]: new Tensor("float32", input, [1, 3, n, n]),
  });
  const mask = result[session.outputNames[0]].data;
  for (let j = 0; j < size; j++) rgb[j * 4 + 3] = (mask[j] - 0.18) * 400;
  return crop(img, canvas, frame);
}
function crop(img, canvas, frame) {
  const n = frame.width,
    size = n * n;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  let x = n,
    y = n,
    right = 0,
    bottom = 0;
  for (let j = 0; j < size; j++) {
    if (frame.data[j * 4 + 3] > 88) {
      x = Math.min(x, j % n);
      y = Math.min(y, Math.floor(j / n));
      right = Math.max(right, j % n);
      bottom = Math.max(bottom, Math.floor(j / n));
    }
  }
  if (right <= x || bottom <= y)
    throw Error("Не вижу вещь. Попробуйте другой ракурс.");
  ctx.putImageData(frame, 0, 0);
  const out = document.createElement("canvas"),
    o = out.getContext("2d");
  const sx = img.width / n,
    sy = img.height / n;
  out.width = (right - x + 12) * sx;
  out.height = (bottom - y + 12) * sy;
  o.drawImage(img, (6 - x) * sx, (6 - y) * sy);
  o.globalCompositeOperation = "destination-in";
  o.drawImage(canvas, (6 - x) * sx, (6 - y) * sy, img.width, img.height);
  return out.toDataURL();
}
