import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLES } from "../lib/demo.ts";
import { type Lift, type Log, type SetDone, asMove, cleanLog, entries, finished, joinLogs, liftOn, newLift, restOf, sampleLog, setsDone } from "../lib/log.ts";
import { bests, history, loggedExercises, markOn, newBests, newlyMissed, pointsFor, setText, ticksFor, weekCount } from "../lib/progress.ts";
import { type WorkoutPlan, dateKey, moveMissed, newWorkoutPlan } from "../lib/workout.ts";

/* Mon 21 to Sun 27 December 2026. */
const dec = (n: number) => new Date(2026, 11, n), key = (n: number) => dateKey(dec(n));
const plan: WorkoutPlan = { ...newWorkoutPlan({ prefer: "mix", level: 2, place: "gym", days: [0, 1, 2, 3, 4], minutes: 60, goal: "recomp" }), since: "2026-12-10" };
const lift = (date: string, id: string, sets: (SetDone | null)[], done = true): Lift => ({ kind: "lift", id: `lift-${date}`, date, at: 1, done, start: 0, minutes: 0, moves: [{ id, sets: sets.length, reps: [8, 12], rest: 90, log: sets }] });
const add = (log: Log, ...list: Log[string]["entries"][string][]) => list.reduce<Log>((l, e) => joinLogs(l, { [(e as { date: string }).date.slice(0, 7)]: { version: 1, entries: { [e.id]: e } } }), log);

test("missed days are written down when their week is over", () => {
  const log = add({}, lift(key(14), "bench-press", [[40, 8]]));
  assert.deepEqual(newlyMissed(plan, log, dec(23)).map((e) => e.date).sort(), [key(11), key(15), key(16), key(17), key(18)]);
  assert.deepEqual(newlyMissed(plan, log, dec(23), true).map((e) => e.date).sort().slice(-2), [key(21), key(22)], "a new plan records this week too");
  const kept = add(log, ...newlyMissed(plan, log, dec(23)));
  assert.deepEqual(newlyMissed(plan, kept, dec(23)), [], "only once");
  assert.deepEqual(cleanLog(JSON.parse(JSON.stringify(kept))), kept);
  assert.equal(entries(kept).length, 1, "never mixed up with workouts");
  assert.equal(markOn(null, kept, dec(15), dec(23)), "missed", "still known after the plan changes");
  assert.equal(markOn(plan, add(kept, lift(key(15), "bench-press", [[40, 8]])), dec(15), dec(23)), "done", "a log added later wins");
  assert.deepEqual(newlyMissed({ ...plan, since: undefined }, log, dec(23)), []);
  const moved = moveMissed(plan, dec(21), dec(26));
  assert.ok(!newlyMissed(moved, {}, dec(28)).some((e) => e.date === key(21)), "a moved workout is not missed twice");
  assert.ok(newlyMissed(moved, {}, dec(28)).some((e) => e.date === key(26)), "but its new day is");
  assert.ok(newlyMissed(moved, {}, dec(23), true).some((e) => e.date === key(21)), "a move lost with the old plan was missed");
});

test("calendar marks and the weekly count", () => {
  assert.deepEqual([markOn(plan, {}, dec(22), dec(23)), markOn(plan, {}, dec(23), dec(23)), markOn(plan, {}, dec(24), dec(23)), markOn(plan, {}, dec(20), dec(23)), markOn(plan, {}, dec(10), dec(23))], ["missed", null, null, null, null]);
  assert.deepEqual(weekCount(plan, {}, dec(23)), { done: 0, of: 5 });
  const quick = finished(newLift(key(22), plan.week[1]!, 1, false)), half = lift(key(21), "bench-press", [[40, 8], null], false), log = add({}, quick, half);
  assert.equal(markOn(plan, log, dec(21), dec(23)), "part");
  assert.deepEqual(weekCount(plan, log, dec(23)), { done: 1, of: 5 });
  assert.deepEqual(weekCount(moveMissed(plan, dec(21), dec(26), restOf(half)), log, dec(23)), { done: 1, of: 5 }, "moved sets are not a sixth workout");
  assert.deepEqual(weekCount(moveMissed(plan, dec(21), dec(26)), add({}, quick), dec(23)), { done: 1, of: 5 });
});

test("personal bests", () => {
  const log = add({}, lift(key(1), "bench-press", [[40, 8], [45, 5]]), lift(key(8), "bench-press", [[45, 7]]), lift(key(15), "bench-press", [[45, 7], [42.5, 12]]));
  assert.deepEqual(bests(log), [{ id: "bench-press", set: [45, 7], date: key(8), beat: true }]);
  assert.deepEqual([newBests(log, key(8)).length, newBests(log, key(1)).length, newBests(log, key(15)).length], [1, 0, 0]);
  const help = add({}, lift(key(1), "assisted-dip", [[30, 12]]), lift(key(8), "assisted-dip", [[25, 6]]));
  assert.deepEqual(bests(help)[0].set, [25, 6], "less help is better");
  assert.deepEqual(bests(add({}, lift(key(1), "push-up", [[0, 12], [0, 15]])))[0], { id: "push-up", set: [0, 15], date: key(1), beat: false });
  assert.deepEqual(["bench-press", "assisted-dip", "push-up", "plank"].map((id) => setText(id, id === "push-up" ? [0, 1] : id === "plank" ? [0, 40] : [20, 6], "kg").replaceAll("\u00a0", " ")), ["20 kg × 6", "20 kg help × 6", "1 rep", "40 seconds"]);
});

test("chart points and side numbers", () => {
  const log = add({}, lift(key(8), "bench-press", [[45, 7]]), lift(key(1), "bench-press", [[40, 8], [42.5, 5]]), { ...newLift(key(9), { muscles: ["chest"], items: [asMove({ id: "bench-press", sets: 2, reps: [8, 12], rest: 60 })] }, 1, false), done: true });
  assert.deepEqual(pointsFor(log, "bench-press"), [{ date: key(1), set: [42.5, 5] }, { date: key(8), set: [45, 7] }]);
  assert.deepEqual(loggedExercises(log), ["bench-press"]);
  assert.deepEqual(history(log).map((e) => e.date), [key(9), key(8), key(1)]);
  for (const [a, b] of [[0, 0], [1, 1], [40, 40], [37.5, 52.5], [5, 300], [0, 3], [999, 1000]]) {
    const t = ticksFor(a, b);
    assert.ok(t[0] <= a && t.at(-1)! >= b && t[0] >= 0 && t.length >= 3 && t.length <= 6 && new Set(t).size === t.length, `${a} ${b}: ${t}`);
  }
});

test("the demo has eight weeks that get better, with a few missed days", () => {
  for (const s of SAMPLES) for (const day of [21, 22, 24, 27]) {
    const today = dec(day), p = { ...newWorkoutPlan({ ...s.workout, goal: s.answers.goal! }), since: dateKey(new Date(2026, 11, day - ((today.getDay() + 6) % 7) - 57)) }, log = sampleLog(p, today, s.strength, s.half, 8);
    assert.deepEqual(cleanLog(log), log);
    assert.equal(newlyMissed(p, log, today).length, 2, s.name);
    assert.ok(entries(log).every((e) => e.kind === "lift" && setsDone(e) > 0 && e.moves.every((m) => m.log.every((x) => !x || (x[0] >= 0 && x[1] >= 1)))));
    assert.ok(bests(log).filter((b) => b.beat).length > 5, s.name);
    assert.ok(liftOn(log, dateKey(new Date(2026, 11, day - ((today.getDay() + 6) % 7) - 56 + s.workout.days[0]))));
  }
});
