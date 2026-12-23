import assert from "node:assert/strict";
import { test } from "node:test";
import { type Activity, type Body, type Goal, type Sex, activityFactor, calculateTarget, restingCalories } from "../lib/calculator.ts";
import { type Answers, EMPTY, clean, firstUnfinished, heightCm, problem, toProfile, weightKg } from "../lib/profile.ts";

const man: Body = { sex: "male", age: 30, heightCm: 175, weightKg: 75, activity: "sitting", gymDays: 5, goal: "maintain" };
const full: Answers = { ...EMPTY, sex: "male", age: "30", cm: "175", weight: "75", activity: "sitting", gymDays: 5, gymTime: "evening", goal: "recomp", diet: "veg" };

test("resting calories match the formula worked out by hand", () => {
  assert.equal(restingCalories(man), 1698.75); // 750 + 1093.75 - 150 + 5
  assert.equal(restingCalories({ sex: "female", age: 25, heightCm: 160, weightKg: 60 }), 1314); // 600 + 1000 - 125 - 161
});

test("a full example worked out by hand", () => {
  const t = calculateTarget({ ...man, goal: "recomp" });
  assert.equal(t.maintenance, 2340); // 1698.75 x 1.375 = 2335.8
  assert.equal(t.kcal, 2110); // 2106
  assert.equal(t.protein, 135); // 75 x 1.8
  assert.equal(t.fat, 59); // 2110 x 0.25 / 9
  assert.equal(t.carbs, 260); // (2110 - 540 - 531) / 4
});

test("goals change calories in the right direction and by the right amount", () => {
  const kcal = (goal: Goal) => calculateTarget({ ...man, goal }).kcal;
  assert.deepEqual([kcal("lose"), kcal("recomp"), kcal("maintain"), kcal("build")], [1870, 2110, 2340, 2570]);
});

test("activity never goes above 1.9", () => assert.equal(activityFactor("physical", 7), 1.9));

test("never cuts calories for someone underweight", () => {
  const t = calculateTarget({ ...man, weightKg: 50, goal: "lose" });
  assert.equal(t.kcal, t.maintenance);
  assert.equal(t.adjusted, "underweight");
});

test("keeps to a minimum, and never raises someone above maintenance to reach it", () => {
  const small = calculateTarget({ sex: "female", age: 60, heightCm: 150, weightKg: 50, activity: "sitting", gymDays: 0, goal: "lose" });
  assert.equal(small.maintenance, 1170);
  assert.equal(small.kcal, 1170);
  const mid = calculateTarget({ sex: "female", age: 50, heightCm: 155, weightKg: 58, activity: "sitting", gymDays: 0, goal: "lose" });
  assert.equal(mid.kcal, 1200);
  assert.equal(mid.adjusted, "minimum");
});

test("every allowed body gives sensible numbers that add up", () => {
  for (const sex of ["male", "female"] as Sex[]) for (const age of [18, 45, 100]) for (const heightCm of [120, 150, 175, 200, 230])
    for (const weightKg of [30, 50, 75, 120, 300]) for (const activity of ["sitting", "light", "feet", "physical"] as Activity[])
      for (const gymDays of [0, 4, 7]) for (const goal of ["lose", "recomp", "maintain", "build"] as Goal[]) {
        const bmi = weightKg / (heightCm / 100) ** 2;
        if (bmi < 14 || bmi > 70) continue;
        const t = calculateTarget({ sex, age, heightCm, weightKg, activity, gymDays, goal });
        const label = JSON.stringify({ sex, age, heightCm, weightKg, activity, gymDays, goal, t });
        assert.ok(t.kcal > 0 && t.protein > 0 && t.fat > 0 && t.carbs > 0, label);
        assert.ok(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) <= 3, label);
      }
});

test("units convert correctly", () => {
  assert.ok(Math.abs(heightCm({ ...full, heightUnit: "ft", feet: "5", inches: "9" }) - 175.26) < 0.001);
  assert.ok(Math.abs(weightKg({ ...full, weightUnit: "lb", weight: "165" }) - 74.843) < 0.001);
  assert.equal(weightKg({ ...full, weight: "72,5" }), 72.5);
});

test("bad answers are caught", () => {
  for (const age of ["", "17", "101", "abc", "-20", "30.5", "1e2"]) assert.ok(problem("age", { ...full, age }), age);
  for (const cm of ["", "119", "231", "5.9"]) assert.ok(problem("height", { ...full, cm }), cm);
  assert.ok(problem("height", { ...full, heightUnit: "ft", feet: "5", inches: "12" }));
  for (const weight of ["", "29", "301"]) assert.ok(problem("weight", { ...full, weight }), weight);
  assert.ok(problem("gym", { ...full, gymTime: null }));
  assert.equal(problem("gym", { ...full, gymDays: 0, gymTime: null }), null);
});

test("answers become a profile only when complete", () => {
  assert.equal(toProfile(EMPTY), null);
  assert.equal(firstUnfinished({ ...full, goal: null }), 6);
  const p = toProfile({ ...full, avoid: ["milk", "other"], avoidOther: " brinjal, , okra ", whey: true })!;
  assert.deepEqual(p.avoid, ["milk", "brinjal", "okra"]);
  assert.equal(p.whey, false); // whey is made from milk
});

test("damaged saved data is dropped, good data is kept", () => {
  assert.deepEqual(clean(null), EMPTY);
  assert.deepEqual(clean({ sex: "x", age: 5, gymDays: 9, avoid: "milk", junk: 1 }), EMPTY);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(full))), full);
});
