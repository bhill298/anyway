"use strict";

const $ = id => document.getElementById(id);
let config;
let current = 0;
let seed = 1;
let dirty = false;
const lists = ["matches", "plain", "jokes"];
const kinds = {
  label: ["Label", "A whole heading or line, or a paragraph starting with the label followed by a colon."],
  line: ["Whole line", "Only a complete heading or line."],
  opener: ["Opening sentence", "A complete first sentence, label, or standalone line."],
  prefix: ["Opening words", "The first words of a paragraph. Whatever comes next stays in place."],
  inline: ["Within a sentence", "Match whole words anywhere in prose outside quotes."],
  technical: ["Software context", "Match within a sentence only near software terms, skipping likely literal uses."],
  closing: ["Closing line", "A standalone line at the end of an article or file."]
};
for (const [type, [name]] of Object.entries(kinds)) $("kind").add(new Option(name, type));
const patterns = {
  positive: "It’s X, not Y",
  reverse: "It’s not X. It’s Y",
  both: "It’s not just X, it’s Y",
  fragment: "X, not Y"
};

function status(text, error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
}

function preview() {
  try {
    $("result").textContent = Anyway.rewriteText($("sample").value, config, { seed });
    status(dirty ? "Unsaved changes" : "");
    $("save").disabled = !dirty;
  } catch (error) {
    $("result").textContent = error.message;
    status(error.message, true);
    $("save").disabled = true;
  }
}

function update() {
  dirty = true;
  preview();
}

function list() {
  const query = $("filter").value.toLowerCase().replaceAll("’", "'");
  $("list").replaceChildren();
  $("total").textContent = config.rules.filter(r => r.enabled).length + " of " + config.rules.length + " on";
  config.rules.forEach((rule, i) => {
    if (!rule.matches.some(s => s.toLowerCase().replaceAll("’", "'").includes(query)) && query) return;
    const item = document.createElement("button");
    item.textContent = rule.matches[0] || "New phrase";
    item.classList.toggle("off", !rule.enabled);
    item.setAttribute("aria-pressed", String(i === current));
    item.onclick = () => {
      current = i;
      fields();
      list();
      $("list").querySelector("[aria-pressed=true]")?.focus({ preventScroll: true });
    };
    $("list").append(item);
  });
  if (!$("list").children.length) $("list").textContent = "No matching rules.";
}

function fields() {
  const rule = config.rules[current];
  $("fields").hidden = !rule;
  if (!rule) return;
  for (const key of lists) $(key).value = rule[key].join("\n");
  for (const key of ["enabled", "needsCue"]) $(key).checked = rule[key];
  const shape = patterns[rule.kind];
  $("kind").querySelector("[data-pattern]")?.remove();
  if (shape) {
    const opt = new Option("Pattern · " + shape, rule.kind);
    opt.dataset.pattern = "true";
    $("kind").add(opt);
  }
  $("kind").disabled = Boolean(shape);
  $("matches").readOnly = Boolean(shape);
  $("matches").parentElement.nextElementSibling.hidden = Boolean(shape);
  $("remove").disabled = Boolean(shape);
  $("matches").rows = shape ? 1 : 3;
  $("kind").value = rule.kind;
  $("kindHint").textContent = shape
    ? "Keep {x} and {y} for the two parts." + (rule.kind === "fragment" ? "" : " Use {s} for the opening (It’s) and {p} for the pronoun (It).")
    : kinds[rule.kind][1];
}

function show(data) {
  config = Anyway.validate(data);
  if (![...$("chance").options].some(o => Number(o.value) === config.chance)) {
    $("chance").add(new Option(config.chance + "%", String(config.chance)));
  }
  for (const key of ["matching", "chance", "dashes"]) $(key).value = config[key];
  for (const key of ["emoji", "citations"]) $(key).checked = config[key];
  current = 0;
  $("filter").value = "";
  fields();
  list();
  preview();
}

for (const key of ["emoji", "citations"]) {
  $(key).onchange = () => {
    config[key] = $(key).checked;
    update();
  };
}
for (const key of ["matching", "chance", "dashes"]) {
  $(key).onchange = () => {
    config[key] = key === "chance" ? Number($(key).value) : $(key).value;
    update();
  };
}
for (const key of [...lists, "enabled", "needsCue", "kind"]) {
  $(key).oninput = () => {
    const el = $(key);
    config.rules[current][key] = lists.includes(key) ? el.value.split("\n").map(s => s.trim()).filter(Boolean) :
      el.type === "checkbox" ? el.checked : el.value;
    if (key === "kind") $("kindHint").textContent = kinds[el.value][1];
    if (["matches", "enabled"].includes(key)) list();
    update();
  };
}
$("sample").oninput = preview;
$("again").onclick = () => { seed++; preview(); };
$("filter").oninput = list;
$("add").onclick = () => {
  current = config.rules.length;
  config.rules.push({ id: crypto.randomUUID(), kind: "label", enabled: true, needsCue: false, matches: [], plain: [], jokes: [] });
  $("filter").value = "";
  fields();
  list();
  $("list").scrollTop = $("list").scrollHeight;
  $("matches").focus();
  update();
};
$("remove").onclick = () => {
  if (!confirm("Remove this rule? You can close without saving to undo changes.")) return;
  config.rules.splice(current, 1);
  current = Math.max(0, Math.min(current, config.rules.length - 1));
  fields();
  list();
  update();
};
$("save").onclick = async () => {
  try {
    await AnywaySettings.save(config);
    dirty = false;
    $("save").disabled = true;
    status("Saved");
  } catch (e) { status(e.message, true); }
};
$("reset").onclick = async () => {
  if (confirm("Replace your draft with the bundled defaults? Save to apply them.")) {
    show(await AnywaySettings.bundled());
    update();
  }
};
$("export").onclick = () => {
  try {
    const json = JSON.stringify(Anyway.validate(config), null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    a.download = "anyway-rules.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) { status(e.message, true); }
};
$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  try {
    const file = $("file").files[0];
    if (!file) return;
    const next = Anyway.validate(JSON.parse(await file.text()));
    if (dirty && !confirm("Replace your unsaved draft?")) return;
    show(next);
    update();
  } catch (e) { status(e.message, true); }
  finally { $("file").value = ""; }
};
window.addEventListener("beforeunload", e => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
});
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.rules || dirty) return;
  AnywaySettings.load().then(({ config }) => show(config));
});
AnywaySettings.load().then(({ config }) => show(config)).catch(e => status(e.message, true));
