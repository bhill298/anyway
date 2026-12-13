"use strict";

const byId = id => document.getElementById(id);
let hostname;
let tabId;

async function update() {
  const { config, enabled, paused } = await AnywaySettings.load();
  byId("enabled").checked = enabled;
  const choices = byId("chance");
  if (![...choices.options].some(o => Number(o.value) === config.chance)) {
    choices.add(new Option(config.chance + "%", String(config.chance)));
  }
  choices.value = String(config.chance);
  let status;
  try {
    status = await browser.tabs.sendMessage(tabId, "status");
  } catch {
    // Internal pages and tabs opened before installation may have no script.
  }
  hostname = status?.hostname;
  byId("domain").textContent = hostname || "Try reloading the page. Some tabs don’t allow extensions.";
  byId("site").disabled = !hostname;
  byId("site").checked = paused.includes(hostname);
  const n = status?.count;
  byId("count").textContent = !enabled ? "Turned off" : !hostname ? "Unavailable here" :
    paused.includes(hostname) ? "Paused on this site" :
    n === 0 ? "No edits here" : n + (n === 1 ? " edit" : " edits") + " on this page";
}

async function save(values) {
  await browser.storage.local.set(values);
  setTimeout(update, 120);
}

byId("enabled").onchange = e => save({ enabled: e.target.checked });
byId("site").onchange = async e => {
  const { paused } = await AnywaySettings.load();
  const sites = new Set(paused);
  if (e.target.checked) sites.add(hostname);
  else sites.delete(hostname);
  await save({ paused: [...sites] });
};
byId("chance").onchange = async e => {
  const { config } = await AnywaySettings.load();
  config.chance = Number(e.target.value);
  await AnywaySettings.save(config);
  setTimeout(update, 120);
};
byId("edit").onclick = async () => {
  await browser.runtime.openOptionsPage();
  window.close();
};

browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  tabId = tab.id;
  update();
});
