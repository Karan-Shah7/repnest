import assert from "node:assert/strict";
import { test } from "node:test";
import { EXERCISES, getExercise, toolOf } from "../lib/exercises.ts";
import { HOWTO } from "../lib/howto.ts";
import { waysToDo } from "../lib/workout.ts";

/** Muscles whose steps and videos are finished. */
const READY = ["chest", "back", "shoulders", "biceps", "triceps", "core", "quads", "hamstrings", "glutes", "calves"];

test("every finished muscle has steps, mistakes and a video or none on purpose", () => {
  for (const e of EXERCISES.filter((x) => READY.includes(x.main))) assert.ok(HOWTO[e.id], `${e.id} has no steps`);
  for (const [id, h] of Object.entries(HOWTO)) {
    assert.ok(getExercise(id), `${id} is not an exercise`);
    assert.ok(h.gear && h.steps.length >= 4 && h.steps.length <= 6 && h.mistakes.length === 3, id);
    for (const s of [...h.steps, ...h.mistakes.map((m) => m[1])]) assert.match(s, /^[A-Z].*\.$/, `${id}: ${s}`);
    for (const s of [h.gear, ...h.steps, ...h.mistakes.flat()]) assert.doesNotMatch(s, /['"—]|\s{2}/, `${id}: ${s}`);
    for (const [wrong] of h.mistakes) assert.doesNotMatch(wrong, /\.$/, id);
  }
});

test("videos look like YouTube ids and are not used twice", () => {
  const ids = Object.values(HOWTO).flatMap((h) => (h.video ? [h.video] : []));
  for (const v of ids) assert.ok(/^[\w-]{11}$/.test(v.id) && v.by && v.seconds > 5 && v.seconds < 900, v.id);
  assert.equal(new Set(ids.map((v) => v.id)).size, ids.length);
});

test("other ways use the same muscle, never the exercise itself, one for each kind of equipment", () => {
  for (const e of EXERCISES) {
    const { exact, list } = waysToDo(e.id);
    assert.ok(list.every((w) => w.id !== e.id && w.main === e.main), e.id);
    assert.equal(new Set(list.map(toolOf)).size, list.length, e.id);
    if (exact) assert.ok(list.every((w) => toolOf(w) !== toolOf(e)), e.id);
  }
  assert.deepEqual(waysToDo("bench-press").list.map(toolOf), ["machine", "cable", "dumbbell", "body"]);
});
