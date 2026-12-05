const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const screens = [...document.querySelectorAll('.screen')];
const boardElement = $('#board');
const canvas = $('#effects');
const context = canvas.getContext('2d');
const overlay = $('#overlay');
const panel = $('#panel');
const hintButton = $('#hint');
const aimButton = $('#aim');
const confirmButton = $('#confirm-shot');
const startButton = $('#start');
const previewButtons = [...document.querySelectorAll('[data-preview]')];
const storageKey = 'drop-garden-ui-v1';
const demoStars = [3, 3, 2, 3, 1, 3, 3, 2, 2, 3, 3];
const names = ['上', '右', '下', '左'];
const cells = [];
let profile = readProfile();
let screen = 'loading';
let dialog = null;
let previousFocus = null;
let demo = false;
let state;
let visual = null;
let geometry = null;
let frameRequest;
let introTimer;
let adClock;
let adReady = false;
let audio;

function readProfile() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  return {
    stars: stages.map((_, index) => [1, 2, 3].includes(saved?.stars?.[index]) ? saved.stars[index] : 0),
    sound: saved?.sound !== false,
    vibration: saved?.vibration !== false,
  };
}

function saveProfile() {
  try { localStorage.setItem(storageKey, JSON.stringify(profile)); } catch {}
}

function unlockedIndex(stars = profile.stars) {
  const next = stages.findIndex((_, index) => !stars[index]);
  return next < 0 ? stages.length - 1 : next;
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
}

function piece(level) {
  return `<span class="piece" data-level="${level}" aria-hidden="true"><b>${level}</b></span>`;
}

function starsMarkup(earned, extra = '') {
  const stars = Array.from({length: 3}, (_, index) => `<span class="star${index < earned ? ' earned' : ''}" aria-hidden="true"></span>`);
  return `<div class="rating ${extra}" aria-label="${earned} 星">${stars.join('')}</div>`;
}

function setPreview(key) {
  previewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.preview === key)));
}

function clearDialog(restoreFocus = false) {
  if (!dialog) return;
  clearInterval(adClock);
  adReady = false;
  dialog = null;
  overlay.hidden = true;
  screens.forEach(section => { section.inert = false; });
  if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({preventScroll: true});
  previousFocus = null;
}

function setScreen(next) {
  cancelAnimationFrame(frameRequest);
  clearTimeout(introTimer);
  clearDialog();
  screen = next;
  visual = null;
  geometry = null;
  screens.forEach(section => { section.hidden = section.id !== next; });
  setPreview(next);
}

function setLoading(percent) {
  $('#load-value').textContent = `${percent}%`;
  const track = $('.load-track');
  track.setAttribute('aria-valuenow', percent);
  track.style.setProperty('--loaded', `${percent}%`);
}

function launch() {
  setScreen('loading');
  const started = performance.now();
  function update(now) {
    const percent = Math.min(100, Math.round((now - started) / 9));
    setLoading(percent);
    if (percent === 100) introTimer = setTimeout(showMenu, 115);
    else frameRequest = requestAnimationFrame(update);
  }
  frameRequest = requestAnimationFrame(update);
}

function showMenu() {
  demo = false;
  setScreen('menu');
  startButton.disabled = false;
  startButton.classList.remove('is-burst');
  $('#orb-splash').replaceChildren();
  const label = profile.stars.some(Boolean) ? '继续游戏' : '开始游戏';
  $('#start-label').textContent = label;
  startButton.setAttribute('aria-label', label);
}

function startFromMenu() {
  if (screen !== 'menu' || startButton.disabled || dialog) return;
  startButton.disabled = true;
  startButton.classList.add('is-burst');
  const splash = $('#orb-splash');
  for (let i = 0; i < 14; i++) {
    const bead = document.createElement('i');
    const angle = (i / 14) * Math.PI * 2;
    const length = 95 + (i * 13 % 47);
    bead.style.setProperty('--dx', `${Math.cos(angle) * length}px`);
    bead.style.setProperty('--dy', `${Math.sin(angle) * length}px`);
    bead.style.setProperty('--r', `${4 + i * 7 % 8}px`);
    splash.append(bead);
  }
  feedback('burst');
  introTimer = setTimeout(() => startLevel(unlockedIndex()), motion.matches ? 0 : 405);
}

function showLevels(asDemo = demo) {
  demo = asDemo;
  setScreen('levels');
  const ratings = demo ? demoStars : profile.stars;
  const current = unlockedIndex(ratings);
  const completed = ratings.filter(Boolean).length;
  const total = ratings.reduce((sum, count) => sum + count, 0);
  $('#level-progress').textContent = `已通关 ${completed} / ${stages.length}`;
  $('#overall-stars').innerHTML = `<span class="star earned" aria-hidden="true"></span><span>${total}</span>`;
  $('#overall-stars').setAttribute('aria-label', `已获得 ${total} 颗星，查看评分规则`);
  const cards = stages.map((stage, index) => {
    const card = document.createElement('button');
    const locked = index > current;
    const rating = ratings[index] || 0;
    card.type = 'button';
    card.className = `level-card${index === current ? ' current' : ''}`;
    card.disabled = locked;
    card.setAttribute('aria-label', `第 ${stage.id} 关，${locked ? '未解锁' : rating ? `${rating} 星` : '已解锁'}`);
    if (index === current) card.setAttribute('aria-current', 'step');
    card.innerHTML = `<b>${stage.id}</b>${locked ? icon('lock') : starsMarkup(rating)}`;
    card.addEventListener('click', () => startLevel(index, demo));
    return card;
  });
  $('#level-grid').replaceChildren(...cards);
  const scroller = $('#level-scroll');
  scroller.scrollTop = Math.max(0, cards[current].offsetTop - scroller.clientHeight / 2);
}

function startLevel(index, asDemo = false) {
  if (!stages[index] || (!asDemo && index > unlockedIndex())) return;
  demo = asDemo;
  setScreen('game');
  const stage = stages[index];
  state = {index, stage, board: boardFor(stage), gates: {...stage.gates}, water: stage.budget, mode: 'playing',
    aiming: false, aimed: null, highlight: null, hintUsed: false, rescued: false, canRescue: false};
  $('#level-title').textContent = `第 ${stage.id} 关`;
  $('#level-title').title = stage.name;
  say(Object.keys(state.gates).length ? '点阀门改变水花方向' : '点 4 级水珠，发动连锁');
  renderBoard();
  renderControls();
  paint();
}

function say(text) { $('#game-prompt').textContent = text; }

function renderBoard(frame = null) {
  const board = frame?.board || state.board;
  const bursts = frame?.bursts || [];
  const hits = frame?.hits || [];
  cells.forEach((cell, index) => {
    const level = board[index];
    const turn = state.gates[index];
    const kind = turn !== undefined ? 'gate' : level ? 'drop' : 'empty';
    const key = `${kind}/${level}/${turn}`;
    if (cell.dataset.content !== key) {
      cell.dataset.content = key;
      cell.dataset.kind = kind;
      cell.innerHTML = kind === 'gate' ? `<span class="gate" data-turn="${turn}" aria-hidden="true"></span>` : level ? piece(level) : '';
      const label = kind === 'gate' ? `折水阀 ${turn ? '＼' : '／'}` : level ? `${level} 级水珠` : '空格';
      cell.setAttribute('aria-label', `第 ${Math.floor(index / size) + 1} 行第 ${index % size + 1} 列，${label}`);
    }
    cell.tabIndex = kind === 'empty' ? -1 : 0;
    cell.setAttribute('aria-disabled', String(state.mode !== 'playing' || kind === 'empty'));
    cell.classList.toggle('is-selected', state.highlight === index || state.aimed === index);
    cell.classList.toggle('is-burst', bursts.includes(index));
    cell.classList.toggle('is-hit', hits.includes(index));
  });
}

function renderControls() {
  const active = state.mode === 'playing';
  $('#water-left').textContent = state.water;
  boardElement.setAttribute('aria-busy', String(state.mode === 'animating'));
  $('#restart').disabled = $('#game-back').disabled = state.mode === 'animating';
  aimButton.disabled = hintButton.disabled = !active;
  aimButton.setAttribute('aria-pressed', String(active && state.aiming));
  hintButton.setAttribute('aria-pressed', String(visual?.kind === 'hint'));
  confirmButton.hidden = !active || state.aimed === null;
}

function neighbor(index, direction) {
  const [dy, dx] = directions[direction];
  const row = Math.floor(index / size) + dy;
  const col = index % size + dx;
  return row >= 0 && row < size && col >= 0 && col < size ? row * size + col : null;
}

function guideFor(gate) {
  const arrivals = new Set();
  state.board.forEach((level, target) => {
    if (level !== 4) return;
    const {firstTracks} = simulate(state.board, state.gates, target);
    for (const [from, to] of firstTracks) {
      if (to === gate) arrivals.add(directions.findIndex((_, dir) => neighbor(from, dir) === gate));
    }
  });
  const preference = [1, 2, 3, 0];
  const incoming = preference.find(dir => arrivals.has(dir)) ?? preference.find(dir => neighbor(gate, (dir + 2) % 4) !== null);
  const entry = (incoming + 2) % 4;
  const exit = reflected[state.gates[gate]][incoming];
  return {kind: 'gate', gate, entry, exit};
}

function aimAt(index) {
  const result = simulate(state.board, state.gates, index);
  state.aimed = index;
  state.highlight = null;
  visual = {kind: 'aim', result};
  say(result.exploded ? `预计爆开 ${result.exploded} 颗 · 确认后扣 1 滴` : `预计升至 ${result.board[index]} 级 · 确认后扣 1 滴`);
}

function interact(index) {
  if (screen !== 'game' || dialog || state.mode !== 'playing') return;
  if (index in state.gates) {
    state.gates[index] ^= 1;
    feedback('gate');
    if (state.aimed !== null) aimAt(state.aimed);
    else {
      visual = guideFor(index);
      state.highlight = index;
      say(`从${names[visual.entry]}进阀，向${names[visual.exit]}反弹`);
    }
  } else if (state.board[index]) {
    if (!state.aiming) return shoot(index);
    aimAt(index);
  } else return;
  renderBoard();
  renderControls();
  paint();
}

function toggleAim() {
  if (screen !== 'game' || state.mode !== 'playing' || dialog) return;
  state.aiming = !state.aiming;
  state.aimed = state.highlight = null;
  visual = null;
  say(state.aiming ? '选一颗水珠试射' : '瞄准已关闭');
  renderBoard();
  renderControls();
  paint();
}

function showHint() {
  if (screen !== 'game' || state.mode !== 'playing' || dialog) return;
  if (visual?.kind === 'hint') {
    visual = null;
    state.highlight = null;
    say('提示已收起');
  } else {
    const key = state.board.join('');
    const move = state.stage.hints.find(hint => hint.board === key && hint.left <= state.water) || findHint(state.board, state.gates, state.water);
    if (!move) return say('当前余水内无解，可以重开本关');
    state.hintUsed = true;
    state.aiming = false;
    state.aimed = null;
    const gate = Object.keys(move.gates).find(index => move.gates[index] !== state.gates[index]);
    state.highlight = gate === undefined ? move.target : Number(gate);
    visual = {kind: 'hint', result: gate === undefined ? simulate(state.board, state.gates, move.target) : null};
    say(gate === undefined ? '点高亮水珠 · 提示局最多 2 星' : '先转高亮的阀门 · 提示局最多 2 星');
  }
  renderBoard();
  renderControls();
  paint();
}

function measureBoard() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const scale = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  const centers = cells.map(cell => {
    const box = cell.getBoundingClientRect();
    return [box.left - rect.left + box.width / 2, box.top - rect.top + box.height / 2];
  });
  return {width: rect.width, height: rect.height, centers, cell: cells[0].getBoundingClientRect().width};
}

function guideLine(from, to, faint, arrow) {
  const [x, y] = from;
  const [endX, endY] = to;
  const angle = Math.atan2(endY - y, endX - x);
  const distance = Math.hypot(endX - x, endY - y);
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.strokeStyle = faint ? '#c2e9dc89' : '#ffe2a5';
  context.lineWidth = faint ? 1.3 : 2;
  context.setLineDash(faint ? [2, 5] : [5, 4]);
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(distance, 0);
  context.stroke();
  if (arrow) {
    const tip = distance * .73;
    context.setLineDash([]);
    context.beginPath();
    context.moveTo(tip - 4, -3.5);
    context.lineTo(tip, 0);
    context.lineTo(tip - 4, 3.5);
    context.stroke();
  }
  context.restore();
}

function paintGuide(guide, map) {
  const center = map.centers[guide.gate];
  const at = direction => {
    const next = neighbor(guide.gate, direction);
    if (next !== null) return center.map((value, axis) => value + (map.centers[next][axis] - value) * .85);
    const [dy, dx] = directions[direction];
    return [center[0] + dx * map.cell * .44, center[1] + dy * map.cell * .44];
  };
  guideLine(at(guide.entry), center, false, false);
  guideLine(center, at(guide.exit), false, true);
}

function paintAim(preview, map) {
  if (!preview.result) return;
  const {connections, firstTracks, frames} = preview.result;
  const all = preview.kind === 'hint' ? connections : frames.flatMap(frame => frame.rays);
  const key = ([from, to]) => from * size ** 2 + to;
  const hits = new Set(connections.map(key));
  const launch = new Set(firstTracks.map(key));
  const drawn = new Set();
  const tracks = all.slice().sort((a, b) => Number(hits.has(key(a))) - Number(hits.has(key(b))));
  for (const route of tracks) {
    const [from, to] = route;
    const id = key(route);
    if (drawn.has(id)) continue;
    drawn.add(id);
    const hit = hits.has(id);
    guideLine(map.centers[from], map.centers[to], !hit, from in state.gates && (hit || launch.has(id)));
  }
}

function drawFlight([x, y], [endX, endY], progress, alpha) {
  const at = value => [x + (endX - x) * value, y + (endY - y) * value];
  const tip = at(progress);
  const tail = at(Math.max(0, progress - .74));
  context.globalAlpha = alpha;
  context.lineCap = 'round';
  context.strokeStyle = '#73fff0';
  context.shadowColor = '#82fff1';
  context.shadowBlur = 11;
  context.lineWidth = 2.2;
  context.beginPath();
  context.moveTo(...tail);
  context.lineTo(...tip);
  context.stroke();
  context.shadowBlur = 4;
  context.fillStyle = '#f5fff2';
  context.beginPath();
  context.arc(...tip, 2.5, 0, Math.PI * 2);
  context.fill();
}

function drawRipple([x, y], age, cell, index) {
  if (age >= 1) return;
  context.globalAlpha = (1 - age) * .7;
  context.shadowBlur = 9;
  context.shadowColor = '#9bf6e3';
  context.strokeStyle = '#d8ffec';
  context.lineWidth = 1.7 - age * .8;
  context.beginPath();
  context.arc(x, y, 4 + age * cell * .49, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = '#c3fff0';
  for (let n = 0; n < 7; n++) {
    const angle = n / 7 * Math.PI * 2 + index;
    const reach = (7 + age * cell * .51) * (1 - (n % 3) * .12);
    context.beginPath();
    context.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 1.9 - age, 0, Math.PI * 2);
    context.fill();
  }
}

function paintShot(shot, map) {
  const {frames, step, elapsed} = shot;
  const cursor = Math.min(Math.floor(elapsed / step), frames.length - 1);
  context.save();
  for (let i = Math.max(0, cursor - 5); i <= cursor; i++) {
    const since = elapsed - i * step;
    const progress = Math.min(1, since / step);
    const alpha = Math.max(0, 1 - Math.max(0, since - step) / 130);
    if (alpha) for (const [from, to] of frames[i].rays) drawFlight(map.centers[from], map.centers[to], progress, alpha);
    for (const target of frames[i].bursts) drawRipple(map.centers[target], since / 240, map.cell, target);
  }
  context.restore();
}

function paint() {
  if (screen !== 'game') return;
  geometry ||= measureBoard();
  if (!geometry) return;
  context.clearRect(0, 0, geometry.width, geometry.height);
  canvas.classList.toggle('gate-guide', visual?.kind === 'gate');
  if (visual?.kind === 'gate') paintGuide(visual, geometry);
  else if (visual?.kind === 'aim' || visual?.kind === 'hint') paintAim(visual, geometry);
  else if (visual?.kind === 'shot') paintShot(visual, geometry);
}

function shoot(index) {
  if (state.mode !== 'playing' || !state.board[index]) return;
  const result = simulate(state.board, state.gates, index);
  state.water--;
  state.aimed = state.highlight = null;
  state.mode = 'animating';
  const step = Math.max(27, Math.min(64, 1460 / result.frames.length));
  visual = {kind: 'shot', frames: result.frames, step, elapsed: 0};
  feedback(result.exploded ? 'burst' : 'fill');
  renderControls();
  if (motion.matches) return finishTurn(result);
  const started = performance.now();
  let shown = -1;
  function advance(now) {
    const elapsed = Math.max(0, now - started);
    if (elapsed > result.frames.length * step + 170) return finishTurn(result);
    visual.elapsed = elapsed;
    const index = Math.min(Math.floor(elapsed / step), result.frames.length - 1);
    if (index !== shown) {
      renderBoard(result.frames[index]);
      shown = index;
    }
    paint();
    frameRequest = requestAnimationFrame(advance);
  }
  frameRequest = requestAnimationFrame(advance);
}

function finishTurn(result) {
  state.board = result.board;
  visual = null;
  if (!state.board.some(Boolean)) {
    state.mode = 'won';
    const earned = state.rescued ? 1 : state.hintUsed ? 2 : 3;
    if (!demo) {
      profile.stars[state.index] = Math.max(earned, profile.stars[state.index]);
      saveProfile();
    }
    showWin(earned);
    feedback('win');
  } else if (!state.water) {
    state.mode = 'lost';
    state.canRescue = !state.rescued && !!findHint(state.board, state.gates, 1);
    showLoss();
  } else {
    state.mode = 'playing';
    say(result.exploded > 1 ? `连锁 ${result.exploded} 颗` : result.exploded ? '爆开 1 颗' : '水位 +1');
  }
  renderBoard();
  renderControls();
  paint();
}

function showPanel(kind, markup) {
  if (!dialog) previousFocus = document.activeElement;
  clearInterval(adClock);
  adReady = false;
  dialog = kind;
  overlay.hidden = false;
  screens.forEach(section => { section.inert = true; });
  panel.innerHTML = markup;
  setPreview(kind);
  panel.focus({preventScroll: true});
}

function showWin(earned) {
  const reward = ['补水后通关', '使用提示 · 配额内通关', '配额内独立通关'][earned - 1];
  const last = state.index === stages.length - 1;
  const best = !demo && profile.stars[state.index] > earned ? ` · 历史最高 ${profile.stars[state.index]} 星` : '';
  showPanel('win', `<div class="panel-kicker">第 ${state.stage.id} 关</div><h2 id="panel-title">清空棋盘</h2>${starsMarkup(earned, 'result-stars')}<p>${reward}${best}</p>
    <div class="panel-actions"><button class="button" data-action="retry">再玩一次</button><button class="button primary" data-action="${last ? 'levels' : 'next'}">${last ? '返回关卡' : '下一关'}</button></div>`);
}

function showLoss() {
  const left = state.board.filter(Boolean).length;
  showPanel('lose', `<div class="failure-mark">${icon('drop')}</div><h2 id="panel-title">${state.canRescue ? '差 1 滴就能通关' : '水滴用完了'}</h2>
    <p>棋盘还剩 ${left} 颗水珠。${state.canRescue ? '补水可从这里继续。' : '重开后试试另一条水路。'}</p>
    <div class="panel-actions${state.canRescue ? '' : ' single'}"><button class="button ${state.canRescue ? '' : 'primary'}" data-action="retry">重开本关</button>${state.canRescue ? `<button class="button reward" data-action="ad">${icon('play')}补 1 滴</button>` : ''}</div>
    ${state.canRescue ? '<p>自愿观看激励视频 · 本局限一次</p>' : ''}<button class="text-action" data-action="levels">返回关卡</button>`);
}

function showAd(readyForPreview = false) {
  if (state.mode !== 'lost' || !state.canRescue) return;
  showPanel('ad', `<button class="panel-close" data-action="skip-ad" aria-label="关闭广告">${icon('close')}</button><h2 id="panel-title">激励视频</h2>
    <div class="ad-view"><span class="piece" data-level="4" aria-hidden="true"></span><strong>广告位演示</strong></div>
    <div class="ad-progress" aria-hidden="true"><i></i></div><p id="ad-caption" aria-live="polite">看完可补 1 滴水</p>
    <div class="panel-actions single"><button class="button reward" data-action="claim" id="ad-claim" disabled>领取 1 滴</button></div>`);
  const length = 3300;
  const start = performance.now() - (readyForPreview ? length : 0);
  function drawProgress() {
    const elapsed = Math.min(length, performance.now() - start);
    $('.ad-progress').style.setProperty('--watched', `${elapsed / length * 100}%`);
    adReady = elapsed >= length;
    $('#ad-claim').disabled = !adReady;
    $('#ad-caption').textContent = adReady ? '播放完成 · 领取后回到原棋盘' : `看完可补 1 滴水 · ${Math.ceil((length - elapsed) / 1000)} 秒`;
    if (adReady) clearInterval(adClock);
  }
  adClock = setInterval(drawProgress, 125);
  drawProgress();
}

function claimWater() {
  if (dialog !== 'ad' || !adReady || !state.canRescue || state.rescued) return;
  clearDialog();
  setPreview('game');
  state.water = 1;
  state.mode = 'playing';
  state.canRescue = false;
  state.rescued = true;
  say('已补 1 滴水');
  feedback('fill');
  renderBoard();
  renderControls();
  paint();
  (state.aiming ? aimButton : hintButton).focus({preventScroll: true});
}

function showSettings() {
  const row = (label, key, symbol) => `<div class="setting-row">${icon(symbol)}<span>${label}</span><button class="switch-hit" data-action="${key}" role="switch" aria-label="${label}" aria-checked="${profile[key]}"><span class="switch" aria-hidden="true"></span></button></div>`;
  showPanel('settings', `<h2 id="panel-title">设置</h2><div class="settings-list">${row('游戏音效', 'sound', 'sound')}${row('震动反馈', 'vibration', 'vibrate')}</div>
    <div class="panel-actions single"><button class="button primary" data-action="close-settings">完成</button></div>`);
}

function showRating() {
  const rows = ['配额内独立通关', '使用提示，配额内通关', '补水后通关'];
  showPanel('rating', `<h2 id="panel-title">关卡评分</h2><div class="scoring-list">${rows.map((label, index) => `<div class="scoring-row">${starsMarkup(3 - index)}<span>${label}</span></div>`).join('')}</div>
    <p>瞄准不扣星。每关保留历史最高评分。</p><div class="panel-actions single"><button class="button primary" data-action="close-rating">完成</button></div>`);
}

function feedback(type) {
  if (demo) return;
  if (profile.vibration && typeof navigator.vibrate === 'function') {
    if (type === 'burst') navigator.vibrate(12);
    if (type === 'win') navigator.vibrate([12, 32, 17]);
  }
  if (!profile.sound || !globalThis.AudioContext) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    const frequencies = {gate: [405], fill: [520, 780], burst: [190, 470], win: [522, 659, 784]}[type];
    frequencies.forEach((frequency, index) => {
      const start = audio.currentTime + index * .055;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.setValueAtTime(frequency, start);
      tone.frequency.exponentialRampToValueAtTime(frequency * 1.18, start + .13);
      gain.gain.setValueAtTime(.001, start);
      gain.gain.exponentialRampToValueAtTime(.061, start + .017);
      gain.gain.exponentialRampToValueAtTime(.001, start + .175);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .18);
    });
  } catch {}
}

function demoLoss() {
  startLevel(10, true);
  const point = 10;
  state.board = simulate(state.board, state.gates, point, false).board;
  state.water = 0;
  state.mode = 'lost';
  state.canRescue = !!findHint(state.board, state.gates, 1);
  renderBoard();
  renderControls();
}

function preview(key) {
  if (key === 'loading') {
    setScreen('loading');
    setLoading(68);
  } else if (key === 'menu' || key === 'settings') {
    showMenu();
    if (key === 'settings') showSettings();
  } else if (key === 'levels') showLevels(true);
  else if (key === 'game') startLevel(70, true);
  else if (key === 'win') {
    startLevel(70, true);
    state.board.fill(0);
    state.water = 0;
    state.mode = 'won';
    renderBoard();
    renderControls();
    showWin(3);
  } else {
    demoLoss();
    if (key === 'ad') showAd(true);
    else showLoss();
  }
}

for (let index = 0; index < size ** 2; index++) {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.style.setProperty('--phase', `${(index * 17 % 37) * -.1}s`);
  cell.addEventListener('click', () => interact(index));
  boardElement.insertBefore(cell, canvas);
  cells.push(cell);
}

startButton.addEventListener('click', startFromMenu);
$('#levels-back').addEventListener('click', showMenu);
$('#overall-stars').addEventListener('click', showRating);
$('#game-back').addEventListener('click', () => showLevels());
$('#restart').addEventListener('click', () => startLevel(state.index, demo));
$('#settings').addEventListener('click', showSettings);
aimButton.addEventListener('click', toggleAim);
hintButton.addEventListener('click', showHint);
confirmButton.addEventListener('click', () => { if (state.aimed !== null && !dialog) shoot(state.aimed); });
previewButtons.forEach(button => button.addEventListener('click', () => preview(button.dataset.preview)));

panel.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  switch (button.dataset.action) {
    case 'retry': startLevel(state.index, demo); break;
    case 'next': startLevel(state.index + 1, demo); break;
    case 'levels': showLevels(); break;
    case 'ad': showAd(); break;
    case 'skip-ad': showLoss(); break;
    case 'claim': claimWater(); break;
    case 'close-settings': clearDialog(true); setPreview('menu'); break;
    case 'close-rating': clearDialog(true); setPreview('levels'); break;
    case 'sound':
    case 'vibration': {
      const key = button.dataset.action;
      profile[key] = !profile[key];
      button.setAttribute('aria-checked', String(profile[key]));
      saveProfile();
      if (key === 'sound' && profile.sound) feedback('gate');
      if (key === 'vibration' && profile.vibration) navigator.vibrate?.(12);
      break;
    }
  }
});

document.addEventListener('keydown', event => {
  if (!dialog) return;
  if (event.key === 'Escape') {
    if (dialog === 'ad') showLoss();
    else if (dialog === 'settings' || dialog === 'rating') { clearDialog(true); setPreview(screen); }
  } else if (event.key === 'Tab') {
    const buttons = [...panel.querySelectorAll('button:not(:disabled)')];
    if (!buttons.length) return;
    const focused = document.activeElement;
    if ((event.shiftKey && (focused === buttons[0] || focused === panel)) || (!event.shiftKey && focused === buttons.at(-1))) {
      event.preventDefault();
      (event.shiftKey ? buttons.at(-1) : buttons[0]).focus();
    }
  }
});

new ResizeObserver(() => { geometry = null; paint(); }).observe(boardElement);
launch();
