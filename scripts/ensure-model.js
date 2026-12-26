import { createHash } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
const dest = "public/segformer.onnx";
const hash = "2b18fbdd196a7ee12702c2fceaa6f812fe70d1154573a43bd62667b9157ee48d";
const valid = (bytes) =>
  bytes && createHash("sha256").update(bytes).digest("hex") === hash;
if (!valid(await readFile(dest).catch(() => null))) {
  const r = await fetch(
    "https://huggingface.co/Xenova/segformer_b2_clothes/resolve/cb6ac44e641faa309f29561c1afe08d87ef52631/onnx/model_quantized.onnx",
    { signal: AbortSignal.timeout(120000) },
  );
  if (!r.ok) throw Error("SegFormer HTTP " + r.status);
  const data = new Uint8Array(await r.arrayBuffer());
  if (!valid(data)) throw Error("Неверная контрольная сумма SegFormer");
  await writeFile(dest + ".tmp", data);
  await rename(dest + ".tmp", dest);
}
