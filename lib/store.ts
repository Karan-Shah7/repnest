// The browser's own storage. Every saved change is announced, so it can also be copied to the person's account.
export const KEYS = { answers: "repnest.answers.v1", plan: "repnest.plan.v1", recipes: "repnest.mine.v1", workout: "repnest.workout.v1", log: "repnest.log.v1", food: "repnest.food.v1", sync: "repnest.sync.v1", session: "repnest.session", asked: "repnest.asked", demo: "repnest.demo" } as const;
export const CHANGED = "repnest:changed";
export const DEMO_CHANGED = "repnest:demo";

/** The demo lives in this tab only (sessionStorage), so it can never touch real answers, plans or accounts. */
export const demoOn = () => { try { return sessionStorage.getItem(KEYS.demo) === "1"; } catch { return false; } };
const place = () => (demoOn() ? sessionStorage : localStorage);

/** Returns false when this browser blocks storage. */
export function startDemo(answers: object) {
  try {
    endDemo();
    sessionStorage.setItem(KEYS.answers, JSON.stringify(answers));
    sessionStorage.setItem(KEYS.demo, "1");
  } catch { return false; }
  dispatchEvent(new Event(DEMO_CHANGED));
  return true;
}
export function endDemo() {
  if (!demoOn()) return;
  for (const key of [KEYS.demo, KEYS.answers, KEYS.plan, KEYS.recipes, KEYS.workout, KEYS.log, KEYS.food]) sessionStorage.removeItem(key);
  dispatchEvent(new Event(DEMO_CHANGED));
}

/** Throws when the browser blocks storage or the saved text is damaged. */
export const read = (key: string): unknown => JSON.parse(place().getItem(key) ?? "null");

/** Returns false when the browser will not store anything, for example in some private windows. */
export function write(key: string, value: unknown) {
  const demo = demoOn();
  try {
    const text = JSON.stringify(value);
    if (place().getItem(key) === text) return true;
    place().setItem(key, text);
  } catch { return false; }
  if (!demo) dispatchEvent(new Event(CHANGED));
  return true;
}
