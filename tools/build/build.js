// Generates index.html (inlining site/llms.txt) and sw.js (file list + content hash).
// Usage: build.js <site-dir> <index-out> <sw-out>

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const [site, indexOut, workerOut] = process.argv.slice(2);
const read = (file) => readFileSync(join(site, file));
const fill = (text, placeholder, value) => {
  if (text.split(placeholder).length !== 2) throw new Error(`expected ${placeholder} exactly once`);
  return text.replace(placeholder, () => value);
};
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const index = fill(read("index.html").toString(), "{{guide}}", escape(read("llms.txt").toString().trim()));
writeFileSync(indexOut, index);

const files = readdirSync(site, { recursive: true })
  .map((f) => relative(site, join(site, f)))
  .filter((f) => statSync(join(site, f)).isFile() && f !== "sw.js" && f !== "index.html")
  .sort();
const hash = createHash("sha256").update(index);
for (const file of files) hash.update(file).update(read(file));
const list = ["./", ...files].map((f) => JSON.stringify(f)).join(", ");
const worker = fill(read("sw.js").toString(), "{{version}}", hash.digest("hex").slice(0, 16));
writeFileSync(workerOut, fill(worker, '"{{files}}"', list));
