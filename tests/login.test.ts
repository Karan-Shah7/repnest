import assert from "node:assert/strict";
import { test } from "node:test";
import { explain, looksLikeEmail } from "../lib/account.ts";

test("badly typed emails are refused before anything is sent", () => {
  for (const bad of ["", "name", "name@", "@example.com", "name@example", "name@@example.com", "na me@example.com", "name@example..com", "name@.com", "name@example.com.", "name@example,com", "name@-example.com", ".name@example.com", "name.@example.com", "a..b@example.com", "name@example.123", "<name@example.com>"]) assert.ok(!looksLikeEmail(bad), bad);
  for (const good of ["name@example.com", "first.last+gym@mail.example.co.in", "o'neil_9@example.org", "a@b.co", "name@bücher.example", "name@example.xn--p1ai"]) assert.ok(looksLikeEmail(good), good);
});

test("a refused login does not reveal whether the email has an account", () => {
  assert.equal(explain({ code: "invalid_credentials" }), "That email and password do not match. Check them, or reset your password.");
  for (const code of ["validation_failed", "email_address_invalid"]) assert.match(explain({ code }), /typing slip/);
});
