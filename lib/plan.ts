// Builds a 7-day diet plan around a daily target, and finds swaps. No page code here.
import { calculateTarget, type Target } from "./calculator.ts";
import type { Profile } from "./profile.ts";
import { type Macros, type Recipe, NONE, SIDES, add, allRecipes, allowed, family, getRecipe, getSide, perUnit, portion, stepOf, type SlotCode } from "./recipes.ts";

export type Item = { id: string; n: number };
export type Slot = "breakfast" | "lunch" | "snack" | "pre" | "post" | "dinner";
export type Meal = { slot: Slot; items: Item[] };
export type Day = { training: boolean; meals: Meal[] };

type SlotPlan = { slot: Slot; label: string; time: string; share: number; codes: SlotCode[]; after?: boolean };

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TRAINING: number[][] = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
/** Until the workout plan exists, training days are spread evenly and each can be changed by hand. */
export const usualTraining = (days: number) => DAYS.map((_, i) => (TRAINING[days] ?? []).includes(i));

const B: SlotCode[] = ["B"], M: SlotCode[] = ["M"], P: SlotCode[] = ["P"], W: SlotCode[] = ["W"];
export function slotsFor(profile: Pick<Profile, "gymTime">, training: boolean): SlotPlan[] {
  if (!training || !profile.gymTime) return [
    { slot: "breakfast", label: "Breakfast", time: "8:30 am", share: 0.27, codes: B },
    { slot: "lunch", label: "Lunch", time: "1:00 pm", share: 0.32, codes: M },
    { slot: "snack", label: "Snack", time: "5:00 pm", share: 0.13, codes: ["W", "P"] },
    { slot: "dinner", label: "Dinner", time: "8:30 pm", share: 0.28, codes: M },
  ];
  if (profile.gymTime === "morning") return [
    { slot: "pre", label: "Pre-workout", time: "6:00 am", share: 0.09, codes: P },
    { slot: "breakfast", label: "Post-workout breakfast", time: "8:00 am", share: 0.27, codes: B, after: true },
    { slot: "lunch", label: "Lunch", time: "1:00 pm", share: 0.28, codes: M },
    { slot: "snack", label: "Snack", time: "5:00 pm", share: 0.11, codes: ["W", "P"] },
    { slot: "dinner", label: "Dinner", time: "8:30 pm", share: 0.25, codes: M },
  ];
  const evening = profile.gymTime === "evening";
  return [
    { slot: "breakfast", label: "Breakfast", time: "8:00 am", share: 0.24, codes: B },
    { slot: "lunch", label: "Lunch", time: evening ? "1:00 pm" : "12:00 pm", share: 0.27, codes: M },
    { slot: "pre", label: "Pre-workout", time: evening ? "4:45 pm" : "2:45 pm", share: 0.1, codes: P },
    { slot: "post", label: "Post-workout", time: evening ? "7:00 pm" : "5:00 pm", share: 0.14, codes: W, after: true },
    { slot: "dinner", label: "Dinner", time: evening ? "9:00 pm" : "8:30 pm", share: 0.25, codes: M },
  ];
}

/** A small repeatable random source, so the same answers always give the same plan. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One food in a meal being sized. "choices" are the amounts it may take. */
export type Part = { id: string; choices: number[]; n: number; per: Macros; optional: boolean };

export const range = (from: number, to: number, step: number) => {
  const out: number[] = [];
  for (let n = from; n <= to + 0.001; n += step) out.push(n);
  return out;
};

/** Everything the planner needs for one person, worked out once. */
export function kitchen(profile: Profile) {
  const target = calculateTarget(profile);
  const { diet, avoid } = profile;
  const dishes = allRecipes().filter((r) => allowed(r, diet, avoid));
  const extras = new Set(SIDES.filter((s) => (s.id !== "whey" || profile.whey) && allowed(s, diet, avoid)).map((s) => s.id));
  const cache = new Map<string, Macros>();
  const per = (id: string) => {
    let m = cache.get(id);
    if (!m) cache.set(id, (m = perUnit(id, avoid)));
    return m;
  };
  return { profile, target, dishes, extras, per };
}
export type Kitchen = ReturnType<typeof kitchen>;

export const mealMacros = (k: Kitchen, meal: Meal) => meal.items.reduce((sum, item) => add(sum, k.per(item.id), item.n), NONE);
export const dayMacros = (k: Kitchen, day: Day) => day.meals.reduce((sum, meal) => add(sum, mealMacros(k, meal)), NONE);

const BOOSTERS = ["soya", "tofu", "paneer", "egg", "chicken", "dal", "sprouts"];
const PULSES = ["moong", "masoor", "toor", "chana", "kabuli", "urad", "rajma", "lobia", "moth", "lentil", "whiteb", "blackb"];

/** The foods that could make up a meal around one dish. */
export function mealParts(k: Kitchen, slot: SlotPlan, dishId: string | null, pick: () => number, used: Set<string>): Part[] {
  const parts: Part[] = [];
  // Light eaters need a lot of protein from few calories, so they get the leanest foods more often.
  const lean = (k.target.protein * 4) / k.target.kcal > 0.24;
  const dish = dishId ? getRecipe(dishId) : undefined;
  if (dish) {
    const choices = range(dish.min, dish.max, stepOf(dish.id));
    parts.push({ id: dish.id, choices, n: choices[Math.floor((choices.length - 1) / 2)], per: k.per(dish.id), optional: false });
  }
  const side = (id: string, from = 0, most?: number) => {
    const s = getSide(`side:${id}`);
    if (!s || !k.extras.has(id) || parts.some((p) => p.id === `side:${id}`)) return;
    const choices = range(from, most ?? s.max, s.step);
    parts.push({ id: `side:${id}`, choices: from > 0 ? choices : [0, ...choices.slice(1)], n: from, per: k.per(`side:${id}`), optional: from === 0 });
  };
  const oneOf = (ids: string[]) => { const ok = ids.filter((id) => k.extras.has(id)); return ok[Math.floor(pick() * ok.length)]; };
  const dairyDish = !!dish && ["paneer", "curd"].includes(family(dish.id));
  const sweet = !!dish && /drink|balls|bar/.test(`${dish.art} ${dish.unit}`);
  const pulse = !!dish && PULSES.includes(family(dish.id));
  const booster = () => {
    if (sweet) return;
    const ok = BOOSTERS.filter((id) => k.extras.has(id) && !used.has(family(`side:${id}`)) && (!dish || family(dish.id) !== family(`side:${id}`)) && !(id === "dal" && (pulse || !slot.codes.includes("M"))) && !(id === "sprouts" && slot.codes.includes("B")));
    let id = ok[Math.floor(pick() * ok.length)];
    if (!id) return;
    if (lean) {
      const other = ok[Math.floor(pick() * ok.length)];
      const density = (x: string) => k.per(`side:${x}`).protein / k.per(`side:${x}`).kcal;
      if (density(other) > density(id)) id = other;
    }
    side(id);
    used.add(family(`side:${id}`));
  };

  /** Curd suits most meals, so it is held to two a day. */
  const curd = (plain: number) => {
    if (dairyDish || used.has("curd twice") || !k.extras.has("curd")) return false;
    used.add(used.has("curd once") ? "curd twice" : "curd once");
    side(!lean && pick() < plain ? "curd" : "hung");
    return true;
  };

  if (slot.codes.includes("M")) {
    const carbs = (dish?.sides ?? ["r", "c"]).filter((c) => "rcb".includes(c)).map((c) => ({ r: "roti", c: "rice", b: "toast" })[c as "r" | "c" | "b"]);
    const carb = oneOf(carbs) ?? (carbs.length ? oneOf(["rice", "roti"]) : undefined);
    if (carb) side(carb, 1);
    if (!dish?.art.startsWith("salad")) side("salad", 1);
    if (!curd(0.4)) booster();
    booster();
  } else if (slot.codes.includes("B")) {
    if (dish?.sides.includes("b")) side("toast", 1);
    if (slot.after && k.extras.has("whey")) side("whey", 1);
    if (!dairyDish && !sweet && pick() < (lean ? 0.15 : 0.5)) side("milk");
    else if (!curd(0)) booster();
    side("banana", 0, 1);
    booster();
  } else if (slot.slot === "pre") {
    side("banana");
    side("dates");
    if (!dish) side("chana", 1);
  } else {
    if (slot.slot === "post" && k.extras.has("whey")) side("whey", 1);
    else side("whey");
    if (dish?.sides.includes("b")) side("toast", 1);
    if (!dairyDish && pick() < (lean ? 0.15 : 0.5)) side("milk");
    else if (!sweet) curd(0);
    side("banana", 0, 1);
    side("chana", dish ? 0 : 1);
    if (slot.slot === "post" || lean) booster();
  }
  return parts;
}

/** How far a day is from the target. Lower is better. */
export function dayScore(t: Target, total: Macros) {
  const kcal = Math.abs(total.kcal - t.kcal) / t.kcal;
  const short = Math.max(0, t.protein - total.protein) / t.protein;
  const over = Math.max(0, total.protein - t.protein * 1.2) / t.protein;
  const fat = Math.max(0, total.fat - t.fat) / t.fat;
  return (kcal / 0.015) ** 2 + (short / 0.04) ** 2 + (over / 0.1) ** 2 + (fat / 0.05) ** 2;
}

/** Tries every amount for each food in turn until nothing improves. */
function size(t: Target, base: Macros, meals: { parts: Part[]; share: number }[]) {
  const mealTotal = meals.map((m) => m.parts.reduce((s, p) => add(s, p.per, p.n), NONE));
  const total = () => mealTotal.reduce((s, m) => add(s, m), base);
  const score = () => {
    let s = dayScore(t, total());
    meals.forEach((m, i) => {
      s += ((mealTotal[i].kcal - m.share * t.kcal) / (0.07 * t.kcal)) ** 2;
      for (const p of m.parts) if (p.optional && p.n > 0) s += 0.25;
    });
    return s;
  };
  let best = score();
  for (let round = 0; round < 8; round++) {
    let better = false;
    meals.forEach((m, i) => {
      for (const p of m.parts) {
        let keep = p.n;
        for (const n of p.choices) {
          if (n === p.n) continue;
          const before = p.n, was = mealTotal[i];
          mealTotal[i] = add(was, p.per, n - before);
          p.n = n;
          const s = score();
          if (s < best - 1e-6) { best = s; keep = n; better = true; } else { p.n = before; mealTotal[i] = was; }
        }
        p.n = keep;
      }
    });
    if (!better) break;
  }
  return best;
}

export const toMeal = (slot: Slot, parts: Part[]): Meal => ({ slot, items: parts.filter((p) => p.n > 0).map((p) => ({ id: p.id, n: p.n })) });
export const mainOf = (meal: Meal) => meal.items.find((i) => getRecipe(i.id))?.id;

export function buildDay(k: Kitchen, training: boolean, others: Day[], seed: number): Day {
  const pick = random(seed);
  const slots = slotsFor(k.profile, training);
  const usedThisWeek = new Map<string, number>();
  for (const d of others) for (const m of d.meals) { const id = mainOf(m); if (id) usedThisWeek.set(id, (usedThisWeek.get(id) ?? 0) + 1); }
  const pools = slots.map((s) => k.dishes.filter((r) => r.slots.some((c) => s.codes.includes(c))));
  const mainKinds = others.flatMap((d) => d.meals.filter((m) => m.slot === "lunch" || m.slot === "dinner").map((m) => getRecipe(mainOf(m) ?? "")?.cuisine));
  const foreign = mainKinds.filter((c) => c && c !== "Indian").length;

  let best: Meal[] = [], bestDishes: (Recipe | undefined)[] = [], bestScore = Infinity;
  for (let attempt = 0; attempt < 320; attempt++) {
    // The first 100 tries are all new. The rest keep the best day so far and change one meal.
    const change = attempt < 100 ? -1 : Math.floor(pick() * slots.length);
    const chosen: (Recipe | undefined)[] = [];
    const today = new Set<string>(), families = new Set<string>();
    let extra = 0, nonveg = 0, eggs = 0, foreignToday = 0;
    const meals = slots.map((slot, i) => {
      const least = Math.min(...pools[i].filter((r) => !today.has(r.id)).map((r) => usedThisWeek.get(r.id) ?? 0));
      const fresh = pools[i].filter((r) => !today.has(r.id) && (usedThisWeek.get(r.id) ?? 0) === least);
      const kept = change >= 0 && i !== change ? bestDishes[i] : undefined;
      const dish = kept && !today.has(kept.id) ? kept : fresh[Math.floor(pick() * fresh.length)];
      chosen.push(dish);
      if (dish) {
        today.add(dish.id);
        const kin = family(dish.id);
        if (families.has(kin)) extra += 1.5;
        families.add(kin);
        if (dish.diet === "nonveg") nonveg++;
        if (dish.diet === "egg") eggs++;
        if (slot.codes.includes("M") && dish.cuisine !== "Indian") foreignToday++;
      }
      const parts = mealParts(k, slot, dish?.id ?? null, pick, families);
      return { slot: slot.slot, share: slot.share, parts };
    });
    if (foreignToday > 1) extra += 3;
    if (foreignToday && foreign >= 4) extra += 2;
    // People who eat meat or eggs should see them most days, but not at every meal.
    if (k.profile.diet === "nonveg") extra += nonveg === 0 ? 3 : nonveg > 2 ? 2 : 0;
    if (k.profile.diet === "egg") extra += eggs === 0 ? 1.5 : eggs > 2 ? 2 : 0;
    const score = size(k.target, NONE, meals) + extra;
    if (score < bestScore) { bestScore = score; bestDishes = chosen; best = meals.map((m) => toMeal(m.slot, m.parts)); }
  }
  return { training, meals: best };
}

export function buildWeek(k: Kitchen, training: boolean[], seed = 1): Day[] {
  const days: Day[] = [];
  training.forEach((on, i) => days.push(buildDay(k, on, days, seed * 1009 + i * 131)));
  return days;
}

export type Swap = { meal: Meal; macros: Macros; day: Macros; change: number };

/** One dish placed in one meal, sized so the whole day lands as close to the target as it can. */
export function fitDish(k: Kitchen, day: Day, mealIndex: number, dishId: string): Swap & { score: number } {
  const plan = slotsFor(k.profile, day.training)[mealIndex];
  const base = day.meals.reduce((s, m, i) => (i === mealIndex ? s : add(s, mealMacros(k, m))), NONE);
  const now = mealMacros(k, day.meals[mealIndex]).kcal;
  const share = now > 30 ? now / k.target.kcal : plan.share;
  const start = [...dishId].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7);
  let best: { meal: Meal; score: number } | null = null;
  for (let v = 0; v < 6; v++) {
    const parts = mealParts(k, plan, dishId, random(start + v * 13), new Set());
    const score = size(k.target, base, [{ parts, share }]);
    if (!best || score < best.score) best = { meal: toMeal(plan.slot, parts), score };
  }
  const macros = mealMacros(k, best!.meal);
  const total = add(base, macros);
  return { meal: best!.meal, macros, day: total, change: total.kcal - k.target.kcal, score: best!.score };
}

/** Other meals for the same time of day, sized so the whole day still lands on the target. */
export function swapsFor(k: Kitchen, days: Day[], dayIndex: number, mealIndex: number, limit = 8): Swap[] {
  const day = days[dayIndex];
  const now = day.meals[mealIndex];
  const plan = slotsFor(k.profile, day.training)[mealIndex];
  const base = day.meals.reduce((s, m, i) => (i === mealIndex ? s : add(s, mealMacros(k, m))), NONE);
  const nowMacros = mealMacros(k, now);
  const inDay = new Set(day.meals.map(mainOf));
  const week = new Set(days.flatMap((d) => d.meals.map(mainOf)));
  const otherFamilies = new Set(day.meals.filter((_, i) => i !== mealIndex).map((m) => family(mainOf(m) ?? "")));

  const found = k.dishes.filter((r) => r.slots.some((c) => plan.codes.includes(c)) && !inDay.has(r.id)).map((r) => {
    const { score, ...swap } = fitDish(k, day, mealIndex, r.id);
    return { swap, mine: !!r.mine, score: score + (week.has(r.id) ? 1 : 0) + (otherFamilies.has(family(r.id)) ? 1 : 0), kin: family(r.id) };
  }).sort((a, b) => a.score - b.score);

  // A swap may not move the day further from the target than 6% (or 120 kcal on small targets), unless the day was already further out.
  const most = Math.max(k.target.kcal * 0.06, 120, Math.abs(base.kcal + nowMacros.kcal - k.target.kcal));
  const seen = new Map<string, number>(), out: Swap[] = [];
  for (const f of found) {
    if (f.mine) continue;
    if (Math.abs(f.swap.change) > most) continue;
    const n = seen.get(f.kin) ?? 0;
    if (n >= 2 || out.length >= limit) continue;
    seen.set(f.kin, n + 1);
    out.push(f.swap);
  }
  // The person's own dishes are the ones they are most likely to want, so the best three come first.
  const own = found.filter((f) => f.mine).map((f) => f.swap);
  return [...own.slice(0, 3), ...out, ...own.slice(3)];
}

const list = (parts: string[]) => (parts.length < 3 ? parts.join(" and ") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);
const nameOf = (id: string) => getRecipe(id)?.name ?? getSide(id)?.name ?? "";
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Punjabi rajma with rice". Salad and fruit are listed under the name instead. */
export function mealName(meal: Meal) {
  const [first, ...rest] = meal.items;
  if (!first) return "Nothing planned";
  const main = getRecipe(first.id);
  if (!main) return capital(list(meal.items.map((i) => nameOf(i.id))));
  const beside = rest.find((i) => ["side:roti", "side:rice", "side:toast"].includes(i.id));
  return beside ? `${main.name.replace(/ with rice$/, "")} with ${nameOf(beside.id)}` : main.name;
}
export const mealPortions = (meal: Meal) => meal.items.map((i) => portion(i.id, i.n)).join(", ");
