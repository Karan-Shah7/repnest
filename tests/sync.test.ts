import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_FORM, toRecipe } from "../lib/my-recipes.ts";
import { EMPTY } from "../lib/profile.ts";
import { type Items, type Marks, gather, mark, merge, spread, tidy } from "../lib/sync.ts";

const recipe = (id: string, name = "Dal") => toRecipe({ ...EMPTY_FORM, name, diet: "veg", slots: ["M"], makes: "2", rows: [{ food: "toor", amount: "100", by: "g" }] }, id)!;
const A = "recipe:my-aaaa", B = "recipe:my-bbbb";
const a = recipe("my-aaaa"), b = recipe("my-bbbb"), a2 = recipe("my-aaaa", "Better dal"), a3 = recipe("my-aaaa", "Third dal");
const answers = { ...EMPTY, age: "30" }, answers2 = { ...EMPTY, age: "31" };
const marks = (items: Items): Marks => Object.fromEntries(Object.entries(items).map(([k, v]) => [k, mark(v)]));
const kept = () => false;
const run = (here: Items, there: Items, last: Items = {}, lost: (k: string) => boolean = kept) => merge(here, there, marks(last), lost, () => "my-copy1");

test("field order does not count as a change", () => {
  assert.equal(mark({ x: 1, y: { p: 1, q: [2] } }), mark({ y: { q: [2], p: 1 }, x: 1 }));
  assert.notEqual(mark({ x: 1 }), mark({ x: 2 }));
});

test("first sign-in uploads this browser, and adds to what the account has", () => {
  const up = run({ answers, [A]: a }, {});
  assert.deepEqual(Object.keys(up.send).sort(), ["answers", A]);
  assert.ok(!up.took);
  const both = run({ answers, [A]: a }, { answers: answers2, [B]: b });
  assert.deepEqual(both.local, { answers: answers2, [A]: a, [B]: b }, "the account's answers win, recipes from both are kept");
  assert.deepEqual(both.send, { [A]: a });
});

test("a change, addition or deletion on one side reaches the other", () => {
  assert.deepEqual(run({ [A]: a2 }, { [A]: a }, { [A]: a }).send, { [A]: a2 });
  assert.deepEqual(run({ [A]: a }, { [A]: a2 }, { [A]: a }).local, { [A]: a2 });
  assert.deepEqual(run({}, { [A]: a }, { [A]: a }).remove, [A]);
  const gone = run({ [A]: a }, {}, { [A]: a });
  assert.deepEqual([gone.local, gone.took, gone.remove], [{}, true, []]);
  const same = run({ [A]: a }, { [A]: a }, { [A]: a });
  assert.deepEqual([same.took, same.send, same.remove], [false, {}, []]);
});

test("nothing is lost when both sides changed", () => {
  const m = run({ [A]: a2 }, { [A]: a3 }, { [A]: a });
  assert.deepEqual(m.local[A], a2);
  assert.equal((m.local["recipe:my-copy1"] as { name: string }).name, "Third dal (other device)");
  assert.equal(Object.keys(m.send).length, 2);
  assert.deepEqual(run({}, { [A]: a2 }, { [A]: a }).local, { [A]: a2 }, "edited there beats deleted here");
  assert.deepEqual(run({ [A]: a2 }, {}, { [A]: a }).send, { [A]: a2 }, "edited here beats deleted there");
  assert.deepEqual(run({ answers }, { answers: answers2 }, { answers: EMPTY }).send, { answers });
});

test("unreadable or missing browser data never deletes the account's data", () => {
  for (const recipes of [null, "{broken", "5"]) {
    const { items, lost } = gather({ answers: null, plan: null, workout: null, log: null, food: null, recipes });
    const m = run(items, { answers, [A]: a }, { answers, [A]: a }, lost);
    assert.deepEqual([m.local, m.remove], [{ answers, [A]: a }, []]);
  }
  const { items, lost } = gather({ answers: null, plan: null, workout: null, log: null, food: null, recipes: "[]" });
  assert.deepEqual(run(items, { [A]: a }, { [A]: a }, lost).remove, [A], "an empty list was really emptied");
});

test("an upload that failed is tried again", () => {
  const first = run({ [A]: a2 }, { [A]: a }, { [A]: a });
  const again = merge(first.local, { [A]: a }, first.marks, kept, () => "x");
  assert.deepEqual(again.send, { [A]: a2 });
  const clash = run({ [A]: a2 }, { [A]: a3 }, { [A]: a });
  const retry = merge(clash.local, { [A]: a3 }, clash.marks, kept, () => "my-copy2");
  assert.deepEqual(Object.keys(retry.local).sort(), [A, "recipe:my-copy1"], "no second copy");
  assert.equal(Object.keys(retry.send).length, 2);
  const removed = run({}, { [A]: a }, { [A]: a });
  assert.deepEqual(merge(removed.local, { [A]: a }, removed.marks, kept, () => "x").remove, [A]);
});

test("damaged account items are ignored, and saving round-trips", () => {
  assert.equal(tidy(A, { ...a, id: "my-bbbb" }), null);
  assert.equal(tidy("plan", { version: 2 }), null);
  assert.equal(tidy("answers", {}), null);
  const items = { answers, [A]: a, [B]: b };
  assert.deepEqual(gather(spread(items)).items, items);
});
