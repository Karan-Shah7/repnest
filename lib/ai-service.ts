// Asks Cloudflare Workers AI. Only for code that runs on the server, because it uses the private key.
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** The free allowance is used up for today. */
export class Used extends Error {}

export async function askAI(messages: unknown[], schema: object, { ms, tokens, heat = 0.2 }: { ms: number; tokens: number; heat?: number }): Promise<unknown> {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, signal: AbortSignal.timeout(ms), cache: "no-store",
    body: JSON.stringify({ messages, temperature: heat, max_completion_tokens: tokens, chat_template_kwargs: { enable_thinking: false }, response_format: { type: "json_schema", json_schema: { name: "food", schema, strict: true } } }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const why = JSON.stringify(j?.errors ?? "").slice(0, 200);
    if (/neurons|allocation|4006/i.test(why)) throw new Used();
    throw new Error(`AI service answered ${r.status} ${why}`);
  }
  return j?.result?.choices?.[0]?.message?.content;
}

/** The person's login as sent by the page, or null when it does not look like one. The database checks it. */
export const loginOf = (request: Request) => { const who = request.headers.get("authorization") ?? ""; return /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(who) ? who : null; };
export const ready = () => { const e = process.env; return !!(e.CLOUDFLARE_ACCOUNT_ID && e.CLOUDFLARE_API_TOKEN && e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY); };
/** Runs one of the counting functions in the database as this person. */
export function count(name: string, who: string) {
  const { NEXT_PUBLIC_SUPABASE_URL: base, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  return fetch(`${base}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: key!, authorization: who, "content-type": "application/json" }, body: "{}", cache: "no-store", signal: AbortSignal.timeout(8000) });
}
/** Counts one use. "login" when the person is not signed in, otherwise how many are left, or -1 and -2 when there are none. */
export async function take(name: string, who: string): Promise<number | "login"> {
  const r = await count(name, who);
  if (r.status === 401 || r.status === 403) return "login";
  const left = r.ok ? await r.json() : NaN;
  if (!Number.isInteger(left)) throw new Error(`${name} answered ${r.status}`);
  return left;
}
