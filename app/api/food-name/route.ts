// Estimates calories from the name of a food with Cloudflare Workers AI. The AI key stays here on the server. Names are not stored or logged.
import { Used, askAI, loginOf, ready, take } from "@/lib/ai-service";
import { NAME_PROMPT, NAME_SCHEMA, type NameAnswer, readAsked, readEstimate } from "@/lib/estimate";

export const maxDuration = 60;

const say = (answer: NameAnswer, status = 200) => Response.json(answer, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  if (!ready()) return say({ ok: false, why: "off" }, 503);
  const who = loginOf(request);
  if (!who) return say({ ok: false, why: "login" }, 401);
  const sent = Number(request.headers.get("content-length") ?? 0) <= 1000 ? await request.text().catch(() => "") : "";
  let asked = null;
  try { asked = sent.length <= 1000 ? readAsked(JSON.parse(sent)) : null; } catch { /* Not from our page. */ }
  if (!asked) return say({ ok: false, why: "name" }, 400);

  let left: number | "login";
  try { left = await take("take_estimate", who); } catch (e) { console.error("food name:", (e as Error).message); return say({ ok: false, why: "failed" }, 502); }
  if (left === "login") return say({ ok: false, why: "login" }, 401);
  if (left === -1) return say({ ok: false, why: "limit", left: 0 }, 429);
  if (left === -2) return say({ ok: false, why: "busy" }, 429);

  const end = Date.now() + 40000;
  // The answer is damaged now and then, so it is asked once more.
  for (let go = 0; go < 2 && end - Date.now() > 5000; go++) {
    try {
      const food = readEstimate(await askAI([{ role: "system", content: NAME_PROMPT }, { role: "user", content: JSON.stringify(asked) }], NAME_SCHEMA, { ms: Math.min(25000, end - Date.now()), tokens: 300, heat: go ? 0.4 : 0.1 }), asked);
      if (food === "notfood") return say({ ok: false, why: "notfood", left });
      if (food) return say({ ok: true, food, left });
    } catch (e) { if (e instanceof Used) return say({ ok: false, why: "busy", left }, 502); console.error("food name:", (e as Error).message); }
  }
  return say({ ok: false, why: "failed", left }, 502);
}
