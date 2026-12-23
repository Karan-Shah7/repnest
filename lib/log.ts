// What someone did: sets with weight and reps, and cardio. Also works out what to try next time. No page code here.
import { type Exercise, MUSCLES, REPS, type Tool, getExercise, toolOf } from "./exercises.ts";
import { KEYS, read, write } from "./store.ts";
import { type Item, type Session, type WorkoutPlan, dateKey, sessionOn, weekOf } from "./workout.ts";

/** Weight in kg and reps (or seconds). null is a set that is not done yet. */
export type SetDone = [kg: number, reps: number];
export type Move = Item & { log: (SetDone | null)[] };
/** One workout per date. "at" is when it last changed, so the newest version wins between devices. */
export type Lift = { kind: "lift"; id: string; date: string; at: number; done: boolean; start: number; minutes: number; moves: Move[] };
export type Cardio = { kind: "cardio"; id: string; date: string; at: number; activity: Activity; minutes: number; km: number };
/** A deleted entry stays as a small marker, so another device does not bring it back. */
export type Gone = { kind: "gone"; id: string; at: number };
/** A planned workout that was not done. A workout logged later on the same date counts instead. */
export type Skip = { kind: "missed"; id: string; date: string; at: number };
export type Entry = Lift | Cardio | Skip | Gone;
export type Month = { version: 1; entries: Record<string, Entry> };
/** Months by name, such as "2026-12". Each month is one saved item in an account. */
export type Log = Record<string, Month>;

export const ACTIVITIES = { walk: "Walking", run: "Running", cycle: "Cycling", swim: "Swimming", row: "Rowing", elliptical: "Cross trainer", stairs: "Stairs", skip: "Skipping", sport: "Sport", other: "Something else" } as const;
export type Activity = keyof typeof ACTIVITIES;

export type Unit = "kg" | "lb";
const LB = 0.45359237, MILE = 1.609344;
const round = (n: number, to: number) => Math.round(n / to) * to;
export const fromKg = (kg: number, unit: Unit) => (unit === "kg" ? Math.round(kg * 100) / 100 : Math.round(round(kg / LB, 0.25) * 100) / 100);
export const toKg = (n: number, unit: Unit) => Math.round(n * (unit === "kg" ? 1 : LB) * 1000) / 1000;
export const weightText = (kg: number, unit: Unit) => `${fromKg(kg, unit)} ${unit}`;
export const fromKm = (km: number, unit: Unit) => Math.round((unit === "kg" ? km : km / MILE) * 100) / 100;
export const toKm = (n: number, unit: Unit) => Math.round(n * (unit === "kg" ? 1 : MILE) * 1000) / 1000;
export const lengthUnit = (unit: Unit) => (unit === "kg" ? "km" : "miles");

/** On these machines the weight helps, so less is harder. */
const HELPS = new Set(["assisted-pull-up", "assisted-dip"]);
export const helps = (id: string) => HELPS.has(id);
export function weightHint(e: Exercise): string {
  if (helps(e.id)) return "Enter the help weight on the machine. Less help is harder.";
  const hints: Record<Tool, string> = {
    dumbbell: "Enter the weight of one dumbbell.", barbell: "Enter the full weight, bar included.",
    machine: /smith/i.test(e.name) ? "Enter the plates you add." : "Enter the weight set on the machine.", cable: "Enter the weight set on the stack.",
    body: "Leave the weight empty unless you add some.",
  };
  return hints[toolOf(e)];
}

const setsOf = (m: Move) => m.log.filter((s): s is SetDone => !!s);
export const setsDone = (l: Lift) => l.moves.reduce((n, m) => n + setsOf(m).length, 0);
export const setsPlanned = (l: Lift) => l.moves.reduce((n, m) => n + m.log.length, 0);
export type State = "none" | "part" | "done";
/** Done means finished, marked as done, or every set ticked. Part means some sets were ticked and it was left there. */
export function stateOf(l: Lift | null): State {
  const n = l ? setsDone(l) : 0;
  return l && (l.done || (n > 0 && n === setsPlanned(l))) ? "done" : n ? "part" : "none";
}
/** Finishes a workout. The time runs until the last set. */
export const finished = (l: Lift): Lift => ({ ...l, done: true, minutes: l.start && setsDone(l) ? Math.min(1440, Math.max(1, Math.round((l.at - l.start) / 60000))) : 0 });
/** The sets that were not done, as a workout for another day. */
export function restOf(l: Lift): Session {
  const items = l.moves.flatMap(({ id, reps, rest, log }): Item[] => { const sets = log.filter((s) => !s).length; return sets ? [{ id, sets, reps, rest }] : []; });
  return { muscles: MUSCLES.filter((m) => items.some((i) => getExercise(i.id)!.main === m)), items };
}
/** The hardest weight used: the heaviest, or the least help. */
export const best = (m: Move) => { const kg = setsOf(m).map((s) => s[0]); return helps(m.id) ? Math.min(...kg) : Math.max(...kg); };

export const newLift = (date: string, session: Session, now: number, live: boolean): Lift =>
  ({ kind: "lift", id: `lift-${date}`, date, at: now, done: false, start: live ? now : 0, minutes: 0, moves: session.items.map(asMove) });
export const asMove = (i: Item): Move => ({ ...i, log: Array(i.sets).fill(null) });

export function entries(log: Log): (Lift | Cardio)[] {
  return Object.values(log).flatMap((m) => Object.values(m.entries)).filter((e): e is Lift | Cardio => e.kind === "lift" || e.kind === "cardio").sort((a, b) => (a.date === b.date ? a.at - b.at : a.date < b.date ? -1 : 1));
}
export const liftOn = (log: Log, date: string): Lift | null => { const e = log[date.slice(0, 7)]?.entries[`lift-${date}`]; return e?.kind === "lift" ? e : null; };
export const skippedOn = (log: Log, date: string) => log[date.slice(0, 7)]?.entries[`missed-${date}`]?.kind === "missed";
export const cardioOn = (log: Log, date: string) => entries(log).filter((e): e is Cardio => e.kind === "cardio" && e.date === date);

export type Last = { date: string; move: Move };
/** The last few times this exercise was done before a date, newest first. */
export function lastTimes(log: Log, id: string, before: string, most = 3): Last[] {
  const out: Last[] = [];
  for (const e of entries(log).reverse()) if (e.kind === "lift" && e.date < before) {
    const move = e.moves.find((m) => m.id === id && setsOf(m).length);
    if (move && out.push({ date: e.date, move }) >= most) break;
  }
  return out;
}
export const lastTime = (log: Log, id: string, before: string): Last | null => lastTimes(log, id, before, 1)[0] ?? null;

/** "20 kg: 12, 12, 10 reps" for one weight, "37.5 kg × 12, 40 kg × 10" when it changed. */
export function doneText(m: Move, unit: Unit): string {
  const e = getExercise(m.id)!, sets = setsOf(m), help = helps(m.id) ? " help" : "";
  const word = e.hold ? "seconds" : "reps", kg = (n: number) => (n ? `${weightText(n, unit)}${help}` : help ? "no help" : "no weight");
  if (sets.some((s) => s[0] !== sets[0][0])) return sets.map((s) => `${kg(s[0])} × ${s[1]}${e.hold ? " seconds" : ""}`.replaceAll(" ", "\u00a0")).join(", ");
  return `${sets[0]?.[0] ? `${kg(sets[0][0])}: ` : ""}${sets.map((s) => s[1]).join(", ")} ${sets.length === 1 && sets[0][1] === 1 ? word.slice(0, -1) : word}`;
}

/** The smallest sensible change in weight, in the person's unit. */
export function stepFor(e: Exercise, weight: number, unit: Unit): number {
  const tool = toolOf(e);
  if (tool === "dumbbell") return unit === "kg" ? (weight < 10 ? 1 : 2.5) : weight < 20 ? 2.5 : 5;
  if (tool === "barbell" || tool === "body") return unit === "kg" ? 2.5 : 5;
  return unit === "kg" ? (weight < 40 ? 2.5 : 5) : weight < 90 ? 5 : 10;
}

export type Range = [low: number, high: number];
/** Going up in weight each set, read from what was lifted. Holds always keep one range. */
export function climbs(m: Move): boolean {
  const kg = setsOf(m).map((s) => (helps(m.id) ? -s[0] : s[0]));
  return !getExercise(m.id)!.hold && kg.length > 1 && kg.at(-1)! > kg[0] && kg.every((n, i) => !i || n >= kg[i - 1]);
}
/** The reps to land in for each set. Going up from an 8 to 12 plan gives 10 to 12, 8 to 10, 6 to 8. Never under 6, unless someone chose that. */
export function rangesFor([low, high]: Range, count: number, climb: boolean): Range[] {
  const half = Math.max(1, Math.round((high - low) / 2)), least = Math.min(REPS[0], low);
  return Array.from({ length: count }, (_, i): Range => {
    if (!climb || count < 2) return [low, high];
    const top = Math.min(high, Math.max(least + 1, Math.round(high - ((high - low) * i) / (count - 1))));
    return [Math.min(top, Math.max(least, top - half)), top];
  });
}

/** Numbers to tap for a set: 6 to 15, or wider when someone set their own target outside that. Holds go in fives. */
export function choicesFor([low, high]: Range, hold = false): number[] {
  if (!hold && low <= REPS[1] && high <= 25) { const from = Math.min(REPS[0], low); return Array.from({ length: Math.max(REPS[1], high) - from + 1 }, (_, i) => from + i); }
  const step = hold || high - low > 15 ? 5 : 1, from = Math.max(step, Math.floor(low / step) * step - 2 * step), to = Math.ceil(high / step) * step + step;
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
}

const words = (list: (string | number)[]) => new Intl.ListFormat("en-GB").format(list.map(String));
/** "today" is what to lift, "why" is the reason. kg holds a weight for each set. "up" is true when it is time for more. */
export type Advice = { today: string; why: string; kg: number[]; up: boolean; climb: boolean };
/**
 * Compares the last workout with the range for each set. Every set goes up together, and only once all of them
 * reached the top. A set far below its range, or below it three times in a row, gets a little lighter.
 */
export function advise(item: Item, history: Last[], unit: Unit): Advice | null {
  if (!history.length) return null;
  const e = getExercise(item.id)!, help = helps(item.id), last = history[0].move, climb = climbs(last);
  const word = e.hold ? "seconds" : "reps", each = e.side ? " each side" : "";
  const ranges = (m: Move) => rangesFor(item.reps, m.log.length, climbs(m));
  const reach = ranges(last), did = last.log.flatMap((s, i) => (s ? [{ i, kg: s[0], reps: s[1], low: reach[i][0], high: reach[i][1] }] : []));
  const sets = (list: { i: number }[]) => `${list.length === 1 ? "set" : "sets"} ${words(list.map((s) => s.i + 1))}`, start = (s: string) => s[0].toUpperCase() + s.slice(1);

  const short = did.filter((s) => s.reps < s.low), far = short.filter((s) => s.reps <= s.low * 0.6);
  const stuck = history.length < 3 ? [] : short.filter((s) => history.slice(0, 3).every(({ move }) => {
    const x = move.log[s.i];
    return x && x[1] < ranges(move)[s.i][0] && (help ? x[0] >= s.kg : x[0] <= s.kg);
  }));
  const lighter = did.filter((s) => far.includes(s) || stuck.includes(s));
  const under = did.filter((s) => s.reps < s.high), all = !under.length && did.length === last.log.length;

  /** One step harder (1) or easier (-1), never below nothing. */
  const move = (kg: number, way: 1 | -1) => {
    const now = fromKg(kg, unit), next = now + stepFor(e, now, unit) * way * (help ? -1 : 1);
    return next > 0 || (next === 0 && help) ? toKg(Math.round(next * 100) / 100, unit) : kg;
  };
  const weighted = did.some((s) => s.kg > 0), more = all && weighted && did.some((s) => move(s.kg, 1) !== s.kg);
  const planned = did.map((s) => (more ? move(s.kg, 1) : lighter.includes(s) ? move(s.kg, -1) : s.kg)), less = planned.some((kg, n) => !more && kg !== did[n].kg);
  // A set that was not done takes the weight of the one before it.
  const kg = last.log.map((_, i) => planned[Math.max(0, did.findLastIndex((s) => s.i <= i))]);

  const shown = kg.map((n) => fromKg(n, unit)), tail = help ? " of help" : "";
  const today = !weighted ? `Today: aim for ${item.reps[0]} to ${item.reps[1]} ${word}${each}`
    : shown.every((n) => n === shown[0]) ? `Today: ${shown[0]} ${unit}${tail}${kg.length > 1 ? " in every set" : ""}` : `Today: ${words(shown)} ${unit}${tail}`;
  const keep = weighted ? `Keep the same ${climb ? "weights" : "weight"} and ` : "", aim = (s: string) => (keep ? keep + s : start(s));
  const same = (list: typeof did, key: "low" | "high") => list.every((s) => s[key] === list[0][key]);
  const why = all
    ? `You reached the top of the range in every set. ${more ? (help ? "Use a little less help." : "Go up a little on every set.") : weighted ? "Try it without the machine’s help." : `Try a few more ${word}, or a harder version.`}`
    : less ? `${start(sets(lighter))} ${lighter.length === 1 ? "was" : "were"} ${lighter.every((s) => far.includes(s)) ? "far below" : "below"} the range${lighter.every((s) => stuck.includes(s)) ? " three workouts in a row" : ""}. ${help ? "Use a little more help" : "Go a little lighter"} there, then build back up.`
    : short.length ? `${start(sets(short))} ${short.length === 1 ? "was" : "were"} below the range. ${aim(same(short, "low") ? `get back to at least ${short[0].low} ${word}${each} there.` : "get back into the range there.")}`
    : did.length < last.log.length ? `You did ${did.length} of ${last.log.length} sets last time. ${aim("finish every set.")}`
    : `Good work, every set is in its range. ${aim(same(under, "high") ? `aim for ${under[0].high} ${word}${each} on ${under.length === did.length && did.length > 1 ? "every set" : sets(under)}.` : `try for a rep or two more on ${sets(under)}.`)}`;
  return { today, why, kg, up: all, climb };
}

/** Exercises that went better than the time before: more weight, or less help. */
export const heavier = (log: Log, l: Lift) => l.moves.filter((m) => {
  if (!setsOf(m).length) return false;
  const last = lastTime(log, m.id, l.date);
  return !!last && (helps(m.id) ? best(m) < best(last.move) : best(m) > best(last.move));
});

/* Saving */
const number = (n: unknown, low: number, high: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= low && n <= high;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;
function cleanEntry(id: string, month: string, v: unknown): Entry | null {
  const e = v as (Record<string, unknown> & { log?: unknown }) | null;
  if (!e || typeof e !== "object" || e.id !== id || !number(e.at, 0, 1e14)) return null;
  if (e.kind === "gone") return { kind: "gone", id, at: e.at };
  if (typeof e.date !== "string" || !DATE.test(e.date) || !e.date.startsWith(month)) return null;
  if (e.kind === "missed") return id === `missed-${e.date}` ? { kind: "missed", id, date: e.date, at: e.at } : null;
  if (e.kind === "cardio") return typeof e.activity === "string" && Object.hasOwn(ACTIVITIES, e.activity) && number(e.minutes, 1, 1440)
    ? { kind: "cardio", id, date: e.date, at: e.at, activity: e.activity as Activity, minutes: e.minutes, km: number(e.km, 0, 1000) ? e.km : 0 } : null;
  if (e.kind !== "lift" || id !== `lift-${e.date}` || !Array.isArray(e.moves)) return null;
  const moves = (e.moves as Partial<Move>[]).filter((m) => m && typeof m.id === "string" && getExercise(m.id) && Array.isArray(m.log) && m.log.length <= 20 && Array.isArray(m.reps) && number(m.reps[0], 1, 300) && number(m.reps[1], 1, 300) && number(m.rest, 0, 600))
    .slice(0, 20).map((m): Move => ({ id: m.id!, sets: m.log!.length, reps: [m.reps![0], m.reps![1]], rest: m.rest!, log: m.log!.map((s) => (Array.isArray(s) && number(s[0], 0, 1000) && number(s[1], 1, 1000) ? [s[0], s[1]] : null)) }));
  return { kind: "lift", id, date: e.date, at: e.at, done: e.done === true, start: number(e.start, 0, 1e14) ? e.start : 0, minutes: number(e.minutes, 0, 1440) ? e.minutes : 0, moves };
}
export function cleanMonth(name: string, saved: unknown): Month | null {
  const m = saved as Partial<Month> | null;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(name) || !m || m.version !== 1 || !m.entries || typeof m.entries !== "object") return null;
  const out: Record<string, Entry> = {};
  for (const [id, v] of Object.entries(m.entries)) { const e = /^[a-z0-9-]{4,40}$/.test(id) ? cleanEntry(id, name, v) : null; if (e) out[id] = e; }
  return Object.keys(out).length ? { version: 1, entries: out } : null;
}
export function cleanLog(saved: unknown): Log {
  const out: Log = {};
  if (saved && typeof saved === "object") for (const [name, v] of Object.entries(saved)) { const m = cleanMonth(name, v); if (m) out[name] = m; }
  return out;
}
/** Everything from both, and the newest version of anything in both. */
export function joinMonths<T extends { at: number }>(a: { version: 1; entries: Record<string, T> }, b: { version: 1; entries: Record<string, T> }): { version: 1; entries: Record<string, T> } {
  const out = { ...a.entries };
  for (const [id, e] of Object.entries(b.entries)) if (!out[id] || e.at > out[id].at) out[id] = e;
  return { version: 1, entries: out };
}
export function joinLogs(a: Log, b: Log): Log {
  const out = { ...a };
  for (const [name, m] of Object.entries(b)) out[name] = out[name] ? joinMonths(out[name], m) : m;
  return out;
}

export function loadLog(): Log { try { return cleanLog(read(KEYS.log)); } catch { return {}; } }
export const saveLog = (log: Log) => write(KEYS.log, log);
/** Reads the newest log first, so another tab's changes are kept. */
export function saveEntry(entry: Entry, date: string): { log: Log; ok: boolean } {
  const name = date.slice(0, 7), log = loadLog();
  const next: Log = { ...log, [name]: { version: 1, entries: { ...log[name]?.entries, [entry.id]: entry } } };
  return { log: next, ok: saveLog(next) };
}

/** Earlier workouts for the demo, getting a little heavier over the weeks, with a day missed now and then. */
export function sampleLog(plan: WorkoutPlan, today: Date, strength: number, half = false, weeks = 1): Log {
  let log: Log = {};
  const base: Record<Tool, number> = { barbell: 40, machine: 40, cable: 20, dumbbell: 12.5, body: 0 };
  const ago = (d: Date) => Math.round((weekOf(today)[0].getTime() - weekOf(d)[0].getTime()) / 6048e5);
  const earlier = Array.from({ length: weeks }, (_, i) => weekOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7 * (weeks - i))).filter((d) => sessionOn(plan, d)).slice(0, (weeks - i) % 3 === 0 ? -1 : undefined)).flat();
  // This week's workouts are done too, except the latest one, which was missed or left half done.
  const thisWeek = weekOf(today).filter((d) => dateKey(d) < dateKey(today) && sessionOn(plan, d)), latest = thisWeek.at(-1);
  for (const d of [...earlier, ...(half ? thisWeek : thisWeek.slice(0, -1))]) {
    const s = sessionOn(plan, d);
    if (!s) continue;
    const date = dateKey(d);
    const l = newLift(date, s, d.getTime(), false);
    l.done = true; l.minutes = plan.setup.minutes - 4;
    l.moves = l.moves.map((m, i) => {
      const e = getExercise(m.id)!, tool = toolOf(e), about = base[tool] * strength * (e.big ? 1 : 0.5), kg = tool === "body" ? 0 : Math.max(1, round(about, tool === "dumbbell" && about < 10 ? 1 : 2.5));
      // Some go up each set and some do not, some are ready for more and some are not.
      const step = stepFor(e, kg, "kg"), climb = i % 4 < 2 && kg > step && !e.hold && !helps(m.id), ranges = rangesFor(m.reps, m.log.length, climb);
      const steps = Math.floor((Math.max(1, ago(d)) - 1 + (i % 2)) / 2), less = kg ? 0 : steps * (e.hold ? 5 : 1);
      const then = !kg ? 0 : helps(m.id) ? kg + steps * step : Math.max(climb ? step * 2 : Math.min(step, kg), kg - steps * step);
      return { ...m, log: m.log.map((_, n): SetDone => [climb ? then + (n - 1) * step : then, Math.max(1, (i % 2 || n < m.log.length - 1 ? ranges[n][1] : ranges[n][0]) - less)]) };
    });
    if (d === latest) { l.done = false; l.minutes = 0; l.moves = l.moves.map((m, i) => (i < l.moves.length / 2 ? m : asMove(m))); }
    log = joinLogs(log, { [date.slice(0, 7)]: { version: 1, entries: { [l.id]: l } } });
  }
  return log;
}
