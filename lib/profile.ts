import { KEYS, read, write } from "./store.ts";
import type { Activity, Body, Goal, Sex } from "./calculator.ts";

export type Diet = "veg" | "egg" | "nonveg";
export type GymTime = "morning" | "afternoon" | "evening";

/** Answers as typed. Kept as text so a half-finished setup can be saved and picked up again. */
export type Answers = {
  sex: Sex | null;
  age: string;
  heightUnit: "cm" | "ft";
  cm: string;
  feet: string;
  inches: string;
  weightUnit: "kg" | "lb";
  weight: string;
  activity: Activity | null;
  gymDays: number | null;
  gymTime: GymTime | null;
  goal: Goal | null;
  diet: Diet | null;
  avoid: string[];
  avoidOther: string;
  whey: boolean;
};

export type Profile = Body & { gymTime: GymTime | null; diet: Diet; avoid: string[]; whey: boolean };

export const EMPTY: Answers = {
  sex: null, age: "", heightUnit: "cm", cm: "", feet: "", inches: "", weightUnit: "kg", weight: "",
  activity: null, gymDays: null, gymTime: null, goal: null, diet: null, avoid: [], avoidOther: "", whey: false,
};

export const LB = 0.45359237;
export const STEPS = ["sex", "age", "height", "weight", "activity", "gym", "goal", "food"] as const;
export type Step = (typeof STEPS)[number];

const number = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN);
const within = (n: number, low: number, high: number) => n >= low && n <= high;

export function heightCm(a: Answers) {
  if (a.heightUnit === "cm") return number(a.cm);
  const inches = a.inches.trim() === "" ? 0 : number(a.inches);
  return inches < 12 ? (number(a.feet) * 12 + inches) * 2.54 : NaN;
}
export const weightKg = (a: Answers) => number(a.weight) * (a.weightUnit === "lb" ? LB : 1);

/** What is wrong with a step, in words for the person, or null when it is fine. */
export function problem(step: Step, a: Answers): string | null {
  switch (step) {
    case "sex": return a.sex ? null : "Choose one to continue.";
    case "age": {
      const age = number(a.age);
      if (Number.isInteger(age) && age < 18) return "RepNest is for adults aged 18 and over.";
      return Number.isInteger(age) && age <= 100 ? null : "Enter your age in whole years, up to 100.";
    }
    case "height": return within(heightCm(a), 120, 230) ? null
      : a.heightUnit === "cm" ? "Enter a height between 120 and 230 cm." : "Enter a height between 4 ft and 7 ft 6 in, with inches from 0 to 11.";
    case "weight": return within(weightKg(a), 30, 300) ? null
      : a.weightUnit === "kg" ? "Enter a weight between 30 and 300 kg." : "Enter a weight between 67 and 661 lb.";
    case "activity": return a.activity ? null : "Choose the one that fits best.";
    case "gym":
      if (a.gymDays === null) return "Choose how many days you train.";
      return a.gymDays > 0 && !a.gymTime ? "Choose when you usually train." : null;
    case "goal": return a.goal ? null : "Choose a goal to continue.";
    case "food": return a.diet ? null : "Choose what you eat to continue.";
  }
}

export const firstUnfinished = (a: Answers) => {
  const i = STEPS.findIndex((step) => problem(step, a));
  return i < 0 ? STEPS.length : i;
};

export function toProfile(a: Answers): Profile | null {
  if (firstUnfinished(a) < STEPS.length) return null;
  const other = a.avoid.includes("other") ? a.avoidOther.split(",").map((s) => s.trim()).filter(Boolean) : [];
  return {
    sex: a.sex!, age: number(a.age), heightCm: heightCm(a), weightKg: weightKg(a), activity: a.activity!,
    gymDays: a.gymDays!, gymTime: a.gymDays ? a.gymTime : null, goal: a.goal!, diet: a.diet!,
    avoid: [...a.avoid.filter((x) => x !== "other"), ...other],
    whey: a.whey && !a.avoid.includes("milk"),
  };
}

const KEY = KEYS.answers;
const ONE_OF: Partial<Record<keyof Answers, readonly unknown[]>> = {
  sex: ["female", "male"], heightUnit: ["cm", "ft"], weightUnit: ["kg", "lb"],
  activity: ["sitting", "light", "feet", "physical"], gymDays: [0, 1, 2, 3, 4, 5, 6, 7],
  gymTime: ["morning", "afternoon", "evening"], goal: ["lose", "recomp", "maintain", "build"], diet: ["veg", "egg", "nonveg"],
};

/** Rebuilds answers from saved data, dropping anything that is not a value we know. */
export function clean(saved: unknown): Answers {
  const from = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...EMPTY };
  for (const key of Object.keys(EMPTY) as (keyof Answers)[]) {
    const value = from[key];
    const allowed = ONE_OF[key];
    if (key === "avoid") out[key] = Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
    else if (allowed ? allowed.includes(value) : typeof value === typeof EMPTY[key]) out[key] = value;
  }
  return out as Answers;
}

export function loadAnswers(): Answers {
  try { return clean(read(KEY)); } catch { return EMPTY; }
}
export const saveAnswers = (a: Answers) => write(KEY, a);
/** Where someone goes after logging in or leaving the demo. */
export const nextPage = () => (toProfile(loadAnswers()) ? "/plan" : "/start");
