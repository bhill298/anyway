"use strict";

const { createServer } = require("node:http");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const demo = readFileSync(path.join(__dirname, "test", "article.html"));
const server = createServer((request, response) => {
  if (request.url !== "/") return response.writeHead(404).end();
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  response.end(demo);
});
server.listen(0, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:" + server.address().port + "/ in the browser with Anyway installed. Press Ctrl+C here to stop.");
});
