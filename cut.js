import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
env.wasm.wasmPaths = { wasm: new URL(wasm, location.href).href };
env.wasm.numThreads = 1;
let model;
export async function cut(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  model ??= InferenceSession.create("/u2netp.onnx");
  const session = await model;
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  const n = 320,
    size = n * n;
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
  const result = await session.run({
    [session.inputNames[0]]: new Tensor("float32", input, [1, 3, n, n]),
  });
  const mask = result[session.outputNames[0]].data;
  let x = n,
    y = n,
    right = 0,
    bottom = 0;
  for (let j = 0; j < size; j++) {
    rgb[j * 4 + 3] = (mask[j] - 0.18) * 400;
    if (mask[j] > 0.4) {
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
