// The person's own recipes: checking what they typed, saving it, and loading it safely.
import { contains } from "./contains.ts";
import { FOODS, type FoodId } from "./foods.ts";
import type { Diet } from "./profile.ts";
import { type Recipe, type SideCode, type SlotCode, NONE, add, dietOf, food, setMine } from "./recipes.ts";
import { KEYS, read, write } from "./store.ts";

export type MyRecipe = Recipe & { mine: true; steps: string[]; source: string };
export const UNITS = ["bowl", "plate", "serving", "piece", "glass", "roti", "sandwich"] as const;
export type Mode = "ingredients" | "typed";
export type Row = { food: FoodId; amount: string; by: "g" | "one" };
export type Form = {
  name: string; diet: Diet | null; slots: SlotCode[]; makes: string; unit: string; mode: Mode; rows: Row[]; season: string;
  kcal: string; protein: string; carbs: string; fat: string; extra: string; sides: SideCode[]; mins: string; steps: string; source: string;
};
export const EMPTY_FORM: Form = {
  name: "", diet: null, slots: [], makes: "", unit: "bowl", mode: "ingredients", rows: [], season: "",
  kcal: "", protein: "", carbs: "", fat: "", extra: "", sides: [], mins: "", steps: "", source: "",
};
export type Errors = Partial<Record<keyof Form, string>>;

const DIETS: Diet[] = ["veg", "egg", "nonveg"];
const SLOTS: SlotCode[] = ["B", "M", "P", "W"];
const SIDE_CODES: SideCode[] = ["r", "c", "b"];
const num = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN);
const inside = (n: unknown, low: number, high: number): n is number => typeof n === "number" && n >= low && n <= high;
const known = (id: string): id is FoodId => Object.hasOwn(FOODS, id);

export const gramsOf = (row: Row) => num(row.amount) * (row.by === "one" ? food(row.food).one?.[0] ?? 1 : 1);

/** The strictest diet the words and ingredients allow, so a chicken dish cannot be saved as pure veg by mistake. */
function realDiet(picked: Diet, uses: Recipe["uses"], text: string): Diet {
  const words = contains(text);
  const found: Diet = words.has("meat") ? "nonveg" : words.has("egg") ? "egg" : "veg";
  return DIETS[Math.max(...[picked, dietOf(uses), found].map((d) => DIETS.indexOf(d)))];
}

/** "example.com/dal" becomes a full address. Anything that is not a web page is refused. */
export function webAddress(text: string): string | null {
  const typed = text.trim();
  if (!typed) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") && url.href.length <= 500 ? url.href : null;
  } catch { return null; }
}

/** Nutrition for one unit while the form is being filled in, or null when there is not enough yet. */
export function preview(f: Form) {
  const makes = num(f.makes);
  if (f.mode === "typed") {
    const per = { kcal: num(f.kcal), protein: num(f.protein), carbs: num(f.carbs), fat: num(f.fat) };
    return Object.values(per).some(Number.isNaN) ? null : per;
  }
  const rows = f.rows.filter((r) => gramsOf(r) > 0);
  if (!rows.length || !(makes > 0)) return null;
  return rows.reduce((sum, r) => {
    const [kcal, protein, carbs, fat] = food(r.food).per100;
    return add(sum, { kcal, protein, carbs, fat }, gramsOf(r) / 100 / makes);
  }, NONE);
}

/** True when typed calories do not roughly match the protein, carbs and fat. Often a typing slip, so we only mention it. */
export function looksOff(f: Form) {
  const m = f.mode === "typed" ? preview(f) : null;
  return !!m && Math.abs(m.protein * 4 + m.carbs * 4 + m.fat * 9 - m.kcal) > Math.max(40, m.kcal * 0.25);
}

export function check(f: Form): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = "Give your recipe a name.";
  if (!f.diet) e.diet = "Choose what kind of dish it is.";
  if (!f.slots.length) e.slots = "Choose at least one time you would eat it.";
  if (!inside(num(f.makes), 0.5, 50)) e.makes = "Enter how much it makes, from 0.5 to 50.";
  if (f.mode === "ingredients") {
    if (!f.rows.length) e.rows = "Add at least one ingredient, or choose Type them in.";
    else if (f.rows.some((r) => !inside(gramsOf(r), 0.1, 20000))) e.rows = "Enter an amount for every ingredient.";
  } else {
    if (!inside(num(f.kcal), 1, 3000)) e.kcal = "Enter calories from 1 to 3,000.";
    for (const [key, name] of [["protein", "protein"], ["carbs", "carbs"], ["fat", "fat"]] as const) if (!inside(num(f[key]), 0, 500)) e[key] = `Enter grams of ${name}. Use 0 if there is none.`;
  }
  if (!e.rows && !e.makes && f.mode === "ingredients") {
    const kcal = preview(f)?.kcal ?? 0;
    if (kcal < 1 || kcal > 3000) e.rows = "One portion comes to more than 3,000 kcal or almost none. Check the amounts and how much it makes.";
  }
  if (f.mins.trim() && !inside(num(f.mins), 1, 1440)) e.mins = "Enter minutes from 1 to 1,440, or leave it empty.";
  if (webAddress(f.source) === null) e.source = "This does not look like a web address. Check it or leave it empty.";
  return e;
}

const PIECE = ["piece", "roti"];
const COLORS = ["#d8612a", "#e9b23c", "#8fae4a", "#a5562a", "#e2b878", "#c9803a", "#7d9b4e"];

/** Turns saved or restored data into a recipe we can trust, or null. Everything not listed here is dropped. */
export function cleanRecipe(saved: unknown): MyRecipe | null {
  const r = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const text = (v: unknown, most: number) => (typeof v === "string" ? v.trim().slice(0, most) : "");
  const some = <T,>(v: unknown, of: T[]) => (Array.isArray(v) ? of.filter((x) => v.includes(x)) : []);
  const id = text(r.id, 60), name = text(r.name, 80), unit = text(r.unit, 20);
  const slots = some(r.slots, SLOTS);
  if (!/^my-[a-z0-9-]{4,50}$/.test(id) || !name || !slots.length || !DIETS.includes(r.diet as Diet)) return null;
  if (!(UNITS as readonly string[]).includes(unit) || !inside(r.serves, 0.5, 50)) return null;

  const uses: Recipe["uses"] = {};
  if (r.uses && typeof r.uses === "object") for (const [key, grams] of Object.entries(r.uses)) if (known(key) && inside(grams, 0.1, 40000)) uses[key] = grams;
  const p = r.per as Record<string, unknown> | undefined;
  const typed = p && typeof p === "object" && inside(p.kcal, 1, 3000) && inside(p.protein, 0, 500) && inside(p.carbs, 0, 500) && inside(p.fat, 0, 500);
  if (!typed && !Object.keys(uses).length) return null;
  const per = typed ? { kcal: p.kcal as number, protein: p.protein as number, carbs: p.carbs as number, fat: p.fat as number } : undefined;
  const kcal = per?.kcal ?? Object.entries(uses).reduce((sum, [key, g]) => sum + (food(key).per100[0] * g) / 100, 0) / r.serves;
  if (!(kcal >= 1 && kcal <= 3000)) return null;

  const season = text(r.season, 500), extra = text(r.extra, 2000);
  const step = PIECE.includes(unit) ? 1 : 0.5;
  // Enough for a meal of about 600 kcal, but never a silly pile of a light dish.
  const most = Math.min(PIECE.includes(unit) ? 5 : 2, Math.floor(600 / kcal / step) * step);
  const max = Math.max(step, most);
  const shape = unit === "glass" ? "drink" : unit === "sandwich" ? "sandwich" : PIECE.includes(unit) ? "flat" : slots.includes("M") ? "curry" : "snack";
  const color = COLORS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length];
  return {
    id, name, unit, slots, mine: true, cuisine: "Your recipe", diet: realDiet(r.diet as Diet, per ? {} : uses, `${name}, ${season}, ${extra}`),
    art: `${shape}:${color}`, serves: r.serves, min: Math.min(max, 1), max, mins: inside(r.mins, 1, 1440) ? Math.round(r.mins) : 0,
    sides: some(r.sides, SIDE_CODES), season, uses: per ? {} : uses, ...(per && { per, extra }),
    steps: Array.isArray(r.steps) ? r.steps.map((s) => text(s, 1000)).filter(Boolean).slice(0, 40) : [], source: webAddress(text(r.source, 500)) ?? "",
  };
}

/** Call only when check() finds nothing wrong. */
export function toRecipe(f: Form, id: string): MyRecipe | null {
  const uses: Recipe["uses"] = {};
  for (const row of f.rows) uses[row.food] = (uses[row.food] ?? 0) + Math.round(gramsOf(row) * 10) / 10;
  return cleanRecipe({
    id, name: f.name, diet: f.diet, slots: f.slots, unit: f.unit, serves: num(f.makes), sides: f.sides, mins: num(f.mins), source: webAddress(f.source),
    steps: f.steps.split(/\r?\n/).map((s) => s.replace(/^\s*(\d+[.)]|[-*•])\s+/, "")),
    ...(f.mode === "typed" ? { per: preview(f), extra: f.extra } : { uses, season: f.season }),
  });
}

export function toForm(r: MyRecipe): Form {
  const say = (n: number) => String(Math.round(n * 10) / 10);
  return {
    name: r.name, diet: r.diet, slots: r.slots, makes: String(r.serves), unit: r.unit, mode: r.per ? "typed" : "ingredients", season: r.season,
    rows: Object.entries(r.uses).map(([id, g]) => {
      const one = food(id).one?.[0];
      const count = one ? Math.round((g / one) * 100) / 100 : 0;
      const even = !!one && count >= 0.5 && Number.isInteger(count * 2);
      return { food: id as FoodId, amount: even ? String(count) : say(g), by: even ? "one" as const : "g" as const };
    }),
    kcal: r.per ? say(r.per.kcal) : "", protein: r.per ? say(r.per.protein) : "", carbs: r.per ? say(r.per.carbs) : "", fat: r.per ? say(r.per.fat) : "",
    extra: r.extra ?? "", sides: r.sides, mins: r.mins ? String(r.mins) : "", steps: r.steps.join("\n"), source: r.source,
  };
}

const STORE = KEYS.recipes;
export const newId = () => `my-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8).padEnd(6, "0")}`;

export function cleanList(saved: unknown): MyRecipe[] {
  const list = Array.isArray(saved) ? saved.map(cleanRecipe).filter((r) => r !== null) : [];
  return [...new Map(list.map((r) => [r.id, r])).values()];
}
/** Loads the person's recipes and makes them available to the planner. Call before building a kitchen. */
export function loadMine(): MyRecipe[] {
  let list: MyRecipe[] = [];
  try { list = cleanList(read(STORE)); } catch { /* nothing saved, or storage is blocked */ }
  setMine(list);
  return list;
}
/** Returns false when the browser would not save. */
export function saveMine(list: MyRecipe[]) {
  if (!write(STORE, list)) return false;
  setMine(list);
  return true;
}
