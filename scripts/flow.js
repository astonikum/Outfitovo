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
await tap("shuffle");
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
await tap("add");
await tap("link");
await p.fill("[name=source]", "Куртка https://shop.example/item/12");
await p.waitForTimeout(500);
await p.screenshot({ path: "docs/import.png" });
await p.route("**/api/style", (r) => r.fulfill({ body: "{}" }));
await p.route("**/api/product", (r) => {
  const { image, url } = r.request().postDataJSON();
  const product = {
    "@type": "Product",
    name: "Куртка",
    sku: "J12",
    material: "Искусственная замша",
    image: ["/jacket.jpg"],
    color: "Коричневый",
  };
  const html =
    '<script type="application/ld+json">' +
    JSON.stringify(product) +
    "</script>";
  return r.fulfill({
    json: {
      url,
      mime: image ? "image/png" : "text/html",
      body: image ? jacket : Buffer.from(html).toString("base64"),
    },
  });
});
await tap("import");
await wait();
assert.equal(await p.inputValue("[name=material]"), "Искусственная замша");
assert.equal(await p.inputValue("[name=aliases]"), "J12");
assert.equal(await p.locator(".photos img").count(), 1);
assert.equal(await p.inputValue("[name=url]"), "https://shop.example/item/12");
await tap("save");
await wait();
await p.reload();
await tap("closet");
await p.getByRole("button", { name: "Куртка", exact: true }).tap();
assert.equal(await p.inputValue("[name=color]"), "Коричневый");
assert.equal(await p.locator(".photos img").count(), 1);
await tap("close");
await tap("add");
await p.fill("[name=name]", "Куртка J12");
await p.route("**/api/style", (r) =>
  r.fulfill({
    json: {
      name: "Куртка",
      images: ["https://shop.example/expired.jpg"],
      sources: [
        "https://shop.example/item/12",
        "https://second.example/item/12",
      ],
    },
  }),
);
await p.route("**/api/product", (r) =>
  r.request().postDataJSON().url.endsWith("expired.jpg")
    ? r.fulfill({ status: 404 })
    : r.fallback(),
);
const second = p.waitForRequest(
  (r) =>
    r.url().endsWith("/api/product") &&
    r.postDataJSON().url === "https://second.example/jacket.jpg",
);
await tap("analyze");
await wait();
await second;
assert.equal(await p.locator(".suggestions img").count(), 1);
assert.ok(
  (await p.locator(".suggestions img").getAttribute("src")).startsWith(
    "data:image/jpeg",
  ),
);
await p.screenshot({ path: "docs/standalone.png" });
await tap("pick:0");
await wait();
assert.equal(await p.inputValue("[name=name]"), "Куртка J12");
assert.equal(await p.inputValue("[name=url]"), "https://shop.example/item/12");
assert.equal(await p.locator(".photos img").count(), 1);
assert.ok(
  (await p.locator(".preview img").getAttribute("src")).startsWith(
    "data:image/png",
  ),
);
const previous = await p.locator(".preview img").getAttribute("src");
await tap("morePhotos");
await wait();
assert.equal(await p.locator(".preview img").getAttribute("src"), previous);
assert.equal(await p.locator(".suggestions img").count(), 0);
console.log("ok");
await b.close();
