// Records site/sounds/: a clip for each name in site/js/exercises.js, the beeps
// and a frame of silence. Needs piper and ffmpeg on the PATH and a Piper voice:
//   bazel run //tools/sounds -- <voice>.onnx
//
// Every file is 24 kHz mono MP3 at 48 kbit/s with no header and no bit
// reservoir, so that site/js/track.js can join files by copying their frames.

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileOf, NAMES, PHRASES } from "../../site/js/exercises.js";

const FRAME_BYTES = 144;
const workspace = process.env.BUILD_WORKSPACE_DIRECTORY ?? process.cwd();
const voice = resolve(process.env.BUILD_WORKING_DIRECTORY ?? process.cwd(), process.argv[2]);
const out = join(workspace, "site/sounds");
const tmp = mkdtempSync(join(tmpdir(), "sounds-"));

function encode(input, filter, file) {
  const format = ["-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", "-reservoir", "0"];
  const bare = ["-write_xing", "0", "-id3v2_version", "0", "-map_metadata", "-1", "-f", "mp3"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...input, "-af", filter, ...format, ...bare, file]);
  return readFileSync(file);
}

function speak(text, file) {
  const wav = join(tmp, "speech.wav");
  execFileSync("piper", ["-m", voice, "-f", wav], { input: text, stdio: ["pipe", "ignore", "ignore"] });
  const trim = "silenceremove=start_periods=1:start_threshold=-45dB";
  encode(["-i", wav], `${trim},areverse,${trim},areverse,loudnorm=I=-15:TP=-1.5,apad=pad_dur=0.1`, file);
}

// notes: [frequency, start, length] in Hz and seconds.
function beep(notes, file) {
  const wave = notes
    .map(([hz, at, secs]) => {
      const t = `(t-${at})`;
      return `between(t,${at},${at + secs})*0.5*sin(2*PI*${hz}*${t})*min(1,min(${t}/0.01,(${secs}-${t})/0.03))`;
    })
    .join("+");
  const length = Math.max(...notes.map(([, at, secs]) => at + secs)) + 0.1;
  encode(["-f", "lavfi", "-i", `aevalsrc='${wave}':s=24000:d=${length}`], "anull", file);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const name of NAMES) speak(`${name}.`, join(out, `${fileOf(name)}.mp3`));
for (const [file, text] of Object.entries(PHRASES)) speak(text, join(out, `${file}.mp3`));
beep([[880, 0, 0.15]], join(out, "count.mp3"));
beep([[1320, 0, 0.35]], join(out, "go.mp3"));
beep(
  [
    [880, 0, 0.18],
    [1109, 0.2, 0.18],
    [1320, 0.4, 0.5],
  ],
  join(out, "finish.mp3"),
);
const quiet = encode(["-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "1"], "anull", join(tmp, "quiet.mp3"));
writeFileSync(join(out, "silence.mp3"), quiet.subarray(10 * FRAME_BYTES, 11 * FRAME_BYTES));
rmSync(tmp, { recursive: true });
