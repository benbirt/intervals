// What a workout sounds like: when each sound starts, and the whole workout as
// one MP3 file, which a phone keeps playing while it is locked.
//
// Every file in site/sounds/ is made of MP3 frames of one size that do not
// depend on each other (//tools/sounds encodes them so). The MP3 file is
// therefore built by copying frames, with silence between the sounds.

import { clipFor, nearestClipFor } from "./exercises.js";
import { duration } from "./workout.js";

export const LEAD_IN = 10; // seconds of "Get ready" before the first step
const TAIL = 4; // seconds after the last step, for the closing sounds
export const FRAME_BYTES = 144;
export const FRAME_SECS = 576 / 24000;

// The steps as they are played, starting with the lead-in.
export function playedSteps(steps) {
  const ready = { name: "Get ready", secs: LEAD_IN, at: 0, kind: "prepare", round: null };
  return [ready, ...steps.map((s) => ({ ...s, at: s.at + LEAD_IN }))];
}

// The sounds in order: { at, file }, where file names one in site/sounds/.
// In pocket mode there is no live speech for the names without a clip.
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

// The workout as the bytes of an MP3 file. files maps a name to a file's bytes
// and must include "silence", which is one frame long. Where sounds overlap,
// the later one wins.
export function mp3(list, played, files) {
  const frames = Math.ceil((duration(played) + TAIL) / FRAME_SECS);
  const bytes = new Uint8Array(frames * FRAME_BYTES);
  for (let i = 0; i < frames; i++) bytes.set(files.silence, i * FRAME_BYTES);
  for (const { at, file } of list) bytes.set(files[file], Math.round(at / FRAME_SECS) * FRAME_BYTES);
  return bytes;
}
