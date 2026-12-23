// Recipes, simple side foods, and the sums behind their nutrition. No page code here.
import { contains, stem } from "./contains.ts";
import { FOODS, type Food, type FoodId } from "./foods.ts";
import type { Diet } from "./profile.ts";
import { RECIPES } from "./recipes.data.ts";

/** B breakfast, M lunch or dinner, P before a workout, W after a workout. Snacks use P and W. */
export type SlotCode = "B" | "M" | "P" | "W";
/** r roti, c rice, b bread, y curd, s salad, v raw vegetables. */
export type SideCode = "r" | "c" | "b" | "y" | "s" | "v";

export type Recipe = {
  id: string; name: string; diet: Diet; cuisine: string; slots: SlotCode[]; art: string;
  serves: number; unit: string; min: number; max: number; mins: number; sides: SideCode[];
  /** Spices and herbs, which add almost no calories. */
  season: string;
  /** Grams for the whole recipe. */
  uses: Partial<Record<FoodId, number>>;
  /** Set on recipes the person added. */
  mine?: true;
  /** Nutrition for one unit, typed in by the person instead of worked out from "uses". */
  per?: Macros;
  /** Ingredients as typed, when "per" is used. */
  extra?: string;
  steps?: string[];
  source?: string;
};

/** Plain foods the planner adds next to a dish, for one unit. */
export type Side = { id: string; name: string; unit: string; step: number; max: number; art: string; uses: Partial<Record<FoodId, number>>; note?: string };

export const SIDES: Side[] = [
  { id: "roti", name: "roti", unit: "roti", step: 1, max: 4, art: "flat:#e2b878", uses: { atta: 35 }, note: "About 35 g of atta each, cooked without ghee" },
  { id: "rice", name: "rice", unit: "bowl", step: 0.5, max: 2, art: "rice:#faf6ec", uses: { rice: 50 }, note: "50 g uncooked, about 150 g cooked, for each bowl" },
  { id: "toast", name: "toast", unit: "slice", step: 1, max: 3, art: "sandwich:#e6b657", uses: { bread: 35 } },
  { id: "curd", name: "curd", unit: "bowl", step: 0.5, max: 1, art: "drink:#faf6ec", uses: { curd: 150 }, note: "150 g for each bowl" },
  { id: "hung", name: "low-fat hung curd", unit: "bowl", step: 0.5, max: 1, art: "drink:#faf6ec", uses: { hung: 150 }, note: "150 g for each bowl. Low-fat Greek yogurt is the same thing" },
  { id: "milk", name: "low-fat milk", unit: "glass", step: 0.5, max: 1.5, art: "drink:#ffffff", uses: { milk: 258 }, note: "250 ml for each glass" },
  { id: "salad", name: "salad", unit: "bowl", step: 1, max: 1, art: "salad:#8fae4a", uses: { cucumber: 80, tomato: 60, carrot: 30, lemon: 5 } },
  { id: "dal", name: "plain moong dal", unit: "bowl", step: 0.5, max: 1.5, art: "curry:#e9c04a", uses: { moong: 40, ghee: 2, tomato: 20 }, note: "40 g dry for each bowl. Boil until soft with turmeric and salt, then add cumin fried in ghee" },
  { id: "sprouts", name: "steamed moong sprouts", unit: "bowl", step: 0.5, max: 1.5, art: "salad:#9ab04f", uses: { sprouts: 150, onion: 20, lemon: 5 }, note: "150 g for each bowl. Steam for 5 minutes and add chaat masala" },
  { id: "soya", name: "masala soya chunks", unit: "bowl", step: 0.5, max: 1.5, art: "snack:#a5562a", uses: { soyach: 30, oil: 3 }, note: "30 g dry for each bowl. Soak in hot water, squeeze and toss in a hot pan with spices" },
  { id: "tofu", name: "pan-fried tofu", unit: "bowl", step: 0.5, max: 1.5, art: "snack:#f0d79a", uses: { tofu: 120, oil: 3 }, note: "120 g for each bowl" },
  { id: "paneer", name: "paneer cubes", unit: "bowl", step: 0.5, max: 1.5, art: "snack:#fff6e2", uses: { paneer: 50 }, note: "50 g for each small bowl" },
  { id: "egg", name: "boiled eggs", unit: "egg", step: 1, max: 3, art: "egg:#fff", uses: { egg: 50 } },
  { id: "chicken", name: "grilled chicken", unit: "piece", step: 1, max: 2, art: "snack:#d8612a", uses: { chicken: 80, oil: 2 }, note: "80 g raw breast for each piece. Cook until 74°C inside" },
  { id: "whey", name: "whey shake", unit: "scoop", step: 1, max: 1, art: "drink:#e8d3b0", uses: { whey: 30 }, note: "30 g of powder mixed with water" },
  { id: "chana", name: "roasted chana", unit: "handful", step: 1, max: 2, art: "salad:#c79a4c", uses: { kala: 30 }, note: "30 g for each handful" },
  { id: "banana", name: "banana", unit: "banana", step: 1, max: 2, art: "banana:#f5dd4b", uses: { banana: 100 } },
  { id: "dates", name: "dates", unit: "date", step: 1, max: 4, art: "balls:#6d3b1f", uses: { dates: 8 } },
];

export type Avoid = readonly string[];
const RANK: Record<Diet, number> = { veg: 0, egg: 1, nonveg: 2 };
const MEAT = ["chicken", "thigh", "mince", "mutton", "salmon", "fish", "prawn"];
const recipes = new Map(RECIPES.map((r) => [r.id, r]));
const sides = new Map(SIDES.map((s) => [`side:${s.id}`, s]));

let mine = new Map<string, Recipe>();
/** Makes the person's own recipes available everywhere a recipe can be looked up. */
export const setMine = (list: Recipe[]) => { mine = new Map(list.map((r) => [r.id, r])); };
export const allRecipes = () => [...mine.values(), ...RECIPES];

export const getRecipe = (id: string) => recipes.get(id) ?? mine.get(id);
export const recipeHref = (id: string, n?: number) => (getRecipe(id)?.mine ? `/recipes/mine?id=${id}${n ? `&n=${n}` : ""}` : `/recipes/${id}${n ? `?n=${n}` : ""}`);
export const getSide = (id: string) => sides.get(id);
export const food = (id: string): Food => FOODS[id as FoodId];

/** The diet a set of ingredients really needs, worked out from the ingredients and not from a label. */
export function dietOf(uses: Recipe["uses"]): Diet {
  const ids = Object.keys(uses);
  return ids.some((id) => MEAT.includes(id)) ? "nonveg" : ids.some((id) => food(id).has?.includes("egg")) ? "egg" : "veg";
}

const GROUPS = ["peanuts", "nuts", "milk", "gluten", "soya", "onion-garlic", "egg"];
const words = (text: string) => ` ${text.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(stem).join(" ")} `;
const ALSO: Record<string, string[]> = {
  "dairy": ["milk"], "lactose": ["milk"], "wheat": ["gluten"], "soy": ["soya"], "dry fruit": ["nuts"], "nut": ["nuts", "peanuts"],
};

/** True when the food can be on this person's plate. Onion and garlic are left out of dishes instead of ruling them out. */
export function allowed(item: Pick<Recipe, "name" | "uses"> & Partial<Recipe>, diet: Diet, avoid: Avoid) {
  if (Math.max(RANK[dietOf(item.uses)], RANK[item.diet ?? "veg"]) > RANK[diet]) return false;
  const ids = Object.keys(item.uses);
  const has = new Set(ids.flatMap((id) => food(id).has ?? []));
  // The person's own recipes can mention foods we do not have figures for, so their words are checked too.
  const typedIn = item.mine ? contains([item.name, item.season, item.extra].join(", ")) : new Set<string>();
  if (item.mine) for (const group of [...typedIn, ...contains((item.steps ?? []).join(", "))]) has.add(group);
  const text = words([item.name, item.season ?? "", item.extra ?? "", ...ids.map((id) => `${food(id).name}, ${food(id).also ?? ""}`)].join(", "));
  return avoid.every((entry) => {
    if (entry === "onion-garlic") return !typedIn.has(entry);
    if (GROUPS.includes(entry)) return !has.has(entry);
    const typed = words(entry).trim();
    if (!typed) return true;
    if (ALSO[typed]?.some((group) => has.has(group))) return false;
    return !text.includes(` ${typed} `);
  });
}

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };
export const NONE: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
export const add = (a: Macros, b: Macros, times = 1): Macros => ({
  kcal: a.kcal + b.kcal * times, protein: a.protein + b.protein * times, carbs: a.carbs + b.carbs * times, fat: a.fat + b.fat * times,
});

const leftOut = (id: string, avoid: Avoid) => avoid.includes("onion-garlic") && !!food(id).has?.includes("onion-garlic");

/** Nutrition for one unit: one chilla, one bowl, one glass. */
export function perUnit(id: string, avoid: Avoid = []): Macros {
  const item = getRecipe(id) ?? sides.get(id);
  if (!item) return NONE;
  if ("per" in item && item.per) return item.per;
  const serves = "serves" in item ? item.serves : 1;
  let sum = NONE;
  for (const [key, grams] of Object.entries(item.uses)) {
    if (leftOut(key, avoid)) continue;
    const [kcal, protein, carbs, fat] = food(key).per100;
    sum = add(sum, { kcal, protein, carbs, fat }, grams / 100 / serves);
  }
  return sum;
}

const PIECES = ["chilla", "dosa", "adai", "idli", "slice", "paratha", "roti", "thepla", "laddu", "ball", "roll", "piece"];
export const stepOf = (id: string) => sides.get(id)?.step ?? (PIECES.includes(getRecipe(id)?.unit ?? "") ? 1 : 0.5);

const PLURAL: Record<string, string> = { glass: "glasses", idli: "idlis", egg: "eggs", sandwich: "sandwiches", adai: "adais", tsp: "tsp", tbsp: "tbsp", potato: "potatoes", tomato: "tomatoes", half: "halves", peach: "peaches", pastry: "pastries", lolly: "lollies" };
export function amount(n: number) {
  const whole = Math.floor(n + 0.01);
  const half = n - whole > 0.24;
  return `${whole || !half ? whole : ""}${half ? "½" : ""}`;
}
export const count = (n: number, unit: string) => `${amount(n)} ${n > 1 ? (PLURAL[unit] ?? `${unit}s`) : unit}`;

/** "2 rotis", "1½ bowls rice", "1 glass low-fat milk". */
export function portion(id: string, n: number) {
  const side = sides.get(id);
  if (!side) return count(n, getRecipe(id)?.unit ?? "serving");
  if (side.id === "egg") return `${amount(n)} boiled ${n > 1 ? "eggs" : "egg"}`;
  return side.name.startsWith(side.unit) ? count(n, side.unit) : `${count(n, side.unit)} ${side.name}`;
}

/** Ingredients for a number of units, heaviest detail first as written, in friendly amounts. */
export function shopping(recipe: Recipe, units: number, avoid: Avoid = []) {
  return Object.entries(recipe.uses).filter(([id]) => !leftOut(id, avoid)).map(([id, grams]) => {
    const g = (grams * units) / recipe.serves;
    const one = food(id).one;
    const n = one ? Math.round((g / one[0]) * 2) / 2 : 0;
    const rounded = g >= 20 ? Math.round(g / 5) * 5 : g >= 5 ? Math.round(g) : Math.round(g * 2) / 2;
    return { id, name: food(id).name, grams: `${rounded || "under 1"} g`, about: one && n >= 0.5 && n <= 20 ? `about ${count(n, one[1])}` : null };
  });
}

/** The ingredient that gives a dish most of its protein, used to keep a day from repeating itself. */
export function family(id: string) {
  const uses = getRecipe(id)?.uses ?? sides.get(id)?.uses ?? {};
  let best = "", most = -1;
  for (const [key, grams] of Object.entries(uses)) {
    const protein = food(key).per100[1] * grams;
    if (protein > most) { most = protein; best = key; }
  }
  return ({ moongw: "moong", sprouts: "moong", uradw: "urad", thigh: "chicken", mince: "chicken", hung: "curd", eggw: "egg", kala: "kabuli" } as Record<string, string>)[best] ?? (best || id);
}

export { RECIPES };
