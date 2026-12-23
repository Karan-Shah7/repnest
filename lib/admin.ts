// Reads and words the answer behind the admin page. No page code here.
export type Person = { id: string; email: string; name: string; joined: string; active: string; workouts: number; food: number };
export type Overview = { total: number; fresh: number; active: number; people: Person[] };

const num = (v: unknown) => (typeof v === "number" && v >= 0 ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function readOverview(raw: unknown): Overview {
  const o = (raw ?? {}) as Record<string, unknown>, list = Array.isArray(o.people) ? (o.people as Record<string, unknown>[]) : [];
  return {
    total: num(o.total), fresh: num(o.fresh), active: num(o.active),
    people: list.map((p) => ({ id: str(p.id), email: str(p.email), name: str(p.name).trim(), joined: str(p.joined), active: str(p.active), workouts: num(p.workouts), food: num(p.food) })),
  };
}

export function find(people: Person[], text: string): Person[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return people.filter((p) => words.every((w) => `${p.name} ${p.email}`.toLowerCase().includes(w)));
}

/** "Active today", "Active yesterday", "Active 5 days ago" or "Active 3 months ago", by the calendar of the person looking. */
export function since(at: string, now: number): string {
  const midnight = (t: number) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const days = Math.max(0, Math.round((midnight(now) - midnight(Date.parse(at))) / 864e5));
  if (!Number.isFinite(days)) return "Not active yet";
  if (days < 2) return days ? "Active yesterday" : "Active today";
  if (days < 60) return `Active ${days} days ago`;
  return `Active ${Math.floor(days / 30)} months ago`;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
export const workText = (p: Pick<Person, "workouts" | "food">) => (p.workouts || p.food ? `${count(p.workouts, "workout")}, ${count(p.food, "food day")}` : "Nothing logged this week");
