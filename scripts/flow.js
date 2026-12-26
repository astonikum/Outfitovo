import { webkit } from "playwright";
import assert from "node:assert/strict";
const b = await webkit.launch();
const p = await b.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 200));
});
p.setDefaultTimeout(95000);
const tap = (a) =>
  p
    .locator('[data-a="' + a + '"]')
    .first()
    .tap();
const wait = () => p.waitForSelector("body:not(.busy)");
await p.goto("http://localhost:1420/");
await tap("add");
const jacket = await p.evaluate(async () => {
  const img = new Image();
  img.src = "/clothes.png";
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 418;
  c.getContext("2d").drawImage(img, 0, 0);
  return c.toDataURL().split(",")[1];
});
const file = {
  name: "jacket.png",
  mimeType: "image/png",
  buffer: Buffer.from(jacket, "base64"),
};
await p.setInputFiles("#gallery", [file, file]);
await wait();
await p.waitForSelector(".preview img");
console.log(
  "cut",
  await p
    .locator(".preview img")
    .evaluate((i) => [i.src.slice(0, 20), i.width]),
);
await p.fill("[name=name]", "Замшевая куртка");
if (process.env.LIVE) {
  await tap("analyze");
  await wait();
  console.log(
    "analysis",
    await p.inputValue("[name=info]"),
    await p.locator("output").innerText(),
  );
}
await p.locator("[name=name]").blur();
await p.locator("dialog").evaluate((e) => (e.scrollTop = 0));
await p.waitForTimeout(500);
await p.screenshot({ path: "docs/card.png" });
await tap("save");
await wait();
await p.reload();
await tap("wear");
await tap("feedback");
await p.fill("textarea", "Тепло");
await tap("note:0");
await wait();
await tap("history");
await p.waitForSelector(".record");
await tap("closet");
await p.locator("article button").first().tap();
await p.getByText(/Отзывы .*Тепло/).waitFor();
await p.check("[name=wash]");
await tap("save");
await wait();
assert.equal(await p.locator(".board").count(), 0);
console.log("ok");
await b.close();
