// A top forms one continuous region. Shoes and accessories can form a pair.
export function keepLargest(mask, width) {
  let largest = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    mask[i] = 0;
    const region = [i];
    for (const p of region) {
      for (const q of [p - width, p + width, p - 1, p + 1]) {
        if (!mask[q] || Math.abs((q % width) - (p % width)) > 1) continue;
        mask[q] = 0;
        region.push(q);
      }
    }
    if (region.length > largest.length) largest = region;
  }
  for (const i of largest) mask[i] = 255;
}
