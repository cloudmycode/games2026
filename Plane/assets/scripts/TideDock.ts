import {
    _decorator, BlockInputEvents, Color, Component, Director, Font, Graphics, Label, Layers, Mask, Node, Rect, Size, Sprite,
    SpriteFrame, UIOpacity, UITransform, Vec3, Game, director, game, resources, sys, view,
} from 'cc';
import type { EventTouch } from 'cc';
import {
    begin, canShuffle, cargoCount, copy, isBerthOpen, load, outcome, recallCars, send, shuffleWaiting,
    toolCost,
} from './DockRules';
import type { Cargo, Crate, DockState, DockTool, Order, Shift, Transfer } from './DockRules';
import {
    berthLights, berthTrack, berthX, box, capacitySignal, car, color, colors, conveyorLights,
    conveyorDeck, cream, deckCarLength, deckLaneX, deckSlot, departureProgress, dot, ink, line, muted, paintDepartureWake, paintVictory,
    plate, queueRoads, queueTunnel, rampY, ship, shipScaleX, shipScaleY, shipY, smoke, videoIcon, water, waterMotion,
} from './DockArt';
import { beltBottom, beltLength, beltPoint, beltTop, loadingDistance } from './BeltRoute';
import {
    carPath, deckPaths, driveProgress, laneSpacing, laneY, mergeCurve, mergeEnd, queueCarLength, queueCoverY, queueCurve,
    parkingFacing, queuePitch, rampTurn, roadCarLength, stagingY,
} from './CarRoute';
import { dockLocale, resolveLanguage } from './DockLocale';
import type { Hint, Language, LanguagePreference } from './DockLocale';
import { coinGlint, coinPaths, paintCoin, paintCoinFlight } from './DockCoins';
import { guidePreview } from './DockGuide';
import { dockLantern, dockRoof, paintLantern, paintRoofMask } from './HarborLight';
import { harborSaveKey, legacyCoinKey, readHarborProgress } from './HarborProgress';
import { shifts, tideTrial, tutorialShift } from './Shifts';
import { requestNativeService } from './NativeServices';
import { DockAudio } from './DockAudio';
import { readReviewProgress, reviewAfterSeconds, reviewProgressKey } from './ReviewProgress';

const { ccclass } = _decorator;
const progressKey = 'tide-dock.progress.v1';
const shiftsPerPage = 6;
const languageKey = 'tide-dock.language';
const tutorialKey = 'tide-dock.tutorial.v1';
const coinsPerCar = 10;
const coverBalanceX = 232;
const coverBalanceY = 658;
const statusCenterX = -24;
const shiftCoinX = -45;
const coinTargetX = statusCenterX + shiftCoinX;
const coinSourceY = beltTop - 69;
const coinPulseTime = 0.24;
const tau = Math.PI * 2;
const loopSpeed = 400;
const boardingTime = 0.34;
const rampTime = 0.72;
const shiftGearTime = 0.075;
const parkingTime = 0.56;
const departureSpeed = 600;
const arrivalTime = 0.76;
const arrivalStartY = beltBottom - 115;
const vesselSternOffset = 118 * shipScaleY;
const parkedCarLength = deckCarLength * shipScaleY;
const parkedCarWidthRatio = shipScaleX / shipScaleY;
const carGap = 68;
const queueViewTop = laneY + queueCarLength / 2 + 5;
const queueViewY = (queueViewTop + queueCoverY) / 2;
const queuePreviewRows = Math.ceil((laneY + queueCarLength / 2 - queueCoverY) / queuePitch);
const queueTouchTop = laneY + 57;
const queueTouchBottom = queueCoverY - 34;
const queueTouchShoulder = 24;
const shoreY = -268;
const tickerWidth = 272;
const tickerSpeed = 38;
const loopPuffInterval = 0.45;
const tutorialPulse = new Color(255, 233, 139, 0);
const mergePath = carPath(mergeCurve);
const rampDistances = berthX.map((x, berth) => loadingDistance(berth, rampY - Math.sign(x) * rampTurn));

type DrivePath = ReturnType<typeof carPath>;
type CarPose = ReturnType<DrivePath['at']>;
type Drive = {
    crate: Crate;
    path: DrivePath;
    elapsed: number;
    duration: number;
};
type ShoreDrive = Drive & { kind: 'approach'; lane: number; queue: Node[] };
type MergeDrive = Drive & { kind: 'merge' };
type LoadDrive = Drive & { kind: 'load'; transfer: Transfer; parking: DrivePath;
    order: Order; loadedBefore: number; departed: boolean };
type TideClaim = { berth: number; index: number };

interface ExhaustPuff {
    x: number;
    y: number;
    dx: number;
    dy: number;
    age: number;
    scale: number;
}

interface VesselMotion {
    kind: 'departure' | 'arrival';
    berth: number;
    node: Node;
    opacity: UIOpacity;
    order: Order;
    elapsed: number;
    endY: number;
    duration: number;
}

interface TurnSnapshot {
    state: DockState;
    positions: Map<number, number>;
    coinDelta: number;
    tideClaims: Map<number, TideClaim>;
    tool?: DockTool;
}

interface CoinBurst {
    x: number;
    amount: number;
    paths: ReturnType<typeof coinPaths>;
    collected: number;
    elapsed: number;
    label: Node;
    opacity: UIOpacity;
}

interface ButtonView {
    node: Node;
    art: Graphics;
    label: Label;
    width: number;
    height: number;
    enabled: boolean;
    appearance: string;
}

interface VesselView {
    node: Node;
    opacity: UIOpacity;
    cars: UIOpacity[];
    loaded: number;
}

interface QueueCarView {
    art: Graphics;
    opacity: UIOpacity;
    kind?: Cargo;
}

interface BerthView {
    details: UIOpacity;
    manifest: Label;
    next: Label;
    window?: Label;
    windowArt?: Graphics;
    marker: Graphics;
    ramp: Graphics;
    order?: Order;
    vessel?: VesselView;
    closed?: boolean;
    rampClosed?: boolean;
}

interface PanelView {
    language: Language;
    progress: Graphics;
    capacity: Graphics;
    shippedLabel: Label;
    occupancyLabel: Label;
    round?: Label;
    berths: BerthView[];
    queue: QueueCarView[][];
    queueKey: string;
    recall: ButtonView;
    shuffle: ButtonView;
    undo: ButtonView;
    shipped: number;
    occupancy: number;
}

@ccclass('TideDock')
export class TideDock extends Component {
    private stage!: Node;
    private board?: Node;
    private home?: Node;
    private coverFrame?: SpriteFrame;
    private handFrame?: SpriteFrame;
    private coverSprite?: Sprite;
    private dockRoofFrame?: SpriteFrame;
    private dockLanternLayer!: Node;
    private dockLampArt?: Graphics;
    private lanternTime = 0;
    private motion!: Graphics;
    private waterArt!: Graphics;
    private wakeArt: Graphics[] = [];
    private exhaustArt!: Graphics;
    private coinLayer!: Node;
    private coinArt!: Graphics;
    private balanceLabel!: Label;
    private sailingLayer!: Node;
    private cargoLayer!: Node;
    private display!: Node;
    private panel?: PanelView;
    private vesselViews = new Map<string, VesselView>();
    private tickerLabels: Label[] = [];
    private tickerText = '';
    private tickerTime = 0;
    private modal?: Node;
    private modalFrame?: (dt: number) => void;
    private font?: Font;
    private scenery: SpriteFrame[] = [];
    private sceneryNodes: Node[] = [];
    private ready = false;
    private index = 0;
    private formalIndex = 0;
    private unlocked = 0;
    private practicing = false;
    private state!: DockState;
    private history: TurnSnapshot[] = [];
    private positions = new Map<number, number>();
    private cargoNodes = new Map<number, Node>();
    private exhaust: ExhaustPuff[] = [];
    private exhaustClock = 0;
    private loopExhaustTime = 0;
    private merge?: MergeDrive;
    private loadings: (LoadDrive | undefined)[] = [undefined, undefined];
    private tideClaims = new Map<number, TideClaim>();
    private shore?: ShoreDrive;
    private target?: Transfer;
    private availableTransfers: Transfer[] = [];
    private vesselMotions: (VesselMotion | undefined)[] = [undefined, undefined];
    private departureWakes: ({ x: number; elapsed: number; endY: number; duration: number } | undefined)[] = [undefined, undefined];
    private pendingShipRewards = [0, 0];
    private lightPhase = 0;
    private waterTime = 0;
    private width = 0;
    private height = 0;
    private hint?: Hint;
    private language: Language = 'en';
    private languagePreference: LanguagePreference = 'system';
    private pressedLane?: number;
    private queuedLane?: number;
    private savedBalance = 0;
    private practiceBalance = 0;
    private coinBursts: CoinBurst[] = [];
    private coinPulse = 0;
    private pendingResult?: 'cleared' | 'blocked';
    private adBusy = false;
    private reviewProgress = { seconds: 0, requested: false };
    private reviewSaveElapsed = 0;
    private foreground = true;
    private tutorialComplete = false;
    private tutorialConfirmedCoins = false;
    private tutorialStartingCoins = 0;
    private tutorialTime = 0;
    private tutorialGuide?: { label: Label; hand: Node; glow: Graphics };
    private audio?: DockAudio;

    private get isTrial(): boolean { return this.index === shifts.length; }
    private get isTutorial(): boolean { return this.index === shifts.length + 1; }
    private get shift(): Shift { return this.isTutorial ? tutorialShift : this.isTrial ? tideTrial : shifts[this.index]; }
    private get hasTide(): boolean { return !!this.shift.tideWindows; }
    private get shiftBalanceY(): number { return this.hasTide ? 390 : 404; }
    private get screenTop(): number { return view.getVisibleSize().height / this.stage.scale.y / 2; }
    private get coinBalance(): number { return this.practicing ? this.practiceBalance : this.savedBalance; }
    private get ringOccupancy(): number {
        return this.state.ring.length;
    }
    private get busy(): boolean {
        return !!(this.merge || this.loadings.some(Boolean) || this.vesselMotions.some(Boolean) ||
            this.availableTransfers.length || this.pendingResult);
    }
    private get words() { return dockLocale[this.language]; }
    private get coinsNeededToUndo(): number {
        return Math.max(0, (this.history[this.history.length - 1]?.coinDelta ?? 0) - this.coinBalance);
    }
    private get canUndo(): boolean {
        return !this.isTutorial && !this.adBusy && !this.busy && !this.shore && this.history.length > 0 && this.coinsNeededToUndo === 0;
    }
    private get canUseTools(): boolean {
        return !this.isTutorial && !this.adBusy && !this.busy && !this.shore && !this.pendingResult;
    }
    private get canRecall(): boolean {
        return this.canUseTools && this.state.ring.length > 0;
    }
    private get isAndroid(): boolean { return sys.isNative && sys.platform === sys.Platform.ANDROID; }
    private get undoNeedsAd(): boolean { return outcome(this.shift, this.state) === 'blocked'; }

    start(): void {
        this.audio = new DockAudio(this.node);
        this.reviewProgress = readReviewProgress(sys.localStorage.getItem(reviewProgressKey));
        game.on(Game.EVENT_HIDE, this.pausePlayClock, this);
        game.on(Game.EVENT_SHOW, this.resumePlayClock, this);
        const preferredLanguage = sys.localStorage.getItem(languageKey);
        if (preferredLanguage === 'zh-CN' || preferredLanguage === 'en') this.languagePreference = preferredLanguage;
        this.language = resolveLanguage(this.languagePreference, sys.languageCode);
        const stored = Number(sys.localStorage.getItem(progressKey));
        if (Number.isInteger(stored)) this.unlocked = Math.max(0, Math.min(stored, shifts.length - 1));
        const harbor = readHarborProgress(sys.localStorage.getItem(harborSaveKey), sys.localStorage.getItem(legacyCoinKey));
        this.savedBalance = harbor.coins;
        const tutorial = sys.localStorage.getItem(tutorialKey);
        this.tutorialComplete = tutorial === 'done' || (tutorial === null &&
            (sys.localStorage.getItem(progressKey) !== null || harbor.coins > 0));
        if (this.tutorialComplete) sys.localStorage.setItem(tutorialKey, 'done');
        this.index = this.unlocked;
        this.formalIndex = this.unlocked;
        this.stage = this.child(this.node, 'Portrait stage');
        const webBoot = sys.isBrowser
            ? (window as Window & { tideDockBoot?: { progress(value: number): void; ready(): void } }).tideDockBoot
            : undefined;
        webBoot?.progress(55);
        let pending = 4;
        let harborFrame: SpriteFrame | undefined;
        const loaded = () => {
            if (!this.isValid) return;
            pending--;
            webBoot?.progress(55 + (4 - pending) * 10);
            if (pending !== 0) return;
            this.coverFrame ??= harborFrame;
            this.showHome();
            this.ready = true;
            if (webBoot) director.once(Director.EVENT_AFTER_DRAW, () => webBoot.ready());
        };
        resources.load('DockSans', Font, (error, font) => {
            if (!this.isValid) return;
            if (!error) this.font = font;
            loaded();
        });
        resources.load('HarborOverhead/spriteFrame', SpriteFrame, (error, frame) => {
            if (!this.isValid) return;
            if (!error) {
                harborFrame = frame;
                this.splitScenery(frame);
            }
            loaded();
        });
        resources.load('HarborCover/spriteFrame', SpriteFrame, (error, frame) => {
            if (!this.isValid) return;
            if (!error) this.coverFrame = frame;
            loaded();
        });
        resources.load('TutorialHand/spriteFrame', SpriteFrame, (error, frame) => {
            if (!this.isValid) return;
            if (!error) this.handFrame = frame;
            loaded();
        });
    }

    private splitScenery(frame: SpriteFrame): void {
        const rect = frame.rect;
        const waterHeight = Math.round(rect.height * 0.722);
        // Fit the sea and the wharf separately so their seam stays under the entry.
        this.scenery = [
            new Rect(rect.x, rect.y, rect.width, waterHeight),
            new Rect(rect.x, rect.y + waterHeight, rect.width, rect.height - waterHeight),
        ].map(region => {
            const part = new SpriteFrame();
            part.reset({ texture: frame.texture, rect: region, originalSize: new Size(region.width, region.height) });
            part.packable = false;
            return part;
        });
        const { x, y, width, height } = dockRoof;
        this.dockRoofFrame = new SpriteFrame();
        this.dockRoofFrame.reset({
            texture: frame.texture,
            rect: new Rect(rect.x + x, rect.y + y, width, height),
            originalSize: new Size(width, height),
        });
        this.dockRoofFrame.packable = false;
    }

    onDestroy(): void {
        this.audio?.destroy();
        this.scenery.forEach(frame => frame.destroy());
        this.dockRoofFrame?.destroy();
        game.off(Game.EVENT_HIDE, this.pausePlayClock, this);
        game.off(Game.EVENT_SHOW, this.resumePlayClock, this);
        this.savePlayClock();
    }

    update(dt: number): void {
        this.audio?.update(dt);
        if (!this.ready) return;
        this.advancePlayClock(dt);
        this.layout();
        const step = Math.min(dt, 0.05);
        this.modalFrame?.(step);
        if (this.home || this.modal) return;
        this.advanceTicker(step);
        if (this.dockLampArt) {
            const frame = Math.floor(this.lanternTime * 24);
            this.lanternTime += step;
            if (Math.floor(this.lanternTime * 24) !== frame) {
                paintLantern(this.dockLampArt, this.lanternTime);
            }
        }
        const waterFrame = Math.floor(this.waterTime * 24);
        this.waterTime += step;
        if (Math.floor(this.waterTime * 24) !== waterFrame) waterMotion(this.waterArt, this.waterTime);
        this.lightPhase = (this.lightPhase + step * 1.23) % tau;
        const loadings = [...this.loadings];
        const vessels = [...this.vesselMotions];
        this.advanceBelt(step);
        for (let berth = 0; berth < berthX.length; berth++) {
            const motion = vessels[berth];
            const loading = loadings[berth];
            if (motion) this.advanceVesselMotion(motion, step);
            else if (loading) {
                loading.elapsed += step;
                if (loading.elapsed >= loading.duration) this.finishLoading(loading);
            }
        }
        if (!this.modal && !this.pendingResult) this.advanceEntry(step);
        this.drawMotion(step);
        this.advanceCoins(step);
        if (this.isTutorial) this.advanceTutorial(step);
    }

    private advancePlayClock(dt: number): void {
        if (!this.foreground || this.home || this.modal || this.adBusy || !this.board) return;
        const seconds = Math.max(0, Math.min(dt, 1));
        this.reviewProgress.seconds += seconds;
        this.reviewSaveElapsed += seconds;
        if (this.reviewSaveElapsed >= 15) this.savePlayClock();
    }

    private savePlayClock(): void {
        sys.localStorage.setItem(reviewProgressKey, JSON.stringify(this.reviewProgress));
        this.reviewSaveElapsed = 0;
    }

    private pausePlayClock(): void { this.foreground = false; this.savePlayClock(); }
    private resumePlayClock(): void { this.foreground = true; }

    private layout(): void {
        const { width, height } = view.getVisibleSize();
        if (width === this.width && height === this.height) return;
        this.width = width;
        this.height = height;
        const scale = Math.min(width / 720, height / 1440);
        this.stage.setScale(scale, scale, 1);
        if (this.home) {
            this.home.getComponent(UITransform)!.setContentSize(width / scale, height / scale);
            if (this.coverSprite && this.coverFrame) {
                const rect = this.coverFrame.rect;
                const fit = Math.max(width / (scale * rect.width), height / (scale * rect.height));
                this.coverSprite.node.getComponent(UITransform)!.setContentSize(rect.width * fit, rect.height * fit);
            } else {
                const base = this.home.getChildByName('Cover base')!.getComponent(Graphics)!;
                base.clear();
                box(base, 0, 0, width / scale + 4, height / scale + 4, 0, '#14587C');
            }
            return;
        }
        const backdrop = this.board!.getChildByName('Backdrop')!.getComponent(Graphics)!;
        backdrop.clear();
        box(backdrop, 0, 0, width / scale + 4, height / scale + 4, 0, '#63CBF4');
        const [sea, wharf] = this.sceneryNodes;
        if (sea && wharf) {
            const halfScreen = height / scale / 2 + 1;
            const artWidth = width / scale + 2;
            const seaHeight = halfScreen - shoreY + 1;
            sea.getComponent(UITransform)!.setContentSize(artWidth, seaHeight);
            wharf.getComponent(UITransform)!.setContentSize(artWidth, halfScreen + shoreY + 1);
            sea.setPosition(0, (halfScreen + shoreY) / 2);
            wharf.setPosition(0, (shoreY - halfScreen) / 2);
            const source = this.scenery[0].rect;
            this.dockLanternLayer.setScale(artWidth / source.width, seaHeight / source.height, 1);
            this.dockLanternLayer.setPosition((dockLantern.x / source.width - 0.5) * artWidth,
                sea.position.y + (0.5 - dockLantern.y / source.height) * seaHeight);
            paintLantern(this.dockLampArt!, this.lanternTime);
        }
    }

    private createLighthouse(board: Node): void {
        const layer = this.dockLanternLayer = this.child(board, 'Harbor lighthouse');
        this.dockLampArt = this.art(layer, 'Rotating light');
        if (!this.dockRoofFrame) return;
        const { x, y, width, height } = dockRoof;
        const roof = this.child(layer, 'Roof silhouette', x + width / 2 - dockLantern.x,
            dockLantern.y - y - height / 2, width, height);
        const mask = roof.addComponent(Mask);
        mask.type = Mask.Type.GRAPHICS_STENCIL;
        paintRoofMask(mask.subComp as Graphics);
        const cap = this.child(roof, 'Red roof', 0, 0, width, height).addComponent(Sprite);
        cap.sizeMode = Sprite.SizeMode.CUSTOM;
        cap.spriteFrame = this.dockRoofFrame;
    }

    private child(parent: Node, name: string, x = 0, y = 0, w = 1, h = 1): Node {
        const node = new Node(name);
        node.layer = Layers.Enum.UI_2D;
        node.addComponent(UITransform).setContentSize(w, h);
        node.setParent(parent);
        node.setPosition(x, y);
        return node;
    }

    private art(parent: Node, name: string): Graphics {
        return this.child(parent, name).addComponent(Graphics);
    }

    private text(parent: Node, value: string, x: number, y: number, size: number,
        fill = ink, width = 600, align = Label.HorizontalAlign.CENTER): Label {
        const node = this.child(parent, value, x, y, width, size * 1.6);
        const label = node.addComponent(Label);
        label.string = value;
        label.fontSize = size;
        label.lineHeight = Math.ceil(size * 1.22);
        label.horizontalAlign = align;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        label.enableWrapText = false;
        label.color = color(fill);
        if (this.font) {
            label.useSystemFont = false;
            label.font = this.font;
        }
        return label;
    }

    private outlined(label: Label, stroke = ink, width = 3): void {
        label.isBold = true;
        label.enableOutline = true;
        label.outlineColor = color(stroke);
        label.outlineWidth = width;
    }

    private button(parent: Node, value: string, x: number, y: number, w: number, h: number,
        action: () => void, primary = false, enabled = true, video = false): ButtonView {
        const button = this.child(parent, value, x, y, w + 14, h + 12);
        const face = this.child(button, 'Button face');
        const g = face.addComponent(Graphics);
        const label = this.text(face, value, 0, 0, h >= 88 ? 33 : 25);
        label.isBold = true;
        const view = { node: button, art: g, label, width: w, height: h, enabled, appearance: '' };
        this.updateButton(view, value, primary, enabled, video);
        const release = () => {
            face.setPosition(0, 0);
            face.setScale(1, 1, 1);
        };
        button.on(Node.EventType.TOUCH_START, () => {
            if (!view.enabled || this.adBusy) return;
            face.setPosition(0, -3);
            face.setScale(0.97, 0.97, 1);
        }, this);
        button.on(Node.EventType.TOUCH_CANCEL, release, this);
        button.on(Node.EventType.TOUCH_END, () => {
            release();
            if (!view.enabled || this.adBusy) return;
            this.audio?.interact();
            this.audio?.play('tap');
            action();
        }, this);
        return view;
    }

    private updateButton(view: ButtonView, value: string, primary: boolean, enabled: boolean, video = false): void {
        const appearance = `${primary}:${enabled}:${video}`;
        view.enabled = enabled;
        if (view.appearance !== appearance) {
            view.appearance = appearance;
            const { art, width, height } = view;
            art.clear();
            plate(art, 0, 0, width, height, height >= 88 ? 24 : 19, enabled ? (primary ? 'gold' : 'cream') : 'inactive');
            if (video) videoIcon(art, -width / 2 + 27, 0, enabled ? ink : '#567181');
            view.label.color = color(enabled ? ink : '#38576E');
            view.label.node.setPosition(video ? 17 : 0, 0);
            view.label.node.getComponent(UITransform)!.setContentSize(width - (video ? 57 : 20), view.label.fontSize * 1.6);
        }
        view.node.name = value;
        view.label.string = value;
    }

    private showHome(): void {
        this.closeModal();
        this.clearHome();
        this.pressedLane = undefined;
        // Keeping the board active preserves native Graphics buffers across the cover.
        if (this.board) this.board.getComponent(UIOpacity)!.opacity = 0;
        const home = this.home = this.child(this.stage, 'Title screen');
        home.addComponent(BlockInputEvents);
        if (this.coverFrame) {
            const cover = this.coverSprite = this.child(home, 'Ferry cover').addComponent(Sprite);
            cover.sizeMode = Sprite.SizeMode.CUSTOM;
            cover.spriteFrame = this.coverFrame;
        } else {
            this.art(home, 'Cover base');
        }
        const g = this.art(home, 'Cover trim');
        const words = this.words;
        plate(g, 0, 600, 216, 34, 16, 'blue');
        this.outlined(this.text(home, words.badge, 0, 600, 18, '#FFFFFF', 196), '#17679F', 2);
        this.outlined(this.text(home, words.title, 0, 502, 90, '#246496', 608), '#0D375C', 9);
        this.outlined(this.text(home, words.title, 0, 512, 90, '#FFE571', 608), '#153F65', 8);
        this.showBalance(home, this.savedBalance);
        this.button(home, this.board && !this.practicing ? words.continueGame : words.startGame, -121, -527, 300, 94,
            () => this.play(), true);
        this.button(home, words.practice, 161, -527, 228, 76, () => this.showShifts(true));
        this.button(home, words.shifts, -188, -636, 170, 61, () => this.showShifts(false));
        this.button(home, words.help, 0, -636, 170, 61, () => this.showHelp());
        this.button(home, words.settings, 188, -636, 170, 61, () => this.showLanguages());
        this.width = this.height = 0;
        this.layout();
    }

    private clearHome(): void {
        if (!this.home) return;
        this.home.removeFromParent();
        this.home.destroy();
        this.home = undefined;
        this.coverSprite = undefined;
    }

    private play(practice = false): void {
        if (!practice && !this.tutorialComplete && (!this.board || this.practicing)) {
            this.startTutorial();
            return;
        }
        if (!this.board || this.practicing !== practice) {
            this.openShift(this.formalIndex, practice);
            return;
        }
        this.closeModal();
        this.clearHome();
        this.board.getComponent(UIOpacity)!.opacity = 255;
        this.width = this.height = 0;
        this.layout();
    }

    private openShift(index: number, practice: boolean): void {
        if (index < 0 || index > shifts.length + 1 ||
            (!practice && index > this.unlocked && index !== shifts.length && index !== shifts.length + 1)) return;
        this.closeModal();
        this.clearHome();
        if (this.board) {
            this.board.removeFromParent();
            this.board.destroy();
        }
        const board = this.board = this.child(this.stage, 'Dispatch board');
        board.addComponent(UIOpacity);
        this.practicing = practice;
        this.index = index;
        if (!practice && !this.isTutorial) this.formalIndex = index;
        this.state = begin(this.shift);
        this.panel = undefined;
        this.vesselViews.clear();
        this.history = [];
        this.positions.clear();
        this.cargoNodes.clear();
        this.exhaust = [];
        this.exhaustClock = 0;
        this.loopExhaustTime = 0;
        this.coinBursts = [];
        this.coinPulse = 0;
        this.pendingResult = undefined;
        this.merge = undefined;
        this.loadings = [undefined, undefined];
        this.tideClaims.clear();
        this.shore = undefined;
        this.target = undefined;
        this.availableTransfers = [];
        this.vesselMotions = [undefined, undefined];
        this.departureWakes = [undefined, undefined];
        this.pendingShipRewards = [0, 0];
        this.lightPhase = 0;
        this.hint = undefined;
        this.tickerText = '';
        this.tickerTime = 0;
        this.pressedLane = undefined;
        this.queuedLane = undefined;
        this.tutorialGuide = undefined;
        this.tutorialConfirmedCoins = false;
        this.tutorialStartingCoins = this.coinBalance;
        this.tutorialTime = 0;
        this.art(board, 'Backdrop');
        this.sceneryNodes = this.scenery.map(frame => {
            const node = this.child(board, 'Harbor scenery');
            const sprite = node.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = frame;
            return node;
        });
        this.createLighthouse(board);
        this.waterArt = this.art(board, 'Harbor life');
        waterMotion(this.waterArt, this.waterTime);
        const fixed = this.art(board, 'Harbor map');
        water(fixed);
        this.wakeArt = berthX.map(() => this.art(board, 'Water wake'));
        this.sailingLayer = this.child(board, 'Vessels below the bridge');
        for (const [berth, orders] of this.shift.orders.entries()) {
            for (const order of orders) this.vessel(this.sailingLayer, berth, order, 0).opacity.opacity = 0;
        }
        conveyorDeck(this.art(board, 'Elevated conveyor'));
        this.display = this.child(board, 'Control panel');
        this.createQueueControls(this.child(board, 'Queue controls'));
        this.motion = this.art(board, 'Conveyor lights');
        this.exhaustArt = this.art(board, 'Car exhaust');
        this.cargoLayer = this.child(board, 'Conveyor cargo');
        this.coinLayer = this.child(board, 'Departure rewards');
        this.coinArt = this.art(this.coinLayer, 'Flying coins');
        this.width = this.height = 0;
        this.layout();
        this.renderPanel();
        this.drawMotion();
        if (this.isTutorial) this.createTutorialGuide();
    }

    private shiftName(shift: Shift): string {
        return this.language === 'en' ? shift.nameEn : shift.name;
    }

    private startTutorial(): void {
        if (!this.tutorialComplete) sys.localStorage.setItem(tutorialKey, 'started');
        this.openShift(shifts.length + 1, this.tutorialComplete);
    }

    private skipTutorial(): void {
        this.tutorialComplete = true;
        sys.localStorage.setItem(tutorialKey, 'done');
        this.openShift(this.formalIndex, false);
    }

    private get tutorialLane(): number | undefined {
        if (this.busy || this.shore || this.modal) return;
        const sent = this.state.dispatched;
        if (sent < 2) return 0;
        if (this.tutorialConfirmedCoins && sent < 4) return 1;
    }

    private createTutorialGuide(): void {
        const node = this.child(this.board!, 'Interactive tutorial');
        const caption = this.art(node, 'Tutorial instruction');
        plate(caption, 0, -143, 488, 61, 16, 'navy', false);
        const label = this.text(node, '', 0, -140, 20, '#FFF4CD', 452);
        label.enableWrapText = true;
        label.node.getComponent(UITransform)!.setContentSize(452, 52);
        const glow = this.art(node, 'Tap target');
        const hand = this.child(node, 'Animated tutorial hand', 0, 0, 100, 100);
        if (this.handFrame) {
            const sprite = hand.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = this.handFrame;
            sprite.trim = false;
        }
        hand.getComponent(UITransform)!.setAnchorPoint(0.20, 0.80);
        hand.addComponent(UIOpacity);
        const coins = this.child(node, 'Tutorial coin tap', statusCenterX, this.shiftBalanceY, 215, 65);
        coins.on(Node.EventType.TOUCH_END, () => {
            if (this.state.dispatched === 2 && !this.busy && this.visibleCoins() >= this.tutorialStartingCoins + 20) {
                this.tutorialConfirmedCoins = true;
                this.advanceTutorial(0);
            }
        }, this);
        this.tutorialGuide = { label, hand, glow };
        this.advanceTutorial(0);
    }

    private advanceTutorial(step: number): void {
        const guide = this.tutorialGuide;
        if (!guide) return;
        this.tutorialTime += step;
        const words = this.words.tutorial;
        const lane = this.tutorialLane;
        const sent = this.state.dispatched;
        const coins = sent === 2 && !this.tutorialConfirmedCoins && !this.busy &&
            this.visibleCoins() >= this.tutorialStartingCoins + 20;
        guide.label.string = coins ? words.coins : lane === 0 ? sent === 0 ? words.first : words.fill
            : lane === 1 ? sent === 2 ? words.blue : words.blueFill : sent >= 2 ? words.earn : words.boarding;
        const visible = lane !== undefined || coins;
        guide.hand.getComponent(UIOpacity)!.opacity = visible ? 255 : 0;
        guide.glow.clear();
        if (!visible) return;
        const x = coins ? coinTargetX : this.laneX(lane!);
        const y = coins ? this.shiftBalanceY : laneY;
        const phase = this.tutorialTime % 1.1 / 1.1;
        const press = Math.max(0, Math.sin(phase * Math.PI * 2));
        guide.hand.setPosition(x + (1 - press) * 4, y - (1 - press) * 6);
        guide.hand.setScale(1 - press * 0.09, 1 - press * 0.09, 1);
        guide.glow.lineWidth = 3;
        guide.glow.strokeColor = color('#FFF3B8');
        const width = coins ? 41 : 77;
        const height = coins ? 35 : queueCarLength + 9;
        guide.glow.roundRect(x - width / 2, y - height / 2, width, height, 12);
        guide.glow.stroke();
        tutorialPulse.a = Math.round(130 * (1 - phase));
        guide.glow.strokeColor = tutorialPulse;
        guide.glow.circle(x, y, (coins ? 24 : 48) + phase * 15);
        guide.glow.stroke();
    }

    private showBalance(parent: Node, coins: number, inShift = false): Label {
        const badge = this.child(parent, 'Coin balance', inShift ? statusCenterX : coverBalanceX,
            inShift ? this.shiftBalanceY : coverBalanceY, 176, inShift ? 29 : 43);
        const g = badge.addComponent(Graphics);
        if (inShift) {
            box(g, 0, -1, 172, 29, 14.5, '#092F50');
            box(g, 0, 0, 166, 23, 11.5, '#255D7E');
            box(g, 6, 9, 101, 1.5, 0.75, '#85CBE0');
        } else {
            box(g, 1, -4, 176, 45, 22, '#133B5E75');
            box(g, 0, 0, 176, 43, 21, '#153D5C');
            box(g, 0, 1, 171, 36, 18, '#235A7A');
            box(g, 8, 15, 110, 2, 1, '#86CFE0');
        }
        paintCoin(g, inShift ? shiftCoinX : -52, 1, inShift ? 10 : 15);
        const label = this.text(badge, String(coins), 19, 0, inShift ? 20 : 24, '#FFF0A7', 102);
        this.outlined(label, '#163A5A', 2);
        return label;
    }

    private visibleCoins(): number {
        return this.coinBalance - this.pendingShipRewards.reduce((total, amount) => total + amount, 0)
            - this.coinBursts.reduce((total, burst) => total + burst.amount - burst.collected, 0);
    }

    private vessel(parent: Node, berth: number, order: Order, loaded: number): VesselView {
        const key = `${berth}:${order[0]}:${order[1]}`;
        let view = this.vesselViews.get(key);
        if (!view) {
            const art = this.art(parent, 'Cargo ship');
            art.node.setPosition(berthX[berth], shipY);
            art.node.setScale(shipScaleX, shipScaleY, 1);
            const side = Math.sign(berthX[berth]);
            ship(art, order[0], 0, order[1], side);
            const cars = Array.from({ length: order[1] }, (_, slot) => {
                const parked = this.art(art.node, 'Parked car');
                const offset = deckSlot(order[1], slot);
                car(parked, -side * deckLaneX, -12 + offset, deckCarLength, order[0], parkingFacing(offset));
                return parked.node.addComponent(UIOpacity);
            });
            view = { node: art.node, opacity: art.node.addComponent(UIOpacity), cars, loaded: -1 };
            this.vesselViews.set(key, view);
        }
        if (view.node.parent !== parent) view.node.setParent(parent);
        view.node.setPosition(berthX[berth], shipY);
        view.opacity.opacity = 255;
        if (view.loaded !== loaded) {
            view.loaded = loaded;
            view.cars.forEach((opacity, slot) => { opacity.opacity = slot < loaded ? 255 : 0; });
        }
        return view;
    }

    private createPanel(): PanelView {
        for (const vessel of this.vesselViews.values()) {
            if (this.vesselMotions.some(motion => motion?.node === vessel.node)) continue;
            vessel.node.setParent(this.sailingLayer);
            vessel.opacity.opacity = 0;
        }
        for (const child of [...this.display.children]) child.destroy();
        this.display.removeAllChildren();
        const g = this.art(this.display, 'Control panel shapes');
        const words = this.words;
        const tide = this.shift.tideWindows;
        const left = Label.HorizontalAlign.LEFT;
        const title = this.isTutorial ? words.tutorialEntry : this.isTrial ? words.bonus(this.shiftName(this.shift))
            : words.shift(String(this.index + 1).padStart(2, '0'), this.shiftName(this.shift));
        plate(g, 0, 565, 344, 42, 16, 'cream');
        this.text(this.display, this.practicing ? words.practiceTitle(title) : title, 0, 565, 23, ink, 324).isBold = true;
        this.button(this.display, words.home, -266, 565, 112, 49, () => this.showHome());
        this.button(this.display, this.isTutorial ? words.tutorialSkip : words.shifts, 266, 565, 112, 49,
            () => this.isTutorial ? this.skipTutorial() : this.showShifts());
        const statusY = tide ? 478 : 474;
        const headingY = statusY + 13;
        plate(g, 0, tide ? 466 : 474, 652, tide ? 95 : 78, 23, 'navy', false);
        car(g, -286, statusY, 39, 'gold');
        this.text(this.display, words.loaded, -220, headingY, 17, '#BAEFFF', 88, left);
        const shippedLabel = this.text(this.display, '', -215, statusY - 12, 26, '#FFFFFF', 98, left);
        this.outlined(shippedLabel);
        box(g, statusCenterX, headingY, 226, 20, 10, '#0D3B68');
        const progress = this.art(this.display, 'Loading progress');
        this.text(this.display, words.loop, 223, headingY, 17, '#BAEFFF', 178);
        const occupancyLabel = this.text(this.display, '', 180, statusY - 12, 26, '#FFFFFF', 75);
        this.outlined(occupancyLabel);
        const capacity = this.art(this.display, 'Loop capacity lights');
        const tickerY = tide ? 438 : 460;
        let round: Label | undefined;
        if (tide) {
            this.text(this.display, words.opens(tide[1]?.join(' / ') ?? ''), -232, tickerY, 15, '#B4F4FF', 136, left);
            round = this.text(this.display, '', 220, tickerY, 15, '#FFE88E', 155);
            round.isBold = true;
        }
        this.createTicker(tickerY);
        this.balanceLabel = this.showBalance(this.display, this.visibleCoins(), true);
        box(g, 0, 290, 153, 26, 12, '#155875E8');
        this.text(this.display, words.innerHarbor, 0, 290, 15, '#DFFAFF', 141).isBold = true;
        const berths = berthX.map((x, berth): BerthView => {
            const details = this.child(this.display, 'Berth ' + (berth + 1)).addComponent(UIOpacity);
            const shapes = this.art(details.node, 'Berth labels');
            plate(shapes, x, 241, 174, 58, 16, 'cream');
            this.text(details.node, words.berth(berth ? 'B' : 'A'), x, 253, 19, ink, 153).isBold = true;
            const manifest = this.text(details.node, '', x + 5, 229, 18, ink, 146);
            manifest.isBold = true;
            const marker = this.art(details.node, 'Ship color');
            box(shapes, x, -81, 174, 29, 10, '#FFF0CD');
            const next = this.text(details.node, '', x, -81, 17, ink, 160);
            next.isBold = true;
            let window: Label | undefined;
            let windowArt: Graphics | undefined;
            if (tide) {
                windowArt = this.art(details.node, 'Tide window');
                window = this.text(details.node, '', x, -112, 15, ink, 159);
                window.isBold = true;
            }
            const ramp = this.art(this.display, 'Loading ramp');
            return { details, manifest, next, marker, window, windowArt, ramp };
        });
        queueRoads(g);
        this.outlined(this.text(this.display, words.entry, 0, beltBottom - 48, 15, '#D4E9EB', 76), '#315E73', 2);
        const height = queueViewTop - queueCoverY;
        const viewport = this.child(this.display, 'Visible car queue', 0, queueViewY, laneSpacing * 3, height);
        viewport.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        const queue = this.shift.lanes.map(() => Array.from({ length: queuePreviewRows }, () => {
            const art = this.art(viewport, 'Waiting car');
            const opacity = art.node.addComponent(UIOpacity);
            opacity.opacity = 0;
            return { art, opacity };
        }));
        queueTunnel(this.art(this.display, 'Queue tunnel'));
        const recall = this.button(this.display, words.recall, -226, -592, 196, 63, () => this.useTool('recall'));
        const shuffle = this.button(this.display, words.shuffle, 0, -592, 196, 63, () => this.useTool('shuffle'));
        const undo = this.button(this.display, words.undo, 226, -592, 196, 63, () => this.requestUndo());
        return { language: this.language, progress, capacity, shippedLabel, occupancyLabel, round, berths, queue,
            queueKey: '', recall, shuffle, undo, shipped: -1, occupancy: -1 };
    }

    private renderBerth(view: BerthView, berth: number): void {
        const moving = !!this.vesselMotions[berth];
        view.details.opacity = moving ? 0 : 255;
        const status = this.state.berths[berth];
        const loading = this.loadings[berth];
        const order = loading?.order ?? this.shift.orders[berth][status.index];
        const loaded = loading?.loadedBefore ?? status.loaded;
        const closed = !!order && !isBerthOpen(this.shift, berth, this.state.dispatched);
        const rampClosed = !moving && closed;
        const x = berthX[berth];
        if (view.rampClosed !== rampClosed) {
            view.rampClosed = rampClosed;
            view.ramp.clear();
            berthTrack(view.ramp, x, rampClosed);
        }
        if (moving) return;
        const words = this.words;
        if (view.order !== order) {
            if (view.vessel) view.vessel.opacity.opacity = 0;
            view.order = order;
            view.marker.clear();
            if (order) dot(view.marker, x - 65, 229, 4, colors[order[0]].face);
        }
        if (order) view.vessel = this.vessel(view.details.node, berth, order, loaded);
        view.manifest.string = order ? words.cargo[order[0]] + '  ' + loaded + '/' + order[1] : words.departed;
        view.manifest.color = color(order ? colors[order[0]].dark : muted);
        const index = status.index - (loading?.departed ? 1 : 0);
        const next = this.shift.orders[berth][index + 1];
        view.next.string = next ? words.nextShip(words.cargo[next[0]], next[1]) : order ? words.lastShip : words.berthClear;
        view.next.color = color(next ? colors[next[0]].dark : muted);
        if (view.window && view.windowArt) {
            view.window.node.active = !!order;
            view.windowArt.node.active = !!order;
            if (order) {
                if (view.closed !== closed) {
                    view.closed = closed;
                    view.windowArt.clear();
                    box(view.windowArt, x, -113, 174, 26, 10, closed ? '#743E32' : '#265D54');
                    box(view.windowArt, x, -112, 168, 21, 8, closed ? '#FFB164' : '#B7F17D');
                }
                const windows = this.shift.tideWindows![berth];
                const nextOpen = windows?.find(round => round > this.state.dispatched);
                view.window.string = !windows ? words.alwaysOpen : !closed ? words.openNow
                    : nextOpen ? words.closedUntil(nextOpen) : words.closed;
                view.window.color = color(closed ? '#672D23' : '#1E5242');
            }
        }
    }

    private renderPanel(): void {
        const panel = this.panel ??= this.createPanel();
        if (panel.language !== this.language) {
            this.panel = this.createPanel();
            this.renderPanel();
            return;
        }
        const total = cargoCount(this.shift);
        const shipped = this.state.shipped - this.loadings.filter(Boolean).length;
        if (panel.shipped !== shipped) {
            panel.shipped = shipped;
            panel.shippedLabel.string = shipped + ' / ' + total;
            panel.progress.clear();
            const width = 214 * shipped / total;
            if (width > 0) {
                const x = statusCenterX + (width - 214) / 2;
                const y = this.hasTide ? 491 : 487;
                box(panel.progress, x, y, width, 12, 6, '#72DC59');
                box(panel.progress, x, y + 3, Math.max(0, width - 4), 3, 1.5, '#D5FF9D');
            }
        }
        const occupancy = this.ringOccupancy;
        if (panel.occupancy !== occupancy) {
            panel.occupancy = occupancy;
            const signal = capacitySignal(occupancy, this.shift.capacity);
            panel.occupancyLabel.string = occupancy + ' / ' + this.shift.capacity;
            panel.occupancyLabel.color = color(signal.hot);
            panel.capacity.clear();
            for (let i = 0; i < this.shift.capacity; i++) {
                box(panel.capacity, 232 + i * 16, this.hasTide ? 466 : 462, 12, 8, 3,
                    i < occupancy ? signal.lit : '#103957');
            }
        }
        if (panel.round) panel.round.string = this.state.dispatched ? this.words.round(this.state.dispatched, total) : this.words.ready;
        this.balanceLabel.string = String(this.visibleCoins());
        panel.berths.forEach((berth, index) => this.renderBerth(berth, index));
        this.renderQueue();
        this.updateButton(panel.recall, this.toolLabel(this.words.recall, 'recall'), true, this.canRecall, this.toolNeedsAd('recall'));
        this.updateButton(panel.shuffle, this.toolLabel(this.words.shuffle, 'shuffle'), false,
            this.canUseTools && canShuffle(this.state), this.toolNeedsAd('shuffle'));
        this.updateButton(panel.undo, this.undoNeedsAd ? this.words.adUndo : this.words.undo, false, this.canUndo, this.undoNeedsAd);
        this.updateTip();
    }

    private createTicker(y: number): void {
        const viewport = this.child(this.display, 'Dispatch ticker', statusCenterX, y, tickerWidth, 23);
        viewport.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        this.tickerLabels = Array.from({ length: 2 }, () => {
            const label = this.text(viewport, '', 0, 0, 17, '#D3F4FF', 1, Label.HorizontalAlign.LEFT);
            label.overflow = Label.Overflow.NONE;
            label.node.getComponent(UITransform)!.setAnchorPoint(0, 0.5);
            return label;
        });
    }

    private updateTip(): void {
        const words = this.words;
        let tip = this.hasTide ? words.tideTip : this.state.dispatched === 0 ? words.firstTip : words.nextTip;
        if (this.shore) tip = this.shore.elapsed < this.shore.duration ? words.shoreMoving : words.shoreWaiting;
        else if (this.queuedLane !== undefined) tip = words.queuedCar;
        else if (!this.busy && this.coinsNeededToUndo) tip = words.undoCoinsSpent;
        else if (this.hint) tip = words.hints[this.hint];
        if (tip !== this.tickerText) {
            this.tickerText = tip;
            this.tickerTime = 0;
        }
        for (const label of this.tickerLabels) {
            if (label.string === tip) continue;
            label.string = tip;
            label.updateRenderData(true);
        }
        this.advanceTicker(0);
    }

    private advanceTicker(step: number): void {
        const [first, next] = this.tickerLabels;
        this.tickerTime += step;
        const textWidth = first.node.getComponent(UITransform)!.width;
        const spacing = Math.max(tickerWidth + 26, textWidth + 42);
        const distance = Math.max(0, this.tickerTime - 1) * tickerSpeed % spacing;
        const x = -tickerWidth / 2 + 5 - distance;
        first.node.setPosition(x, 0);
        next.node.setPosition(x + spacing, 0);
    }

    private createQueueControls(parent: Node): void {
        for (const lane of this.shift.lanes.keys()) {
            const side = lane - 1;
            const shoulder = Math.abs(side) * queueTouchShoulder;
            const x = this.laneX(lane) + side * shoulder / 2;
            const touch = this.child(parent, `Lane ${lane + 1}`, x, (queueTouchTop + queueTouchBottom) / 2,
                laneSpacing + shoulder, queueTouchTop - queueTouchBottom);
            const release = () => {
                if (this.pressedLane === lane) this.pressedLane = undefined;
            };
            touch.on(Node.EventType.TOUCH_START, () => {
                if (!this.home && !this.modal && !this.pendingResult && this.hasWaitingCar(lane)) this.pressedLane = lane;
            }, this);
            touch.on(Node.EventType.TOUCH_CANCEL, release, this);
            touch.on(Node.EventType.TOUCH_END, () => {
                release();
                this.requestDispatch(lane);
            }, this);
        }
    }

    private renderQueue(): void {
        const panel = this.panel!;
        const visible = this.state.waiting.map((cars, lane) => cars.slice(this.waitingHead(lane), this.waitingHead(lane) + queuePreviewRows));
        const key = visible.map(cars => cars.join(',')).join('|') + ':' + (this.shore?.crate.id ?? '');
        if (key === panel.queueKey) return;
        panel.queueKey = key;
        const rollout = this.shore;
        if (rollout) rollout.queue = [];
        panel.queue.forEach((lane, index) => lane.forEach((view, row) => {
            const kind = visible[index][row];
            view.opacity.opacity = kind ? 255 : 0;
            if (!kind) return;
            if (view.kind !== kind) {
                view.kind = kind;
                view.art.clear();
                car(view.art, 0, 0, queueCarLength, kind);
            }
            const advancing = rollout?.lane === index && rollout.elapsed < rollout.duration;
            view.art.node.setPosition(this.laneX(index), laneY - queueViewY - (row + (advancing ? 1 : 0)) * queuePitch);
            if (advancing) rollout!.queue.push(view.art.node);
        }));
    }

    private laneX(lane: number): number {
        return (lane - 1) * laneSpacing;
    }

    private hasWaitingCar(lane: number): boolean {
        return this.state.waiting[lane]?.[this.waitingHead(lane)] !== undefined;
    }

    private waitingHead(lane: number): number {
        return this.shore?.lane === lane ? 1 : 0;
    }

    private requestDispatch(lane: number): void {
        this.audio?.interact();
        if (this.isTutorial && lane !== this.tutorialLane) return;
        if (this.home || this.modal || this.pendingResult || !this.hasWaitingCar(lane)) return;
        if (this.shore) {
            this.queuedLane = lane;
            this.updateTip();
        } else {
            this.queuedLane = undefined;
            this.dispatch(lane);
        }
    }

    private dispatch(lane: number): void {
        if (this.modal || this.shore || outcome(this.shift, this.state) !== 'playing') return;
        const kind = this.state.waiting[lane]?.[this.waitingHead(lane)];
        if (!kind) return;
        const path = carPath(queueCurve(this.laneX(lane)));
        this.shore = {
            kind: 'approach', crate: { id: this.state.dispatched + 1, kind }, path, lane, queue: [],
            elapsed: 0, duration: 0.15 + path.length / 760,
        };
        this.audio?.play('car');
        this.renderPanel();
    }

    private advanceEntry(step: number): void {
        const merge = this.merge;
        if (merge) {
            merge.elapsed += step;
            if (merge.elapsed >= merge.duration) {
                this.positions.set(merge.crate.id, mergeEnd + loopSpeed * (merge.elapsed - merge.duration));
                this.merge = undefined;
                this.resolveTurn();
                if (this.modal || this.pendingResult) return;
            }
        }
        const shore = this.shore;
        if (shore) {
            if (shore.elapsed < shore.duration) {
                shore.elapsed = Math.min(shore.duration, shore.elapsed + step);
                if (shore.elapsed === shore.duration) this.updateTip();
            }
            if (shore.elapsed === shore.duration) this.tryBoard(shore);
        } else if (this.queuedLane !== undefined) {
            const lane = this.queuedLane;
            this.queuedLane = undefined;
            this.dispatch(lane);
        }
    }

    private tryBoard(shore: ShoreDrive): void {
        const occupancy = this.ringOccupancy;
        if (this.merge || occupancy >= this.shift.capacity) return;
        // Leave room for the car behind the entry to travel throughout the merge.
        for (const position of this.positions.values()) {
            if (position < mergeEnd + carGap || beltLength - position < carGap + loopSpeed * boardingTime) return;
        }
        const snapshot = this.snapshot();
        const crate = send(this.shift, this.state, shore.lane);
        if (!crate) return;
        this.history.push(snapshot);
        this.shore = undefined;
        this.hint = 'merging';
        this.merge = {
            kind: 'merge', crate, path: mergePath, elapsed: 0, duration: boardingTime,
        };
        this.refreshTransfers();
        this.renderPanel();
    }

    private advanceBelt(step: number): void {
        this.target = this.nearestTransfer();
        const crossings = this.availableTransfers.map(transfer => ({ transfer, remaining: this.distanceToRamp(transfer) }))
            .sort((left, right) => left.remaining - right.remaining);
        // Every car advances by the same distance, preserving the gaps and order.
        const distance = loopSpeed * step;
        for (const [id, position] of this.positions) this.positions.set(id, (position + distance) % beltLength);
        for (const { transfer, remaining } of crossings) {
            if (remaining > distance || this.loadings[transfer.berth] || this.vesselMotions[transfer.berth] ||
                !this.positions.has(transfer.crate.id)) continue;
            this.unload(transfer, step - remaining / loopSpeed);
        }
    }

    private refreshTransfers(): void {
        // An open tide round reserves the available seats, so another dispatch cannot cancel a car already matched.
        for (const [berth, windows] of (this.shift.tideWindows ?? []).entries()) {
            if (!windows || !isBerthOpen(this.shift, berth, this.state.dispatched)) continue;
            const status = this.state.berths[berth];
            const order = this.shift.orders[berth][status.index];
            if (!order) continue;
            const claimed = [...this.tideClaims.values()].filter(claim => claim.berth === berth && claim.index === status.index).length;
            const seats = order[1] - status.loaded - claimed;
            const candidates = this.state.ring.filter(crate => crate.kind === order[0] && !this.tideClaims.has(crate.id))
                .sort((left, right) => this.distanceToRamp({ crate: left, berth }) - this.distanceToRamp({ crate: right, berth }));
            for (const crate of candidates.slice(0, Math.max(0, seats))) {
                this.tideClaims.set(crate.id, { berth, index: status.index });
            }
        }
        this.availableTransfers = [];
        for (const crate of this.state.ring) {
            const claim = this.tideClaims.get(crate.id);
            for (const [berth, status] of this.state.berths.entries()) {
                if (this.loadings[berth] || this.vesselMotions[berth] || this.shift.orders[berth][status.index]?.[0] !== crate.kind) continue;
                if (claim && (claim.berth !== berth || claim.index !== status.index)) continue;
                if (!claim && !isBerthOpen(this.shift, berth, this.state.dispatched)) continue;
                this.availableTransfers.push({ crate, berth });
            }
        }
    }

    private nearestTransfer(): Transfer | undefined {
        let nearest: Transfer | undefined;
        let distance = Infinity;
        for (const transfer of this.availableTransfers) {
            const remaining = this.distanceToRamp(transfer);
            if (remaining < distance) {
                distance = remaining;
                nearest = transfer;
            }
        }
        return nearest;
    }

    private distanceToRamp(transfer: Transfer): number {
        const current = this.positions.get(transfer.crate.id);
        if (current === undefined) return Infinity;
        const remaining = (rampDistances[transfer.berth] - current + beltLength) % beltLength;
        return remaining < 0.0001 || beltLength - remaining < 0.0001 ? 0 : remaining;
    }

    private unload(transfer: Transfer, elapsed: number): void {
        const berth = transfer.berth;
        const status = this.state.berths[berth];
        const order = this.shift.orders[berth][status.index];
        const slot = deckSlot(order[1], status.loaded);
        const loadedBefore = status.loaded;
        const point = beltPoint(rampDistances[berth]);
        const { forward, reverse } = deckPaths(point.x, point.y, berthX[berth], rampY, deckLaneX, slot, shipScaleX, shipScaleY);
        this.positions.delete(transfer.crate.id);
        this.target = undefined;
        const departed = load(this.shift, this.state, transfer);
        this.tideClaims.delete(transfer.crate.id);
        this.loadings[berth] = {
            kind: 'load', crate: transfer.crate, transfer, path: forward, parking: reverse,
            elapsed, duration: rampTime + shiftGearTime + parkingTime,
            order, loadedBefore, departed,
        };
        if (departed) {
            const amount = Math.min(order[1] * coinsPerCar, Number.MAX_SAFE_INTEGER - this.coinBalance);
            this.updateBalance(this.coinBalance + amount);
            this.history[this.history.length - 1].coinDelta += amount;
            this.pendingShipRewards[berth] = amount;
        }
        this.refreshTransfers();
        this.renderPanel();
    }

    private moveVessel(berth: number, order: Order, kind: VesselMotion['kind']): void {
        const incoming = kind === 'arrival';
        this.audio?.play(incoming ? 'arrival' : 'departure');
        const vessel = this.vessel(this.sailingLayer, berth, order, incoming ? 0 : order[1]);
        const { node, opacity } = vessel;
        const endY = incoming ? shipY : this.screenTop + vesselSternOffset + 24;
        const duration = incoming ? arrivalTime : (endY - shipY) / departureSpeed;
        if (incoming) {
            node.setPosition(berthX[berth], arrivalStartY);
            opacity.opacity = 0;
        } else {
            this.departureWakes[berth] = { x: berthX[berth], elapsed: 0, endY, duration };
        }
        this.vesselMotions[berth] = { kind, berth, node, opacity, order, elapsed: 0, endY, duration };
        this.refreshTransfers();
        this.hint = incoming ? 'docking' : 'departing';
        this.renderPanel();
    }

    private advanceVesselMotion(motion: VesselMotion, step: number): void {
        const { berth, node, opacity } = motion;
        const incoming = motion.kind === 'arrival';
        motion.elapsed += step;
        const t = Math.min(1, motion.elapsed / motion.duration);
        const x = berthX[berth];
        if (incoming) {
            const remaining = (1 - t) * (1 - t);
            node.setPosition(x, shipY + (arrivalStartY - shipY) * remaining);
            opacity.opacity = Math.min(255, Math.round(255 * t / 0.22));
        } else {
            const beyond = Math.max(0, motion.elapsed - motion.duration);
            const y = shipY + (motion.endY - shipY) * departureProgress(t) + beyond * departureSpeed * 1.68;
            node.setPosition(x, y);
            // The whole stern and its shadow must leave the current viewport before the pooled ship is hidden.
            if (y - vesselSternOffset <= this.screenTop) return;
        }
        if (incoming && t < 1) return;
        if (incoming) {
            node.setParent(this.panel!.berths[berth].details.node);
            node.setPosition(x, shipY);
            opacity.opacity = 255;
        } else {
            opacity.opacity = 0;
        }
        this.vesselMotions[berth] = undefined;
        if (!incoming) this.rewardDeparture(berth, motion.order[1]);
        const next = this.shift.orders[berth][this.state.berths[berth].index];
        if (!incoming && next) {
            this.moveVessel(berth, next, 'arrival');
            return;
        }
        this.hint = incoming ? 'berthed' : 'sailed';
        this.resolveTurn();
    }

    private updateBalance(balance: number): void {
        if (this.practicing) {
            this.practiceBalance = balance;
            return;
        }
        // Older builds require the lighthouse field before they will read this wallet.
        sys.localStorage.setItem(harborSaveKey, JSON.stringify({ coins: balance, lighthouseLit: true }));
        this.savedBalance = balance;
    }

    private rewardDeparture(berth: number, cars: number): void {
        const x = berthX[berth];
        const amount = this.pendingShipRewards[berth];
        this.pendingShipRewards[berth] = 0;
        if (!amount) return;
        this.audio?.play('coins');
        const label = this.text(this.coinLayer, `+${amount}`, x, coinSourceY + 25, 32, '#FFE988', 120);
        this.outlined(label, '#754422', 4);
        const paths = coinPaths(x, coinSourceY, coinTargetX, this.shiftBalanceY + 1, Math.min(8, 4 + cars));
        this.coinBursts.push({
            x, amount, paths, collected: 0, elapsed: 0,
            label: label.node, opacity: label.node.addComponent(UIOpacity),
        });
    }

    private advanceCoins(step: number): void {
        if (!this.coinBursts.length && this.coinPulse <= 0 && !this.pendingResult) return;
        this.coinPulse = Math.max(0, this.coinPulse - step);
        this.coinArt.clear();
        this.coinBursts = this.coinBursts.filter(burst => {
            burst.elapsed += step;
            const gathered = paintCoinFlight(this.coinArt, burst.paths, burst.elapsed, burst.amount);
            if (gathered > burst.collected) this.coinPulse = coinPulseTime;
            burst.collected = gathered;
            const pop = Math.min(1, burst.elapsed / 0.62);
            burst.label.setPosition(burst.x, coinSourceY + 25 + 38 * (1 - (1 - pop) ** 2));
            burst.opacity.opacity = Math.round(255 * (1 - pop ** 3));
            if (gathered < burst.amount) return true;
            burst.label.removeFromParent();
            burst.label.destroy();
            return false;
        });
        this.balanceLabel.string = String(this.visibleCoins());
        const bounce = Math.sin(Math.PI * this.coinPulse / coinPulseTime);
        this.balanceLabel.node.parent!.setScale(1 + bounce * 0.11, 1 + bounce * 0.11, 1);
        if (bounce > 0) coinGlint(this.coinArt, coinTargetX + 12, this.shiftBalanceY + 10, bounce * 10);
        if (this.pendingResult && !this.coinBursts.length && this.coinPulse <= 0) {
            const result = this.pendingResult;
            this.pendingResult = undefined;
            this.finish(result);
        }
    }

    private drawCar(crate: Crate, x: number, y: number, heading: number, length = roadCarLength, widthRatio = 1): void {
        let node = this.cargoNodes.get(crate.id);
        if (!node) {
            const art = this.art(this.cargoLayer, 'Car');
            car(art, 0, 0, roadCarLength, crate.kind);
            node = art.node;
            this.cargoNodes.set(crate.id, node);
        }
        node.setPosition(x, y);
        node.setRotationFromEuler(0, 0, heading - 90);
        const scale = length / roadCarLength;
        node.setScale(scale * widthRatio, scale, 1);
    }

    private drawDrive(flight: LoadDrive | MergeDrive | ShoreDrive, step: number): void {
        const t = flight.elapsed / flight.duration;
        let pose: CarPose;
        let length = roadCarLength;
        let widthRatio = 1;
        let idling = false;
        if (flight.kind === 'load') {
            if (flight.elapsed < rampTime) {
                const progress = driveProgress(flight.elapsed / rampTime, loopSpeed * rampTime / flight.path.length);
                pose = flight.path.at(progress);
                const deck = driveProgress(progress / 0.39);
                length += (parkedCarLength - length) * deck;
                widthRatio += (parkedCarWidthRatio - 1) * deck;
            } else {
                const reverse = (flight.elapsed - rampTime - shiftGearTime) / parkingTime;
                pose = flight.parking.at(driveProgress(reverse));
                pose.heading += 180;
                length = parkedCarLength;
                widthRatio = parkedCarWidthRatio;
                idling = reverse <= 0 || reverse > 0.9;
            }
        } else if (flight.kind === 'merge') {
            pose = flight.path.at(driveProgress(t, 0, loopSpeed * flight.duration / flight.path.length));
        } else {
            pose = flight.path.at(driveProgress(t, 0.55));
            length = queueCarLength + (roadCarLength - queueCarLength) * driveProgress((t - 0.12) / 0.76);
            idling = t >= 1;
            const advance = driveProgress((t - 0.46) / 0.50);
            flight.queue.forEach((node, i) => {
                node.setPosition(this.laneX(flight.lane), laneY - queueViewY - (i + 1 - advance) * queuePitch);
            });
        }
        this.drawCar(flight.crate, pose.x, pose.y, pose.heading, length, widthRatio);
        if (idling || !step || this.exhaustClock > 0) return;
        this.exhaustClock = flight.kind === 'load' && flight.elapsed >= rampTime ? 0.15 : 0.085;
        const heading = pose.heading * Math.PI / 180;
        this.emitExhaust(pose.x, pose.y, Math.cos(heading), Math.sin(heading), length, widthRatio);
    }

    private emitExhaust(x: number, y: number, dx: number, dy: number,
        length = roadCarLength, widthRatio = 1, scale = 1): void {
        this.exhaust.push({
            x: x - length * (0.51 * dx + 0.16 * widthRatio * dy),
            y: y - length * (0.51 * dy - 0.16 * widthRatio * dx),
            dx: -22 * dx - 8 * dy, dy: -22 * dy + 8 * dx, age: 0, scale,
        });
    }

    private drawMotion(step = 0): void {
        const g = this.motion;
        g.clear();
        const signal = capacitySignal(this.ringOccupancy, this.shift.capacity);
        conveyorLights(g, this.lightPhase, signal);
        for (let berth = 0; berth < berthX.length; berth++) {
            const status = this.state.berths[berth];
            if (!this.vesselMotions[berth] && this.shift.orders[berth][status.index] &&
                isBerthOpen(this.shift, berth, this.state.dispatched)) {
                berthLights(g, berthX[berth], this.target?.berth === berth || !!this.loadings[berth], signal);
            }
        }
        if (this.queuedLane !== undefined) this.laneCue(g, this.queuedLane, '#FFE39F', '#FFC45C26');
        const departingLane = this.shore && this.shore.elapsed < 0.16 ? this.shore.lane : undefined;
        const activeLane = this.pressedLane ?? departingLane;
        if (activeLane !== undefined) this.laneCue(g, activeLane, '#C8FFED', '#88F7DA32');
        if (this.shore && this.shore.elapsed === this.shore.duration) {
            box(g, 0, stagingY, 54, 57, 13, '#FFD26944');
        }
        for (const [id, node] of this.cargoNodes) {
            if (this.positions.has(id) || this.shore?.crate.id === id || this.merge?.crate.id === id ||
                this.loadings.some(loading => loading?.crate.id === id)) continue;
            node.removeFromParent();
            node.destroy();
            this.cargoNodes.delete(id);
        }
        const lastExhaustTime = this.loopExhaustTime;
        this.loopExhaustTime += step;
        for (const crate of this.state.ring) {
            const position = this.positions.get(crate.id);
            if (position === undefined) continue;
            const point = beltPoint(position);
            this.drawCar(crate, point.x, point.y, Math.atan2(point.dy, point.dx) * 180 / Math.PI);
            const phase = crate.id * 0.13;
            const newPuff = Math.floor((this.loopExhaustTime + phase) / loopPuffInterval) !==
                Math.floor((lastExhaustTime + phase) / loopPuffInterval);
            if (newPuff && !this.availableTransfers.some(transfer => transfer.crate.id === crate.id)) {
                this.emitExhaust(point.x, point.y, point.dx, point.dy, roadCarLength, 1, 0.86);
            }
        }
        for (const [berth, trail] of this.departureWakes.entries()) {
            if (!trail) continue;
            const motion = this.vesselMotions[berth];
            trail.elapsed = motion?.kind === 'departure' ? motion.elapsed : trail.elapsed + step;
            if (!paintDepartureWake(this.wakeArt[berth], trail.x, trail.endY, trail.elapsed, trail.duration)) {
                this.departureWakes[berth] = undefined;
            }
        }
        this.exhaustClock = Math.max(0, this.exhaustClock - step);
        if (this.shore) this.drawDrive(this.shore, step);
        if (this.merge) this.drawDrive(this.merge, step);
        for (const loading of this.loadings) if (loading) this.drawDrive(loading, step);
        this.exhaustArt.clear();
        this.exhaust = this.exhaust.filter(puff => {
            puff.age += step;
            if (puff.age >= 0.38) return false;
            smoke(this.exhaustArt, puff.x + puff.dx * puff.age, puff.y + puff.dy * puff.age, puff.age / 0.38, puff.scale);
            return true;
        });
    }

    private laneCue(g: Graphics, lane: number, stroke: string, fill: string): void {
        const x = this.laneX(lane);
        const width = 76;
        const height = queueCarLength + 12;
        box(g, x, laneY, width, height, 14, fill);
        g.lineWidth = 3;
        g.strokeColor = color(stroke);
        g.roundRect(x - width / 2, laneY - height / 2, width, height, 14);
        g.stroke();
    }

    private finishLoading(drive: LoadDrive): void {
        const berth = drive.transfer.berth;
        this.loadings[berth] = undefined;
        if (drive.departed) {
            this.moveVessel(berth, drive.order, 'departure');
            return;
        }
        this.hint = 'loaded';
        this.resolveTurn();
    }

    private resolveTurn(): void {
        this.refreshTransfers();
        this.target = this.nearestTransfer();
        if (this.target) {
            this.hint = 'matching';
        } else if (!this.busy) {
            const result = outcome(this.shift, this.state);
            if (result !== 'playing') {
                this.shore = undefined;
                this.queuedLane = undefined;
                if (result === 'cleared' && !this.practicing && this.index + 1 < shifts.length && this.unlocked <= this.index) {
                    this.unlocked = this.index + 1;
                    sys.localStorage.setItem(progressKey, String(this.unlocked));
                }
                if (this.coinBursts.length || this.coinPulse > 0) {
                    this.pendingResult = result;
                } else {
                    this.finish(result);
                }
            } else {
                this.hint ??= this.hasTide ? 'trialWaiting' : 'waiting';
            }
        }
        this.renderPanel();
    }

    private snapshot(): TurnSnapshot {
        const positions = new Map<number, number>();
        for (const crate of this.state.ring) positions.set(crate.id, this.positions.get(crate.id)!);
        return { state: copy(this.state), positions, coinDelta: 0, tideClaims: new Map(this.tideClaims) };
    }

    private toolLabel(name: string, tool: DockTool): string {
        const price = toolCost(this.state, tool);
        if (price > this.coinBalance) return this.words.toolAd(name);
        return price ? this.words.toolPrice(name, price) : this.words.toolFree(name);
    }

    private toolNeedsAd(tool: DockTool): boolean { return toolCost(this.state, tool) > this.coinBalance; }

    private useTool(tool: DockTool): void {
        if (this.home || !this.canUseTools) return;
        if (tool === 'recall' ? !this.state.ring.length : this.modal || !canShuffle(this.state)) return;
        const price = toolCost(this.state, tool);
        if (price <= this.coinBalance) this.applyTool(tool, price);
        else {
            void this.watchAd(() => this.applyTool(tool, 0));
        }
    }

    private applyTool(tool: DockTool, price: number): void {
        const previous = this.snapshot();
        if (tool === 'recall') {
            if (!recallCars(this.state)) return;
            this.positions.clear();
            this.tideClaims.clear();
            this.hint = this.hasTide ? 'trialRecall' : 'recalled';
        } else {
            if (this.modal || !shuffleWaiting(this.state)) return;
            this.hint = 'shuffled';
        }
        previous.tool = tool;
        previous.coinDelta = -price;
        if (price) {
            if (price > this.visibleCoins()) this.clearCoinEffects();
            this.updateBalance(this.coinBalance - price);
        }
        this.history.push(previous);
        this.closeModal();
        this.pressedLane = undefined;
        this.queuedLane = undefined;
        this.renderPanel();
        this.drawMotion();
    }

    private async watchAd(reward: () => void): Promise<void> {
        if (this.adBusy) return;
        const state = this.state;
        this.adBusy = true;
        this.audio?.suspend('ad', true);
        const panel = this.dialog(this.words.adLoading, this.words.adBadge, 356, false);
        videoIcon(this.art(panel, 'Rewarded video camera'), 0, -8, ink);
        this.text(panel, this.words.adLoadingDetail, 0, -71, 21, muted, 520);
        const result = await requestNativeService('reward');
        if (!this.isValid) return;
        this.audio?.suspend('ad', false);
        this.adBusy = false;
        if (this.state !== state || this.modal !== panel) return;
        this.closeModal();
        if (result === 'rewarded') {
            reward();
            return;
        }
        const blocked = outcome(this.shift, this.state) === 'blocked';
        const message = result === 'closed' ? this.words.adNotFinished : sys.isBrowser ? this.words.adWebUnavailable : this.words.adUnavailable;
        const notice = this.dialog(this.words.adNotice, this.words.adBadge, 420,
            blocked ? () => this.finish('blocked') : true);
        const detail = this.text(notice, message, 0, 0, 23, muted, 510);
        detail.enableWrapText = true;
        detail.node.getComponent(UITransform)!.setContentSize(510, 96);
        this.renderPanel();
    }

    private requestUndo(): void {
        if (!this.canUndo) return;
        if (this.undoNeedsAd) void this.watchAd(() => this.undo());
        else this.undo();
    }

    private undo(): void {
        if (!this.canUndo) return;
        const previous = this.history.pop()!;
        this.closeModal();
        const used = this.state.toolUses;
        this.state = previous.state;
        this.state.toolUses.recall = Math.max(used.recall, this.state.toolUses.recall);
        this.state.toolUses.shuffle = Math.max(used.shuffle, this.state.toolUses.shuffle);
        this.positions = previous.positions;
        this.tideClaims = previous.tideClaims;
        this.refreshTransfers();
        this.pressedLane = undefined;
        this.queuedLane = undefined;
        if (previous.coinDelta) this.updateBalance(this.coinBalance - previous.coinDelta);
        this.clearCoinEffects();
        this.exhaust = [];
        this.departureWakes = [undefined, undefined];
        this.wakeArt.forEach(art => art.clear());
        this.hint = previous.tool ? 'toolUndo' : this.hasTide ? 'trialUndo' : 'undo';
        this.renderPanel();
        this.drawMotion();
        if (!this.busy && outcome(this.shift, this.state) === 'blocked') this.finish('blocked');
    }

    private clearCoinEffects(): void {
        for (const burst of this.coinBursts) {
            burst.label.removeFromParent();
            burst.label.destroy();
        }
        this.coinBursts = [];
        this.coinPulse = 0;
        this.coinArt.clear();
    }

    private closeModal(): void {
        this.modalFrame = undefined;
        if (this.modal) {
            this.modal.removeFromParent();
            this.modal.destroy();
            this.modal = undefined;
        }
    }

    private dialog(title: string, kicker: string, height: number, close: boolean | (() => void) = true,
        systemFont = false): Node {
        this.closeModal();
        this.modal = this.child(this.stage, 'Dialog', 0, 0, 10000, 10000);
        this.modal.on(Node.EventType.TOUCH_END, () => {});
        const g = this.modal.addComponent(Graphics);
        box(g, 0, 0, 10000, 10000, 0, '#092C55BD');
        plate(g, 0, 0, 614, height, 30, 'cream');
        box(g, 0, -12, 589, height - 44, 24, cream);
        plate(g, 0, height / 2 - 82, 574, 112, 23, 'blue');
        for (const x of [-244, 244]) {
            const y = height / 2 - 85;
            dot(g, x, y, 14, '#247AB4');
            line(g, [x - 7, y, x + 7, y], 3, '#FFE380');
            line(g, [x, y - 7, x, y + 7], 3, '#FFE380');
        }
        const heading = this.text(this.modal, title, 0, height / 2 - 103, 44, '#FFF0A9', 500);
        if (systemFont) heading.useSystemFont = true;
        this.outlined(heading, '#155487', 4);
        this.text(this.modal, kicker, 0, height / 2 - 56, 18, '#D9F6FF', 480).isBold = true;
        if (close) this.button(this.modal, this.words.back, 0, -height / 2 + 60, 190, 58,
            typeof close === 'function' ? close : () => this.closeModal());
        return this.modal;
    }

    private showHelp(): void {
        if (!this.home) return;
        const words = this.words;
        const panel = this.dialog(words.helpTitle, words.helpBadge, 904, false);
        const frame = this.art(panel, 'Guide frame');
        box(frame, 0, 44, 558, 534, 24, '#144263');
        box(frame, 0, 46, 551, 526, 21, '#3288AB');
        const viewport = this.child(panel, 'Guide viewport', 0, 46, 537, 512);
        viewport.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        const map = this.child(viewport, 'Guide map', 0, 27);
        map.setScale(0.51, 0.51, 1);
        this.modalFrame = guidePreview(map);
        this.modalFrame(0);
        this.text(panel, words.guideAction, 0, -257, 25, ink, 533).isBold = true;
        this.text(panel, words.guideDetail, 0, -299, 20, muted, 533);
        this.button(panel, words.tutorialEntry, -130, -392, 226, 58, () => this.startTutorial(), true);
        this.button(panel, words.back, 130, -392, 190, 58, () => this.closeModal());
    }

    private showLanguages(): void {
        const words = this.words;
        const panel = this.dialog(words.settings, words.languageBadge, 900);
        this.text(panel, words.language, 0, 264, 20, muted, 430).isBold = true;
        const options: readonly [LanguagePreference, string][] = [
            ['system', this.words.systemLanguage], ['en', 'English'], ['zh-CN', '简体中文'],
        ];
        options.forEach(([language, label], index) => {
            this.button(panel, label, 0, 207 - index * 76, 434, 62, () => {
                this.languagePreference = language;
                this.language = resolveLanguage(language, sys.languageCode);
                if (language === 'system') sys.localStorage.removeItem(languageKey);
                else sys.localStorage.setItem(languageKey, language);
                if (this.board) this.renderPanel();
                this.showHome();
            }, this.languagePreference === language);
        });
        this.audioControl(panel, 'music', words.music, -74);
        this.audioControl(panel, 'effects', words.effects, -214);
        if (this.isAndroid) {
            const privacy = this.button(panel, words.privacy, 0, -315, 244, 51, () => this.showPrivacy());
            privacy.label.useSystemFont = true;
        }
    }

    private showPrivacy(): void {
        const words = this.words;
        const panel = this.dialog(words.privacy, 'TIDE DOCK', 875, () => this.showLanguages(), true);
        const detail = this.text(panel, words.androidPrivacy, 0, -9, 22, ink, 516, Label.HorizontalAlign.LEFT);
        detail.useSystemFont = true;
        detail.enableWrapText = true;
        detail.node.getComponent(UITransform)!.setContentSize(516, 470);
        void requestNativeService('adPrivacyStatus').then(result => {
            if (result !== 'done' || !this.isValid || this.modal !== panel) return;
            const choices = this.button(panel, words.adPrivacy, 0, -284, 320, 54, () => {
                void requestNativeService('adPrivacy');
            });
            choices.label.useSystemFont = true;
        });
    }

    private audioControl(parent: Node, channel: 'music' | 'effects', title: string, y: number): void {
        const audio = this.audio!;
        const row = this.child(parent, `${channel} volume`, 0, y, 550, 112);
        const label = this.text(row, title, -94, 31, 24, ink, 340);
        label.horizontalAlign = Label.HorizontalAlign.LEFT;
        label.isBold = true;
        const percent = this.text(row, '', 230, 31, 22, muted, 83);
        const getVolume = () => channel === 'music' ? audio.musicVolume : audio.effectsVolume;
        const enabled = () => channel === 'music' ? audio.musicEnabled : audio.effectsEnabled;
        const setVolume = (value: number, commit: boolean) => {
            if (channel === 'music') audio.setMusicVolume(value, commit);
            else audio.setEffectsVolume(value, commit);
        };
        const toggle = this.button(row, '', -226, -18, 80, 54, () => {
            if (channel === 'music') audio.toggleMusic();
            else audio.toggleEffects();
            paint();
            if (channel === 'effects' && audio.effectsEnabled) audio.play('car');
        });
        const slider = this.child(row, `${channel} slider`, 48, -18, 412, 74);
        const transform = slider.getComponent(UITransform)!;
        const g = slider.addComponent(Graphics);
        const world = new Vec3();
        const local = new Vec3();
        const paint = () => {
            const value = getVolume();
            const active = enabled();
            percent.string = `${Math.round(value * 100)}%`;
            this.updateButton(toggle, active ? this.words.on : this.words.off, active, true);
            g.clear();
            box(g, 0, -2, 360, 14, 7, '#88A1A6');
            box(g, 0, 0, 360, 12, 6, '#CFD9CC');
            if (value > 0) box(g, -180 + value * 180, 0, value * 360, 12, Math.min(6, value * 180),
                active ? '#39A9BE' : '#A3B5B4');
            const x = -180 + value * 360;
            dot(g, x, -2, 18, '#8A9B95');
            dot(g, x, 0, 17, ink);
            dot(g, x, 0, 14, active ? '#FFE79A' : '#CED7CB');
            dot(g, x, 1, 7, active ? '#F5B94C' : '#A3B5B4');
        };
        let touch: number | undefined;
        const change = (event: EventTouch, commit: boolean) => {
            const point = event.getUILocation();
            transform.convertToNodeSpaceAR(world.set(point.x, point.y, 0), local);
            const value = Math.max(0, Math.min(1, Math.round((local.x / 360 + 0.5) * 100) / 100));
            setVolume(value, commit);
            paint();
        };
        slider.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
            touch = event.getID() ?? undefined;
            if (touch === undefined) return;
            audio.interact();
            change(event, false);
        }, this);
        slider.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
            if (event.getID() === touch) change(event, false);
        }, this);
        slider.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            if (event.getID() !== touch) return;
            touch = undefined;
            change(event, true);
            if (channel === 'effects' && audio.effectsEnabled) audio.play('car');
        }, this);
        slider.on(Node.EventType.TOUCH_CANCEL, (event: EventTouch) => {
            if (event.getID() !== touch) return;
            touch = undefined;
            setVolume(getVolume(), true);
        }, this);
        paint();
    }

    private showShifts(practice = this.practicing, onBack?: () => void, page?: number): void {
        const words = this.words;
        const selected = practice === this.practicing ? this.index : practice ? 0 : this.formalIndex;
        const currentPage = page ?? Math.floor((selected >= shifts.length ? this.unlocked : selected) / shiftsPerPage);
        const panel = this.dialog(practice ? words.practice : words.chooseShift, words.pickerBadge, 790, onBack ?? true);
        const first = currentPage * shiftsPerPage;
        const pages = Math.ceil(shifts.length / shiftsPerPage);
        const status = practice ? words.practiceLevels(shifts.length) : words.shiftsUnlocked(this.unlocked + 1, shifts.length);
        this.text(panel, status, 0, 229, 19, muted, 510);
        shifts.slice(first, first + shiftsPerPage).forEach((shift, slot) => {
            const index = first + slot;
            const unlocked = practice || index <= this.unlocked;
            const label = unlocked ? this.shiftName(shift) : words.locked;
            this.button(panel, `${String(index + 1).padStart(2, '0')}  ${label}`, slot % 2 ? 138 : -138,
                169 - Math.floor(slot / 2) * 111, 246, 83, () => this.selectShift(index, practice), index === selected, unlocked);
        });
        this.button(panel, words.trialEntry(this.shiftName(tideTrial)), 0, -179, 522, 75,
            () => this.selectShift(shifts.length, practice), true);
        this.button(panel, words.previousPage, -160, -264, 152, 44, () => this.showShifts(practice, onBack, currentPage - 1),
            false, currentPage > 0);
        this.text(panel, `${currentPage + 1} / ${pages}`, 0, -264, 22, ink, 116).isBold = true;
        this.button(panel, words.nextPage, 160, -264, 152, 44, () => this.showShifts(practice, onBack, currentPage + 1),
            false, currentPage + 1 < pages);
    }

    private selectShift(index: number, practice: boolean): void {
        const finished = this.board && !this.busy && !this.shore && outcome(this.shift, this.state) !== 'playing';
        if (this.board && practice === this.practicing && index === this.index && !finished) this.play(practice);
        else this.openShift(index, practice);
    }

    private finish(result: 'cleared' | 'blocked'): void {
        if (result === 'cleared') {
            if (this.isTutorial) {
                this.tutorialComplete = true;
                sys.localStorage.setItem(tutorialKey, 'done');
            }
            this.showVictory();
            return;
        }
        const words = this.words;
        const rescue = this.state.ring.length > 0;
        const height = (rescue ? 514 : 444) + (this.practicing ? 62 : 0);
        const panel = this.dialog(words.jam, this.practicing ? words.practice : words.jamBadge, height, false);
        const hold = this.hasTide ? words.trialHold : words.hold;
        this.text(panel, hold, 0, 48, 24, muted, 520);
        const undoNeedsAd = this.undoNeedsAd;
        const retry = rescue ? this.toolNeedsAd('recall') ? words.recallAdTip : words.recallJamTip
            : this.coinsNeededToUndo ? words.undoCoinsSpent : undoNeedsAd ? words.adUndoTip : words.retryTip;
        this.text(panel, retry, 0, 5, 22, muted, 520);
        if (rescue) this.button(panel, this.toolLabel(words.recallLoop, 'recall'),
            0, -80, 484, 64, () => this.useTool('recall'), true, this.canRecall, this.toolNeedsAd('recall'));
        const actionY = rescue ? -172 : -126;
        this.button(panel, words.pickShift, -128, actionY, 228, 64, () => this.showShifts(this.practicing, () => this.finish('blocked')));
        this.button(panel, undoNeedsAd ? words.adUndo : words.undo, 128, actionY, 228, 64,
            () => this.requestUndo(), !rescue, this.canUndo, undoNeedsAd);
        if (this.practicing) this.button(panel, words.home, 0, actionY - 69, 170, 48, () => this.showHome());
    }

    private showVictory(): void {
        this.savePlayClock();
        this.audio?.play('victory');
        const words = this.words;
        const last = this.index === shifts.length - 1;
        const showPicker = this.isTrial || last;
        const title = this.isTutorial ? words.tutorialSuccess : this.isTrial ? words.trialSuccess : last ? words.lastSuccess : words.success;
        const panel = this.dialog(title, this.practicing ? words.practice : words.successBadge, 570, false);
        this.text(panel, words.allLoaded(this.state.shipped), 0, 104, 25, ink, 520).isBold = true;
        this.text(panel, words.peak(this.state.peak, this.shift.capacity), 0, 70, 18, muted, 520);

        const reward = this.art(panel, 'Shift reward');
        plate(reward, 0, -13, 335, 105, 23, 'navy', false);
        paintCoin(reward, -91, -28, 21);
        this.text(panel, this.practicing ? words.practiceReward : words.shiftReward, 0, 20, 18, '#BCEEFF', 300).isBold = true;
        const amount = this.text(panel, '+0', 16, -27, 42, '#FFF1A4', 150);
        this.outlined(amount, '#113B64', 3);
        const earned = this.history.reduce((total, turn) => total + Math.max(0, turn.coinDelta), 0);
        const pick = () => this.showShifts(this.practicing, () => this.showVictory());
        if (this.isTutorial) {
            this.button(panel, words.tutorialStart, 0, -157, 374, 72, () => this.openShift(this.formalIndex, false), true);
            this.text(panel, words.tutorial.finish, 0, -222, 18, muted, 530);
        } else if (showPicker) {
            this.button(panel, words.pickShift, 0, -157, 374, 72, pick, true);
        } else {
            this.button(panel, words.nextShift, 0, -126, 374, 70, () => this.openShift(this.index + 1, this.practicing), true);
            this.button(panel, words.pickShift, this.practicing ? -104 : 0, -216, 170, 54, pick);
        }
        if (this.practicing && !this.isTutorial) this.button(panel, words.home, showPicker ? 0 : 104, -226, 170, 54, () => this.showHome());

        const celebration = this.art(panel, 'Victory confetti and fireworks');
        celebration.node.setSiblingIndex(0);
        let elapsed = 0;
        let lastFrame = -1;
        this.modalFrame = step => {
            elapsed += step;
            // Let all four horn notes and their tail finish before opening a system review sheet.
            if (elapsed >= 3.35 && sys.isNative && !this.reviewProgress.requested && this.reviewProgress.seconds >= reviewAfterSeconds) {
                this.reviewProgress.requested = true;
                this.savePlayClock();
                void requestNativeService('review');
            }
            const t = Math.min(1, elapsed / 1.18);
            const coins = Math.round(earned * (1 - (1 - t) ** 2.2));
            const value = `+${coins}`;
            if (amount.string !== value) amount.string = value;
            const frame = Math.floor(elapsed * 30);
            if (frame === lastFrame) return;
            lastFrame = frame;
            if (!paintVictory(celebration, elapsed) && elapsed >= 3.35) this.modalFrame = undefined;
        };
    }
}
