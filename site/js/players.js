// Two ways of playing the workout. Each reports its position, which is the
// workout's clock.

import { RATE, wav } from "./track.js";

// An <audio> element playing a WAV file.
export function trackPlayer(pcm, log) {
  const url = URL.createObjectURL(wav(pcm)),
    audio = new Audio(url);
  for (const e of ["play", "pause", "ended", "stalled", "waiting", "error"])
    audio.addEventListener(e, () => log(`audio: ${e} at ${audio.currentTime.toFixed(1)} s`));
  return {
    play: () => audio.play(),
    pause: () => audio.pause(),
    position: () => audio.currentTime,
    paused: () => audio.paused,
    close() {
      audio.pause();
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
    },
  };
}

// A Web Audio buffer.
export function webPlayer(pcm, ctx, log) {
  const buffer = ctx.createBuffer(1, pcm.length, RATE),
    data = buffer.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) data[i] = pcm[i] / 32768;
  const source = new AudioBufferSourceNode(ctx, { buffer });
  source.connect(ctx.destination);
  let t0;
  ctx.onstatechange = () => log(`Web Audio: ${ctx.state}`);
  return {
    async play() {
      await ctx.resume();
      if (t0 === undefined) {
        t0 = ctx.currentTime;
        source.start();
      }
    },
    pause: () => ctx.suspend(),
    position: () => (t0 === undefined ? 0 : ctx.currentTime - t0),
    paused: () => ctx.state !== "running",
    close: () => ctx.close(),
  };
}
