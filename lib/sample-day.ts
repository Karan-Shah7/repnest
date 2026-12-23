// Sample numbers for the landing page preview only. Real plans come from the diet planner.
export const TARGET = { kcal: 2250, protein: 130, carbs: 293, fat: 62 };

export const MEALS = [
  { name: "Moong dal chilla with paneer", kcal: 481, protein: 32, carbs: 50, fat: 17 },
  { name: "Rajma chawal with curd", kcal: 636, protein: 28, carbs: 104, fat: 12 },
  { name: "Banana peanut butter toast", kcal: 294, protein: 9, carbs: 42, fat: 10 },
  { name: "Whey lassi", kcal: 260, protein: 30, carbs: 26, fat: 4 },
  { name: "Soya keema with roti", kcal: 579, protein: 31, carbs: 71, fat: 19 },
];

export const EATEN = 2;
export const eatenTotal = (key: "kcal" | "protein" | "carbs" | "fat") =>
  MEALS.slice(0, EATEN).reduce((sum, meal) => sum + meal[key], 0);
