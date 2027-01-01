import { trackPlayer, webPlayer } from "./players.js";
import { plan, RATE, render, STEP } from "./track.js";

const $ = (id) => document.getElementById(id);
const NAMES = {
  ready: "Get ready",
  ski: "Ski",
  row: "Row",
  pushups: "Push-ups",
  squats: "Squats",
  rest: "Rest",
  done: "Done",
};
let player, steps, total, ticker, lock, run;

// ---- log: kept in localStorage so that it survives the page being killed
const KEY = "interval-test-log";
$("log").textContent = localStorage.getItem(KEY) ?? "";
function log(text) {
  const line = `${new Date().toLocaleTimeString("en-GB")} ${document.hidden ? "[hidden] " : ""}${text}\n`;
  $("log").textContent = line + $("log").textContent;
  localStorage.setItem(KEY, $("log").textContent.slice(0, 50000));
}

async function loadClips() {
  const decoder = new OfflineAudioContext(1, 1, RATE); // decodes at RATE
  const load = async (name) => {
    const response = await fetch(`clips/${name}.mp3`);
    if (!response.ok) throw new Error(`clips/${name}.mp3: HTTP ${response.status}`);
    const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
    return [name, buffer.getChannelData(0)];
  };
  return Object.fromEntries(await Promise.all(Object.keys(NAMES).map(load)));
}

// ---- live speech: does it start, and how late?
function speakLive(step) {
  const u = new SpeechSynthesisUtterance(`Live speech. ${NAMES[step.clip]}, halfway.`),
    asked = Date.now();
  let started = false;
  const r = run;
  u.onstart = () => {
    started = true;
    r.liveOk++;
    log(`live speech started after ${Date.now() - asked} ms`);
  };
  u.onerror = (e) => log(`live speech error: ${e.error}`);
  r.liveAsked++;
  speechSynthesis.speak(u);
  setTimeout(() => {
    if (!started) log("live speech had not started after 4 s");
  }, 4000);
}

function tick() {
  const now = Date.now(),
    pos = player.position(),
    r = run;
  const gap = (now - r.lastTick) / 1000,
    moved = pos - r.lastPos;
  if (gap > 2.5) {
    r.gaps++;
    log(`page timer was late: ${gap.toFixed(1)} s between ticks`);
  }
  if (!player.paused()) {
    r.behind += gap - moved;
    r.worst = Math.max(r.worst, Math.abs(r.behind));
    if (Math.abs(r.behind) - r.reported > 1) {
      r.reported = Math.abs(r.behind);
      log(`audio is ${r.behind.toFixed(1)} s behind the clock`);
    }
  }
  r.lastTick = now;
  r.lastPos = pos;
  const step = steps.findLast((s) => s.at <= pos);
  $("step").textContent = pos >= total ? NAMES.done : NAMES[step.clip];
  $("left").textContent = Math.max(0, Math.ceil(step.at + step.secs - pos));
  if (
    $("live").checked &&
    !player.paused() &&
    step.secs === STEP &&
    !r.spoken.has(step.at) &&
    pos >= step.at + 15 &&
    pos < total
  ) {
    r.spoken.add(step.at);
    speakLive(step);
  }
  if (pos >= total + 2) {
    log("FINISHED");
    stop();
  }
}

async function wakeLock() {
  if (!$("wake").checked || document.hidden) return;
  try {
    lock = await navigator.wakeLock.request("screen");
    log("screen lock held on");
  } catch (e) {
    log(`keep screen on failed: ${e.message}`);
  }
}
function buttons(running) {
  $("start").disabled = $("opts").disabled = running;
  $("pause").disabled = $("stop").disabled = !running;
}
async function resume() {
  await player.play();
  $("pause").textContent = "Pause";
}
async function pause() {
  await player.pause();
  $("pause").textContent = "Resume";
}

async function start() {
  buttons(true);
  const mode = document.querySelector("[name=mode]:checked").value;
  total = Number($("len").value);
  steps = plan(total);
  // made inside the tap, before any await, so that it is allowed to play
  const ctx = mode === "web" ? new AudioContext({ sampleRate: RATE }) : null;
  try {
    const began = performance.now(),
      pcm = render(steps, total, await loadClips());
    log(
      `START ${mode}, ${total / 60} min; built ${(pcm.byteLength / 1e6).toFixed(0)} MB in ${Math.round(performance.now() - began)} ms`,
    );
    player = ctx ? webPlayer(pcm, ctx, log) : trackPlayer(pcm, log);
    await resume();
  } catch (e) {
    log(`could not start: ${e.message}`);
    (player ?? ctx)?.close();
    player = null;
    buttons(false);
    return;
  }
  run = {
    lastTick: Date.now(),
    lastPos: player.position(),
    behind: 0,
    worst: 0,
    reported: 0,
    gaps: 0,
    liveAsked: 0,
    liveOk: 0,
    spoken: new Set(),
  };
  ticker = setInterval(tick, 500);
  wakeLock();
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: "Interval audio test",
      artist: mode,
      artwork: [{ src: "icon-512.png", sizes: "512x512" }],
    });
    navigator.mediaSession.setActionHandler("play", resume);
    navigator.mediaSession.setActionHandler("pause", pause);
  }
}
function stop() {
  clearInterval(ticker);
  player.close();
  player = null;
  speechSynthesis.cancel();
  lock?.release();
  lock = null;
  log(
    `SUMMARY: worst audio drift ${run.worst.toFixed(1)} s, late timers ${run.gaps}, live speech ${run.liveOk}/${run.liveAsked}`,
  );
  $("pause").textContent = "Pause";
  buttons(false);
}

$("start").onclick = start;
$("stop").onclick = stop;
$("pause").onclick = () => (player.paused() ? resume() : pause());
$("copy").onclick = () => navigator.clipboard.writeText($("log").textContent);
document.addEventListener("visibilitychange", () => {
  if (!player) return;
  log(document.hidden ? "page hidden or phone locked" : "page visible again");
  wakeLock();
});
let installEvent;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  $("install").hidden = false;
});
$("install").onclick = () => {
  installEvent.prompt();
  $("install").hidden = true;
};
