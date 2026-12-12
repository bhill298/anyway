"use strict";

globalThis.AnywaySettings = (() => {
  let defaults;
  async function bundled() {
    defaults ??= browser.runtime.sendMessage("bundled-rules");
    const config = structuredClone(await defaults);
    for (const rule of config.rules) rule.id ??= "phrase-" + rule.matches[0];
    return config;
  }

  const switches = ["matching", "dashes", "chance", "emoji", "citations"];

  // Store only the fields the reader changed. A new bundled replacement
  // still reaches someone who only adjusted the frequency of jokes.
  async function save(config) {
    Anyway.validate(config);
    const base = await bundled();
    const rules = { preferences: {}, removed: [], edited: [], added: [] };
    for (const key of switches) {
      if (config[key] !== base[key]) rules.preferences[key] = config[key];
    }
    for (const original of base.rules) {
      const draft = config.rules.find(r => r.id === original.id);
      if (!draft) {
        rules.removed.push(original.id);
        continue;
      }
      const changed = {};
      for (const key of ["kind", "enabled", "needsCue", "matches", "plain", "jokes"]) {
        if (JSON.stringify(draft[key]) !== JSON.stringify(original[key])) changed[key] = draft[key];
      }
      if (Object.keys(changed).length) rules.edited.push({ id: original.id, changed });
    }
    rules.added = config.rules.filter(r => !base.rules.some(b => b.id === r.id));
    await browser.storage.local.set({ rules });
  }

  async function load() {
    const { rules, enabled = true, paused = [] } = await browser.storage.local.get(["rules", "enabled", "paused"]);
    const config = await bundled();
    if (rules) {
      Object.assign(config, rules.preferences);
      config.rules = config.rules.filter(r => !rules.removed.includes(r.id));
      for (const rule of config.rules) {
        const override = rules.edited.find(edit => edit.id === rule.id);
        if (override) Object.assign(rule, override.changed);
      }
      const seen = new Set(config.rules.flatMap(r => r.matches.map(m => m.toLowerCase())));
      for (const added of rules.added) {
        if (!added.matches.some(m => seen.has(m.toLowerCase()))) config.rules.push(added);
      }
    }
    return { config: Anyway.validate(config), enabled, paused };
  }
  return { bundled, load, save };
})();
