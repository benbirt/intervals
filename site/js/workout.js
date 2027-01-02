// Workout data model and link fragment format (specified in site/llms.txt):
//   Leg day; Warm up 5:00, 3x(Ski 1:00, Rest 0:30), Cool down 2:00
// Workout: { title, items }. Item: { name, secs } or { rounds, items }.

export const LIMITS = { name: 60, rounds: 99, steps: 2000, secs: 3 * 60 * 60 };

export class WorkoutError extends Error {}

// ---- times

export function formatTime(secs) {
  const pad = (n) => String(n).padStart(2, "0");
  const [h, m, s] = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60];
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Accepts m:ss, h:mm:ss, 90s, 5min or 1m30s. Rejects bare "50m" (likely a distance).
export function parseTime(text) {
  const clock = /^(?:(\d+):)?(\d+):(\d{2})$/.exec(text);
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  const units = /^(?:(\d+)min|(\d+)m(?=\d))?(?:(\d+)s(?:ecs?)?)?$/i.exec(text);
  if (!units || !text) return null;
  return Number(units[1] ?? units[2] ?? 0) * 60 + Number(units[3] ?? 0);
}

// ---- text to workout

// Missing trailing ")" is accepted because chat apps often clip it from links.
export function parse(text) {
  const [, title = "", body] = /^(?:([^;()]*);)?([^]*)$/.exec(text);
  if (/\d:\d\d\s*$/.test(title)) throw new WorkoutError("Separate steps with commas. Only the title ends with “;”");
  let at = 0;

  function items(depth) {
    const list = [];
    let word = "";
    const finish = () => {
      if (word.trim()) list.push(step(word.trim()));
      word = "";
    };
    while (at < body.length) {
      const c = body[at++];
      if (c === "(") {
        const rounds = /^\s*(\d+)\s*[x×*]\s*$/i.exec(word);
        if (!rounds) throw new WorkoutError(`“${word.trim()}(” needs a number of rounds, e.g. 3x(`);
        word = "";
        list.push({ rounds: inRange(Number(rounds[1]), 1, LIMITS.rounds, "rounds"), items: items(depth + 1) });
      } else if (c === ")") {
        if (!depth) throw new WorkoutError("“)” without a matching “(”");
        finish();
        return list;
      } else if (c === "," || c === "\n") {
        finish();
      } else if (c === ";") {
        throw new WorkoutError("Only the title ends with “;”");
      } else {
        word += c;
      }
    }
    finish();
    return list;
  }

  const workout = { title: cleanName(title), items: items(0) };
  if (!workout.items.length) throw new WorkoutError("Workout has no steps");
  timeline(workout); // enforces step and duration limits
  return workout;
}

function step(text) {
  const words = text.split(/\s+/);
  const secs = parseTime(words.at(-1));
  if (secs === null) throw new WorkoutError(`“${text}” needs a time, e.g. 0:30`);
  return { name: words.slice(0, -1).join(" ").slice(0, LIMITS.name), secs: inRange(secs, 1, LIMITS.secs, "seconds") };
}

function inRange(n, min, max, unit) {
  if (n < min || n > max) throw new WorkoutError(`${n} ${unit} is outside ${min} to ${max}`);
  return n;
}

// ---- workout to text

// Strips characters reserved for the text format.
export const cleanName = (name) =>
  name
    .replace(/[,;()\s]+/g, " ")
    .trim()
    .slice(0, LIMITS.name);

export function format({ title, items }) {
  const list = (all) =>
    all
      .map((i) => (i.rounds ? `${i.rounds}x(${list(i.items)})` : `${cleanName(i.name)} ${formatTime(i.secs)}`.trim()))
      .join(", ");
  const name = cleanName(title);
  return (name ? `${name}; ` : "") + list(items);
}

// ---- links

export function toFragment(workout) {
  return encodeURIComponent(format(workout).replace(/([,;]) /g, "$1"))
    .replace(/%20/g, "+")
    .replace(/%(28|29|2C|3A|3B)/g, decodeURIComponent)
    .replace(/['*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function fromFragment(fragment) {
  const spaced = fragment.replace(/^#/, "").replace(/\+/g, " ");
  try {
    return parse(decodeURIComponent(spaced));
  } catch (e) {
    if (e instanceof URIError) return parse(spaced); // a stray "%"
    throw e;
  }
}

// Extracts a workout link (including inside Markdown) or falls back to plain text.
export function fromPaste(text, host) {
  const found = text.split(new RegExp(`${host.replaceAll(".", "\\.")}/?#`));
  if (found.length < 2) return parse(text.replace(/^```.*$/gm, "").trim());
  const [link] = /^[^\s<>"`\]]*/.exec(found[1]);
  let depth = 0;
  let end = 0;
  for (; end < link.length; end++) {
    if (link[end] === "(") depth++;
    if (link[end] === ")" && --depth < 0) break; // closes [text](link)
  }
  return fromFragment(link.slice(0, end).replace(/[.,;:*_]+$/, ""));
}

// ---- workout to steps in time

const KINDS = [
  ["rest", /^(rest|recover|recovery|break|pause|water|walk back|transition|active (rest|recovery))\b/i],
  ["prepare", /^(warm|get ready|prepare|mobility|set ?up)/i],
  ["cool", /^(cool|stretch)/i],
];
export const kindOf = (name) => KINDS.find(([, pattern]) => pattern.test(name.trim()))?.[0] ?? "work";

// Unrolls rounds into [{ name, secs, at, kind, round }]; round is innermost { n, of } or null.
export function timeline({ items }) {
  const count = (all) => all.reduce((sum, i) => sum + (i.rounds ? i.rounds * count(i.items) : 1), 0);
  if (count(items) > LIMITS.steps) throw new WorkoutError(`Workouts can have at most ${LIMITS.steps} steps`);
  const steps = [];
  let at = 0;
  const add = (all, round) => {
    for (const i of all) {
      if (i.rounds) {
        for (let n = 1; n <= i.rounds; n++) add(i.items, { n, of: i.rounds });
      } else {
        steps.push({ name: cleanName(i.name) || "Step", secs: i.secs, at, kind: kindOf(i.name), round });
        at += i.secs;
      }
    }
  };
  add(items, null);
  if (at > LIMITS.secs) throw new WorkoutError(`Workouts can last at most ${formatTime(LIMITS.secs)}`);
  return steps;
}

export const duration = (steps) => (steps.length ? steps.at(-1).at + steps.at(-1).secs : 0);
