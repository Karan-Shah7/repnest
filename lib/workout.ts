// Builds a weekly workout plan, builds a workout for any muscles, and finds swaps. No page code here.
import { EXERCISES, type Exercise, type Level, MUSCLES, MUSCLE_NAME, type Muscle, type Place, TOOLS, type Tool, canDo, getExercise, toolOf } from "./exercises.ts";
import type { Goal } from "./calculator.ts";
import { KEYS, read, write } from "./store.ts";

/** What someone likes to train with at a gym: a bit of everything, machines and cables, or free weights. */
export type Prefer = "mix" | "guided" | "free";
export type Setup = { prefer: Prefer; level: Level; place: Place; days: number[]; minutes: number; goal: Goal };
/** One exercise in a workout. Rest is in seconds. */
export type Item = { id: string; sets: number; reps: [number, number]; rest: number };
export type Session = { muscles: Muscle[]; items: Item[] };
export type WorkoutPlan = {
  version: 1; seed: number; setup: Setup;
  /** What repeats every week, Monday first. null is a rest day. */
  week: (Session | null)[];
  /** Changes to single dates, such as "2026-12-22". */
  dates: Record<string, Session | null>;
  /** The date this plan was made. Days up to then never count as missed. */
  since?: string;
  /** What was decided about a missed date: "left", or the date it moved to. */
  missed?: Record<string, string>;
};

export const MINUTES = [30, 45, 60, 75] as const;
export const SETS = [1, 8] as const;
export const REST = [15, 300] as const;

const UPPER: Muscle[] = ["chest", "back", "shoulders", "biceps", "triceps"];
const LOWER: Muscle[] = ["quads", "hamstrings", "glutes", "calves", "core"];
const PUSH: Muscle[] = ["chest", "shoulders", "triceps"], PULL: Muscle[] = ["back", "biceps", "core"], LEGS: Muscle[] = ["quads", "hamstrings", "glutes", "calves"];
const FULL: Muscle[] = [...MUSCLES], LIGHT: Muscle[] = ["core"];

/** Which muscles to train on each chosen day. Every muscle is trained twice a week wherever the days allow it. */
export function splitFor(days: number[]): Muscle[][] {
  const next = days.some((d) => days.includes((d + 1) % 7)) && days.length > 1;
  switch (days.length) {
    case 0: return [];
    case 1: return [FULL];
    case 2: return next ? [UPPER, LOWER] : [FULL, FULL];
    case 3: return next ? [PUSH, PULL, LEGS] : [FULL, FULL, FULL];
    case 4: return [UPPER, LOWER, UPPER, LOWER];
    case 5: return [UPPER, LOWER, PUSH, PULL, LEGS];
    case 6: return [PUSH, PULL, LEGS, PUSH, PULL, LEGS];
    default: return [PUSH, PULL, LEGS, PUSH, PULL, LEGS, LIGHT];
  }
}

const same = (a: Muscle[], b: Muscle[]) => a.length === b.length && a.every((m) => b.includes(m));
const list = (parts: string[]) => (parts.length < 3 ? parts.join(" and ") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);
export function sessionName(muscles: Muscle[]) {
  if (same(muscles, FULL)) return "Full body";
  if (same(muscles, UPPER)) return "Upper body";
  if (same(muscles, LOWER)) return "Legs and core";
  if (muscles.length > 6 && UPPER.some((m) => muscles.includes(m)) && LEGS.some((m) => muscles.includes(m))) return "Full body";
  const legs = LEGS.every((m) => muscles.includes(m));
  const names = MUSCLES.filter((m) => muscles.includes(m) && !(legs && LEGS.includes(m))).map((m) => MUSCLE_NAME[m].toLowerCase());
  const text = list(legs ? ["legs", ...names] : names);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** How much training each muscle should get compared with the others. */
const WANT: Record<Muscle, number> = { chest: 1, back: 1, quads: 1, hamstrings: 0.8, glutes: 0.7, shoulders: 0.7, biceps: 0.45, triceps: 0.45, core: 0.45, calves: 0.35 };
const REST_FOR: Record<Level, [big: number, small: number]> = { 1: [90, 60], 2: [120, 75], 3: [150, 90] };

/** The same words always give the same number from 0 to 1, so a plan can be built again exactly. */
function chance(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Pulls towards the equipment someone likes, and away from using the same thing all session. */
function taste(e: Exercise, setup: Setup, chosen: Exercise[]) {
  if (setup.place !== "gym") return 0;
  const tool = toolOf(e), liked = setup.prefer === "guided" ? ["machine", "cable"] : setup.prefer === "free" ? ["barbell", "dumbbell"] : [];
  const homeStyle = (e.kit === "none" && e.main !== "core") || /floor|squeeze/i.test(e.name);
  return (liked.includes(tool) ? 6 : 0) - (homeStyle ? 5 : 0) - chosen.filter((x) => toolOf(x) === tool).length * 1.5;
}

const seconds = (item: Item) => {
  const e = getExercise(item.id)!;
  const work = (e.hold ? (item.reps[0] + item.reps[1]) / 2 : ((item.reps[0] + item.reps[1]) / 2) * 3.5) * (e.side ? 2 : 1);
  return item.sets * work + (item.sets - 1) * item.rest + 75; // 75 seconds to get to the next exercise and set up.
};
/** A fair guess, with five minutes to warm up. */
export const minutesOf = (s: Session) => Math.round(5 + s.items.reduce((sum, i) => sum + seconds(i), 0) / 60);

export function itemFor(e: Exercise, setup: Pick<Setup, "level" | "goal">): Item {
  // Growing muscle takes more weekly sets, so people with that goal get one more on the big lifts.
  const extra = e.big && setup.level > 1 && (setup.goal === "build" || setup.level === 3) ? 1 : 0;
  return { id: e.id, sets: (e.big || setup.level > 1 ? 3 : 2) + extra, reps: [...e.reps], rest: REST_FOR[setup.level][e.big ? 0 : 1] };
}

/** Sets for each muscle. A muscle that only helps counts half. */
export function setsByMuscle(sessions: (Session | null)[]) {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const s of sessions) for (const i of s?.items ?? []) {
    const e = getExercise(i.id);
    if (!e) continue;
    out[e.main] += i.sets;
    for (const m of e.also) out[m] += i.sets / 2;
  }
  return out;
}

/** Big lifts first while people are fresh, then smaller ones, then core. */
const order = (item: Item) => { const e = getExercise(item.id)!; return (e.main === "core" ? 100 : e.big ? 0 : 50) - WANT[e.main] * 10; };

export function buildSession(setup: Setup, muscles: Muscle[], seed: number, others: (Session | null)[] = []): Session {
  const picked = MUSCLES.filter((m) => muscles.includes(m));
  const usedThisWeek = new Map<string, number>();
  for (const s of others) for (const i of s?.items ?? []) usedThisWeek.set(i.id, (usedThisWeek.get(i.id) ?? 0) + 1);
  const earlier = setsByMuscle(others), before = new Set(others.flatMap((s) => s?.items.map((i) => getExercise(i.id)?.main) ?? []));
  // More than about 8 hard sets for one muscle in one day adds little, unless the day is only for that muscle.
  const mostSets = picked.length <= 2 ? 11 : 8;
  // Someone training all seven days gets one short, light day.
  const light = same(picked, LIGHT) && setup.days.length === 7, limit = light ? 25 : setup.minutes;
  // Short on time: fewer sets of each exercise, so more muscles get a turn.
  const setsEach = light ? 2 : setup.minutes >= 60 || picked.length <= 2 ? 4 : setup.minutes >= 45 || picked.length <= 3 ? 3 : 2;
  const most = picked.length <= 2 ? 4 : picked.length <= 4 ? 3 : 2;
  const pool = EXERCISES.filter((e) => picked.includes(e.main) && canDo(e, setup.place, setup.level));
  const items: Item[] = [], chosen: Exercise[] = [];

  const full = new Set<Muscle>();
  while (full.size < picked.length) {
    const now = setsByMuscle([{ muscles: picked, items }]);
    const open = picked.filter((m) => !full.has(m));
    // The muscle furthest behind goes next. Sets from other days count a little, so the week evens out.
    const next = open.reduce((a, b) => ((now[b] + earlier[b] * 0.3) / WANT[b] < (now[a] + earlier[a] * 0.3) / WANT[a] ? b : a));
    // Nothing gets a second exercise while another muscle has none this week, or one that matters as much has none today.
    const has = (m: Muscle) => chosen.some((e) => e.main === m);
    const muscle = has(next) ? open.find((m) => !has(m) && (!before.has(m) || WANT[m] >= WANT[next])) ?? next : next;
    const mine = chosen.filter((e) => e.main === muscle);
    const score = (e: Exercise) =>
      (e.big && !mine.some((x) => x.big) ? 4 : 0) + (e.kit === setup.place || muscle === "core" || (setup.place === "gym" && toolOf(e) === "dumbbell") ? 2.5 : 0) + (e.level === setup.level ? 0.6 : 0)
      - (usedThisWeek.get(e.id) ?? 0) * 3 + taste(e, setup, chosen) + chance(`${seed}:${e.id}`) * 2.5;
    const best = pool.filter((e) => e.main === muscle && !chosen.some((x) => x.id === e.id || x.move === e.move)).sort((a, b) => score(b) - score(a))[0];
    if (!best || mine.length >= most || now[muscle] >= mostSets) { full.add(muscle); continue; }
    const item = itemFor(best, setup);
    item.sets = Math.min(item.sets, setsEach);
    const fits = () => minutesOf({ muscles: picked, items: [...items, item] }) <= limit;
    while (!fits() && item.sets > 2) item.sets--;
    if (!fits() && items.length > 0) { full.add(muscle); continue; }
    items.push(item);
    chosen.push(best);
  }
  return { muscles: picked, items: items.sort((a, b) => order(a) - order(b)) };
}

export function newWorkoutPlan(setup: Setup, seed = 1): WorkoutPlan {
  const days = [...setup.days].sort((a, b) => a - b), split = splitFor(days);
  const week: (Session | null)[] = Array(7).fill(null);
  days.forEach((d, i) => { week[d] = buildSession(setup, split[i], seed * 100 + i, week); });
  return { version: 1, seed, setup: { ...setup, days }, week, dates: {} };
}

/** Other exercises for the same muscle, closest movement first. */
export function swapsForExercise(setup: Setup, session: Session, id: string): Exercise[] {
  const now = getExercise(id);
  if (!now) return [];
  const taken = new Set(session.items.map((i) => i.id));
  const near = (e: Exercise) => (e.move === now.move ? 4 : 0) + (e.big === now.big ? 2 : 0) + (e.kit === setup.place ? 1 : 0) + e.also.filter((m) => now.also.includes(m)).length * 0.3;
  return EXERCISES.filter((e) => e.main === now.main && !taken.has(e.id) && canDo(e, setup.place, setup.level)).sort((a, b) => near(b) - near(a));
}

/** Movements close enough to stand in for each other when there is no exact match. */
const CLOSE: Record<string, string> = { "leg press": "squat", "squeeze press": "flat press", step: "lunge" };
/** The same movement with other equipment, one for each kind, best match first. */
export function otherWays(setup: Setup, session: Session, id: string): { tool: Tool; e: Exercise }[] {
  const now = getExercise(id);
  if (!now) return [];
  const same = swapsForExercise(setup, session, id).filter((e) => e.move === now.move || e.move === CLOSE[now.move]);
  return TOOLS.filter((tool) => tool !== toolOf(now)).flatMap((tool) => { const e = same.find((x) => toolOf(x) === tool); return e ? [{ tool, e }] : []; });
}
/** For the library: the same movement with other equipment, for anyone. When there is none, others for the same muscle. */
export function waysToDo(id: string): { exact: boolean; list: Exercise[] } {
  const now = getExercise(id)!, kind = (e: Exercise) => CLOSE[e.move] ?? e.move;
  const near = (e: Exercise) => (e.move === now.move ? 4 : 0) + (e.big === now.big ? 2 : 0) + e.also.filter((m) => now.also.includes(m)).length * 0.3 - e.level * 0.1;
  const others = EXERCISES.filter((e) => e.id !== id && e.main === now.main).sort((a, b) => near(b) - near(a)), same = others.filter((e) => kind(e) === kind(now) && toolOf(e) !== toolOf(now));
  const list = same.length ? same : others.filter((e) => e.big === now.big);
  return { exact: same.length > 0, list: TOOLS.flatMap((tool) => list.find((e) => toolOf(e) === tool) ?? []) };
}
/** Puts another exercise in the same place, keeping the sets and rest someone chose. */
export const replaceWith = (session: Session, id: string, e: Exercise, setup: Setup): Session =>
  ({ ...session, items: session.items.map((i) => (i.id === id ? { ...itemFor(e, setup), sets: i.sets, rest: i.rest } : i)) });

const say = (n: number) => (n % 60 === 0 ? `${n / 60} min` : n > 60 ? `${Math.floor(n / 60)} min ${n % 60} sec` : `${n} sec`);
export const restText = say;
/** "3 sets of 8 to 12", "2 sets of 20 to 45 seconds each side". */
export function setsText({ id, sets, reps }: Item) {
  const e = getExercise(id);
  return `${sets} ${sets === 1 ? "set" : "sets"} of ${reps[0] === reps[1] ? reps[0] : `${reps[0]} to ${reps[1]}`}${e?.hold ? " seconds" : ""}${e?.side ? " each side" : ""}`;
}

/* Dates. A week starts on Monday, in the person's own time zone. */
export const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const weekdayOf = (d: Date) => (d.getDay() + 6) % 7;
export const weekOf = (d: Date) => Array.from({ length: 7 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekdayOf(d) + i));
export const sessionOn = (plan: WorkoutPlan, d: Date): Session | null => { const own = plan.dates[dateKey(d)]; return own === undefined ? plan.week[weekdayOf(d)] : own; };

/** Changes one date only. Dates more than two weeks old are dropped. */
export function setDate(plan: WorkoutPlan, d: Date, session: Session | null, today = d): WorkoutPlan {
  const oldest = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 14));
  const dates = Object.fromEntries(Object.entries({ ...plan.dates, [dateKey(d)]: session }).filter(([key]) => key >= oldest));
  return { ...plan, dates };
}
/** Changes the workout where it lives: every week, or only that date when the date was already changed. */
export const editSession = (plan: WorkoutPlan, d: Date, session: Session): WorkoutPlan =>
  plan.dates[dateKey(d)] !== undefined ? setDate(plan, d, session) : { ...plan, week: plan.week.map((s, i) => (i === weekdayOf(d) ? session : s)) };

/** Back to what repeats every week. */
export function clearDate(plan: WorkoutPlan, d: Date): WorkoutPlan { const dates = { ...plan.dates }; delete dates[dateKey(d)]; return { ...plan, dates }; }

const covers = (a: Muscle[], b: Muscle[]) => b.filter((m) => a.includes(m)).length;
/** A later day this week that already trains what the person wants to do now, so the two can switch places. */
export function dayToSwitch(plan: WorkoutPlan, d: Date, wanted: Muscle[]): Date | null {
  const now = sessionOn(plan, d);
  if (!now || !wanted.length) return null;
  const later = weekOf(d).filter((x) => x > d && dateKey(x) !== dateKey(d));
  const fit = (x: Date) => { const s = sessionOn(plan, x); return s ? covers(s.muscles, wanted) / new Set([...s.muscles, ...wanted]).size : 0; };
  const best = later.sort((a, b) => fit(b) - fit(a))[0];
  const here = covers(now.muscles, wanted) / new Set([...now.muscles, ...wanted]).size;
  return best && fit(best) >= 0.5 && fit(best) > here ? best : null;
}
/** A workout for the muscles someone picked for one date, different from the rest of that week. */
export function pickFor(plan: WorkoutPlan, d: Date, muscles: Muscle[], goal: Goal = plan.setup.goal): Session {
  const others = weekOf(d).filter((x) => dateKey(x) !== dateKey(d)).map((x) => sessionOn(plan, x));
  return buildSession({ ...plan.setup, goal }, muscles, plan.seed * 1000 + d.getDate(), others);
}
/** Trains the picked muscles on this date and moves this date's workout to the later one. */
export function switchDays(plan: WorkoutPlan, d: Date, later: Date, muscles: Muscle[], goal?: Goal): WorkoutPlan {
  const now = sessionOn(plan, d), then = sessionOn(plan, later), from = movedFrom(plan, d);
  const session = then && same(then.muscles, muscles) ? then : pickFor(setDate(plan, later, null), d, muscles, goal);
  const next = setDate(setDate(plan, d, session), later, now, d);
  return from ? decide(next, from, dateKey(later)) : next;
}
export function addExercise(session: Session, e: Exercise, setup: Setup): Session {
  return { muscles: MUSCLES.filter((m) => m === e.main || session.muscles.includes(m)), items: [...session.items, itemFor(e, setup)] };
}
export function removeExercise(session: Session, id: string): Session {
  const items = session.items.filter((i) => i.id !== id), main = getExercise(id)?.main;
  const muscles = session.muscles.filter((m) => m !== main || items.some((i) => getExercise(i.id)?.main === m));
  return { muscles: muscles.length ? muscles : session.muscles, items };
}
/** Muscles picked for a day that the plan also trained the day before. Core and calves recover quickly. */
export function trainedDayBefore(plan: WorkoutPlan, d: Date, wanted: Muscle[]): Muscle[] {
  const before = sessionOn(plan, new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  const main = new Set(before?.items.map((i) => getExercise(i.id)?.main));
  return wanted.filter((m) => main.has(m) && m !== "core" && m !== "calves");
}

/** Muscles that this date shares with the day before or after it. */
function clash(plan: WorkoutPlan, d: Date): Muscle[] {
  const after = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const found = [...trainedDayBefore(plan, d, sessionOn(plan, d)?.muscles ?? []), ...trainedDayBefore(plan, after, sessionOn(plan, after)?.muscles ?? [])];
  return MUSCLES.filter((m) => found.includes(m));
}
/** Muscles that would be trained two days running if this date's workout moved to the later one. */
export const crowded = (plan: WorkoutPlan, d: Date, later: Date, muscles: Muscle[]): Muscle[] => clash(switchDays(plan, d, later, muscles), later);

/* Missed workouts. "done" tells whether a date has a logged workout. */
type Done = (date: string) => boolean;
const planned = (plan: WorkoutPlan, d: Date) => !!sessionOn(plan, d)?.items.length;
/** Days earlier this week with a workout that was not logged. */
export function missedDays(plan: WorkoutPlan, today: Date, done: Done): Date[] {
  const { since } = plan, now = dateKey(today);
  return since ? weekOf(today).filter((d) => { const key = dateKey(d); return key < now && key > since && planned(plan, d) && !done(key); }) : [];
}
/** The first missed day someone has not decided about yet. */
export const missedToAsk = (plan: WorkoutPlan, today: Date, done: Done): Date | null => missedDays(plan, today, done).find((d) => !plan.missed?.[dateKey(d)]) ?? null;
/** Rest days from today until Sunday. */
export const freeDays = (plan: WorkoutPlan, today: Date, done: Done): Date[] => weekOf(today).filter((d) => dateKey(d) >= dateKey(today) && !planned(plan, d) && !done(dateKey(d)));
/** The plan without missed workouts, so they do not count as training the day before. */
export const asTrained = (plan: WorkoutPlan, today: Date, done: Done): WorkoutPlan => missedDays(plan, today, done).reduce((p, d) => setDate(p, d, null), plan);

function decide(plan: WorkoutPlan, d: Date, what: string | null): WorkoutPlan {
  const oldest = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 14)), { [dateKey(d)]: _, ...rest } = plan.missed ?? {};
  return { ...plan, missed: Object.fromEntries(Object.entries(what ? { ...rest, [dateKey(d)]: what } : rest).filter(([key]) => key >= oldest)) };
}
export const leaveMissed = (plan: WorkoutPlan, d: Date) => decide(plan, d, "left");
export const askAgain = (plan: WorkoutPlan, d: Date) => decide(plan, d, null);
/** Moves a missed workout, or only the sets left over from one that was not finished. */
export const moveMissed = (plan: WorkoutPlan, from: Date, to: Date, left?: Session): WorkoutPlan =>
  decide(left ? setDate(plan, to, left, from) : setDate(setDate(plan, to, sessionOn(plan, from), from), from, null), from, dateKey(to));
/** Muscles trained two days running if a missed workout moves to this date. */
export const moveClash = (plan: WorkoutPlan, from: Date, to: Date, today: Date, done: Done, left?: Session): Muscle[] => clash(asTrained(moveMissed(plan, from, to, left), today, done), to);

const toDate = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
export function movedTo(plan: WorkoutPlan, d: Date): Date | null { const to = plan.missed?.[dateKey(d)]; return to && to !== "left" ? toDate(to) : null; }
export function movedFrom(plan: WorkoutPlan, d: Date): Date | null { const from = Object.entries(plan.missed ?? {}).find(([, to]) => to === dateKey(d)); return from && planned(plan, d) ? toDate(from[0]) : null; }
/** Takes a moved workout back to the day it was missed, so another day can be chosen. */
export function moveBack(plan: WorkoutPlan, from: Date): WorkoutPlan {
  const to = movedTo(plan, from);
  if (!to) return plan;
  const session = sessionOn(plan, to), empty = plan.week[weekdayOf(to)] ? setDate(plan, to, null) : clearDate(plan, to);
  if (planned(plan, from)) return decide(empty, from, null); // Only the leftover sets had moved.
  return decide(JSON.stringify(session) === JSON.stringify(plan.week[weekdayOf(from)]) ? clearDate(empty, from) : setDate(empty, from, session), from, null);
}
/** A week with other exercises. Earlier days, moved workouts and what was decided about them stay. */
export function freshWeek(plan: WorkoutPlan, setup: Setup, today: Date): WorkoutPlan {
  const { since, missed } = plan, moved = new Set(Object.values(missed ?? {}));
  const dates = Object.fromEntries(Object.entries(plan.dates).filter(([key]) => key < dateKey(today) || moved.has(key)));
  return { ...newWorkoutPlan(setup, plan.seed + 1), dates, ...(since && { since }), ...(missed && { missed }) };
}
/**
 * Which days need training food this week. A day that has passed keeps the food it had, so a missed
 * workout that moves away changes only the days still to come.
 */
export const trainingWeek = (plan: WorkoutPlan, today: Date): boolean[] =>
  weekOf(today).map((d, i) => planned(plan, d) || (dateKey(d) < dateKey(today) && !!plan.week[i]?.items.length));

/* Saving */
const whole = (n: unknown, low: number, high: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= low && n <= high;
function cleanSession(saved: unknown): Session | null {
  const s = saved as Partial<Session> | null;
  if (!s || !Array.isArray(s.muscles) || !Array.isArray(s.items)) return null;
  const seen = new Set<string>();
  const items = s.items.filter((i) => {
    const ok = i && typeof i.id === "string" && getExercise(i.id) && !seen.has(i.id) && whole(i.sets, ...SETS) && Array.isArray(i.reps) && whole(i.reps[0], 1, 300) && whole(i.reps[1], i.reps[0], 300) && whole(i.rest, ...REST);
    if (ok) seen.add(i.id);
    return ok;
  }).slice(0, 20).map((i): Item => ({ id: i.id, sets: i.sets, reps: [i.reps[0], i.reps[1]], rest: i.rest }));
  const muscles = MUSCLES.filter((m) => s.muscles!.includes(m));
  return muscles.length ? { muscles, items } : null;
}
/** Rebuilds a plan from saved data, dropping anything we do not know. */
export function cleanWorkout(saved: unknown): WorkoutPlan | null {
  const p = saved as Partial<WorkoutPlan> | null, s = p?.setup as Partial<Setup> | undefined;
  if (!p || typeof p !== "object" || p.version !== 1 || !s || !Array.isArray(p.week) || p.week.length !== 7) return null;
  if (!whole(s.level, 1, 3) || !["gym", "dumbbells", "none"].includes(s.place as string) || !MINUTES.includes(s.minutes as 30) || !["lose", "recomp", "maintain", "build"].includes(s.goal as string)) return null;
  if (!Array.isArray(s.days) || !s.days.every((d) => whole(d, 0, 6))) return null;
  const isDate = (k: unknown): k is string => typeof k === "string" && /^\d{4}-\d\d-\d\d$/.test(k);
  const missed = Object.entries(p.missed && typeof p.missed === "object" ? p.missed : {}).filter(([k, v]) => isDate(k) && (v === "left" || isDate(v))).sort().slice(-40);
  const dates = Object.entries(p.dates && typeof p.dates === "object" ? p.dates : {}).filter(([k]) => isDate(k)).sort().slice(-40);
  return {
    version: 1, seed: whole(p.seed, 0, 1e9) ? p.seed : 1,
    setup: { prefer: s.prefer === "guided" || s.prefer === "free" ? s.prefer : "mix", level: s.level as Level, place: s.place!, days: [...new Set(s.days)].sort((a, b) => a - b), minutes: s.minutes!, goal: s.goal! },
    week: p.week.map(cleanSession), dates: Object.fromEntries(dates.map(([k, v]) => [k, cleanSession(v)])),
    ...(isDate(p.since) && { since: p.since }), ...(p.missed && { missed: Object.fromEntries(missed) }),
  };
}
export function loadWorkout(): WorkoutPlan | null { try { return cleanWorkout(read(KEYS.workout)); } catch { return null; } }
export const saveWorkout = (plan: WorkoutPlan) => write(KEYS.workout, plan);
