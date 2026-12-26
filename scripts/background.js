import { webkit } from "playwright";
import assert from "node:assert/strict";
const browser = await webkit.launch();
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", console.error);
  const tap = (a) =>
    p
      .locator('[data-a="' + a + '"]')
      .first()
      .tap();
  let requests = 0;
  const { promise, resolve } = Promise.withResolvers();
  await p.route("**/api/style", async (r) => {
    requests++;
    await promise;
    await r.fulfill({ json: { ids: [7, 8, 9], why: "Новый комплект" } });
  });
  await p.goto("http://localhost:1420/?demo");
  await tap("settings");
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    const aligned = await p.locator(".settings label").evaluateAll((labels) =>
      labels.map((label) => {
        const range = document.createRange();
        range.selectNodeContents(label.firstChild);
        const text = range.getBoundingClientRect(),
          toggle = label.querySelector("input").getBoundingClientRect();
        return (
          range.getClientRects().length === 1 &&
          text.right < toggle.left &&
          Math.abs(
            text.top + text.height / 2 - toggle.top - toggle.height / 2,
          ) < 3
        );
      }),
    );
    assert.deepEqual(aligned, [true, true]);
    if (width === 320) await p.screenshot({ path: "/tmp/settings320.png" });
  }
  await p.check("[name=smart]");
  await tap("today");
  await tap("plan");
  await p.fill("[name=wish]", "Светлый верх");
  await tap("apply");
  await tap("feedback");
  await p.fill("textarea", "Удобно");
  await tap("note:0");
  await tap("edit:0");
  await tap("save");
  assert.equal(requests, 0);
  const started = p.waitForRequest("**/api/style");
  await tap("shuffle");
  await started;
  assert.equal(await p.locator("body.busy").count(), 0);
  assert.ok(await p.locator("[data-a=shuffle]").isDisabled());
  await tap("closet");
  await tap("edit:1");
  await p.fill("[name=note]", "Ещё редактирую");
  resolve();
  await p.waitForTimeout(500);
  assert.equal(await p.inputValue("[name=note]"), "Ещё редактирую");
  await tap("save");
  await p.waitForSelector("nav .selected[data-a=closet]");
  await tap("today");
  await p.getByText("Новый комплект", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("Новый комплект", { exact: true }).waitFor();
  assert.equal(requests, 1);
  await p.locator('[data-a="edit:6"]').waitFor();
  for (const [reply, message] of [
    [{ status: 429 }, "лимит запросов"],
    [{ body: "bad json" }, "формат ответа"],
    [{ json: { ids: [], why: "" } }, "не нашёл"],
  ]) {
    await p.route("**/api/style", (r) => r.fulfill(reply), { times: 1 });
    await tap("shuffle");
    await p.locator("[role=status]").filter({ hasText: message }).waitFor();
    assert.equal(await p.locator(".why").innerText(), "Новый комплект");
  }
  await p.route(
    "**/api/style",
    (r) => r.fulfill({ json: { ids: ["1", 1, 500, "2"] } }),
    { times: 1 },
  );
  await tap("shuffle");
  await p.locator('[data-a="edit:0"]').waitFor();
  assert.equal(await p.locator(".board .item").count(), 2);
  console.log("Фоновый подбор и обработка ошибок проверены");
} finally {
  await browser.close();
}
