// Body mass index for adults: weight in kg divided by height in metres squared.

export type Ranges = "indian" | "who";
export type Category = "under" | "healthy" | "over" | "obese";
export const CATEGORIES: Category[] = ["under", "healthy", "over", "obese"];

/**
 * The BMI at which each category after "under" begins.
 * who: World Health Organization. indian: 2009 consensus statement for Asian Indians (23 and 25),
 * with the WHO underweight line kept because it is the more careful of the two.
 */
export const STARTS: Record<Ranges, [healthy: number, over: number, obese: number]> = {
  indian: [18.5, 23, 25],
  who: [18.5, 25, 30],
};

/** Rounded to one decimal, so the category always agrees with the number people see. */
export const bmi = (weightKg: number, heightCm: number) => Math.round((weightKg / (heightCm / 100) ** 2) * 10 + 1e-9) / 10;

export const categoryOf = (value: number, ranges: Ranges): Category =>
  CATEGORIES[STARTS[ranges].filter((start) => value >= start).length];

/** Explains, in plain words, when the two sets of ranges give different answers. */
export function disagreement(value: number): string | null {
  const who = categoryOf(value, "who"), indian = categoryOf(value, "indian");
  if (who === indian) return null;
  const name = who === "healthy" ? "Healthy" : value < STARTS.who[1] + 2 ? "Slightly overweight" : "Overweight";
  return `${name} by WHO ranges. Indian ranges are stricter and count this as ${indian === "obese" ? "obese" : "overweight"}, because health risks can start earlier for people of South Asian background.`;
}

/** First and last whole-number weight in each category. `unitKg` is the size of one unit in kg. */
export function weightBands(heightCm: number, ranges: Ranges, unitKg = 1) {
  const firstIn = (start: number) => {
    let n = Math.max(1, Math.floor((start * (heightCm / 100) ** 2) / unitKg) - 2);
    while (bmi(n * unitKg, heightCm) < start) n++;
    return n;
  };
  const [healthy, over, obese] = STARTS[ranges].map(firstIn);
  return { under: [null, healthy - 1], healthy: [healthy, over - 1], over: [over, obese - 1], obese: [obese, null] } as Record<Category, [number | null, number | null]>;
}
