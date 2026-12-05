"use strict";

const PROGRESS_KEY = "brickwork-progress-v1";
const SIDES = [
  { bit: 2, opposite: 8, dx: 1, dy: 0 },
  { bit: 1, opposite: 4, dx: 0, dy: -1 },
  { bit: 8, opposite: 2, dx: -1, dy: 0 },
];

const LEVELS = [
  {
    title: "先敲哪块砖？",
    description: "数字表示周围八格里有几段埋线。",
    layout: [
      "##B###",
      "#.o###",
      "#oV###",
      "#o.###",
      "##oX##",
      "##S###",
    ],
  },
  {
    title: "两条线藏在哪？",
    description: "对照数字，绕开埋线，把电接到左上角。",
    layout: [
      "#B####",
      "#.Vo##",
      "#..o##",
      "#.Vo##",
      "#oo.##",
      "###S##",
    ],
  },
  {
    title: "绕开墙里的埋线",
    description: "左右两边都能接到灯泡，选一条路敲开。",
    layout: [
      "###B##",
      "#V...#",
      "#..oo#",
      "#.VVo#",
      "#ooo.#",
      "##S###",
    ],
  },
  {
    title: "穿过窄巷",
    description: "墙两侧都有埋线，沿中间的安全砖转弯。",
    layout: [
      "####B#",
      "#o.V.#",
      "#oV..#",
      "#.o.V#",
      "#oV.o#",
      "#S####",
    ],
  },
  {
    title: "两条路都能接通",
    description: "从左边绕上去，或穿过右侧的砖道。",
    layout: [
      "###B##",
      "#...o#",
      "#.VVo#",
      "#.o..#",
      "#ooVo#",
      "##S###",
    ],
  },
  {
    title: "敲出一片安全砖",
    description: "敲出 0，周围的安全砖会连着打开。",
    layout: [
      "####B#",
      ".oo..#",
      "oVVoo.",
      "o..V..",
      ".V.o.#",
      "##S###",
    ],
  },
  ...GENERATED_LEVELS,
];

const byId = id => document.getElementById(id);
const board = byId("board");
const boardFrame = byId("board-frame");
const gameShell = byId("app");
const boardPanel = boardFrame.closest(".board-panel");
const indicator = byId("indicator");
const levelAction = byId("level-action");
const resultReplay = byId("result-replay");
const resultModal = byId("result-modal");
const openResult = byId("open-result");
const resultStars = byId("result-stars");
const resultSummary = byId("result-summary");
const rewardModal = byId("reward-modal");
const rewardVideo = byId("reward-video");
const rewardPlay = byId("reward-play");
const previewTrace = byId("preview-trace");
const liveTrace = byId("live-trace");
const spark = byId("spark");
const helpModal = byId("help-modal");
const levelGrid = byId("level-grid");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const screens = Object.fromEntries(["home", "game", "levels"].map(name => [name, byId("screen-" + name)]));
const boardHost = byId("game-board-host");
const homeScene = byId("home-scene");
const pullSwitch = byId("start-game");

let game;
let frame = 0;
let resultTimer = 0;
let audioContext;
let soundEnabled = true;
let resumeLevel = 0;
let resumeRun = null;
let unlockedThrough = 0;
let activeScreen = "home";
let pullGesture = null;
let pullTimer = 0;
const bestStars = new Map();

function spacing(element, properties) {
  const style = getComputedStyle(element);
  return properties.reduce((total, property) => total + (parseFloat(style[property]) || 0), 0);
}

function fitBoard() {
  if (!game || activeScreen !== "game") return;
  const viewport = window.visualViewport;
  const viewportHeight = viewport?.scale === 1 ? Math.min(window.innerHeight, viewport.height) : window.innerHeight;
  const screen = screens[activeScreen];
  const fixedBlocks = [...screen.children].filter(element => element !== boardHost && !element.hidden);
  const occupied = fixedBlocks.reduce((height, element) => height + element.getBoundingClientRect().height, 0) +
    fixedBlocks.length * spacing(screen, ["rowGap"]) +
    spacing(screen, ["paddingTop", "paddingBottom"]) +
    spacing(gameShell, ["marginTop", "marginBottom", "paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"]) +
    spacing(boardPanel, ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"]);
  const rows = game.height;
  const minCell = game.phase === "lit" || game.phase === "fault" ? 24 : 30;
  const fit = Math.floor((viewportHeight - occupied - 4) * game.width / rows);
  const wallWidth = Math.max(game.width * minCell, fit);
  const panelEdges = spacing(boardPanel, ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]) +
    spacing(boardFrame, ["borderLeftWidth", "borderRightWidth"]);
  const width = Math.max(200, wallWidth + panelEdges) + "px";
  if (boardPanel.style.getPropertyValue("--board-fit") !== width) boardPanel.style.setProperty("--board-fit", width);
}

try {
  soundEnabled = localStorage.getItem("rescue-mute") !== "true";
} catch {
  // Sound can still be toggled when storage is unavailable.
}

try {
  const stored = JSON.parse(localStorage.getItem(PROGRESS_KEY));
  if (validLevel(stored?.level)) resumeLevel = stored.level;
  if (stored?.run?.level === resumeLevel) resumeRun = stored.run;
  if (Array.isArray(stored?.completed)) {
    for (const level of stored.completed) if (validLevel(level)) bestStars.set(level, 1);
  }
  for (const [key, stars] of Object.entries(stored?.stars ?? {})) {
    const level = Number(key);
    if (validLevel(level) && Number.isInteger(stars) && stars >= 1 && stars <= 3) bestStars.set(level, stars);
  }
  const fromStars = Math.min(LEVELS.length - 1, Math.max(-1, ...bestStars.keys()) + 1);
  const savedUnlock = validLevel(stored?.unlockedThrough) ? stored.unlockedThrough : 0;
  unlockedThrough = Math.max(resumeLevel, fromStars, savedUnlock);
} catch {
  // A missing or inaccessible save still allows a full play session.
}

function validLevel(index) {
  return Number.isInteger(index) && index >= 0 && index < LEVELS.length;
}

function saveProgress() {
  try {
    const opened = [];
    const flagged = [];
    for (const [index, cell] of game.cells.entries()) {
      if (cell.kind !== "wire") continue;
      if (cell.open && !cell.fault && !cell.seeded) opened.push(index);
      if (cell.flag) flagged.push(index);
    }
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({
      level: game.level, unlockedThrough, stars: Object.fromEntries(bestStars),
      run: { level: game.level, layout: game.layout, opened, flagged, tripped: game.tripped },
    }));
  } catch {
    // Progress is still available until the page closes.
  }
}

function renderLevelPicker() {
  const starsTotal = [...bestStars.values()].reduce((total, stars) => total + stars, 0);
  byId("picker-stars").textContent = String(starsTotal);
  byId("picker-progress").textContent = "已通关 " + bestStars.size + " / " + LEVELS.length;
  const buttons = document.createDocumentFragment();
  for (let level = 0; level < LEVELS.length; level++) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.level = level;
    button.textContent = String(level + 1);
    const stars = bestStars.get(level);
    const locked = level > unlockedThrough;
    const status = locked ? "，未解锁" : stars ? "，" + stars + " 星" : "";
    button.setAttribute("aria-label", "第 " + (level + 1) + " 关" + status);
    if (locked) {
      button.disabled = true;
      button.insertAdjacentHTML("beforeend", '<svg class="icon level-lock" aria-hidden="true"><use href="#i-lock"/></svg>');
    } else if (stars) {
      button.dataset.stars = stars;
      button.insertAdjacentHTML("beforeend", '<span class="best-stars" aria-hidden="true">' +
        '<svg class="icon"><use href="#i-star"/></svg>'.repeat(stars) + "</span>");
    }
    if (game.level === level) button.setAttribute("aria-current", "step");
    buttons.append(button);
  }
  levelGrid.replaceChildren(buttons);
}

function hasResult() {
  return game.phase === "lit" || game.phase === "fault";
}

function followingLevel() {
  return (game.level + 1) % LEVELS.length;
}

function resetPullSwitch() {
  clearTimeout(pullTimer);
  if (pullGesture && pullSwitch.hasPointerCapture(pullGesture.pointer)) {
    pullSwitch.releasePointerCapture(pullGesture.pointer);
  }
  pullGesture = null;
  delete homeScene.dataset.switch;
  homeScene.style.removeProperty("--pull");
}

function lightHomeLamp() {
  if (activeScreen !== "home" || homeScene.dataset.switch === "lit") return;
  homeScene.dataset.switch = "lit";
  homeScene.style.setProperty("--pull", 48);
  playSound("power");
  pullTimer = setTimeout(() => {
    if (activeScreen !== "home") return;
    if (hasResult()) loadLevel(game.phase === "lit" ? followingLevel() : game.level);
    navigate("game");
  }, reduceMotion.matches ? 140 : 520);
}

function navigate(requested, { replace = false, focus = true } = {}) {
  const screen = requested === "result" ? "game" : Object.hasOwn(screens, requested) ? requested : "home";
  clearTimeout(resultTimer);
  resetPullSwitch();
  if (rewardModal.open) rewardModal.close();
  if (helpModal.open) helpModal.close();
  if (resultModal.open) resultModal.close();
  if (location.hash !== "#" + screen) {
    history[replace ? "replaceState" : "pushState"](null, "", "#" + screen);
  }
  activeScreen = screen;
  gameShell.dataset.screen = screen;
  for (const [name, view] of Object.entries(screens)) view.hidden = name !== screen;
  if (screen === "levels") renderLevelPicker();
  fitBoard();
  window.scrollTo(0, 0);
  if (focus) screens[screen].querySelector("h1").focus({ preventScroll: true });
  if (screen === "levels") levelGrid.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest" });
  if (screen === "game" && hasResult()) showResult();
}

function showResult() {
  if (activeScreen !== "game" || !hasResult() || rewardModal.open) return;
  clearTimeout(resultTimer);
  if (helpModal.open) helpModal.close();
  renderResult();
  if (!resultModal.open) resultModal.showModal();
}

function playReward() {
  rewardPlay.hidden = true;
  rewardVideo.play().catch(() => {
    if (rewardModal.open) rewardPlay.hidden = false;
  });
}

function undoShortCircuit() {
  if (!rewardModal.open || activeScreen !== "game" || game.phase !== "fault") return;
  const index = game.tripped;
  game.cells[index].open = false;
  game.tripped = null;
  game.phase = "planning";
  game.message = "";
  rewardModal.close();
  render();
  saveProgress();
  fitBoard();
  board.children[index].focus({ preventScroll: true });
}

function queueResult(delay) {
  if (activeScreen !== "game") return;
  clearTimeout(resultTimer);
  resultTimer = setTimeout(showResult, reduceMotion.matches ? 0 : delay);
}

function showHelp() {
  const playing = activeScreen === "game" && game.phase === "planning";
  const guidance = playing ? getGuidance() : null;
  const tip = byId("tutorial-tip");
  const message = (playing && game.message) || guidance?.text || "";
  tip.hidden = !message;
  tip.textContent = message;
  byId("help-title").textContent = guidance ? "教程提示" : "玩法提示";
  helpModal.showModal();
}

const sounds = {
  scan: [[230, 130, .09, 0, .10, "triangle"], [750, 390, .06, .012, .035, "triangle"]],
  flag: [[290, 240, .064, 0, .05, "triangle"]],
  trip: [[230, 65, .22, 0, .10, "sawtooth"], [620, 130, .16, .018, .065, "triangle"]],
  power: [[95, 220, .38, 0, .11, "triangle"]],
  lit: [[440, 440, .21, 0, .09], [660, 660, .28, .055, .065], [880, 880, .4, .11, .055]],
};

function playSound(name) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!soundEnabled || !Audio) return;
  audioContext ??= new Audio();
  if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  const now = audioContext.currentTime;
  for (const [startHz, endHz, duration, delay, volume, type = "sine"] of sounds[name]) {
    const start = now + delay;
    const tone = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(startHz, start);
    tone.frequency.exponentialRampToValueAtTime(endHz, start + duration);
    envelope.gain.setValueAtTime(.001, start);
    envelope.gain.linearRampToValueAtTime(volume, start + .009);
    envelope.gain.exponentialRampToValueAtTime(.001, start + duration);
    tone.connect(envelope).connect(audioContext.destination);
    tone.start(start);
    tone.stop(start + duration);
  }
}

function syncSound() {
  const soundButton = byId("sound");
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
  soundButton.querySelector("use").setAttribute("href", soundEnabled ? "#i-volume" : "#i-muted");
}

function neighbor(index, dx, dy, width, height) {
  const col = index % width + dx;
  const row = Math.floor(index / width) + dy;
  return col < 0 || col >= width || row < 0 || row >= height ? -1 : row * width + col;
}

function nearbyCells(width, height) {
  return Array.from({ length: width * height }, (_, index) => {
    const neighbors = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const next = neighbor(index, dx, dy, width, height);
        if (next >= 0) neighbors.push(next);
      }
    }
    return neighbors;
  });
}

function countFaults(index) {
  return game.nearby[index].filter(next => game.cells[next].fault).length;
}

function ports(cell) {
  if (!cell.open || cell.fault || cell.kind === "wall") return 0;
  if (cell.kind === "source") return 1 | 2 | 8;
  if (cell.kind === "bulb") return 4 | 2 | 8;
  return 15;
}

function pathTo(parents, target) {
  const route = [];
  for (let index = target; index !== null; index = parents.get(index)) route.push(index);
  return route.reverse();
}

function routeLine(route) {
  if (route.length < 2) return "";
  return route.map((index, step) => {
    const x = index % game.width + .5;
    const y = Math.floor(index / game.width) + .5;
    return (step ? "L" : "M") + x + " " + y;
  }).join(" ");
}

function traceCircuit() {
  const sources = [game.source];
  const parents = new Map([[game.source, null]]);
  for (const index of sources) {
    const mask = ports(game.cells[index]);
    for (const side of SIDES) {
      if (!(mask & side.bit)) continue;
      const next = neighbor(index, side.dx, side.dy, game.width, game.height);
      if (next < 0 || parents.has(next) || !(ports(game.cells[next]) & side.opposite)) continue;
      parents.set(next, index);
      sources.push(next);
    }
  }

  game.fed = parents;
  game.route = parents.has(game.bulb) ? pathTo(parents, game.bulb) : [];
  if (game.route.length) {
    const line = routeLine(game.route);
    previewTrace.setAttribute("d", line);
    liveTrace.setAttribute("d", line);
    return;
  }

  const goalCol = game.bulb % game.width;
  const rank = index => -Math.floor(index / game.width) * game.width - Math.abs(index % game.width - goalCol);
  let tip = game.source;
  for (const index of sources) {
    if (rank(index) > rank(tip)) tip = index;
  }
  previewTrace.setAttribute("d", routeLine(pathTo(parents, tip)));
  liveTrace.setAttribute("d", "");
}

function tileIcon(icon) {
  return '<svg class="icon tile-symbol" aria-hidden="true"><use href="#i-' + icon + '"/></svg>';
}

function terminalPorts(index, inward) {
  const connections = [
    [-1, 0, "M3 50h23"],
    [1, 0, "M74 50h23"],
    [0, inward, inward < 0 ? "M50 3v23" : "M50 74v23"],
  ];
  const lines = connections.filter(([dx, dy]) => {
    const next = neighbor(index, dx, dy, game.width, game.height);
    return game.cells[next]?.kind === "wire";
  }).map(([, , line]) => line).join("");
  return '<svg class="terminal-ports" viewBox="0 0 100 100" aria-hidden="true"><path d="' + lines + '"/></svg>';
}

function makeBoard() {
  const fragment = document.createDocumentFragment();
  for (const [index, cell] of game.cells.entries()) {
    const tile = document.createElement(cell.kind === "wire" ? "button" : "div");
    if (cell.kind === "wire") {
      tile.type = "button";
      tile.dataset.index = index;
    } else if (cell.kind === "wall") {
      tile.setAttribute("aria-hidden", "true");
    } else {
      tile.setAttribute("role", "img");
    }
    fragment.append(tile);
  }
  board.replaceChildren(fragment);
}

function renderTiles(lit, guidance) {
  for (const [index, cell] of game.cells.entries()) {
    const tile = board.children[index];
    if (cell.kind === "wall") {
      tile.className = "tile is-wall";
      continue;
    }
    let state = cell.kind;
    let review = "";
    let content = "";
    let label = "";
    if (cell.kind === "source") {
      content = terminalPorts(index, -1) + '<svg class="icon source-core" aria-hidden="true"><use href="#i-bolt"/></svg>';
      label = "底部电源";
    } else if (cell.kind === "bulb") {
      content = terminalPorts(index, 1) + '<svg class="bulb-art" viewBox="0 0 100 100" aria-hidden="true"><use href="#i-bulb"/></svg>';
      label = lit ? "顶部灯泡，已点亮" : "顶部灯泡";
    } else if (cell.fault && (cell.open || lit)) {
      state = "fault";
      if (index === game.tripped) {
        content = tileIcon("fire") + '<span class="embers" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
        label = "敲中埋线，短路起火";
      } else {
        content = tileIcon("bolt");
        const found = cell.open || cell.flag || game.score?.allSafe;
        if (lit) {
          review = found ? "found" : "missed";
          if (found) content += '<svg class="icon tile-badge" aria-hidden="true"><use href="#i-check"/></svg>';
        }
        label = found ? "已找到的短路点" : "漏掉的短路点";
      }
    } else if (!cell.open) {
      state = cell.flag ? "flagged" : "hidden";
      content = cell.flag ? tileIcon("flag") : "";
      label = cell.flag ? "已标记的砖" : "未知砖块";
      if (index === guidance?.target && guidance.action === "flag" && !cell.flag) {
        content = '<svg class="icon hint-mark" aria-hidden="true"><use href="#i-flag"/></svg>';
        label += "，教程建议长按标记";
      }
      if (lit && cell.flag) {
        review = "wrong-flag";
        content = tileIcon("close");
        label = "标错的安全砖";
      }
    } else {
      state = "safe";
      const count = countFaults(index);
      if (count) content = '<span class="clue" data-count="' + count + '">' + count + "</span>";
      label = count ? "安全，周围 " + count + " 块砖埋线" : "空白安全砖，周围没有短路";
    }
    tile.className = "tile is-" + state;
    if (review) tile.classList.add("is-" + review);
    tile.classList.toggle("is-lit", cell.kind === "bulb" && lit);
    tile.classList.toggle("is-fed", game.phase === "planning" && game.fed.has(index));
    tile.classList.toggle("is-guided", index === guidance?.target);
    tile.classList.toggle("is-guide-flag", index === guidance?.target && guidance?.action === "flag");
    tile.classList.toggle("is-clue-guide", index === guidance?.clue);
    tile.classList.toggle("is-tripped", game.tripped === index);
    if (cell.kind === "wire") {
      tile.setAttribute("aria-disabled", String(game.phase !== "planning"));
      tile.tabIndex = game.phase === "planning" ? 0 : -1;
      label = "第 " + (1 + Math.floor(index / game.width)) + " 行第 " + (1 + index % game.width) + " 列，" + label;
    }
    tile.setAttribute("aria-label", label);
    if (tile.dataset.art !== content) {
      tile.innerHTML = content;
      tile.dataset.art = content;
    }
  }
}

function safeBricks() {
  return game.cells.filter(cell => cell.kind === "wire" && !cell.fault && !cell.seeded);
}

function scoreLevel() {
  const bricks = safeBricks();
  const opened = bricks.filter(cell => cell.open).length;
  const allSafe = opened === bricks.length;
  const faults = game.cells.filter(cell => cell.fault);
  const found = faults.filter(cell => allSafe || cell.open || cell.flag).length;
  const wrong = bricks.filter(cell => cell.flag).length;
  const stars = found === faults.length && !wrong ? 3 : opened >= Math.ceil(bricks.length * .7) ? 2 : 1;
  return { stars, opened, safeTotal: bricks.length, allSafe, found, faultTotal: faults.length, wrong };
}

function render() {
  const lit = game.phase === "lit";
  const tripped = game.phase === "fault";
  const status = game.phase === "planning" ? "open" : game.phase;
  const guidance = game.phase === "planning" ? getGuidance() : null;
  renderTiles(lit, guidance);

  boardFrame.dataset.state = status;
  indicator.textContent = {
    open: "接线中", firing: "通电中", lit: "已接通", fault: "短路",
  }[status];
  byId("game-help").classList.toggle("has-tip", Boolean(guidance));
  openResult.hidden = !lit && !tripped;
  byId("reset").hidden = lit || tripped;
}

function renderResult() {
  const won = game.phase === "lit";
  const score = won ? game.score : scoreLevel();
  resultSummary.dataset.state = game.phase;
  byId("result-level").textContent = "第 " + (game.level + 1) + " 关";
  byId("result-title").textContent = won ? "灯泡点亮了" : "线路短路";
  resultStars.hidden = !won;
  if (won) {
    resultStars.setAttribute("aria-label", score.stars + " 颗星，共 3 颗星");
    for (const [index, star] of [...resultStars.children].entries()) star.dataset.earned = String(index < score.stars);
  }
  byId("result-opened").textContent = score.opened + " / " + score.safeTotal;
  byId("result-found-label").textContent = won ? "找到短路" : "标记的砖";
  byId("result-found").textContent = won
    ? score.found + " / " + score.faultTotal
    : String(game.cells.filter(cell => cell.flag).length);
  const detail = byId("result-detail");
  detail.hidden = won && !score.wrong;
  detail.textContent = won ? "误标了 " + score.wrong + " 块安全砖。" : "敲中了埋线";
  levelAction.querySelector("use").setAttribute("href", won ? "#i-check" : "#i-video");
  const next = game.level === LEVELS.length - 1 ? "从头再玩" : "下一关";
  levelAction.querySelector("span").textContent = won ? next : "回退一步";
}

function getGuidance() {
  if (game.level === 0) {
    if (!game.cells[20].open) return { target: 20, clue: 26, text: "下方的 1 已挨着一段露出的埋线。敲金框里的安全砖。" };
    if (!game.cells[14].flag) return { target: 14, action: "flag", clue: 19, text: "左侧的 1 身边只剩一块未知砖。长按带小旗轮廓的砖，标记埋线。" };
    return { target: 7, clue: 13, text: "上方的 1 已挨着刚标出的埋线。敲开金框，接亮灯泡。" };
  }
  if (game.level === 1) {
    if (!game.cells[27].open) return { target: 27, clue: 26, text: "对照底部两个 1。它们覆盖了同一处短路，右端多出来的砖是安全的。" };
    if (!game.cells[20].flag) return { target: 20, action: "flag", clue: 27, text: "刚敲出的 1 周围只剩一块未知砖。长按标记。" };
    if (!game.cells[14].open) return { target: 14, clue: 21, text: "右侧的 1 已经挨着一处标记，金框里的砖可以敲开。" };
    if (!game.cells[8].flag) return { target: 8, action: "flag", clue: 15, text: "上方的 2 已挨着一处标记，只剩一块未知砖。标出第二处短路。" };
    return !game.cells[13].open
      ? { target: 13, clue: 14, text: "两处埋线已找齐。敲开左边的安全砖，把线路往上接。" }
      : { target: 7, clue: 13, text: "最后一块安全砖在灯泡下方。敲开它，就能接亮灯泡。" };
  }
  if (game.level === 2) {
    if (!game.cells[28].open) return { target: 28, clue: 22, text: "从右下方接线。底部的 1 和 2 能确定右下角这块砖是安全的。" };
    return { target: 9, clue: 16, text: "敲开灯泡下方的金框。没有短路的空白砖会带开附近的安全砖，让线路一次接通。" };
  }
  return null;
}

function expandZeros(starts) {
  const pending = new Set(starts);
  const revealed = [];
  for (const index of pending) {
    if (game.cells[index].fault || countFaults(index)) continue;
    for (const next of game.nearby[index]) {
      const cell = game.cells[next];
      if (cell.kind !== "wire" || cell.fault || cell.flag) continue;
      if (!cell.open) {
        cell.open = true;
        revealed.push(next);
      }
      pending.add(next);
    }
  }
  return revealed;
}

function trip(index) {
  game.phase = "fault";
  game.tripped = index;
  game.cells[index].open = true;
  playSound("trip");
  if (typeof navigator.vibrate === "function") navigator.vibrate([28, 38, 28]);
  render();
  saveProgress();
  queueResult(700);
}

function updateAfterReveal(indexes) {
  traceCircuit();
  if (game.route.length) startPower();
  else render();
  saveProgress();
  for (const [order, index] of indexes.entries()) {
    const tile = board.children[index];
    tile.style.setProperty("--cell-delay", Math.min(order * 65, 290) + "ms");
    tile.classList.add("is-revealing");
  }
}

function scan(index) {
  const cell = game.cells[index];
  if (cell.flag) {
    game.message = "这块砖已标记。取消标记后就能敲开。";
  } else if (!cell.open && cell.fault) {
    trip(index);
    return;
  } else if (cell.open) {
    const count = countFaults(index);
    game.message = cell.fault ? "这里有一条露出的埋线。" :
      count ? "周围八格里有 " + count + " 块砖埋着线。" : "这块空白砖周围没有短路。";
  } else {
    cell.open = true;
    game.message = "";
    playSound("scan");
    updateAfterReveal([index, ...expandZeros([index])]);
    return;
  }
  render();
}

function flag(index) {
  const cell = game.cells[index];
  if (game.phase !== "planning" || cell.open) return;
  cell.flag = !cell.flag;
  game.message = "";
  playSound("flag");
  render();
  saveProgress();
}

function recordWin() {
  game.score = scoreLevel();
  game.phase = "lit";
  bestStars.set(game.level, Math.max(bestStars.get(game.level) ?? 0, game.score.stars));
  unlockedThrough = Math.max(unlockedThrough, Math.min(game.level + 1, LEVELS.length - 1));
}

function finishPower() {
  recordWin();
  saveProgress();
  spark.setAttribute("visibility", "hidden");
  liveTrace.style.strokeDasharray = "";
  liveTrace.style.strokeDashoffset = "";
  render();
  playSound("lit");
  if (typeof navigator.vibrate === "function") navigator.vibrate(26);
  queueResult(750);
}

function startPower() {
  if (game.phase !== "planning" || !game.route.length) return;
  game.phase = "firing";
  const length = liveTrace.getTotalLength();
  liveTrace.style.strokeDasharray = length + " " + length;
  liveTrace.style.strokeDashoffset = String(length);
  playSound("power");
  render();

  if (reduceMotion.matches) {
    finishPower();
    return;
  }

  const duration = Math.min(930, 250 + length * 57);
  let started;
  function tick(now) {
    started ??= now;
    const progress = Math.min((now - started) / duration, 1);
    const distance = length * progress;
    const point = liveTrace.getPointAtLength(distance);
    liveTrace.style.strokeDashoffset = String(length - distance);
    spark.setAttribute("transform", "translate(" + point.x + " " + point.y + ")");
    spark.setAttribute("visibility", "visible");
    if (progress < 1) frame = requestAnimationFrame(tick);
    else finishPower();
  }
  frame = requestAnimationFrame(tick);
}

function restoreRun(snapshot, layout) {
  if (snapshot?.level !== game.level) return;
  for (const index of Array.isArray(snapshot.opened) ? snapshot.opened : []) {
    if (Number.isInteger(index) && layout[index] === ".") game.cells[index].open = true;
  }
  for (const index of Array.isArray(snapshot.flagged) ? snapshot.flagged : []) {
    if (Number.isInteger(index) && (layout[index] === "." || layout[index] === "V") && !game.cells[index].open) {
      game.cells[index].flag = true;
    }
  }
  const tripped = snapshot.tripped;
  if (Number.isInteger(tripped) && layout[tripped] === "V") {
    game.tripped = tripped;
    game.cells[tripped].open = true;
    game.cells[tripped].flag = false;
    game.phase = "fault";
  }
}

function loadLevel(level, snapshot) {
  cancelAnimationFrame(frame);
  clearTimeout(resultTimer);
  clearHold();
  heldClick = null;
  spark.setAttribute("visibility", "hidden");
  liveTrace.style.strokeDasharray = "";
  liveTrace.style.strokeDashoffset = "";
  const next = LEVELS[level];
  const previousLayout = next.previousLayout?.join("");
  const hasSavedMoves = snapshot?.opened?.length || snapshot?.flagged?.length || Number.isInteger(snapshot?.tripped);
  const usingPreviousLayout = previousLayout && snapshot?.level === level && hasSavedMoves &&
    (!snapshot.layout || snapshot.layout === previousLayout);
  const rows = usingPreviousLayout ? next.previousLayout : next.layout;
  const width = rows[0].length;
  const height = rows.length;
  const layout = rows.join("");
  const cells = [...layout].map(token => ({
    kind: { "#": "wall", S: "source", B: "bulb" }[token] ?? "wire",
    open: "oXSB".includes(token),
    fault: "VX".includes(token),
    flag: false,
    seeded: token === "o",
  }));
  game = {
    level, layout, cells, width, height, nearby: nearbyCells(width, height),
    source: layout.indexOf("S"), bulb: layout.indexOf("B"),
    phase: "planning", message: "", tripped: null, score: null,
  };
  if (!snapshot?.layout || snapshot.layout === layout) restoreRun(snapshot, layout);
  board.style.setProperty("--columns", width);
  board.style.setProperty("--rows", height);
  board.setAttribute("aria-label", height + " 行 " + width + " 列砖墙");
  byId("traces").setAttribute("viewBox", "0 0 " + width + " " + height);
  byId("active-level").textContent = "第 " + (level + 1) + " 关";
  makeBoard();
  traceCircuit();
  if (game.route.length && game.phase === "planning") recordWin();
  render();
  saveProgress();
  fitBoard();
}

let hold = null;
let heldClick = null;

function clearHold() {
  if (hold) clearTimeout(hold.timer);
  hold = null;
}

board.addEventListener("pointerdown", event => {
  const tile = event.target.closest("[data-index]");
  if (!tile || event.button !== 0) return;
  clearHold();
  heldClick = null;
  const index = Number(tile.dataset.index);
  if (game.phase !== "planning" || game.cells[index].open) return;
  const timer = setTimeout(() => {
    flag(index);
    heldClick = index;
  }, 440);
  hold = { timer, pointer: event.pointerId, x: event.clientX, y: event.clientY };
});
board.addEventListener("pointermove", event => {
  if (hold?.pointer === event.pointerId && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 10) clearHold();
});
for (const name of ["pointerup", "pointercancel", "pointerleave"]) board.addEventListener(name, clearHold);
board.addEventListener("contextmenu", event => {
  const tile = event.target.closest("[data-index]");
  if (!tile) return;
  event.preventDefault();
  if (event.button === 2 && (!event.pointerType || event.pointerType === "mouse")) flag(Number(tile.dataset.index));
});
board.addEventListener("keydown", event => {
  const tile = event.target.closest("[data-index]");
  if (!tile || event.key.toLowerCase() !== "f" || event.repeat) return;
  event.preventDefault();
  flag(Number(tile.dataset.index));
});
board.addEventListener("click", event => {
  const tile = event.target.closest("[data-index]");
  if (!tile) return;
  const index = Number(tile.dataset.index);
  const handled = heldClick === index && event.detail > 0;
  heldClick = null;
  if (!handled && game.phase === "planning") scan(index);
});
gameShell.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.nav) navigate(button.dataset.nav);
  else if (button.hasAttribute("data-help")) showHelp();
});
levelGrid.addEventListener("click", event => {
  const button = event.target.closest("[data-level]");
  if (!button) return;
  const level = Number(button.dataset.level);
  if (!validLevel(level) || level > unlockedThrough) return;
  if (game.level !== level || hasResult()) loadLevel(level);
  navigate("game");
});
pullSwitch.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || homeScene.dataset.switch === "lit") return;
  pullGesture = { pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  homeScene.dataset.switch = "held";
  pullSwitch.setPointerCapture(event.pointerId);
});
pullSwitch.addEventListener("pointermove", event => {
  if (pullGesture?.pointer !== event.pointerId) return;
  const dx = event.clientX - pullGesture.x;
  const dy = event.clientY - pullGesture.y;
  if (Math.hypot(dx, dy) > 12) pullGesture.moved = true;
  const sceneScale = homeScene.clientWidth / 390;
  homeScene.style.setProperty("--pull", Math.max(0, Math.min(58, dy / sceneScale)));
});
pullSwitch.addEventListener("pointerup", event => {
  if (pullGesture?.pointer !== event.pointerId) return;
  const dx = event.clientX - pullGesture.x;
  const dy = event.clientY - pullGesture.y;
  const tapped = !pullGesture.moved && Math.hypot(dx, dy) <= 12;
  pullGesture = null;
  if (tapped || (dy >= 26 && dy >= Math.abs(dx))) lightHomeLamp();
  else resetPullSwitch();
});
for (const type of ["pointercancel", "lostpointercapture"]) {
  pullSwitch.addEventListener(type, event => {
    if (pullGesture?.pointer === event.pointerId) resetPullSwitch();
  });
}
pullSwitch.addEventListener("click", event => {
  if (event.detail === 0) lightHomeLamp();
});
byId("reset").addEventListener("click", () => loadLevel(game.level));
openResult.addEventListener("click", showResult);
byId("sound").addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  try {
    localStorage.setItem("rescue-mute", String(!soundEnabled));
  } catch {
    // The switch still works for this session.
  }
  syncSound();
  if (soundEnabled) playSound("scan");
});
levelAction.addEventListener("click", () => {
  if (!hasResult()) return;
  if (game.phase === "lit") {
    loadLevel(followingLevel());
    navigate("game", { replace: true });
    return;
  }
  resultModal.close();
  rewardVideo.currentTime = 0;
  rewardModal.showModal();
  playReward();
});
resultReplay.addEventListener("click", () => {
  loadLevel(game.level);
  navigate("game", { replace: true });
});
resultModal.addEventListener("click", event => {
  if (event.target !== resultModal) return;
  const bounds = resultModal.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom) resultModal.close();
});
rewardPlay.addEventListener("click", playReward);
rewardVideo.addEventListener("ended", undoShortCircuit);
rewardModal.addEventListener("close", () => {
  rewardVideo.pause();
  if (activeScreen === "game" && game.phase === "fault") showResult();
});

syncSound();
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
loadLevel(resumeLevel, resumeRun);
navigate(location.hash.slice(1), { replace: true, focus: false });
window.addEventListener("popstate", () => navigate(location.hash.slice(1), { replace: true }));
const layoutObserver = new ResizeObserver(fitBoard);
for (const element of screens.game.children) if (element !== boardHost) layoutObserver.observe(element);
window.addEventListener("resize", fitBoard);
window.visualViewport?.addEventListener("resize", fitBoard);
