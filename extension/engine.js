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
