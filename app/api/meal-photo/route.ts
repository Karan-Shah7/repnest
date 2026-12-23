// Reads a meal photo with Cloudflare Workers AI. The AI key stays here on the server. The photo is passed on and never stored or logged.
import { Used, askAI, count, loginOf, ready, take } from "@/lib/ai-service";
import { MOST_BYTES, PROMPT, type PhotoAnswer, SCHEMA, readReply } from "@/lib/photo";

export const maxDuration = 60;

const say = (answer: PhotoAnswer, status = 200) => Response.json(answer, { status, headers: { "cache-control": "no-store" } });

/** Reads the photo without taking in more than a photo from our page can be. */
async function body(request: Request): Promise<Buffer | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MOST_BYTES || !request.body) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) { size += part.length; if (size > MOST_BYTES) return null; parts.push(part); }
  const all = Buffer.concat(parts);
  return all.length > 500 && all[0] === 0xff && all[1] === 0xd8 && all[2] === 0xff ? all : null;
}

const read = async (photo: Buffer, ms: number) =>
  readReply(await askAI([{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${photo.toString("base64")}` } }] }], SCHEMA, { ms, tokens: 2000 }));

export async function POST(request: Request) {
  if (!ready()) return say({ ok: false, why: "off" }, 503);
  const who = loginOf(request);
  if (!who) return say({ ok: false, why: "login" }, 401);
  const photo = await body(request).catch(() => null);
  if (!photo) return say({ ok: false, why: "photo" }, 400);

  // The database checks who this is and counts the photo in one step, so nobody can go past their number.
  let left: number | "login";
  try { left = await take("take_photo", who); } catch (e) { console.error("meal photo:", (e as Error).message); return say({ ok: false, why: "failed" }, 502); }
  if (left === "login") return say({ ok: false, why: "login" }, 401);
  if (left === -1) return say({ ok: false, why: "limit", left: 0 }, 429);
  if (left === -2) return say({ ok: false, why: "busy" }, 429);

  const end = Date.now() + 48000;
  let why: "busy" | "failed" = "failed";
  // The answer is damaged now and then, so it is asked once more.
  for (let go = 0; go < 2 && end - Date.now() > 8000; go++) {
    try { const reading = await read(photo, Math.min(30000, end - Date.now())); if (reading) return say({ ok: true, reading, left }); }
    catch (e) { if (e instanceof Used) { why = "busy"; break; } console.error("meal photo:", (e as Error).message); }
  }
  const back = await count("return_photo", who).then((r) => r.ok, () => false);
  return say({ ok: false, why, left: back ? left + 1 : left }, 502);
}
