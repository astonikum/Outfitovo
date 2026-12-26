import { test } from "node:test";
import assert from "node:assert/strict";
import { productUrl } from "./product.js";
import { download } from "./product-fetch.js";

test("Из текста для отправки извлекается товар с выбранным вариантом", () => {
  assert.equal(
    productUrl(
      "Посмотри куртку https://shop.example/p/12?color=blue#top в магазине",
    ),
    "https://shop.example/p/12?color=blue",
  );
  for (const url of [
    "file:///tmp/test",
    "https://user@shop.example/",
    "https://127.0.0.1/",
    "https://localhost/",
  ])
    assert.throws(() => productUrl(url));
});
test("Загрузчик отклоняет локальные адреса и нестандартные порты", async () => {
  for (const url of [
    "https://[::1]/",
    "http://example.org",
    "https://127.0.0.1",
    "https://example.org:8080",
    "https://localhost",
  ])
    await assert.rejects(download(url, false, AbortSignal.timeout(1000)));
});
