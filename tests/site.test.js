import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { buildPrompt } from "../site/js/prompt.js";
import { format, fromFragment, parse } from "../site/js/workout.js";

const PUBLIC = new URL("../public/", import.meta.url);
const read = (file) => readFileSync(new URL(file, PUBLIC), "utf8");
const guide = read("llms.txt");

test("the links in the guide open", () => {
  const links = [...guide.matchAll(/https:\/\/intervals\.benbirt\.io\/#(\S+)/g)].map((m) => m[1]);
  assert.ok(links.length);
  for (const link of links) assert.ok(fromFragment(link).items.length);
  // So do the steps quoted on their own.
  for (const [, text] of guide.matchAll(/`([^`]*\+\d+:\d\d\)?)`/g)) assert.ok(fromFragment(text).items.length, text);
});

test("the page holds the guide for agents that read only its HTML", () => {
  const html = read("index.html");
  const [, pre] = /<pre id="guide">([^]*?)<\/pre>/.exec(html);
  assert.equal(pre.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"), guide.trim());
  assert.ok(!html.includes("{{"));
});

test("the prompt holds the request, the guide and the workout to change", () => {
  const made = buildPrompt(guide, "20 minutes of rowing");
  assert.ok(made.includes("20 minutes of rowing") && made.includes(guide.trim()));
  assert.ok(buildPrompt(guide, "shorter", "https://x/#Ski+1:00").includes("https://x/#Ski+1:00"));
});

test("every file is kept offline", () => {
  const worker = read("sw.js");
  const files = JSON.parse(/const FILES = (\[.*\]);/.exec(worker)[1]);
  const all = readdirSync(PUBLIC, { recursive: true }).filter((f) => statSync(new URL(f, PUBLIC)).isFile());
  assert.deepEqual(files.sort(), [...all.filter((f) => f !== "index.html" && f !== "sw.js"), "./"].sort());
  assert.match(worker, /const VERSION = "[0-9a-f]{16}"/);
});

test("the starter workouts are in the form that links use", () => {
  const [, list] = /const STARTERS = \[([^]*?)\n\];/.exec(read("js/app.js"));
  for (const [, text] of list.matchAll(/"(.*)"/g)) assert.equal(format(parse(text)), text);
});
