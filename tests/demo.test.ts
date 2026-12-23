import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { SAMPLES } from "../lib/demo.ts";
import { loadMine } from "../lib/my-recipes.ts";
import { dayMacros, kitchen } from "../lib/plan.ts";
import { loadPlan, newPlan, savePlan } from "../lib/plan-store.ts";
import { EMPTY, loadAnswers, saveAnswers, toProfile } from "../lib/profile.ts";
import { calculateTarget } from "../lib/calculator.ts";
import { CHANGED, KEYS, demoOn, endDemo, startDemo } from "../lib/store.ts";

const box = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
let local = box(), tab = box(), told = 0;
const events = new EventTarget();
events.addEventListener(CHANGED, () => told++);
beforeEach(() => {
  local = box(); tab = box(); told = 0;
  Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
  Object.defineProperty(globalThis, "sessionStorage", { value: tab, configurable: true });
  Object.assign(globalThis, { dispatchEvent: (e: Event) => events.dispatchEvent(e) });
});

test("the demo never touches or announces real data", () => {
  saveAnswers({ ...EMPTY, age: "40" });
  local.setItem(KEYS.plan, "real plan"); local.setItem(KEYS.recipes, "[]");
  const real = JSON.stringify([...local.m]);
  assert.equal(told, 1);
  assert.ok(startDemo(SAMPLES[0].answers) && demoOn());
  assert.equal(loadAnswers().age, "29");
  saveAnswers({ ...loadAnswers(), age: "35" });
  savePlan(newPlan(kitchen(toProfile(loadAnswers())!)));
  loadMine();
  assert.equal(loadAnswers().age, "35");
  assert.equal(JSON.stringify([...local.m]), real);
  assert.equal(told, 1, "demo changes must not start a copy to the account");
  endDemo();
  assert.equal(loadAnswers().age, "40");
  assert.equal(tab.m.size, 0);
});

test("picking another person starts fresh", () => {
  startDemo(SAMPLES[0].answers);
  tab.setItem(KEYS.recipes, "[1]"); tab.setItem(KEYS.plan, "old");
  startDemo(SAMPLES[1].answers);
  assert.equal(loadAnswers().diet, "egg");
  assert.equal(tab.getItem(KEYS.recipes), null);
  assert.equal(tab.getItem(KEYS.plan), null);
});

test("every sample person gets a full plan near the target", () => {
  for (const s of SAMPLES) {
    const p = toProfile(s.answers);
    assert.ok(p, s.name);
    startDemo(s.answers);
    const k = kitchen(p), plan = newPlan(k), kcal = calculateTarget(p).kcal;
    savePlan(plan);
    assert.deepEqual(loadPlan(k), plan);
    for (const day of plan.days) assert.ok(Math.abs(dayMacros(k, day).kcal - kcal) < kcal * 0.08, `${s.name} ${dayMacros(k, day).kcal} of ${kcal}`);
  }
});
