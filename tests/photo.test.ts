import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMON } from "../lib/common-foods.ts";
import { cleanPart, macrosOf, newFoodId } from "../lib/food-log.ts";
import { type Portion, fromCommon } from "../lib/food-log.ts";
import { SAMPLE, type Seen, clashes, findCommon, mealNow, readReply, toGuess, weigh, weightOf } from "../lib/photo.ts";

const seen = (more: Partial<Seen>): Seen => ({ name: "Thing", count: 1, unit: "bowl", grams: 150, kcal: 200, protein: 5, carbs: 20, fat: 8, sure: true, ...more });
const raw = (more: object = {}) => ({ name: "Dal", count: 1, unit: "bowl", grams: 150, kcal: 160, protein: 9, carbs: 20, fat: 4, unclear: false, ...more });
const reply = (...foods: unknown[]) => readReply(JSON.stringify({ isFood: true, foods }));

test("a good answer is read, also inside a code block", () => {
  assert.equal(reply(raw())!.foods[0].name, "Dal");
  assert.equal(readReply("```json\n" + JSON.stringify({ isFood: true, foods: [raw()] }) + "\n```")!.foods.length, 1);
});
test("damaged answers are refused, so the photo is asked about again", () => {
  for (const bad of ["", "{", "null", "[]", '{"foods":[]}', '{"isFood":true}', undefined, 5]) assert.equal(readReply(bad), null);
});
test("a photo without food gives an empty list", () => {
  assert.deepEqual(readReply('{"isFood":false,"foods":[]}'), { isFood: false, foods: [] });
  assert.equal(readReply(JSON.stringify({ isFood: false, foods: [raw()] }))!.foods.length, 0);
  assert.equal(readReply('{"isFood":true,"foods":[]}')!.isFood, false);
});
test("impossible values are left out or held to what food can be", () => {
  assert.equal(reply(raw({ kcal: -5 }), raw({ grams: 0 }), raw({ name: "" }), raw({ kcal: "160" }), null)!.foods.length, 0);
  const f = reply(raw({ grams: 10, kcal: 900, protein: 50, carbs: 50, fat: 0, count: 0, unit: "bucket" }))!.foods[0];
  assert.equal(f.kcal, 90); assert.equal(f.protein, 5); assert.equal(f.count, 1); assert.equal(f.unit, "serving");
});
test("names cannot carry code or long text", () => {
  const { name } = reply(raw({ name: `<b>dal</b> ${"x".repeat(200)}` }))!.foods[0];
  assert.ok(!/[<>]/.test(name) && name.length <= 60);
});
test("a lemon wedge is left out next to real food, but black coffee alone stays", () => {
  assert.deepEqual(reply(raw(), raw({ name: "Lemon", kcal: 3 }))!.foods.map((f) => f.name), ["Dal"]);
  assert.equal(reply(raw({ name: "Black coffee", kcal: 2 }))!.foods.length, 1);
});
test("only a full match uses our own numbers", () => {
  const id = (name: string) => findCommon(name)?.id;
  assert.equal(id("Roti (Flatbread)"), "roti"); assert.equal(id("Steamed White Rice"), "rice"); assert.equal(id("Dal (Lentil soup)"), "dal"); assert.equal(id("Chapatis"), "roti"); assert.equal(id("Medu Vada"), "medu-vada"); assert.equal(id("Bhindi Masala (Okra)"), "bhindi"); assert.equal(id("Rajma"), "rajma"); assert.equal(id("Palak Paneer"), "palak-paneer"); assert.equal(id("Gulab Jamuns"), "gulab-jamun");
  for (const other of ["Brown rice", "Fried rice with egg", "Sweet potato fries", "Paneer curry", "Chicken and egg curry", "Meat or fish curry", "Fish curry rice", "Rice noodles", "Orange chicken", "Lemon tea", "Dal dhokli", "Batata vada", "Scrambled eggs", "Pickles", "Green salad", "Fried fish", "Burger bun", "Black coffee", "Apple pie", "Unsure (possibly rice)"]) assert.equal(id(other), undefined, other);
});
test("every name points at a food that exists and is not claimed twice", () => {
  assert.equal(findCommon("Soya butter masala")?.id, "soya-butter"); assert.equal(findCommon("Soy chunks curry")?.id, "soya-masala");
  for (const c of COMMON) { const found = findCommon(c.name); if (found && !["Plain dosa", "Plain idli", "Plain poha", "Plain paratha"].includes(c.name)) assert.equal(found.id, c.id, c.name); }
});
test("rotis are counted, and rice and dal go by weight", () => {
  assert.equal(toGuess(seen({ name: "Roti", count: 3, unit: "piece", grams: 120 })).portion.n, 3);
  assert.equal(toGuess(seen({ name: "White rice", unit: "plate", grams: 300 })).portion.n, 2);
  assert.equal(toGuess(seen({ name: "Dal", grams: 100 })).portion.n, 0.5);
  assert.equal(toGuess(seen({ name: "Omelette", unit: "piece", grams: 60 })).portion.n, 0.5);
  const dosa = (grams: number) => toGuess(seen({ name: "Dosa", unit: "piece", grams }));
  assert.equal(dosa(80).portion.name, "Plain dosa"); assert.equal(dosa(160).portion.name, "Masala dosa"); assert.equal(dosa(160).sure, false);
  const apple = toGuess(seen({ name: "Apple", count: 6, unit: "slice", grams: 91 })).portion;
  assert.equal(apple.n, 0.5);
});
test("other foods keep the total the AI gave", () => {
  for (const f of [seen({ name: "Undhiyu", count: 1 }), seen({ name: "Baati", count: 3, unit: "piece", grams: 270, kcal: 800 }), seen({ name: "Melon", count: 4, grams: 100, kcal: 30 })]) {
    const g = toGuess(f); assert.equal(g.ours, false); assert.ok(Math.abs(macrosOf(g.portion).kcal - f.kcal) < 0.1); assert.ok(Math.abs(g.portion.n * g.portion.g! - f.grams) < 0.1);
  }
  assert.equal(toGuess(seen({ name: "Melon", count: 4, grams: 100 })).portion.unit, "serving");
});
test("whatever the photo gives can be saved in the food log", () => {
  for (const f of [...SAMPLE.foods, ...COMMON.map((c) => seen({ name: c.name, grams: 5000, count: 50 })), seen({ name: "Tiny", grams: 1, kcal: 1, count: 50, unit: "piece" })]) {
    const id = newFoodId(), e = { ...toGuess(f).portion, kind: "ate", id, date: "2026-12-22", at: 1, slot: "lunch" };
    assert.deepEqual(cleanPart("2026-12-3", { version: 1, entries: { [id]: e } })?.entries[id], e, f.name);
  }
});
test("the weight from a kitchen scale is shared out over the foods", () => {
  const foods = SAMPLE.foods.map((f) => toGuess(f).portion), before = foods.reduce((s, p) => s + weightOf(p), 0), total = (l: Portion[]) => l.reduce((s, p) => s + weightOf(p), 0), kcal = (l: Portion[]) => l.reduce((s, p) => s + macrosOf(p).kcal, 0);
  const half = weigh(foods, before / 2)!;
  assert.ok(Math.abs(total(half) - before / 2) < 0.001 && Math.abs(kcal(half) - kcal(foods) / 2) < 0.001);
  assert.ok(half.every((p) => p.grams));
  assert.ok(Math.abs(kcal(weigh(half, before)!) - kcal(foods)) < 0.001, "weighing again goes back");
  // A recipe has no known weight, so it is left alone.
  const recipe: Portion = { name: "My dal", unit: "bowl", n: 1, per: [200, 9, 25, 6] };
  assert.deepEqual(weigh([...foods, recipe], before * 2)!.at(-1), recipe);
  for (const bad of [0, NaN, -5, before * 6, before / 10]) assert.equal(weigh(foods, bad), null, String(bad));
  assert.equal(weigh([recipe], 200), null); assert.equal(weigh([], 200), null);
  assert.equal(weigh([{ ...fromCommon("roti"), n: 20 }], 20 * 45 * 4), null, "no more than the food log can take");
});
test("every cooked dish has a weight, and its calories fit that weight", () => {
  for (const c of COMMON) if (c.id !== "whey") { assert.ok(c.g, c.name); const per100 = macrosOf({ ...fromCommon(c.id), n: 100 / c.g! }).kcal; assert.ok(per100 > 15 && per100 <= 900, `${c.name}: ${per100}`); }
});
test("meat is pointed out to vegetarians only", () => {
  assert.ok(clashes("Chicken curry", "veg")); assert.ok(clashes("Omelette", "veg")); assert.ok(!clashes("Omelette", "egg")); assert.ok(!clashes("Chicken curry", "nonveg")); assert.ok(!clashes("Paneer curry", "veg"));
});
test("the meal offered first fits the time", () => {
  const slots = ["breakfast", "lunch", "snack", "dinner"];
  assert.equal(mealNow(slots, 480), "breakfast"); assert.equal(mealNow(slots, 800), "lunch"); assert.equal(mealNow(slots, 1250), "dinner");
});
