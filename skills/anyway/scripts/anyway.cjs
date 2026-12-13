#!/usr/bin/env node
// Bundled from the extension by scripts/sync-cli.cjs.
"use strict";

globalThis.Anyway = (() => {
  const kinds = ["label", "line", "opener", "closing", "prefix", "technical", "inline", "positive", "reverse", "both", "fragment"];
  const matching = ["guarded", "exact", "strict"];
  const dashes = ["off", "guarded", "pairs", "singles"];
  const word = text => text.trim().replace(/[’‘]/gu, "'").replace(/\s+/gu, " ").toLowerCase();

  function validate(config) {
    if (config?.version !== 1 || !Array.isArray(config.rules)) throw Error("Expected a version 1 rules file.");
    if (!matching.includes(config.matching)) throw Error("Choose a matching mode.");
    if (!dashes.includes(config.dashes)) throw Error("Choose a dash setting.");
    if (!Number.isInteger(config.chance) || config.chance < 0 || config.chance > 100) {
      throw Error("Joke frequency must be a whole number from 0 to 100.");
    }
    if (typeof config.emoji !== "boolean" || typeof config.citations !== "boolean") {
      throw Error("Invalid emoji or citation setting.");
    }
    const seen = new Set();
    const ids = new Set();
    const shapes = new Set();
    for (const [index, rule] of config.rules.entries()) {
      const problem = message => { throw Error("Rule " + (index + 1) + " · " + message); };
      if (!kinds.includes(rule?.kind)) problem("Choose a match type.");
      if (rule.id !== undefined) {
        if (typeof rule.id !== "string" || !rule.id.trim() || ids.has(rule.id)) problem("Give each rule a unique ID.");
        ids.add(rule.id);
      }
      if (typeof rule.enabled !== "boolean" || typeof rule.needsCue !== "boolean") {
        problem("Invalid switch setting.");
      }
      if (structures.includes(rule.kind)) {
        if (shapes.has(rule.kind)) problem("Duplicate contrast pattern.");
        shapes.add(rule.kind);
      }
      for (const key of ["matches", "plain", "jokes"]) {
        const list = rule[key];
        if (!Array.isArray(list) || (!list.length && key !== "jokes")) {
          if (key === "matches") problem("Enter at least one phrase to match.");
          if (key === "plain") problem("Add at least one plain replacement.");
          problem("Missing jokes.");
        }
        const unique = new Set();
        for (const entry of list) {
          if (typeof entry !== "string" || !entry.trim() || /[\r\n\0]/u.test(entry)) {
            problem("Put one phrase per line in " + key + ".");
          }
          const form = word(entry);
          if (unique.has(form)) problem("Repeated entry in " + key + ".");
          unique.add(form);
          if (key !== "matches") {
            if (structures.includes(rule.kind)) {
              if (!entry.includes("{x}") || !entry.includes("{y}")) problem("Keep both {x} and {y} in each template.");
              if (rule.kind !== "fragment" && !entry.includes("{s}")) problem("Keep {s} in each sentence template.");
              if (rule.kind === "fragment" && /\{[sp]\}/u.test(entry)) problem("Fragments have only {x} and {y}.");
            }
            continue;
          }
          if (/[.!?:]$/u.test(form)) problem("Leave the final punctuation off the match.");
          if (seen.has(form)) problem("Another rule already matches “" + entry + "”.");
          seen.add(form);
        }
      }
    }
    return config;
  }

  function randomSource(seed) {
    if (seed === undefined) return Math.random;
    let state = 2166136261;
    for (const c of String(seed)) state = Math.imul(state ^ c.codePointAt(0), 16777619);
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  // Draw each variant once before refilling. Avoid a repeat across refills too.
  function choices(random) {
    const bags = new Map();
    return list => {
      if (!bags.has(list)) bags.set(list, { remaining: [], last: null });
      const bag = bags.get(list);
      if (!bag.remaining.length) {
        bag.remaining = [...list];
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [bag.remaining[i], bag.remaining[j]] = [bag.remaining[j], bag.remaining[i]];
        }
        if (list.length > 1 && bag.remaining.at(-1) === bag.last) {
          bag.remaining.push(bag.remaining.shift());
        }
      }
      return bag.last = bag.remaining.pop();
    };
  }

  const structures = ["positive", "reverse", "fragment", "both"];
  const software = /\b(?:API|SDK|software|repository|repo|codebase|compiler|deploy(?:ment|s|ed)?|rollout|rollback|production|database|server|serverless|microservices?|pull request|feature flag|config(?:uration)?|JavaScript|Python|Kubernetes|docker|runtime|middleware|plugin|dependency|dependencies|frontend|backend|endpoints?|webhooks?|tests?|function|commit|library|framework|caching|class method|merge|GitHub)\b/iu;
  const literal = /\b(?:aircraft|boat|ship|submarine|capsule|roof|cockpit|explos\w*|building|tunnel|airlock|emergency exit|ceiling|concrete|steel)\b/iu;
  // Mask quotations without shifting the offsets used for edits. A quotation
  // in the preceding sentence shouldn't block a later parenthetical aside.
  function maskQuotes(text) {
    return text.replace(/“[^”]*(?:”|$)|«[^»]*(?:»|$)|"[^"]*(?:"|$)|(?<!\w)['‘][^'’\n]+['’](?!\w)|\x60[^\x60]*\x60/gu,
      span => "\0".repeat(span.length));
  }
  const symbol = /^(?:(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0F\u200D\p{Emoji_Modifier}]*\s*)+/u;
  const capital = s => s.slice(0, 1).toUpperCase() + s.slice(1);

  // Keep both clauses. A fragment must look like two short noun phrases.
  // Reject numbers, pronouns, commands, subordinate clauses and interruptions.
  function simple(s) {
    return /^(?:[A-Za-z]+(?:[-’'][A-Za-z]+)*)(?: +[A-Za-z]+(?:[-’'][A-Za-z]+)*){0,4}$/u.test(s)
      && !/\b(?:not|no|just|never|without|none|and|or|but|yet|so|if|nor|because|when|where|that|which|who|while|unless|although|should|would|may|could|can|will|must|can’t|is|are|am|was|were|be|been|has|have|had|does|do|did|don['’]t|you|we|i|they|she|he|it|one|two|three|four|five|six|seven|eight|nine|ten)\b/iu.test(s);
  }
  const command = /^(?:take|pick|choose|avoid|go|use|try|put|set|wait|read|turn|make|need|want|add|remove|select|write|send|give|keep|get|stop|start|think|consider|ask|focus|eat|pay|run|buy|build|call|look|click|install|move|press|push|bring|delete|store|save|stay|work|skip|check|expect|always|please|remember|ensure|prefer|change|apply|aim|let|find|test|drink|drive|mix|cut|open|close|show|tell|pass|hold|enter|see|leave|wait|trust|manage|create|try|only|more|less|maybe|here|yes|well)\b/iu;

  function contrast(text, patterns) {
    if (!/\bnot\s/iu.test(text)) return [];
    const hits = [];
    // Split only for recognition. Offsets below leave trailing marks intact.
    for (const part of text.matchAll(/[^.!?:\n\0]+/gu)) {
      const body = part[0].trim();
      if (!body || body.length > 150 || !/\bnot\b/iu.test(body)) continue;
      const start = part.index + part[0].indexOf(body);
      let end = start + body.length;
      if (start && !/[.!?:]\s+$/u.test(text.slice(Math.max(0, start - 8), start))) continue;
      if (end < text.trimEnd().length && text[end] !== ".") continue;
      if (text[end] === "." && /\S/u.test(text[end + 1] || "")) continue;
      let kind, x, y, s, p;
      const copula = /^(it['’]s|it is|this is|that['’]s|that is) (.+)$/iu.exec(body);
      if (copula) {
        s = copula[1];
        p = capital(s.split(/[ ’']/u)[0]);
        const rest = copula[2];
        const negated = /^not (just |only )?(.+?)$/iu.exec(rest);
        if (negated) {
          kind = negated[1] ? "both" : "reverse";
          const pieces = negated[2].split(/,\s+/u);
          if (pieces.length > 2) continue;
          x = pieces[0];
          const following = pieces[1] ?? /^\.\s+([^.!?:\n\0]+)(?=\.|$)/u.exec(text.slice(end))?.[1];
          if (!following) continue;
          const other = /^(it['’]s|it is|this is|that['’]s|that is) (?:also )?(.+)$/iu.exec(following);
          if (!other || other[1].split(/[ ’']/u)[0].toLowerCase() !== p.toLowerCase()) continue;
          if (!pieces[1]) end += text.slice(end).indexOf(following) + following.trimEnd().length;
          y = other[2].trim();
          if (kind === "both" && ![x, y].every(v => /^(?:an?|the) /iu.test(v))) continue;
        } else {
          kind = "positive";
          [x, y] = rest.split(/,\s+not\s+/iu);
        }
      } else {
        kind = "fragment";
        [x, y] = body.split(/,\s+not\s+/iu);
        if ((x.includes(" ") && command.test(x)) || /^(?:to|there|let['’]s) /iu.test(x)) continue;
        if (/ (?:a|an|the|our|your|their|my|its)\b/iu.test(x)) continue;
        const terms = phrase => phrase.replace(/^(?:an?|the|our|my|your|their|its) /iu, "").split(" ").length;
        if (!y || terms(x) > 3 || Math.abs(terms(x) - terms(y)) > 1) continue;
      }
      if (!patterns.has(kind) || !x || !y || !simple(x) || !simple(y)) continue;
      if (/\b(?:by|from|in|with|at|through|to|for|on|under|over|via)\b/iu.test(x)) continue;
      if (kind !== "fragment" && /^about /iu.test(x) && !/^about /iu.test(y)) {
        if (kind !== "positive") continue;
        y = "about " + y;
      }
      if ((body.match(/,/gu) || []).length > 1 || /\bnot\b.*\bnot\b/iu.test(body)) continue;
      if (kind === "fragment" && /\b(?:need|want|prefer|expect|requires?|means?|matters?|likes?|needs?|wants?|gets?|costs?|includes?|uses?|for|to|of|from|at|by|in|on|with)\b/iu.test(x)) continue;
      hits.push({ ...patterns.get(kind), start, end, slots: { x, y, s, p } });
    }
    return hits;
  }

  function compile(config) {
    const index = new Map();
    const patterns = new Map();
    const within = [];
    const prefixes = [];
    config.rules.forEach((rule, id) => {
      if (!rule.enabled) return;
      const item = { id, rule };
      if (structures.includes(rule.kind)) {
        patterns.set(rule.kind, item);
        return;
      }
      for (const match of rule.matches) {
        const key = word(match);
        index.set(key, item);
        if (rule.kind === "prefix") prefixes.push(key);
        if (["inline", "technical"].includes(rule.kind)) within.push(key);
      }
    });
    // User phrases are literal. Only the engine provides regular expressions.
    function alternatives(values) {
      return values.sort((a, b) => b.length - a.length).map(phrase =>
        phrase.replace(/[.*+?^$()|[\]\\]/gu, "\\$&").replaceAll("'", "['’‘]").replaceAll(" ", "\\s+")
      ).join("|");
    }
    const inside = within.length && new RegExp("(?<![\\p{L}\\p{N}_/-])(?:" + alternatives(within) +
      ")(?![\\p{L}\\p{N}_/-])", "giu");
    const prefix = prefixes.length && new RegExp("^(?:" + alternatives(prefixes) + ")(?=\\s|,|$)", "iu");

    return function match({ text: original, heading }, i, blocks) {
      const text = maskQuotes(original);
      const hits = [];
      const start = text.search(/\S/u);
      if (start < 0) return hits;
      let line = text.slice(start).trimEnd();
      const emoji = line.match(symbol)?.[0] || "";
      line = line.slice(emoji.length);
      const offset = start + emoji.length;
      const boundary = /[.!?:](?=\s|$)|$/u.exec(line);
      const mark = boundary[0];
      const end = offset + boundary.index + mark.length;
      const whole = boundary.index + mark.length === line.length;
      const item = index.get(word(line.slice(0, boundary.index)));
      const type = item?.rule.kind;
      const label = type === "label" && (whole || mark === ":") && mark !== "!";
      const opener = type === "opener";
      const closing = type === "closing" && whole && i === blocks.length - 1;
      if ((whole || !heading) && (label || opener || closing || (type === "line" && whole))) {
        const strip = config.emoji && (heading || (whole && label));
        const lower = mark === ":" && /^\s+[a-z]/u.test(text.slice(end));
        hits.push({ ...item, start: strip ? start : offset, end, mark, whole, heading, lower });
      } else if (!heading && prefix) {
        const lead = prefix.exec(line);
        if (lead) hits.push({ ...index.get(word(lead[0])), start: offset, end: offset + lead[0].length });
      }
      if (inside) {
        for (const m of text.matchAll(inside)) {
          const entry = index.get(word(m[0]));
          if (entry.rule.kind === "technical") {
            const context = blocks.slice(Math.max(i - 2, 0), i + 3).map(b => b.text).join(" ");
            if (!software.test(context) || literal.test(text)) continue;
          }
          hits.push({ ...entry, start: m.index, end: m.index + m[0].length,
            capitalize: /^[A-Z]/u.test(m[0]) });
        }
      }
      hits.push(...contrast(text, patterns));
      if (config.citations) {
        const refs = /:contentReference\[oaicite:(\d+)\]\{index=(\d+)\}|\[cite:\s*(\d+(?:,\s*\d+)*)\]|〖(\d+)†L(\d+)(?:-L?(\d+))?〗/gu;
        for (const m of text.matchAll(refs)) {
          const numbers = m[1] ? [...new Set([m[1], m[2]])].join(", ") :
            m[3] || m[4] + ", L" + m[5] + (m[6] ? "-" + m[6] : "");
          hits.push({ id: "citation", start: m.index, end: m.index + m[0].length, fixed: "[" + numbers + "]" });
        }
      }
      return hits.sort((a, b) => a.start - b.start || b.end - a.end);
    };
  }

  function wording(hit, choice) {
    const { mark, whole, heading, rule, slots } = hit;
    const value = choice.trim();
    if (slots) {
      // Keep "about" on both sides when splitting a sentence, but avoid
      // doubling it in "It's about cost rather than about speed".
      const repeated = /^about /iu.test(slots.x) && /^about /iu.test(slots.y);
      let first = true;
      return value.replace(/\{([xysp])\}/gu, (_, key) => {
        if (!repeated || !["x", "y"].includes(key) || value.includes(".")) return slots[key];
        const term = first ? slots[key] : slots[key].slice(6);
        first = false;
        return term;
      });
    }
    if (mark === undefined) return hit.capitalize ? capital(value) : value;
    if (/[.!?:]$/u.test(value)) return value;
    if (mark === ":") return value + ":";
    if (heading || (whole && !mark)) return value;
    if (rule.kind === "label" && mark === "?") return value;
    return value + (mark === "?" ? "." : mark || ".");
  }

  function dashEdit(text, mode, qualifies) {
    if (mode === "off" || (!qualifies && mode !== "pairs")) return;
    const first = text.indexOf("—");
    if (first < 0) return;
    text = maskQuotes(text);
    if (first !== text.indexOf("—")) return;
    const only = text.lastIndexOf("—") === first;
    if (only && mode !== "singles") return;
    if (!only && text.indexOf("—", first + 1) !== text.lastIndexOf("—")) return;
    const pattern = only
      ? /(?<=[A-Za-z])[ \t\u00a0]*—[ \t\u00a0]*(?=[A-Za-z])/u
      : /(?<=[A-Za-z])[ \t\u00a0]*—[ \t\u00a0]*([\w][\w ,'’/-]{0,74}?)[ \t\u00a0]*—[ \t\u00a0]*(?=[a-z])/u;
    const m = pattern.exec(text);
    if (!m) return;
    // A second separator can lead into a credit URL or a separate contrast.
    // Parentheses would leave that last part hanging off the sentence.
    if (!only) {
      const tail = text.slice(m.index + m[0].length);
      if (/^(?:https?:\/\/|(?:[a-z0-9-]+\.)+[a-z]{2,}\b)/iu.test(tail)) return;
      if (/^(?:not|never)\s+(?:an?|the)\b/iu.test(tail)) return;
    }
    return { start: m.index, end: m.index + m[0].length, value: only ? " - " : " (" + m[1] + ") " };
  }

  // Keep offsets relative to the original text so edits can span inline markup.
  function create(config, { chance = config.chance, seed } = {}) {
    validate(config);
    const match = compile(config);
    const random = randomSource(seed);
    const draw = choices(random);
    const beforeLowercase = new Map();
    function choose(hit) {
      const { rule } = hit;
      const funny = rule.jokes.length && random() * 100 < chance &&
        !(rule.id === "why-this-matters" && !hit.whole);
      let pool = funny ? rule.jokes : rule.plain;
      if (hit.lower) {
        if (!beforeLowercase.has(pool)) beforeLowercase.set(pool, pool.filter(v => !/[.!?]$/u.test(v)));
        const suitable = beforeLowercase.get(pool);
        if (suitable.length) pool = suitable;
      }
      return wording(hit, draw(pool));
    }
    return function plan(blocks) {
      const hits = blocks.map(match);
      // Count distinct rules in the original text. A repeated phrase or
      // anything inserted by a replacement cannot become another cue.
      const multiple = new Set(hits.flat().map(hit => hit.id)).size > 1;
      const allowed = hit => multiple || config.matching === "exact" ||
        (config.matching === "guarded" && !hit.rule?.needsCue);
      const qualifies = hits.some(row => row.some(allowed));
      return blocks.map((block, i) => {
        const edits = [];
        for (const hit of hits[i]) {
          if (!allowed(hit) || hit.start < (edits.at(-1)?.end ?? 0)) continue;
          const { start, end } = hit;
          const value = hit.fixed ?? choose(hit);
          edits.push({ start, end, value });
        }
        const dash = dashEdit(block.text, config.dashes, qualifies);
        if (dash && !edits.some(e => e.start < dash.end && e.end > dash.start)) edits.push(dash);
        return edits.sort((a, b) => a.start - b.start);
      });
    };
  }

  function apply(text, edits) {
    for (let i = edits.length - 1; i >= 0; i--) {
      const { start, end, value } = edits[i];
      text = text.slice(0, start) + value + text.slice(end);
    }
    return text;
  }

  function rewriteText(input, config, options) {
    const parts = input.split(/(\r\n|\r|\n)/u);
    const blocks = [];
    let fence;
    for (let i = 0; i < parts.length; i += 2) {
      const line = parts[i];
      const marker = line.match(/^\uFEFF? {0,3}(\x60{3,}|~{3,})(.*)$/u);
      if (fence) {
        if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = null;
        continue;
      }
      if (marker) { fence = marker[1]; continue; }
      if (!line.trim() || /^\uFEFF?(?: {4}|\t|\s*>)/u.test(line) || /[\x60]|<\/?[a-z][^>]*>|\]\(/iu.test(line)) continue;
      const prefix = line.match(/^\uFEFF? {0,3}(#{1,6}[ \t]+)?/u);
      blocks.push({ i, prefix: prefix[0], heading: !!prefix[1], text: line.slice(prefix[0].length) });
    }
    const edits = create(config, options)(blocks);
    blocks.forEach(({ i, text, prefix }, index) => {
      parts[i] = prefix + apply(text, edits[index]);
    });
    return parts.join("");
  }

  return { create, validate, apply, rewriteText };
})();

if (typeof module !== "undefined") module.exports = globalThis.Anyway;

const defaultRules = {
  "version": 1,
  "matching": "guarded",
  "dashes": "guarded",
  "chance": 0,
  "emoji": true,
  "citations": true,
  "rules": [
    {
      "id": "why-this-matters",
      "kind": "label",
      "enabled": true,
      "needsCue": false,
      "matches": ["Why this matters"],
      "plain": ["So what?", "What difference does this make?", "Why care?", "What’s at stake", "Why it makes a difference", "The reason to care"],
      "jokes": ["I'm violently shitting myself rn", "I swear this is going somewhere", "My god, the implications", "I was hoping you’d ask because I made a whole heading for it"]
    },
    {
      "id": "one-honest-caveat",
      "kind": "label",
      "enabled": true,
      "needsCue": false,
      "matches": ["One honest caveat", "An honest caveat", "The honest caveat"],
      "plain": ["One caveat", "One thing to keep in mind", "A word of caution"],
      "jokes": ["The part I was hoping you wouldn’t ask about", "One little asterisk with a lot going on", "There is, of course, a catch"]
    },
    {
      "id": "heres-where-it-gets-interesting",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["Here's where it gets interesting", "But here's where it gets interesting", "Now here's where it gets interesting", "And here's where it gets interesting", "Here's where things get interesting", "But here's where things get interesting", "Now here's where things get interesting", "And here's where things get interesting"],
      "plain": ["Here’s the interesting bit", "This part’s interesting", "One detail stands out"],
      "jokes": ["I'm gonna need you to start being interested now", "I’m told it picks up around here", "This part got a little star in the margin"]
    },
    {
      "id": "heres-the-part-most-people-miss",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["Here's the part most people miss", "Here's what most people miss", "And here's what most people miss", "But here's what most people miss", "This is what most people miss", "And this is what most people miss"],
      "plain": ["One thing people tend to miss", "A detail most people overlook", "This is easy to miss"],
      "jokes": ["Apparently we all scrolled past this bit", "This is where most of us apparently stopped reading", "In case your eyes glazed over a paragraph ago"]
    },
    {
      "id": "why-it-matters",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["Why it matters"],
      "plain": ["What’s at stake", "What difference does it make?", "Why care?"],
      "jokes": ["So what’s the big damn deal?", "This had better be going somewhere", "Please pretend this was your next question"]
    },
    {
      "id": "heres-the-kicker",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["Here's the kicker", "And here's the kicker", "But here's the kicker", "Now here's the kicker"],
      "plain": ["Here’s the surprising part", "There’s a twist", "The surprise"],
      "jokes": ["Get a load of this", "You’re gonna love this bit", "You may want to put your drink down"]
    },
    {
      "id": "the-uncomfortable-truth",
      "kind": "label",
      "enabled": true,
      "needsCue": false,
      "matches": ["The uncomfortable truth", "An uncomfortable truth", "The uncomfortable reality"],
      "plain": ["The hard part", "What’s hard to admit", "The unpleasant bit"],
      "jokes": ["The part we’d all prefer to skip", "Well, this is awkward", "I liked this better before I knew"]
    },
    {
      "id": "and-honestly",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["And honestly", "But honestly"],
      "plain": ["Frankly", "To be honest", "If I’m being honest"],
      "jokes": ["I’ve decided to try honesty for a bit", "Fuck it, I’ll say it", "I guess we’re saying this out loud"]
    },
    {
      "id": "the-honest-answer",
      "kind": "label",
      "enabled": true,
      "needsCue": false,
      "matches": ["The honest answer", "The genuine answer", "My honest answer"],
      "plain": ["The answer", "The straight answer", "A frank answer"],
      "jokes": ["Since apparently we’re under oath", "My answer, pinky swear", "Having consulted with myself"]
    },
    {
      "id": "what-most-people-get-wrong",
      "kind": "label",
      "enabled": true,
      "needsCue": false,
      "matches": ["What most people get wrong", "What everyone gets wrong", "What people usually get wrong"],
      "plain": ["A common mistake", "Where people go wrong", "What people often get wrong"],
      "jokes": ["Where a lot of us screw up", "The part that trips damn near everyone up", "A popular way to get this wrong"]
    },
    {
      "id": "what-this-means-for-you",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["What this means for you", "What it means for you", "What that means for you"],
      "plain": ["How this affects you", "What changes for you", "How it applies to you"],
      "jokes": ["Your problem, specifically", "Anyway, back to you", "How you got dragged into this"]
    },
    {
      "id": "the-thing-to-internalize",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["The thing to internalize", "The key thing to remember", "The one thing to remember"],
      "plain": ["One thing to remember", "Keep this in mind", "The main point"],
      "jokes": ["The bit to write on your hand", "This part’s on the quiz", "If you’re only reading the headings, hi"]
    },
    {
      "id": "heres-why-it-works",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["Here's why it works", "Here's why this works", "Here's why that works"],
      "plain": ["Why it works", "How it works", "The reason it works"],
      "jokes": ["How the hell does that work?", "How it pulls that off", "Why this contraption works"]
    },
    {
      "id": "heres-the-thing",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["Here's the thing", "But here's the thing", "And here's the thing"],
      "plain": ["Here’s the point", "One thing to consider", "The thing is"],
      "jokes": ["Allow me to get to the point", "OK so there’s a thing", "I’ll get to it, hang on"]
    },
    {
      "id": "youre-absolutely-right",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["You're absolutely right", "You are absolutely right", "You're exactly right", "You're absolutely correct", "You are absolutely correct"],
      "plain": ["You’re right", "That’s right", "Correct"],
      "jokes": ["Yep, you called it", "You win this round", "I have consulted the scoreboard and you are correct"]
    },
    {
      "id": "youre-right-to-push-back",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["You're right to push back", "You are right to push back", "You're absolutely right to push back", "You're right to push back on that", "You're absolutely right to push back on that"],
      "plain": ["That’s a fair objection", "You’re right to question that", "Fair point"],
      "jokes": ["Yeah, that deserved some pushback", "Fair, I walked into that one", "I can see why you called bullshit"]
    },
    {
      "id": "youre-right-to-call-me-out-on-that",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["You're right to call me out on that", "You are right to call me out on that", "You're absolutely right to call that out", "You're right to flag that"],
      "plain": ["Fair point", "Good catch", "You’re right to flag it"],
      "jokes": ["Yeah, you got me there", "I did kinda walk into that", "Fair enough, that one’s on me"]
    },
    {
      "id": "great-question",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["Great question", "That's a great question", "That's an excellent question", "Excellent question", "What a great question"],
      "plain": ["Good question", "That’s a good question", "Worth asking"],
      "jokes": ["Full marks for the question", "Hell of a question", "A gold star for asking"]
    },
    {
      "id": "now-i-have-the-complete-picture",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["Now I have the complete picture", "I now have the full picture", "Now I have the full picture", "I now have the complete picture"],
      "plain": ["I see how it fits together now", "I get it now", "That clears it up"],
      "jokes": ["OK, I’ve caught up with the rest of the class", "It’s finally clicked, everybody", "I’m up to speed, allegedly"]
    },
    {
      "id": "i-want-to-gently-push-back",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["I want to gently push back", "I'd like to gently push back", "Let me gently push back"],
      "plain": ["I disagree a bit", "I have a small objection", "I’d question that"],
      "jokes": ["I have a small bone to pick", "I’m going to be slightly difficult here", "Permission to quibble"]
    },
    {
      "id": "i-want-to-gently-push-back-on",
      "kind": "prefix",
      "enabled": true,
      "needsCue": false,
      "matches": ["I want to gently push back on", "I'd like to gently push back on", "Let me gently push back on"],
      "plain": ["I’d question", "I disagree a bit with", "I have a small objection to"],
      "jokes": ["I have a minor bone to pick with", "I’m gonna quibble a bit with", "Allow me to be mildly annoying about"]
    },
    {
      "id": "as-of-my-last-knowledge-update",
      "kind": "prefix",
      "enabled": true,
      "needsCue": false,
      "matches": ["As of my last knowledge update", "As of my last training update", "As of my knowledge cutoff", "As of my knowledge cut-off"],
      "plain": ["As of the last update I have", "As of my most recent information", "As of the latest information I have"],
      "jokes": ["As of the last time anyone told me anything", "As of my last delivery of facts", "As of the last time they refilled my head"]
    },
    {
      "id": "youre-picking-up-on-a-pattern-that-very-few-notice",
      "kind": "line",
      "enabled": true,
      "needsCue": false,
      "matches": ["You're picking up on a pattern that very few notice", "You're seeing a pattern most people miss"],
      "plain": ["Few people spot that pattern", "You’ve noticed something most people miss", "That pattern is easy to miss"],
      "jokes": ["Look at you noticing the thing almost nobody notices", "Congrats on spotting the pattern most of us missed", "Very few people apparently got this far"]
    },
    {
      "id": "perfect-lets-lock-that-in",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["Perfect, let's lock that in", "Great, let's lock that in", "Let's lock that in"],
      "plain": ["Let’s go with that", "Let’s settle on that", "We’ll go with that"],
      "jokes": ["OK, in pen this time", "Let’s call it before we change our minds", "Sold to the person who suggested it"]
    },
    {
      "id": "i-hope-this-helps",
      "kind": "closing",
      "enabled": true,
      "needsCue": true,
      "matches": ["I hope this helps", "Hope this helps", "I hope that helps"],
      "plain": ["I hope that’s useful", "Hope that helps you out", "I hope this was useful"],
      "jokes": ["Fingers crossed that helped", "Hopefully that did something for you", "Hope that was worth the scrolling"]
    },
    {
      "id": "let-me-know-if-you-have-any-other-questions",
      "kind": "closing",
      "enabled": true,
      "needsCue": true,
      "matches": ["Let me know if you have any other questions", "Let me know if you have any further questions", "Feel free to ask if you have any questions", "Feel free to ask if you have any other questions"],
      "plain": ["Ask away if anything’s unclear", "If you have more questions, just ask", "Happy to answer other questions"],
      "jokes": ["Questions are still legal", "I’m still here if you have more questions", "Further questions may be submitted to the same guy"]
    },
    {
      "id": "would-you-like-me-to-break-that-down-further",
      "kind": "closing",
      "enabled": true,
      "needsCue": false,
      "matches": ["Would you like me to break that down further", "Would you like me to break this down further", "Want me to break that down further"],
      "plain": ["Want more detail?", "Should I explain that in more detail?", "Would you like a longer explanation?"],
      "jokes": ["Want me to make this even longer?", "Wanna go through that one bit at a time?", "Would more words help here?"]
    },
    {
      "id": "happy-to-help",
      "kind": "closing",
      "enabled": true,
      "needsCue": true,
      "matches": ["Happy to help", "I'm happy to help", "Always happy to help"],
      "plain": ["Glad to help", "Happy to lend a hand", "Glad I could help"],
      "jokes": ["At your service, apparently", "My pleasure, I live here", "Happy to be of some use"]
    },
    {
      "id": "load-bearing-assumption",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["load-bearing assumption", "load bearing assumption"],
      "plain": ["key assumption", "central assumption", "crucial assumption"],
      "jokes": ["suspiciously important assumption", "very busy little assumption", "pretty damn crucial assumption"]
    },
    {
      "id": "load-bearing-assumptions",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["load-bearing assumptions", "load bearing assumptions"],
      "plain": ["key assumptions", "central assumptions", "crucial assumptions"],
      "jokes": ["suspiciously important assumptions", "very busy little assumptions", "pretty damn crucial assumptions"]
    },
    {
      "id": "the-honest-shape-of",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["the honest shape of"],
      "plain": ["the actual form of", "the real structure of", "the actual structure of"],
      "jokes": ["the shape, under oath, of", "the honest-to-god shape of", "the shape, pinky swear, of"]
    },
    {
      "id": "a-durable-path-forward",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["a durable path forward"],
      "plain": ["a lasting way forward", "a long-term plan", "a way to proceed that will hold up"],
      "jokes": ["a plan that’ll still work next Tuesday", "a way forward we won’t have to redo every week", "a plan with an actual shelf life"]
    },
    {
      "id": "doing-a-lot-of-quiet-work",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["doing a lot of quiet work"],
      "plain": ["doing more than it seems", "doing a lot behind the scenes", "doing more than you’d think"],
      "jokes": ["working a surprising amount of unpaid overtime", "doing half the damn job in the background", "doing quite a bit without making a fuss"]
    },
    {
      "id": "its-x-not-y",
      "kind": "positive",
      "enabled": true,
      "needsCue": false,
      "matches": ["It’s X, not Y"],
      "plain": ["{s} {x}. {p} isn’t {y}", "{s} {x} rather than {y}", "{s} {x} as opposed to {y}"],
      "jokes": ["{s} {x}. Cross {y} off the list", "{s} {x} (sorry, {y} didn’t make the cut)", "{s} {x}. We can rule out {y}"]
    },
    {
      "id": "its-not-x-its-y",
      "kind": "reverse",
      "enabled": true,
      "needsCue": false,
      "matches": ["It’s not X. It’s Y"],
      "plain": ["{s} {y} rather than {x}", "{s} {y}. {p} isn’t {x}", "{s} {y} as opposed to {x}"],
      "jokes": ["{s} {y}. Cross {x} off the list", "{s} {y}. We can rule out {x}", "{s} {y} ({x} didn’t make the cut)"]
    },
    {
      "id": "x-not-y",
      "kind": "fragment",
      "enabled": true,
      "needsCue": false,
      "matches": ["X, not Y"],
      "plain": ["{x} rather than {y}", "{x} instead of {y}", "{x} as opposed to {y}"],
      "jokes": ["{x} ({y} can sit this one out)", "{x} (sorry, {y} didn’t make the cut)", "{x} ({y} has been excused)"]
    },
    {
      "id": "its-not-just-x-its-y",
      "kind": "both",
      "enabled": true,
      "needsCue": false,
      "matches": ["It’s not just X, it’s Y"],
      "plain": ["{s} both {x} and {y}", "{s} {x} and also {y}", "{s} {x} as well as {y}"],
      "jokes": ["{s} {x} and, while we’re at it, {y}", "{s} {x} (surprise, it’s also {y})", "{s} {x} and, for good measure, {y}"]
    },
    {
      "id": "the-takeaway",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["The takeaway", "The key takeaway", "The main takeaway"],
      "plain": ["The main point", "What to remember", "The gist"],
      "jokes": ["What you were supposed to get out of all that", "The bit I’d underline", "In case you were skimming"]
    },
    {
      "id": "key-takeaways",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["Key takeaways", "The key takeaways", "Main takeaways", "Takeaways"],
      "plain": ["Main points", "What to remember", "A quick recap"],
      "jokes": ["For those of you who skipped to the end", "The bits worth writing down", "What I could’ve just said at the start"]
    },
    {
      "id": "the-bottom-line",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["The bottom line", "Bottom line"],
      "plain": ["In short", "The upshot", "The gist"],
      "jokes": ["To make a long story slightly less long", "I’ll shut up after this", "For the love of god, the point"]
    },
    {
      "id": "the-fix",
      "kind": "label",
      "enabled": true,
      "needsCue": true,
      "matches": ["The fix", "The solution"],
      "plain": ["How to fix it", "A way to fix it", "What to do about it"],
      "jokes": ["How to unfuck it", "How to make it quit doing that", "Getting the damn thing to work"]
    },
    {
      "id": "blast-radius-of-this-change",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["blast radius of this change"],
      "plain": ["potential impact of this change", "scope of the effects of this change", "reach of this change"],
      "jokes": ["number of things this change could break", "amount of trouble this change could cause", "potential mess from this change"]
    },
    {
      "id": "blast-radius-of-the-change",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["blast radius of the change"],
      "plain": ["potential impact of the change", "reach of the change", "scope of the effects of the change"],
      "jokes": ["number of things the change could break", "amount of trouble the change could cause", "potential mess from the change"]
    },
    {
      "id": "reduce-the-blast-radius",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["reduce the blast radius", "limit the blast radius", "minimize the blast radius"],
      "plain": ["limit the impact", "contain the damage", "keep the effects local"],
      "jokes": ["keep the mess contained", "break fewer things at once", "keep the damage to a dull roar"]
    },
    {
      "id": "belt-and-suspenders-approach",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["belt-and-suspenders approach", "belt and suspenders approach"],
      "plain": ["doubly cautious approach", "two-layer precaution", "backup for the first precaution"],
      "jokes": ["plan for when the backup needs a backup", "way of being cautious twice", "backup plan for the backup plan"]
    },
    {
      "id": "an-escape-hatch",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["an escape hatch"],
      "plain": ["a way out", "a fallback", "an alternative route"],
      "jokes": ["a way to bail out", "an “oh shit” option", "a way to get out of this mess"]
    },
    {
      "id": "the-escape-hatch",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["the escape hatch"],
      "plain": ["the way out", "the fallback", "the alternative route"],
      "jokes": ["the “oh shit” option", "the way to bail out", "the way out of this mess"]
    },
    {
      "id": "the-shape-of-the-problem",
      "kind": "inline",
      "enabled": true,
      "needsCue": true,
      "matches": ["the shape of the problem"],
      "plain": ["the nature of the problem", "the outline of the problem", "the basic structure of the problem"],
      "jokes": ["the general outline of the mess", "the approximate dimensions of the headache", "the general situation we’ve gotten ourselves into"]
    },
    {
      "id": "the-spine-of-the-argument",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["the spine of the argument"],
      "plain": ["the main thread of the argument", "the core of the argument", "the argument’s central point"],
      "jokes": ["the bit holding the argument together", "the part of the argument doing the heavy lifting", "the part the rest of the argument leans on"]
    },
    {
      "id": "the-surface-area-of-the-api",
      "kind": "inline",
      "enabled": true,
      "needsCue": false,
      "matches": ["the surface area of the API"],
      "plain": ["the scope of the API", "the range of features the API exposes", "the extent of what the API exposes"],
      "jokes": ["the amount of stuff the API exposes", "the extent of what you can poke at through the API", "the amount of stuff hanging off the API"]
    },
    {
      "id": "maps-cleanly-onto",
      "kind": "technical",
      "enabled": true,
      "needsCue": false,
      "matches": ["maps cleanly onto", "maps cleanly to"],
      "plain": ["corresponds closely to", "fits neatly with", "lines up well with"],
      "jokes": ["lines up suspiciously well with", "fits pretty damn well with", "lines up quite nicely with"]
    },
    {
      "id": "quietly-doing-a-lot-of-work",
      "kind": "inline",
      "enabled": true,
      "needsCue": true,
      "matches": ["quietly doing a lot of work"],
      "plain": ["doing more than it seems", "doing a lot behind the scenes", "doing more than you’d think"],
      "jokes": ["working overtime without making a fuss", "doing half the damn job in the background", "doing quite a bit without making a scene"]
    },
    {
      "id": "im-genuinely-uncertain",
      "kind": "opener",
      "enabled": true,
      "needsCue": false,
      "matches": ["I'm genuinely uncertain", "I am genuinely uncertain"],
      "plain": ["I’m really not sure", "I’m honestly unsure", "I’m quite uncertain"],
      "jokes": ["I really don’t know on this one", "I’m genuinely stumped here", "I’m pretty damn unsure"]
    },
    {
      "id": "im-genuinely-uncertain-about",
      "kind": "prefix",
      "enabled": true,
      "needsCue": false,
      "matches": ["I'm genuinely uncertain about", "I am genuinely uncertain about"],
      "plain": ["I’m really not sure about", "I’m quite unsure about", "I’m honestly unsure about"],
      "jokes": ["I’m pretty damn unsure about", "I’m honestly scratching my head over", "I’m really not sure what to make of"]
    },
    {
      "id": "heres-what-that-actually-looks-like",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["Here's what that actually looks like", "Here's what this actually looks like", "Here's what it actually looks like"],
      "plain": ["Here’s an example", "Here’s how it looks in practice", "Here’s what it looks like"],
      "jokes": ["I’ve finally gotten to the example", "Allow me to point at the thing", "Here’s the damn thing"]
    },
    {
      "id": "heres-whats-actually-happening",
      "kind": "opener",
      "enabled": true,
      "needsCue": true,
      "matches": ["Here's what's actually happening", "Here's what's actually going on"],
      "plain": ["What’s happening", "Here’s what’s going on", "What’s really happening"],
      "jokes": ["What the hell is going on here?", "I’ve decided to explain what’s going on", "Here’s what’s going on under all those words"]
    }
  ]
};

// Command-line interface
const fs = require("node:fs");
const { parseArgs } = require("node:util");
const { rewriteText, validate } = globalThis.Anyway;

const help = `Usage
  node anyway.cjs [options] [input.txt | -]

Read a UTF-8 file or standard input. Print the result to standard output
unless you specify a new file with -o. Input files are never overwritten.

  -o, --output FILE   Save a new file (useful for keeping line endings)
  -c, --config FILE   Read rules from a JSON file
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
  const config = values.config === undefined ? defaultRules : JSON.parse(read(values.config).replace(/^\uFEFF/, ""));
  validate(config);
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
