#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { rewriteText, validate } = require("./extension/engine.js");

const help = `Usage
  node anyway.cjs [options] [input.txt | -]

Read a UTF-8 file or standard input. Print the result to standard output
unless you specify a new file with -o. Input files are never overwritten.

  -o, --output FILE   Save a new file (useful for keeping line endings)
  -c, --config FILE   Use rules exported from the Firefox options page
  -j, --jokes         Include funny replacements (off by default)
      --seed TEXT     Repeat the same choices with the same input and rules
  -h, --help          Show this message`;

function read(file) {
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(file));
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      output: { type: "string", short: "o" },
      config: { type: "string", short: "c" },
      jokes: { type: "boolean", short: "j" },
      seed: { type: "string" },
      help: { type: "boolean", short: "h" }
    }
  });
  if (values.help) return console.log(help);
  if (positionals.length > 1) throw Error("Give one input file at a time.");
  const [input = "-"] = positionals;
  if (input === "-" && process.stdin.isTTY) throw Error(help);
  const configPath = values.config ?? path.join(__dirname, "extension", "rules.json");
  const config = validate(JSON.parse(read(configPath).replace(/^\uFEFF/, "")));
  const source = read(input === "-" ? 0 : input);
  const result = rewriteText(source, config, {
    chance: values.jokes ? 100 : 0,
    seed: values.seed
  });
  if (values.output && values.output !== "-") {
    fs.writeFileSync(values.output, result, { encoding: "utf8", flag: "wx" });
  } else {
    process.stdout.write(result);
  }
}

try {
  main();
} catch (error) {
  console.error("anyway:", error.message);
  process.exitCode = 1;
}
