// One file with everything a person has saved: answers, diet plan, workout plan, workout logs, food log and own recipes.
import { type MyRecipe, cleanList } from "./my-recipes.ts";
import { type FoodLog, cleanFood } from "./food-log.ts";
import { type Log, cleanLog } from "./log.ts";
import { type WorkoutPlan, cleanWorkout } from "./workout.ts";
import { type Answers, clean, toProfile } from "./profile.ts";

export type Backup = { app: "repnest"; version: 1; saved: string; answers: Answers; plan: unknown; workout: WorkoutPlan | null; log: Log; food: FoodLog; recipes: MyRecipe[] };

export const makeBackup = (answers: Answers, plan: unknown, recipes: MyRecipe[], workout: WorkoutPlan | null = null, log: Log = {}, food: FoodLog = {}, now = new Date()): Backup =>
  ({ app: "repnest", version: 1, saved: now.toISOString(), answers, plan, workout, log, food, recipes });

/** Reads a backup file. The plan is checked again when the diet plan opens. */
export function readBackup(text: string): Backup | null {
  try {
    const b = JSON.parse(text) as Partial<Backup> | null;
    if (b?.app !== "repnest" || b.version !== 1) return null;
    const answers = clean(b.answers);
    if (!toProfile(answers)) return null;
    const saved = typeof b.saved === "string" && !Number.isNaN(Date.parse(b.saved)) ? b.saved : "";
    return { app: "repnest", version: 1, saved, answers, plan: b.plan && typeof b.plan === "object" ? b.plan : null, workout: cleanWorkout(b.workout), log: cleanLog(b.log), food: cleanFood(b.food), recipes: cleanList(b.recipes) };
  } catch { return null; }
}
