const messages = {
    zh: { game: '祖玛探险竖屏对局演示', level: '关卡', score: '分数', progress: '进度',
        pause: '暂停', resume: '继续播放', menu: '菜单', loaded: '当前球', next: '下一颗',
        swap: '换球', demo: '滚动演示', replay: '重新演示', speed: '播放速度', back: '返回对局' },
    en: { game: 'Zuma Adventure portrait gameplay preview', level: 'Level', score: 'Score', progress: 'Progress',
        pause: 'Pause', resume: 'Resume playback', menu: 'Menu', loaded: 'Loaded', next: 'Next',
        swap: 'Swap', demo: 'Rolling preview', replay: 'Restart preview', speed: 'Playback speed', back: 'Back to board' },
};

const language = (navigator.languages || [navigator.language])
    .map(value => value.toLowerCase().split(/[-_]/)[0])
    .find(value => value in messages) || 'en';
const words = messages[language];
document.documentElement.lang = language === 'zh' ? 'zh-Hans' : language;
document.title = words.game;
document.querySelectorAll('[data-label]').forEach(element => {
    element.setAttribute('aria-label', words[element.dataset.label]);
});
document.querySelectorAll('[data-text]').forEach(element => {
    element.textContent = words[element.dataset.text];
});

const game = document.getElementById('game');
const board = document.getElementById('board');
const hud = document.getElementById('hud');
const dock = document.getElementById('dock');
const launcher = document.getElementById('launcher');
const progress = document.getElementById('progress');
const pause = document.getElementById('pause');
const options = document.getElementById('options');
const loaded = document.getElementById('loaded');
const next = document.getElementById('next');

const route = buildTrack();
const trench = document.getElementById('trench');
const earth = new Image();
earth.src = 'artwork/soil-clay.png';
paintTrench(trench, route);
earth.decode().then(() => paintTrench(trench, route, earth), () => {});
const crystals = createCrystalField(
    document.getElementById('crystals'),
    document.getElementById('crystal-fallback'),
);

const colors = [0, 4, 4, 2, 3, 3, 0, 0, 2, 2, 3, 4, 4, 0, 2, 2, 3, 0, 0, 4, 3, 3, 2, 4, 0, 3];
const spacing = 35.3;
const lap = route.length + colors.length * spacing;
const startingHead = 1250;
const still = matchMedia('(prefers-reduced-motion: reduce)');
let paused = still.matches;
let speed = 1;
let elapsed = 0;
let requestedFrame = 0;
let previousFrame = null;
let lastProgress = -1;
let currentWidth = 0;

function draw() {
    const head = (startingHead + elapsed * 106) % lap;
    const balls = [];
    for (let index = colors.length - 1; index >= 0; index--) {
        const distance = (head - index * spacing + lap) % lap;
        if (distance > route.length) continue;
        const pose = route.sample(distance);
        if (pose.x < -BALL_RADIUS || pose.x > BOARD_WIDTH + BALL_RADIUS) continue;
        balls.push({ ...pose, color: colors[index], phase: distance / BALL_RADIUS });
    }

    const aim = 155 + Math.sin(elapsed * .85) * 9;
    const angle = aim * Math.PI / 180;
    launcher.style.transform = `translate(-50%, -50%) rotate(${aim}deg)`;
    balls.push({ x: 258 - 37 * Math.sin(angle), y: 403 + 37 * Math.cos(angle),
        roll: [0, 0, 0, 1], color: Number(loaded.dataset.gem), phase: 0 });
    crystals.draw(balls);

    const fraction = Math.min(1, head / route.length);
    progress.style.setProperty('--fill', fraction.toFixed(4));
    const percent = Math.round(fraction * 100);
    if (percent !== lastProgress) {
        progress.setAttribute('aria-valuenow', percent);
        lastProgress = percent;
    }
}

function sizeBoard() {
    const top = hud.offsetTop + hud.offsetHeight;
    const bottom = dock.offsetTop;
    const scale = Math.min(game.clientWidth / 425, Math.max(1, bottom - top) / 744);
    const width = scale * BOARD_WIDTH;
    board.style.setProperty('--board-width', width + 'px');
    board.style.setProperty('--board-top', (top + bottom) / 2 + 'px');
    if (Math.abs(currentWidth - width) > .1) {
        currentWidth = width;
        crystals.resize(width);
    }
    draw();
}

function shouldPlay() {
    return !paused && !options.open && !document.hidden;
}

function frame(timestamp) {
    requestedFrame = 0;
    if (!shouldPlay()) return;
    if (previousFrame !== null) elapsed += Math.min(40, timestamp - previousFrame) * .001 * speed;
    previousFrame = timestamp;
    draw();
    requestedFrame = requestAnimationFrame(frame);
}

function syncPlayback() {
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', words[paused ? 'resume' : 'pause']);
    if (shouldPlay()) {
        if (!requestedFrame) requestedFrame = requestAnimationFrame(frame);
    } else {
        cancelAnimationFrame(requestedFrame);
        requestedFrame = 0;
        previousFrame = null;
    }
}

pause.addEventListener('click', () => {
    paused = !paused;
    syncPlayback();
});
document.getElementById('menu').addEventListener('click', () => {
    options.showModal();
    syncPlayback();
});
document.getElementById('swap').addEventListener('click', () => {
    [loaded.dataset.gem, next.dataset.gem] = [next.dataset.gem, loaded.dataset.gem];
    draw();
});
document.getElementById('replay').addEventListener('click', () => {
    elapsed = 0;
    paused = false;
    options.close();
    draw();
});
options.addEventListener('change', event => { speed = Number(event.target.value); });
options.addEventListener('close', syncPlayback);
document.addEventListener('visibilitychange', syncPlayback);
still.addEventListener('change', () => {
    paused = still.matches;
    syncPlayback();
});

const resize = new ResizeObserver(sizeBoard);
for (const element of [game, hud, dock]) resize.observe(element);
sizeBoard();
syncPlayback();
