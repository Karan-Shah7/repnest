import assert from "node:assert/strict";
import { test } from "node:test";
import { makeBackup, readBackup } from "../lib/backup.ts";
import { SAMPLES } from "../lib/demo.ts";
import { EXERCISES, type Level, MUSCLES, type Muscle, type Place, canDo, getExercise, toolOf } from "../lib/exercises.ts";
import { gather, spread, tidy } from "../lib/sync.ts";
import { MINUTES, type Setup, addExercise, asTrained, askAgain, buildSession, cleanWorkout, clearDate, crowded, dateKey, dayToSwitch, editSession, freeDays, freshWeek, leaveMissed, minutesOf, missedDays, missedToAsk, moveBack, moveClash, moveMissed, movedFrom, movedTo, newWorkoutPlan, otherWays, pickFor, removeExercise, replaceWith, sessionName, sessionOn, setDate, setsByMuscle, setsText, splitFor, swapsForExercise, switchDays, trainedDayBefore, trainingWeek, weekOf } from "../lib/workout.ts";

const LEVELS: Level[] = [1, 2, 3], PLACES: Place[] = ["gym", "dumbbells", "none"];
const setup = (more: Partial<Setup> = {}): Setup => ({ prefer: "mix", level: 2, place: "gym", days: [0, 1, 2, 3, 4], minutes: 60, goal: "recomp", ...more });
const DAY_SETS = [[2], [0, 3], [1, 2], [0, 2, 4], [0, 1, 2], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
const MONDAY = new Date(2026, 11, 21), on = (n: number) => new Date(2026, 11, 21 + n);

test("the exercise list is sound", () => {
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length);
  assert.equal(new Set(EXERCISES.map((e) => e.name)).size, EXERCISES.length);
  for (const e of EXERCISES) { assert.ok(!e.also.includes(e.main), e.id); assert.ok(e.reps[0] < e.reps[1], e.id); }
  for (const m of MUSCLES) for (const p of PLACES) for (const l of LEVELS) assert.ok(EXERCISES.filter((e) => e.main === m && canDo(e, p, l)).length >= 2, `${m} ${p} ${l}`);
});

test("every plan fits the time, equipment and level, with no repeats in a day", () => {
  for (const level of LEVELS) for (const place of PLACES) for (const days of DAY_SETS) for (const minutes of MINUTES) for (const goal of ["lose", "build"] as const) {
    const s = setup({ level, place, days, minutes, goal }), plan = newWorkoutPlan(s, 3), name = JSON.stringify(s);
    assert.deepEqual(plan.week.flatMap((x, i) => (x ? [i] : [])), days, name);
    for (const x of plan.week) if (x) {
      assert.ok(x.items.length >= (x.muscles.length > 4 ? 4 : 3), `${name} ${x.items.length}`);
      assert.ok(minutesOf(x) <= minutes, `${name} ${minutesOf(x)}`);
      assert.equal(new Set(x.items.map((i) => getExercise(i.id)!.move + getExercise(i.id)!.main)).size, x.items.length, name);
      for (const i of x.items) { const e = getExercise(i.id)!; assert.ok(canDo(e, place, level) && x.muscles.includes(e.main) && i.sets >= 2 && i.sets <= 4, name); }
    }
    assert.deepEqual(cleanWorkout(JSON.parse(JSON.stringify(plan))), plan, name);
  }
});

test("weekly sets are enough to grow, and not too many", () => {
  for (const level of [2, 3] as Level[]) for (const days of DAY_SETS.filter((d) => d.length > 3)) {
    const sets = setsByMuscle(newWorkoutPlan(setup({ level, days })).week);
    for (const m of ["chest", "back", "quads", "hamstrings"] as Muscle[]) assert.ok(sets[m] >= 10 && sets[m] <= 27, `${level} ${days.length} ${m} ${sets[m]}`);
  }
});

test("no big muscle is planned two days in a row, and most are trained twice", () => {
  for (const days of DAY_SETS) {
    const split = splitFor(days);
    days.forEach((d, i) => { const n = days.indexOf(d + 1); if (n > 0) assert.deepEqual(split[i].filter((m) => split[n].includes(m) && m !== "core"), [], days.join()); });
    if (days.length > 3) for (const m of MUSCLES) assert.ok(split.filter((s) => s.includes(m)).length >= 2, `${days.length} ${m}`);
  }
});

test("the same seed gives the same week, another seed a different one", () => {
  assert.deepEqual(newWorkoutPlan(setup(), 4), newWorkoutPlan(setup(), 4));
  assert.notDeepEqual(newWorkoutPlan(setup(), 4).week, newWorkoutPlan(setup(), 5).week);
});

test("any muscles can be picked", () => {
  const plan = newWorkoutPlan(setup());
  const s = pickFor(plan, MONDAY, ["biceps", "back"]);
  assert.equal(sessionName(s.muscles), "Back and biceps");
  assert.deepEqual(new Set(s.items.map((i) => getExercise(i.id)!.main)), new Set(["back", "biceps"]));
  for (const m of MUSCLES) for (const place of PLACES) assert.ok(buildSession(setup({ place, level: 1, minutes: 30 }), [m], 1).items.length >= 2, `${m} ${place}`);
});

test("picking a later day's muscles offers a switch, and switching changes this week only", () => {
  const plan = newWorkoutPlan(setup()); // Mon upper, Tue legs and core, Wed push, Thu pull, Fri legs
  assert.equal(dateKey(dayToSwitch(plan, on(2), ["back", "biceps"])!), "2026-12-24");
  assert.equal(dayToSwitch(plan, on(3), ["chest"]), null, "chest was earlier this week");
  assert.equal(dayToSwitch(plan, on(5), ["back"]), null, "a rest day has nothing to switch");
  const exact = switchDays(plan, on(2), on(3), ["back", "biceps", "core"]);
  assert.deepEqual([sessionOn(exact, on(2)), sessionOn(exact, on(3))], [plan.week[3], plan.week[2]]);
  const part = switchDays(plan, on(2), on(3), ["back", "biceps"]);
  assert.deepEqual([sessionOn(part, on(2))!.muscles, sessionOn(part, on(3))], [["back", "biceps"], plan.week[2]]);
  assert.deepEqual(sessionOn(part, on(9)), plan.week[2], "next week is untouched");
  assert.deepEqual(clearDate(clearDate(part, on(2)), on(3)), plan);
});

test("warns about muscles from the day before", () => {
  const plan = newWorkoutPlan(setup());
  assert.deepEqual(trainedDayBefore(plan, on(1), ["chest", "quads"]), ["chest"]);
  assert.deepEqual(trainedDayBefore(plan, on(2), ["core", "calves"]), []);
  assert.deepEqual(trainedDayBefore(plan, on(6), ["chest"]), []);
});

test("says when a switch puts the same muscles on two days running", () => {
  const plan = newWorkoutPlan(setup());
  assert.deepEqual(crowded(plan, on(1), on(3), ["back", "biceps"]), ["quads", "hamstrings", "glutes"], "legs move next to Friday's legs");
  assert.deepEqual(crowded(plan, on(2), on(3), ["back", "biceps"]), []);
});

test("edits change every week, unless the day was already changed", () => {
  const plan = newWorkoutPlan(setup()), less = removeExercise(plan.week[0]!, plan.week[0]!.items[0].id);
  assert.deepEqual(sessionOn(editSession(plan, MONDAY, less), on(7)), less);
  const picked = setDate(plan, MONDAY, pickFor(plan, MONDAY, ["chest"]));
  const edited = editSession(picked, MONDAY, less);
  assert.deepEqual([sessionOn(edited, MONDAY), sessionOn(edited, on(7))], [less, plan.week[0]]);
  assert.deepEqual(Object.keys(setDate(picked, on(30), null).dates), ["2027-01-20"], "old dates are dropped");
});

test("at a gym, nearly every exercise can be done with other equipment", () => {
  for (const level of LEVELS) {
    const s = setup({ level }), able = EXERCISES.filter((e) => e.main !== "core" && canDo(e, "gym", level));
    for (const e of able) {
      const ways = otherWays(s, { muscles: [e.main], items: [] }, e.id);
      for (const w of ways) assert.ok(w.e.main === e.main && toolOf(w.e) === w.tool && w.tool !== toolOf(e), e.id);
      if (["dumbbell", "barbell"].includes(toolOf(e))) assert.ok(ways.some((w) => w.tool === "cable" || w.tool === "machine"), `${level} ${e.id} has no cable or machine version`);
    }
  }
});

test("equipment people like comes first, and a mix is a real mix", () => {
  const share = (prefer: "mix" | "guided" | "free", level: Level, tools: string[], seed: number) => {
    const all = newWorkoutPlan(setup({ prefer, level }), seed).week.flatMap((x) => x?.items ?? []).map((i) => toolOf(getExercise(i.id)!));
    return all.filter((t) => tools.includes(t)).length / all.length;
  };
  for (const level of LEVELS) for (let seed = 1; seed < 9; seed++) {
    assert.ok(share("guided", level, ["machine", "cable"], seed) > 0.8, `guided ${level} ${share("guided", level, ["machine", "cable"], seed)}`);
    assert.ok(share("free", level, ["dumbbell", "barbell"], seed) > 0.55, `free ${level} ${share("free", level, ["dumbbell", "barbell"], seed)}`);
    for (const t of ["machine", "cable", "dumbbell"]) assert.ok(share("mix", level, [t], seed) > 0.1 && share("mix", level, [t], seed) < 0.5, `mix ${level} ${t} ${share("mix", level, [t], seed)}`);
  }
});

test("changing equipment keeps the sets and rest, and old plans still open", () => {
  const plan = newWorkoutPlan(setup()), s = { muscles: ["chest" as Muscle], items: [{ id: "db-bench-press", sets: 5, reps: [8, 12] as [number, number], rest: 200 }] };
  assert.deepEqual(replaceWith(s, "db-bench-press", getExercise("cable-chest-press")!, plan.setup).items, [{ id: "cable-chest-press", sets: 5, reps: [10, 15], rest: 200 }]);
  const { prefer: _, ...old } = plan.setup;
  assert.equal(cleanWorkout({ ...plan, setup: old })!.setup.prefer, "mix");
});

test("swap, add and remove", () => {
  const plan = newWorkoutPlan(setup()), s = plan.week[2]!, first = s.items[0].id;
  const swaps = swapsForExercise(plan.setup, s, first);
  assert.ok(swaps.length > 0 && swaps.every((e) => e.main === getExercise(first)!.main && !s.items.some((i) => i.id === e.id)));
  const more = addExercise(s, getExercise("plank")!, plan.setup);
  assert.ok(more.muscles.includes("core") && more.items.at(-1)!.id === "plank");
  assert.deepEqual(removeExercise(more, "plank"), s);
});

test("dates, names and set text", () => {
  assert.deepEqual(weekOf(new Date(2027, 0, 3, 23, 59)).map(dateKey), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  assert.equal(sessionName([...MUSCLES]), "Full body");
  assert.equal(sessionName(["core", "quads", "hamstrings", "glutes", "calves"]), "Legs and core");
  assert.equal(sessionName(["chest", "shoulders", "triceps"]), "Chest, shoulders and triceps");
  assert.equal(setsText({ id: "side-plank", sets: 2, reps: [15, 30], rest: 60 }), "2 sets of 15 to 30 seconds each side");
  assert.equal(setsText({ id: "bench-press", sets: 1, reps: [5, 5], rest: 60 }), "1 set of 5");
});

test("damaged saved plans are refused or repaired", () => {
  const plan = newWorkoutPlan(setup());
  for (const bad of [null, 5, {}, { ...plan, version: 2 }, { ...plan, week: [] }, { ...plan, setup: { ...plan.setup, level: 9 } }]) assert.equal(cleanWorkout(bad), null);
  const odd = { ...plan, dates: { nonsense: null, "2026-12-22": null }, week: [{ muscles: ["chest", "tail"], items: [{ id: "gone", sets: 3, reps: [1, 2], rest: 60 }, { id: "push-up", sets: 99, reps: [1, 2], rest: 60 }, { id: "bench-press", sets: 3, reps: [6, 10], rest: 60 }] }, ...plan.week.slice(1)] };
  const fixed = cleanWorkout(odd)!;
  assert.deepEqual([fixed.week[0], fixed.dates], [{ muscles: ["chest"], items: [{ id: "bench-press", sets: 3, reps: [6, 10], rest: 60 }] }, { "2026-12-22": null }]);
});

test("accounts, backups and the demo include the workout plan", () => {
  const plan = newWorkoutPlan(setup());
  assert.deepEqual(gather(spread({ workout: plan })).items, { workout: plan });
  assert.equal(tidy("workout", { version: 1 }), null);
  assert.ok(JSON.stringify(plan).length < 20000, "well under the account limit");
  assert.deepEqual(readBackup(JSON.stringify(makeBackup(SAMPLES[0].answers, null, [], plan)))!.workout, plan);
  const old: Record<string, unknown> = { ...makeBackup(SAMPLES[0].answers, null, []) };
  delete old.workout;
  assert.equal(readBackup(JSON.stringify(old))!.workout, null, "backups from before workouts still open");
  for (const s of SAMPLES) assert.equal(s.workout.days.length, s.answers.gymDays, s.name);
});

/* Mon 21 to Sun 27 December 2026. The plan trains Monday to Friday. */
const dec = (n: number) => new Date(2026, 11, n), keys = (list: Date[]) => list.map(dateKey), nothing = () => false;
const dated = (more: Partial<Setup> = {}) => ({ ...newWorkoutPlan(setup(more)), since: "2026-12-10" });

test("missed workouts: only planned, unlogged, earlier days of this week", () => {
  const plan = dated(), did = (k: string) => k === "2026-12-21";
  assert.deepEqual(keys(missedDays(plan, dec(24), did)), ["2026-12-22", "2026-12-23"]);
  assert.deepEqual(missedDays(plan, dec(21), nothing), [], "last week is over");
  assert.deepEqual(missedDays({ ...plan, since: "2026-12-23" }, dec(24), nothing), [], "a new plan has nothing missed");
  assert.deepEqual(missedDays(newWorkoutPlan(setup()), dec(24), nothing), []);
  assert.deepEqual(keys(freeDays(plan, dec(24), nothing)), ["2026-12-26", "2026-12-27"]);
  assert.deepEqual(freeDays(dated({ days: [0, 1, 2, 3, 4, 5, 6] }), dec(24), nothing), []);
});

test("moving, leaving and moving back", () => {
  const plan = dated(), monday = plan.week[0]!, moved = moveMissed(plan, dec(21), dec(26));
  assert.deepEqual([sessionOn(moved, dec(21)), sessionOn(moved, dec(26)), sessionOn(moved, dec(28)), sessionOn(moved, new Date(2027, 0, 2))], [null, monday, monday, null]);
  assert.deepEqual([dateKey(movedTo(moved, dec(21))!), dateKey(movedFrom(moved, dec(26))!)], ["2026-12-26", "2026-12-21"]);
  assert.equal(missedToAsk(moved, dec(22), nothing), null);
  assert.deepEqual(cleanWorkout(JSON.parse(JSON.stringify(moved))), moved);
  assert.deepEqual(gather(spread({ workout: moved })).items, { workout: moved });
  const back = moveBack(moved, dec(21));
  assert.deepEqual([back.dates, back.missed, dateKey(missedToAsk(back, dec(22), nothing)!)], [{}, {}, "2026-12-21"]);

  const left = leaveMissed(plan, dec(21));
  assert.equal(missedToAsk(left, dec(22), nothing), null);
  assert.equal(dateKey(missedToAsk(left, dec(23), nothing)!), "2026-12-22", "the next one is asked about");
  assert.equal(missedDays(left, dec(22), nothing).length, 1, "still shown as missed");
  assert.equal(dateKey(missedToAsk(askAgain(left, dec(21)), dec(22), nothing)!), "2026-12-21");
  assert.equal(dateKey(missedToAsk(moved, dec(27), (k) => k < "2026-12-26")!), "2026-12-26", "a moved workout can be missed too");
  const twice = moveMissed(moved, dec(26), dec(27));
  assert.deepEqual([sessionOn(twice, dec(26)), sessionOn(twice, dec(27))], [null, monday]);
});

test("a move warns about the same muscles on neighbouring days that were trained", () => {
  const plan = dated(); // Fri legs
  assert.ok(moveClash(plan, dec(22), dec(26), dec(23), nothing).includes("quads"), "legs on Friday, then Saturday");
  assert.ok(!moveClash(plan, dec(22), dec(27), dec(23), nothing).includes("quads"));
  assert.deepEqual(moveClash(plan, dec(22), dec(26), dec(26), nothing), [], "Friday was missed, so nobody is tired");
  assert.equal(sessionOn(asTrained(plan, dec(23), nothing), dec(22)), null);
});

test("different exercises keep a moved workout, and damaged decisions are dropped", () => {
  const moved = moveMissed(dated(), dec(21), dec(26)), fresh = freshWeek(setDate(moved, dec(24), null), moved.setup, dec(22));
  assert.deepEqual([sessionOn(fresh, dec(26)), sessionOn(fresh, dec(21)), fresh.since, fresh.missed], [moved.week[0], null, moved.since, moved.missed]);
  assert.ok(sessionOn(fresh, dec(24)));
  assert.notDeepEqual(fresh.week, moved.week);
  assert.deepEqual(cleanWorkout({ ...moved, since: 5, missed: { x: "left", "2026-12-21": "soon", "2026-12-22": "left" } })!.missed, { "2026-12-22": "left" });
});

test("diet training days: moves change the days to come, never the past", () => {
  const plan = dated(), usual = [true, true, true, true, true, false, false];
  assert.deepEqual(trainingWeek(plan, dec(22)), usual);
  const moved = moveMissed(plan, dec(21), dec(26));
  assert.deepEqual(trainingWeek(moved, dec(22)), [true, true, true, true, true, true, false]);
  assert.deepEqual(trainingWeek(moved, dec(28)), usual, "back to normal next week");
  assert.deepEqual(trainingWeek(setDate(plan, dec(24), null), dec(22)), [true, true, true, false, true, false, false]);
});

test("an upper body day trains triceps as well as biceps, before anything gets a second exercise", () => {
  for (const prefer of ["mix", "guided", "free"] as const) for (const minutes of [60, 75] as const) for (let seed = 1; seed < 15; seed++) {
    const day = newWorkoutPlan(setup({ prefer, minutes, days: [0, 1, 3, 4] }), seed).week[0]!, mains = day.items.map((i) => getExercise(i.id)!.main);
    for (const m of day.muscles) assert.ok(mains.includes(m), `${prefer} ${minutes} ${seed}: no ${m}`);
  }
});
