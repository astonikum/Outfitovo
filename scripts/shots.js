import { webkit } from "playwright";
const browser = await webkit.launch();
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 200));
});
await p.goto("http://localhost:1420/?demo");
async function shot(name) {
  await p.waitForTimeout(800);
  await p.screenshot({ path: "docs/" + name + ".png" });
}
await shot("today");
const tap = (a) =>
  p
    .locator('[data-a="' + a + '"]')
    .first()
    .tap();
await tap("settings");
await shot("settings");
await tap("closet");
await shot("closet");
await tap("add");
await shot("add");
await tap("close");
await tap("today");
await tap("weather");
await shot("weather");
await tap("close");
await tap("plan");
await shot("plans");
await tap("close");
await p.goto("http://localhost:1420");
await shot("start");
await p.goto("http://localhost:1420/?demo");
for (const [width, height] of [
  [320, 568],
  [1280, 800],
]) {
  await p.setViewportSize({ width, height });
  await tap("today");
  await p.waitForTimeout(700);
  await p.screenshot({ path: "/tmp/top" + width + ".png" });
  await tap("closet");
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/bottom" + width + ".png" });
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error("overflow");
}
await browser.close();
