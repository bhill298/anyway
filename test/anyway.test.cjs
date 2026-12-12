"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { copyFileSync, readFileSync, writeFileSync, mkdtempSync, rmSync } = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const engine = require("../extension/engine.js");
const rules = require("../extension/rules.json");
const run = (s, cfg = rules, chance = 0) => engine.rewriteText(s, cfg, { chance, seed: "test" });
const script = path.resolve(__dirname, "../skills/anyway/scripts/anyway.cjs");
const cli = (args, input) => spawnSync(process.execPath, [script, ...args], { input });
const label = "Why this matters";
const clone = () => structuredClone(rules);

test("the bundle validates, with alternatives for every rule", () => {
  engine.validate(rules);
  assert.equal(rules.chance, 0);
  for (const rule of rules.rules) {
    assert.ok(rule.plain.length >= 3 && rule.jokes.length >= 3, rule.id);
  }
});

test("every literal variant is reachable under its own matching constraints", () => {
  for (const rule of rules.rules) {
    if (["positive", "fragment", "reverse", "both"].includes(rule.kind)) continue;
    for (const phrase of rule.matches) {
      const cfg = { ...rules, rules: [rule], matching: "exact" };
      const suffix = rule.kind === "prefix" ? " this example." : ".";
      const s = "This software runs on a server.\n" + phrase + suffix;
      assert.notEqual(run(s, cfg), s, phrase);
      assert.notEqual(run(s, cfg, 100), s, phrase + " with jokes");
    }
  }
});

test("the primary label needs no second cue and only label text changes", () => {
  for (const phrase of [label, "Why This Matters", "WHY THIS MATTERS", "Why  this matters?"]) {
    assert.notEqual(run(phrase), phrase);
  }
  const source = "Why this matters: Only 17% of respondents agreed.";
  assert.ok(run(source).endsWith(" Only 17% of respondents agreed."));
  assert.doesNotMatch(run(source), /\?:/);
  for (const line of ["I understand why this matters.", "Why this matters to developers",
    "## Why this matters: A history", "Let's dive in!", "Let’s dive in.", "In today’s fast-paced digital landscape,",
    "It’s worth noting that this is robust.", "An enduring testament to skill.", "A beat.", "That's not nothing."]) {
    assert.equal(run(line + "\n" + label).split("\n")[0], line);
  }
});

test("checks use distinct enabled rules, never repeated matches or replacements", () => {
  const source = "Why it matters\nWhy it matters";
  assert.equal(run(source), source);
  assert.equal(run("Key takeaways"), "Key takeaways");
  assert.notEqual(run("Key takeaways\n" + label).split("\n")[0], "Key takeaways");
  const cfg = clone();
  cfg.rules.find(r => r.matches.includes(label)).enabled = false;
  assert.equal(run("The fix\n" + label, cfg), "The fix\n" + label);
  assert.equal(run(label, { ...rules, matching: "strict" }), label);
  assert.notEqual(run("The fix", { ...rules, matching: "exact" }), "The fix");
});

test("draws without replacement and avoids repeats at bag boundaries", () => {
  for (const chance of [0, 100]) {
    const pool = rules.rules[0][chance ? "jokes" : "plain"];
    const input = Array(32).fill(label).join("\n");
    const out = run(input, rules, chance).split("\n");
    assert.equal(new Set(out.slice(0, pool.length)).size, pool.length);
    assert.ok(out.every((item, i) => pool.includes(item) && out[i - 1] !== item));
    assert.deepEqual(out, run(input, rules, chance).split("\n"));
  }
});

test("checks dashes only on qualifying text, respecting quotations", () => {
  const pair = "My bike — the red one — is here.";
  assert.equal(run(pair), pair);
  assert.ok(run(label + "\n" + pair).endsWith("My bike (the red one) is here."));
  const mixed = "“No.” These two—salt and pepper—go together.";
  assert.ok(run(label + "\n" + mixed).endsWith("“No.” These two (salt and pepper) go together."));
  for (const line of ["One — two.", "One — two. Three — four.", "“My bike — the red one — is here.”",
    "A — one — two — end", "This -- not that -- works."]) {
    assert.ok(run(label + "\n" + line).endsWith(line));
  }
});

test("preserves credit separators and dashes that introduce a rebuttal", () => {
  const source = [
    "Night train — Sunday edition — timetables.example.org/routes",
    "Weather report — Daily update — https://example.org",
    "The total is an estimate — labor and parts — never a firm quote.",
    "It was a rehearsal — costumes and all — not the premiere."
  ].join("\n");
  assert.ok(run(label + "\n" + source).endsWith("\n" + source));
  assert.equal(run(source, { ...rules, dashes: "pairs" }), source);
  const asides = "The dog — a terrier — never barks.\nThe club — a local group — meets at example.org.";
  assert.ok(run(label + "\n" + asides).endsWith(
    "The dog (a terrier) never barks.\nThe club (a local group) meets at example.org."
  ));
});

test("explicit contrasts keep both sides and preserve the direction", () => {
  for (const line of ["It’s a cache, not a backup.", "It's not a backup. It's a cache.",
    "This is not a backup, this is a cache.", "Speed, not accuracy.", "Quality, not quantity", "A cache, not a backup"]) {
    for (const chance of [0,100]) {
      const result = run(line, rules, chance);
      assert.notEqual(result, line);
      assert.doesNotMatch(result, /[{}]/);
      assert.match(result, /cache.*backup|Speed.*accuracy|Quality.*quantity/iu);
    }
  }
  assert.match(run("It's not just a tool, it's a toy."), /a tool.*a toy/);
  assert.doesNotMatch(run("It's not just a tool, it's a toy."), /\bnot\b/);
  assert.notEqual(run("Trust, not fear."), "Trust, not fear.");
});

test("leaves commands, longer clauses, quoted text and numbers alone", () => {
  for (const line of ["Take one, not two.", "Take aspirin, not tea.", "Use wood, not steel.",
    "We need time, not money.", "The gate reads the source, not the value.", "This is 50%, not 20%.",
    "The birds eat bugs, not grain.", "It's written in Java, not Python.",
    "This is a table, not a chair, in the dining room.", "It’s not just cheap, it’s free.",
    "It's an answer, not a question about how to respond.", "“Speed, not accuracy.”", "‘Speed, not accuracy.’",
    "She wrote “a load-bearing assumption”.", "I asked for food, not advice."]) {
    assert.equal(run(line), line);
  }
});

test("doesn't strand lowercase prose or drop a preposition in a contrast", () => {
  for (let seed = 0; seed < 20; seed++) {
    const result = engine.rewriteText("Why this matters: money is tight.", rules, { seed });
    assert.match(result, /: money is tight\.$/);
    const contrast = engine.rewriteText("It's about speed, not cost.", rules, { seed });
    assert.doesNotMatch(contrast, /isn’t cost|than about|to about/);
    assert.match(contrast, /about speed.*cost/);
  }
});

test("technical rewrites need matching language in the right context", () => {
  assert.equal(run("The submarine has an escape hatch."), "The submarine has an escape hatch.");
  assert.equal(run("A load-bearing wall supports the roof."), "A load-bearing wall supports the roof.");
  assert.notEqual(run("The API provides an escape hatch."), "The API provides an escape hatch.");
  assert.doesNotMatch(run("This is a load-bearing assumption."), /load-bearing/);
  assert.equal(run("The shape of the problem."), "The shape of the problem.");
  assert.equal(run("Take a software test.\nThe submarine has an escape hatch.").split("\n")[1],
    "The submarine has an escape hatch.");
});

test("canned replies preserve the rest of the paragraph, dates and stance", () => {
  assert.match(run("I want to gently push back on the second option."), /the second option\.$/);
  assert.ok(run("As of my last knowledge update in July 2024, it worked.").endsWith(" in July 2024, it worked."));
  assert.equal(run("Great question!"), "Great question!");
  assert.ok(!run("Great question! Details follow.\nNow I have the full picture.").includes("Great question"));
  assert.ok(run("Hope this helps.\n" + label).startsWith("Hope this helps."));
});

test("only strips decorative emoji on matched headings, keeps citation numbers", () => {
  assert.ok(!run("## 💡 Why this matters").includes("💡"));
  assert.equal(run("## 💡 Reasons"), "## 💡 Reasons");
  assert.ok(run("## 💡 Why this matters", { ...rules, emoji: false }).includes("💡"));
  assert.equal(run("A [cite: 3, 12] B :contentReference[oaicite:16]{index=16} C 〖85†L261-269〗."),
    "A [3, 12] B [16] C [85, L261-269].");
  assert.equal(run("[cite: 7]", { ...rules, citations: false }), "[cite: 7]");
});

test("the standalone CLI includes the current engine and rules", t => {
  const sync = spawnSync(process.execPath, [path.resolve(__dirname, "../scripts/sync-cli.cjs"), "--check"]);
  assert.equal(sync.status, 0, sync.stderr.toString());

  const dir = mkdtempSync(path.join(os.tmpdir(), "anyway-standalone-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(script, path.join(dir, "anyway.cjs"));
  const result = spawnSync(process.execPath, ["anyway.cjs", "--seed", "test"], { cwd: dir, input: label, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, run(label));
});

test("UTF-8 CLI preserves BOM, line endings, Markdown fences and source files", t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "anyway-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const input = path.join(dir, "input.txt");
  const out = path.join(dir, "output.txt");
  const source = "\uFEFF## Why this matters\r\n\r\n> Why this matters\n~~~\nWhy this matters\n~~~\r\nCafé ☕";
  writeFileSync(input, source);
  assert.equal(cli([input, "-o", out, "--seed", "test"]).status, 0);
  assert.equal(readFileSync(input, "utf8"), source);
  const result = readFileSync(out, "utf8");
  assert.equal(result, run(source));
  assert.ok(result.startsWith("\uFEFF## "));
  assert.ok(result.endsWith(source.slice(source.indexOf("\r"))));
  assert.notEqual(cli([input, "-o", input]).status, 0);
  assert.equal(readFileSync(input, "utf8"), source);
  assert.notEqual(cli([], Buffer.from([0xff, 0xfe])).status, 0);
});

test("an exported rule file works in the CLI, jokes require explicit opt-in", t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "anyway-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cfg = clone();
  cfg.chance = 100;
  cfg.rules[0].plain = ["Plain"];
  cfg.rules[0].jokes = ["Funny"];
  const file = path.join(dir, "rules.json");
  writeFileSync(file, JSON.stringify(cfg));
  assert.equal(cli(["-c", file], label).stdout.toString(), "Plain");
  assert.equal(cli(["-c", file, "--jokes"], label).stdout.toString(), "Funny");
});

test("treats user expressions as literal data and validates contrast slots", () => {
  const cfg = clone();
  cfg.rules[0].matches = ["(abc)*", "C++"];
  cfg.rules[0].plain = ["$1 <b>Hi</b>"];
  assert.equal(run("(abc)*", cfg), "$1 <b>Hi</b>");
  assert.equal(run("abc", cfg), "abc");
  cfg.rules.find(r => r.kind === "fragment").plain = ["{x}"];
  assert.throws(() => engine.validate(cfg), /both/);
});

test("updates preserve custom fields and refresh the rest", async () => {
  let stored = {};
  const config = clone();
  function loadSettings() {
    const context = { structuredClone, Anyway: engine, browser: {
      runtime: { sendMessage: async () => config },
      storage: { local: { get: async () => stored, set: async data => { stored = data; } } }
    } };
    vm.runInNewContext(readFileSync(path.resolve(__dirname, "../extension/settings.js"), "utf8"), context);
    return context.AnywaySettings;
  }
  const settings = loadSettings();
  const draft = (await settings.load()).config;
  draft.chance = 33;
  draft.rules[0].plain = ["My text"];
  await settings.save(draft);
  config.rules[0].jokes = ["New joke"];
  config.rules[1].plain = ["New default"];
  const result = (await loadSettings().load()).config;
  assert.equal(result.chance, 33);
  assert.equal(result.rules[0].plain[0], "My text");
  assert.equal(result.rules[0].jokes[0], "New joke");
  assert.equal(result.rules[1].plain[0], "New default");
});
