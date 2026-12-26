import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, local } from "./stylist.js";
const items = [0, 1, 1, 2, 3, 6].map((type, id) => ({
  type,
  id,
  wear: id === 1 ? 10 : 0,
  wash: id === 4,
}));
test("ИИ не может выбрать недоступные, лишние и несовместимые вещи", () => {
  assert.deepEqual(normalize(items, [999, 4, 0, 1, 2, 3, 5]), [0, 1, 3]);
  assert.deepEqual(normalize(items, [5, 1, 3, 0]), [5, 0]);
});
test("Подбор учитывает ветер, вечернее похолодание и частоту ношения", () => {
  const d = {
    items,
    look: [],
    plan: "В городе",
    wish: "",
    weather: { hours: [[10, 21, 21, 1, 0]] },
  };
  assert.deepEqual(local(d), [2, 3]);
  d.weather.hours.push([20, 13, 9, 3, 10]);
  assert.deepEqual(local(d), [0, 2, 3]);
  d.weather.hours = [[10, 20, 19, 7, 0]];
  assert.deepEqual(local(d), [0, 2, 3]);
});
