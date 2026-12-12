"use strict";

// Read the bundled file from an extension page. A content script fetching it
// directly would need to expose the resource to every matching web page.
let bundled;
browser.runtime.onMessage.addListener(message => {
  if (message === "bundled-rules") {
    bundled ??= fetch(browser.runtime.getURL("rules.json")).then(response => response.json());
    return bundled;
  }
  return undefined;
});
