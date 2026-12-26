import { test } from "node:test";
import assert from "node:assert/strict";
import { keepLargest } from "./garment.js";
test("Маска худи отбрасывает отдельные фрагменты брюк", () => {
  const mask = Uint8Array.from([
    0, 255, 255, 0, 255, 255, 255, 255, 0, 0, 0, 0, 255, 0, 0, 255,
  ]);
  keepLargest(mask, 4);
  assert.deepEqual(
    [...mask],
    [0, 255, 255, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0],
  );
});
