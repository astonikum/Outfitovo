import assert from "node:assert/strict";
import { webkit } from "playwright";
const b = await webkit.launch(),
  p = await b.newPage();
p.on("console", (m) => console.log(m.text().slice(0, 150)));
await p.goto("http://localhost:1420/");
const result = await p.evaluate(async () => {
  const img = new Image();
  img.src = "/clothes.png";
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 418;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const { cut } = await import("/cut.js");
  img.src = await cut(c.toDataURL());
  await img.decode();
  ctx.clearRect(0, 0, 418, 418);
  ctx.drawImage(img, 0, 0);
  const alpha = ctx.getImageData(0, 0, 418, 418).data;
  document.body.replaceChildren(img);
  document.body.style.background = "#ded5fa";
  return [img.width, img.height, alpha[3], alpha[(200 * 418 + 200) * 4 + 3]];
});
assert.deepEqual(result.slice(2), [0, 255]);
await p.screenshot({
  path: "docs/cut.png",
  clip: { x: 385, y: 0, width: 418, height: 418 },
});
await b.close();
