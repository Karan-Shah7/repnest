import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { makeBackup, readBackup } from "../lib/backup.ts";
import { contains } from "../lib/contains.ts";
import { EMPTY_FORM, type Form, check, cleanRecipe, looksOff, toForm, toRecipe, webAddress } from "../lib/my-recipes.ts";
import { buildWeek, dayMacros, fitDish, kitchen, swapsFor, usualTraining } from "../lib/plan.ts";
import { newPlan, readPlan } from "../lib/plan-store.ts";
import { EMPTY, type Profile } from "../lib/profile.ts";
import { allowed, getRecipe, perUnit, recipeHref, setMine } from "../lib/recipes.ts";

const me: Profile = { sex: "male", age: 27, heightCm: 175, weightKg: 75, activity: "sitting", gymDays: 5, gymTime: "evening", goal: "recomp", diet: "veg", avoid: [], whey: false };
const dal: Form = { ...EMPTY_FORM, name: "Mum's dal", diet: "veg", slots: ["M"], makes: "4", rows: [{ food: "toor", amount: "200", by: "g" }, { food: "ghee", amount: "2", by: "one" }, { food: "onion", amount: "1", by: "one" }], season: "turmeric, cumin", sides: ["c"], steps: "1. Boil the dal.\n\n2) Add the tadka.", source: "example.com/dal", mins: "30" };
const typed: Form = { ...EMPTY_FORM, name: "Tiffin sabzi", diet: "veg", slots: ["M"], makes: "1", mode: "typed", kcal: "300", protein: "12", carbs: "30", fat: "14", extra: "aloo\nbutter" };
const make = (f: Form, id = "my-test-1") => { assert.deepEqual(check(f), {}); return toRecipe(f, id)!; };
afterEach(() => setMine([]));

test("nutrition is worked out from the ingredients, and survives editing", () => {
  const r = make(dal);
  setMine([r]);
  assert.ok(Math.abs(perUnit(r.id).kcal - (343 * 2 + 900 * 0.09 + 40 * 1.1) / 4) < 0.01);
  assert.deepEqual(r.steps, ["Boil the dal.", "Add the tadka."]);
  assert.equal(r.source, "https://example.com/dal");
  assert.deepEqual(toRecipe(toForm(r), r.id), r);
  assert.equal(recipeHref(r.id, 1.5), "/recipes/mine?id=my-test-1&n=1.5");
  const t = make(typed, "my-test-2");
  setMine([t]);
  assert.equal(perUnit(t.id).kcal, 300);
  assert.deepEqual(toRecipe(toForm(t), t.id), t);
});

test("mistakes in the form are explained", () => {
  assert.deepEqual(Object.keys(check(EMPTY_FORM)).sort(), ["diet", "makes", "name", "rows", "slots"]);
  assert.ok(check({ ...dal, rows: [{ food: "toor", amount: "", by: "g" }] }).rows);
  assert.ok(check({ ...dal, makes: "0" }).makes);
  assert.ok(check({ ...dal, rows: [{ food: "oil", amount: "9000", by: "g" }] }).rows);
  assert.ok(check({ ...typed, kcal: "abc", fat: "" }).kcal);
  assert.ok(check({ ...dal, source: "javascript:alert(1)" }).source);
  assert.equal(webAddress("javascript:alert(1)"), null);
  assert.ok(looksOff({ ...typed, kcal: "30" }) && !looksOff(typed));
});

test("diet and allergies are read from the words as well as the list", () => {
  assert.equal(make({ ...typed, extra: "chicken, onion" }).diet, "nonveg");
  assert.equal(make({ ...dal, rows: [{ food: "egg", amount: "2", by: "one" }] }).diet, "egg");
  assert.ok(!allowed(make(typed), "veg", ["milk"]), "butter is milk");
  assert.ok(allowed(make({ ...typed, extra: "peanut butter, coconut milk" }), "veg", ["milk"]));
  assert.ok(!allowed(make({ ...typed, extra: "2 onions" }), "veg", ["onion-garlic"]));
  assert.ok(allowed(make(dal), "veg", ["onion-garlic"]), "a listed onion is left out instead");
  assert.ok(!allowed(make({ ...typed, extra: "bhindi" }), "veg", ["bhindi"]));
  assert.ok(!contains("no onion, dairy free").has("onion-garlic"));
});

test("damaged or unsafe saved recipes are dropped or cleaned", () => {
  const r = make(dal);
  assert.equal(cleanRecipe(null), null);
  assert.equal(cleanRecipe({ ...r, id: "rajma" }), null);
  assert.equal(cleanRecipe({ ...r, uses: { toString: 5, constructor: 9 } }), null);
  assert.equal(cleanRecipe({ ...r, serves: 0 }), null);
  assert.equal(cleanRecipe({ ...r, source: "javascript:alert(1)" })!.source, "");
  assert.ok(!("other" in cleanRecipe({ ...r, other: 1 })!));
});

test("own recipes are offered as swaps and can go into any meal near the target", () => {
  const r = make(dal);
  setMine([r]);
  const k = kitchen(me);
  const days = buildWeek(k, usualTraining(5));
  days[0].meals[1] = { slot: "lunch", items: [{ id: "rajma", n: 1 }, { id: "side:rice", n: 1.5 }, { id: "side:hung", n: 1 }] };
  assert.equal(swapsFor(k, days, 0, 1)[0].meal.items[0].id, r.id);
  days[0].meals.forEach((m, i) => {
    const s = fitDish(k, days[0], i, r.id);
    assert.equal(s.meal.slot, m.slot);
    assert.equal(s.meal.items[0].id, r.id);
  });
  const s = fitDish(k, days[0], 1, r.id);
  assert.ok(Math.abs(s.day.kcal / k.target.kcal - 1) < 0.08, `${s.day.kcal}`);
});

test("deleting an own recipe replaces only its meal in the plan", () => {
  const r = make(dal);
  setMine([r]);
  const k = kitchen(me), plan = newPlan(k);
  plan.days[2].meals[1] = fitDish(k, plan.days[2], 1, r.id).meal;
  assert.deepEqual(readPlan(plan, k), plan);
  setMine([]);
  const after = kitchen(me), fixed = readPlan(plan, after)!;
  assert.ok(fixed);
  const before = JSON.stringify(plan);
  fixed.days.forEach((d, i) => d.meals.forEach((m, j) => {
    if (i === 2 && j === 1 || plan.days[i].meals[j].items[0].id === r.id) assert.ok(getRecipe(m.items[0].id));
    else assert.deepEqual(m, plan.days[i].meals[j]);
  }));
  assert.equal(JSON.stringify(plan), before);
  assert.ok(Math.abs(dayMacros(after, fixed.days[2]).kcal / after.target.kcal - 1) < 0.08);
});

test("a backup file can be read back, and other files are refused", () => {
  const answers = { ...EMPTY, sex: "male" as const, age: "27", cm: "175", weight: "75", activity: "sitting" as const, gymDays: 5, gymTime: "evening" as const, goal: "recomp" as const, diet: "veg" as const };
  const plan = newPlan(kitchen(me));
  const b = makeBackup(answers, plan, [make(dal)]);
  assert.deepEqual(readBackup(JSON.stringify(b)), JSON.parse(JSON.stringify(b)));
  assert.equal(readBackup("hello"), null);
  assert.equal(readBackup("{}"), null);
  assert.equal(readBackup(JSON.stringify({ ...b, answers: {} })), null);
});
