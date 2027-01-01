// Writes the two files of //:public that depend on others:
// - index.html, with site/llms.txt in place of {{guide}};
// - sw.js, with the list of files to keep offline and a version that changes
//   whenever one of them does.
// Usage: build.js <site directory> <index.html> <sw.js>, the last two outputs.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const [site, indexOut, workerOut] = process.argv.slice(2);
const read = (file) => readFileSync(join(site, file));
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const index = read("index.html")
  .toString()
  .replace("{{guide}}", () => escape(read("llms.txt").toString().trim()));
writeFileSync(indexOut, index);

const files = readdirSync(site, { recursive: true })
  .map((f) => relative(site, join(site, f)))
  .filter((f) => statSync(join(site, f)).isFile() && f !== "sw.js" && f !== "index.html")
  .sort();
const hash = createHash("sha256").update(index);
for (const file of files) hash.update(file).update(read(file));
const worker = read("sw.js")
  .toString()
  .replace("{{version}}", hash.digest("hex").slice(0, 16))
  .replace('"{{files}}"', ["./", ...files].map((f) => JSON.stringify(f)).join(", "));
writeFileSync(workerOut, worker);
