// Calorie and macro estimates for adults. Everything here is a plain calculation with no page code.
import { bmi } from "./bmi.ts";

export type Sex = "female" | "male";
export type Activity = "sitting" | "light" | "feet" | "physical";
export type Goal = "lose" | "recomp" | "maintain" | "build";

export type Body = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  gymDays: number;
  goal: Goal;
};

export type Target = {
  resting: number;
  factor: number;
  maintenance: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Set when the usual cut for the goal would not be sensible for this person. */
  adjusted: "underweight" | "minimum" | null;
};

/** Everyday movement without the gym. 1.2 is the standard figure for a mostly sitting day. */
export const ACTIVITY_FACTOR: Record<Activity, number> = { sitting: 1.2, light: 1.35, feet: 1.5, physical: 1.7 };

/** Added for each gym day a week, so five sessions move someone up about one standard activity level. */
export const PER_GYM_DAY = 0.035;
export const MAX_FACTOR = 1.9;

export const GOAL_CHANGE: Record<Goal, number> = { lose: -0.2, recomp: -0.1, maintain: 0, build: 0.1 };

export const PROTEIN_PER_KG = 1.8;
export const FAT_SHARE = 0.25;
const MINIMUM: Record<Sex, number> = { female: 1200, male: 1500 };

const toTen = (n: number) => Math.round(n / 10) * 10;

/** Mifflin-St Jeor resting calories. */
export function restingCalories({ sex, age, heightCm, weightKg }: Pick<Body, "sex" | "age" | "heightCm" | "weightKg">) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
}

export function activityFactor(activity: Activity, gymDays: number) {
  return Math.min(MAX_FACTOR, ACTIVITY_FACTOR[activity] + gymDays * PER_GYM_DAY);
}

export function calculateTarget(body: Body): Target {
  const resting = restingCalories(body);
  const factor = activityFactor(body.activity, body.gymDays);
  const maintenance = toTen(resting * factor);
  const squareMetres = (body.heightCm / 100) ** 2;

  let kcal = toTen(maintenance * (1 + GOAL_CHANGE[body.goal]));
  let adjusted: Target["adjusted"] = null;
  if (kcal < maintenance) {
    const lowest = Math.min(maintenance, MINIMUM[body.sex]);
    if (bmi(body.weightKg, body.heightCm) < 18.5) {
      kcal = maintenance;
      adjusted = "underweight";
    } else if (kcal < lowest) {
      kcal = lowest;
      adjusted = "minimum";
    }
  }

  // Protein needs follow lean mass, so weight above a BMI of 30 is not counted.
  const protein = Math.round(PROTEIN_PER_KG * Math.min(body.weightKg, 30 * squareMetres));
  const fat = Math.round((kcal * FAT_SHARE) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { resting: Math.round(resting), factor, maintenance, kcal, protein, carbs, fat, adjusted };
}
