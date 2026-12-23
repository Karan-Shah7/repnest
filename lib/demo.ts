// Made-up people for the demo.
import type { Setup } from "./workout.ts";
import { type Answers, EMPTY } from "./profile.ts";

export type Sample = { id: string; name: string; about: string; food: string; answers: Answers; workout: Omit<Setup, "goal">; strength: number; half?: true };
export const SAMPLES: Sample[] = [
  { id: "asha", name: "Asha", about: "Losing fat, trains 3 mornings a week", food: "Pure veg",
    answers: { ...EMPTY, sex: "female", age: "29", cm: "160", weight: "66", activity: "sitting", gymDays: 3, gymTime: "morning", goal: "lose", diet: "veg" }, workout: { prefer: "mix", level: 1, place: "dumbbells", days: [0, 2, 4], minutes: 45 }, strength: 0.5, half: true },
  { id: "rohan", name: "Rohan", about: "Losing fat and building muscle, trains 5 evenings a week", food: "Eggetarian",
    answers: { ...EMPTY, sex: "male", age: "26", cm: "174", weight: "76", activity: "light", gymDays: 5, gymTime: "evening", goal: "recomp", diet: "egg" }, workout: { prefer: "mix", level: 2, place: "gym", days: [0, 1, 2, 3, 4], minutes: 60 }, strength: 1 },
  { id: "imran", name: "Imran", about: "Building muscle, trains 4 evenings a week", food: "Non-veg",
    answers: { ...EMPTY, sex: "male", age: "23", cm: "178", weight: "65", activity: "light", gymDays: 4, gymTime: "evening", goal: "build", diet: "nonveg", whey: true }, workout: { prefer: "mix", level: 2, place: "gym", days: [0, 1, 3, 4], minutes: 75 }, strength: 1.1 },
];
