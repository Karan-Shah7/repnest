// When what someone ate does not fit the plan, finds new meals for the rest of today. No page code here.
import { type Ate, ateMeal, sumOf } from "./food-log.ts";
import { type Day, type Kitchen, type Meal, type Part, type Slot, dayScore, mainOf, mealMacros, mealParts, random, range, slotsFor, toMeal } from "./plan.ts";
import { type Macros, NONE, add, family, getRecipe, getSide, stepOf } from "./recipes.ts";

/** A meal never shrinks below, or grows above, this share of what was planned. Skipping or barely eating is never suggested. */
export const LEAST = 0.6, MOST = 1.5;

/** eaten: logged from the plan. skipped: said so. instead: something else of a similar size was logged. late: its time has passed and nothing is logged. */
export type State = "eaten" | "skipped" | "instead" | "late" | "coming";

const minutes = (time: string) => { const [, h, m, half] = /(\d+):(\d+) (am|pm)/.exec(time)!; return (Number(h) % 12 + (half === "pm" ? 12 : 0)) * 60 + Number(m); };

/** Where each planned meal of today stands. "clock" is minutes since midnight. */
export function states(k: Kitchen, day: Day, eaten: Ate[], skipped: Slot[], clock: number): State[] {
  const slots = slotsFor(k.profile, day.training);
  const last = day.meals.reduce((at, m, i) => (eaten.some((e) => e.slot === m.slot) ? i : at), -1);
  return day.meals.map((meal, i) => {
    if (ateMeal(eaten, meal.slot)) return "eaten";
    if (skipped.includes(meal.slot)) return "skipped";
    if (sumOf(eaten.filter((e) => e.slot === meal.slot)).kcal >= mealMacros(k, meal).kcal * 0.5) return "instead";
    return i < last || (slots[i + 1] && clock >= minutes(slots[i + 1].time)) ? "late" : "coming";
  });
}

export type Outlook = {
  states: State[];
  /** Eaten so far plus late meals, which are counted as eaten until someone says they skipped them. */
  sure: Macros;
  /** How the day ends if the rest of the plan is followed. */
  end: Macros;
  /** Calories over the target at the end of the day. Below zero means under. */
  off: number;
  /** Far enough from the target to be worth mentioning. */
  far: boolean;
  /** Protein grams the day would end short, when that is worth mentioning. */
  short: number;
};
export function outlook(k: Kitchen, day: Day, eaten: Ate[], skipped: Slot[], clock: number): Outlook {
  const list = states(k, day, eaten, skipped, clock), t = k.target;
  const planned = (state: State) => day.meals.reduce((sum, m, i) => (list[i] === state ? add(sum, mealMacros(k, m)) : sum), NONE);
  const sure = add(sumOf(eaten), planned("late")), end = add(sure, planned("coming"));
  const off = end.kcal - t.kcal, short = t.protein - end.protein;
  return { states: list, sure, end, off, far: Math.abs(off) > Math.max(150, t.kcal * 0.07), short: short > t.protein * 0.18 ? short : 0 };
}

export type Suggestion = { meals: Meal[]; end: Macros; /** Slots with a different dish and not only new portions. */ swapped: Slot[] };
type Sized = { slot: Slot; parts: Part[]; goal: number; low: number; high: number };
type Room = { base: Macros; target: Kitchen["target"]; meals: Sized[]; index: number[] };

/** The coming meals with every portion they could take, and what they should add up to. */
function room(k: Kitchen, day: Day, plan: Day, o: Outlook): Room | null {
  const index = day.meals.flatMap((_, i) => (o.states[i] === "coming" ? [i] : []));
  if (!index.length) return null;
  // The limits follow the week plan and not an earlier change, so changing twice cannot shrink a meal twice.
  const usual = index.map((i) => mealMacros(k, plan.meals[i])), all = usual.reduce((s, m) => add(s, m), NONE);
  const ratio = Math.min(MOST - 0.1, Math.max(LEAST + 0.05, (k.target.kcal - o.sure.kcal) / all.kcal));
  const meals = index.map((i, x): Sized => ({
    slot: day.meals[i].slot, goal: usual[x].kcal * ratio, low: usual[x].kcal * LEAST, high: usual[x].kcal * MOST,
    parts: day.meals[i].items.map(({ id, n }) => {
      const dish = getRecipe(id), side = getSide(id), step = stepOf(id);
      // The dish, its roti or rice, and salad stay. Other extras can go.
      const stays = !!dish || day.meals[i].items.length === 1 || ["side:roti", "side:rice", "side:toast", "side:salad"].includes(id);
      const choices = range(dish ? Math.min(dish.min, n) : step, Math.max(dish?.max ?? side?.max ?? n, n), step);
      return { id, n, per: k.per(id), optional: !stays, choices: [...(stays ? [] : [0]), ...choices, ...(choices.includes(n) ? [] : [n])] };
    }),
  }));
  // Aims for what the coming meals can really reach. Otherwise a big lunch would push dinner down to nothing.
  const target = { ...k.target, kcal: o.sure.kcal + all.kcal * ratio, protein: Math.min(k.target.protein, o.sure.protein + all.protein * 1.3), fat: Math.max(k.target.fat, o.sure.fat + all.fat * ratio) };
  return { base: o.sure, target, meals, index };
}

/** Tries every portion in turn until nothing improves. Returns null when a meal ends up too small or too big. */
function fit({ base, target, meals }: Room): { meals: Meal[]; end: Macros; score: number } | null {
  const start = meals.map((m) => m.parts.map((p) => p.n)), now = start.map((list) => [...list]);
  const sums = meals.map((m, i) => m.parts.reduce((s, p, j) => add(s, p.per, now[i][j]), NONE));
  const score = () => {
    let s = dayScore(target, sums.reduce((a, m) => add(a, m), base));
    meals.forEach((m, i) => {
      s += ((sums[i].kcal - m.goal) / (0.25 * m.goal)) ** 2;
      if (sums[i].kcal < m.low) s += 50 + ((m.low - sums[i].kcal) / 20) ** 2;
      if (sums[i].kcal > m.high) s += 50 + ((sums[i].kcal - m.high) / 20) ** 2;
      now[i].forEach((n, j) => { if (n !== start[i][j]) s += 0.2; });
    });
    return s;
  };
  let best = score();
  for (let round = 0, better = true; better && round < 8; round++) {
    better = false;
    meals.forEach((m, i) => m.parts.forEach((p, j) => {
      for (const n of p.choices) {
        const was = now[i][j], sum = sums[i];
        if (n === was) continue;
        now[i][j] = n; sums[i] = add(sum, p.per, n - was);
        const s = score();
        if (s < best - 1e-6) { best = s; better = true; } else { now[i][j] = was; sums[i] = sum; }
      }
    }));
  }
  if (meals.some((m, i) => sums[i].kcal < m.low - 1 || sums[i].kcal > m.high + 1)) return null;
  return { meals: meals.map((m, i) => toMeal(m.slot, m.parts.map((p, j) => ({ ...p, n: now[i][j] })))), end: sums.reduce((a, m) => add(a, m), base), score: best };
}

const same = (a: Meal, b: Meal) => JSON.stringify(a.items) === JSON.stringify(b.items);
/** Worth offering only when the day really ends closer to the target. */
function helps(k: Kitchen, o: Outlook, end: Macros) {
  const before = Math.abs(o.off), after = Math.abs(end.kcal - k.target.kcal);
  const protein = Math.min(k.target.protein, end.protein) - Math.min(k.target.protein, o.end.protein);
  return (o.far && before - after >= 60 && protein > -k.target.protein * 0.15) || (o.short > 0 && protein >= 10 && after <= Math.max(before, k.target.kcal * 0.05));
}

/** The same meals with new portions, or null when that does not help. "plan" is the planned day before any earlier change. */
export function portions(k: Kitchen, day: Day, plan: Day, o: Outlook): Suggestion | null {
  const r = room(k, day, plan, o), found = r && fit(r);
  if (!r || !found || !helps(k, o, found.end)) return null;
  const meals = found.meals.filter((m, x) => !same(m, day.meals[r.index[x]]));
  return meals.length ? { meals, end: found.end, swapped: [] } : null;
}

/** New portions first when they do the job, then ways that swap one of the coming meals for another dish. */
export function suggestions(k: Kitchen, days: Day[], today: number, plan: Day, eaten: Ate[], o: Outlook, limit = 5): Suggestion[] {
  const day = days[today], r = room(k, day, plan, o);
  if (!r) return [];
  const slots = slotsFor(k.profile, day.training);
  const taken = new Set([...day.meals.map(mainOf), ...eaten.map((e) => e.ref)]), week = new Set(days.flatMap((d) => d.meals.map(mainOf)));
  const kin = new Set(day.meals.map((m) => family(mainOf(m) ?? "")));
  const found: { s: Suggestion; score: number; dish: string }[] = [];
  r.index.forEach((i, x) => {
    for (const dish of k.dishes) {
      if (taken.has(dish.id) || !dish.slots.some((c) => slots[i].codes.includes(c))) continue;
      const seed = [...dish.id].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7);
      let best: ReturnType<typeof fit> = null;
      for (let v = 0; v < 3; v++) {
        const parts = mealParts(k, slots[i], dish.id, random(seed + v * 13), new Set());
        const one = fit({ ...r, meals: r.meals.map((m, y) => (y === x ? { ...m, parts } : m)) });
        if (one && (!best || one.score < best.score)) best = one;
      }
      if (!best || !helps(k, o, best.end)) continue;
      const meals = best.meals.filter((m, y) => !same(m, day.meals[r.index[y]]));
      found.push({ s: { meals, end: best.end, swapped: [day.meals[i].slot] }, dish: dish.id, score: best.score + (dish.mine ? -1 : 0) + (week.has(dish.id) ? 1 : 0) + (kin.has(family(dish.id)) ? 1 : 0) });
    }
  });
  found.sort((a, b) => a.score - b.score);
  const seen = new Set<string>(), out: Suggestion[] = [], first = portions(k, day, plan, o);
  for (const { s, dish } of found) {
    if (out.length >= limit || seen.has(family(dish))) continue;
    seen.add(family(dish));
    out.push(s);
  }
  if (!first) return out;
  // New portions alone change the least, so they come first unless another dish gets much closer.
  const miss = (s: Suggestion) => Math.abs(s.end.kcal - k.target.kcal);
  return out[0] && miss(first) - miss(out[0]) > k.target.kcal * 0.05 ? [out[0], first, ...out.slice(1)] : [first, ...out];
}
