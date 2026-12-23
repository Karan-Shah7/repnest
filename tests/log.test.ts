import assert from "node:assert/strict";
import { test } from "node:test";
import { makeBackup, readBackup } from "../lib/backup.ts";
import { SAMPLES } from "../lib/demo.ts";
import { EXERCISES, getExercise } from "../lib/exercises.ts";
import { type Cardio, type Lift, type Log, type SetDone, advise, asMove, cardioOn, choicesFor, cleanLog, doneText, entries, fromKg, heavier, joinLogs, lastTime, lastTimes, liftOn, finished, newLift, rangesFor, restOf, sampleLog, setsDone, stateOf, toKg } from "../lib/log.ts";
import { gather, mark, merge, spread, tidy } from "../lib/sync.ts";
import { dateKey, moveBack, moveMissed, newWorkoutPlan, sessionOn } from "../lib/workout.ts";

const item = (id: string, sets = 3, reps: [number, number] = [8, 12]) => ({ id, sets, reps, rest: 90 });
const lift = (date: string, id: string, sets: (SetDone | null)[], at = 1): Lift => ({ kind: "lift", id: `lift-${date}`, date, at, done: true, start: 0, minutes: 50, moves: [{ ...item(id, sets.length), log: sets }] });
const cardio = (id: string, date: string, at = 1, minutes = 30): Cardio => ({ kind: "cardio", id, date, at, activity: "run", minutes, km: 5 });
const logOf = (...list: (Lift | Cardio)[]): Log => list.reduce<Log>((l, e) => joinLogs(l, { [e.date.slice(0, 7)]: { version: 1, entries: { [e.id]: e } } }), {});
const DAYS = ["2026-12-19", "2026-12-15", "2026-12-11"];
/** Workouts for one exercise, newest first. */
const after = (id: string, times: (SetDone | null)[][], unit: "kg" | "lb" = "kg", reps: [number, number] = [8, 12]) =>
  advise(item(id, 3, reps), lastTimes(logOf(...times.map((s, i) => lift(DAYS[i], id, s))), id, "2026-12-22"), unit)!;
const UP: SetDone[] = [[37.5, 12], [40, 10], [42.5, 8]], NEAR: SetDone[] = [[37.5, 12], [40, 10], [42.5, 6]], LOW: SetDone[] = [[37.5, 12], [40, 10], [42.5, 5]];

test("ranges follow the style and the plan", () => {
  assert.deepEqual(rangesFor([8, 12], 3, true), [[10, 12], [8, 10], [6, 8]]);
  assert.deepEqual(rangesFor([6, 10], 3, true), [[8, 10], [6, 8], [6, 7]]);
  assert.deepEqual(rangesFor([8, 12], 3, false), [[8, 12], [8, 12], [8, 12]]);
  assert.deepEqual(rangesFor([8, 12], 1, true), [[8, 12]]);
  for (const e of EXERCISES) for (let n = 1; n <= 12; n++) for (const r of rangesFor(e.reps, n, true)) assert.ok(r[0] >= 1 && r[0] <= r[1] && r[1] <= e.reps[1], e.id);
});

test("numbers to tap cover the range", () => {
  assert.deepEqual(choicesFor([10, 12]), [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(choicesFor([3, 5]).slice(0, 4), [3, 4, 5, 6]);
  assert.deepEqual(choicesFor([20, 40], true), [10, 15, 20, 25, 30, 35, 40, 45]);
  for (const e of EXERCISES) for (const climb of [true, false]) for (const r of rangesFor(e.reps, 3, climb)) {
    const list = choicesFor(r, e.hold);
    assert.ok(e.hold ? list[0] <= r[0] && list.at(-1)! > r[1] && list.length <= 16 : list.join() === "6,7,8,9,10,11,12,13,14,15" && r[0] >= 6 && r[1] <= 15 && r[0] <= r[1], `${e.id} ${r} ${list}`);
  }
});

test("going up each set: all sets rise together, only from the top", () => {
  const up = after("barbell-lunge", [UP]);
  assert.deepEqual([up.kg, up.up, up.climb, up.today], [[40, 42.5, 45], true, true, "Today: 40, 42.5 and 45 kg"]);
  const near = after("barbell-lunge", [NEAR]);
  assert.deepEqual([near.kg, near.up], [[37.5, 40, 42.5], false]);
  assert.equal(near.why, "Good work, every set is in its range. Keep the same weights and aim for 8 reps each side on set 3.");
  const low = after("barbell-lunge", [LOW]);
  assert.deepEqual(low.kg, [37.5, 40, 42.5]);
  assert.equal(low.why, "Set 3 was below the range. Keep the same weights and get back to at least 6 reps each side there.");
});

test("lighter only when far below, or below three times running", () => {
  assert.deepEqual(after("barbell-lunge", [[[37.5, 12], [40, 10], [42.5, 3]]]).kg, [37.5, 40, 40]);
  assert.deepEqual(after("barbell-lunge", [LOW, LOW]).kg, [37.5, 40, 42.5]);
  const stuck = after("barbell-lunge", [LOW, LOW, LOW]);
  assert.deepEqual(stuck.kg, [37.5, 40, 40]);
  assert.match(stuck.why, /^Set 3 was below the range three workouts in a row\. Go a little lighter/);
  assert.deepEqual(after("barbell-lunge", [LOW, NEAR, LOW]).kg, [37.5, 40, 42.5]);
  // Already lighter than before, so it gets a fair chance first.
  assert.deepEqual(after("barbell-lunge", [[[37.5, 12], [40, 10], [41, 5]], LOW, LOW]).kg, [37.5, 40, 41]);
});

test("same weight every set", () => {
  const up = after("cable-chest-press", [[[20, 12], [20, 12], [20, 12]]]);
  assert.deepEqual([up.kg, up.today, up.climb], [[22.5, 22.5, 22.5], "Today: 22.5 kg in every set", false]);
  assert.equal(after("cable-chest-press", [[[20, 12], [20, 12], [20, 11]]]).why, "Good work, every set is in its range. Keep the same weight and aim for 12 reps on set 3.");
  const part = after("cable-chest-press", [[[20, 12], [20, 12], null]]);
  assert.deepEqual([part.up, part.kg], [false, [20, 20, 20]]);
  assert.match(part.why, /^You did 2 of 3 sets/);
  assert.equal(advise(item("cable-chest-press"), [], "kg"), null);
});

test("machines that help go the other way", () => {
  assert.deepEqual(after("assisted-dip", [[[30, 12], [30, 12], [30, 12]]]).kg, [27.5, 27.5, 27.5]);
  assert.deepEqual(after("assisted-dip", [[[30, 4], [30, 4], [30, 4]]]).kg, [32.5, 32.5, 32.5]);
  const less = after("assisted-dip", [[[30, 12], [27.5, 10], [25, 8]]]);
  assert.deepEqual([less.climb, less.kg], [true, [27.5, 25, 22.5]]);
  const log = logOf(lift("2026-12-15", "assisted-dip", [[30, 12]]), lift("2026-12-22", "assisted-dip", [[27.5, 8]]));
  assert.equal(heavier(log, liftOn(log, "2026-12-22")!).length, 1);
});

test("pounds stay in pounds", () => {
  const lb = (n: number) => toKg(n, "lb");
  assert.equal(after("cable-chest-press", [[[lb(45), 12], [lb(45), 12], [lb(45), 12]]], "lb").today, "Today: 50 lb in every set");
  assert.equal(after("barbell-lunge", [[[lb(80), 12], [lb(85), 10], [lb(90), 8]]], "lb").today, "Today: 85, 90 and 95 lb");
  for (let n = 0; n <= 500; n += 2.5) { assert.equal(fromKg(toKg(n, "lb"), "lb"), n); assert.equal(fromKg(toKg(n, "kg"), "kg"), n); }
});

test("advice is safe for every exercise", () => {
  for (const e of EXERCISES) for (const unit of ["kg", "lb"] as const) for (const kg of [0, 1, 2.5, 20, 100]) for (const reps of [1, 9, 300]) for (const by of [0, 2.5]) {
    const a = after(e.id, [[[kg, reps], [kg + by, reps], [kg + by * 2, reps]]], unit, e.reps), name = `${e.id} ${unit} ${kg} ${reps} ${by}`;
    assert.equal(a.kg.length, 3, name);
    assert.ok(a.kg.every((n) => n >= 0 && Number.isFinite(n)), name);
    assert.doesNotMatch(`${a.today} ${a.why}`, /NaN|undefined|null| -\d/, name);
  }
});

test("last time is the latest earlier day, and reads well", () => {
  const log = logOf(lift("2026-11-30", "cable-curl", [[10, 12]]), lift("2026-12-15", "cable-curl", [[12.5, 12], [12.5, 10], [10, 12]]), lift("2026-12-22", "cable-curl", [[15, 8]]));
  const last = lastTime(log, "cable-curl", "2026-12-22")!;
  assert.equal(last.date, "2026-12-15");
  assert.equal(doneText(last.move, "kg").replaceAll("\u00a0", " "), "12.5 kg × 12, 12.5 kg × 10, 10 kg × 12");
  assert.equal(lastTime(log, "cable-curl", "2026-11-30"), null);
  assert.deepEqual(entries(log).map((e) => e.date), ["2026-11-30", "2026-12-15", "2026-12-22"]);
});

test("damaged logs are dropped, good ones kept", () => {
  const good = logOf(lift("2026-12-15", "cable-curl", [[10, 12], null]), cardio("cardio-abc-123456", "2026-12-16"));
  assert.deepEqual(cleanLog(JSON.parse(JSON.stringify(good))), good);
  const bad = { "2026-12": { version: 1, entries: { "lift-2026-12-01": { ...lift("2026-12-02", "cable-curl", [[1, 1]]), id: "lift-2026-12-01" }, "cardio-x1": { ...cardio("cardio-x1", "2026-12-01"), activity: "constructor" }, "cardio-x2": { ...cardio("cardio-x2", "2026-11-01") }, "__proto__x": {} } }, nonsense: 4 };
  assert.deepEqual(cleanLog(bad), {});
  for (const x of [null, 3, "a", [], {}]) assert.deepEqual(cleanLog(x), {});
  const wild = cleanLog({ "2026-12": { version: 1, entries: { "lift-2026-12-01": lift("2026-12-01", "cable-curl", [[-5, 10], [10, 0], [10, 10]]) } } });
  assert.deepEqual(liftOn(wild, "2026-12-01")!.moves[0].log, [null, null, [10, 10]]);
});

test("two devices: nothing is lost, the newest edit wins, deleted stays deleted", () => {
  const put = (log: Log) => ({ ...gather({ answers: null, plan: null, workout: null, log: JSON.stringify(log), food: null, recipes: null }) });
  const base = logOf(cardio("cardio-a1", "2026-12-10"));
  const phone = put(joinLogs(base, logOf(lift("2026-12-15", "cable-curl", [[10, 12]], 5)))), laptop = put(joinLogs(base, logOf(cardio("cardio-b2", "2026-12-16", 6), cardio("cardio-a1", "2026-12-10", 7, 45))));
  const key = "workout:2026-12", marks = { [key]: mark(put(base).items[key]) };
  const m = merge(phone.items, laptop.items, marks, phone.lost, () => "x");
  assert.ok(m.took && m.send[key]);
  const log = cleanLog(JSON.parse(spread(m.local).log!));
  assert.equal(entries(log).length, 3);
  assert.equal(cardioOn(log, "2026-12-10")[0].minutes, 45);
  const gone: Log = { "2026-12": { version: 1, entries: { "cardio-a1": { kind: "gone", id: "cardio-a1", at: 9 } } } };
  assert.equal(cardioOn(joinLogs(log, gone), "2026-12-10").length, 0);
  assert.equal(cardioOn(joinLogs(gone, log), "2026-12-10").length, 0);
  // Once both sides agree, nothing more is sent.
  const calm = merge(m.local, { ...laptop.items, ...m.send }, { ...marks, ...m.marks }, () => false, () => "x");
  assert.ok(!calm.took && !calm.send[key]);
  assert.equal(tidy("workout:2026-13", log["2026-12"]), null);
});

test("backup keeps the log", () => {
  const log = logOf(lift("2026-12-15", "cable-curl", [[10, 12]]), cardio("cardio-abc", "2026-12-16"));
  const text = JSON.stringify(makeBackup(SAMPLES[0].answers, null, [], null, log)), back = readBackup(text);
  assert.ok(typeof back === "object" && back);
  assert.deepEqual((back as { log: Log }).log, log);
});

test("a new workout starts empty, and the demo has last week", () => {
  for (const s of SAMPLES) {
    const today = new Date(2026, 11, 22), plan = newWorkoutPlan({ ...s.workout, goal: s.answers.goal! }), log = sampleLog(plan, today, s.strength);
    assert.equal(entries(log).length, s.workout.days.length);
    assert.deepEqual(cleanLog(log), log);
    assert.ok(entries(log).every((e) => e.date < dateKey(today)));
    const day = plan.week.findIndex(Boolean), d = new Date(2026, 11, 21 + day), l = newLift(dateKey(d), sessionOn(plan, d)!, 5, true);
    assert.equal(setsDone(l), 0);
    for (const m of l.moves) { assert.ok(lastTime(log, m.id, l.date), getExercise(m.id)!.name); assert.equal(m.log.length, asMove(m).log.length); }
  }
});

test("not started, unfinished and done", () => {
  const one = lift("2026-12-21", "bench-press", [[40, 10], null, null]), open = { ...one, done: false, start: 1, at: 1 + 20 * 60000 };
  assert.equal(stateOf(null), "none");
  assert.equal(stateOf({ ...open, moves: [asMove(item("bench-press"))] }), "none");
  assert.equal(stateOf(open), "part");
  assert.equal(stateOf(one), "done", "finished early on purpose");
  assert.equal(stateOf({ ...lift("2026-12-21", "bench-press", [[40, 10]]), done: false }), "done", "every set ticked");
  assert.deepEqual([finished(open).done, finished(open).minutes], [true, 20]);
  assert.deepEqual(restOf(open), { muscles: ["chest"], items: [{ id: "bench-press", sets: 2, reps: [8, 12], rest: 90 }] });
});

test("marked as done without sets: saved, but never used for suggestions", () => {
  const real = lift("2026-12-14", "bench-press", [[40, 10]]), quick = finished(newLift("2026-12-21", { muscles: ["chest"], items: [item("bench-press")] }, 9, false));
  const log = logOf(real, quick);
  assert.deepEqual([stateOf(quick), setsDone(quick), quick.minutes], ["done", 0, 0]);
  assert.deepEqual(cleanLog(JSON.parse(JSON.stringify(log))), log);
  assert.equal(lastTime(log, "bench-press", "2026-12-22")!.date, "2026-12-14");
  assert.deepEqual(heavier(log, quick), []);
});

test("leftover sets move to another day and back", () => {
  const s = SAMPLES.find((x) => x.half)!, plan = { ...newWorkoutPlan({ ...s.workout, goal: s.answers.goal! }), since: "2026-12-08" };
  const monday = new Date(2026, 11, 21), today = new Date(2026, 11, 22), log = sampleLog(plan, today, s.strength, true), half = liftOn(log, "2026-12-21")!;
  assert.equal(stateOf(half), "part");
  const moved = moveMissed(plan, monday, today, restOf(half));
  assert.deepEqual(sessionOn(moved, today), restOf(half));
  assert.deepEqual(sessionOn(moved, monday), plan.week[0], "Monday keeps its workout");
  assert.deepEqual([moveBack(moved, monday).dates, moveBack(moved, monday).missed], [{}, {}]);
});
