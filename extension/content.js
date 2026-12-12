"use strict";

(() => {
  const selector = "h1,h2,h3,h4,h5,h6,[role=heading],p,li,dt,dd,figcaption";
  const protectedArea = [
    "a", "button", "input", "textarea", "select", "option", "form", "label",
    "pre", "code", "kbd", "samp", "var", "script", "style", "noscript", "svg", "math",
    "q", "blockquote", "cite", "del", "nav", "footer", "aside", "dialog",
    "[role=button]", "[role=link]", "[role=navigation]", "[role=textbox]", "[role=menu]",
    "[contenteditable]", "[aria-hidden=true]", "[hidden]", "[inert]", "[translate=no]"
  ].join(",");
  const groupSelector = "article,[role=article],main,[role=main]";
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  let changed = new Map();
  let count = 0;
  let settings;
  let timer;
  let revision = 0;

  function original(node) {
    const previous = changed.get(node);
    return previous?.after === node.data ? previous.before : node.data;
  }

  function readBlock(element) {
    const segments = [];
    let text = "";
    function visit(parent) {
      for (const node of parent.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          const before = original(node);
          segments.push({ node, start: text.length, before });
          text += before;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          // DEV and similar sites insert empty permalink anchors in headings.
          if (node.matches("a[href^='#']") && !node.textContent.trim()) continue;
          // Do not join words across a link, a code span or a line break.
          if (node.matches(protectedArea + ",br," + selector)) text += "\0";
          else visit(node);
        }
      }
    }
    visit(element);
    return { text, segments, heading: element.matches("h1,h2,h3,h4,h5,h6,[role=heading]") };
  }

  function collect() {
    const groups = new Map();
    for (const element of document.querySelectorAll(selector)) {
      if (element.closest(protectedArea) || element.isContentEditable) continue;
      const group = element.closest(groupSelector) || document.body;
      const block = readBlock(element);
      if (!block.text.trim() || block.text === "\0") continue;
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(block);
    }
    return groups.values();
  }

  // A phrase can straddle inline emphasis. Only change the affected text
  // nodes. The page keeps its elements, event listeners and link targets.
  function project(block, edits, next) {
    for (const { node, start, before } of block.segments) {
      const end = start + before.length;
      const local = [];
      for (const edit of edits) {
        if (edit.start >= end || edit.end <= start) continue;
        local.push({
          start: Math.max(0, edit.start - start),
          end: Math.min(before.length, edit.end - start),
          value: edit.start < start ? "" : edit.value
        });
      }
      if (local.length) {
        const after = Anyway.apply(before, local);
        if (after !== before) next.set(node, { before, after });
      }
    }
  }

  const observer = new MutationObserver(records => {
    if (timer) return;
    const relevant = records.some(record => {
      if (record.type === "attributes") return true;
      if (record.target.parentElement?.closest("script,style,textarea,pre,code")) return false;
      if (record.target.nodeType === Node.TEXT_NODE) {
        return changed.has(record.target) || Boolean(record.target.parentElement?.closest(selector));
      }
      if (record.target.closest?.(selector)) return true;
      return [...record.addedNodes, ...record.removedNodes].some(n =>
        n.nodeType === Node.ELEMENT_NODE && (n.matches(selector) || n.querySelector(selector)));
    });
    if (relevant) timer = setTimeout(render, 220);
  });

  function active() {
    return settings?.enabled && !settings.paused.includes(location.hostname);
  }

  function render() {
    clearTimeout(timer);
    timer = undefined;
    observer.disconnect();
    const next = new Map();
    count = 0;
    if (active() && document.designMode !== "on") {
      const plan = Anyway.create(settings.config, { seed });
      for (const blocks of collect()) {
        plan(blocks).forEach((edits, i) => {
          if (!edits.length) return;
          project(blocks[i], edits, next);
          count += edits.length;
        });
      }
    }
    for (const [node, { before, after }] of changed) {
      if (!next.has(node) && node.data === after) node.data = before;
    }
    for (const [node, { after }] of next) {
      if (node.data !== after) node.data = after;
    }
    changed = next;
    if (active()) {
      observer.observe(document, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ["contenteditable", "translate", "hidden", "inert"]
      });
    }
  }

  async function refresh() {
    const current = ++revision;
    const pending = await AnywaySettings.load();
    if (current !== revision) return;
    settings = pending;
    render();
  }

  browser.runtime.onMessage.addListener(async message => {
    if (message === "status") {
      if (!settings) await refresh();
      return { hostname: location.hostname, count };
    }
  });
  browser.storage.onChanged.addListener((_, area) => {
    if (area === "local") refresh();
  });
  window.addEventListener("pageshow", e => { if (e.persisted) refresh(); });
  refresh();
})();
