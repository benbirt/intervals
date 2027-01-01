import assert from "node:assert/strict";
import { test } from "node:test";
import {
  duration,
  format,
  formatTime,
  fromFragment,
  fromPaste,
  kindOf,
  parse,
  parseTime,
  timeline,
  toFragment,
} from "../site/js/workout.js";

const TEXT = "Leg day; Warm up 5:00, 3x(Ski 1:00, 2x(Row 0:30, Rest 0:10), Rest 0:30), Cool down 2:00";
const HOST = "intervals.benbirt.io";

test("text and links round-trip", () => {
  const workout = parse(TEXT);
  assert.equal(format(workout), TEXT);
  assert.deepEqual(fromFragment(toFragment(workout)), workout);
  assert.equal(
    toFragment(parse("Leg day; Warm up 5:00, 3x(Ski 1:00, Rest 0:30)")),
    "Leg+day;Warm+up+5:00,3x(Ski+1:00,Rest+0:30)",
  );
});

test("awkward names survive a link", () => {
  for (const name of ["Farmer's carry", "50% effort", "A+B & C#", "Développé", "*fast*", "Row 500m", "跑步 🏃"]) {
    const workout = { title: name, items: [{ name, secs: 30 }] };
    const fragment = toFragment(workout);
    assert.match(fragment, /^[\w%+:;,().~!-]+$/);
    assert.deepEqual(fromFragment(fragment), workout);
  }
});

test("names lose the characters that give the text its structure", () => {
  assert.equal(
    format({ title: "a;b", items: [{ name: "Row (hard), then easy", secs: 60 }] }),
    "a b; Row hard then easy 1:00",
  );
});

test("times", () => {
  const good = { "1:30": 90, "0:05": 5, "1:00:00": 3600, "90s": 90, "5min": 300, "1m30s": 90, "45sec": 45 };
  for (const [text, secs] of Object.entries(good)) assert.equal(parseTime(text), secs, text);
  for (const text of ["", "50m", "500", "x", "1:5"]) assert.equal(parseTime(text), null, text);
  assert.equal(formatTime(3725), "1:02:05");
});

test("reading is forgiving", () => {
  const plain = format(parse("Ski 1:00, 3x(Row 1:00, Rest 0:30)"));
  assert.equal(format(parse("Ski 60s,\n3 X ( Row 1:00, Rest 0:30")), plain);
  assert.equal(format(fromFragment("#Ski%201:00%2C3x%28Row+1:00,Rest+0:30%29")), plain);
  assert.equal(format(fromFragment("#50% effort 1:00")), "50% effort 1:00");
});

test("a title may have commas and a length in it", () => {
  assert.equal(parse("Ski, row, carry; Ski 1:00").title, "Ski row carry");
  assert.equal(parse("HIIT 30min; Ski 1:00").title, "HIIT 30min");
});

test("mistakes are explained", () => {
  const cases = {
    "": /no steps/,
    "Title;": /no steps/,
    Ski: /needs a time/,
    "Row 500m": /needs a time/,
    "Ski 0:00": /outside/,
    "Ski 1:00)": /without a/,
    "abc(Ski 1:00)": /number of rounds/,
    "0x(Ski 1:00)": /outside/,
    "a; Ski 1:00; Row 1:00": /Only the title/,
    "Ski 1:00; Row 1:00": /Separate steps with commas/,
    "99x(Ski 2:00)": /at most 3:00:00/,
    "99x(99x(99x(Ski 0:01)))": /at most 2000/,
  };
  for (const [text, message] of Object.entries(cases)) assert.throws(() => parse(text), { message }, text);
});

test("a workout is found in a pasted answer", () => {
  const link = `https://${HOST}/#${toFragment(parse(TEXT))}`;
  const bare = `https://${HOST}/#A;3x(Ski+1:00,Rest+0:30)`;
  for (const answer of [
    link,
    `Here you go:\n\n${link}\n\nEnjoy (26 minutes)!`,
    `[Leg day](${link})`,
    `**${link}**.`,
    `<${link}>`,
    `\`${link}\``,
    TEXT,
  ]) {
    assert.equal(format(fromPaste(answer, HOST)), TEXT, answer);
  }
  assert.equal(format(fromPaste(`([try it](${bare}))`, HOST)), "A; 3x(Ski 1:00, Rest 0:30)");
  assert.equal(format(fromPaste("```\nSki 1:00\nRest 0:30\n```", HOST)), "Ski 1:00, Rest 0:30");
});

test("steps follow each other with their rounds", () => {
  const steps = timeline(parse(TEXT));
  let at = 0;
  for (const s of steps) {
    assert.equal(s.at, at);
    at += s.secs;
  }
  assert.equal(duration(steps), 300 + 3 * (60 + 2 * 40 + 30) + 120);
  assert.deepEqual(steps[0].round, null);
  assert.deepEqual(steps[1].round, { n: 1, of: 3 });
  assert.deepEqual(steps.at(-2).round, { n: 3, of: 3 });
  assert.deepEqual(steps.at(-3).round, { n: 2, of: 2 });
});

test("kinds of step", () => {
  const kinds = {
    Rest: "rest",
    "rest 2 min": "rest",
    "Warm-up": "prepare",
    "Cool down": "cool",
    Row: "work",
    "Restorative yoga": "work",
  };
  for (const [name, kind] of Object.entries(kinds)) assert.equal(kindOf(name), kind, name);
});
