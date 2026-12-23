// Looks back at logged workouts: the calendar, weekly count, personal bests and lines for a chart. No page code here.
import { getExercise } from "./exercises.ts";
import { type Cardio, type Lift, type Log, type SetDone, type Skip, type Unit, entries, helps, joinLogs, liftOn, saveLog, setsDone, skippedOn, stateOf, weightText } from "./log.ts";
import { type WorkoutPlan, dateKey, movedTo, sessionOn, weekOf } from "./workout.ts";

const planned = (plan: WorkoutPlan, d: Date) => !!sessionOn(plan, d)?.items.length;
const back = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - days);

/**
 * Missed days that are not in the log yet. A plan only knows this week and can be replaced, so they are written down
 * once their week is over, or straight away ("all") when the plan is about to be replaced.
 */
export function newlyMissed(plan: WorkoutPlan, log: Log, today: Date, all = false): Skip[] {
  const { since } = plan, out: Skip[] = [], first = all ? 1 : ((today.getDay() + 6) % 7) + 1;
  if (!since) return out;
  for (let i = first; i <= 180; i++) {
    const d = back(today, i), date = dateKey(d);
    if (date <= since) break;
    if (stateOf(liftOn(log, date)) !== "none" || skippedOn(log, date)) continue;
    const to = movedTo(plan, d), dropped = all && to && dateKey(to) >= dateKey(today) && stateOf(liftOn(log, dateKey(to))) === "none";
    if (planned(plan, d) || dropped) out.push({ kind: "missed", id: `missed-${date}`, date, at: today.getTime() });
  }
  return out;
}
/** Writes newly missed days down and gives back the log with them in it. */
export function recordMissed(plan: WorkoutPlan, log: Log, today: Date, all = false): Log {
  const list = newlyMissed(plan, log, today, all);
  if (!list.length) return log;
  const next = list.reduce<Log>((l, e) => joinLogs(l, { [e.date.slice(0, 7)]: { version: 1, entries: { [e.id]: e } } }), log);
  saveLog(next);
  return next;
}

export type Mark = "done" | "part" | "missed" | null;
/** What happened on a date. Today is only marked once something is logged. */
export function markOn(plan: WorkoutPlan | null, log: Log, d: Date, today: Date): Mark {
  const date = dateKey(d), state = stateOf(liftOn(log, date));
  if (state !== "none") return state;
  if (skippedOn(log, date)) return "missed";
  return plan?.since && date > plan.since && date < dateKey(today) && planned(plan, d) ? "missed" : null;
}

/** "3 of 5 workouts this week". An unfinished workout whose other sets moved counts on the day they moved to. */
export function weekCount(plan: WorkoutPlan, log: Log, today: Date): { done: number; of: number } {
  const days = weekOf(today).filter((d) => {
    const mark = markOn(plan, log, d, today);
    return mark === "part" ? !movedTo(plan, d) : !!mark || (dateKey(d) >= dateKey(today) && planned(plan, d));
  });
  return { done: days.filter((d) => markOn(plan, log, d, today) === "done").length, of: days.length };
}

/** More weight (or less help) is better, then more reps at the same weight. */
const better = (id: string, a: SetDone, b: SetDone) => (a[0] !== b[0] ? (helps(id) ? a[0] < b[0] : a[0] > b[0]) : a[1] > b[1]);
const topSet = (id: string, sets: (SetDone | null)[]) => sets.reduce<SetDone | null>((top, s) => (s && (!top || better(id, s, top)) ? s : top), null);
const lifts = (log: Log) => entries(log).filter((e): e is Lift => e.kind === "lift");

/** "beat" is true when it replaced an earlier best, and false the first time an exercise is done. */
export type Best = { id: string; set: SetDone; date: string; beat: boolean };
/** The best set of every exercise, newest first. */
export function bests(log: Log): Best[] {
  const out = new Map<string, Best>();
  for (const l of lifts(log)) for (const m of l.moves) {
    const set = topSet(m.id, m.log), old = out.get(m.id);
    if (set && (!old || better(m.id, set, old.set))) out.set(m.id, { id: m.id, set, date: l.date, beat: !!old });
  }
  return [...out.values()].sort((a, b) => (a.date === b.date ? Number(b.beat) - Number(a.beat) : a.date < b.date ? 1 : -1));
}
export const newBests = (log: Log, date: string) => bests(log).filter((b) => b.beat && b.date === date);

/** "42.5 kg × 6", "12 reps", "40 seconds". */
export function setText(id: string, [kg, reps]: SetDone, unit: Unit): string {
  const word = getExercise(id)!.hold ? "second" : "rep", count = `${reps} ${word}${reps === 1 ? "" : "s"}`;
  return (kg ? `${weightText(kg, unit)}${helps(id) ? " help" : ""} × ${word === "second" ? count : reps}` : helps(id) ? `No help × ${reps}` : count).replaceAll(" ", "\u00a0");
}

export type Point = { date: string; set: SetDone };
/** The best set of each workout for one exercise, oldest first. */
export const pointsFor = (log: Log, id: string): Point[] => lifts(log).flatMap((l) => { const m = l.moves.find((x) => x.id === id), set = m && topSet(id, m.log); return set ? [{ date: l.date, set }] : []; });
/** Exercises with something to show, the ones done most often first. */
export function loggedExercises(log: Log): string[] {
  const times = new Map<string, number>();
  for (const l of lifts(log)) for (const m of l.moves) if (m.log.some(Boolean)) times.set(m.id, (times.get(m.id) ?? 0) + 1);
  return [...times].sort((a, b) => b[1] - a[1] || getExercise(a[0])!.name.localeCompare(getExercise(b[0])!.name)).map(([id]) => id);
}

/** Round numbers for the side of a chart, from just below the lowest value to just above the highest. */
export function ticksFor(low: number, high: number): number[] {
  const rough = Math.max(high - low, high * 0.1, 1) / 3, power = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const from = Math.max(0, Math.floor(low / step)), to = Math.max(Math.ceil(high / step), from + 2);
  return Array.from({ length: to - from + 1 }, (_, i) => Math.round((from + i) * step * 100) / 100);
}

/** Workouts and cardio, newest first. */
export const history = (log: Log): (Lift | Cardio)[] => entries(log).filter((e) => e.kind === "cardio" || e.done || setsDone(e) > 0).reverse();
