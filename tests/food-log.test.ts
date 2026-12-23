import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMON, commonMacros, suits } from "../lib/common-foods.ts";
import { type Ate, type Part, asPer, ateMeal, cleanFood, cleanPart, eatenOn, fromCommon, fromPlan, joinFood, macrosOf, newFoodId, partOf, portionText, putFood, readAmount, readTyped, recent, sampleFood, slotsOn, sumOf } from "../lib/food-log.ts";
import { SAMPLES } from "../lib/demo.ts";
import { kitchen, mealMacros } from "../lib/plan.ts";
import { newPlan } from "../lib/plan-store.ts";
import { toProfile } from "../lib/profile.ts";
import { gather, merge, spread, tidy } from "../lib/sync.ts";

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
Object.assign(globalThis, { localStorage: store(), sessionStorage: store(), dispatchEvent: () => true });

const D = "2026-12-22";
const ate = (id: string, more: Partial<Ate> = {}): Ate => ({ kind: "ate", id, date: D, at: 1, slot: "lunch", ...fromCommon("roti"), ...more });
const k = kitchen(toProfile(SAMPLES[1].answers)!), plan = newPlan(k);

// Hardly any calories, so they are allowed below the usual lowest number.
const LIGHT = ["mustard", "black-coffee-no-sugar", "espresso", "black-tea-no-sugar", "green-tea-no-sugar", "herbal-tea-no-sugar", "tomato-salsa", "olives", "pickled-cucumber", "green-chutney"];
// Alcohol has calories that are not protein, carbs or fat.
const ALCOHOL = /^(beer|red-wine|white-wine|sparkling-wine|whisky-neat|vodka-neat|rum-neat|gin-neat|rum-and-cola|gin-and-tonic|mojito|margarita|pina-colada)$/;
test("common foods have sound figures", () => {
  assert.equal(new Set(COMMON.map((c) => c.id)).size, COMMON.length);
  for (const c of COMMON) {
    const m = commonMacros(c), sum = m.protein * 4 + m.carbs * 4 + m.fat * 9;
    assert.ok((LIGHT.includes(c.id) ? m.kcal > 0 : m.kcal > 5) && m.kcal < 1100, `${c.name}: ${m.kcal}`);
    if (!ALCOHOL.test(c.id)) assert.ok(Math.abs(sum - m.kcal) <= Math.max(15, m.kcal * 0.2), `${c.name}: ${Math.round(m.kcal)} kcal, macros give ${Math.round(sum)}`);
  }
});
test("common foods respect diets and foods to avoid", () => {
  const get = (id: string) => COMMON.find((c) => c.id === id)!;
  assert.ok(!suits(get("butter-chicken"), "veg", []) && !suits(get("omelette"), "veg", []) && suits(get("omelette"), "egg", []));
  for (const id of ["mutton-curry", "mutton-biryani", "fish-curry", "prawn-curry", "chicken-keema"]) assert.ok(!suits(get(id), "egg", []) && get(id).diet === "nonveg", id);
  assert.ok(!suits(get("naan"), "veg", ["gluten"]) && !suits(get("pizza"), "veg", ["milk"]) && !suits(get("peanuts"), "veg", ["peanuts"]) && suits(get("apple"), "veg", ["milk", "gluten"]));
  assert.ok(!suits(get("aloo-sabzi"), "veg", ["onion-garlic"]));
  for (const c of COMMON) if (c.diet === "veg") assert.ok(suits(c, "veg", []), `${c.name} is really veg`);
});

test("a planned meal logs the same numbers as the plan, once", () => {
  for (const meal of plan.days[0].meals) {
    const list = fromPlan(k, meal, D), a = sumOf(list), b = mealMacros(k, meal);
    assert.ok(Math.abs(a.kcal - b.kcal) < 0.5 && Math.abs(a.protein - b.protein) < 0.2);
    assert.ok(ateMeal(list, meal.slot));
    assert.deepEqual(list.map((e) => e.id), fromPlan(k, meal, D, 99).map((e) => e.id));
    for (const e of list) assert.deepEqual(cleanPart(partOf(D), { version: 1, entries: { [e.id]: e } })?.entries[e.id], e);
  }
});

test("portions read well", () => {
  assert.equal(portionText(ate("x", { n: 2 })), "2 rotis");
  assert.equal(portionText({ ...fromCommon("rice"), n: 1.5 }), "1½ bowls");
  assert.equal(portionText({ ...fromCommon("rice"), n: 0.7 }), "0.7 bowl");
  assert.equal(portionText({ ...fromCommon("rice"), n: 1.25 }), "1.25 bowls");
  assert.equal(portionText({ ...fromCommon("curd"), n: 200 / 150, grams: true }), "200 g");
});
test("typed amounts", () => {
  assert.deepEqual([readAmount("1,5"), readAmount(" 2 "), readAmount(".5"), readAmount("75", 150)], [1.5, 2, 0.5, 0.5]);
  for (const bad of ["", "0", "-1", "abc", "51", "1e3"]) assert.equal(readAmount(bad), null, bad);
});
test("own numbers", () => {
  const f = { name: " Office  lunch ", kcal: "650", protein: "25", carbs: "", fat: "" };
  assert.deepEqual(readTyped(f).food, { name: "Office lunch", unit: "serving", n: 1, per: [650, 25, 0, 0] });
  assert.deepEqual(Object.keys(readTyped({ name: "", kcal: "", protein: "x", carbs: "", fat: "" }).errors).sort(), ["kcal", "name", "protein"]);
  assert.ok(readTyped({ ...f, kcal: "100", fat: "60" }).errors.kcal, "macros that cannot fit the calories");
});

test("saving, changing, deleting and undoing", () => {
  const id = newFoodId();
  let r = putFood([ate(id)], D);
  assert.equal(r.result, "saved");
  r = putFood([ate(id, { n: 3 })], D);
  assert.equal(eatenOn(r.log, D)[0].n, 3);
  const before = eatenOn(r.log, D)[0];
  r = putFood([{ kind: "gone", id, at: 0 }], D);
  assert.deepEqual(eatenOn(r.log, D), []);
  r = putFood([before], D);
  assert.equal(eatenOn(r.log, D)[0].n, 3, "undo brings it back");
  assert.deepEqual(eatenOn(r.log, "2026-12-21"), []);
});
test("a part never grows past what an account can hold", () => {
  let result = "saved", n = 0;
  while (result === "saved" && n < 60) { n++; result = putFood(Array.from({ length: 20 }, (_, i) => ate(`ate-full-${n}-${i}`, { date: "2026-10-05", name: "x".repeat(60) })), "2026-10-05").result; }
  assert.equal(result, "full");
  assert.ok(n > 8, "room for plenty of entries");
});

test("days, order and recent foods", () => {
  assert.deepEqual(["2026-12-01", "2026-12-10", "2026-12-11", "2026-12-20", "2026-12-21", "2026-12-31"].map(partOf), ["2026-12-1", "2026-12-1", "2026-12-2", "2026-12-2", "2026-12-3", "2026-12-3"]);
  assert.deepEqual(slotsOn(["breakfast", "lunch"], [ate("a", { slot: "post" }), ate("b")]), ["breakfast", "lunch", "post"]);
  const log = { [partOf(D)]: { version: 1 as const, entries: { a: ate("a", { at: 1 }), b: ate("b", { at: 5, n: 4 }), c: ate("c", { at: 3, ...fromCommon("chai") }) } } };
  assert.deepEqual(recent(log).map((p) => [p.name, p.n]), [["Roti", 4], ["Chai with milk and sugar", 1]]);
});

test("damaged entries are dropped", () => {
  const part = partOf(D), good = ate("good"), entries = { good, bad1: ate("bad1", { n: -1 }), bad2: { ...ate("bad2"), per: [1, 2] }, bad3: ate("bad3", { date: "2026-11-02" }), bad4: { ...ate("bad4"), slot: "toString" }, wrong: ate("other") };
  assert.deepEqual(Object.keys(cleanPart(part, { version: 1, entries })!.entries), ["good"]);
  assert.deepEqual(cleanFood({ nonsense: 5, [part]: null }), {});
});

test("two devices keep the food of both", () => {
  const part = partOf(D), key = `food:${part}`, wrap = (...list: Ate[]): Part => ({ version: 1, entries: Object.fromEntries(list.map((e) => [e.id, e])) });
  const here = wrap(ate("same", { at: 9, n: 2 }), ate("mine")), there = wrap(ate("same", { at: 5 }), ate("yours"));
  const m = merge({ [key]: here }, { [key]: there }, {}, () => false, () => "x"), both = m.local[key] as Part;
  assert.deepEqual(Object.keys(both.entries).sort(), ["mine", "same", "yours"]);
  assert.equal((both.entries.same as Ate).n, 2);
  assert.deepEqual(m.send[key], both);
  assert.deepEqual(gather(spread({ [key]: both })).items, { [key]: both });
  assert.equal(tidy("food:2026-12", both), null);
  assert.deepEqual(joinFood({ [part]: here }, { [part]: there })[part], both);
});

test("the demo has food for this week only", () => {
  const log = cleanFood(sampleFood(k, plan.days, new Date(2026, 11, 24)));
  assert.equal(eatenOn(log, "2026-12-25").length, 0);
  assert.ok(eatenOn(log, "2026-12-22").some((e) => e.name === "Samosa"));
  assert.equal(new Set(eatenOn(log, "2026-12-24").map((e) => e.slot)).size, 1);
  assert.ok(macrosOf(eatenOn(log, "2026-12-21")[0]).kcal > 0);
  assert.equal(asPer({ kcal: 1.234, protein: 0, carbs: 0, fat: 0 })[0], 1.23);
});
