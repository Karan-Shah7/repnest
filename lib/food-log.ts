// What someone ate, day by day. Each entry keeps its own numbers, so changing a recipe later does not change the past. No page code here.
import { commonMacros, getCommon } from "./common-foods.ts";
import { joinMonths } from "./log.ts";
import { type Day, type Kitchen, type Meal, type Slot, DAYS } from "./plan.ts";
import { type Macros, NONE, add, count, getRecipe, getSide } from "./recipes.ts";
import { KEYS, read, write } from "./store.ts";
import { dateKey, weekOf } from "./workout.ts";

/** Calories, protein, carbs and fat for one unit. */
export type Per = [kcal: number, protein: number, carbs: number, fat: number];
/** A food with a portion that can still be changed. "g" is the weight of one unit, when it is known. */
export type Portion = { name: string; unit: string; n: number; per: Per; g?: number; /** Typed in grams. */ grams?: true; /** The calories are an AI's estimate. */ guess?: true; /** Where it came from: a recipe, "side:roti" or "common:chai". */ ref?: string };
/** "plan" marks food eaten as the diet plan said. "at" is when it last changed, so the newest version wins between devices. */
export type Ate = Portion & { kind: "ate"; id: string; date: string; at: number; slot: Slot; plan?: true };
/** A deleted entry stays as a small marker, so another device does not bring it back. */
export type Gone = { kind: "gone"; id: string; at: number };
/** A planned meal someone did not have. */
export type Skipped = { kind: "skipped"; id: string; date: string; at: number; slot: Slot };
/** "Keep my plan" was chosen when this many calories had been eaten. */
export type Kept = { kind: "kept"; id: string; date: string; at: number; kcal: number };
/** New meals for one date only. The week plan stays as it is. "base" tells whether the planned day is still the one that was changed. */
export type Changed = { kind: "changed"; id: string; date: string; at: number; base: string; meals: Meal[] };
export type Entry = Ate | Gone | Skipped | Kept | Changed;
export type Part = { version: 1; entries: Record<string, Entry> };
/** Parts by name, such as "2026-12-1" for the 1st to the 10th. A whole month could be too big to save as one item in an account. */
export type FoodLog = Record<string, Part>;

export const SLOT_NAME: Record<Slot, string> = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack", pre: "Pre-workout", post: "Post-workout", dinner: "Dinner" };
const ORDER: Slot[] = ["pre", "breakfast", "lunch", "snack", "post", "dinner"];

export const partOf = (date: string) => { const day = Number(date.slice(8)); return `${date.slice(0, 7)}-${day <= 10 ? 1 : day <= 20 ? 2 : 3}`; };
const two = (n: number) => Math.round(n * 100) / 100;
export const asPer = (m: Macros): Per => [two(m.kcal), two(m.protein), two(m.carbs), two(m.fat)];
export const macrosOf = ({ per, n }: Pick<Portion, "per" | "n">): Macros => ({ kcal: per[0] * n, protein: per[1] * n, carbs: per[2] * n, fat: per[3] * n });
export const sumOf = (list: Ate[]) => list.reduce((sum, e) => add(sum, macrosOf(e)), NONE);

/** "2 rotis", "1½ bowls", "0.7 bowl" or "150 g". */
export function portionText({ n, unit, g, grams }: Portion): string {
  if (grams && g) return `${Math.round(n * g)} g`;
  if (Number.isInteger(n * 2)) return count(n, unit);
  return n > 1 ? count(2, unit).replace("2", String(two(n))) : `${two(n)} ${unit}`;
}

export const eatenOn = (log: FoodLog, date: string): Ate[] =>
  Object.values(log[partOf(date)]?.entries ?? {}).filter((e): e is Ate => e.kind === "ate" && e.date === date).sort((a, b) => (a.id < b.id ? -1 : 1));

export const skipId = (date: string, slot: Slot) => `skip-${date}-${slot}`;
export const keepId = (date: string) => `keep-${date}`;
export const changeId = (date: string) => `change-${date}`;
export const skippedOn = (log: FoodLog, date: string): Slot[] => Object.values(log[partOf(date)]?.entries ?? {}).flatMap((e) => (e.kind === "skipped" && e.date === date ? [e.slot] : []));
export const keptOn = (log: FoodLog, date: string) => { const e = log[partOf(date)]?.entries[keepId(date)]; return e?.kind === "kept" ? e.kcal : null; };
export const changeOn = (log: FoodLog, date: string) => { const e = log[partOf(date)]?.entries[changeId(date)]; return e?.kind === "changed" ? e : null; };

/** A short stamp of a planned day. */
export function stamp(day: Day) { let h = 7; for (const c of JSON.stringify(day.meals)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h.toString(36); }
/** The day's meals with the change someone accepted for that date. A change is left out once the plan itself changes, or when a food in it no longer fits. */
export function withChange(k: Kitchen, day: Day, log: FoodLog, date: string): { day: Day; changed: boolean } {
  const change = changeOn(log, date);
  if (!change || change.base !== stamp(day)) return { day, changed: false };
  const fits = change.meals.every((m) => m.items.every(({ id }) => (getRecipe(id) ? k.dishes.some((d) => d.id === id) : !!getSide(id) && k.extras.has(getSide(id)!.id))));
  if (!fits) return { day, changed: false };
  return { day: { ...day, meals: day.meals.map((m) => change.meals.find((c) => c.slot === m.slot) ?? m) }, changed: true };
}
/** Stores new meals for one date on top of any earlier change. */
export function asChange(day: Day, log: FoodLog, date: string, meals: Meal[]): Changed {
  const old = changeOn(log, date), before = old?.base === stamp(day) ? old.meals : [];
  return { kind: "changed", id: changeId(date), date, at: 0, base: stamp(day), meals: [...before.filter((m) => !meals.some((n) => n.slot === m.slot)), ...meals] };
}
/** What puts an entry back as it was, for Undo. */
export const asBefore = (log: FoodLog, date: string, id: string): Entry => log[partOf(date)]?.entries[id] ?? { kind: "gone", id, at: 0 };

/** The meals to show for a day: the planned ones in their order, then any other meal that has food in it. */
export function slotsOn(planned: Slot[], eaten: Ate[]): Slot[] {
  const extra = ORDER.filter((s) => !planned.includes(s) && eaten.some((e) => e.slot === s));
  return [...planned, ...extra];
}
/** True when any of the planned meal was logged, so it is not offered again. */
export const ateMeal = (eaten: Ate[], slot: Slot) => eaten.some((e) => e.plan && e.slot === slot);

/** Foods eaten lately, newest first, each one once and with the portion used last. */
export function recent(log: FoodLog, most = 8): Portion[] {
  const out = new Map<string, Portion>();
  const list = Object.values(log).flatMap((p) => Object.values(p.entries)).filter((e): e is Ate => e.kind === "ate").sort((a, b) => b.at - a.at);
  for (const { name, unit, n, per, g, grams, guess, ref } of list) {
    const key = ref ?? name.toLowerCase();
    if (!out.has(key)) out.set(key, { name, unit, n, per, ...(g && { g }), ...(grams && { grams }), ...(guess && { guess }), ...(ref && { ref }) });
    if (out.size >= most) break;
  }
  return [...out.values()];
}

const start = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Sorts after everything added earlier, because it starts with the time. */
export const newFoodId = (now = Date.now()) => `ate-${now.toString(36).padStart(9, "0")}-${Math.random().toString(36).slice(2, 7).padEnd(5, "0")}`;
/** The foods of a planned meal. The ids stay the same, so tapping twice or on two devices counts once. */
export const fromPlan = (k: Kitchen, meal: Meal, date: string, at = Date.now()): Ate[] => meal.items.map(({ id, n }, i) => {
  const side = getSide(id), recipe = getRecipe(id);
  return { kind: "ate", id: `ate-0-${date}-${meal.slot}-${i}`, date, at, slot: meal.slot, plan: true, name: start(side?.name ?? recipe?.name ?? "Food"), unit: side?.unit ?? recipe?.unit ?? "serving", n, per: asPer(k.per(id)), ref: id };
});
export const fromCommon = (id: string): Portion => { const c = getCommon(id)!; return { name: c.name, unit: c.unit, n: 1, per: asPer(commonMacros(c)), ref: `common:${id}`, ...(c.g && { g: c.g }) }; };
export const artOf = (ref?: string) => (!ref ? undefined : ref.startsWith("common:") ? getCommon(ref.slice(7))?.art : (getRecipe(ref) ?? getSide(ref))?.art) ?? "snack:#a9a9b3";

/** Reads a typed amount. Returns null when it is not a sensible portion. "size" is the grams in one unit when grams were typed. */
export function readAmount(text: string, size = 1): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t) / size;
  return n >= 0.01 && n <= 50 ? Math.round(n * 10000) / 10000 : null;
}

export type Typed = { name: string; kcal: string; protein: string; carbs: string; fat: string };
export type TypedErrors = Partial<Record<keyof Typed, string>>;
/** Checks numbers copied from a packet or a menu. Protein, carbs and fat can be left empty. */
export function readTyped(f: Typed): { food: Portion | null; errors: TypedErrors } {
  const errors: TypedErrors = {}, name = f.name.trim().replace(/\s+/g, " ");
  if (!name) errors.name = "Enter what you ate.";
  else if (name.length > 60) errors.name = "Use 60 letters or fewer.";
  const number = (text: string) => (/^\d+([.,]\d*)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN);
  const kcal = number(f.kcal);
  if (!(kcal >= 0 && kcal <= 5000)) errors.kcal = "Enter the calories, from 0 to 5,000.";
  const [protein, carbs, fat] = (["protein", "carbs", "fat"] as const).map((key) => {
    const n = f[key].trim() ? number(f[key]) : 0;
    if (!(n >= 0 && n <= 500)) errors[key] = "Enter grams, from 0 to 500.";
    return n;
  });
  // A little room, because labels round and fibre counts for less.
  if (!Object.keys(errors).length && protein * 4 + carbs * 4 + fat * 9 > kcal * 1.35 + 40) errors.kcal = "The protein, carbs and fat add up to more calories than this. Check the numbers.";
  return { food: Object.keys(errors).length ? null : { name, unit: "serving", n: 1, per: [two(kcal), two(protein), two(carbs), two(fat)] }, errors };
}

/* Saving */
const within = (n: unknown, low: number, high: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= low && n <= high;
const text = (s: unknown, most: number): s is string => typeof s === "string" && s.trim().length > 0 && s.length <= most;
function cleanEntry(id: string, part: string, v: unknown): Entry | null {
  const e = v as Record<string, unknown> | null;
  if (!e || typeof e !== "object" || e.id !== id || !within(e.at, 0, 1e14)) return null;
  if (e.kind === "gone") return { kind: "gone", id, at: e.at };
  if (typeof e.date !== "string" || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(e.date) || partOf(e.date) !== part) return null;
  const at = e.at, date = e.date, isSlot = (s: unknown): s is Slot => typeof s === "string" && Object.hasOwn(SLOT_NAME, s);
  if (e.kind === "skipped") return isSlot(e.slot) && id === skipId(date, e.slot) ? { kind: "skipped", id, date, at, slot: e.slot } : null;
  if (e.kind === "kept") return within(e.kcal, 0, 1e5) && id === keepId(date) ? { kind: "kept", id, date, at, kcal: e.kcal } : null;
  if (e.kind === "changed") {
    if (id !== changeId(date) || !text(e.base, 20) || !Array.isArray(e.meals) || !e.meals.length || e.meals.length > 6) return null;
    const meals: Meal[] = [];
    for (const m of e.meals as (Partial<Meal> | null)[]) {
      if (!m || !isSlot(m.slot) || !Array.isArray(m.items) || !m.items.length || m.items.length > 12 || !m.items.every((i) => i && text(i.id, 60) && within(i.n, 0.1, 20))) return null;
      meals.push({ slot: m.slot, items: m.items.map(({ id, n }) => ({ id, n })) });
    }
    return { kind: "changed", id, date, at, base: e.base, meals };
  }
  if (e.kind !== "ate" || !isSlot(e.slot) || !text(e.name, 90) || !text(e.unit, 30) || !within(e.n, 0.001, 100)) return null;
  if (!Array.isArray(e.per) || e.per.length !== 4 || !e.per.every((x) => within(x, 0, 10000))) return null;
  const g = within(e.g, 0.1, 5000) ? e.g : undefined;
  return { kind: "ate", id, date, at, slot: e.slot, name: e.name, unit: e.unit, n: e.n, per: [...e.per] as Per, ...(g && { g }), ...(g && e.grams === true && { grams: true as const }), ...(e.guess === true && { guess: true as const }), ...(text(e.ref, 60) && { ref: e.ref }), ...(e.plan === true && { plan: true as const }) };
}
export function cleanPart(name: string, saved: unknown): Part | null {
  const p = saved as Partial<Part> | null;
  if (!/^\d{4}-(0[1-9]|1[0-2])-[123]$/.test(name) || !p || p.version !== 1 || !p.entries || typeof p.entries !== "object") return null;
  const out: Record<string, Entry> = {};
  for (const [id, v] of Object.entries(p.entries)) { const e = /^[a-z0-9-]{4,40}$/.test(id) ? cleanEntry(id, name, v) : null; if (e) out[id] = e; }
  return Object.keys(out).length ? { version: 1, entries: out } : null;
}
export function cleanFood(saved: unknown): FoodLog {
  const out: FoodLog = {};
  if (saved && typeof saved === "object") for (const [name, v] of Object.entries(saved)) { const p = cleanPart(name, v); if (p) out[name] = p; }
  return out;
}
export function joinFood(a: FoodLog, b: FoodLog): FoodLog {
  const out = { ...a };
  for (const [name, p] of Object.entries(b)) out[name] = out[name] ? joinMonths(out[name], p) : p;
  return out;
}

export function loadFood(): FoodLog { try { return cleanFood(read(KEYS.food)); } catch { return {}; } }
export const saveFood = (log: FoodLog) => write(KEYS.food, log);
/** An account takes 60,000 bytes for each part, and its own spacing adds a little. */
const FULL = 50000;
export type Saved = { log: FoodLog; result: "saved" | "blocked" | "full" };
/** Adds, changes or deletes entries of one date. Reads the newest log first, so another tab's changes are kept. */
export function putFood(entries: Entry[], date: string): Saved {
  const name = partOf(date), log = loadFood(), old = log[name]?.entries ?? {}, now = { ...old };
  for (const e of entries) now[e.id] = { ...e, at: Math.max(e.at, Date.now(), (old[e.id]?.at ?? 0) + 1) };
  const part: Part = { version: 1, entries: now }, next = { ...log, [name]: part };
  if (entries.some((e) => e.kind !== "gone") && new TextEncoder().encode(JSON.stringify(part)).length > FULL) return { log, result: "full" };
  return saveFood(next) ? { log: next, result: "saved" } : { log, result: "blocked" };
}

/** Earlier meals for the demo: this week up to yesterday, and breakfast today. */
export function sampleFood(k: Kitchen, days: Day[], today: Date): FoodLog {
  const log: FoodLog = {}, key = dateKey(today);
  weekOf(today).slice(0, DAYS.length).forEach((d, i) => {
    const date = dateKey(d);
    if (date > key) return;
    const at = d.getTime(), meals = date === key ? days[i].meals.slice(0, 1) : days[i].meals;
    // Every third day has something that was not in the plan.
    const treat = date < key && i % 3 === 1;
    const list = meals.filter((m) => !(treat && m.slot === "snack")).flatMap((m) => fromPlan(k, m, date, at));
    if (treat) for (const id of ["samosa", "chai"]) list.push({ kind: "ate", id: `ate-1-${date}-${id}`, date, at, slot: "snack", ...fromCommon(id) });
    for (const e of list) (log[partOf(date)] ??= { version: 1, entries: {} }).entries[e.id] = e;
  });
  return log;
}
