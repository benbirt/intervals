import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { clipFor, fileOf, NAMES, nearestClipFor, PHRASES } from "../site/js/exercises.js";
import { cues, filesOf, FRAME_BYTES, FRAME_SECS, LEAD_IN, mp3, playedSteps } from "../site/js/track.js";
import { parse, timeline } from "../site/js/workout.js";

const DIR = new URL("../site/sounds/", import.meta.url);
const sound = (name) => new Uint8Array(readFileSync(new URL(`${name}.mp3`, DIR)));
const played = playedSteps(timeline(parse("2x(Ski 0:20, Zorbing 0:04)")));

test("every name and phrase has a sound, and every sound is used", () => {
  const expected = [...NAMES.map(fileOf), ...Object.keys(PHRASES), "count", "go", "finish", "silence"].map(
    (n) => `${n}.mp3`,
  );
  assert.deepEqual(readdirSync(DIR).sort(), [...new Set(expected)].sort());
});

test("sounds are frames that can be joined", () => {
  for (const file of readdirSync(DIR)) {
    const bytes = new Uint8Array(readFileSync(new URL(file, DIR)));
    assert.equal(bytes.length % FRAME_BYTES, 0, file);
    for (let i = 0; i < bytes.length; i += FRAME_BYTES) {
      // MPEG-2 layer III without CRC, 48 kbit/s, 24 kHz, no padding.
      assert.deepEqual([...bytes.subarray(i, i + 3)], [0xff, 0xf3, 0x64], file);
      // The frame does not use data from the frames before it.
      assert.equal(bytes[i + 4], 0, file);
    }
  }
});

test("spelling variants find the same clip", () => {
  for (const name of ["Push-ups", "pushups", "PUSH UP"]) assert.equal(clipFor(name), "push-ups");
  for (const name of ["Farmer's carry", "farmers carry"]) assert.equal(clipFor(name), "farmers-carry");
  assert.equal(clipFor("Clean & jerk"), "clean-and-jerk");
  assert.equal(clipFor("Zorbing"), null);
});

test("counts and distances are left out only when nothing can speak them", () => {
  for (const name of ["10 push-ups", "10x push-ups", "Push ups 10 reps"]) {
    assert.equal(clipFor(name), null);
    assert.equal(nearestClipFor(name), "push-ups");
  }
  assert.equal(nearestClipFor("Row 500m"), "row");
  assert.equal(nearestClipFor("20 zorbs"), null);
  const pushUps = playedSteps(timeline(parse("10 push-ups 0:40")));
  const files = (pocket) => filesOf(cues(pushUps, pocket));
  assert.ok(files(true).includes("push-ups") && !files(false).includes("push-ups"));
});

test("steps are announced and counted down", () => {
  const at = (file) =>
    cues(played)
      .filter((c) => c.file === file)
      .map((c) => c.at);
  assert.deepEqual(at("get-ready"), [0]);
  assert.deepEqual(at("go"), [10, 30, 34, 54]);
  assert.deepEqual(at("ski"), [10.45, 34.45]);
  // No countdown in the four-second steps.
  assert.deepEqual(at("count"), [7, 8, 9, 27, 28, 29, 51, 52, 53]);
  assert.deepEqual(at("finish"), [LEAD_IN + 48]);
});

test("the MP3 file holds each sound at its time", () => {
  const list = cues(played);
  const files = Object.fromEntries(["silence", ...filesOf(list)].map((n) => [n, sound(n)]));
  const bytes = mp3(list, played, files);
  const frame = (secs) => bytes.subarray(Math.round(secs / FRAME_SECS) * FRAME_BYTES);
  assert.equal(bytes.length, Math.ceil(62 / FRAME_SECS) * FRAME_BYTES);
  for (const { at, file } of list.filter((c) => c.file !== "go")) {
    assert.deepEqual(frame(at).slice(0, FRAME_BYTES * 3), files[file].slice(0, FRAME_BYTES * 3), file);
  }
  assert.deepEqual(frame(20).slice(0, FRAME_BYTES), files.silence);
});
