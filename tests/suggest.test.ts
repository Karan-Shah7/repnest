import assert from "node:assert/strict";
import { test } from "node:test";
import { type Ate, type FoodLog, asBefore, asChange, cleanPart, fromCommon, fromPlan, keepId, partOf, putFood, skipId, stamp, withChange } from "../lib/food-log.ts";
import { SAMPLES } from "../lib/demo.ts";
import { type Day, dayMacros, kitchen, mealMacros } from "../lib/plan.ts";
import { newPlan } from "../lib/plan-store.ts";
import { toProfile } from "../lib/profile.ts";
import { getRecipe } from "../lib/recipes.ts";
import { LEAST, MOST, outlook, portions, states, suggestions } from "../lib/suggest.ts";

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
Object.assign(globalThis, { localStorage: store(), sessionStorage: store(), dispatchEvent: () => true });

const D = "2026-12-22", NOON = 9 * 60;
const people = SAMPLES.map((s) => { const k = kitchen(toProfile(s.answers)!); return { name: s.name, k, plan: newPlan(k) }; });
const treat = (slot: Ate["slot"], kcal: number): Ate => ({ kind: "ate", id: `t-${slot}-${kcal}`, date: D, at: 1, slot, name: "Treat", unit: "serving", n: 1, per: [kcal, kcal * 0.02, kcal * 0.11, kcal * 0.05] });
const { k, plan } = people[1], day = plan.days[1];

test("following the plan never brings up a change", () => {
  for (const p of people) for (const d of p.plan.days) {
    let eaten: Ate[] = [];
    for (const m of d.meals) {
      eaten = [...eaten, ...fromPlan(p.k, m, D)];
      const o = outlook(p.k, d, eaten, [], NOON);
      assert.ok(!o.far, `${p.name}: ${Math.round(o.off)}`);
      if (dayMacros(p.k, d).protein > p.k.target.protein * 0.85) assert.equal(o.short, 0);
    }
  }
});

test("where each meal stands", () => {
  const first = fromPlan(k, day.meals[0], D), [a, b, c] = day.meals;
  assert.deepEqual(states(k, day, first, [], NOON).slice(0, 3), ["eaten", "coming", "coming"]);
  assert.equal(states(k, day, fromPlan(k, b, D), [], NOON)[0], "late", "something later was eaten");
  assert.equal(states(k, day, [], [], 23 * 60)[0], "late", "its time has passed");
  assert.equal(states(k, day, fromPlan(k, b, D), [a.slot], NOON)[0], "skipped");
  assert.equal(states(k, day, [treat(c.slot, 600)], [], NOON)[2], "instead");
  assert.equal(states(k, day, [{ ...treat(b.slot, 0), ...fromCommon("chai") }], [], NOON)[1], "coming", "a chai is not lunch");
});

test("a late meal counts as eaten until someone says it was skipped", () => {
  const eaten = fromPlan(k, day.meals[1], D), counted = outlook(k, day, eaten, [], NOON), skipped = outlook(k, day, eaten, [day.meals[0].slot], NOON);
  assert.ok(!counted.far && skipped.far && skipped.off < 0);
  const s = portions(k, day, day, skipped)!;
  assert.ok(s && s.end.kcal > skipped.end.kcal, "the rest of the day grows");
});

test("suggestions help, and never shrink or grow a meal too much", () => {
  let offered = 0, none = 0;
  for (const p of people) for (const [i, d] of p.plan.days.entries()) for (const kcal of [250, 500, 900, 1500]) for (const at of [0, 1, 2]) {
    if (i % 2 && kcal !== 500) continue;
    const eaten = [...d.meals.slice(0, at + 1).flatMap((m) => fromPlan(p.k, m, D)), treat(d.meals[at].slot, kcal)];
    const o = outlook(p.k, d, eaten, [], NOON), list = suggestions(p.k, p.plan.days, i, d, eaten, o);
    assert.ok(o.far && o.off > 0);
    if (!list.length) { none++; continue; }
    offered++;
    for (const s of list) {
      assert.ok(Math.abs(s.end.kcal - p.k.target.kcal) < Math.abs(o.off), "ends closer to the target");
      assert.equal(new Set(s.meals.map((m) => m.slot)).size, s.meals.length);
      for (const m of s.meals) {
        const x = d.meals.findIndex((q) => q.slot === m.slot), was = mealMacros(p.k, d.meals[x]).kcal, now = mealMacros(p.k, m).kcal;
        assert.ok(x > at, "only meals still to come");
        assert.ok(now >= was * LEAST - 1 && now <= was * MOST + 1, `${m.slot}: ${Math.round(was)} to ${Math.round(now)}`);
        for (const item of m.items) assert.ok(item.id.startsWith("side:") ? p.k.extras.has(item.id.slice(5)) : p.k.dishes.some((r) => r.id === item.id), "fits food choices");
        const dish = getRecipe(m.items[0].id); if (dish) assert.ok(m.items[0].n >= 0.5);
      }
    }
  }
  console.log(`offered ${offered}, nothing to offer ${none}`);
  assert.ok(offered > none * 4);
});

test("changing twice does not shrink a meal twice", () => {
  const eaten = [...fromPlan(k, day.meals[0], D), treat(day.meals[0].slot, 1500)];
  let now: Day = day;
  for (let i = 0; i < 4; i++) {
    const s = portions(k, now, day, outlook(k, now, eaten, [], NOON));
    if (!s) break;
    now = { ...now, meals: now.meals.map((m) => s.meals.find((x) => x.slot === m.slot) ?? m) };
  }
  now.meals.forEach((m, i) => assert.ok(mealMacros(k, m).kcal >= mealMacros(k, day.meals[i]).kcal * LEAST - 1));
  assert.ok(now !== day);
});

test("nothing is offered when no meals are left", () => {
  const eaten = [...day.meals.flatMap((m) => fromPlan(k, m, D)), treat("dinner", 700)], o = outlook(k, day, eaten, [], NOON);
  assert.ok(o.far);
  assert.deepEqual(suggestions(k, plan.days, 1, day, eaten, o), []);
});

test("a change belongs to one date and can be undone", () => {
  const eaten = [...fromPlan(k, day.meals[0], D), treat(day.meals[0].slot, 600)], s = portions(k, day, day, outlook(k, day, eaten, [], NOON))!;
  let log: FoodLog = {};
  const undo = asBefore(log, D, `change-${D}`);
  log = putFood([asChange(day, log, D, s.meals)], D).log;
  const now = withChange(k, day, log, D);
  assert.ok(now.changed && now.day.meals.some((m, i) => m !== day.meals[i]));
  assert.equal(withChange(k, day, log, "2026-12-29").changed, false, "next week is untouched");
  assert.equal(withChange(k, plan.days[2], log, D).changed, false, "a new plan drops the change");
  assert.notEqual(stamp(day), stamp(plan.days[2]));
  assert.equal(withChange({ ...k, dishes: [] }, day, log, D).changed, false, "a food that no longer fits drops the change");
  log = putFood([undo], D).log;
  assert.equal(withChange(k, day, log, D).changed, false);
});

test("skipped, kept and changed entries are saved, and damaged ones dropped", () => {
  const entry = asChange(day, {}, D, [day.meals[1]]), skip = { kind: "skipped", id: skipId(D, "lunch"), date: D, at: 1, slot: "lunch" }, keep = { kind: "kept", id: keepId(D), date: D, at: 1, kcal: 900 };
  const all = [entry, skip, keep], wrap = (list: { id: string }[]) => ({ version: 1, entries: Object.fromEntries(list.map((e) => [e.id, e])) });
  assert.deepEqual(cleanPart(partOf(D), wrap(all)), wrap(all));
  assert.equal(cleanPart(partOf(D), wrap([{ ...entry, meals: [{ slot: "lunch", items: [] }] } as never, { ...skip, slot: "brunch" } as never, { ...keep, kcal: -1 } as never])), null);
});

test("quick enough for a phone", () => {
  const eaten = [...fromPlan(k, day.meals[0], D), treat(day.meals[0].slot, 600)], o = outlook(k, day, eaten, [], NOON), start = performance.now();
  suggestions(k, plan.days, 1, day, eaten, o);
  const ms = performance.now() - start; console.log(`took ${Math.round(ms)} ms`);
  assert.ok(ms < 1500);
});
