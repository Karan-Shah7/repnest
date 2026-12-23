import assert from "node:assert/strict";
import { test } from "node:test";
import { FOODS } from "../lib/foods.ts";
import { type Day, buildDay, buildWeek, dayMacros, kitchen, mealMacros, slotsFor, swapsFor, usualTraining } from "../lib/plan.ts";
import { followDays, newPlan, readPlan } from "../lib/plan-store.ts";
import type { Profile } from "../lib/profile.ts";
import { METHOD } from "../lib/recipe-steps.ts";
import { RECIPES, SIDES, allowed, dietOf, food, getRecipe, getSide, perUnit, portion, shopping, stepOf } from "../lib/recipes.ts";

const me: Profile = { sex: "male", age: 27, heightCm: 175, weightKg: 75, activity: "sitting", gymDays: 5, gymTime: "evening", goal: "recomp", diet: "veg", avoid: [], whey: false };
const people: Record<string, Partial<Profile>> = {
  veg: {}, whey: { whey: true }, egg: { diet: "egg" }, nonveg: { diet: "nonveg", gymTime: "afternoon" },
  small: { sex: "female", heightCm: 158, weightKg: 62, goal: "lose", gymDays: 3, gymTime: "morning" },
  big: { weightKg: 95, heightCm: 185, activity: "feet", goal: "build", gymDays: 6 },
  noMilk: { avoid: ["milk"] }, noGluten: { avoid: ["gluten"] }, noNuts: { avoid: ["nuts", "peanuts"], diet: "nonveg" },
  jain: { avoid: ["onion-garlic", "potato"] }, noGym: { gymDays: 0, gymTime: null },
  everything: { avoid: ["peanuts", "nuts", "milk", "gluten", "soya", "mushroom", "onion-garlic"] },
};
const usesOf = (id: string) => getRecipe(id)?.uses ?? getSide(id)?.uses ?? {};
const items = (days: Day[]) => days.flatMap((d) => d.meals.flatMap((m) => m.items));

test("every food's calories agree with its protein, carbs and fat", () => {
  for (const [id, f] of Object.entries(FOODS)) {
    const [kcal, p, c, fat] = f.per100;
    assert.ok(p + c + fat <= 101, `${id} adds up to more than 100 g`);
    // Fibre and cocoa count for less than 4 kcal per gram, so allow a gap on small or fibrous foods.
    assert.ok(Math.abs(p * 4 + c * 4 + fat * 9 - kcal) <= Math.max(16, kcal * 0.18) || ["cocoa", "tamarind", "lemon"].includes(id), `${id} does not add up`);
  }
});

test("recipes are complete, labelled with the right diet, and have a source and steps", () => {
  assert.equal(RECIPES.length, 121);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, 121);
  assert.equal(RECIPES.filter((r) => r.diet === "veg").length, 94);
  const sources = new Set<string>();
  for (const r of RECIPES) {
    assert.equal(dietOf(r.uses), r.diet, r.name);
    assert.ok(METHOD[r.id]?.steps.length >= 2, r.name);
    assert.equal(new URL(METHOD[r.id].source).protocol, "https:");
    sources.add(METHOD[r.id].source);
    const m = perUnit(r.id);
    assert.ok(m.kcal > 40 && m.kcal < 700, `${r.name} ${m.kcal}`);
    assert.ok(Number.isInteger(r.min / stepOf(r.id)) && r.min < r.max, r.name);
  }
  assert.equal(sources.size, 121);
});

test("nutrition matches a sum done by hand", () => {
  // Moong dal chilla: 200 g dal, 8 g ginger, 16 g oil, makes 5.
  const byHand = (347 * 2 + 80 * 0.08 + 884 * 0.16) / 5;
  assert.ok(Math.abs(perUnit("moong-chilla").kcal - byHand) < 0.01);
  assert.equal(portion("side:roti", 2), "2 rotis");
  assert.equal(portion("side:rice", 1.5), "1½ bowls rice");
  assert.equal(portion("side:egg", 1), "1 boiled egg");
  assert.equal(portion("rajma", 0.5), "½ bowl");
});

for (const [name, changes] of Object.entries(people)) {
  const profile = { ...me, ...changes };
  const k = kitchen(profile);
  const days = buildWeek(k, usualTraining(profile.gymDays));

  test(`${name}: a full week that respects food choices and lands near the calorie target`, () => {
    assert.equal(days.length, 7);
    days.forEach((d) => {
      assert.deepEqual(d.meals.map((m) => m.slot), slotsFor(profile, d.training).map((s) => s.slot));
      for (const m of d.meals) { assert.ok(m.items.length > 0); assert.ok(mealMacros(k, m).kcal > 30); }
      const total = dayMacros(k, d);
      assert.ok(Math.abs(total.kcal / k.target.kcal - 1) < 0.07, `${Math.round(total.kcal)} of ${k.target.kcal}`);
      assert.ok(total.protein > k.target.protein * 0.55, `${Math.round(total.protein)} g of ${k.target.protein}`);
      const dishes = d.meals.map((m) => m.items[0].id);
      assert.equal(new Set(dishes).size, dishes.length, "a dish repeats in one day");
    });
    for (const { id } of items(days)) {
      const ids = Object.keys(usesOf(id));
      assert.ok(ids.length > 0, id);
      if (profile.diet !== "nonveg") assert.notEqual(dietOf(usesOf(id)), "nonveg");
      if (profile.diet === "veg") assert.equal(dietOf(usesOf(id)), "veg");
      for (const group of profile.avoid.filter((a) => a !== "onion-garlic")) assert.ok(!ids.some((x) => food(x).has?.includes(group)), `${id} has ${group}`);
    }
    if (!profile.whey) assert.ok(!items(days).some((i) => i.id === "side:whey"));
  });

  test(`${name}: swaps are allowed foods and keep the day near the target`, () => {
    for (const day of [0, 5]) days[day].meals.forEach((meal, i) => {
      for (const s of swapsFor(k, days, day, i)) {
        assert.equal(s.meal.slot, meal.slot);
        assert.notEqual(s.meal.items[0].id, meal.items[0].id);
        assert.ok(s.meal.items.every((x) => { const it = getRecipe(x.id) ?? getSide(x.id)!; return allowed(it, profile.diet, profile.avoid); }));
        const swapped = { ...days[day], meals: days[day].meals.map((m, j) => (j === i ? s.meal : m)) };
        assert.ok(Math.abs(dayMacros(k, swapped).kcal - s.day.kcal) < 0.01);
        assert.ok(Math.abs(s.day.kcal / k.target.kcal - 1) < 0.1, `${s.meal.items[0].id} ${Math.round(s.day.kcal)} of ${k.target.kcal}`);
      }
    });
  });
}

test("no main dish repeats in a week when there is enough choice", () => {
  for (const diet of ["veg", "nonveg"] as const) {
    const days = buildWeek(kitchen({ ...me, diet }), usualTraining(5));
    const mains = days.flatMap((d) => d.meals.map((m) => m.items[0].id));
    assert.ok(mains.length - new Set(mains).size <= 1, `${mains.length - new Set(mains).size} repeats`);
  }
});

test("typed dislikes are matched by everyday names and plurals", () => {
  const by = (id: string) => getRecipe(id)!;
  assert.ok(!allowed(by("palak-paneer"), "veg", ["paneer"]));
  assert.ok(!allowed(by("kadhi"), "veg", ["yogurt"]));
  assert.ok(!allowed(by("kadhi"), "veg", ["dahi"]));
  assert.ok(!allowed(by("rajma"), "veg", ["tomatoes"]));
  assert.ok(!allowed(by("prawn-masala"), "nonveg", ["shrimp"]));
  assert.ok(!allowed(by("fish-curry"), "nonveg", ["Fish"]));
  assert.ok(!allowed(by("rajma"), "veg", ["kidney beans"]));
  assert.ok(!allowed(by("moong-chilla"), "veg", ["green chilli"]));
  assert.ok(allowed(by("moong-chilla"), "veg", ["paneer", "corn"]));
});

test("onion and garlic are left out instead of losing the dish", () => {
  const rajma = getRecipe("rajma")!;
  assert.ok(allowed(rajma, "veg", ["onion-garlic"]));
  assert.ok(!shopping(rajma, 1, ["onion-garlic"]).some((x) => /onion|garlic/.test(x.name)));
  assert.ok(perUnit("rajma", ["onion-garlic"]).kcal < perUnit("rajma").kcal);
});

test("the same answers give the same plan, and a saved plan is checked before use", () => {
  const k = kitchen(me);
  const plan = newPlan(k);
  assert.deepEqual(newPlan(kitchen(me)), plan);
  assert.notDeepEqual(newPlan(k, 2).days, plan.days);
  const copy = () => JSON.parse(JSON.stringify(plan));
  assert.deepEqual(readPlan(copy(), k), plan);
  assert.equal(readPlan(null, k), null);
  assert.equal(readPlan({ ...copy(), days: [] }, k), null);
  assert.equal(readPlan(copy(), kitchen({ ...me, weightKg: 70 })), null);
  const meat = copy(); meat.days[0].meals[0].items[0].id = "chicken-tikka";
  assert.equal(readPlan(meat, k), null);
  const broken = copy(); broken.days[2].meals[1].items = "x";
  assert.equal(readPlan(broken, k), null);
});

test("changing a day to a rest day removes the workout food", () => {
  const k = kitchen(me);
  const week = buildWeek(k, usualTraining(5));
  assert.ok(week[0].meals.some((m) => m.slot === "pre") && week[0].meals.some((m) => m.slot === "post"));
  assert.ok(!buildDay(k, false, week.slice(1), 9).meals.some((m) => m.slot === "pre" || m.slot === "post"));
});

test("most people get several swaps for every meal", () => {
  for (const name of ["veg", "small", "nonveg", "noMilk"]) {
    const profile = { ...me, ...people[name] };
    const k = kitchen(profile), days = buildWeek(k, usualTraining(profile.gymDays));
    days.forEach((d, i) => d.meals.forEach((m, j) => assert.ok(swapsFor(k, days, i, j).length >= 3, `${name} ${i} ${m.slot}`)));
  }
});

test("fat and protein stay close to the target for most people", () => {
  for (const name of ["veg", "whey", "egg", "nonveg", "small", "big", "noGym"]) {
    const profile = { ...me, ...people[name] }, k = kitchen(profile), days = buildWeek(k, usualTraining(profile.gymDays)).map((d) => dayMacros(k, d));
    const mean = (key: "fat" | "protein") => days.reduce((s, d) => s + d[key], 0) / 7 / k.target[key];
    assert.ok(mean("fat") < 1.1, `${name} fat ${mean("fat")}`);
    for (const d of days) assert.ok(d.fat < k.target.fat * 1.25, `${name} day fat ${d.fat} of ${k.target.fat}`);
    // Pure veg on very few calories cannot reach a high protein target with normal portions.
    assert.ok(mean("protein") > (name === "small" ? 0.78 : 0.88), `${name} protein ${mean("protein")}`);
  }
});

test("the diet follows the workout days and brings back earlier meals", () => {
  for (const [name, more] of Object.entries(people)) {
    const k = kitchen({ ...me, ...more }), plan = newPlan(k, 1, usualTraining(5)), usual = plan.days.map((d) => d.training);
    assert.equal(followDays(k, plan, usual), plan);
    const flipped = followDays(k, plan, usual.map((t, i) => (i === 1 ? !t : t)));
    if (!k.profile.gymTime) { assert.equal(flipped, plan); continue; }
    assert.notEqual(flipped.days[1].training, plan.days[1].training, name);
    assert.deepEqual(flipped.days.filter((_, i) => i !== 1), plan.days.filter((_, i) => i !== 1));
    assert.ok(readPlan(JSON.parse(JSON.stringify(flipped)), k), name);
    assert.deepEqual(followDays(k, flipped, usual).days, plan.days, name);
    const bad = { ...flipped, other: { 1: { training: usual[1], meals: 5 } } } as unknown as typeof flipped;
    assert.ok(readPlan(followDays(k, bad, usual), k), "damaged spare meals are replaced");
  }
});
