import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { askedHere, readLink, remember } from "../lib/email-link.ts";

const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
beforeEach(() => kept.clear());

test("only links from our two emails are read", () => {
  assert.deepEqual(readLink("?token_hash=pkce_abc&type=recovery"), { token: "pkce_abc", kind: "recovery" });
  assert.deepEqual(readLink("?token_hash=abc&type=email"), { token: "abc", kind: "email" });
  for (const other of ["", "?code=abc", "?type=email", "?token_hash=&type=email", "?token_hash=abc", "?token_hash=abc&type=invite"]) assert.equal(readLink(other), null, other);
});

test("a link logs someone in only where that same address asked for it, and once", () => {
  assert.equal(askedHere("me@example.com"), false);
  remember(" Me@Example.com ");
  assert.equal(askedHere("stranger@example.com"), false);
  assert.equal(askedHere(undefined), false);
  assert.equal(askedHere("me@example.com"), true);
  assert.equal(askedHere("me@example.com"), false);
});

test("the emails point to links the site can read", () => {
  for (const [file, kind] of [["confirm", "email"], ["reset", "recovery"]]) {
    const href = /href="([^"]+)"/.exec(readFileSync(new URL(`../supabase/emails/${file}.html`, import.meta.url), "utf8"))![1].replaceAll("&amp;", "&");
    assert.ok(href.startsWith("{{ .SiteURL }}/auth?"));
    assert.deepEqual(readLink(href.slice(href.indexOf("?")).replace("{{ .TokenHash }}", "abc")), { token: "abc", kind });
  }
});
