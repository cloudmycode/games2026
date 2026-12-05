"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const port = 8674;
const project = path.resolve(__dirname, "..");
const assets = new Map([
  ["/", ["dist/index.html", "text/html"]],
  ["/index.html", ["dist/index.html", "text/html"]],
  ["/game.css", ["dist/game.css", "text/css"]],
  ["/game.js", ["dist/game.js", "text/javascript"]],
  ["/levels.js", ["dist/levels.js", "text/javascript"]],
  ["/home-art.jpg", ["dist/home-art.jpg", "image/jpeg"]],
  ["/clay-grain.jpg", ["dist/clay-grain.jpg", "image/jpeg"]],
  ["/phone", ["tools/phone.html", "text/html"]],
]);

http.createServer((request, response) => {
  const asset = assets.get(request.url.split("?")[0]);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  const [name, type] = asset;
  fs.readFile(path.join(project, name), (error, data) => {
    if (error) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": type.startsWith("text/") ? type + "; charset=utf-8" : type,
      "Cache-Control": "no-store",
    }).end(data);
  });
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + "/"));
