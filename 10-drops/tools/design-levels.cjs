const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const project = path.resolve(__dirname, '..');
const prototype = path.join(project, '滴水花园.html');
const reportFile = path.join(project, '100关设计与可玩性验证.md');
const html = fs.readFileSync(prototype, 'utf8');
const boardSize = 5;
const cells = boardSize ** 2;
const directions = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const reflected = [[1, 0, 3, 2], [3, 2, 1, 0]];
const steps = Array.from({length: cells}, (_, index) => directions.map(([dy, dx]) => {
  const row = Math.floor(index / boardSize) + dy;
  const col = index % boardSize + dx;
  return row >= 0 && row < boardSize && col >= 0 && col < boardSize ? row * boardSize + col : -1;
}));

const chapters = [
  {name: '认识水珠', gates: 0, budget: 1, count: [3, 6], focus: '直线穿格、拐角接力与多股水花合流'},
  {name: '第一次拐弯', gates: 1, budget: 1, count: [3, 6], focus: '读懂单闸的入水与出水方向，一滴连通两段水路'},
  {name: '先补一滴', gates: 1, budget: 2, count: [5, 8], focus: '在第一滴补水和第一滴起爆之间选择，再决定是否换闸'},
  {name: '双闸接力', gates: 2, budget: 2, count: [5, 8], focus: '同时安排两个折水闸，让水花接通另一端的水珠'},
  {name: '双闸换路', gates: 2, budget: 3, count: [6, 9], focus: '每轮结算后重新读盘，利用已炸空的格子穿行'},
  {name: '三闸分流', gates: 3, budget: 3, count: [6, 9], focus: '让三扇闸参与有效水路，安排水花如何汇入低水位水珠'},
  {name: '三闸回流', gates: 3, budget: 4, count: [7, 9], focus: '为低水位水珠分配足够的水，给最后一轮留好出口'},
  {name: '四闸水网', gates: 4, budget: 4, count: [7, 9], focus: '辨认多次折返，处理水路交叉与同回合先后命中'},
  {name: '四闸拆局', gates: 4, budget: 5, count: [8, 10], focus: '分段清空棋盘，检查远端水珠是否仍有连通路线'},
  {name: '花园终局', gates: 4, budget: 5, count: [9, 10], focus: '综合预充、连爆与多次换闸，最后四关使用六滴'}
];

const names = [
  '初次溅射、三珠相接、寻找起点、横竖接力、等一股水、满珠相连、穿过空格、两路汇合、边线接龙、一滴铺开',
  '水花拐弯、辨认斜线、分岔之前、黄闸初试、转角相遇、折返一程、拐角接力、顺水转身、闸后追珠、一滴跨线',
  '两段回流、先蓄后发、等它满水、留一个起点、转回原路、两轮接火、半满的珠、空出水路、错开两轮、最后一下',
  '双闸相望、隔段传水、远端一点、错开的出口、两侧相接、穿过第二闸、对角回送、牵动远岸、折过两处、双闸收尾',
  '中盘重排、下游留水、转闸再发、先清一线、绕开满珠、等水路打开、拨回旧路、二次蓄水、折返出口、重启一段',
  '第三道闸、分路接水、跨过中线、两侧汇水、三闸换向、让开入口、留下末珠、交汇以前、重读水路、三路收束',
  '低水位等候、隔着一道闸、先满一颗、拆开回路、保住传水点、晚一点引爆、水面下的路、转向补满、第四滴、留住出口',
  '四闸初见、错位的水网、一滴找出口、两端牵引、折线成网、翻面回送、多股水归来、穿行次序、沿弯路前进、四闸合流',
  '远端先行、切开一路、把水送回去、四角留白、交叉以后、两次读盘、让最后一颗等一等、连续换闸、找回下游、分段收网',
  '花园长路、等满再破、沿边折回、多轮调闸、远角接力、回流关口、六滴起手、最后一次换向、沿途蓄水、花园终局',
].map(row => row.split('、'));

const existing = new Map([
  [1, {name: '初次溅射', drops: [[6, 4], [11, 4], [13, 4]], gates: {}, budget: 1}],
  [11, {name: '水花拐弯', drops: [[10, 4], [22, 4], [24, 4]], gates: {12: 0}, budget: 1}],
  [21, {name: '两段回流', drops: [[1, 3], [2, 3], [9, 4], [10, 3], [11, 4], [14, 4]], gates: {12: 1}, budget: 2}],
]);

const runtimeStart = html.indexOf('    function simulate(');
const runtimeEnd = html.indexOf('    function gateArrangements(', runtimeStart);
assert(runtimeStart > 0 && runtimeEnd > runtimeStart, 'Could not locate the game simulation');
const simulate = vm.runInNewContext(html.slice(runtimeStart, runtimeEnd) + '\nsimulate', {
  size: boardSize, directions, reflected,
});

const gatePositions = stage => Object.keys(stage.gates).map(Number);
const gateSymbol = turn => turn ? '＼' : '／';
const location = index => `${Math.floor(index / boardSize) + 1}行${index % boardSize + 1}列`;
const countDrops = board => board.filter(Boolean).length;
const stringKey = board => board.join('');
const digitPowers = Array.from({length: 12}, (_, index) => 5 ** index);
const makeBoard = stage => {
  const board = Array(cells).fill(0);
  for (const [index, level] of stage.drops) board[index] = level;
  return board;
};

function compilePlanner(stage) {
  const targets = stage.drops.map(([index]) => index);
  const valves = gatePositions(stage);
  const targetAt = Array(cells).fill(-1);
  const valveAt = Array(cells).fill(-1);
  targets.forEach((index, slot) => { targetAt[index] = slot; });
  valves.forEach((index, slot) => { valveAt[index] = slot; });
  const initial = stage.drops.reduce((code, [, level], i) => code + level * digitPowers[i], 0);
  const initialMask = valves.reduce((mask, index, i) => mask | stage.gates[index] << i, 0);
  const arrangements = Array.from({length: 1 << valves.length}, (_, mask) => {
    const gates = Object.fromEntries(valves.map((index, i) => [index, (mask >> i) & 1]));
    return {gates, paths: targets.map(origin => directions.map((_, direction) => {
      let index = origin;
      const contacts = [];
      const visited = new Set();
      for (let time = 1; ; time++) {
        index = steps[index][direction];
        if (index < 0) break;
        const key = index * 4 + direction;
        if (visited.has(key)) break;
        visited.add(key);
        const slot = targetAt[index];
        const valve = valveAt[index];
        if (slot >= 0) contacts.push({slot, time});
        if (valve >= 0) direction = reflected[gates[index]][direction];
      }
      return contacts;
    }))};
  });

  function encode(board) {
    return targets.reduce((code, index, slot) => code + board[index] * digitPowers[slot], 0);
  }

  function decode(code) {
    return targets.map((_, slot) => Math.floor(code / digitPowers[slot]) % 5);
  }

  function advance(code, before, slot, mask) {
    if (before[slot] < 4) return code + digitPowers[slot];
    const paths = arrangements[mask].paths;
    const water = before.slice();
    const schedule = [];
    function queue(path, contact, started) {
      const next = path[contact];
      if (!next) return;
      const time = started + next.time;
      (schedule[time] ||= []).push({path, contact, started});
    }
    function explode(slot, time) {
      water[slot] = 0;
      for (const path of paths[slot]) queue(path, 0, time);
    }
    explode(slot, 0);
    for (let time = 1; time < schedule.length; time++) {
      if (!schedule[time]) continue;
      const hits = new Map();
      for (const {path, contact, started} of schedule[time]) {
        const {slot} = path[contact];
        if (water[slot]) hits.set(slot, (hits.get(slot) || 0) + 1);
        else queue(path, contact + 1, started);
      }
      for (const [slot, amount] of hits) {
        water[slot] += amount;
        if (water[slot] > 4) explode(slot, time);
      }
    }
    return water.reduce((code, level, slot) => code + level * digitPowers[slot], 0);
  }

  const transitionCache = new Map();
  function actions(code) {
    if (transitionCache.has(code)) return transitionCache.get(code);
    const before = decode(code);
    const moves = [];
    for (let slot = 0; slot < before.length; slot++) {
      if (!before[slot]) continue;
      for (let mask = 0; mask < arrangements.length; mask++) {
        const after = advance(code, before, slot, mask);
        moves.push({target: targets[slot], slot, level: before[slot], mask, after});
      }
    }
    transitionCache.set(code, moves);
    return moves;
  }

  const failures = new Map();
  const successes = new Map();
  function canClear(code, left) {
    if (!code) return true;
    if (left < 1) return false;
    if ((successes.get(code) ?? Infinity) <= left) return true;
    if ((failures.get(code) ?? 0) >= left) return false;
    const unique = new Set();
    for (const {after} of actions(code)) {
      if (unique.has(after)) continue;
      unique.add(after);
      if (canClear(after, left - 1)) {
        successes.set(code, left);
        return true;
      }
    }
    failures.set(code, left);
    return false;
  }
  return {initial, initialMask, arrangements, encode, actions, canClear};
}

function splitMix(seed) {
  return () => {
    seed = (seed + 0x9e3779b9) >>> 0;
    let word = seed;
    word = Math.imul(word ^ (word >>> 16), 0x21f0aaad);
    word = Math.imul(word ^ (word >>> 15), 0x735a2d97);
    return ((word ^ (word >>> 15)) >>> 0) / 2 ** 32;
  };
}

function randomBoard(random, chapter, budget) {
  const available = [...Array(cells).keys()];
  const gates = {};
  const drops = [];
  const valves = () => available.filter(index => steps[index].filter(next => next >= 0).length >= 3);
  for (let i = 0; i < chapter.gates; i++) {
    const choices = valves();
    const index = choices[Math.floor(random() * choices.length)];
    gates[index] = random() < .5 ? 0 : 1;
    available.splice(available.indexOf(index), 1);
  }
  const count = chapter.count[0] + Math.floor(random() * (chapter.count[1] - chapter.count[0] + 1));
  for (let i = 0; i < count; i++) {
    const [index] = available.splice(Math.floor(random() * available.length), 1);
    const roll = random();
    const level = budget >= 4 ? (roll < .11 ? 1 : roll < .29 ? 2 : roll < .54 ? 3 : 4)
      : budget >= 2 ? (roll < .09 ? 2 : roll < .43 ? 3 : 4) : (roll < .19 ? 3 : 4);
    drops.push([index, level]);
  }
  drops.sort(([a], [b]) => a - b);
  return {drops, gates, budget};
}

function equivalentKey(stage) {
  const keys = [];
  // Compare the full board under every rotation and reflection, including slash orientation.
  for (let flip = 0; flip < 2; flip++) {
    for (let rotations = 0; rotations < 4; rotations++) {
      const board = Array(cells).fill('0');
      const transform = index => {
        let row = Math.floor(index / boardSize);
        let col = index % boardSize;
        if (flip) col = boardSize - 1 - col;
        for (let i = 0; i < rotations; i++) [row, col] = [col, boardSize - 1 - row];
        return row * boardSize + col;
      };
      for (const [index, level] of stage.drops) board[transform(index)] = String(level);
      for (const index of gatePositions(stage)) board[transform(index)] = String(5 + (stage.gates[index] ^ flip ^ (rotations % 2)));
      keys.push(board.join(''));
    }
  }
  return keys.sort()[0];
}

function compareMoves(before, stage, planner, code, mask, left) {
  const options = [];
  const valves = gatePositions(stage);
  for (const action of planner.actions(code)) {
    if (!planner.canClear(action.after, left - 1)) continue;
    const {gates} = planner.arrangements[action.mask];
    const result = simulate(before, gates, action.target);
    assert.equal(planner.encode(result.board), action.after);
    const used = valves.filter(index => result.connections.some(([from]) => from === index));
    const rotations = valves.filter((_, i) => (action.mask ^ mask) & (1 << i));
    options.push({...action, gates, result, used, rotations});
  }
  return options;
}

function analyze(stage, planner, strict) {
  const valves = gatePositions(stage);
  let before = makeBoard(stage);
  let code = planner.initial;
  let mask = planner.initialMask;
  const used = new Set();
  const plan = [];
  const openings = compareMoves(before, stage, planner, code, mask, stage.budget);
  const openingTargets = [...new Set(openings.map(action => action.target))].sort((a, b) => a - b);
  for (let left = stage.budget; left; left--) {
    const options = left === stage.budget ? openings : compareMoves(before, stage, planner, code, mask, left);
    const score = move => (move.used.filter(index => !used.has(index)).length * 12) + move.result.exploded - move.rotations.length * 1.8;
    options.sort((a, b) => score(b) - score(a) || a.target - b.target || a.mask - b.mask);
    const move = options[0];
    assert(move, 'A shortest path must yield a legal turn');
    const bursts = Array.from(move.result.frames.flatMap(frame => frame.bursts));
    const charges = [];
    move.result.board.forEach((level, index) => {
      if (level > before[index]) charges.push([index, level]);
    });
    move.used.forEach(index => used.add(index));
    const routes = move.result.routes.map(segments => ({
      start: segments[0][0], end: segments.at(-1)[1],
      bends: segments.map(([from]) => from).filter(index => index in move.gates),
    }));
    routes.sort((a, b) => b.bends.length - a.bends.length);
    plan.push({target: move.target, level: move.level, gates: move.gates, changes: move.rotations, used: move.used, bursts, charges,
      left: countDrops(move.result.board), route: routes.find(route => route.bends.length) || null});
    before = move.result.board;
    code = move.after;
    mask = move.mask;
  }
  assert.equal(code, 0);
  const firstWithoutRotations = openings.some(move => move.mask === planner.initialMask);
  const reorients = plan.slice(1).some(move => move.changes.length > 0);
  const totalChanges = plan.reduce((sum, move) => sum + move.changes.length, 0);
  if (strict && (used.size !== valves.length || (valves.length && !totalChanges))) return null;
  const mistakes = planner.actions(planner.initial).filter(move => !planner.canClear(move.after, stage.budget - 1));
  const obviousMistake = move => (move.mask === planner.initialMask ? 12 : 0) + (move.target === plan[0].target ? 5 : 0) + move.level;
  mistakes.sort((a, b) => obviousMistake(b) - obviousMistake(a));
  const mistake = mistakes[0];
  return {plan, openingTargets, openingSetups: openings.length, firstWithoutRotations, reorients, totalChanges,
    mistake: mistake ? {target: mistake.target, level: mistake.level, gates: planner.arrangements[mistake.mask].gates,
      canRescue: planner.canClear(mistake.after, stage.budget)} : null};
}

function puzzleWeight(stage) {
  const gates = gatePositions(stage).length;
  const setupRatio = stage.openingSetups / (stage.drops.length * 2 ** gates);
  const lowWater = stage.drops.filter(([, level]) => level < 4).length;
  return (1 - setupRatio) * 5 + stage.drops.length * .18 + lowWater * .17
    + stage.totalChanges * .52 + (stage.reorients ? .55 : 0);
}

function generate() {
  const result = [];
  const known = new Set();
  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex++) {
    const chapter = chapters[chapterIndex];
    const started = Date.now();
    let attempts = 0;
    for (let slot = 0; slot < 10; slot++) {
      const id = chapterIndex * 10 + slot + 1;
      const budget = chapter.budget + (id >= 97 ? 1 : 0);
      const random = splitMix(9129347 + id * 7919);
      for (let attempt = 0; ; attempt++) {
        if (attempt >= 2500) throw new Error(`Could not design stage ${id}`);
        attempts++;
        const stage = existing.get(id) || randomBoard(random, chapter, budget);
        const key = equivalentKey(stage);
        if (known.has(key)) continue;
        const planner = compilePlanner(stage);
        if (planner.canClear(planner.initial, budget - 1) || !planner.canClear(planner.initial, budget)) continue;
        const review = analyze(stage, planner, !existing.has(id));
        if (!review) continue;
        if (chapterIndex >= 2 && !existing.has(id) && !review.mistake) continue;
        if (chapterIndex >= 4 && slot < 7 && !review.reorients) continue;
        if (chapterIndex >= 6 && slot < 6 && review.openingTargets.length > 2) continue;
        if (chapterIndex >= 8 && slot < 6 && review.totalChanges < 4) continue;
        if (chapterIndex >= 3 && slot < 3 && !review.plan.some(move => move.route?.bends.length >= 2)) continue;
        if (id >= 97 && (review.openingTargets.length > 3 || review.totalChanges < 4 || !review.reorients)) continue;
        known.add(key);
        result.push({...stage, id, chapter: chapterIndex, ...review});
        break;
      }
    }
    console.log(`Chapter ${chapterIndex + 1}: 10 accepted from ${attempts} layouts in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  }
  return result;
}

function orderStages(stages) {
  return chapters.flatMap((_, chapter) => {
    const part = stages.filter(stage => stage.chapter === chapter);
    part.sort((a, b) => (Number(existing.has(b.id)) - Number(existing.has(a.id))) || a.budget - b.budget
      || puzzleWeight(a) - puzzleWeight(b));
    return part.map((stage, index) => ({...stage, id: chapter * 10 + index + 1, name: names[chapter][index]}));
  });
}

function validate(stage, planner) {
  const valves = gatePositions(stage);
  const placed = [...stage.drops.map(([index]) => index), ...valves];
  assert.equal(stage.chapter, Math.floor((stage.id - 1) / 10));
  assert.equal(placed.length, new Set(placed).size);
  assert(placed.every(index => Number.isInteger(index) && index >= 0 && index < cells));
  assert(stage.drops.every(([, level]) => Number.isInteger(level) && level >= 1 && level <= 4));
  assert.equal(valves.length, chapters[stage.chapter].gates);
  assert(valves.every(index => stage.gates[index] === 0 || stage.gates[index] === 1));
  assert(!planner.canClear(planner.initial, stage.budget - 1), `Level ${stage.id} allows a shorter solve`);
  assert(planner.canClear(planner.initial, stage.budget), `Level ${stage.id} cannot clear`);
  assert.equal(stage.plan.length, stage.budget);
  assert.equal(new Set(stage.plan.flatMap(move => move.used)).size, valves.length);

  let board = makeBoard(stage);
  for (const move of stage.plan) {
    const code = planner.encode(board);
    for (const choice of planner.actions(code)) {
      const actual = simulate(board, planner.arrangements[choice.mask].gates, choice.target, false);
      assert.equal(planner.encode(actual.board), choice.after, `Level ${stage.id} has a transition mismatch`);
    }
    assert.equal(board[move.target], move.level);
    const result = simulate(board, move.gates, move.target);
    assert.equal(result.exploded, move.bursts.length);
    assert.equal(countDrops(result.board), move.left);
    board = result.board;
  }
  assert(board.every(level => level === 0));
}

function stepText(move) {
  const rotate = move.changes.length ? `把${move.changes.map(index => `${location(index)}拨成${gateSymbol(move.gates[index])}`).join('，')}，再` : '';
  const action = `${rotate}点${location(move.target)}（${move.level}级）。`;
  const outcomes = [];
  if (move.bursts.length) outcomes.push(`本次爆开${move.bursts.map(location).join('、')}`);
  if (move.charges.length) outcomes.push(`${move.charges.map(([index, level]) => `${location(index)}升至${level}级`).join('、')}`);
  if (move.route) outcomes.push(`${location(move.route.start)}的水花经${move.route.bends.map(location).join('、')}折向${location(move.route.end)}`);
  outcomes.push(move.left ? `余${move.left}颗` : '清空');
  return `${action}${outcomes.join('。')}。`;
}

function designFocus(stage) {
  const withRoute = stage.plan.map((move, index) => ({...move, ordinal: index + 1}))
    .filter(move => move.route).sort((a, b) => b.route.bends.length - a.route.bends.length)[0];
  const charge = stage.plan.find(move => !move.bursts.length);
  const pivot = stage.plan.findIndex((move, index) => index > 0 && move.changes.length);
  const ideas = [];
  if (charge) ideas.push(`给${location(charge.target)}补水是解法的一环，目的是让它进入后续连锁。`);
  if (withRoute) ideas.push(`第${withRoute.ordinal}滴的关键水路从${location(withRoute.route.start)}出发，经${withRoute.route.bends.map(location).join('、')}折向${location(withRoute.route.end)}。`);
  if (pivot > 0) ideas.push(`参考解法在第${pivot + 1}滴前会重新拨动${stage.plan[pivot].changes.map(location).join('、')}。`);
  if (!ideas.length) {
    const [move] = stage.plan;
    ideas.push(`观察同一行和同一列的满水珠。参考起点${location(move.target)}能让${move.bursts.length}颗珠依次爆开。`);
    if (stage.openingTargets.length === stage.drops.length) ideas.push('各个水珠都可以成为第一滴的起点，适合练习直线连锁。');
  }
  return ideas.join('');
}

function reviewText(stage) {
  const valves = gatePositions(stage);
  const targets = stage.openingTargets.map(location).join('、');
  const first = `最少${stage.budget}滴。${stage.openingTargets.length}/${stage.drops.length}颗水珠可以作为最优首点（${targets}）。`;
  const alignment = valves.length ? `可行的首点与朝向组合有${stage.openingSetups}种。参考解法使用全部${valves.length}个闸，转闸${stage.totalChanges}次。` : '';
  const firstMove = stage.mistake;
  let mistake = '容错练习。所有首点都能接出一条配额内的路线。';
  if (firstMove) {
    const changed = valves.filter(index => stage.gates[index] !== firstMove.gates[index]);
    const setup = changed.length ? `先将${changed.map(index => `${location(index)}拨为${gateSymbol(firstMove.gates[index])}`).join('、')}，再` : '保持开局朝向，';
    const impact = firstMove.canRescue ? '此后若按最省路线走，配额耗尽时可补1滴救回。' : '此后即使改走最省路线，也至少差2滴，需要重开。';
    mistake = `误点示例。${setup}点${location(firstMove.target)}（${firstMove.level}级）。${impact}`;
  }
  return {focus: designFocus(stage), check: first + alignment, mistake, steps: stage.plan.map(stepText)};
}

function playerTip(stage) {
  if (stage.id === 1) return {title: '点亮第一串连锁', note: '试试水位 4 的水珠，水花会沿直线穿过空格。'};
  if (stage.id === 11) return {title: '只有 1 滴，怎么连起三颗？', note: '点黄闸免费换向，打开瞄准可试射看路线。'};
  if (stage.id === 21) return {title: '先补满水珠，再改变水路', note: '试着用两轮爆开的水花清空棋盘。'};
  const tip = [
    ['找出一滴能带走的水珠', '水花穿过空格，会停在撞到的第一颗水珠。'],
    ['让水花走过一个拐角', '转闸后点水珠预览，比较不同朝向的出口。'],
    ['第一滴用来补水还是起爆？', '先想好第二滴要用在哪里。'],
    ['两扇闸怎样接起来？', '瞄准后转任意一个闸，虚线会按新朝向更新。'],
    ['给下一轮留一个起点', '一轮连锁结束后，再检查待清的水珠和出口。'],
    ['三扇闸接通多段水路', '先看哪股水花能帮助低水位的珠子。'],
    ['留意低水位的珠子', '试着让后续水花替你补水。'],
    ['追踪箭头穿过哪几扇闸', '金色虚线标记能击中水珠的路径。'],
    ['把棋盘拆成几段想', '打通一段后，下一滴可以沿新空出的格子走。'],
    ['把要用的水和要转的闸一起规划', '先试射，确认出口和下一轮起点后再点水。'],
  ][stage.chapter];
  return {title: tip[0], note: tip[1]};
}

function hintsFor(stage) {
  let board = makeBoard(stage);
  return stage.plan.map((move, index) => {
    const hint = {board: stringKey(board), left: stage.budget - index, target: move.target, gates: move.gates};
    board = simulate(board, move.gates, move.target, false).board;
    return hint;
  });
}

function boardLines(stage) {
  const board = makeBoard(stage).map((level, index) => index in stage.gates ? gateSymbol(stage.gates[index]) : level || '·');
  return Array.from({length: boardSize}, (_, row) => board.slice(row * boardSize, (row + 1) * boardSize).join('  '));
}

function makeReport(stages) {
  const distribution = chapters.map((chapter, index) => {
    const part = stages.filter(stage => stage.chapter === index);
    const budgets = [...new Set(part.map(stage => stage.budget))].join('–');
    return `- 第${part[0].id}–${part.at(-1).id}关 · ${chapter.name} · ${chapter.gates}闸 · ${budgets}滴。${chapter.focus}。`;
  });
  const rescueExamples = stages.filter(stage => stage.mistake?.canRescue).length;
  const reorients = stages.filter(stage => stage.reorients).length;
  const multipleBends = stages.filter(stage => stage.plan.some(move => move.route?.bends.length >= 2)).length;
  const lines = [
    '# 滴水花园 · 100 关设计与可玩性验证',
    '',
    '100 关均在 5×5 棋盘上。每关的配额等于最少点水次数，验证时枚举每滴可以使用的全部朝向与点水目标，再复走参考解法。棋盘间查重包含旋转和镜像变换。',
    '',
    `逐关参考解法中，有 ${reorients} 关会在两滴之间再次换闸，有 ${multipleBends} 关的一条有效水花路径连续折过至少两道闸。${rescueExamples} 关列出了多 1 滴可补救的误点示例。`,
    '',
    '校验覆盖棋盘合法性、最低配额、参考解法与广告补水可达性。难度排序采用配额、闸数、有效首点配置、预充和换向次数。理解速度与挫败感留给真人试玩验证。',
    '',
    '## 瞄准与操作',
    '',
    '- 转动黄闸会显示一条入水示意。虚线直入阀心，转 90° 后沿箭头出水。每次转闸免费。',
    '- 打开「瞄准」再点水珠，可预览这滴水的实际路线。金色虚线会命中水珠，较淡的虚线会经过空位后消散；出了闸的线段带方向箭头。转闸后即时重算。',
    '- 按「确认点水」消耗 1 滴。普通模式可以直接点水。连锁先结算完，再判断过关或缺水。',
    '- 一次误点若多一滴仍有解，玩家可在水耗尽后选择模拟广告补一滴，原棋盘继续；每次开局最多一次。',
    '',
    '## 难度梯度',
    '',
    ...distribution,
    '',
    '棋盘从上到下为 1–5 行，从左到右为 1–5 列。`·` 是空格，`1–4` 是水位，`／` 与 `＼` 是开局闸向。',
  ];
  for (const stage of stages) {
    const review = reviewText(stage);
    if ((stage.id - 1) % 10 === 0) lines.push('', `## 第${stage.chapter + 1}章 · ${chapters[stage.chapter].name}`);
    lines.push('', `### 第${stage.id}关 · ${stage.name}`, '', `${stage.budget}滴 · ${gatePositions(stage).length}闸 · ${stage.drops.length}颗水珠`,
      '', '```text', ...boardLines(stage), '```', '', review.focus, '', ...review.steps.map((step, index) => `${index + 1}. ${step}`),
      '', `**可玩性校验。** ${review.check}`, '', review.mistake);
  }
  return `${lines.join('\n')}\n`;
}

function output(stages) {
  assert.equal(stages.length, 100);
  assert.equal(new Set(stages.map(equivalentKey)).size, 100);
  const data = {chapters: chapters.map(({name}) => ({name})), stages: stages.map(stage => ({
    id: stage.id, chapter: stage.chapter, name: stage.name, drops: stage.drops, gates: stage.gates, budget: stage.budget,
    ...playerTip(stage), review: reviewText(stage), hints: hintsFor(stage),
  }))};
  const marker = /(<script type="application\/json" id="level-data">)[\s\S]*?(<\/script>)/;
  assert(marker.test(html), 'Missing level-data in the prototype');
  fs.writeFileSync(prototype, html.replace(marker, (_, start, end) => `${start}\n  {"chapters":${JSON.stringify(data.chapters)},"stages":[\n    ${data.stages.map(stage => JSON.stringify(stage)).join(',\n    ')}\n  ]}\n  ${end}`), 'utf8');
  fs.writeFileSync(reportFile, makeReport(stages), 'utf8');
}

function readStages() {
  const block = html.match(/<script type="application\/json" id="level-data">([\s\S]*?)<\/script>/);
  assert(block);
  const {stages} = JSON.parse(block[1]);
  assert.equal(stages.length, 100);
  assert.equal(new Set(stages.map(equivalentKey)).size, 100);
  assert(stages.every((stage, index) => stage.id === index + 1));
  assert(stages.every((stage, index) => !index || stage.budget >= stages[index - 1].budget));
  return stages;
}

if (require.main === module) {
  const verifyOnly = process.argv.includes('--verify');
  const refresh = process.argv.includes('--refresh');
  const stages = verifyOnly || refresh ? readStages() : orderStages(generate());
  const audited = stages.map(saved => {
    const stage = refresh ? {...saved, name: names[saved.chapter][(saved.id - 1) % 10]} : saved;
    const planner = compilePlanner(stage);
    const review = analyze(stage, planner, false);
    const checked = {...stage, ...review};
    validate(checked, planner);
    if (verifyOnly) {
      assert.deepEqual(hintsFor(checked), stage.hints, `Level ${stage.id} replay differs from the saved route`);
      assert.deepEqual(reviewText(checked), stage.review, `Level ${stage.id} text differs from the verified route`);
    }
    return checked;
  });
  if (!verifyOnly) output(audited);
  else assert.equal(fs.readFileSync(reportFile, 'utf8'), makeReport(audited));
  console.log(`Verified ${audited.length} exact budgets and replayed all reference solutions.`);
}
