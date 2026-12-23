// Works out what to copy between this browser and the person's account. No network code here.
import { cleanRecipe } from "./my-recipes.ts";
import { EMPTY, clean } from "./profile.ts";
import { KEYS } from "./store.ts";
import { type Part, cleanPart } from "./food-log.ts";
import { type Month, cleanMonth, joinMonths } from "./log.ts";
import { cleanWorkout } from "./workout.ts";

/** Saved things by name: "answers", "plan", "workout", "workout:2026-12" for each month of logs, "food:2026-12-1" for each third of a month of food, and "recipe:<id>" for each own recipe. */
export type Items = Record<string, object>;
/** What each item looked like when this browser and the account last agreed. */
export type Marks = Record<string, string>;
export type Meta = { user: string; marks: Marks };

/** The same data always gives the same text. The database does not keep the order of fields. */
const steady = (v: unknown): unknown => Array.isArray(v) ? v.map(steady)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, steady(x)])) : v;

export function mark(item: object | undefined) {
  if (!item) return "";
  const text = JSON.stringify(steady(item));
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `${text.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

/** Checks one item, so damaged data is never copied in either direction. */
export function tidy(key: string, data: unknown): object | null {
  if (key === "answers") { const a = clean(data); return mark(a) === mark(EMPTY) ? null : a; }
  if (key === "plan") return data && typeof data === "object" && (data as { version?: unknown }).version === 1 && Array.isArray((data as { days?: unknown }).days) ? data : null;
  if (key === "workout") return cleanWorkout(data);
  if (key.startsWith("workout:")) return cleanMonth(key.slice(8), data);
  if (key.startsWith("food:")) return cleanPart(key.slice(5), data);
  const recipe = key.startsWith("recipe:") ? cleanRecipe(data) : null;
  return recipe && `recipe:${recipe.id}` === key ? recipe : null;
}

type Raw = { answers: string | null; plan: string | null; workout: string | null; log: string | null; food: string | null; recipes: string | null };
const parse = (text: string | null): unknown => { try { return JSON.parse(text ?? "null"); } catch { return null; } };

/** Items in this browser. "lost" lists parts that are missing or unreadable, which must not count as deleted by the person. */
export function gather(raw: Raw): { items: Items; lost: (key: string) => boolean } {
  const items: Items = {};
  for (const key of ["answers", "plan", "workout"] as const) { const item = tidy(key, parse(raw[key])); if (item) items[key] = item; }
  for (const [kind, text] of [["workout", raw.log], ["food", raw.food]] as const) for (const [part, data] of Object.entries(parse(text) ?? {})) { const key = `${kind}:${part}`, item = tidy(key, data); if (item) items[key] = item; }
  const list = parse(raw.recipes);
  if (Array.isArray(list)) for (const r of list) { const key = `recipe:${r?.id}`, item = tidy(key, r); if (item) items[key] = item; }
  return { items, lost: (key) => (key.startsWith("recipe:") ? !Array.isArray(list) : !items[key]) };
}

export type Merge = { local: Items; took: boolean; send: Items; remove: string[]; marks: Marks };

/**
 * Compares this browser, the account, and what they last agreed on. A change on one side is copied to the other.
 * When both changed, the browser in use wins, but an own recipe edited in two places is kept twice so no work is lost,
 * and workout and food logs keep the entries of both.
 */
export function merge(here: Items, there: Items, marks: Marks, lost: (key: string) => boolean, newId: () => string): Merge {
  const out: Merge = { local: { ...here }, took: false, send: {}, remove: [], marks: {} };
  const agree = (key: string, item: object | undefined) => { if (item) out.marks[key] = mark(item); };
  for (const key of new Set([...Object.keys(here), ...Object.keys(there), ...Object.keys(marks)])) {
    const L = mark(here[key]), R = mark(there[key]), B = marks[key] ?? "";
    const take = () => { out.took = true; if (there[key]) out.local[key] = there[key]; else delete out.local[key]; agree(key, there[key]); };
    const push = () => { if (here[key]) out.send[key] = here[key]; else out.remove.push(key); if (B) out.marks[key] = B; };
    if (L === R) agree(key, here[key]);
    else if (!L && (lost(key) || R !== B)) { if (R) take(); }
    else if (L === B) take();
    else if (R === B || !R) push();
    else if (key.startsWith("workout:") || key.startsWith("food:")) {
      const both = joinMonths<{ at: number }>(here[key] as Month | Part, there[key] as Month | Part);
      out.local[key] = both; out.took ||= mark(both) !== L; out.marks[key] = R;
      if (mark(both) !== R) out.send[key] = both;
    }
    else if (!B) take();
    else {
      push();
      out.marks[key] = R; // The other version is dealt with here, so a retry must not copy it again.
      if (key.startsWith("recipe:")) {
        const id = newId(), copy = { ...there[key], id, name: `${(there[key] as { name: string }).name.slice(0, 60)} (other device)` };
        out.local[`recipe:${id}`] = copy; out.send[`recipe:${id}`] = copy; out.took = true;
      }
    }
  }
  return out;
}

/** The texts to store in the browser. Newest recipes come first, because their ids start with the time. */
export function spread(items: Items): Raw {
  const text = (item?: object) => (item ? JSON.stringify(item) : null);
  const recipes = Object.keys(items).filter((k) => k.startsWith("recipe:")).sort().reverse().map((k) => items[k]);
  const logs = (kind: string) => { const list = Object.entries(items).filter(([k]) => k.startsWith(kind)).map(([k, v]) => [k.slice(kind.length), v]); return list.length ? JSON.stringify(Object.fromEntries(list)) : null; };
  return { answers: text(items.answers), plan: text(items.plan), workout: text(items.workout), log: logs("workout:"), food: logs("food:"), recipes: JSON.stringify(recipes) };
}

export const readRaw = (): Raw => ({ answers: localStorage.getItem(KEYS.answers), plan: localStorage.getItem(KEYS.plan), workout: localStorage.getItem(KEYS.workout), log: localStorage.getItem(KEYS.log), food: localStorage.getItem(KEYS.food), recipes: localStorage.getItem(KEYS.recipes) });
export function writeRaw(raw: Raw) {
  for (const part of ["answers", "plan", "workout", "log", "food", "recipes"] as const) { const text = raw[part]; if (text === null) localStorage.removeItem(KEYS[part]); else localStorage.setItem(KEYS[part], text); }
}
export function readMeta(): Meta | null {
  const m = parse(localStorage.getItem(KEYS.sync)) as Meta | null;
  return m && typeof m.user === "string" && m.marks && typeof m.marks === "object" ? m : null;
}
export const writeMeta = (m: Meta) => localStorage.setItem(KEYS.sync, JSON.stringify(m));
export const wipe = () => [KEYS.answers, KEYS.plan, KEYS.workout, KEYS.log, KEYS.food, KEYS.recipes, KEYS.sync, KEYS.asked].forEach((k) => localStorage.removeItem(k));
