// Cue scheduling and raw MP3 assembly for Pocket mode.
// Every file in site/sounds/ uses fixed-size, independent MP3 frames (encoded by
// //tools/sounds), so a full track can be built by copying frames over silence.

import { clipFor, nearestClipFor } from "./exercises.js";
import { duration } from "./workout.js";

export const LEAD_IN = 10; // seconds of lead-in before the first step
const TAIL = 4; // seconds after the last step for finish/complete clips
export const FRAME_BYTES = 144;
export const FRAME_SECS = 576 / 24000;

export function playedSteps(steps) {
  const ready = { name: "Get ready", secs: LEAD_IN, at: 0, kind: "prepare", round: null };
  return [ready, ...steps.map((s) => ({ ...s, at: s.at + LEAD_IN }))];
}

// Pocket mode uses nearestClipFor because speechSynthesis is unavailable when locked.
export function cues(played, pocket) {
  const list = [];
  for (const { name, at, secs } of played) {
    if (at > 0) list.push({ at, file: "go" });
    const clip = pocket ? nearestClipFor(name) : clipFor(name);
    if (clip) list.push({ at: at + (at > 0 ? 0.45 : 0), file: clip });
    if (secs >= 5) for (const before of [3, 2, 1]) list.push({ at: at + secs - before, file: "count" });
  }
  const end = duration(played);
  list.push({ at: end, file: "finish" }, { at: end + 1.2, file: "complete" });
  return list;
}

export const filesOf = (list) => [...new Set(list.map((c) => c.file))];

// files must map each cue name to its MP3 bytes, plus a single-frame "silence".
// Overlapping cues overwrite earlier frames.
export function mp3(list, played, files) {
  const frames = Math.ceil((duration(played) + TAIL) / FRAME_SECS);
  const bytes = new Uint8Array(frames * FRAME_BYTES);
  for (let i = 0; i < frames; i++) bytes.set(files.silence, i * FRAME_BYTES);
  for (const { at, file } of list) bytes.set(files[file], Math.round(at / FRAME_SECS) * FRAME_BYTES);
  return bytes;
}
