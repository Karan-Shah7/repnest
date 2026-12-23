import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, type Ranges, bmi, categoryOf, disagreement, weightBands } from "../lib/bmi.ts";
import { LB } from "../lib/profile.ts";

test("matches worked examples", () => {
  assert.equal(bmi(75, 175), 24.5); // 75 / 3.0625
  assert.equal(bmi(200 * LB, 68 * 2.54), 30.4); // the CDC's own example: 5 ft 8 in, 200 lb
});

test("categories change exactly at the published limits", () => {
  const at = (r: Ranges) => [18.4, 18.5, 22.9, 23, 24.9, 25, 29.9, 30].map((n) => categoryOf(n, r));
  assert.deepEqual(at("who"), ["under", "healthy", "healthy", "healthy", "healthy", "over", "over", "obese"]);
  assert.deepEqual(at("indian"), ["under", "healthy", "healthy", "over", "over", "obese", "obese", "obese"]);
});

test("every weight in the chart gets the category the calculator gives it", () => {
  for (const ranges of ["indian", "who"] as Ranges[]) for (const unit of [1, LB]) for (let height = 120; height <= 230; height += 2.54) {
    const bands = weightBands(height, ranges, unit);
    for (const category of CATEGORIES) {
      const [first, last] = bands[category];
      const low = first ?? last! - 5, high = last ?? first! + 5;
      assert.ok(low <= high);
      for (let w = low; w <= high; w++) assert.equal(categoryOf(bmi(w * unit, height), ranges), category, `${height} ${w} ${ranges}`);
    }
  }
});

test("says so in words only when the two sets of ranges disagree", () => {
  for (const n of [17, 18.5, 22.9, 30, 40]) assert.equal(disagreement(n), null);
  assert.match(disagreement(24)!, /^Healthy by WHO.*count this as overweight/);
  assert.match(disagreement(bmi(88, 73 * 2.54))!, /^Slightly overweight by WHO.*count this as obese/);
  assert.match(disagreement(29.9)!, /^Overweight by WHO.*count this as obese/);
});
