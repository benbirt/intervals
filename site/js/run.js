// Running a workout: the full-screen countdown, its sounds and its controls.

import { $, el, strip, toast } from "./dom.js";
import { clipFor } from "./exercises.js";
import { pocketPlayer, screenPlayer } from "./players.js";
import { cues, playedSteps } from "./track.js";
import { duration, formatTime } from "./workout.js";

// Starts at once. Calls closed() when the user leaves the run, or again() when
// they want another, and finished() when the workout reaches its end. Must be called during a tap, or the browser may refuse to
// play.
export function run(steps, { title, pocket, closed, again, finished }) {
  const played = playedSteps(steps);
  const end = duration(played);
  const view = $("#run");
  const show = (name, text) => ($(`[data-run=${name}]`, view).textContent = text);
  const control = (name, onclick) => ($(`button[data-run=${name}]`, view).onclick = onclick);
  let player, ticker, lock, closing;
  let current = -1;
  let over = false; // the workout has finished or been ended

  const ctx = pocket ? null : new AudioContext();
  const live = pocket ? [] : played.filter((s) => !clipFor(s.name));
  // The first use of speech takes a second or so to start, so use it now.
  if (live.length) speak(" ", 0);

  function speak(text, volume = 1) {
    const words = new SpeechSynthesisUtterance(text);
    Object.assign(words, { volume, lang: "en-GB" });
    speechSynthesis.cancel();
    speechSynthesis.speak(words);
  }

  const indexAt = (pos) => played.findLastIndex((s) => s.at <= pos + 0.001);

  function enter(i) {
    current = i;
    const step = played[i];
    const next = played[i + 1];
    view.className = step.kind;
    show("name", step.name);
    show("round", step.round ? `Round ${step.round.n} of ${step.round.of}` : title);
    show("next", next ? `Next: ${next.name} ${formatTime(next.secs)}` : "Last step");
    [...$(".strip", view).children].forEach((bar, n) => bar.classList.toggle("past", n < i));
    if (live.includes(step)) setTimeout(() => current === i && !over && !player.paused() && speak(step.name), 450);
    if (pocket && "mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: step.name,
        artist: step.round ? `Round ${step.round.n} of ${step.round.of}` : title,
        album: "Intervals",
        artwork: [{ src: "icon-512.png", sizes: "512x512", type: "image/png" }],
      });
    }
  }

  function tick() {
    const pos = player.position();
    if (pos >= end) return finish();
    const i = indexAt(pos);
    if (i !== current) enter(i);
    const { at, secs } = played[i];
    const left = at + secs - pos;
    show("left", left > 59 ? formatTime(Math.ceil(left)) : String(Math.ceil(left)));
    show("total", `${formatTime(Math.ceil(end - pos))} to go`);
    view.style.setProperty("--left", left / secs);
    const paused = player.paused();
    view.classList.toggle("paused", paused);
    show("pause", paused ? "Resume" : "Pause");
  }

  function seek(by) {
    const i = indexAt(player.position());
    // Going back first returns to the start of the step, as music players do.
    const back = player.position() - played[i].at > 3 ? i : i - 1;
    const to = by > 0 ? (played[i + 1]?.at ?? end) : played[Math.max(0, back)].at;
    speechSynthesis.cancel();
    player.seek(to);
    tick();
  }

  function finish() {
    over = true;
    clearInterval(ticker);
    view.className = "done";
    view.style.setProperty("--left", 1);
    show("name", "Done");
    show("left", formatTime(duration(steps)));
    show("round", title);
    show("next", "");
    show("total", "");
    lock?.release();
    finished();
    closing = setTimeout(silence, 4000); // leaves time for the closing sounds
  }

  async function keepAwake() {
    if (pocket || over || document.hidden) return;
    try {
      lock = await navigator.wakeLock.request("screen");
      if (over) lock.release();
    } catch {
      toast("This browser cannot keep the screen on. Pocket mode works while it is off.");
    }
  }

  function silence() {
    clearTimeout(closing);
    player?.close();
    player = null;
  }

  function stop() {
    over = true;
    clearInterval(ticker);
    silence();
    speechSynthesis.cancel();
    lock?.release();
    document.removeEventListener("visibilitychange", keepAwake);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = null;
      for (const a of ["play", "pause", "nexttrack", "previoustrack"]) navigator.mediaSession.setActionHandler(a, null);
    }
    $("#ending").close();
    view.hidden = true;
  }

  function close() {
    stop();
    closed();
  }

  const resume = () => player.play().then(tick);
  const pause = () => (speechSynthesis.cancel(), player.pause().then(tick));
  control("pause", () => (player.paused() ? resume() : pause()));
  control("back", () => seek(-1));
  control("skip", () => seek(1));
  control("close", () => ask());
  control("again", () => {
    stop();
    again();
  });
  $("#ending [value=end]").onclick = close;

  function ask() {
    if (over || !player) close();
    else if (!$("#ending").open) $("#ending").showModal();
  }

  async function start() {
    $("[data-run=strip]", view).replaceChildren(strip(played));
    view.className = "prepare";
    view.style.setProperty("--left", 1);
    for (const name of ["left", "round", "next", "total"]) show(name, "");
    show("name", "Loading…");
    view.hidden = false;
    const list = cues(played, pocket);
    try {
      const made = await (pocket ? pocketPlayer(list, played) : screenPlayer(list, ctx));
      if (over) return made.close(); // closed while loading
      player = made;
      await player.play();
    } catch (e) {
      toast(`Could not start: ${e.message}`);
      if (!over) close();
      return;
    }
    if (over) return;
    if (pocket && "mediaSession" in navigator) {
      // Android shows the controls for handlers set once the audio is playing.
      const handlers = { play: resume, pause, nexttrack: () => seek(1), previoustrack: () => seek(-1) };
      for (const [action, f] of Object.entries(handlers)) navigator.mediaSession.setActionHandler(action, f);
    }
    ticker = setInterval(tick, 100);
    tick();
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
  }
  start();

  // The back button asks before ending the workout.
  return { ask, isOver: () => over };
}
