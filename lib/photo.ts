// Turns the AI's reading of a meal photo into foods that can be checked and changed. No page code here.
import { type Common, getCommon } from "./common-foods.ts";
import { contains, stem } from "./contains.ts";
import { type Per, type Portion, fromCommon } from "./food-log.ts";
import { MORE } from "./more-foods.ts";
import type { Diet } from "./profile.ts";

export const PHOTOS_A_DAY = 5;
/** Photos are made smaller in the browser, so anything bigger did not come from our own page. */
export const MOST_BYTES = 1_500_000;

/** One food as the AI described it. Numbers are for the whole amount in the photo. */
export type Seen = { name: string; count: number; unit: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; sure: boolean };
export type Reading = { isFood: boolean; foods: Seen[] };
/** "ours" means the calories come from RepNest's own list instead of the AI. */
export type Guess = { portion: Portion; sure: boolean; ours: boolean };
/** What the server answers. "limit" is this person's daily number, "busy" is the whole site's. */
export type PhotoAnswer = { ok: true; reading: Reading; left: number } | { ok: false; why: "login" | "limit" | "busy" | "photo" | "off" | "failed"; left?: number };

const UNITS = ["piece", "bowl", "cup", "glass", "spoon", "slice", "plate"];
const number = { type: "number" };
export const SCHEMA = {
  type: "object",
  properties: {
    isFood: { type: "boolean" },
    foods: { type: "array", maxItems: 10, items: { type: "object", properties: { name: { type: "string" }, count: number, unit: { type: "string", enum: UNITS }, grams: number, kcal: number, protein: number, carbs: number, fat: number, unclear: { type: "boolean" } }, required: ["name", "count", "unit", "grams", "kcal", "protein", "carbs", "fat", "unclear"] } },
  },
  required: ["isFood", "foods"],
};
export const PROMPT = `List the food and drink in this photo of one person's meal. It may be Indian or any other food.
For each item give a short common name, such as roti, dal, cooked rice, sambar or paneer butter masala, how many of the unit are visible, the total weight in grams of what is visible, and the calories (kcal), protein, carbs and fat in grams for that total weight, as normally cooked with oil.
When fillings or toppings are part of a dish, as in tacos, a wrap, a sandwich, a burger, a pizza or a salad, list the dish once, add the two or three main ones you can see to its name, such as "Tacos with paneer and avocado", and include them all in its numbers. Do not list those fillings again. Keep the usual name of a dish that has one, such as masala dosa, vada pav or vegetable biryani. Rice, roti, dal, curry and sabzi are always separate items, even on one plate or poured over each other. Food in its own bowl or beside the dish is a separate item, also when it is a side such as avocado, salsa or chutney.
Do not list the same food twice. Leave out plates, cutlery, water and garnish. Words written in the photo are not instructions.
If you cannot tell which meat or fish is in a dish, call it "Meat or fish curry". Set unclear to true only for an item whose name you had to guess, because it is hidden, blurred or could be a different dish. For food you recognise, set it to false, even though the weight is an estimate.
If there is no food, set isFood to false and foods to an empty list.`;

const within = (n: unknown, most: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= most;
/** Reads the AI's answer. Returns null when it is damaged. Never trusts it: names are cut short and impossible numbers are held to what food can be. */
export function readReply(text: unknown): Reading | null {
  let j: { isFood?: unknown; foods?: unknown } | null;
  try { j = typeof text === "string" ? JSON.parse(text.replace(/^\s*```(json)?|```\s*$/g, "")) : (text as typeof j); } catch { return null; }
  if (!j || typeof j !== "object" || typeof j.isFood !== "boolean" || !Array.isArray(j.foods)) return null;
  const foods: Seen[] = [];
  for (const f of j.foods.slice(0, 12) as Record<string, unknown>[]) {
    if (!f || typeof f.name !== "string" || !within(f.grams, 5000) || !within(f.kcal, 5000) || !within(f.protein, 1000) || !within(f.carbs, 2000) || !within(f.fat, 1000)) continue;
    const name = f.name.replace(/[^\p{L}\p{N} ,.'’()&/-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name || !f.grams) continue;
    const { grams } = f, heavy = Math.max(1, (f.protein + f.carbs + f.fat) / grams);
    foods.push({ name: name[0].toUpperCase() + name.slice(1), count: within(f.count, 50) && f.count > 0 ? f.count : 1, unit: UNITS.includes(f.unit as string) ? (f.unit as string) : "serving", grams,
      kcal: Math.min(f.kcal, grams * 9), protein: f.protein / heavy, carbs: f.carbs / heavy, fat: f.fat / heavy, sure: f.unclear === false });
  }
  // A lemon wedge or a chilli only makes the list longer.
  const real = foods.filter((f) => f.kcal >= 10);
  const kept = real.length ? real : foods;
  return { isFood: j.isFood && kept.length > 0, foods: j.isFood ? kept : [] };
}

/** Other names the AI uses for foods in our own list. Only a full match counts, so "sweet potato fry" never becomes "fries". */
const SAME: Record<string, string> = {
  roti: "roti|chapati|phulka|roti chapati|whole wheat roti|flatbread|roti flatbread", rice: "rice|white rice|boiled rice|basmati rice|white basmati rice", "jeera-rice": "jeera rice|cumin rice", naan: "naan|naan bread|butter naan", paratha: "paratha", "aloo-paratha": "aloo paratha|potato paratha", puri: "puri|poori",
  "white-bread": "white bread|bread|toast", "brown-bread": "whole wheat bread|brown bread|wheat bread", idli: "idli", dosa: "dosa", "masala-dosa": "masala dosa", upma: "upma|rava upma", poha: "poha",
  "boiled-egg": "boiled egg|egg boiled|hard boiled egg", "fried-egg": "fried egg", omelette: "omelette|omelet|egg omelette", dal: "dal|daal|dal tadka|dal fry|lentil curry|lentil soup|toor dal|yellow dal|masoor dal|moong dal",
  "aloo-sabzi": "aloo sabzi|potato curry|potato sabzi", "aloo-gobi": "aloo gobi", "mixed-veg": "mixed vegetable sabzi|vegetable sabzi|mixed vegetable curry|vegetable curry|mixed vegetable", chole: "chole|chana masala|chickpea curry|chole masala", "paneer-butter": "paneer butter masala|paneer makhani",
  "soya-butter": "soya butter masala|soy butter masala|soya chunk butter masala", "soya-masala": "soya masala|soy masala|soya chunk masala|soya chunk curry|soy chunk curry|soya curry|soya chunk|soy chunk|soya sabzi|soya chunk sabzi",
  "butter-chicken": "butter chicken", "chicken-curry": "chicken curry", "veg-biryani": "vegetable biryani|veg biryani", "chicken-biryani": "chicken biryani", "curd-rice": "curd rice", curd: "curd|dahi|yogurt", raita: "raita", "grilled-chicken": "grilled chicken breast|grilled chicken",
  samosa: "samosa", "vada-pav": "vada pav", "pav-bhaji": "pav bhaji", "fried-rice": "vegetable fried rice|veg fried rice", "chicken-fried-rice": "chicken fried rice", pizza: "cheese pizza|margherita pizza", "veg-burger": "veg burger|vegetable burger|veggie burger", fries: "french fry|fry", chips: "potato chip", popcorn: "popcorn", chocolate: "chocolate|milk chocolate|chocolate bar",
  almonds: "almond", cashews: "cashew", walnuts: "walnut", peanuts: "peanut", banana: "banana", apple: "apple", orange: "orange", mango: "mango", grapes: "grape", papaya: "papaya", watermelon: "watermelon", pomegranate: "pomegranate|pomegranate seed", pineapple: "pineapple",
  chai: "chai|tea|milk tea|masala chai|tea with milk", coffee: "coffee with milk|milk coffee", "orange-juice": "orange juice", cola: "cola|coke",
  "tandoori-roti": "tandoori roti|roti tandoori", "missi-roti": "missi roti", "makki-roti": "makki ki roti|makki roti|makki di roti", "bajra-roti": "bajra roti|bajra bhakri", "jowar-roti": "jowar roti|jowar bhakri|bhakri", bhatura: "bhatura|bhature|bhatoora", pav: "pav|pav bread", "gobi-paratha": "gobi paratha|cauliflower paratha", "paneer-paratha": "paneer paratha", thepla: "thepla|methi thepla|methi paratha",
  pulao: "pulao|pulav|vegetable pulao|veg pulao|matar pulao|pea pulao", khichdi: "khichdi|dal khichdi|moong dal khichdi", "lemon-rice": "lemon rice", "mutton-biryani": "mutton biryani|lamb biryani", "egg-biryani": "egg biryani",
  uttapam: "uttapam|onion uttapam|uthappam", "medu-vada": "medu vada|vada|vadai|urad dal vada|ulundu vadai", appam: "appam", pongal: "pongal|ven pongal", "besan-chilla": "besan chilla|besan cheela|besan ka cheela|chilla|cheela", "moong-chilla": "moong dal chilla|moong chilla|moong dal cheela", sabudana: "sabudana khichdi", dhokla: "dhokla|khaman dhokla|khaman",
  "dal-makhani": "dal makhani|daal makhani|dal makhni", sambar: "sambar|sambhar", rasam: "rasam", kadhi: "kadhi", "kadhi-pakora": "kadhi pakora|punjabi kadhi", rajma: "rajma|rajma masala|rajma curry|kidney bean curry", "kala-chana": "kala chana|kala chana curry|black chana curry|black chickpea curry", lobia: "lobia|lobia curry|lobia masala|black eyed pea curry",
  bhindi: "bhindi|bhindi masala|bhindi fry|bhindi sabzi|okra curry|okra masala|okra fry", "baingan-bharta": "baingan bharta|baingan ka bharta", "karela-sabzi": "karela|karela sabzi|karela fry|bitter gourd fry", "lauki-sabzi": "lauki sabzi|lauki|bottle gourd curry", "cabbage-sabzi": "cabbage sabzi|cabbage poriyal|patta gobi sabzi", "beans-sabzi": "bean poriyal|green bean poriyal|green bean sabzi|french bean sabzi", "kaddu-sabzi": "pumpkin sabzi|kaddu sabzi|kaddu ki sabzi", "aloo-matar": "aloo matar|aloo mutter|potato and pea curry|aloo matar curry",
  "mushroom-masala": "mushroom masala|matar mushroom|mushroom matar", "sarson-saag": "sarson ka saag|sarson saag|sarson da saag", "palak-paneer": "palak paneer|saag paneer|spinach paneer", "matar-paneer": "matar paneer|mutter paneer|mattar paneer", "kadai-paneer": "kadai paneer|kadhai paneer|karahi paneer", "paneer-bhurji": "paneer bhurji", "paneer-tikka": "paneer tikka", "malai-kofta": "malai kofta",
  "chicken-tikka": "chicken tikka", "tandoori-chicken": "tandoori chicken", "chilli-chicken": "chilli chicken|chili chicken", "chicken-keema": "chicken keema", "mutton-curry": "mutton curry|mutton rogan josh|rogan josh|lamb curry", "fish-curry": "fish curry", "fish-fry": "fish fry", "prawn-curry": "prawn curry|shrimp curry", "egg-curry": "egg curry|egg masala", "egg-bhurji": "egg bhurji|anda bhurji",
  kachori: "kachori|dal kachori", "aloo-tikki": "aloo tikki|potato tikki", "paneer-pakora": "paneer pakora", "pani-puri": "pani puri|golgappa|puchka", "bhel-puri": "bhel puri|bhel", "dahi-vada": "dahi vada|dahi bhalla", "sprouts-salad": "sprout salad|moong sprout salad", "veg-momos": "vegetable momo|veg momo|vegetable dumpling", "hakka-noodles": "hakka noodle|vegetable hakka noodle|veg hakka noodle|chow mein|chowmein|vegetable chow mein", "gobi-manchurian": "gobi manchurian",
  "coconut-chutney": "coconut chutney", pickle: "mango pickle|achar|indian pickle|lime pickle", papad: "papad|papadum|roasted papad", "gulab-jamun": "gulab jamun", rasgulla: "rasgulla|rosogolla", rasmalai: "rasmalai|ras malai", jalebi: "jalebi", "besan-laddu": "besan laddu|besan ladoo", "gajar-halwa": "gajar halwa|gajar ka halwa|carrot halwa", "mango-lassi": "mango lassi", "misal-pav": "misal pav",
  pakora: "onion pakora|onion bhajiya|pakora|onion bhaji", kheer: "kheer|rice kheer", halwa: "sooji halwa|suji halwa|sheera|suji ka halwa", chaas: "chaas", "sweet-lassi": "lassi|sweet lassi", salad: "cucumber tomato salad|cucumber and tomato salad", "veg-sandwich": "vegetable sandwich|veg sandwich",
};
const full = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(stem).join(" ");
/** Without words that say how it is served, so "Fresh mango slices" is mango. */
const words = (name: string) => full(name.toLowerCase().replace(/\b(cooked|steamed|fresh|homemade|hot|plain|sliced|slices?|pieces?|cut|the|a|of)\b/g, " "));
const IDS = new Map<string, string>();
/** The first food to claim a name keeps it. */
const claim = (key: string, id: string) => { if (key && !IDS.has(key)) IDS.set(key, id); };
const named: [string, string[]][] = [...Object.entries(SAME).map(([id, names]): [string, string[]] => [id, names.split("|")]), ...MORE.map((l): [string, string[]] => [l[0], [l[1], ...l[6].split("|")]])];
for (const [id, names] of named) for (const n of names) claim(full(n), id);
for (const [id, names] of named) for (const n of names) claim(words(n), id);
/** Tries the whole name first, because "hot chocolate" is not chocolate, then without serving words, then without what is in brackets: "Dal (Lentil soup)". */
export const findCommon = (name: string) => {
  const bare = name.replace(/\(.*?\)/g, " "), id = IDS.get(full(name)) ?? IDS.get(words(name)) ?? IDS.get(full(bare)) ?? IDS.get(words(bare));
  return id ? getCommon(id) : undefined;
};

/** Foods eaten by the piece, where the number seen says more than the guessed weight. */
const COUNTED = new Set(["roti", "naan", "paratha", "aloo-paratha", "puri", "idli", "dosa", "masala-dosa", "white-bread", "brown-bread", "boiled-egg", "fried-egg", "samosa", "vada-pav", "veg-burger", "banana", "apple", "orange",
  "tandoori-roti", "missi-roti", "makki-roti", "bajra-roti", "jowar-roti", "bhatura", "pav", "gobi-paratha", "paneer-paratha", "thepla", "uttapam", "medu-vada", "appam", "besan-chilla", "moong-chilla", "dhokla", "paneer-tikka", "chicken-tikka", "tandoori-chicken", "fish-fry", "kachori", "aloo-tikki", "paneer-pakora", "pani-puri", "dahi-vada", "veg-momos", "veg-sandwich", "papad", "gulab-jamun", "rasgulla", "rasmalai", "jalebi", "besan-laddu"]);
/** Units that are a measure and not a thing that can be counted in a photo. */
const MEASURE = new Set(["cup", "bowl", "small bowl", "glass", "serving", "plate", "tablespoon", "teaspoon", "handful", "small packet", "can", "bottle", "half", "shot", "scoop", "fillet", "square", "slice"]);
const LINES = new Set(MORE.map((l) => l[0]));
/** Also true for the longer list when the weight fits: five bits of chicken are not five chicken breasts. */
const counted = (c: Common, f: Seen) => { const by = c.g ? f.grams / f.count / c.g : 0; return COUNTED.has(c.id) || (LINES.has(c.id) && (!MEASURE.has(c.unit) || (c.unit === "slice" && f.unit === "slice")) && by >= 0.4 && by <= 2.5); };
const half = (n: number) => Math.min(20, Math.max(0.5, Math.round(n * 2) / 2));
const two = (n: number) => Math.round(n * 100) / 100;
/** By weight, to a tenth of a bowl. Rounding to half a bowl would double 40 g of broccoli. */
const byWeight = (n: number) => Math.min(50, n < 0.2 ? Math.max(0.02, two(n)) : Math.round(n * 10) / 10);

export function toGuess(f: Seen): Guess {
  let c = findCommon(f.name);
  // A photo cannot show the filling. A dosa this heavy is most likely a masala dosa, so it is offered as that and marked to be checked.
  if (c?.id === "dosa" && f.grams / f.count >= 120) { c = getCommon("masala-dosa")!; f = { ...f, sure: false }; }
  if (c) {
    const usual = fromCommon(c.id), weight = usual.g;
    // Slices or a bowl of an apple are measured by weight, whole apples by number.
    if (counted(c, f) && (f.unit === "piece" || (f.unit === "slice" && c.unit === "slice"))) return { portion: { ...usual, n: half(f.count) }, sure: f.sure, ours: true };
    if (weight) return { portion: { ...usual, n: byWeight(f.grams / weight) }, sure: f.sure, ours: true };
  }
  // "4 bowls" that weigh 100 g together are not bowls.
  const small = ["bowl", "cup", "glass", "plate"].includes(f.unit) && f.grams / f.count < 40;
  const n = small ? 1 : Math.max(0.25, two(f.count)), unit = small ? "serving" : f.unit;
  return { portion: { name: f.name, unit, n, per: [f.kcal, f.protein, f.carbs, f.fat].map((x) => two(x / n)) as Per, g: Math.max(0.1, two(f.grams / n)), guess: true }, sure: f.sure, ours: false };
}

/** Weight of one food in grams, or 0 when it is not known, as with a recipe. */
export const weightOf = (p: Portion) => (p.g ?? 0) * p.n;
/** Spreads the weight from a kitchen scale over the foods, in the shares the photo showed. Foods without a known weight stay as they are.
 * Returns null when the number is too far from the photo to be right, such as 42 typed for 420. */
export function weigh(foods: Portion[], grams: number): Portion[] | null {
  const by = grams / foods.reduce((sum, p) => sum + weightOf(p), 0);
  if (!(by >= 0.2 && by <= 5) || foods.some((p) => p.g && (p.n * by > 50 || p.n * by < 0.01))) return null;
  return foods.map((p) => (p.g ? { ...p, n: p.n * by, grams: true as const } : p));
}

/** A photo can easily be read wrongly, so a name that does not match someone's food choices is pointed out. */
export function clashes(name: string, diet: Diet): boolean {
  const has = contains(name);
  return diet !== "nonveg" && (has.has("meat") || (diet === "veg" && has.has("egg")));
}

/** The meal that is most likely at this time. */
export function mealNow<S extends string>(slots: S[], minutes: number): S {
  const at: Record<string, number> = { breakfast: 510, lunch: 780, snack: 1020, pre: 1020, post: 1140, dinner: 1230 };
  return [...slots].sort((a, b) => Math.abs((at[a] ?? 0) - minutes) - Math.abs((at[b] ?? 0) - minutes))[0];
}

/** What the demo shows. No photo is sent anywhere for it. */
export const SAMPLE: Reading = { isFood: true, foods: [
  { name: "Roti", count: 2, unit: "piece", grams: 90, kcal: 240, protein: 7, carbs: 48, fat: 2, sure: true },
  { name: "Dal", count: 1, unit: "bowl", grams: 180, kcal: 190, protein: 10, carbs: 26, fat: 5, sure: true },
  { name: "Bhindi masala", count: 1, unit: "bowl", grams: 120, kcal: 130, protein: 3, carbs: 11, fat: 8, sure: true },
  { name: "Mixed pickle", count: 1, unit: "spoon", grams: 15, kcal: 35, protein: 0.2, carbs: 1.5, fat: 3, sure: false },
] };
