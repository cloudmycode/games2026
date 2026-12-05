"use strict";

const fs = require("node:fs");
const path = require("node:path");

const CHAPTERS = [
  { name: "入门", width: 6, height: 6, buried: 0.15, open: 0.29, minTaps: 4, minHidden: 2, comparisons: 0, score: [6, 11] },
  { name: "转弯", width: 6, height: 7, buried: 0.19, open: 0.26, minTaps: 5, minHidden: 3, comparisons: 0, score: [12, 16] },
  { name: "对照", width: 7, height: 8, buried: 0.21, open: 0.24, minTaps: 7, minHidden: 4, comparisons: 1, score: [17, 24] },
  { name: "岔路", width: 8, height: 9, buried: 0.22, open: 0.23, minTaps: 9, minHidden: 5, comparisons: 1, score: [25, 34] },
  { name: "深墙", width: 8, height: 10, buried: 0.23, open: 0.23, minTaps: 14, minHidden: 6, comparisons: 2, score: [35, 51] },
];

// Internal difficulty bands. The picker shows one continuous numbered list.
const SIDE_BANDS = [
  { count: 10, width: 6, height: 6, buried: .16, open: .36, minTaps: 4, minHidden: 3, comparisons: 0, score: [7, 14] },
  { count: 20, width: 6, height: 7, buried: .19, open: .34, minTaps: 5, minHidden: 4, comparisons: 0, score: [12, 22] },
  { count: 20, width: 7, height: 8, buried: .20, open: .31, minTaps: 7, minHidden: 4, comparisons: 1, score: [18, 29] },
  { count: 20, width: 8, height: 9, buried: .22, open: .31, minTaps: 9, minHidden: 5, comparisons: 1, score: [24, 39] },
  { count: 20, width: 8, height: 10, buried: .23, open: .31, minTaps: 12, minHidden: 6, comparisons: 2, score: [34, 51] },
  { count: 20, width: 8, height: 10, buried: .24, open: .30, minTaps: 14, minHidden: 7, comparisons: 2, score: [42, 57] },
  { count: 20, width: 9, height: 10, buried: .24, open: .30, minTaps: 16, minHidden: 7, comparisons: 2, score: [49, 63] },
  { count: 20, width: 9, height: 10, buried: .25, open: .29, minTaps: 17, minHidden: 8, comparisons: 3, score: [54, 70] },
  { count: 40, width: 9, height: 11, buried: .25, open: .29, minTaps: 19, minHidden: 8, comparisons: 3, score: [60, 88] },
];

const SIDE_EXAMPLE = ["#...B.", ".oV.V.", ".V....", "VoV...", "..ooVo", ".V.Vo.", "#..So."];

const PATTERNS = [
  { title: "外沿砖墙", description: "先找到电源附近的安全砖，再看哪里能往上接。" },
  { title: "绕过缺口", description: "看清缺口两侧的数字，找出可以横接的那一段。" },
  { title: "跨过两道墙", description: "在两道断墙里各找一个可以通过的缺口。" },
  { title: "两侧分流", description: "薄墙把线路分开，看看哪一侧能接到灯泡。" },
  { title: "交错砖道", description: "相邻数字可能数到同一段埋线，先对照它们的范围。" },
];

let randomState = 0x37f21acd;

function random(limit) {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return Math.floor(randomState / 4294967296 * limit);
}

function sample(items, count) {
  const shuffled = items.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const swap = random(i + 1);
    [shuffled[i], shuffled[swap]] = [shuffled[swap], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

function neighbors(width, height, diagonals) {
  return Array.from({ length: width * height }, (_, index) => {
    const col = index % width;
    const row = Math.floor(index / width);
    const offsets = diagonals
      ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
      : [[1, 0], [0, -1], [-1, 0]];
    return offsets.flatMap(([dx, dy]) => {
      const x = col + dx;
      const y = row + dy;
      return x >= 0 && x < width && y >= 0 && y < height ? [y * width + x] : [];
    });
  });
}

function createBoard(settings, pattern, sideEntry) {
  const { width, height } = settings;
  const cells = Array(width * height).fill(".");
  const wall = (col, row) => { cells[row * width + col] = "#"; };
  for (let col = 0; col < width; col++) {
    wall(col, 0);
    wall(col, height - 1);
  }

  const side = random(2) ? 0 : width - 1;
  if (pattern === 0) {
    wall(side, 1 + random(height - 2));
    for (let row = 1; row < height - 1; row++) {
      if (random(3) !== 0) wall(side, row);
    }
  } else if (pattern === 1) {
    const col = 1 + random(width - 2);
    const start = 1 + random(height - 4);
    wall(col, start);
    wall(col, start + 1);
    wall(col + (col < width / 2 ? 1 : -1), start + 1);
  } else if (pattern === 2) {
    for (const row of [2, height - 3]) {
      const first = random(width - 2);
      for (let col = first; col < first + 3; col++) wall(col, row);
    }
  } else if (pattern === 3) {
    const col = 2 + random(width - 4);
    for (let row = 2; row < height - 2; row++) wall(col, row);
  } else {
    for (let row = 1; row < height - 1; row++) {
      if (row % 2) wall(row % 4 === 1 ? side : width - 1 - side, row);
    }
    for (let row = 2; row < height - 1; row += 2) wall(1 + random(width - 2), row);
  }

  const columns = Array.from({ length: width }, (_, col) => col);
  const terminals = sideEntry ? columns.slice(1, -1) : columns;
  const sourceColumns = terminals.filter(col => cells[(height - 2) * width + col] === ".");
  if (!sourceColumns.length) return null;
  const sourceCol = sourceColumns[random(sourceColumns.length)];
  const bulbColumns = terminals
    .filter(col => cells[width + col] === "." && Math.abs(col - sourceCol) >= (height > 6 ? 2 : 1));
  if (!bulbColumns.length) return null;
  const bulb = bulbColumns[random(bulbColumns.length)];
  const source = (height - 1) * width + sourceCol;
  cells[bulb] = "B";
  cells[source] = "S";
  if (sideEntry) {
    for (const index of [bulb - 1, bulb + 1, source - 1, source + 1]) cells[index] = ".";
  }

  const places = cells.flatMap((cell, index) => cell === "." ? [index] : []);
  const mineCount = Math.round(places.length * settings.buried);
  const mineSlots = sideEntry ? places : places.filter(index => index !== source - width && index !== bulb + width);
  for (const index of sample(mineSlots, mineCount)) cells[index] = "V";

  const safe = places.filter(index => cells[index] === ".");
  const starterClues = Math.round(safe.length * settings.open);
  const lower = safe.filter(index => index >= (height - 3) * width);
  const lowerClue = lower[random(lower.length)];
  const remaining = safe.filter(index => index !== lowerClue);
  for (const index of [lowerClue, ...sample(remaining, starterClues - 1)]) cells[index] = "o";
  return { cells, source, bulb };
}

// Every horizontal run is confined to one row. Relaxing both directions accounts for
// the fewest unopened safe bricks on any complete route, independently of the solver.
function minimumHidden({ cells, source, bulb }, width, height) {
  const cost = Array(cells.length).fill(Infinity);
  cost[source] = 0;
  const safe = index => !["#", "V", "X"].includes(cells[index]);
  const weight = index => cells[index] === "." ? 1 : 0;
  for (let row = height - 1; row >= 0; row--) {
    const start = row * width;
    const end = start + width - 1;
    if (row < height - 1) {
      for (let index = start; index <= end; index++) {
        if (safe(index)) cost[index] = cost[index + width] + weight(index);
      }
    }
    for (let index = start + 1; index <= end; index++) {
      if (safe(index)) cost[index] = Math.min(cost[index], cost[index - 1] + weight(index));
    }
    for (let index = end - 1; index >= start; index--) {
      if (safe(index)) cost[index] = Math.min(cost[index], cost[index + 1] + weight(index));
    }
  }
  return cost[bulb];
}

function connected(open, source, steps) {
  const reached = new Set([source]);
  for (const index of reached) {
    for (const next of steps[index]) {
      if (open.has(next)) reached.add(next);
    }
  }
  return reached;
}

function classify(cells, low, high, safe, buried) {
  if (high === 0) for (const index of cells) safe.add(index);
  if (low === cells.length) for (const index of cells) buried.add(index);
}

function compare(a, b, safe, buried) {
  const shared = a.unknown.filter(index => b.unknown.includes(index));
  if (!shared.length) return;
  const left = a.unknown.filter(index => !shared.includes(index));
  const right = b.unknown.filter(index => !shared.includes(index));
  const low = Math.max(0, a.count - left.length, b.count - right.length);
  const high = Math.min(shared.length, a.count, b.count);
  classify(shared, low, high, safe, buried);
  classify(left, a.count - high, a.count - low, safe, buried);
  classify(right, b.count - high, b.count - low, safe, buried);
}

function openSafe(index, open, cells, numbers, nearby, excluded = -1) {
  const spread = new Set([index]);
  open.add(index);
  for (const current of spread) {
    if (numbers[current]) continue;
    for (const next of nearby[current]) {
      if (next === excluded || !".o".includes(cells[next])) continue;
      open.add(next);
      spread.add(next);
    }
  }
}

function simulate(board, width, steps, nearby, useComparisons) {
  const { cells, source, bulb } = board;
  const open = new Set(cells.flatMap((cell, i) => "oSB".includes(cell) ? [i] : []));
  const buried = new Set(cells.flatMap((cell, i) => cell === "X" ? [i] : []));
  const numbers = nearby.map(list => list.filter(index => "VX".includes(cells[index])).length);
  let comparisons = 0;
  let taps = 0;

  while (true) {
    const reached = connected(open, source, steps);
    if (reached.has(bulb)) return { taps, comparisons };

    const safe = new Set();
    const clues = [];
    const knownBefore = buried.size;
    for (const index of open) {
      if (!".o".includes(cells[index])) continue;
      const unknown = nearby[index].filter(next => cells[next] !== "#" && !open.has(next) && !buried.has(next));
      if (!unknown.length) continue;
      const count = numbers[index] - nearby[index].filter(next => buried.has(next)).length;
      clues.push({ unknown, count });
    }
    for (const clue of clues) classify(clue.unknown, clue.count, clue.count, safe, buried);
    if (!safe.size && buried.size > knownBefore) continue;

    if (!safe.size && useComparisons) {
      for (const [i, clue] of clues.entries()) {
        for (let j = 0; j < i; j++) compare(clue, clues[j], safe, buried);
      }
      if (safe.size || buried.size > knownBefore) comparisons++;
    }
    if (!safe.size) {
      if (buried.size > knownBefore) continue;
      return null;
    }

    const frontier = new Set();
    for (const index of reached) for (const next of steps[index]) frontier.add(next);
    const priority = index => (frontier.has(index) ? 0 : cells.length * width) +
      Math.floor(index / width) * width + Math.abs(index % width - bulb % width);
    const target = [...safe].sort((a, b) => priority(a) - priority(b))[0];
    if (cells[target] === "V") throw Error("A deduction marked a buried wire as safe.");
    taps++;
    openSafe(target, open, cells, numbers, nearby);
  }
}

// A three-star route leaves one necessary brick closed until the survey is complete.
function surveyRoute({ cells, source, bulb }, steps, nearby) {
  const passable = new Set(cells.flatMap((cell, index) => ".oSB".includes(cell) ? [index] : []));
  const faultCount = cells.filter(cell => "VX".includes(cell)).length;
  const numbers = nearby.map(list => list.filter(index => "VX".includes(cells[index])).length);
  for (const hold of passable) {
    if (cells[hold] !== ".") continue;
    const rest = new Set(passable);
    rest.delete(hold);
    if (connected(rest, source, steps).has(bulb)) continue;
    const open = new Set(cells.flatMap((cell, index) => "oSBX".includes(cell) ? [index] : []));
    const buried = new Set(cells.flatMap((cell, index) => cell === "X" ? [index] : []));
    const provenSafe = new Set();
    const taps = [];
    while (true) {
      const oldBuried = buried.size;
      const oldSafe = provenSafe.size;
      const clues = [...open].filter(index => ".o".includes(cells[index])).map(index => ({
        unknown: nearby[index].filter(next => cells[next] !== "#" && !open.has(next) &&
          !buried.has(next) && !provenSafe.has(next)),
        count: numbers[index] - nearby[index].filter(next => buried.has(next)).length,
      }));
      for (const clue of clues) classify(clue.unknown, clue.count, clue.count, provenSafe, buried);
      for (const [index, clue] of clues.entries()) {
        for (let j = 0; j < index; j++) compare(clue, clues[j], provenSafe, buried);
      }
      const onlyExitLeft = [...passable].every(index => index === hold || open.has(index));
      if (provenSafe.has(hold) && (buried.size === faultCount || onlyExitLeft)) {
        const finalOpen = new Set([...open].filter(index => !buried.has(index)));
        openSafe(hold, finalOpen, cells, numbers, nearby);
        if (connected(finalOpen, source, steps).has(bulb)) {
          return { hold, taps, marks: [...buried].filter(index => cells[index] === "V") };
        }
      }
      const tap = [...provenSafe].find(index => index !== hold && !open.has(index));
      if (tap === undefined) {
        if (buried.size === oldBuried && provenSafe.size === oldSafe) break;
        continue;
      }
      taps.push(tap);
      openSafe(tap, open, cells, numbers, nearby, hold);
    }
  }
  return null;
}

function completeSurveyClues(board, width, steps, nearby) {
  if (surveyRoute(board, steps, nearby)) return board.cells;
  const exit = board.bulb + width;
  const withClosedExit = board.cells.slice();
  withClosedExit[exit] = ".";
  for (const starting of [board.cells, withClosedExit]) {
    if (surveyRoute({ ...board, cells: starting }, steps, nearby)) return starting;
    const candidates = starting.flatMap((cell, index) => ".V".includes(cell) && index !== exit ? [index] : []);
    for (const size of [1, 2, 3]) {
      const draft = starting.slice();
      function tryClues(from, remaining) {
        if (!remaining) return surveyRoute({ ...board, cells: draft }, steps, nearby) ? draft.slice() : null;
        for (let i = from; i <= candidates.length - remaining; i++) {
          const index = candidates[i];
          draft[index] = starting[index] === "V" ? "X" : "o";
          const solution = tryClues(i + 1, remaining - 1);
          if (solution) return solution;
          draft[index] = starting[index];
        }
        return null;
      }
      const solution = tryClues(0, size);
      if (solution) return solution;
    }
  }
  return null;
}

function canReplaySurvey(board, steps, nearby) {
  const plan = surveyRoute(board, steps, nearby);
  if (!plan) return false;
  const { cells, source, bulb } = board;
  const open = new Set(cells.flatMap((cell, index) => "oSB".includes(cell) ? [index] : []));
  const numbers = nearby.map(list => list.filter(index => "VX".includes(cells[index])).length);
  for (const tap of plan.taps) {
    openSafe(tap, open, cells, numbers, nearby);
    if (connected(open, source, steps).has(bulb)) return false;
  }
  openSafe(plan.hold, open, cells, numbers, nearby);
  const faults = cells.filter(cell => cell === "V").length;
  const allSafe = cells.every((cell, index) => cell !== "." || open.has(index));
  return connected(open, source, steps).has(bulb) && (plan.marks.length === faults || allSafe);
}

function generateBands(bands, sideEntry, firstLevel) {
  const signatures = new Set([SIDE_EXAMPLE.join("")]);
  const output = [];
  for (const [band, settings] of bands.entries()) {
    const rounds = settings.count ?? (band === 0 ? 14 : 20);
    const { width, height } = settings;
    const nearby = neighbors(width, height, true);
    const steps = neighbors(width, height, false);
    const drafts = [];
    for (let attempt = 0; drafts.length < rounds && attempt < 100000; attempt++) {
      const pattern = (drafts.length + band) % PATTERNS.length;
      const board = createBoard(settings, pattern, sideEntry);
      if (!board) continue;
      const signature = board.cells.join("");
      if (signatures.has(signature)) continue;
      const needsSide = board.cells[board.source - width] === "V" || board.cells[board.bulb + width] === "V";
      if (sideEntry && height < 11 && drafts.length % 4 === 0 && !needsSide) continue;
      const minimum = minimumHidden(board, width, height);
      if (!Number.isFinite(minimum) || minimum < settings.minHidden) continue;

      const solution = simulate(board, width, steps, nearby, settings.comparisons > 0 || sideEntry);
      if (!solution || solution.taps < settings.minTaps || solution.comparisons < settings.comparisons) continue;
      const score = solution.taps + solution.comparisons * 2 + minimum;
      if (score < settings.score[0] || score > settings.score[1]) continue;

      let surveyCells;
      if (sideEntry) {
        if (!canReplaySurvey(board, steps, nearby)) continue;
        surveyCells = board.cells;
      } else {
        surveyCells = completeSurveyClues(board, width, steps, nearby);
        if (!surveyCells) throw Error("No three-star path in " + settings.name + " candidate " + (drafts.length + 1));
      }
      const adjusted = surveyCells.join("");
      const rows = Array.from({ length: height }, (_, row) => adjusted.slice(row * width, (row + 1) * width));
      signatures.add(signature);
      drafts.push({ pattern, score, ...solution, rows });
    }
    const start = firstLevel + output.length;
    if (drafts.length !== rounds) throw Error("Only made " + drafts.length + " levels for the band starting at " + start);
    drafts.sort((a, b) => a.score - b.score);
    output.push(...drafts.map(draft => ({ ...PATTERNS[draft.pattern], layout: draft.rows })));
    if (sideEntry) {
      console.log(start + "–" + (start + rounds - 1) + " · " + width + " × " + height + " · " +
        Math.min(...drafts.map(d => d.taps)) + "–" + Math.max(...drafts.map(d => d.taps)) + " 次推理敲击");
    }
  }
  return output;
}

const legacy = generateBands(CHAPTERS, false, 7);
const sideLevels = generateBands(SIDE_BANDS, true, 11);
sideLevels[26].layout = SIDE_EXAMPLE;
const output = [...legacy.slice(0, 4), ...sideLevels];
for (let index = 4; index < legacy.length; index++) {
  output[index].previousLayout = legacy[index].layout;
}
const header = "// Generated by tools/generate-levels.cjs. The six hand-built levels live in game.js.\n";
const levels = "const GENERATED_LEVELS = [\n" + output.map(level => "  " + JSON.stringify(level)).join(",\n") + "\n];\n";
fs.writeFileSync(path.join(__dirname, "../dist/levels.js"), header + levels);
