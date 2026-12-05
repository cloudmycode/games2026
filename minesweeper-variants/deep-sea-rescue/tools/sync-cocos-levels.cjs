"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const levelSource = fs.readFileSync(path.join(root, "dist/levels.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "dist/game.js"), "utf8");
const catalog = vm.runInNewContext(levelSource + "\n" + gameSource.split("const byId =")[0] + "\nLEVELS");
if (catalog.length !== 200) throw Error("Expected 200 levels, received " + catalog.length);
const rows = catalog.map(({ layout, previousLayout }) => "  " + JSON.stringify(
  previousLayout ? { layout, previousLayout } : { layout }
));
const target = path.join(root, "cocos/assets/scripts/Levels.ts");
fs.writeFileSync(target, "// Generated from the playable level catalog by tools/sync-cocos-levels.cjs.\n" +
  "export const LEVELS: ReadonlyArray<{ layout: string[]; previousLayout?: string[] }> = [\n" +
  rows.join(",\n") + "\n];\n");
