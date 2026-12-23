import assert from "node:assert/strict";
import { test } from "node:test";
import { find, readOverview, since, workText } from "../lib/admin.ts";

test("the admin answer is read safely, whatever comes back", () => {
  assert.deepEqual(readOverview(null), { total: 0, fresh: 0, active: 0, people: [] });
  const o = readOverview({ total: 2, fresh: "x", active: 1, people: [{ id: "1", email: "a@x.test", name: null, joined: "2026-12-01", active: "2026-12-02", workouts: 3, food: -1, weight: 66 }] });
  assert.deepEqual(o.people[0], { id: "1", email: "a@x.test", name: "", joined: "2026-12-01", active: "2026-12-02", workouts: 3, food: 0 });
  assert.equal(o.fresh, 0);
});
test("people are found by name or email", () => {
  const { people } = readOverview({ people: [{ name: "Asha Rao", email: "asha@x.test" }, { name: "", email: "ravi@x.test" }] });
  assert.equal(find(people, " RAO asha ").length, 1);
  assert.equal(find(people, "ravi")[0].email, "ravi@x.test");
  assert.equal(find(people, "").length, 2);
  assert.equal(find(people, "zzz").length, 0);
});
test("last active is told by calendar day", () => {
  const now = new Date(2026, 11, 23, 0, 30).getTime(), ago = (h: number) => new Date(now - h * 36e5).toISOString();
  assert.equal(since(ago(0), now), "Active today");
  assert.equal(since(ago(1), now), "Active yesterday");
  assert.equal(since(ago(-1), now), "Active today");
  assert.equal(since(ago(24 * 5), now), "Active 5 days ago");
  assert.equal(since(ago(24 * 95), now), "Active 3 months ago");
  assert.equal(since("", now), "Not active yet");
});
test("logged work is put in words", () => {
  assert.equal(workText({ workouts: 1, food: 2 }), "1 workout, 2 food days");
  assert.equal(workText({ workouts: 0, food: 0 }), "Nothing logged this week");
});
