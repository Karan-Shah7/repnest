import assert from "node:assert/strict";
import { test } from "node:test";
import { deviceOf, insideApp } from "../lib/install.ts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";

test("shows the steps for the right device", () => {
  assert.equal(deviceOf({ agent: IPHONE, touch: 5 }), "iphone");
  assert.equal(deviceOf({ agent: ANDROID, touch: 5 }), "android");
  assert.equal(deviceOf({ agent: MAC, touch: 0 }), "other");
  assert.equal(deviceOf({ agent: MAC, touch: 5 }), "iphone"); // an iPad
  assert.equal(deviceOf({ agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0", touch: 10 }), "other");
});

test("notices pages opened inside another app", () => {
  assert.ok(insideApp(`${IPHONE} Instagram 390.0.0.28.85`));
  assert.ok(insideApp(`${ANDROID} [FB_IAB/FB4A;FBAV/500.0.0.0;]`));
  assert.ok(![IPHONE, ANDROID, MAC].some(insideApp));
});
