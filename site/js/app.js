// The page: the list of workouts, the editor and starting a run. The address
// holds the workout being edited, so a reload or a shared link brings it back.

import { countVisits } from "./analytics.js";
import { PRODUCTION_HOST, promptSent, workoutFinished, workoutSaved, workoutStarted } from "./analytics_events.js";
import { $, el, strip, toast } from "./dom.js";
import { editor } from "./editor.js";
import { NAMES, nearestClipFor } from "./exercises.js";
import { buildPrompt } from "./prompt.js";
import { run } from "./run.js";
import { isPocket, remove, save, saved, setPocket } from "./store.js";
import { duration, format, formatTime, fromFragment, fromPaste, parse, timeline, toFragment } from "./workout.js";

const STARTERS = [
  "Tabata; 8x(Burpees 0:20, Rest 0:10)",
  "Ski row carry; Warm up 3:00, 4x(Ski 1:00, Rest 0:30, Row 1:00, Rest 0:30, Farmers carry 0:45, Rest 1:00), Cool down 3:00",
  "Core; 3x(Plank 0:45, Dead bugs 0:45, Left side plank 0:30, Right side plank 0:30, Rest 1:00)",
];

// Counts this visit; countEvent counts what happens in it.
const countEvent = countVisits(PRODUCTION_HOST);

let workout; // being edited; null on the list
let running;

const urlOf = (w) => `${location.origin}${location.pathname}#${toFragment(w)}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Opens a workout in the editor. id is its place in the saved list, if it has one.
function open(w, id) {
  history.pushState({ id }, "", urlOf(w));
  route();
}

function route() {
  workout = null;
  let problem = "";
  if (location.hash.length > 1) {
    try {
      workout = fromFragment(location.hash);
    } catch (e) {
      problem = `This link does not hold a workout that can be read. ${e.message}.`;
    }
  }
  $("#home").hidden = Boolean(workout);
  $("#edit").hidden = !workout;
  $("#problem").textContent = problem;
  $("#problem").hidden = !problem;
  if (workout) drawEdit();
  else drawHome();
  scrollTo(0, 0);
}

// ---- the list

function card(text, id) {
  let w;
  try {
    w = parse(text);
  } catch {
    return null;
  }
  const steps = timeline(w);
  const title = w.title || "Untitled";
  const openIt = el(
    "button",
    { class: "open", onclick: () => open(w, id) },
    el("strong", {}, title),
    el("span", {}, `${formatTime(duration(steps))} · ${plural(steps.length, "step")}`),
    strip(steps),
  );
  const cut = () => {
    const undo = remove(id);
    drawHome();
    toast(`Deleted “${title}”`, { label: "Undo", run: () => (undo(), drawHome()) });
  };
  return el(
    "li",
    { class: "card" },
    openIt,
    id && el("button", { class: "cut", "aria-label": `Delete ${title}`, onclick: cut }, "✕"),
  );
}

function drawHome() {
  document.title = "Intervals";
  const mine = saved();
  $("#saved").replaceChildren(...mine.map((w) => card(w.text, w.id)).filter(Boolean));
  $("#none").hidden = mine.length > 0;
  $("#starters").replaceChildren(...STARTERS.map((text) => card(text)));
}

$("#new").onclick = () => open(parse("3x(Work 1:00, Rest 0:30)"));

$("#paste").onsubmit = (event) => {
  event.preventDefault();
  const box = $("#paste textarea");
  const problem = $("#paste .problem");
  problem.hidden = true;
  try {
    const w = fromPaste(box.value, PRODUCTION_HOST);
    box.value = "";
    open(w);
  } catch (e) {
    problem.textContent = `${e.message}.`;
    problem.hidden = false;
  }
};

// ---- asking an AI app

for (const form of document.querySelectorAll("form.ask")) {
  const prompt = () =>
    buildPrompt($("#guide").textContent, $("textarea", form).value.trim(), workout && linkFor(workout));
  const send = (method, how) => () => {
    if (!$("textarea", form).reportValidity()) return;
    how(prompt());
    countEvent(promptSent(method, Boolean(workout)));
  };
  form.onsubmit = (event) => event.preventDefault();
  const share = $("[value=share]", form);
  share.hidden = !navigator.share;
  share.onclick = send("share", (text) => shareOut({ text }));
  $("[value=copy]", form).onclick = send("copy", (text) => copyOut(text, "Prompt copied"));
}

// Links given to other apps always name the deployed site.
const linkFor = (w) => `https://${PRODUCTION_HOST}/#${toFragment(w)}`;

const shareOut = (data) =>
  navigator.share(data).catch((e) => {
    if (e.name !== "AbortError") toast("Sharing did not work");
  });

const copyOut = (text, done) =>
  navigator.clipboard.writeText(text).then(
    () => toast(done),
    () => toast("Copying did not work"),
  );

// ---- the editor

function drawEdit() {
  const title = $("#title");
  title.value = workout.title;
  title.oninput = () => {
    workout.title = title.value;
    changed();
  };
  editor($("#items"), workout, changed);
  summarise();
}

function changed() {
  history.replaceState(history.state, "", urlOf(workout));
  summarise();
}

const savedCopy = () => saved().find((w) => w.id === history.state?.id);

function summarise() {
  document.title = `${workout.title || "Untitled"} – Intervals`;
  let steps = [];
  let problem = "";
  try {
    steps = timeline(workout);
    if (!steps.length) problem = "Add a step to start";
  } catch (e) {
    problem = e.message;
  }
  $("#summary").textContent = problem || `${formatTime(duration(steps))} · ${plural(steps.length, "step")}`;
  $("#shape").replaceChildren(strip(steps));
  $("#start").disabled = $("#save").disabled = $("#share").disabled = Boolean(problem);

  const copy = savedCopy();
  $("#save").textContent = !copy ? "Save" : copy.text === format(workout) ? "Saved" : "Save edits";

  const pocket = isPocket();
  for (const input of document.querySelectorAll("[name=mode]")) input.checked = (input.value === "pocket") === pocket;
  const silent = [...new Set(steps.map((s) => s.name).filter((n) => !nearestClipFor(n)))];
  $("#mode-note").textContent = !pocket
    ? "Keeps the screen on and plays over your music."
    : "Keeps going with the phone locked, but stops your music." +
      (silent.length ? ` Only beeps, without the name, for ${silent.map((n) => `“${n}”`).join(", ")}.` : "");
}

for (const input of document.querySelectorAll("[name=mode]")) {
  input.onchange = () => {
    setPocket(input.value === "pocket");
    summarise();
  };
}

$("#save").onclick = () => {
  const id = save(history.state?.id, format(workout));
  history.replaceState({ id }, "");
  summarise();
  countEvent(workoutSaved(timeline(workout)));
  toast("Saved on this phone");
};

$("#share").onclick = () => {
  const url = linkFor(workout);
  if (navigator.share) shareOut({ title: workout.title || "Workout", url });
  else copyOut(url, "Link copied");
};

$("#list").onclick = () => {
  history.pushState(null, "", location.pathname);
  route();
};

// ---- running

function startRun() {
  const steps = timeline(workout);
  const pocket = isPocket();
  countEvent(workoutStarted(steps, pocket));
  running = run(steps, {
    title: workout.title || "Workout",
    pocket,
    finished: () => countEvent(workoutFinished(steps, pocket)),
    again: startRun,
    closed() {
      running = null;
      if (history.state?.run) history.back();
    },
  });
}

$("#start").onclick = () => {
  history.pushState({ ...history.state, run: true }, "");
  startRun();
};

addEventListener("popstate", () => {
  if (running?.isOver())
    running.ask(); // closes it
  else if (running) {
    history.pushState({ ...history.state, run: true }, "");
    running.ask();
  } else route();
});

// ---- the page

$("#exercises").append(...NAMES.map((value) => el("option", { value })));

let install;
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  install = event;
  $("#install").hidden = false;
});
$("#install").onclick = () => install.prompt();
addEventListener("appinstalled", () => ($("#install").hidden = true));

// A workout that was running when the page was reloaded is over.
if (history.state?.run) history.replaceState({ id: history.state.id }, "");
route();
navigator.serviceWorker?.register("sw.js");
