// The two ways of playing a workout. Android silences Web Audio while the phone
// is locked, and stops other apps' music when an <audio> element plays, so
// neither does for both.
//
// A player's position, in seconds, is the workout's clock.

import { filesOf, mp3 } from "./track.js";

async function load(names) {
  const one = async (name) => {
    const response = await fetch(`sounds/${name}.mp3`);
    if (!response.ok) throw new Error(`Could not load the sound “${name}”`);
    return [name, await response.arrayBuffer()];
  };
  return Object.fromEntries(await Promise.all(names.map(one)));
}

// For a locked phone: one audio file, with controls on the lock screen.
export async function pocketPlayer(list, played) {
  const buffers = await load(["silence", ...filesOf(list)]);
  const files = Object.fromEntries(Object.entries(buffers).map(([n, b]) => [n, new Uint8Array(b)]));
  const url = URL.createObjectURL(new Blob([mp3(list, played, files)], { type: "audio/mpeg" }));
  const audio = new Audio(url);
  return {
    play: () => audio.play(),
    pause: async () => audio.pause(),
    seek: (secs) => (audio.currentTime = secs),
    position: () => audio.currentTime,
    paused: () => audio.paused,
    close() {
      audio.pause();
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
    },
  };
}

// For a phone whose screen stays on: plays over other apps' music. The context
// must have been created during the tap that starts the workout.
export async function screenPlayer(list, ctx) {
  const buffers = await load(filesOf(list));
  for (const name in buffers) buffers[name] = await ctx.decodeAudioData(buffers[name]);
  let sources = [];
  let origin = ctx.currentTime; // the context's time at position 0
  const position = () => ctx.currentTime - origin;

  function schedule() {
    for (const s of sources) s.disconnect();
    const now = position();
    sources = list
      .filter((c) => c.at >= now - 0.05)
      .map((c) => {
        const source = new AudioBufferSourceNode(ctx, { buffer: buffers[c.file] });
        source.connect(ctx.destination);
        source.start(Math.max(ctx.currentTime, origin + c.at));
        return source;
      });
  }

  await ctx.suspend();
  origin = ctx.currentTime;
  schedule();
  return {
    play: () => ctx.resume(),
    pause: () => ctx.suspend(),
    seek(secs) {
      origin = ctx.currentTime - secs;
      schedule();
    },
    position,
    paused: () => ctx.state !== "running",
    close: () => ctx.close(),
  };
}
