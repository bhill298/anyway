"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const script = path.join(root, "skills/anyway/scripts/anyway.cjs");
const read = file => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const current = read(script);
const marker = "// Command-line interface\n";
const start = current.indexOf(marker);
if (start < 0) throw Error("Missing CLI section in " + script);

const engine = read(path.join(root, "extension/engine.js")).trimEnd();
const rules = read(path.join(root, "extension/rules.json")).trimEnd();
const updated = [
  "#!/usr/bin/env node",
  "// Bundled from the extension by scripts/sync-cli.cjs.",
  engine,
  "",
  "const defaultRules = " + rules + ";",
  "",
  current.slice(start)
].join("\n");

if (process.argv.includes("--check")) {
  if (updated !== current) throw Error("Run node scripts/sync-cli.cjs to update the bundled CLI.");
} else {
  fs.writeFileSync(script, updated);
}
