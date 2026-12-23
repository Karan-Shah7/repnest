import { type Day, type Kitchen, buildDay, buildWeek, slotsFor, swapsFor, usualTraining } from "./plan.ts";
import type { Profile } from "./profile.ts";
import { getRecipe, getSide } from "./recipes.ts";
import { KEYS, read, write } from "./store.ts";
import { loadWorkout, trainingWeek } from "./workout.ts";

export type SavedPlan = { version: 1; for: string; seed: number; days: Day[];
  /** The same weekday's meals for when it is a rest day instead of a training day, or the other way round. */
  other?: Record<string, Day> };
const KEY = KEYS.plan;

/** A plan belongs to one set of answers. Changing them means a new plan. */
export const planKey = (p: Profile) => JSON.stringify([p.sex, p.age, p.heightCm, p.weightKg, p.activity, p.gymDays, p.gymTime, p.goal, p.diet, p.avoid, p.whey]);

export function newPlan(k: Kitchen, seed = 1, training = usualTraining(k.profile.gymDays)): SavedPlan {
  return { version: 1, for: planKey(k.profile), seed, days: buildWeek(k, training, seed) };
}

/** Returns the saved plan only if it fits these answers and every food in it is still allowed. */
export function readPlan(saved: unknown, k: Kitchen): SavedPlan | null {
  const plan = saved as SavedPlan | null;
  if (!plan || plan.version !== 1 || plan.for !== planKey(k.profile) || !Array.isArray(plan.days) || plan.days.length !== 7) return null;
  const dishes = new Set(k.dishes.map((d) => d.id));
  // An own recipe that was deleted, or no longer fits, only costs its own meal and not the whole plan.
  const gone: [number, number][] = [];
  const fits = plan.days.every((day, d) => {
    const slots = slotsFor(k.profile, day?.training);
    return Array.isArray(day?.meals) && day.meals.length === slots.length && day.meals.every((meal, i) =>
      meal?.slot === slots[i].slot && Array.isArray(meal.items) && meal.items.length > 0 && meal.items.every((item) =>
        typeof item?.n === "number" && item.n > 0 && item.n <= 20 &&
        typeof item.id === "string" && (item.id.startsWith("my-") && !dishes.has(item.id) ? gone.push([d, i]) > 0 : getRecipe(item.id) ? dishes.has(item.id) : !!getSide(item.id) && k.extras.has(getSide(item.id)!.id))));
  });
  if (!fits) return null;
  let days = plan.days;
  for (const [d, i] of gone) {
    const next = swapsFor(k, days, d, i).sort((a, b) => Math.abs(a.change) - Math.abs(b.change))[0];
    if (!next) return null;
    days = days.map((day, x) => (x === d ? { ...day, meals: day.meals.map((m, y) => (y === i ? next.meal : m)) } : day));
  }
  return { ...plan, days };
}

export function loadPlan(k: Kitchen): SavedPlan | null {
  try { return readPlan(read(KEY), k); } catch { return null; }
}
/** Turns days into training or rest days. Meals someone had before for that kind of day come back. */
export function followDays(k: Kitchen, plan: SavedPlan, training: boolean[]): SavedPlan {
  if (!k.profile.gymTime) return plan;
  return training.reduce((p, on, i) => {
    if (p.days[i].training === on) return p;
    const put = (day: Day) => p.days.map((d, j) => (j === i ? day : d));
    const old = p.other?.[i];
    let days: Day[] | undefined;
    if (old?.training === on) try { days = readPlan({ ...p, days: put(old) }, k)?.days; } catch { /* Damaged, so make new meals. */ }
    days ??= put(buildDay(k, on, p.days.filter((_, j) => j !== i), p.seed * 1009 + i * 131 + (on ? 7 : 11)));
    return { ...p, days, other: { ...p.other, [i]: p.days[i] } };
  }, plan);
}
/** The saved diet plan, or a new one, with training days taken from the workout plan when there is one. */
export function openPlan(k: Kitchen, today: Date): { plan: SavedPlan; changed: number[]; follows: boolean } {
  const workout = loadWorkout(), training = workout ? trainingWeek(workout, today) : undefined, saved = loadPlan(k);
  if (!saved) return { plan: newPlan(k, 1, training), changed: [], follows: !!workout };
  const plan = training ? followDays(k, saved, training) : saved;
  return { plan, changed: plan.days.flatMap((d, i) => (d.training !== saved.days[i].training ? [i] : [])), follows: !!workout };
}
export const savePlan = (plan: SavedPlan) => write(KEY, plan);
