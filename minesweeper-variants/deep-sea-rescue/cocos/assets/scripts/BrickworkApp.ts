import {
    _decorator, BlockInputEvents, Canvas, Color, Component, EventTouch, Graphics, Label, Mask, Node,
    ParticleSystem2D, ScrollView, Sprite, SpriteFrame, Texture2D, Tween, UIOpacity, UITransform, Vec2, Vec3,
    resources, screen, sys, tween, view,
} from 'cc';
import { Cell, CircuitGame, Guidance, ScanResult } from './CircuitGame';
import { systemText } from './GameText';
import { hasRewardedAds, showRewardedAd, vibrateFault } from './WechatPlatform';

const { ccclass, property } = _decorator;
const W = 390;
const H = 844;
const LONG_PRESS_SECONDS = .44;
const MODAL_MAX_WIDTH_PX = 520;
const MODAL_MARGIN_PX = 20;
const GOLD = '#f5d18c';
const TEXT = '#f6e5c4';
const LINE = '#88654a';
type Icon = 'home' | 'grid' | 'help' | 'reset' | 'close' | 'bolt' | 'bulb' | 'lock' | 'video' | 'star' | 'check';
type Point = [number, number];
type AmbientLight = { node: Node; setOpacity: (opacity: number) => void };
type BoardAction = { index: number; kind: Exclude<ScanResult, 'none'> | 'flag' };
type TutorialGesture = {
    node: Node;
    hand: Node;
    ring: Graphics;
    hold: boolean;
    elapsed: number;
    pressedAt: number | null;
};
type StartupHost = typeof globalThis & {
    reportBrickworkStartup?: (progress: number) => void;
    finishBrickworkStartup?: () => void;
    brickworkStartupHeat?: number;
};
const LEVEL_GRID = { columns: 5, stride: 70, cell: 62, width: 346, height: 648 };
const LEVEL_COLORS = {
    current: ['#6b4d2d', '#ffd080'],
    cleared: ['#3d553e', '#82855e'],
    locked: ['#352821', '#69543b'],
    open: ['#503929', '#69543b'],
};
type LevelTile = {
    node: Node;
    face: Graphics;
    label: Label;
    lock?: Node;
    stars: Node[];
    level: number;
    appearance?: keyof typeof LEVEL_COLORS;
};
const color = (hex: string) => Color.fromHEX(new Color(), hex);

@ccclass('BrickworkApp')
export class BrickworkApp extends Component {
    @property({ tooltip: '微信激励视频广告位 ID。留空时可试用本地回退演示。' })
    adUnitId = '';

    private game!: CircuitGame;
    private root!: Node;
    private overlay: Node | null = null;
    private viewId = 0;
    private clock = 0;
    private tiles = 0;
    private cord: Graphics | null = null;
    private prompt: Node | null = null;
    private cameraIcon: Node | null = null;
    private tutorialTarget: Node | null = null;
    private tutorialPanel: Node | null = null;
    private tutorialGesture: TutorialGesture | null = null;
    private pulling: { id: number; x: number; y: number; moved: boolean } | null = null;
    private pull = 0;
    private lampLit = false;
    private adPending = false;
    private art = new Map<string, SpriteFrame>();
    private lightFrame: SpriteFrame | null = null;
    private readonly textForSystem = systemText();
    private readonly pageBackdrop = sys.isBrowser && document.documentElement.hasAttribute('data-brickwork-backdrop');

    async start(): Promise<void> {
        this.game = new CircuitGame(sys.localStorage);
        this.root = this.box(this.node, 'Brickwork UI', 0, 0, W, H);
        if (this.pageBackdrop) {
            const camera = this.getComponent(Canvas)?.cameraComponent;
            if (camera) camera.clearColor = new Color(0, 0, 0, 0);
        }
        const host = globalThis as StartupHost;
        const loading = host.finishBrickworkStartup ? null : this.makeStartupLight(host.brickworkStartupHeat ?? .12);
        delete host.brickworkStartupHeat;
        const assets = ['lamp-off', 'lamp-on', 'ember', 'flame'];
        if (!this.pageBackdrop) assets.push('wall');
        let loaded = 0;
        host.reportBrickworkStartup?.(.32);
        await Promise.all(assets.map(name => new Promise<void>(resolve => {
            resources.load('art/' + name + '/spriteFrame', SpriteFrame, (error, asset) => {
                if (!error && asset) this.art.set(name, asset);
                loaded++;
                host.reportBrickworkStartup?.(.32 + .60 * loaded / assets.length);
                resolve();
            });
        })));
        if (!this.isValid) return;
        loading?.removeFromParent();
        this.showHome();
        if (loading) {
            this.root.addChild(loading);
            const fade = loading.addComponent(UIOpacity);
            tween(fade).to(.24, { opacity: 0 }, { easing: 'quadOut' }).call(() => loading.destroy()).start();
        }
        host.finishBrickworkStartup?.();
    }

    private makeStartupLight(heat: number): Node {
        const loading = this.viewportPanel('Startup filament', '#211916');
        loading.addComponent(BlockInputEvents);
        const atmosphere = this.ambientLight(loading, 'Filament light', [0, 57], '#ee7d2d');
        atmosphere.setOpacity(24 + heat * 56);

        const metal = this.box(loading, 'Copper supports', 0, 57, 160, 130).addComponent(Graphics);
        this.stroke(metal, [[-55, 0], [-28, -44], [-20, -66]], '#765032', 2);
        this.stroke(metal, [[55, 0], [28, -44], [20, -66]], '#765032', 2);
        const coil: Point[] = [[-55, 0], [-38, 0], [-29, 12], [-17, -12], [-6, 12], [6, -12], [17, 12], [29, -12], [38, 0], [55, 0]];
        this.stroke(metal, coil, '#664632', 4);
        for (const x of [-13, 0, 13]) {
            metal.circle(x, -112, 2.15);
            metal.fillColor = color(x === 0 ? '#cc945e' : '#a4744c');
            metal.fill();
        }
        const hot = this.box(loading, 'Glowing filament', 0, 57, 160, 65);
        const glow = hot.addComponent(Graphics);
        this.stroke(glow, coil, '#e294443c', 17);
        this.stroke(glow, coil, '#ffaf6488', 8);
        this.stroke(glow, coil, '#ffe9ad', 4);
        const opacity = hot.addComponent(UIOpacity);
        opacity.opacity = Math.round(255 * heat);
        tween(opacity).to(.55, { opacity: 255 }, { easing: 'sineOut' }).start();
        return loading;
    }

    onDestroy(): void {
        const texture = this.lightFrame?.texture;
        this.lightFrame?.destroy();
        texture?.destroy();
    }

    update(delta: number): void {
        this.clock += delta;
        if (this.cord?.isValid) this.paintCord();
        if (this.tutorialTarget?.isValid) {
            this.tutorialTarget.getComponent(UIOpacity)!.opacity = 202 + 49 * Math.sin(this.clock * 4.1);
        }
        if (this.tutorialGesture) this.paintTutorialGesture(this.tutorialGesture, delta);
        if (this.cameraIcon?.isValid) {
            const beat = this.clock % 1.7;
            this.cameraIcon.angle = beat < .62 ? Math.sin(beat * 31) * 24 * (1 - beat / .62) : 0;
        }
    }

    private resetView(): void {
        this.viewId++;
        this.overlay = null;
        this.cord = null;
        this.prompt = null;
        this.cameraIcon = null;
        this.tutorialTarget = null;
        this.tutorialPanel = null;
        this.tutorialGesture = null;
        for (const child of [...this.root.children]) {
            child.removeFromParent();
            child.destroy();
        }
        if (!this.pageBackdrop) {
            this.viewportPanel('Game background', '#332820');
            const wall = this.sprite(this.root, 'wall', 0, 0, W, H);
            if (wall) this.trackViewport(wall, (width, height) => {
                const scale = Math.max(width / W, height / H);
                wall.setScale(scale, scale);
            });
        }
    }

    private showHome(): void {
        this.resetView();
        this.lampLit = false;
        this.pulling = null;
        this.pull = 0;
        const home = this.box(this.root, 'Home layout', 0, 0, W, H);
        this.trackSafeViewport(home, (width, height) => {
            const scale = Math.min(width / W, height / 760);
            home.setScale(scale, scale);
        });
        const bloom = this.ambientLight(home, 'Home bulb light', [0, 127], '#f6ad61');
        bloom.setOpacity(0);
        this.sprite(home, 'lamp-off', 0, 0, W, H);
        const light = this.illuminatedGlass(home);
        const lightOpacity = light?.addComponent(UIOpacity);
        if (lightOpacity) lightOpacity.opacity = 0;
        this.cord = this.box(home, 'Pull cord', 0, -39, 1, 1).addComponent(Graphics);
        this.prompt = this.text(home, this.textForSystem.start, 50, -167, 108, 24, 13, '#ead4ab');
        const promptOpacity = this.prompt.addComponent(UIOpacity);
        const target = this.box(home, 'Pull switch', 0, 0, W, H);
        const transform = target.getComponent(UITransform)!;
        const position = (event: EventTouch) => {
            const at = event.getUILocation();
            return transform.convertToNodeSpaceAR(new Vec3(at.x, at.y, 0));
        };
        target.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
            if (this.lampLit || this.pulling) return;
            const at = position(event);
            if (Math.abs(at.x) > 117 || at.y > -38 || at.y < -207) return;
            const id = event.getID();
            if (id === null) return;
            this.pulling = { id, x: at.x, y: at.y, moved: false };
        });
        target.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
            const from = this.pulling;
            if (!from || from.id !== event.getID()) return;
            const at = position(event);
            const dx = at.x - from.x, dy = from.y - at.y;
            if (Math.hypot(dx, dy) > 12) from.moved = true;
            this.pull = Math.min(60, Math.max(0, dy));
        });
        target.on(Node.EventType.TOUCH_CANCEL, (event: EventTouch) => {
            if (this.pulling?.id === event.getID()) {
                this.pulling = null;
                this.pull = 0;
            }
        });
        target.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            const from = this.pulling;
            if (!from || from.id !== event.getID() || this.lampLit) return;
            const at = position(event);
            const dx = at.x - from.x, dy = from.y - at.y;
            this.pulling = null;
            this.pull = 0;
            if ((from.moved || Math.hypot(dx, dy) > 12) && (dy < 26 || dy < Math.abs(dx))) return;
            this.lampLit = true;
            const view = this.viewId;
            this.pull = 48;
            const recoil = { length: this.pull };
            tween(recoil).to(.47, { length: 27 }, { easing: 'quadOut', onUpdate: () => {
                if (view === this.viewId) this.pull = recoil.length;
            } }).start();
            if (lightOpacity) tween(lightOpacity).to(.48, { opacity: 255 }, { easing: 'sineOut' }).start();
            const brightness = { opacity: 0 };
            const spread = () => bloom.setOpacity(brightness.opacity);
            tween(brightness).to(.33, { opacity: 132 }, { easing: 'sineOut', onUpdate: spread })
                .to(.43, { opacity: 103 }, { easing: 'sineInOut', onUpdate: spread }).start();
            tween(promptOpacity).to(.19, { opacity: 0 }).start();
            this.scheduleOnce(() => {
                if (view !== this.viewId) return;
                this.game.resume();
                this.showGame();
            }, .87);
        });
    }

    private illuminatedGlass(parent: Node): Node | null {
        const silhouette = this.art.get('lamp-off');
        if (!silhouette) return null;
        const glass = this.box(parent, 'Bulb silhouette', 0, 0, W, H);
        const mask = glass.addComponent(Mask);
        mask.type = Mask.Type.SPRITE_STENCIL;
        const stencil = glass.getComponent(Sprite)!;
        stencil.sizeMode = Sprite.SizeMode.CUSTOM;
        stencil.trim = false;
        mask.spriteFrame = silhouette;
        mask.alphaThreshold = .045;
        return this.sprite(glass, 'lamp-on', 0, 0, W, H);
    }

    private paintCord(): void {
        const g = this.cord!;
        g.clear();
        const sway = this.pulling || this.lampLit ? 0 : Math.sin(this.clock * 1.73) * 31;
        const reach = 118 + this.pull - Math.abs(sway) * .13;
        g.strokeColor = color('#d5b182');
        g.lineWidth = 1.45;
        g.moveTo(0, 0);
        g.bezierCurveTo(0, -38, sway * .55, -reach * .71, sway, -reach);
        g.stroke();
        this.rect(g, sway - 6.3, -reach - 28, 12.6, 29, '#ae8959', '#d5b182', 5.7);
        this.stroke(g, [[sway - 2.6, -reach - 6], [sway - 3.2, -reach - 22]], '#e6c99b', .8);
        if (this.prompt?.isValid) {
            this.prompt.setPosition(sway + 50, -39 - reach - 10);
            this.prompt.angle = -sway * .18;
        }
    }

    private showGame(action?: BoardAction): void {
        this.resetView();
        const impact = action?.kind === 'fault';
        const animate = action?.kind === 'lit';
        const tapped = action?.kind === 'safe' || action?.kind === 'lit' ? action.index : undefined;
        const copy = this.textForSystem;
        const stage = this.box(this.root, 'Game layout', 0, 0, 0, 0);
        const toolbar = this.toolbar(stage, copy.level(this.game.level + 1), 'grid', () => this.showLevels(), 'help', () => this.showHelp());
        const ended = this.game.phase !== 'playing';
        const footer = this.box(stage, 'Game controls', 0, 0, 0, 0);
        const offset = ended ? 56 : 28;
        this.iconButton(footer, 'home', -offset, 0, () => this.showHome());
        if (ended) this.iconButton(footer, 'star', 0, 0, () => this.showResult());
        const restart = this.iconButton(footer, 'reset', offset, 0, () => {
            this.game.restart();
            this.showGame();
        });
        restart.name = 'Restart control';
        this.tiles = Math.floor(Math.min((W - 48) / this.game.width, (H * .56) / this.game.height));
        const boardWidth = this.tiles * this.game.width + 12;
        const boardHeight = this.tiles * this.game.height + 12;
        const board = this.panel(stage, 0, 0, boardWidth, boardHeight, '#251d18', LINE, 15);
        board.name = 'Circuit board';
        const guidance = this.game.tutorial();
        this.game.cells.forEach((cell, index) => {
            if (cell.kind === 'wall') return;
            const [x, y] = this.at(index);
            const node = this.box(board, 'Brick ' + (index + 1), x, y, this.tiles, this.tiles);
            const face = this.box(node, 'Brick face', 0, 0, this.tiles, this.tiles);
            this.tile(face, cell, index, guidance, action?.kind === 'flag' && action.index === index);
            if (index === tapped) this.bounceBrick(face);
            if (!ended && cell.kind === 'brick' && !cell.open) {
                this.press(node, () => this.tapBrick(index), () => {
                    if (this.game.flag(index)) this.showGame(cell.marked ? { index, kind: 'flag' } : undefined);
                    else this.nudgeTutorial();
                }, face, guidance?.index === index ? pressed => this.setTutorialContact(pressed) : undefined);
            }
        });
        const tutorial = guidance ? this.showTutorial(stage, guidance) : null;
        this.trackSafeViewport(stage, (viewportWidth, viewportHeight) => {
            const split = viewportWidth / viewportHeight >= 1.3;
            const scale = split ? viewportHeight / 500 : Math.min(viewportWidth / W, viewportHeight / 700);
            const width = viewportWidth / scale;
            const height = viewportHeight / scale;
            const padding = Math.min(24, width * .04);
            const railWidth = split ? Math.min(390, width * .36) : width - padding * 2;
            const railX = split ? -width / 2 + padding + railWidth / 2 : 0;
            stage.setScale(scale, scale);
            toolbar(railX, height / 2 - 37, railWidth);

            const top = split ? height / 2 - padding : height / 2 - (tutorial ? 191 : 82);
            const bottom = split ? -height / 2 + padding : -height / 2 + 84;
            const left = split ? -width / 2 + railWidth + 2 * padding : -width / 2 + padding;
            const right = width / 2 - padding;
            const boardScale = Math.min((right - left) / boardWidth, (top - bottom) / boardHeight);
            const halfBoard = boardHeight * boardScale / 2;
            const spareHeight = Math.max(0, top - bottom - 2 * halfBoard);
            const boardY = tutorial && !split ? top - halfBoard - spareHeight * .34 : (top + bottom) / 2;
            board.setPosition((left + right) / 2, boardY);
            board.setScale(boardScale, boardScale);
            tutorial?.(railX, split ? 7 : height / 2 - 130 - spareHeight * .23, railWidth);
            const footerY = split ? -height / 2 + 43 : Math.max(-height / 2 + 43, boardY - halfBoard - 48);
            footer.setPosition(railX, footerY);
        });
        const lit = this.game.phase === 'lit';
        const wires = lit ? this.box(board, 'Circuit', 0, 0, 0, 0).addComponent(Graphics) : null;
        const goal = this.at(this.game.bulb);
        const source = this.at(this.game.source);
        const bulb = this.icon(board, 'bulb', ...goal, this.tiles * .68, lit && !animate ? '#fff1ad' : GOLD);
        const power = this.panel(board, ...source, this.tiles * .55, this.tiles * .55, '#345d44', '#8aac83', this.tiles * .29);
        this.icon(power, 'bolt', 0, 0, this.tiles * .32, '#d6efbe');
        if (guidance) this.showTutorialGesture(board, guidance);
        if (lit && !animate) this.litHalo(board, goal, bulb);
        const draw = (progress: number) => {
            if (!wires) return;
            wires.clear();
            const points = this.game.route.map(index => this.at(index));
            if (points.length < 2) return;
            if (progress < 1) {
                const segments = progress * (points.length - 1);
                const index = Math.floor(segments);
                const start = points[index], end = points[index + 1];
                points.splice(index + 1, points.length, [
                    start[0] + (end[0] - start[0]) * (segments - index),
                    start[1] + (end[1] - start[1]) * (segments - index),
                ]);
            }
            this.stroke(wires, points, '#b976366f', 11);
            this.stroke(wires, points, '#e3aa5aab', 6.5);
            this.stroke(wires, points, '#fff0ad', 3);
        };
        draw(animate ? 0 : 1);
        if (tapped !== undefined) this.knockImpact(board, this.at(tapped));
        if (impact && this.game.tripped !== null) {
            this.fire(board, this.at(this.game.tripped));
            this.afterBoard(1.06, () => this.showResult());
        } else if (animate) {
            const progress = { time: 0 };
            const snapshot = this.viewId;
            tween(progress).to(.64, { time: 1 }, { onUpdate: () => {
                if (snapshot === this.viewId && wires?.isValid) draw(progress.time);
            } }).call(() => {
                if (snapshot !== this.viewId) return;
                this.showGame();
                this.afterBoard(.20, () => this.showResult());
            }).start();
        }
    }

    private afterBoard(seconds: number, callback: () => void): void {
        const version = this.viewId;
        this.scheduleOnce(() => { if (version === this.viewId) callback(); }, seconds);
    }

    private tapBrick(index: number): void {
        const result = this.game.scan(index);
        if (result === 'none') {
            this.nudgeTutorial();
            return;
        }
        if (result === 'fault') vibrateFault();
        this.showGame({ index, kind: result });
    }

    private at(index: number): Point {
        return [
            (index % this.game.width - (this.game.width - 1) / 2) * this.tiles,
            ((this.game.height - 1) / 2 - Math.floor(index / this.game.width)) * this.tiles,
        ];
    }

    private tile(node: Node, cell: Cell, index: number, guidance: Guidance | null, placedFlag: boolean): void {
        const size = this.tiles - 4, half = size / 2;
        const g = node.addComponent(Graphics);
        const guide = index === guidance?.index;
        const lit = this.game.phase === 'lit';
        if (cell.kind === 'source' || cell.kind === 'bulb') {
            const source = cell.kind === 'source';
            const active = !source && lit;
            this.rect(g, -half, -half, size, size, source ? '#273b2e' : active ? '#573d26' : '#3c3024', source ? '#89a983' : active ? '#edbc74' : '#80613e', 8);
            return;
        }
        const hazard = cell.fault && (lit || cell.open);
        if (hazard) {
            const burning = index === this.game.tripped;
            this.rect(g, -half, -half, size, size, burning ? '#743925' : '#503027', '#ad6949', 8);
            this.icon(node, 'bolt', 0, 0, size * .39, burning ? '#ffd191' : '#ffab88');
            if (lit && (cell.open || cell.marked || this.game.score().opened === this.game.score().safeTotal)) {
                this.icon(node, 'check', half * .63, -half * .65, size * .22, '#c7dcaa');
            }
        } else if (cell.open) {
            this.rect(g, -half, -half, size, size, '#30251d', '#6d5039', 8);
            this.stroke(g, [[-half + 6, half - 3], [half - 6, half - 3]], '#201710', 1.5);
            if (cell.clue) this.text(node, String(cell.clue), half - 11, half - 12, 18, 20, Math.max(12, size * .32),
                ['#d7ddb5', GOLD, '#f3a984'][Math.min(cell.clue, 3) - 1], true);
        } else if (this.game.phase === 'playing' || cell.marked) {
            this.rect(g, -half, -half, size, size, '#73422b', '#603720', 8);
            this.rect(g, -half, -half + 4, size, size - 4, '#b97852', '#e1aa80', 8);
            this.stroke(g, [[-half + 7, half - 3], [half - 7, half - 3]], '#f2cfaa', 1.1);
            if (cell.marked && lit) {
                this.icon(node, 'close', 0, 0, size * .43, '#ffab88');
            } else if (cell.marked) {
                const flag = this.flagMarker(node, size * .64, false);
                if (placedFlag) this.plantFlag(flag, size);
            } else if (guide && guidance?.mark) {
                this.flagMarker(node, size * .51, true);
            }
        } else {
            this.rect(g, -half, -half, size, size, '#423329', '#74573d', 8);
        }
        if (guide) {
            const rim = this.box(node, 'Tutorial target', 0, 0, size, size);
            this.rect(rim.addComponent(Graphics), -half, -half, size, size, null, '#ffe090', 8, 2.8);
            rim.addComponent(UIOpacity);
            this.tutorialTarget = rim;
        } else if (index === guidance?.clue) {
            this.rect(g, -half + 1, -half + 1, size - 2, size - 2, null, '#c4ac724f', 8, 1.4);
        }
    }

    private flagMarker(parent: Node, size: number, preview: boolean): Node {
        const unit = size / 24;
        const flag = this.box(parent, preview ? 'Flag preview' : 'Brick flag', -7 * unit, -10.4 * unit, size, size);
        const g = flag.addComponent(Graphics);
        const outline = preview ? '#ffe4b7ad' : '#583021';
        this.stroke(g, [[0, 0], [0, 20.5 * unit]], preview ? outline : '#543021', 4.1 * unit);
        if (!preview) this.stroke(g, [[0, .4 * unit], [0, 20.5 * unit]], '#fff1cb', 2.15 * unit);
        g.circle(0, 21 * unit, 2.1 * unit);
        g.fillColor = color(preview ? outline : '#ffde9f');
        g.fill();

        g.strokeColor = color(outline);
        g.lineJoin = Graphics.LineJoin.ROUND;
        g.lineWidth = (preview ? 1.35 : 1.55) * unit;
        g.moveTo(.5 * unit, 18.3 * unit);
        g.bezierCurveTo(6 * unit, 22 * unit, 11 * unit, 15.6 * unit, 17.5 * unit, 18.6 * unit);
        g.lineTo(14.4 * unit, 13.4 * unit);
        g.lineTo(17.3 * unit, 9.7 * unit);
        g.bezierCurveTo(10.8 * unit, 6.8 * unit, 5.5 * unit, 13 * unit, .5 * unit, 9.5 * unit);
        g.close();
        if (!preview) {
            g.fillColor = color('#ffd488');
            g.fill();
        }
        g.stroke();
        if (!preview) {
            g.strokeColor = color('#fff3cf');
            g.lineWidth = .95 * unit;
            g.moveTo(3.2 * unit, 17.55 * unit);
            g.quadraticCurveTo(5.3 * unit, 18.5 * unit, 8.2 * unit, 17.45 * unit);
            g.stroke();
        }
        return flag;
    }

    private plantFlag(flag: Node, brickSize: number): void {
        const rest = flag.position.clone();
        flag.setPosition(rest.x, rest.y + brickSize * .24);
        flag.setScale(.8, .8);
        flag.angle = -16;
        tween(flag)
            .to(.13, { position: rest, angle: 7, scale: new Vec3(1.05, .94, 1) }, { easing: 'quadIn' })
            .to(.085, { angle: -4, scale: new Vec3(.98, 1.04, 1) }, { easing: 'quadOut' })
            .to(.15, { angle: 0, scale: new Vec3(1, 1, 1) }, { easing: 'sineOut' })
            .start();
    }

    private litHalo(board: Node, at: Point, bulb: Node): void {
        const glow = this.ambientLight(board, 'Circuit bulb light', at, '#fbc97a');
        glow.setOpacity(88);
        glow.node.setSiblingIndex(bulb.getSiblingIndex());
    }

    private ambientLight(parent: Node, name: string, at: Point, tint: string): AmbientLight {
        const node = this.box(parent, name, ...at, 0, 0);
        if (this.pageBackdrop) {
            const layer = document.createElement('div');
            layer.className = 'brickwork-ambient-light';
            document.getElementById('GameDiv')!.before(layer);
            const stops = [0, .12, .24, .38, .55, .76, 1].map(distance => {
                const alpha = Math.round(255 * this.lightFalloff(distance * distance)).toString(16).padStart(2, '0');
                return `${tint}${alpha} ${distance * 100}%`;
            }).join(', ');
            this.trackViewport(node, (width, height) => {
                const bulb = node.worldPosition;
                const center = this.root.worldPosition;
                const x = 50 + 100 * (bulb.x - center.x) / width;
                const y = 50 - 100 * (bulb.y - center.y) / height;
                layer.style.backgroundImage = `radial-gradient(circle farthest-corner at ${x}% ${y}%, ${stops})`;
            });
            node.once(Node.EventType.NODE_DESTROYED, () => layer.remove());
            return { node, setOpacity: opacity => { layer.style.opacity = String(opacity / 255); } };
        }

        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = this.lightFrame ??= this.createLightFrame();
        sprite.color = color(tint);
        const fade = node.addComponent(UIOpacity);
        const transform = node.getComponent(UITransform)!;
        this.trackViewport(node, (width, height) => {
            // Fit the light texture beyond the farthest screen corner from the bulb.
            const bulb = node.worldPosition;
            const center = this.root.worldPosition;
            const reach = Math.hypot(width / 2 + Math.abs(bulb.x - center.x), height / 2 + Math.abs(bulb.y - center.y));
            const diameter = 2 * Math.ceil(reach);
            transform.setContentSize(diameter / node.worldScale.x, diameter / node.worldScale.y);
        });
        return { node, setOpacity: opacity => { fade.opacity = Math.round(opacity); } };
    }

    private lightFalloff(distanceSquared: number): number {
        return .62 * Math.exp(-18 * distanceSquared) + .38 * Math.exp(-2.2 * distanceSquared);
    }

    private createLightFrame(): SpriteFrame {
        const size = 256;
        const pixels = new Uint8Array(size * size * 4).fill(255);
        for (let row = 0; row < size; row++) {
            const y = 2 * (row + .5) / size - 1;
            for (let column = 0; column < size; column++) {
                const x = 2 * (column + .5) / size - 1;
                const distance = x * x + y * y;
                pixels[(row * size + column) * 4 + 3] = Math.round(255 * this.lightFalloff(distance));
            }
        }
        const texture = new Texture2D();
        texture.reset({ width: size, height: size, format: Texture2D.PixelFormat.RGBA8888 });
        texture.uploadData(pixels);
        const frame = new SpriteFrame();
        frame.texture = texture;
        frame.packable = false;
        return frame;
    }

    private bounceBrick(face: Node): void {
        face.setScale(.9, .9);
        tween(face).to(.13, { scale: new Vec3(1.055, 1.055, 1) }, { easing: 'quadOut' })
            .to(.15, { scale: new Vec3(1, 1, 1) }, { easing: 'sineOut' }).start();
    }

    private knockImpact(board: Node, at: Point): void {
        this.pulseRing(board, at, this.tiles * .48, '#f4c286', .36);
        this.flecks(board, at, 9, this.tiles * .78, ['#f2cf96', '#dca275', '#ac6a46'], .46);
    }

    private fire(board: Node, at: Point): void {
        const ember = this.art.get('ember');
        if (!ember) return;
        const heat = this.sprite(board, 'ember', at[0], at[1] + 5, this.tiles * 2.55, this.tiles * 2.55);
        if (heat) {
            heat.getComponent(Sprite)!.color = color('#ff893e');
            const fade = heat.addComponent(UIOpacity);
            fade.opacity = 166;
            heat.setScale(.55, .55);
            tween(heat).to(.30, { scale: new Vec3(1.22, 1.22, 1) }, { easing: 'quadOut' }).start();
            tween(fade).to(.85, { opacity: 0 }, { easing: 'sineIn' }).call(() => heat.destroy()).start();
        }
        this.pulseRing(board, at, this.tiles * .82, '#ffad6b', .45);
        this.flecks(board, at, 16, this.tiles * 1.48, ['#fff0be', '#ffbf67', '#f2793e'], .55);
        const tremor = new Vec3(0, 0, 0);
        tween(board).to(.045, { position: new Vec3(-3, 1, 0) }).to(.052, { position: new Vec3(3, -1, 0) })
            .to(.062, { position: new Vec3(-1.5, 0, 0) }).to(.09, { position: tremor }).start();
        for (const sparks of [false, true]) {
            const effect = this.box(board, sparks ? 'Sparks' : 'Fire', at[0], at[1] - this.tiles * .26, 12, 12);
            const particles = effect.addComponent(ParticleSystem2D);
            particles.custom = true;
            particles.spriteFrame = sparks ? ember : this.art.get('flame') ?? ember;
            particles.totalParticles = sparks ? 31 : 84;
            particles.emissionRate = sparks ? 44 : 105;
            particles.duration = sparks ? .62 : 1.17;
            particles.life = sparks ? .68 : .52;
            particles.lifeVar = .15;
            particles.angle = 90;
            particles.angleVar = sparks ? 43 : 18;
            particles.speed = sparks ? 118 : 95;
            particles.speedVar = sparks ? 32 : 19;
            particles.gravity = new Vec2(0, sparks ? -30 : 12);
            particles.tangentialAccel = 0;
            particles.posVar = new Vec2(sparks ? 7 : 9, 2);
            particles.startSize = sparks ? 6 : 25;
            particles.startSizeVar = sparks ? 3 : 8;
            particles.endSize = sparks ? 1 : 5;
            particles.startSpinVar = sparks ? 0 : 19;
            particles.startColor = color(sparks ? '#fff2b2ff' : '#ffb164f5');
            particles.startColorVar = new Color(0, 30, 20, 0);
            particles.endColor = color('#ee3e1400');
            particles.resetSystem();
        }
    }

    private pulseRing(parent: Node, at: Point, radius: number, tint: string, duration: number): void {
        this.animateGraphic(parent, 'Impact ring', at, duration, (g, time) => {
            const ink = color(tint);
            ink.a = 230 * (1 - time) ** 2;
            g.strokeColor = ink;
            g.lineWidth = 2.9 * (1 - time) + .6;
            g.circle(0, 0, Math.max(2, radius * (.37 + .88 * time)));
            g.stroke();
        });
    }

    private flecks(parent: Node, at: Point, count: number, distance: number, palette: string[], duration: number): void {
        const pieces = Array.from({ length: count }, (_, i) => {
            const angle = i * Math.PI * 2 / count + Math.random() * .25;
            const reach = distance * (.52 + Math.random() * .43);
            return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, size: 1.4 + Math.random() * 2.6, tint: palette[i % palette.length] };
        });
        this.animateGraphic(parent, 'Scattered sparks', at, duration, (g, time) => {
            const travel = 1 - (1 - time) ** 2;
            for (const piece of pieces) {
                const x = piece.dx * travel, y = piece.dy * travel - 19 * time ** 2;
                const radius = piece.size * (1 - time * .74);
                const ink = color(piece.tint);
                ink.a = Math.round(248 * (1 - time));
                g.fillColor = ink;
                g.moveTo(x, y + radius * 1.6); g.lineTo(x + radius, y);
                g.lineTo(x, y - radius); g.lineTo(x - radius, y);
                g.close(); g.fill();
            }
        });
    }

    private animateGraphic(parent: Node, name: string, at: Point, duration: number, draw: (g: Graphics, time: number) => void): void {
        const node = this.box(parent, name, ...at, 0, 0);
        const g = node.addComponent(Graphics);
        const progress = { time: 0 };
        draw(g, 0);
        tween(progress).to(duration, { time: 1 }, { onUpdate: () => {
            if (!node.isValid || !node.activeInHierarchy) return;
            g.clear();
            draw(g, progress.time);
        } }).call(() => { if (node.isValid) node.destroy(); }).start();
    }

    private showTutorial(parent: Node, guide: Guidance): (x: number, y: number, width: number) => void {
        const copy = this.textForSystem;
        const step = guide.step!;
        const card = this.box(parent, 'Tutorial instructions', 0, 0, 0, 96);
        this.tutorialPanel = card;
        const face = card.addComponent(Graphics);
        const title = [copy.countClues, copy.markDanger, copy.completeCircuit][step - 1];
        const heading = this.text(card, title, -28, 26, 0, 24, 16, '#ffdc94', true);
        const progress = this.text(card, copy.tutorialProgress(step), 0, 26, 44, 24, 14, GOLD, true);
        const message = !guide.mark && this.game.cells[guide.index].marked ? copy.clearFlag : copy[guide.text];
        const detail = this.text(card, message, 0, -13, 0, 54, 15, TEXT);
        return (x, y, width) => {
            card.setPosition(x, y);
            card.getComponent(UITransform)!.width = width;
            heading.getComponent(UITransform)!.width = width - 92;
            progress.setPosition(width / 2 - 35, 26);
            detail.getComponent(UITransform)!.width = width - 32;
            face.clear();
            this.rect(face, -width / 2, -48, width, 96, '#483224', '#a1774d', 12);
        };
    }

    private showTutorialGesture(board: Node, guide: Guidance): void {
        const [x, y] = this.at(guide.index);
        const node = this.box(board, 'Tutorial touch cue', x + this.tiles * .18, y - this.tiles * .14, 0, 0);
        const ring = this.box(node, 'Tutorial touch ring', 0, 0, 0, 0).addComponent(Graphics);
        const hand = this.box(node, 'Tutorial hand', 0, 0, 0, 0);
        hand.angle = 29;
        const g = hand.addComponent(Graphics);
        g.moveTo(-3.7, -19);
        g.lineTo(-3.7, -4.0);
        g.bezierCurveTo(-3.7, 1.05, 4, 1.05, 4, -4.0);
        g.lineTo(4, -15.8);
        g.bezierCurveTo(5.6, -13.5, 9.8, -13.7, 11.2, -17.8);
        g.bezierCurveTo(13.3, -16.1, 16.6, -17.1, 17.8, -20.4);
        g.bezierCurveTo(21.3, -18.8, 24.7, -22.3, 24.3, -25.5);
        g.bezierCurveTo(24, -31.2, 21, -33.7, 20.5, -38.2);
        g.quadraticCurveTo(15.7, -41, 4, -39);
        g.bezierCurveTo(3.3, -35, -1.3, -30.5, -5.5, -25.5);
        g.bezierCurveTo(-9.8, -20.5, -7.0, -17.7, -3.7, -19);
        g.close();
        g.fillColor = color('#fffdf8');
        g.fill();
        g.strokeColor = color('#553521');
        g.lineWidth = 1.9;
        g.lineJoin = Graphics.LineJoin.ROUND;
        g.stroke();
        g.moveTo(-1.1, -15.9);
        g.lineTo(-1.1, -4.2);
        g.quadraticCurveTo(-1.1, -2.6, .7, -2.2);
        g.strokeColor = color('#ffffff');
        g.lineCap = Graphics.LineCap.ROUND;
        g.lineWidth = 1.35;
        g.stroke();
        g.moveTo(5.5, -34.2);
        g.quadraticCurveTo(13.4, -36.5, 19.6, -33.4);
        g.strokeColor = color('#c5af9a');
        g.lineWidth = 1.55;
        g.stroke();

        const gesture: TutorialGesture = {
            node, hand, ring, hold: !!guide.mark || this.game.cells[guide.index].marked,
            elapsed: 0, pressedAt: null,
        };
        this.tutorialGesture = gesture;
        this.paintTutorialGesture(gesture, 0);
    }

    private setTutorialContact(pressed: boolean): void {
        const gesture = this.tutorialGesture;
        if (!gesture) return;
        gesture.pressedAt = pressed ? this.clock : null;
        if (!pressed) gesture.elapsed = 0;
    }

    private paintTutorialGesture(gesture: TutorialGesture, delta: number): void {
        const { node, hand, ring, hold, pressedAt } = gesture;
        node.active = !this.overlay;
        if (!node.active) return;

        const contact = .46;
        const duration = hold ? LONG_PRESS_SECONDS : .13;
        gesture.elapsed += delta;
        const beat = gesture.elapsed % (hold ? 1.85 : 1.55);
        const ease = (start: number, end: number) => {
            const t = Math.max(0, Math.min(1, (beat - start) / (end - start)));
            return t * t * (3 - 2 * t);
        };
        const reach = ease(.10, contact) * (1 - ease(contact + duration, contact + duration + .27));
        hand.active = pressedAt === null;
        hand.setPosition(14 * (1 - reach), -13 * (1 - reach));
        hand.setScale(1 - .07 * reach, 1 - .07 * reach);

        const time = pressedAt === null ? beat - contact : this.clock - pressedAt;
        const visible = time >= 0 && (hold ? pressedAt !== null || time < duration + .09 : time < .32);
        ring.node.active = visible;
        if (!visible) return;
        ring.clear();
        if (hold) {
            const progress = Math.min(1, time / LONG_PRESS_SECONDS);
            ring.strokeColor = color('#5c3b28b5');
            ring.lineWidth = 3.6;
            ring.circle(0, 0, 11);
            ring.stroke();
            if (progress > 0) {
                ring.strokeColor = color('#fff0b7');
                ring.lineWidth = 2.4;
                ring.lineCap = Graphics.LineCap.ROUND;
                ring.arc(0, 0, 11, Math.PI / 2, Math.PI / 2 - Math.PI * 2 * progress, false);
                ring.stroke();
            }
        } else {
            const progress = time / .32;
            const ink = color('#fff1bb');
            ink.a = Math.round(228 * (1 - progress));
            ring.strokeColor = ink;
            ring.lineWidth = 2.1;
            ring.circle(0, 0, 6 + 11 * progress);
            ring.stroke();
        }
    }

    private nudgeTutorial(): void {
        const panel = this.tutorialPanel;
        if (!panel) return;
        Tween.stopAllByTarget(panel);
        tween(panel).to(.07, { scale: new Vec3(.984, .984, 1) })
            .to(.13, { scale: new Vec3(1, 1, 1) }, { easing: 'quadOut' }).start();
    }

    private showLevels(): void {
        this.resetView();
        const copy = this.textForSystem;
        const stage = this.box(this.root, 'Levels layout', 0, 0, 0, 0);
        const toolbar = this.toolbar(stage, copy.levels, 'home', () => this.showHome(), 'close', () => this.showGame());
        const summary = this.panel(stage, 0, 0, 342, 44, '#50382a', LINE, 11);
        this.text(summary, copy.cleared(this.game.stars.size, this.game.count), -86, 0, 144, 32, 13, TEXT);
        this.icon(summary, 'star', 119, 0, 14, GOLD);
        const stars = Array.from(this.game.stars.values()).reduce((a, b) => a + b, 0);
        this.text(summary, String(stars), 142, 0, 31, 29, 13, GOLD, true);
        const { columns, stride, cell, width, height } = LEVEL_GRID;
        const body = this.box(stage, 'Level scroll', 0, 0, width, height);
        this.trackSafeViewport(stage, (viewportWidth, viewportHeight) => {
            const scale = Math.min(viewportWidth / (width + 32), viewportHeight / (height + 144));
            const viewHeight = viewportHeight / scale;
            stage.setScale(scale, scale);
            toolbar(0, viewHeight / 2 - 34, width);
            summary.setPosition(0, viewHeight / 2 - 86);
            body.setPosition(0, viewHeight / 2 - 116 - height / 2);
        });
        body.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        const scroll = body.addComponent(ScrollView);
        scroll.horizontal = false;
        const rowCount = Math.ceil(this.game.count / columns);
        const total = rowCount * stride;
        const currentRow = Math.floor(this.game.level / columns);
        const initialOffset = currentRow > 7 ? Math.min(Math.max(total - height, 0), (currentRow - 3) * stride) : 0;
        const top = (height - total) / 2;
        const content = this.box(body, 'All levels', 0, top + initialOffset, width, total);
        const contentTransform = content.getComponent(UITransform)!;
        scroll.content = content;
        // Reuse rows in place, leaving one above and one below the visible range.
        const poolRows = Math.min(rowCount, Math.ceil(height / stride) + 2);
        const pool = Array.from({ length: poolRows * columns }, () => this.makeLevelTile(content));
        let firstRow = -1;
        const middle = (columns - 1) / 2;
        const refresh = () => {
            const scrollOffset = content.position.y - top;
            const nextRow = Math.min(rowCount - poolRows, Math.max(0, Math.floor(scrollOffset / stride) - 1));
            if (nextRow === firstRow) return;
            firstRow = nextRow;
            const start = firstRow * columns;
            for (let level = start; level < start + pool.length; level++) {
                const tile = pool[level % pool.length];
                if (level >= this.game.count) {
                    tile.level = -1;
                    tile.node.active = false;
                } else if (tile.level !== level) {
                    tile.node.setPosition((level % columns - middle) * stride, total / 2 - (Math.floor(level / columns) + .5) * stride);
                    this.bindLevelTile(tile, level);
                }
            }
        };
        refresh();
        content.on(Node.EventType.TRANSFORM_CHANGED, refresh);
        this.press(content, event => {
            const touch = event.getUILocation();
            const point = contentTransform.convertToNodeSpaceAR(new Vec3(touch.x, touch.y, 0));
            const x = point.x + middle * stride;
            const y = total / 2 - stride / 2 - point.y;
            const column = Math.round(x / stride);
            const row = Math.round(y / stride);
            if (column < 0 || column >= columns || row < 0 ||
                Math.abs(x - column * stride) > cell / 2 || Math.abs(y - row * stride) > cell / 2) return;
            const level = row * columns + column;
            if (!this.game.validLevel(level) || level > this.game.unlockedThrough) return;
            this.game.openLevel(level);
            this.showGame();
        });
    }

    private makeLevelTile(content: Node): LevelTile {
        const node = this.box(content, 'Level tile', 0, 0, LEVEL_GRID.cell, LEVEL_GRID.cell);
        const face = node.addComponent(Graphics);
        const label = this.text(node, '', 0, 0, 58, 30, 16, TEXT, true).getComponent(Label)!;
        label.overflow = Label.Overflow.CLAMP;
        label.cacheMode = Label.CacheMode.CHAR;
        return { node, face, label, stars: [], level: -1 };
    }

    private bindLevelTile(tile: LevelTile, level: number): void {
        const locked = level > this.game.unlockedThrough;
        const stars = this.game.stars.get(level) ?? 0;
        const appearance = level === this.game.level ? 'current' : stars ? 'cleared' : locked ? 'locked' : 'open';
        if (appearance !== tile.appearance) {
            const [fill, edge] = LEVEL_COLORS[appearance];
            const size = LEVEL_GRID.cell;
            tile.face.clear();
            this.rect(tile.face, -size / 2, -size / 2, size, size, fill, edge, 9);
            tile.label.color = color(locked ? '#b79c83' : TEXT);
            tile.appearance = appearance;
        }
        tile.level = level;
        tile.label.string = String(level + 1);
        tile.label.node.setPosition(0, stars ? 5 : 0);
        if (locked && !tile.lock) tile.lock = this.icon(tile.node, 'lock', 21, 21, 14, '#d1ab83');
        if (tile.lock) tile.lock.active = locked;
        for (let i = tile.stars.length; i < stars; i++) tile.stars.push(this.icon(tile.node, 'star', 0, -14, 10, GOLD));
        for (const [i, icon] of tile.stars.entries()) {
            icon.active = i < stars;
            if (icon.active) icon.setPosition((i - (stars - 1) / 2) * 12, -14);
        }
        tile.node.active = true;
    }

    private showResult(message = ''): void {
        if (this.game.phase === 'playing') return;
        const copy = this.textForSystem;
        const won = this.game.phase === 'lit';
        const score = this.game.score();
        const card = this.modal(316, won ? 315 : 274, () => this.closeModal());
        const eyebrow = won && this.game.level === 0 ? copy.tutorialDone : copy.level(this.game.level + 1);
        this.text(card, eyebrow, 0, won ? 122 : 103, 250, 26, 13, '#e8c799');
        this.text(card, won ? copy.lit : copy.fault, 0, won ? 85 : 68, 270, 40, 26, won ? TEXT : '#ffd0b1', true);
        if (won) this.rewardStars(card, score.stars);
        const statsY = won ? -12 : 19;
        this.resultStat(card, -69, statsY, copy.opened, score.opened + ' / ' + score.safeTotal);
        this.resultStat(card, 69, statsY, won ? copy.shorts : copy.marked, won ? score.found + ' / ' + score.faultTotal : String(this.game.cells.filter(cell => cell.marked).length));
        if (message) this.text(card, message, 0, -23, 282, 26, 12, '#ffbc98');
        const action = this.action(card, won ? (this.game.level === this.game.count - 1 ? copy.fromStart : copy.next) : copy.rewind, won ? -70 : -51, true, () => {
            if (won) { this.game.next(); this.showGame(); }
            else this.reward();
        }, !won);
        if (!won) this.cameraIcon = this.icon(action, 'video', -92, 0, 31, '#49311e');
        this.action(card, copy.replay, won ? -123 : -104, false, () => {
            this.game.restart();
            this.showGame();
        });
    }

    private rewardStars(card: Node, earned: number): void {
        const y = 37;
        for (let i = 0; i < 3; i++) {
            const x = (i - 1) * 51, size = i === 1 ? 43 : 35;
            this.icon(card, 'star', x, y, size, '#76553d');
            if (i >= earned) continue;
            this.scheduleOnce(() => {
                if (!card.isValid || card.parent !== this.overlay) return;
                const at: Point = [x, y];
                const glow = this.sprite(card, 'ember', x, y, size * 2.15, size * 2.15);
                if (glow) {
                    glow.getComponent(Sprite)!.color = color('#ffc16b');
                    const light = glow.addComponent(UIOpacity);
                    light.opacity = 0;
                    tween(light).to(.16, { opacity: 148 }, { easing: 'quadOut' })
                        .to(.47, { opacity: 53 }, { easing: 'sineOut' }).start();
                }
                const star = this.icon(card, 'star', x, y, size, '#ffdf88');
                star.name = 'Awarded star ' + (i + 1);
                star.angle = -26;
                star.setScale(.15, .15);
                tween(star).to(.21, { scale: new Vec3(1.31, 1.31, 1), angle: 7 }, { easing: 'cubicOut' })
                    .to(.22, { scale: new Vec3(1, 1, 1), angle: 0 }, { easing: 'sineOut' }).start();
                this.pulseRing(card, at, size * .97, '#ffefb3', .50);
                this.flecks(card, at, 13, size * 1.22, ['#fff4c0', '#ffc567', '#f5a15a'], .63);
                if (i === 2) this.flecks(card, [0, y + 5], 17, 118, ['#ffe9a9', '#ffc66c', '#ed9054', '#fff3df'], .87);
            }, .24 + i * .31);
        }
    }

    private resultStat(card: Node, x: number, y: number, label: string, value: string): void {
        const group = this.panel(card, x, y, 126, 47, '#392a20', '#785b3d', 8);
        this.text(group, label, 0, 9, 116, 17, 11, '#ddbf99');
        this.text(group, value, 0, -8, 116, 22, 15, GOLD, true);
    }

    private async reward(): Promise<void> {
        if (this.adPending || this.game.phase !== 'fault') return;
        const unit = this.adUnitId.trim();
        if (!hasRewardedAds(unit)) { this.previewReward(); return; }
        this.adPending = true;
        this.closeModal();
        const view = this.viewId;
        try {
            const finished = await showRewardedAd(unit);
            if (view !== this.viewId) return;
            if (finished && this.game.undoFault()) this.showGame();
            else this.showResult();
        } catch {
            if (view === this.viewId) this.showResult(this.textForSystem.adError);
        } finally {
            this.adPending = false;
        }
    }

    private previewReward(): void {
        const copy = this.textForSystem;
        const card = this.modal(320, 258);
        this.text(card, copy.adPreview, -69, 96, 146, 30, 17, TEXT, true);
        this.iconButton(card, 'close', 123, 96, () => this.showResult());
        const poster = this.panel(card, 0, 4, 288, 140, '#2b201a', LINE, 11);
        const source = this.icon(poster, 'bolt', -106, -36, 25, '#c3e4aa');
        const bulb = this.icon(poster, 'bulb', 106, 29, 40, '#c3a37a');
        const line = this.box(poster, 'Moving current', 0, 0, 0, 0).addComponent(Graphics);
        const points: Point[] = [[-106, -36], [-42, -36], [-42, 4], [30, 4], [30, 29], [106, 29]];
        const meter = this.panel(card, 0, -82, 282, 5, '#392b22', undefined, 2.5);
        const bar = this.box(meter, 'Playback progress', 0, 0, 282, 5).addComponent(Graphics);
        const textNode = this.text(card, copy.adFinish, 0, -103, 275, 25, 13, '#e6c9a4');
        const progress = { time: 0 };
        tween(progress).to(4.5, { time: 1 }, { onUpdate: () => {
            if (!card.isValid || card.parent !== this.overlay) return;
            line.clear();
            this.stroke(line, points, '#765137', 2);
            const p = Math.min(4.999, progress.time * 6.3);
            const n = Math.floor(p), a = points[n], b = points[n + 1], t = p - n;
            this.stroke(line, [...points.slice(0, n + 1), [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]], GOLD, 3.4);
            source.setSiblingIndex(poster.children.length - 1);
            bulb.setSiblingIndex(poster.children.length - 1);
            bar.clear();
            this.rect(bar, -141, -2.5, 282 * progress.time, 5, GOLD, null, 2.5);
            if (progress.time > .8) textNode.getComponent(Label)!.string = copy.lit;
        } }).call(() => {
            if (card.isValid && card.parent === this.overlay && this.game.undoFault()) this.showGame();
        }).start();
    }

    private showHelp(): void {
        const copy = this.textForSystem;
        const guidance = this.game.guidance();
        const card = this.modal(318, 316, () => this.closeModal());
        this.text(card, guidance ? copy.tutorialHelp : copy.help, 0, 118, 280, 38, 23, TEXT, true);
        this.text(card, guidance ? copy[guidance.text] : copy.rules, 0, 21, 266, 130, 17, TEXT);
        this.action(card, copy.gotIt, -116, true, () => this.closeModal());
    }

    private modal(width: number, height: number, backdrop?: () => void): Node {
        this.closeModal();
        const shade = this.viewportPanel('Modal backdrop', '#15100dd3');
        shade.addComponent(BlockInputEvents);
        this.overlay = shade;
        const card = this.panel(shade, 0, 0, width, height, '#523b2c', '#b68a58', 21);
        const entrance = { factor: .96 };
        let scale = 1;
        const place = () => card.setScale(scale * entrance.factor, scale * entrance.factor);
        this.trackSafeViewport(card, (viewportWidth, viewportHeight) => {
            const unitsX = screen.devicePixelRatio / view.getScaleX();
            const unitsY = screen.devicePixelRatio / view.getScaleY();
            const marginX = Math.min(MODAL_MARGIN_PX * unitsX, viewportWidth * .1);
            const marginY = Math.min(MODAL_MARGIN_PX * unitsY, viewportHeight * .1);
            const availableWidth = Math.min(viewportWidth - 2 * marginX, MODAL_MAX_WIDTH_PX * unitsX);
            scale = Math.min(availableWidth / width, (viewportHeight - 2 * marginY) / height);
            place();
        });
        if (backdrop) shade.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            if (this.overlay !== shade) return;
            const touch = event.getUILocation();
            const point = card.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(touch.x, touch.y, 0));
            if (Math.abs(point.x) > width / 2 || Math.abs(point.y) > height / 2) backdrop();
        });
        tween(entrance).to(.19, { factor: 1 }, { easing: 'quadOut', onUpdate: () => { if (card.isValid) place(); } }).start();
        return card;
    }

    private closeModal(): void {
        if (this.overlay) {
            this.overlay.removeFromParent();
            this.overlay.destroy();
        }
        this.overlay = null;
        this.cameraIcon = null;
    }

    private toolbar(parent: Node, title: string, left: Icon, leftTap: () => void, right: Icon, rightTap: () => void): (x: number, y: number, width: number) => void {
        const bar = this.box(parent, 'Toolbar', 0, 0, 0, 0);
        const first = this.iconButton(bar, left, 0, 0, leftTap);
        const label = this.text(bar, title, 0, 0, 0, 43, 20, TEXT, true);
        const last = this.iconButton(bar, right, 0, 0, rightTap);
        const line = this.box(bar, 'Header line', 0, -34, 0, 0).addComponent(Graphics);
        return (x, y, width) => {
            bar.setPosition(x, y);
            first.setPosition(21 - width / 2, 0);
            last.setPosition(width / 2 - 21, 0);
            label.getComponent(UITransform)!.width = width - 104;
            line.clear();
            this.stroke(line, [[-width / 2, 0], [width / 2, 0]], '#72503b70', 1);
        };
    }

    private action(parent: Node, title: string, y: number, primary: boolean, run: () => void, icon = false): Node {
        const node = this.panel(parent, 0, y, 278, 43, primary ? '#f3c676' : '#5a4131', primary ? '#ffdda0' : LINE, 11);
        this.text(node, title, icon ? 20 : 0, 0, icon ? 192 : 252, 36, 16, primary ? '#342517' : TEXT, true);
        this.press(node, run);
        return node;
    }

    private iconButton(parent: Node, shape: Icon, x: number, y: number, run: () => void): Node {
        const node = this.panel(parent, x, y, 42, 42, '#423127', '#826648', 13);
        this.icon(node, shape, 0, 0, 25, GOLD);
        this.press(node, run);
        return node;
    }

    private press(node: Node, tap: (event: EventTouch) => void, hold?: () => void, face?: Node, onContact?: (pressed: boolean) => void): void {
        let pointer: number | null = null, start = new Vec2(), moved = false, held = false;
        const longPress = () => {
            held = true;
            if (!node.isValid || !node.activeInHierarchy) return;
            onContact?.(false);
            hold?.();
        };
        const scaleFace = (scale: number) => {
            if (!face?.isValid) return;
            Tween.stopAllByTarget(face);
            tween(face).to(.09, { scale: new Vec3(scale, scale, 1) }, { easing: 'quadOut' }).start();
        };
        const stop = () => {
            this.unschedule(longPress);
            pointer = null;
            scaleFace(1);
            onContact?.(false);
        };
        node.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
            if (pointer !== null) return;
            pointer = event.getID();
            if (pointer === null) return;
            start = event.getUILocation();
            moved = held = false;
            scaleFace(.91);
            onContact?.(true);
            if (hold) this.scheduleOnce(longPress, LONG_PRESS_SECONDS);
        });
        node.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
            if (pointer !== event.getID()) return;
            if (!moved && Vec2.distance(event.getUILocation(), start) > 10) {
                moved = true;
                this.unschedule(longPress);
                scaleFace(1);
                onContact?.(false);
            }
        });
        node.on(Node.EventType.TOUCH_CANCEL, (event: EventTouch) => { if (pointer === event.getID()) stop(); });
        node.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            if (pointer !== event.getID()) return;
            stop();
            if (!moved && !held) tap(event);
        });
    }

    private box(parent: Node, name: string, x: number, y: number, w: number, h: number): Node {
        const node = new Node(name);
        node.layer = parent.layer;
        parent.addChild(node);
        node.setPosition(x, y);
        node.addComponent(UITransform).setContentSize(w, h);
        return node;
    }

    private sprite(parent: Node, name: string, x: number, y: number, w: number, h: number): Node | null {
        const frame = this.art.get(name);
        if (!frame) return null;
        const node = this.box(parent, name, x, y, w, h);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.spriteFrame = frame;
        return node;
    }

    private panel(parent: Node, x: number, y: number, w: number, h: number, fill: string, edge?: string, radius = 0): Node {
        const node = this.box(parent, 'Panel', x, y, w, h);
        this.rect(node.addComponent(Graphics), -w / 2, -h / 2, w, h, fill, edge ?? null, radius);
        return node;
    }

    private viewportPanel(name: string, fill: string): Node {
        const node = this.box(this.root, name, 0, 0, 0, 0);
        const transform = node.getComponent(UITransform)!;
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = color(fill);
        this.trackViewport(node, (viewportWidth, viewportHeight) => {
            const width = Math.ceil(viewportWidth);
            const height = Math.ceil(viewportHeight);
            if (transform.width === width && transform.height === height) return;
            transform.setContentSize(width, height);
            graphics.clear();
            graphics.rect(-width / 2, -height / 2, width, height);
            graphics.fill();
        });
        return node;
    }

    private trackViewport(node: Node, redraw: (width: number, height: number) => void): void {
        const resize = () => {
            const size = screen.windowSize;
            redraw(size.width / view.getScaleX(), size.height / view.getScaleY());
        };
        resize();
        view.on('design-resolution-changed', resize);
        node.once(Node.EventType.NODE_DESTROYED, () => view.off('design-resolution-changed', resize));
    }

    private trackSafeViewport(node: Node, layout: (width: number, height: number) => void): void {
        this.trackViewport(node, (width, height) => {
            const area = sys.getSafeAreaRect(false);
            if (!(area.width > 0 && area.height > 0)) {
                node.setPosition(0, 0);
                layout(width, height);
                return;
            }
            const center = this.root.worldPosition;
            node.setPosition(area.x + area.width / 2 - center.x, area.y + area.height / 2 - center.y);
            layout(Math.min(width, area.width), Math.min(height, area.height));
        });
    }

    private text(parent: Node, value: string, x: number, y: number, w: number, h: number, size: number, tint: string, bold = false): Node {
        const node = this.box(parent, value, x, y, w, h);
        const label = node.addComponent(Label);
        label.string = value;
        label.fontFamily = 'sans-serif';
        label.fontSize = Math.round(size);
        label.lineHeight = Math.round(size * 1.42);
        label.isBold = bold;
        label.color = color(tint);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        return node;
    }

    private rect(g: Graphics, x: number, y: number, w: number, h: number, fill: string | null, edge: string | null, radius: number, weight = 1): void {
        if (fill) {
            g.roundRect(x, y, w, h, radius);
            g.fillColor = color(fill);
            g.fill();
        }
        if (edge) {
            g.roundRect(x, y, w, h, radius);
            g.strokeColor = color(edge);
            g.lineWidth = weight;
            g.stroke();
        }
    }

    private stroke(g: Graphics, points: Point[], tint: string, weight: number): void {
        if (points.length < 2) return;
        g.lineJoin = Graphics.LineJoin.ROUND;
        g.lineCap = Graphics.LineCap.ROUND;
        g.strokeColor = color(tint);
        g.lineWidth = weight;
        g.moveTo(...points[0]);
        for (const point of points.slice(1)) g.lineTo(...point);
        g.stroke();
    }

    private icon(parent: Node, shape: Icon, x: number, y: number, size: number, tint: string): Node {
        const node = this.box(parent, shape, x, y, size, size);
        const g = node.addComponent(Graphics);
        const unit = size / 24, ink = color(tint);
        const lines = (points: Point[]) => this.stroke(g, points.map(([x, y]) => [x * unit, y * unit]), tint, 1.55 * unit);
        const box = (x: number, y: number, w: number, h: number, r: number) => this.rect(g, x * unit, y * unit, w * unit, h * unit, null, tint, r * unit, 1.55 * unit);
        const ring = (x: number, y: number, r: number) => {
            g.strokeColor = ink; g.lineWidth = 1.5 * unit;
            g.circle(x * unit, y * unit, r * unit); g.stroke();
        };
        switch (shape) {
            case 'home': lines([[-8, 0], [0, 7], [8, 0]]); lines([[-6, 1], [-6, -7], [-2, -7], [-2, -3], [2, -3], [2, -7], [6, -7], [6, 1]]); break;
            case 'grid': for (const a of [-7, 1]) for (const b of [-7, 1]) box(a, b, 6, 6, 1.3); break;
            case 'help': ring(0, 0, 8); lines([[-2, 3], [-1, 5], [2, 5], [3, 3], [2, 1], [0, 0], [0, -1]]); lines([[0, -4], [.1, -4]]); break;
            case 'reset': {
                g.strokeColor = ink; g.lineWidth = 1.85 * unit;
                g.lineCap = Graphics.LineCap.ROUND;
                g.moveTo(5.2 * unit, 4.8 * unit);
                g.bezierCurveTo(1.3 * unit, 8.5 * unit, -6.9 * unit, 6.5 * unit, -7 * unit, .4 * unit);
                g.bezierCurveTo(-7.6 * unit, -6.4 * unit, 1.4 * unit, -9.1 * unit, 5.2 * unit, -4.7 * unit);
                g.quadraticCurveTo(7.2 * unit, -2.8 * unit, 7.2 * unit, -.4 * unit);
                g.stroke();
                lines([[5.8, 8.5], [5.8, 4.5], [1.6, 4.5]]);
                break;
            }
            case 'close': lines([[-5, -5], [5, 5]]); lines([[-5, 5], [5, -5]]); break;
            case 'check': lines([[-5, -1], [-1, -4], [5, 3]]); break;
            case 'lock':
                this.stroke(g, [[-4 * unit, 2 * unit], [-4 * unit, 6.5 * unit], [-2 * unit, 9 * unit], [2 * unit, 9 * unit], [4 * unit, 6.5 * unit], [4 * unit, 2 * unit]], tint, 2.4 * unit);
                this.rect(g, -7 * unit, -8 * unit, 14 * unit, 11 * unit, tint, null, 2.4 * unit);
                this.stroke(g, [[0, -4.8 * unit], [0, -1.7 * unit]], '#352821', 1.8 * unit);
                break;
            case 'video':
                this.rect(g, -10 * unit, -6.7 * unit, 13.5 * unit, 13.4 * unit, tint, null, 2.8 * unit);
                g.fillColor = ink;
                g.moveTo(2.8 * unit, 2.6 * unit);
                g.lineTo(9.8 * unit, 6 * unit);
                g.lineTo(9.8 * unit, -6 * unit);
                g.lineTo(2.8 * unit, -2.6 * unit);
                g.close(); g.fill();
                this.stroke(g, [[-7.1 * unit, 3.4 * unit], [-4.3 * unit, 3.4 * unit]], '#f3c676', 1.4 * unit);
                break;
            case 'bolt':
            case 'star': {
                const pts: Point[] = shape === 'bolt' ? [[2, 10], [-7, -1], [0, -1], [-1, -10], [8, 2], [1, 2]]
                    : Array.from({ length: 10 }, (_, i) => {
                        const angle = Math.PI / 2 + i * Math.PI / 5;
                        const r = i % 2 ? 4.5 : 10;
                        return [Math.cos(angle) * r, Math.sin(angle) * r];
                    });
                g.fillColor = ink;
                g.moveTo(pts[0][0] * unit, pts[0][1] * unit);
                for (const [x, y] of pts.slice(1)) g.lineTo(x * unit, y * unit);
                g.close(); g.fill(); break;
            }
            case 'bulb':
                g.fillColor = color(tint === '#fff1ad' ? '#ffdf8f' : '#54402d');
                g.strokeColor = ink; g.lineWidth = 1.45 * unit;
                g.moveTo(0, 10 * unit);
                g.bezierCurveTo(-9 * unit, 10 * unit, -10 * unit, 1 * unit, -5 * unit, -3 * unit);
                g.quadraticCurveTo(-3 * unit, -5 * unit, -3 * unit, -7 * unit);
                g.lineTo(3 * unit, -7 * unit);
                g.quadraticCurveTo(3 * unit, -5 * unit, 5 * unit, -3 * unit);
                g.bezierCurveTo(10 * unit, 1 * unit, 9 * unit, 10 * unit, 0, 10 * unit);
                g.close(); g.fill(); g.stroke();
                lines([[-3, -9], [3, -9]]); lines([[-1.6, -11], [1.6, -11]]);
                this.stroke(g, [[-2 * unit, -5 * unit], [-2.8 * unit, 2 * unit], [0, 0], [2.8 * unit, 2 * unit], [2 * unit, -5 * unit]],
                    tint === '#fff1ad' ? '#a36629' : GOLD, unit);
                break;
        }
        return node;
    }
}
