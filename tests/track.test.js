import assert from "node:assert/strict";
import { test } from "node:test";
import { plan, RATE, render, wav } from "../site/js/track.js";

const clips = Object.fromEntries(
  ["ready", "ski", "row", "pushups", "squats", "rest", "done"].map((n) => [n, new Float32Array(100).fill(0.25)]),
);
const loud = (pcm, from, to) => pcm.subarray(from * RATE, to * RATE).some((v) => v !== 0);

test("steps follow each other and fill the workout", () => {
  const steps = plan(600);
  let at = 0;
  for (const s of steps) {
    assert.equal(s.at, at);
    at += s.secs;
  }
  assert.equal(at, 600);
});

test("each step ends with three beeps and the next begins with one", () => {
  const steps = plan(120);
  const pcm = render(steps, 120, clips);
  for (const { at, secs } of steps) {
    const end = at + secs;
    assert.ok(!loud(pcm, end - 4, end - 3));
    for (const t of [end - 3, end - 2, end - 1, end]) assert.ok(loud(pcm, t, t + 0.1), `beep at ${t}`);
  }
});

test("the WAV header describes the samples", async () => {
  const pcm = new Int16Array(RATE);
  const view = new DataView(await wav(pcm).arrayBuffer());
  assert.equal(view.byteLength, 44 + RATE * 2);
  assert.equal(view.getUint32(24, true), RATE);
  assert.equal(view.getUint32(40, true), RATE * 2);
});
