const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The Creator distribution includes TypeScript. An explicit path also works on other machines.
const compiler = process.argv[2] || 'E:/Develop/Game/Tools/resources/resources/3d/engine/node_modules/typescript';
const ts = require(compiler);
function load(file) {
  const code = fs.readFileSync(path.join(__dirname, '../assets/game', file), 'utf8');
  const {outputText} = ts.transpileModule(code, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}});
  const exports = {};
  vm.runInNewContext(outputText, {exports});
  return exports;
}
const {boardFor, simulate, canRescue, gateApproaches, reflect, pipeOutlets, orientPipes, seekMove, starsFor, turnPipe} = load('Rules.ts');
const {layoutFor, safeWithin} = load('Responsive.ts');
const {translate} = load('Locale.ts');
const {WeChatRefillAds} = load('WeChatRefillAds.ts');
const levels = require('../assets/resources/data/levels.json');

assert.equal(levels.length, 100);
function solution(board, gates, water, pipes, rotatePipes = true) {
  const search = seekMove(board, gates, water, pipes, rotatePipes);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
}

for (const [index, level] of levels.entries()) {
  assert.equal(level.id, index + 1);
  const occupied = new Set();
  for (const [cell, water] of level.drops) {
    assert(Number.isInteger(cell) && cell >= 0 && cell < 25 && !occupied.has(cell), `drop ${level.id} at ${cell}`);
    assert(Number.isInteger(water) && water >= 1 && water <= 4, `water level ${level.id}`);
    occupied.add(cell);
  }
  for (const [key, facing] of Object.entries(level.gates)) {
    const cell = Number(key);
    assert(Number.isInteger(cell) && cell >= 0 && cell < 25 && !occupied.has(cell), `deflector ${level.id} at ${cell}`);
    assert(facing === 0 || facing === 1, `deflector facing ${level.id}`);
    occupied.add(cell);
  }
  for (const [key, pipe] of Object.entries(level.pipes || {})) {
    const cell = Number(key);
    assert(Number.isInteger(cell) && cell >= 0 && cell < 25 && !occupied.has(cell), `pipe ${level.id} at ${cell}`);
    assert(['T', 'Y'].includes(pipe.kind) && [0, 1, 2, 3].includes(pipe.inlet), `pipe ports ${level.id}`);
    occupied.add(cell);
  }
  let board = boardFor(level);
  const split = new Set();
  assert.equal(level.hints.length, level.budget, `budget ${level.id}`);
  for (const [step, hint] of level.hints.entries()) {
    assert.equal(board.join(''), hint.board, `replay ${level.id}`);
    assert.equal(hint.left, level.budget - step, `hint count ${level.id}`);
    assert(board[hint.target], `hint target ${level.id}`);
    assert.equal(Object.keys(hint.gates).sort().join(), Object.keys(level.gates).sort().join(), `hint gates ${level.id}`);
    assert.equal(Object.keys(hint.pipes || {}).sort().join(), Object.keys(level.pipes || {}).sort().join(), `hint pipes ${level.id}`);
    for (const inlet of Object.values(hint.pipes || {})) assert([0, 1, 2, 3].includes(inlet), `hint inlet ${level.id}`);
    const shot = simulate(board, hint.gates, hint.target, true, orientPipes(level.pipes, hint.pipes));
    for (const frame of shot.frames) frame.splits.forEach(cell => split.add(cell));
    board = shot.board;
  }
  assert.equal(board.filter(Boolean).length, 0, `clear ${level.id}`);
  assert(!solution(boardFor(level), level.gates, level.budget - 1, level.pipes), `exact budget ${level.id}`);
  for (const key of Object.keys(level.pipes || {})) {
    assert(split.has(Number(key)), `reference must use pipe ${key} in level ${level.id}`);
    const pipes = {...level.pipes};
    delete pipes[key];
    assert(!solution(boardFor(level), level.gates, level.budget, pipes), `pipe ${key} must be needed in level ${level.id}`);
  }
}
assert.equal(levels.findIndex(level => Object.keys(level.gates).length) + 1, 5);
assert.equal(levels.findIndex(level => Object.values(level.pipes || {}).some(pipe => pipe.kind === 'T')) + 1, 11);
assert.equal(levels.findIndex(level => Object.values(level.pipes || {}).some(pipe => pipe.kind === 'Y')) + 1, 15);
const third = levels[2], fourth = levels[3];
const openingTargets = level => level.drops.filter(([target]) => {
  const {board} = simulate(boardFor(level), level.gates, target, false);
  return !board.some(Boolean) || solution(board, level.gates, level.budget - 1);
}).map(([target]) => target);
assert.equal(openingTargets(third).join(), '5,6,11');
assert.equal(openingTargets(fourth).join(), '13,18,23');
const earlyMistake = simulate(boardFor(fourth), {}, 8).board;
assert(canRescue(simulate(earlyMistake, {}, 18).board, {}));
for (const level of levels.slice(0, 10)) {
  const first = JSON.stringify(level.hints[0].gates);
  assert(level.hints.every(hint => JSON.stringify(hint.gates) === first), `early stage ${level.id} has a fixed-facing solution`);
}
function devices(level) {
  const kinds = new Set(Object.values(level.pipes || {}).map(pipe => pipe.kind));
  return (Object.keys(level.gates).length ? 'D' : '') + [...kinds].sort().join('');
}
for (const [id, expected] of [[8,''],[11,'T'],[13,'D'],[14,'DT'],[15,'Y'],[21,'DY'],[23,''],[26,'TY'],[28,'DTY']]) {
  assert.equal(devices(levels[id - 1]), expected, `devices in level ${id}`);
}
const turn = levels[4];
const gateBoard = boardFor(turn);
assert(turn.drops.every(([target]) => simulate(gateBoard, turn.gates, target, false).board.some(Boolean)));
const [approach] = gateApproaches(gateBoard, turn.gates);
assert.equal(approach.index, 12);
assert.equal(approach.incoming, 1);
assert.equal(reflect(turn.gates[12], approach.incoming), 0);
assert.equal(reflect(1, approach.incoming), 2);
assert.equal(gateApproaches(gateBoard, {1: 0, 12: 0}).map(gate => gate.index).join(','), '1,12');
assert.equal(gateApproaches(gateBoard, {}).length, 0);
const wrong = simulate(boardFor(turn), turn.gates, 10);
assert.equal(wrong.exploded, 1);
assert.equal(canRescue(wrong.board, turn.gates), true);
const right = simulate(boardFor(turn), {...turn.gates, 12: 1}, 10);
assert.equal(right.exploded, 3);
assert(right.firstTracks.some(([from, to]) => from === 12 && to === 17));
assert(seekMove(boardFor(turn), turn.gates, 1).next().value);

const tLevel = levels[10], yLevel = levels[14];
const tBoard = boardFor(tLevel), yBoard = boardFor(yLevel);
const tPipes = orientPipes(tLevel.pipes, tLevel.hints[0].pipes);
const yPipes = orientPipes(yLevel.pipes, yLevel.hints[0].pipes);
assert.equal(pipeOutlets(tPipes[12]).join(), '0,2');
assert.equal(pipeOutlets(yPipes[12]).join(), '7,4');
assert.equal(turnPipe(3), 0);
assert.equal(turnPipe(2, 4), 2);
for (const level of [tLevel, yLevel]) {
  const board = boardFor(level);
  const expected = level.hints[0];
  assert.equal(solution(board, {}, 1, level.pipes, false), null);
  const move = solution(board, {}, 1, level.pipes);
  assert.equal(move.target, expected.target);
  assert.equal(move.pipes[12], turnPipe(level.pipes[12].inlet));
}
for (const id of [18, 24]) {
  const level = levels[id - 1];
  const cell = Number(Object.keys(level.pipes)[0]);
  const board = boardFor(level);
  for (const inlet of [0, 1, 2, 3]) {
    const fixed = orientPipes(level.pipes, {[cell]: inlet});
    assert.equal(solution(board, level.gates, level.budget, fixed, false), null, `turn again in level ${id}`);
  }
  assert.notEqual(level.hints[0].pipes[cell], level.hints[1].pipes[cell]);
}
assert.equal(canRescue(yBoard, {}, yLevel.pipes), true);
assert.equal(canRescue(yBoard, {}), false);
for (const [blocked, inlet, leftover] of [[7,0,2],[17,2,22]]) {
  const shot = simulate(tBoard, {}, 10, true, {...tPipes,[blocked]:{kind:'T',inlet}});
  assert.equal(shot.board[leftover], 4);
  assert.equal(shot.board.filter(Boolean).length, 1);
}
assert.equal(simulate(tBoard, {}, 2, true, tPipes).frames.flatMap(frame => frame.splits).length, 0);
const diagonal = simulate(yBoard, {}, 22, true, yPipes);
assert(diagonal.firstTracks.some(([from, to]) => from === 12 && to === 6));
assert(diagonal.firstTracks.some(([from, to]) => from === 12 && to === 8));
assert.equal(simulate(yBoard, {6:0}, 22, true, yPipes).board[0], 4);
const repeat = boardFor({drops:[[2,4],[13,4],[16,4],[9,4],[23,4],[10,4],[8,4],[11,4]]});
const twoArrivals = simulate(repeat, {}, 16, true, tPipes);
assert.equal(twoArrivals.frames.flatMap(frame => frame.rays).filter(([a,b]) => a === 11 && b === 12).length, 2);
assert.equal(twoArrivals.frames.flatMap(frame => frame.splits).join(), '12');

assert.equal(starsFor(false, false), 3);
assert.equal(starsFor(true, false), 2);
assert.equal(starsFor(false, true), 1);
assert.equal(translate('zh', 'title'), '帮我点爆他');
assert.equal(translate('en', 'title'), 'Pop It for Me');
assert.equal(translate('zh', 'guides'), '辅助线');

for (const [width, height] of [[390,844],[320,568],[480,640],[640,480],[844,390],[1024,768]]) {
  const area = safeWithin(width, height, {x: 8, y: 14, width: width - 16, height: height - 31});
  const layout = layoutFor(area);
  const {board, hud, tools, message} = layout;
  assert(board.width === board.height && board.width > 1);
  assert(board.x >= area.x && board.x + board.width <= area.x + area.width);
  assert(board.y >= area.y && board.y + board.height <= area.y + area.height);
  for (const p of [hud, tools, message]) assert(p.x >= area.x && p.x <= area.x + area.width && p.y >= area.y && p.y <= area.y + area.height);
  assert(hud.y > board.y + board.height, `reserve above board ${width}x${height}`);
}
console.log('100 exact budgets and replays, rotating pipe puzzles, required pipes, reflection, rescue, stars, both languages and six screen ratios passed.');

async function checkWeChatAds() {
  const unit = 'adunit-1234567890abcdef';
  let close, fail, showError = false, loadError = false;
  let creations = 0, shows = 0, loads = 0;
  const ad = {
    async show() {
      shows++;
      if (showError) {
        showError = false;
        fail();
        throw new Error('not loaded');
      }
    },
    async load() {
      loads++;
      if (loadError) throw new Error('no fill');
    },
    onClose(listener) { close = listener; },
    offClose(listener) { assert.equal(listener, close); close = undefined; },
    onError(listener) { fail = listener; },
    offError(listener) { assert.equal(listener, fail); fail = undefined; },
  };
  const api = {createRewardedVideoAd({adUnitId}) { assert.equal(adUnitId, unit); creations++; return ad; }};
  assert.equal(new WeChatRefillAds('', api).available, false);
  assert.equal(await new WeChatRefillAds('', api).show(), 'unavailable');
  assert.equal(new WeChatRefillAds(unit, {}).available, false);
  const ads = new WeChatRefillAds(unit, api);
  assert.equal(ads.available, true);
  ads.prepare();
  ads.prepare();
  assert.equal(creations, 1);

  const earned = ads.show();
  assert.equal(await ads.show(), 'unavailable');
  close({isEnded: true});
  close({isEnded: true});
  assert.equal(await earned, 'earned');
  assert.equal(shows, 1);
  for (const result of [{isEnded: false}, undefined]) {
    const closed = ads.show();
    close(result);
    assert.equal(await closed, 'closed');
  }

  showError = true;
  const retried = ads.show();
  await new Promise(setImmediate);
  assert.equal(loads, 1);
  assert.equal(shows, 5);
  close({isEnded: true});
  assert.equal(await retried, 'earned');
  showError = loadError = true;
  assert.equal(await ads.show(), 'unavailable');
  assert.equal(loads, 2);
  assert.equal(shows, 6);

  const interrupted = ads.show();
  await new Promise(setImmediate);
  fail();
  assert.equal(await interrupted, 'unavailable');
  const disposed = ads.show();
  ads.dispose();
  assert.equal(await disposed, 'unavailable');
  assert.equal(close, undefined);
  assert.equal(fail, undefined);
  console.log('WeChat rewarded ads passed configuration, full playback, early close, duplicate events, retries and failures.');
}

checkWeChatAds().catch(error => { console.error(error); process.exitCode = 1; });
