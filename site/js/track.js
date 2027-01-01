// The workout's steps and its audio. The whole workout is one block of samples,
// so that its timing does not depend on page timers, which a phone may slow
// down or stop when it is locked.

export const RATE = 16000;
export const STEP = 30;
const TAIL = 3; // seconds after the last step, for "Workout complete"
const ORDER = ["ski", "rest", "row", "rest", "pushups", "rest", "squats", "rest"];

export function plan(length) {
  const list = [{ clip: "ready", at: 0, secs: 10 }];
  for (let at = 10, i = 0; at < length; at += STEP, i++)
    list.push({ clip: ORDER[i % ORDER.length], at, secs: Math.min(STEP, length - at) });
  return list;
}

// clips maps a step's clip name to its samples at RATE.
export function render(steps, length, clips) {
  const pcm = new Int16Array((length + TAIL) * RATE);
  const put = (at, samples) => {
    const from = Math.round(at * RATE);
    for (let i = 0; i < samples.length && from + i < pcm.length; i++)
      pcm[from + i] = Math.max(-32768, Math.min(32767, pcm[from + i] + samples[i] * 32767));
  };
  const beep = (hz, secs) =>
    Float32Array.from({ length: secs * RATE }, (_, i) => {
      const t = i / RATE;
      return 0.5 * Math.sin(2 * Math.PI * hz * t) * Math.min(1, t / 0.01, (secs - t) / 0.02);
    });
  const low = beep(880, 0.15),
    high = beep(1320, 0.4);
  for (const s of steps) {
    const end = s.at + s.secs;
    for (const before of [3, 2, 1]) put(end - before, low);
    put(end, high);
    put(s.at + (s.at ? 0.45 : 0), clips[s.clip]);
  }
  put(length + 0.45, clips.done);
  return pcm;
}

export function wav(pcm) {
  const h = new DataView(new ArrayBuffer(44));
  const text = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  text(0, "RIFF");
  h.setUint32(4, 36 + pcm.byteLength, true);
  text(8, "WAVEfmt ");
  h.setUint32(16, 16, true);
  h.setUint16(20, 1, true);
  h.setUint16(22, 1, true);
  h.setUint32(24, RATE, true);
  h.setUint32(28, RATE * 2, true);
  h.setUint16(32, 2, true);
  h.setUint16(34, 16, true);
  text(36, "data");
  h.setUint32(40, pcm.byteLength, true);
  return new Blob([h, pcm], { type: "audio/wav" });
}
