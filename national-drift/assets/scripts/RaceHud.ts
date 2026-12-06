import { firstCourseHint } from './FirstCourseHints';
import { Camera, Canvas, Color, Graphics, Label, Layers, Mask, Node, sys, UITransform, Vec2, Vec3, view } from 'cc';
import { DamageCause, DrivingSimulation } from './DrivingSimulation';
import { ControlMode, TutorialStage } from './DrivingTutorial';
import { ShowroomBounds } from './GarageShowroom';
import { clamp, HarborTrack, TrackId } from './HarborTrack';
import { challengeBonus, trackChallengeBonus, stageRewards, GarageGoal, RaceReward, timeCentiseconds, TrackProgress, trophies, Trophy } from './RaceProgression';
import { Racer, RaceSession } from './RaceSession';
import { TrophyAnchor } from './TrophyShowcase';
import { opponentGrade, VehicleId, vehicles } from './VehicleCatalog';
import { metricQuality } from './MetricScales';
import { Equipment, parts, PartSlot, partAt, slotNames, WeaponFamily, WeaponInventory, weaponNames, weaponPart, weaponStats } from './PartsCatalog';
import { GunState } from './GunBattle';
import { CarMetrics, carMetrics, gripQuality, gearById } from './EquipmentCatalog';
import { EquipmentAction, EquipmentHud, EquipmentPageState } from './EquipmentHud';
import { startLightState, StartLightState } from './StartLights';
import { CareerState, UnlockId, UnlockNotice } from './CareerProgress';
import { isChinese, localize, stageName, ui } from './Locale';
import { ammoDisplay } from './AmmoDisplay';
import { garageBackArrow, garageHeaderLayout, garageHeadingColor, garageHeadingSize } from './GarageHeader';
import { AchievementRow } from './AchievementCatalog';
import { VictoryFireworks } from './VictoryFireworks';
import { FinalLapBanner } from './FinalLapBanner';
import { drawSegmentedMeter } from './SegmentedMeter';
import { WalletCoinAnchor } from './WalletCoin';
import { TrackBackdrop } from './TrackBackdrop';
import { gameUI, drawUIPanel, drawUIButton, drawUIButtonArrow } from './GameUITheme';

export type HudAction = 'pause' | 'resume' | 'recover' | 'restart' | 'garage' | 'closeGarage' | 'buyTires'
    | 'retrySettlement' | 'previewFeiyan' | 'previewJifeng' | 'previewLeiting' | 'garagePrevious' | 'garageNext' | 'buyCar' | 'selectCar' | 'nitro' | 'fire'
    | 'equipment' | 'closeEquipment' | 'slotTires' | 'slotArmor' | 'slotWeapon'
    | 'part0' | 'part1' | 'part2' | 'part3' | 'inspectPart1' | 'inspectPart2' | 'inspectPart3'
    | 'weaponRifle' | 'weaponShotgun' | 'weaponGrenade' | 'weaponMount' | 'weaponZoomIn' | 'weaponZoomOut'
    | 'tracks' | 'closeTracks' | 'trackHarbor' | 'trackQuarry' | 'trackMountain' | 'trackWindmill' | 'trackTown' | 'trackOasis' | 'trackSnow' | 'trackTwilight' | 'confirmTrack' | `garageDot:${VehicleId}`
    | 'tutorial' | 'startTutorial' | 'skipTutorial' | 'finishTutorial' | 'sound' | 'soundLibrary'
    | 'controls' | 'closeControls' | 'controlsKeyboard' | 'controlsTouch' | 'endPractice'
    | 'nextUnlock' | 'nextStage' | 'startRace' | 'exitRace' | 'confirmExit' | 'cancelExit' | 'achievementsHarbor' | 'achievementsQuarry' | 'achievementsMountain' | 'achievementsWindmill' | 'achievementsTown' | 'achievementsOasis' | 'achievementsSnow' | 'achievementsTwilight' | 'closeAchievements' | EquipmentAction;
export type Pedal = 'gas' | 'brake';

interface ProgressDisplay {
    achievementTrack: TrackId | null;
    achievements: Record<TrackId, AchievementRow[]>;
    career: CareerState; unlock: UnlockNotice | null; unlockError: string; nextTrack: TrackId | null; carUnlocked: boolean; exitConfirm: boolean; currentTrack: TrackId;
    balance: number | null;
    tireLevel: number;
    equipment: Equipment;
    equipmentOpen: boolean;
    libraryPage: EquipmentPageState;
    partSlot: PartSlot;
    partPreview: number;
    previewWeaponFamily: WeaponFamily;
    selectedWeaponFamily: WeaponFamily;
    weaponInventory: WeaponInventory;
    weaponMounted: boolean;
    weaponModelsReady: boolean;
    bestTime: number;
    reward: RaceReward | null;
    garageGoal: GarageGoal | null;
    tracks: Record<TrackId, TrackProgress>;
    garageOpen: boolean;
    tracksOpen: boolean;
    selectedTrack: TrackId;
    garageNotice: string;
    previewCar: VehicleId;
    selectedCar: VehicleId;
    ownsJifeng: boolean;
    ownedCars: VehicleId[];
    carRequirement: string;
    ownsLeiting: boolean;
    ownsGale: boolean;
    tutorial: TutorialStage;
    controlsOpen: boolean; controlMode: ControlMode;
    tutorialStartsRace: boolean;
    soundMuted: boolean;
    pressedAction?: HudAction;
}

interface Bounds {
    x: number;
    y: number;
    w: number;
    h: number;
}

const stageShade = new Color(4, 18, 35, 35), stageHeader = new Color(4, 18, 35, 142);
const stageCard = new Color('#092135b8'), stageCardSelected = new Color('#28526bcc');
const stageGold = new Color('#f6ce73'), stageCyan = new Color('#86e4f1'), stageEdge = new Color('#6393ad77'), stageStarOff = new Color('#486579');
const stageSelectedEdge = new Color('#70d4ff');
const stageCupColors = trophies.map(cup => new Color(cup.color));
const stageMapPanel = new Color(4, 27, 47, 180);
const stageProgressFill = new Color('#133954a8');
const stageAchievementFill = new Color('#65c6df70'), stageAchievementTick = new Color('#a8d9e82c');
const stageSelectionHalo = new Color('#48b6f51e'), stageSelectionGlow = new Color('#4accff37');
const stageSelectionSweep = new Color(155, 233, 255, 0), stageSelectionSweepGlow = new Color(75, 196, 255, 0);
const stageLockColor = new Color('#9abfce'), stageLockKey = new Color('#18324a');
const ink = new Color('#081b30');
const paper = gameUI.text;
const mint = new Color('#96d6f2');
const muted = gameUI.muted;
const coral = new Color('#ff9b75');
const glass = new Color(8, 26, 44, 224);
const transparentInk = gameUI.backdrop;
const showroomPanel = new Color('#102c43');
const showroomControl = new Color('#25485f');
const raceGreen = new Color('#59ce96');
const wheelRadius = 92;
const stickRange = 71;
const gasRadius = 60;
const brakeRadius = 50;
const gasTouchRadius = 65;
const brakeTouchRadius = 58;
const nitroRadius = 48;
const nitroBlue = new Color('#53e8ff');
const nitroGold = new Color('#ffe381');
const nitroIdleRing = new Color('#6ad4eb');
const lowHealth = new Color('#ff725d');
const healthRed = new Color('#ff4f51');
const healthFaded = new Color(255, 79, 81, 128);
const fireColor = new Color('#ffd57c');
const shortcutColor = new Color('#e4a15f');
const bypassColor = new Color('#8ed6be');
const controlGlass = new Color(6, 10, 14, 138);
const controlEdge = new Color(193, 216, 225, 145);
const controlActive = new Color('#81e8ff');
const controlCutout = new Color('#182329');
const stickIdle = new Color(162, 185, 193, 110);
const gaugeGlass = new Color(9, 21, 32, 160);
const gaugeBorder = new Color('#3a566b');
const gaugeEmpty = new Color('#283e52');
const gaugeScale = new Color('#8aaec3');
const gaugeWhite = new Color('#ecfaff');
const gaugeBlue = new Color('#1d88da');
const gaugeCyan = new Color('#77f3ff');
const gaugeGlow = new Color(73, 196, 255, 45);
const countdownBlocks = [[], ['00110','01110','00110','00110','00110','00110','11111'], ['11111','00011','00011','11111','11000','11000','11111'], ['11111','00011','00011','01111','00011','00011','11111']];
const countdownWhite = new Color('#e8faff'), countdownShadow = new Color('#103d66');
const launchWordWhite = new Color('#e8faff'), launchWordShadow = new Color('#103d66');
const startLampRadii = [34, 29, 25], startLampAlphas = [16, 35, 70];
const launchCore = new Color(83, 193, 255, 0), launchGlow = new Color(36, 121, 255, 0);
const startLampRed = new Color('#ff4442'), startLampGreen = new Color('#61ef96');
const startLampRedOff = new Color('#391c22'), startLampGreenOff = new Color('#12372a');
const startLampHousing = new Color(6, 11, 16, 220), startLampTrim = new Color(101, 119, 131, 110);
const startLampGlow = new Color(255, 68, 66, 0), startLampHighlight = new Color(255, 255, 233, 92);

const hitNames: Record<DamageCause, string> = { wall: '撞到护栏', collision: '赛车碰撞', spikes: '压到刺钉', bullet: '被子弹击中', grenade: '被爆炸波及', flame: '受到火焰灼烧' };

export function formatTime(seconds: number): string {
    const cs = timeCentiseconds(seconds);
    const minutes = Math.floor(cs / 6000);
    const remainder = Math.floor(cs / 100) % 60;
    const [m, s, hundredths] = [minutes, remainder, cs % 100].map(value => value < 10 ? '0' + value : String(value));
    return m + ':' + s + '.' + hundredths;
}

export class RaceHud {
    readonly startSignal: StartLightState = startLightState('ready', 3, 0, false);
    readonly canvasNode = new Node('Race HUD');
    readonly portrait = { active: false };
    readonly showroomBounds: ShowroomBounds = { x: 0, y: 0, w: 0, h: 0 };
    readonly equipmentBounds: ShowroomBounds = { x: 0, y: 0, w: 0, h: 0 };
    readonly weaponBounds: ShowroomBounds = { x: 0, y: 0, w: 0, h: 0 };
    readonly libraryHud: EquipmentHud;
    trophyAnchor: TrophyAnchor | null = null;
    walletCoinAnchor: WalletCoinAnchor | null = null;
    private readonly root = new Node('Screen Coordinates');
    private readonly trackBackdrop: TrackBackdrop;
    private readonly fireworks = new VictoryFireworks(this.root);
    private readonly finalLapBanner = new FinalLapBanner(this.root);
    private graphic: Graphics;
    private labelParent: Node | null = null;
    private readonly trackViewport = new Node('Stage Card Viewport');
    private readonly trackContent = new Node('Stage Card Content');
    private readonly trackCards: Graphics;
    private readonly trackStrip: Bounds = { x: 0, y: 0, w: 0, h: 0 };
    private trackScroll = 0;
    private trackScrollMax = 0;
    private trackScrollSelection: TrackId | null = null;
    private trackScrollWidth = 0;
    private readonly nitroBottle: Graphics;
    private readonly labels = new Map<string, Label>();
    private readonly fittedSizes = new Map<string, { text: string; width: number; font: number; size: number }>();
    private readonly visibleLabels = new Set<string>();
    private pressedAction?: HudAction;
    private launchWasVisible = false;
    private readonly launchStreaks = Array.from({ length: 14 }, (_, i) => ({
        side: i % 2 ? -1 : 1, delay: 0, duration: 0, offset: 0, length: 0, thickness: 0,
    }));
    private readonly actions = new Map<HudAction, Bounds>();
    private readonly safe = { left: 0, right: 0, bottom: 0, top: 0 };
    private width = 0;
    private height = 0;
    private wheel = new Vec2();
    private gas = new Vec2();
    private brake = new Vec2();
    private nitro = new Vec2();
    private fire = new Vec2();

    constructor(parent: Node, private readonly tracks: Readonly<Record<TrackId, HarborTrack>>) {
        this.canvasNode.layer = Layers.Enum.UI_2D;
        parent.addChild(this.canvasNode);
        const canvasCamera = new Node('HUD Camera');
        canvasCamera.layer = Layers.Enum.UI_2D;
        this.canvasNode.addChild(canvasCamera);
        const camera = canvasCamera.addComponent(Camera);
        camera.projection = Camera.ProjectionType.ORTHO;
        camera.priority = 10;
        camera.visibility = Layers.Enum.UI_2D;
        camera.clearFlags = Camera.ClearFlag.DEPTH_ONLY;
        camera.far = 1800;
        const canvas = this.canvasNode.addComponent(Canvas);
        canvas.cameraComponent = camera;

        this.trackBackdrop = new TrackBackdrop(this.canvasNode);

        this.root.layer = Layers.Enum.UI_2D;
        this.canvasNode.addChild(this.root);
        this.graphic = this.root.addComponent(Graphics);
        this.trackViewport.layer = this.trackContent.layer = Layers.Enum.UI_2D;
        this.root.addChild(this.trackViewport);
        this.trackViewport.addComponent(UITransform).setAnchorPoint(0, 0);
        this.trackViewport.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        this.trackViewport.addChild(this.trackContent);
        this.trackCards = this.trackContent.addComponent(Graphics);
        this.trackViewport.active = false;
        this.libraryHud = new EquipmentHud(this.graphic, {
            text: (key, text, x, y, size, color, align) => this.label(key, text, x, y, size, color, align),
            action: (action, x, y, w, h) => this.actions.set(action as HudAction, { x, y, w, h }),
        });
        const bottle = new Node('Nitro Bottle Icon');
        bottle.layer = Layers.Enum.UI_2D;
        bottle.angle = -45;
        this.root.addChild(bottle);
        this.nitroBottle = bottle.addComponent(Graphics);
        this.layout();
    }

    layout(): boolean {
        const size = view.getVisibleSize();
        const { x, y, width, height } = sys.getSafeAreaRect(false);
        this.width = size.width;
        this.height = size.height;
        this.portrait.active = size.width < size.height * 1.18;
        const ui = this.canvasNode.getComponent(UITransform)!;
        ui.setContentSize(size.width, size.height);
        this.canvasNode.setPosition(size.width / 2, size.height / 2, 0);
        this.root.setPosition(-size.width / 2, -size.height / 2, 0);
        this.safe.left = clamp(x, 0, size.width * .15) + 24;
        this.safe.right = clamp(x + width, size.width * .85, size.width) - 24;
        this.safe.bottom = clamp(y, 0, size.height * .12) + 18;
        this.safe.top = clamp(y + height, size.height * .88, size.height) - 20;
        this.wheel.set(this.safe.left + wheelRadius + 16, this.safe.bottom + wheelRadius + 12);
        this.gas.set(this.safe.right - 90, this.safe.bottom + 82);
        this.brake.set(this.gas.x - 108, this.gas.y + 46);
        this.nitro.set(this.gas.x + 5, this.gas.y + 135);
        this.fire.set(this.brake.x - 7, this.brake.y + 114);
        this.nitroBottle.node.setPosition(this.nitro.x - 6, this.nitro.y - 6);
        const garageWidth = Math.min(this.safe.right - this.safe.left, 1240);
        this.showroomBounds.x = (this.safe.left + this.safe.right - garageWidth) / 2;
        this.showroomBounds.y = this.safe.bottom + 73;
        this.showroomBounds.w = garageWidth - 350;
        this.showroomBounds.h = this.safe.top - this.safe.bottom - 162;
        Object.assign(this.equipmentBounds, { x: this.safe.left, y: this.safe.bottom + 198,
            w: clamp((this.safe.right - this.safe.left) * .30, 250, 380), h: this.safe.top - this.safe.bottom - 330 });
        Object.assign(this.weaponBounds, { x: this.safe.left, y: this.safe.bottom + 181,
            w: clamp((this.safe.right - this.safe.left) * .49, 400, 700), h: this.safe.top - this.safe.bottom - 322 });
        this.libraryHud.layout(this.safe);
        return this.portrait.active;
    }

    hitWheel(point: Vec2): boolean {
        return Vec2.distance(point, this.wheel) <= wheelRadius + 14;
    }

    setScreenShake(x: number, y: number): void {
        this.root.setPosition(-this.width / 2 + x, -this.height / 2 + y, 0);
    }

    readStick(point: Vec2, out: Vec2): void {
        const x = point.x - this.wheel.x;
        const y = point.y - this.wheel.y;
        const distance = Math.hypot(x, y);
        const strength = clamp((distance / stickRange - .13) / .87, 0, 1);
        if (strength === 0) out.set(0, 0);
        else out.set(x * strength / distance, y * strength / distance);
    }

    hitPedal(point: Vec2): Pedal | null {
        const gasDistance = Vec2.distance(point, this.gas);
        const brakeDistance = Vec2.distance(point, this.brake);
        if (gasDistance <= gasTouchRadius && (brakeDistance > brakeTouchRadius || gasDistance <= brakeDistance)) {
            return 'gas';
        }
        return brakeDistance <= brakeTouchRadius ? 'brake' : null;
    }

    hitNitro(point: Vec2): boolean {
        return Vec2.distance(point, this.nitro) <= nitroRadius + 3;
    }

    hitFire(point: Vec2): boolean {
        return Vec2.distance(point, this.fire) <= 47;
    }

    hitAction(point: Vec2): HudAction | null {
        for (const [action, rect] of this.actions) {
            if (point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h) {
                return action;
            }
        }
        return null;
    }

    hitTrackStrip(point: Vec2): boolean {
        const r = this.trackStrip;
        return this.trackViewport.active && point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h;
    }

    get trackScrollOffset(): number { return this.trackScroll; }

    scrollTracks(offset: number): void { this.trackScroll = clamp(offset, 0, this.trackScrollMax); }

    hitShowroom(point: Vec2, equipment = false, weapon = false): boolean {
        const { x, y, w, h } = equipment ? this.libraryHud.itemBounds : this.showroomBounds;
        return point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;
    }

    paint(race: RaceSession, stick: Vec2, pedal: Pedal | null, markers: readonly Vec3[], progress: ProgressDisplay): void {
        this.pressedAction = progress.pressedAction;
        this.visibleLabels.clear();
        this.drawFrame(race, stick, pedal, markers, progress);
        if (race.practice && race.phase !== 'paused' && !this.portrait.active
            && progress.tutorial !== 'complete') this.drawTutorial(progress.tutorial, progress.soundMuted, progress.controlMode, progress.tutorialStartsRace);
        for (const [key, label] of this.labels) label.node.active = this.visibleLabels.has(key);
    }

    updateFinalLap(race: RaceSession, visible: boolean): void {
        this.finalLapBanner.present(visible && race.phase === 'racing' && !race.practice && !this.portrait.active ? race.finalLapElapsed : null,
            this.width, this.height, this.safe.top);
    }

    hideBackdrop(): void { this.trackBackdrop.present(null, 0, 0); this.finalLapBanner.hide(); }
    clearActions(): void { this.actions.clear(); }

    destroy(): void { this.trackBackdrop.destroy(); this.labels.clear(); this.fittedSizes.clear(); this.visibleLabels.clear(); this.actions.clear(); this.canvasNode.destroy(); }

    private drawFrame(race: RaceSession, stick: Vec2, pedal: Pedal | null, markers: readonly Vec3[], progress: ProgressDisplay): void {
        this.trackBackdrop.present(progress.tracksOpen ? progress.selectedTrack : null, this.width, this.height);
        this.graphic.clear();
        this.trackCards.clear();
        this.trackViewport.active = false;
        if (!progress.tracksOpen) this.trackScrollSelection = null;
        this.actions.clear();
        this.trophyAnchor = null;
        this.walletCoinAnchor = null;
        const { left, right, bottom, top } = this.safe;
        const middle = this.width / 2;
        const { player: sim, phase, standings, track } = race;
        Object.assign(this.startSignal, startLightState(phase, race.countdown, sim.time, race.practice));
        const place = standings.findIndex(racer => racer.id === 0) + 1;
        const overlay = phase === 'paused' || phase === 'finished';
        const wreck = phase === 'wrecked';
        this.nitroBottle.node.active = !overlay && !wreck && !progress.garageOpen && !progress.equipmentOpen && !progress.tracksOpen
            && !this.portrait.active && progress.tutorial !== 'welcome' && progress.tutorial !== 'complete';

        if (this.portrait.active) {
            this.rect(0, 0, this.width, this.height, 0, glass);
            this.label('portrait', '请横屏驾驶', middle, this.height / 2, 38, paper);
            return;
        }
        if (progress.controlsOpen) { this.drawControls(progress.controlMode); return; }
        if (progress.tutorial === 'welcome' || progress.tutorial === 'complete') {
            this.drawTutorial(progress.tutorial, progress.soundMuted, progress.controlMode, progress.tutorialStartsRace);
            return;
        }
        if (progress.unlock) { this.drawUnlock(progress.unlock, progress.career.pending.length, progress.unlockError); return; }
        if (progress.exitConfirm) { this.drawExitConfirm(); return; }
        if (progress.achievementTrack) { this.drawAchievements(progress.achievementTrack, progress.achievements[progress.achievementTrack]); return; }
        if (progress.equipmentOpen) {
            this.libraryHud.draw(progress.libraryPage, this.safe);
            return;
        }
        if (progress.garageOpen) {
            this.garage(progress, phase === 'finished');
            return;
        }
        if (progress.tracksOpen) {
            this.trackPicker(track, progress, phase === 'finished');
            return;
        }

        if (!overlay && !wreck) this.racerMarkers(standings, markers);

        this.rect(left, top - 82, 280, 82, 12, glass);
        this.label('harbor', stageName(track.id), left + 140, top - 23, 22, mint);
        this.label('place', race.practice ? ui('单车练习', 'Practice') : ui('第 ' + place + ' / ' + standings.length + ' 名', place + ' / ' + standings.length),
            left + 82, top - 55, 26, paper);
        this.label('time', formatTime(sim.time), left + 219, top - 55, 21, mint);

        if (wreck) {
            this.rect(middle - 162, top - 62, 324, 49, 10, glass);
            this.label('wrecked', '车辆损毁 · 退出比赛', middle, top - 38, 26, lowHealth);
            return;
        }

        if (!overlay) this.button(race.practice ? 'endPractice' : 'exitRace', race.practice ? ui('结束练习', 'End practice') : ui('退出比赛', 'Exit race'), right - 164, top - 55, 164, 55, false, true, showroomControl);
        this.miniMap(track, right - 178, top - 188, 178, 123, race.racers);
        if (!overlay) {
            this.drawSpeaker(right - 27, top - 225, progress.soundMuted);
            if (phase === 'racing') this.button('recover', '↺', right - 178, top - 250, 62, 52, false, true, controlGlass);
            if ((phase === 'ready' || phase === 'countdown') && !race.practice && progress.balance !== null) {
                const level = progress.tracks[track.id];
                this.rect(left, top - 174, 310, 76, 8, glass);
                this.label('readyChallenge', this.challengeTarget(track.id, level), left + 155, top - 121, 23, paper);
                this.label('readyChallengeState', level.challengeComplete ? ui('挑战奖励已领取', 'Challenge reward claimed') : track.id === 'quarry' && level.bestTime === 0 ? ui('建立成绩 · 完赛 +', 'Set a time · Finish +') + stageRewards.quarry.finish : ui('额外奖励  +', 'Bonus  +') + trackChallengeBonus(track.id) + ui(' 金币', ' coins'), left + 155, top - 151, 21, mint);
            }
        }

        const hint = !race.practice && phase === 'racing' ? firstCourseHint(track, sim, race.supplies.items) : null;
        if (hint && !overlay && !this.startSignal.visible) {
            const width = Math.min(510, this.width - 650), text = ui(hint.zh, hint.en);
            this.rect(middle - width / 2, top - 60, width, 52, 9, glass);
            const measured = this.label('note', text, middle, top - 34, 23, hint.warning ? coral : mint);
            if (measured > width - 24) this.label('note', text, middle, top - 34, Math.max(16, 23 * (width - 24) / measured), hint.warning ? coral : mint);
        }

        const steering = stick.x !== 0 || stick.y !== 0;
        this.circle(this.wheel, wheelRadius, controlGlass, steering ? controlActive : controlEdge);
        const knob = new Vec2(this.wheel.x + stick.x * 51, this.wheel.y + stick.y * 51);
        this.circle(knob, 34, steering ? controlActive : stickIdle, null);
        this.circle(this.brake, brakeRadius, controlGlass, pedal === 'brake' ? controlActive : controlEdge);
        this.circle(this.gas, gasRadius, controlGlass, pedal === 'gas' ? controlActive : controlEdge);
        this.drawPedalIcons(pedal);
        if (!overlay) {
            this.drawNitro(sim);
            if ((!race.practice || progress.tutorial === 'fire') && race.racers[0].gun.level > 0) this.drawFire(race.racers[0].gun);
        }

        this.drawSpeedometer(sim, middle, bottom + 6);

        const launching = this.startSignal.visible && this.startSignal.green;
        if (launching && !this.launchWasVisible) this.prepareLaunchStreaks();
        this.launchWasVisible = launching;
        if (this.startSignal.visible) {
            this.drawStartLights(middle);
            this.drawStartCountdown(race, middle);
        }

        if (!overlay) return;
        const y = this.height / 2;
        this.rect(0, 0, this.width, this.height, 0, transparentInk);
        if (phase === 'finished') {
            this.results(track, standings, place, progress, middle, y);
        } else {
            drawUIPanel(this.graphic, middle - 310, y - 182, 620, 364);
            this.label('modalTitle', '比赛暂停', middle, y + 120, 36, gameUI.text);
            this.fitLabel('modalTime', race.practice ? '单车练习' : track.name + ' · ' + track.laps + ' 圈竞速', middle, y + 70, 26, gameUI.text, 550);
            this.label('modalBest', '继续后回到比赛', middle, y + 22, 24, gameUI.muted);
            const showSecondary = race.practice || !sys.isNative;
            this.button('sound', progress.soundMuted ? '声音 关' : '声音 开', middle - (showSecondary ? 272 : 127), y - 42, 254, 44, false);
            if (showSecondary) this.button(race.practice ? 'skipTutorial' : 'soundLibrary', race.practice ? '跳过教学' : '音效库', middle + 18, y - 42, 254, 44, false);
            this.button('restart', '重新开始', middle - 272, y - 135, 254, 62, false);
            this.button('resume', '继续驾驶', middle + 18, y - 135, 254, 62, true);
        }
    }

    private drawControls(mode: ControlMode): void {
        const { top, bottom } = this.safe, width = Math.min(1100, this.safe.right - this.safe.left);
        const x = (this.width - width) / 2, demoWidth = width * .43, contentTop = top - 112;
        const g = this.graphic, keyboard = mode === 'keyboard';
        this.rect(0, 0, this.width, this.height, 0, ink);
        const heading = garageHeaderLayout(), unit = heading.unit;
        garageBackArrow(g, heading.x - 15 * unit, heading.y, unit);
        this.actions.set('closeControls', { x: heading.x - 12 * unit, y: heading.y - 22 * unit, w: 44 * unit, h: 44 * unit });
        this.label('controls-title', ui('操作说明', 'Controls'), heading.x + 46 * unit, heading.y, heading.font, garageHeadingColor, 'left');
        this.button('controlsKeyboard', ui('键盘', 'Keyboard'), x + width - 310, top - 54, 145, 48, keyboard, true, showroomControl);
        this.button('controlsTouch', ui('触控', 'Touch'), x + width - 145, top - 54, 145, 48, !keyboard, true, showroomControl);
        this.rect(x, top - 74, width, 2, 0, showroomControl);
        drawUIPanel(this.graphic, x, contentTop - 350, demoWidth, 350, true);
        this.label('controls-device', keyboard ? ui('键盘驾驶', 'Keyboard driving') : ui('双手触控', 'Touch driving'), x + demoWidth / 2, contentTop - 33, 25, paper);
        const dx = x + demoWidth / 2, dy = contentTop - 180;
        if (keyboard) {
            const cap = (key: string, px: number, py: number, w = 58) => {
                this.rect(px - w / 2, py - 27, w, 54, 7, showroomControl);
                this.label('controls-key-' + key, key, px, py, 26, paper);
            };
            cap('W', dx, dy + 59); cap('A', dx - 68, dy - 4); cap('S', dx, dy - 4); cap('D', dx + 68, dy - 4);
            cap('SPACE', dx - 60, dy - 86, 170); cap('N', dx + 69, dy - 86); cap('E', dx + 137, dy - 86);
            this.label('controls-hint', ui('方向键也可驾驶', 'Arrow keys work too'), dx, contentTop - 321, 22, muted);
        } else {
            const phoneWidth = Math.min(demoWidth - 38, 420), phoneX = dx - phoneWidth / 2;
            this.rect(phoneX, dy - 105, phoneWidth, 218, 18, ink);
            const circle = (px: number, py: number, radius: number) => {
                g.circle(px, py, radius); g.fillColor = controlGlass; g.fill(); g.lineWidth = 3; g.strokeColor = controlEdge; g.stroke();
            };
            const wheelX = phoneX + 63, wheelY = dy - 46, gasX = phoneX + phoneWidth - 44;
            circle(wheelX, wheelY, 38); circle(wheelX + 8, wheelY + 8, 14);
            circle(gasX, wheelY - 10, 27); circle(gasX - 55, wheelY + 13, 24);
            circle(gasX, wheelY + 57, 22); circle(gasX - 58, wheelY + 79, 21);
            this.label('controls-touch-gas', '▦', gasX, wheelY - 10, 29, paper);
            this.label('controls-touch-brake', '≡', gasX - 55, wheelY + 13, 33, paper);
            this.label('controls-touch-nitro', 'ϟ', gasX, wheelY + 57, 30, nitroBlue);
            g.circle(gasX - 58, wheelY + 79, 9); g.strokeColor = fireColor; g.lineWidth = 2.5; g.stroke();
            g.moveTo(gasX - 72, wheelY + 79); g.lineTo(gasX - 44, wheelY + 79);
            g.moveTo(gasX - 58, wheelY + 65); g.lineTo(gasX - 58, wheelY + 93); g.stroke();
            this.rect(dx - 23, dy - 9, 46, 74, 8, mint); this.rect(dx - 17, dy + 15, 34, 26, 4, showroomControl);
            this.label('controls-left-hand', ui('左手转向', 'Steer'), wheelX, dy + 82, 22, mint);
            this.label('controls-right-hand', ui('右手操作', 'Pedals & actions'), phoneX + phoneWidth - 90, dy + 82, 21, mint);
            this.label('controls-hint', ui('摇杆跟随路线方向控制车头', 'Aim the stick along the road'), dx, contentTop - 321, 21, muted);
        }
        const rx = x + demoWidth + 42, rw = width - demoWidth - 42;
        const rows = [
            [ui('驾驶', 'Drive'), keyboard ? 'W / ↑ · A D / ← →' : ui('摇杆 + 油门', 'Stick + accelerator'), keyboard ? ui('按住油门加速，\n左右键调整车头。', 'Hold throttle and steer left or right.') : ui('左手摇杆指向路线，\n右手按住油门。', 'Aim the left stick along the road.\nHold the accelerator on the right.')],
            [ui('刹车与倒车', 'Brake & reverse'), keyboard ? 'SPACE / S / ↓' : ui('横纹踏板', 'Striped pedal'), ui('行驶中刹车并转向可漂移。\n停车或顶墙后按住刹车可倒车。', 'Brake and steer at speed to drift.\nHold brake at rest to reverse.')],
            [ui('氮气', 'Nitro'), keyboard ? 'N' : ui('闪电气瓶', 'Lightning bottle'), ui('漂移积攒氮气，按钮亮起后使用。', 'Drift to charge.\nUse when the bottle glows.')],
            [ui('开火', 'Fire'), keyboard ? 'E' : ui('准星按钮', 'Crosshair button'), ui('自动武器长按，单发武器点按。\n狙击需上膛，喷火器持续耗油。', 'Hold automatics; tap single-shot weapons.\nSniper cycles the bolt; flames consume fuel.')],
        ];
        rows.forEach(([title, key, detail], i) => {
            const y = contentTop - i * 93;
            this.label('controls-row-title-' + i, title, rx, y - 15, 25, paper, 'left');
            this.label('controls-row-key-' + i, key, rx + rw, y - 15, 22, mint, 'right');
            this.label('controls-row-detail-' + i, detail, rx, y - 54, 22, muted, 'left');
            if (i < 3) this.rect(rx, y - 86, rw, 1, 0, showroomControl);
        });
        this.label('controls-utilities', keyboard ? ui('C 复位赛车   R 重赛   Esc / P 退出确认', 'C Recover   R Restart   Esc / P Exit prompt')
            : ui('右上角退出比赛，地图下方切换音效。', 'Exit at the top right; sound is below the map.'), x, bottom + 135, 23, paper, 'left');
        this.label('controls-practice-note', ui('练习不扣生命、不结算金币。\n训练弹药独立，不影响正式比赛。', 'Safe practice; no coins awarded.\nTraining ammo is separate.'), x, bottom + 82, 21, muted, 'left');
        this.button('startTutorial', ui('开始练习', 'Practice'), x + width - 230, bottom + 42, 230, 60, true);
    }

    private drawTutorial(stage: TutorialStage, soundMuted: boolean, mode: ControlMode, startsRace: boolean): void {
        if (!stage) return;
        const center = this.width / 2;
        const g = this.graphic;
        if (stage === 'welcome' || stage === 'complete') {
            this.actions.clear();
            const y = this.height / 2;
            const width = Math.min(600, this.width - 48);
            this.rect(0, 0, this.width, this.height, 0, transparentInk);
            drawUIPanel(this.graphic, center - width / 2, y - 188, width, 376);
            this.label('tutorialTitle', stage === 'welcome' ? '先熟悉一下驾驶' : '练习完成', center, y + 130, 36, gameUI.text);
            this.label('tutorialBody', stage === 'welcome' ? ui('驾驶 → 漂移 → 氮气 → 开火', 'Drive → Drift → Nitro → Fire')
                : '现在可以上场争夺奖杯了', center, y + 75, 26, paper);
            this.label('tutorialDetail', stage === 'welcome' ? ui('完成动作即可进入下一步\n可随时跳过', 'Complete each action to continue.\nYou can skip at any time.')
                : ui('比赛拿金币，升级轮胎，购买新车', 'Earn coins, upgrade tyres and buy new cars.'), center, y + 18, 24, muted);
            this.button('sound', soundMuted ? '声音 关' : '声音 开', center - 75, y - 73, 150, 38, false);
            if (stage === 'welcome') {
                this.button('skipTutorial', '直接比赛', center - 260, y - 152, 242, 62, false);
                this.button('startTutorial', '开始练习', center + 18, y - 152, 242, 62, true);
            } else this.button('finishTutorial', startsRace ? ui('开始比赛', 'Race') : ui('返回车库', 'Back to Garage'), center - 125, y - 152, 250, 62, true);
            return;
        }
        const index = stage === 'drive' ? 0 : stage === 'brake' ? 1 : stage === 'nitro' ? 2 : 3;
        const titles = [ui('转向与油门', 'Steer & accelerate'), ui('刹车漂移', 'Drift'), ui('氮气喷射', 'Nitro'), ui('开火', 'Fire')];
        const bodies = mode === 'keyboard' ? [
            ui('按住 W / ↑，配合 A、D / ←、→ 转向\n轻轻调整车头，让赛车跑起来', 'Hold W / ↑ and steer with A / D.\nTurn gently while accelerating.'),
            ui('先加速，再按空格或 S 并转向\n漂移会留下胎痕并积攒氮气', 'Accelerate, then hold Space / S\nand steer to drift.'),
            ui('练习氮气已充满，按 N 喷射\n蓝色火焰会从两个排气口喷出', 'Nitro is full. Press N to boost.\nWatch the twin blue exhaust flames.'),
            ui('自动武器按住 E，单发武器点按 E\n弹药有限，拾取弹夹可以补充', 'Hold E to fire. Ammo is limited.\nPick up magazines to refill it.'),
        ] : [
            ui('左手摇杆指向前方路线\n右手按住油门，让赛车跑起来', 'Aim the left stick along the road.\nHold the accelerator on the right.'),
            ui('先加速，再按横纹刹车踏板并转向\n漂移会留下胎痕并积攒氮气', 'Accelerate, then brake and steer.\nDrifting charges nitro.'),
            ui('练习氮气已充满\n点击油门上方亮起的闪电气瓶', 'Nitro is full for practice.\nTap the glowing lightning bottle.'),
            ui('自动武器长按准星，单发武器点按\n弹药有限，拾取弹夹可以补充', 'Hold the crosshair button to fire.\nMagazines refill limited ammo.'),
        ];
        const top = this.width < 1100 ? this.safe.top - 178 : this.safe.top;
        const width = 500;
        drawUIPanel(this.graphic, center - width / 2, top - 166, width, 166, true);
        this.label('tutorialStep', (index + 1) + ' / 4  ' + titles[index], center, top - 24, 25, mint);
        this.label('tutorialInstruction', bodies[index], center, top - 76, 22, paper);
        this.button('skipTutorial', '跳过教学', center - 82, top - 155, 164, 40, false);
        const highlights = stage === 'drive' ? [this.wheel, this.gas] : stage === 'brake' ? [this.brake] : stage === 'nitro' ? [this.nitro] : [this.fire];
        for (const point of highlights) {
            const radius = point === this.wheel ? wheelRadius : point === this.gas ? gasRadius
                : point === this.brake ? brakeRadius : nitroRadius;
            g.circle(point.x, point.y, radius + 7);
            g.lineWidth = 3;
            g.strokeColor = controlActive;
            g.stroke();
        }
    }

    private drawSpeedometer(sim: DrivingSimulation, center: number, y: number): void {
        const leftLimit = this.wheel.x + wheelRadius + 14;
        const rightLimit = this.brake.x - brakeTouchRadius - 11;
        const available = rightLimit - leftLimit;
        const width = clamp(available, 192, 258);
        const middle = available < width ? (leftLimit + rightLimit) / 2
            : clamp(center, leftLimit + width / 2, rightLimit - width / 2);
        const left = middle - width / 2;
        const right = middle + width / 2;
        const g = this.graphic;
        g.moveTo(left, y + 13);
        g.lineTo(left + 17, y + 74);
        g.lineTo(left + 29, y + 81);
        g.lineTo(right - 9, y + 81);
        g.lineTo(right, y + 72);
        g.lineTo(right - 14, y + 8);
        g.lineTo(right - 23, y + 1);
        g.lineTo(left + 9, y + 1);
        g.close();
        g.fillColor = gaugeGlass;
        g.strokeColor = gaugeBorder;
        g.lineWidth = 1.5;
        g.fill();
        g.stroke();

        const top = Math.ceil((sim.vehicle.boostSpeed + sim.boostModifier) * 3.6 / 10) * 10;
        const kmh = sim.speed * 3.6;
        const progress = clamp(kmh / top, 0, 1);
        const barWidth = width - 74;
        const barLeft = middle - barWidth / 2 - 2;
        this.drawSpeedBar(barLeft, barWidth, y, progress);

        this.label('speed-scale-min', sim.reversing ? 'R' : '0', Math.min(barLeft + 2, middle - 70), y + 27, sim.reversing ? 22 : 10, sim.reversing ? fireColor : gaugeScale);
        this.label('speed-scale-max', String(top), barLeft + barWidth - 9, y + 49, 10, gaugeScale);
        this.label('speed', String(Math.round(kmh)), middle + 8, y + 24, 42, gaugeWhite, 'gaugeValue');
        this.label('speed-unit', 'KM/H', middle + 30, y + 18, 13, gaugeScale, 'gaugeUnit');
    }

    private drawSpeedBar(x: number, width: number, y: number, progress: number): void {
        const g = this.graphic;
        const segments = 16;
        const gap = 2 / width;
        const baseline = (t: number): number => y + 36 + 25 * (1 - (1 - t) ** 2.6);
        const height = (t: number): number => 6 + 8 * t;
        const segment = (start: number, end: number, color: Color, inset = 0): void => {
            const firstY = baseline(start);
            const lastY = baseline(end);
            g.moveTo(x + start * width, firstY + inset);
            g.lineTo(x + end * width, lastY + inset);
            g.lineTo(x + end * width + 4, lastY + height(end) - inset);
            g.lineTo(x + start * width + 4, firstY + height(start) - inset);
            g.close();
            g.fillColor = color;
            g.fill();
        };
        const color = new Color();
        for (let index = 0; index < segments; index++) {
            const start = index / segments;
            const end = (index + 1) / segments - gap;
            const filled = Math.min(progress, end);
            if (filled > start) segment(start, filled, gaugeGlow, -2);
            segment(start, end, gaugeEmpty);
            if (filled <= start) continue;
            Color.lerp(color, gaugeBlue, gaugeCyan, clamp(.22 + .50 * start + .28 * filled / progress, 0, 1));
            segment(start, filled, color);
        }
        if (progress > 0) {
            const tip = x + progress * width;
            const tipY = baseline(progress);
            g.moveTo(tip, tipY - 2);
            g.lineTo(tip + 4, tipY + height(progress) + 2);
            g.strokeColor = gaugeWhite;
            g.lineWidth = 2;
            g.stroke();
        }
    }

    private healthCells(x: number, y: number, w: number, h: number, car: DrivingSimulation): void {
        if (car.health <= 0) return;
        const fade = clamp(car.hitTime / .3, 0, 1);
        const color = fade === 0 ? healthFaded : fade === 1 ? healthRed
            : new Color(healthRed.r, healthRed.g, healthRed.b, 128 + Math.round(127 * fade));
        const count = 8, gap = (w - count * h) / (count - 1), lit = Math.ceil(clamp(car.health / car.maxHealth, 0, 1) * count);
        for (let i = 0; i < count; i++) this.rect(x + i * (h + gap), y, h, h, 0,
            i < lit ? color : new Color(16, 28, 34, 145));
    }

    private finishOrder(standings: readonly Racer[], x: number, top: number): void {
        const finishers = standings.filter(({ car }) => car.finished);
        if (finishers.length === 0) return;
        this.rect(x, top - 31 - finishers.length * 27, 148, 31 + finishers.length * 27, 8, glass);
        this.label('finishOrderTitle', '已冲线', x + 74, top - 15, 17, mint);
        for (const [index, racer] of finishers.entries()) {
            const y = top - 38 - index * 27;
            this.label('finishOrderPlace-' + racer.id, String(index + 1), x + 23, y, 18, mint);
            this.label('finishOrderName-' + racer.id, racer.name, x + 86, y, 18, paper);
        }
    }

    private racerMarkers(standings: readonly Racer[], markers: readonly Vec3[]): void {
        for (const [index, { id, car }] of standings.entries()) {
            const point = markers[id];
            if (!point || car.destroyed) continue;
            const x = this.width / 2 + point.x;
            const y = this.height / 2 + point.y + 34;
            if (x < 26 || x > this.width - 26 || y < 16 || y > this.height - 28) continue;
            const overSteering = x < this.wheel.x + wheelRadius + 27 && y < this.wheel.y + wheelRadius + 24;
            const overPedals = x > this.fire.x - 64 && y < this.nitro.y + 70;
            if (overSteering || overPedals) continue;
            if (id === 0) {
                this.healthCells(x - 27.6, y + 1, 55.2, 5.5, car);
                if (car.hitTime > 0) this.label('player-health', String(Math.ceil(car.health)), x, y + 23, 19, healthRed);
                continue;
            }
            if (car.finished) {
                this.rect(x - 24, y - 9, 48, 23, 6, mint);
                this.label('finishPlace-' + id, '第' + (index + 1) + '名', x, y + 2, 16, ink);
                continue;
            }
            this.healthCells(x - 19.5, y + 1, 39, 4, car);
            if (car.hitTime > 0) this.label('health-' + id, String(Math.ceil(car.health)), x, y + 20, 18, healthRed);
        }
    }

    private drawPedalIcons(pedal: Pedal | null): void {
        const g = this.graphic;
        const brake = this.brake;
        this.rect(brake.x - 28, brake.y - 20, 56, 40, 8, pedal === 'brake' ? controlActive : paper);
        for (const offset of [-8, 0, 8]) {
            this.rect(brake.x - 20, brake.y + offset - 2.5, 40, 5, 2, controlCutout);
        }
        const gas = this.gas;
        this.rect(gas.x - 20, gas.y - 32, 40, 64, 9, pedal === 'gas' ? controlActive : paper);
        for (const offset of [-19, 0, 19]) {
            g.circle(gas.x - 7, gas.y + offset, 3);
            g.circle(gas.x + 7, gas.y + offset, 3);
        }
        g.circle(gas.x, gas.y - 10, 3);
        g.circle(gas.x, gas.y + 10, 3);
        g.fillColor = controlCutout;
        g.fill();
    }

    private drawSpeaker(x: number, y: number, mutedSound: boolean): void {
        const g = this.graphic;
        this.actions.set('sound', { x: x - 36, y: y - 34, w: 72, h: 68 });
        g.circle(x, y, 26); g.fillColor = controlGlass; g.fill();
        g.moveTo(x - 16, y - 6); g.lineTo(x - 8, y - 6); g.lineTo(x + 2, y - 15); g.lineTo(x + 2, y + 15);
        g.lineTo(x - 8, y + 6); g.lineTo(x - 16, y + 6); g.close(); g.fillColor = mutedSound ? muted : paper; g.fill();
        g.strokeColor = mutedSound ? coral : paper; g.lineWidth = 4;
        if (mutedSound) { g.moveTo(x + 9, y - 7); g.lineTo(x + 21, y + 7); g.moveTo(x + 9, y + 7); g.lineTo(x + 21, y - 7); }
        else { g.arc(x + 3, y, 10, -.75, .75, false); g.stroke(); g.arc(x + 3, y, 18, -.72, .72, false); }
        g.stroke();
    }

    private redDot(x: number, y: number): void {
        const g = this.graphic; g.circle(x, y, 7); g.fillColor = new Color('#ff5d56'); g.fill();
        g.circle(x, y, 7); g.strokeColor = new Color('#ffe5d2'); g.lineWidth = 1.2; g.stroke();
    }

    private drawExitConfirm(): void {
        const x = this.width / 2, y = this.height / 2;
        this.dialog(x, y, 660, 328);
        this.label('exit-title', ui('退出本场比赛？', 'Leave this race?'), x, y + 101, 36, gameUI.text);
        this.label('exit-detail', ui('本场进度不会保存\n退出后返回我的车库', 'Race progress will not be saved.\nReturn to your garage.'), x, y + 28, 26, gameUI.muted);
        this.button('cancelExit', ui('继续比赛', 'Continue race'), x - 290, y - 126, 272, 68, true);
        this.button('confirmExit', ui('确认退出', 'Leave race'), x + 18, y - 126, 272, 68, false);
    }

    private drawUnlock(notice: UnlockNotice, remaining: number, error: string): void {
        const x = this.width / 2, y = this.height / 2, g = this.graphic;
        this.dialog(x, y, 690, 444);
        this.label('unlock-type', isChinese ? notice.title : notice.kind === 'track' ? 'NEW STAGE' : notice.kind === 'car' ? 'NEW CAR' : 'NEW EQUIPMENT', x, y + 176, 24, fireColor);
        this.label('unlock-name', notice.name, x, y + 128, 40, paper);
        if (notice.kind === 'track') this.miniMap(this.tracks[notice.id.slice(6) as TrackId], x - 145, y + 6, 290, 88);
        else if (notice.kind === 'car') {
            this.rect(x - 110, y + 10, 220, 55, 16, new Color('#ff7752')); this.rect(x - 60, y + 51, 120, 35, 12, new Color('#c4e2e4'));
            for (const offset of [-68, 68]) { g.circle(x + offset, y + 9, 24); g.fillColor = new Color('#0b161e'); g.fill(); g.circle(x + offset, y + 9, 11); g.fillColor = paper; g.fill(); }
        } else if (notice.id === 'gear:capacity') {
            this.rect(x - 35, y - 3, 70, 86, 25, new Color('#74b6c8')); this.rect(x - 18, y + 81, 36, 13, 3, paper);
            this.rect(x - 4, y + 16, 8, 43, 1, fireColor);
        } else if (notice.id === 'gear:slick') {
            g.circle(x, y + 43, 47); g.fillColor = new Color('#0c161c'); g.fill();
            g.circle(x, y + 43, 27); g.strokeColor = new Color('#adbac2'); g.lineWidth = 11; g.stroke();
        } else {
            this.rect(x - 96, y + 28, 142, 35, 5, new Color('#91a5ad')); this.rect(x + 36, y + 39, 91, 15, 3, paper);
            this.rect(x - 29, y - 2, 26, 41, 4, new Color('#526871')); this.rect(x - 115, y + 23, 32, 45, 4, fireColor);
        }
        this.label('unlock-detail', notice.detail, x, y - 41, 26, paper);
        this.label('unlock-footer', notice.footer, x, y - 87, 25, fireColor);
        if (error) this.label('unlock-error', error, x, y - 121, 21, coral);
        this.button('nextUnlock', remaining > 1 ? ui('继续 · 还有 ' + (remaining - 1) + ' 项', 'Continue · ' + (remaining - 1) + ' more') : ui('完成', 'Done'), x - 125, y - 191, 250, 58, true);
    }

    private drawStartCountdown(race: RaceSession, x: number): void {
        const go = race.phase === 'racing', digit = Math.max(1, Math.min(3, Math.ceil(race.countdown)));
        const elapsed = go ? race.player.time : 3 - race.countdown;
        const beat = go ? elapsed : elapsed % 1;
        const scale = 1 + .14 * (1 - Math.min(1, beat / .16));
        const y = this.height * .54;
        if (go) {
            this.drawLaunchStreaks(elapsed, y);
            const exit = Math.max(0, (elapsed - .52) / .26), wordX = x + exit * exit * 105;
            const alpha = Math.round(255 * (1 - Math.min(1, exit)));
            launchWordWhite.a = launchWordShadow.a = alpha;
            this.label('startCountdownGoShadow', ui('开始！', 'GO!'), wordX + 4, y - 4, 86, launchWordShadow);
            this.label('startCountdownGo', ui('开始！', 'GO!'), wordX, y, 86, launchWordWhite);
            for (const key of ['startCountdownGoShadow', 'startCountdownGo']) {
                const label = this.labels.get(key)!;
                label.node.setScale(scale, scale * (1 - .08 * exit), 1);
            }
            return;
        }
        const cell = 16 * scale, rows = countdownBlocks[digit];
        // Solid square strokes remain crisp without a new font or texture allocation.
        for (const shadow of [true, false]) for (let row = 0; row < rows.length; row++) {
            const offset = shadow ? 4 : 0;
            for (let col = 0; col < 5;) {
                if (rows[row][col] === '0') { col++; continue; }
                const from = col; while (col < 5 && rows[row][col] === '1') col++;
                this.rect(x + (from - 2.5) * cell + offset, y + (2.5 - row) * cell - offset,
                    (col - from) * cell, cell, 0, shadow ? countdownShadow : countdownWhite);
            }
        }
    }

    private drawStartLights(x: number): void {
        const signal = this.startSignal, g = this.graphic;
        const slide = 1 - Math.pow(1 - signal.entrance, 3), y = this.safe.top - 57 + (1 - slide) * 112;
        this.rect(x - 137, y - 43, 274, 86, 14, startLampHousing);
        this.rect(x - 120, y + 31, 240, 3, 1, startLampTrim);
        const color = signal.green ? startLampGreen : startLampRed;
        for (let i = 0; i < 3; i++) {
            const cx = x + (i - 1) * 82, on = signal.lit && (signal.green || i < signal.redCount);
            if (on) for (let j = 0; j < 3; j++) {
                startLampGlow.set(color.r, color.g, color.b, startLampAlphas[j]);
                g.circle(cx, y, startLampRadii[j]); g.fillColor = startLampGlow; g.fill();
            }
            g.circle(cx, y, 23); g.fillColor = on ? color : signal.green ? startLampGreenOff : startLampRedOff; g.fill();
            if (on) { g.circle(cx - 6, y + 7, 7); g.fillColor = startLampHighlight; g.fill(); }
            g.circle(cx, y, 25); g.strokeColor = startLampTrim; g.lineWidth = 2; g.stroke();
        }
    }

    private prepareLaunchStreaks(): void {
        for (let i = 0; i < this.launchStreaks.length; i++) {
            const line = this.launchStreaks[i];
            line.delay = Math.random() * .25;
            line.duration = .25 + Math.random() * .22;
            // Alternating rows keep the main word readable while both directions interleave.
            line.offset = (i % 7 - 3) * 37 + (Math.random() - .5) * 18;
            line.length = 85 + Math.random() * 180;
            line.thickness = 2 + Math.random() * 3;
        }
    }

    private drawLaunchStreaks(time: number, centerY: number): void {
        for (const line of this.launchStreaks) {
            const t = (time - line.delay) / line.duration;
            if (t <= 0 || t >= 1) continue;
            const fade = Math.sin(Math.PI * t), reach = this.width + line.length * 2;
            const head = line.side > 0 ? -line.length + reach * t : this.width + line.length - reach * t;
            const x = line.side > 0 ? head - line.length : head, y = centerY + line.offset;
            launchGlow.a = Math.round(25 * fade);
            this.rect(x, y - 4, line.length, line.thickness + 8, 0, launchGlow);
            for (let part = 0; part < 3; part++) {
                launchCore.a = Math.round((line.side > 0 ? part + 1 : 3 - part) * 64 * fade);
                this.rect(x + line.length * part / 3, y, line.length / 3, line.thickness, 0, launchCore);
            }
        }
    }

    private drawFire(gun: GunState): void {
        const { x, y } = this.fire, g = this.graphic;
        const color = gun.ammo <= 0 || gun.level === 0 ? muted : gun.overheated ? coral : gun.flash > 0 ? paper : fireColor;
        this.circle(this.fire, 44, controlGlass, gun.level ? color : controlEdge);
        g.circle(x, y, 15); g.strokeColor = color; g.lineWidth = 5; g.stroke();
        for (const side of [-1, 1]) {
            g.moveTo(x + side * 10, y); g.lineTo(x + side * 25, y);
            g.moveTo(x, y + side * 10); g.lineTo(x, y + side * 25);
        }
        g.stroke();
        g.circle(x, y, 3.5); g.fillColor = color; g.fill();
        if (gun.level > 0) {
            this.drawAmmo(gun);
            const part = weaponPart(gun.family, gun.level);
            const state = gun.ammo <= 0 ? gun.family === 'flame' ? ui('燃料耗尽', 'FUEL EMPTY') : ui('弹药耗尽', 'EMPTY') : gun.overheated ? ui('冷却中', 'COOLING')
                : gun.family === 'sniper' ? gun.aimRemaining > 0 ? ui('红光瞄准 ', 'LASER AIM ') + gun.aimRemaining.toFixed(1) + 's'
                    : gun.cooldown > 0 ? ui('上膛 ', 'BOLT ') + gun.cooldown.toFixed(1) + 's'
                    : gun.targetId === null ? ui('射程内无目标', 'NO TARGET') : ui('已锁定 · 单发', 'LOCKED · SINGLE')
                : gun.cooldown > .3 ? gun.cooldown.toFixed(1) + 's' : gun.family === 'flame' ? gun.flash > 0 ? ui('持续喷火', 'FLAME') : ui('按住喷火', 'HOLD TO SPRAY')
                    : part.automatic ? ui('按住连射', 'AUTO') : ui('按次单发', 'SINGLE');
            this.label('weapon-model', part.name + ' · Lv.' + gun.level, x, y + 73, 13, fireColor);
            this.label('weapon-status', state, x, y + 54, 12, gun.cooldown > 0 ? muted : fireColor);
            this.label('weapon-ammo', String(gun.ammo) + '/' + gun.capacity + (gun.family === 'flame' ? ui(' 燃料', ' FUEL') : ''), x, y - 59, 13, fireColor);
            if (gun.cooldown > 0) { g.arc(x, y, 35, Math.PI / 2, Math.PI / 2 - Math.PI * 2 * Math.min(1, gun.cooldown / part.interval), false); g.lineWidth = 2; g.strokeColor = muted; g.stroke(); }
        }
        if (gun.heat > .01) {
            g.arc(x, y, 39, Math.PI / 2, Math.PI / 2 - Math.PI * 2 * gun.heat, false);
            g.lineWidth = 3; g.strokeColor = gun.overheated ? coral : fireColor; g.stroke();
        }
    }

    private drawAmmo(gun: GunState): void {
        const { cells, fill, unit } = ammoDisplay(gun), width = 18, cellHeight = cells > 18 ? 4 : 5, gap = 2;
        const height = cells * (cellHeight + gap) - gap, x = this.fire.x - 74, bottom = this.fire.y - height / 2;
        this.rect(x - 5, bottom - 5, width + 10, height + 10, 3, controlGlass);
        fill.forEach((amount, i) => {
            const y = bottom + i * (cellHeight + gap);
            this.rect(x, y, width, cellHeight, 0, new Color(155, 171, 178, 65));
            if (amount > 0) this.rect(x, y, width * amount, cellHeight, 0, gun.ammo <= gun.capacity * .2 ? coral : fireColor);
        });
        // A compact magazine/bullet silhouette identifies the unit without adding labels.
        this.rect(x + 5, bottom - 24, 8, 13, 1, gun.ammo ? fireColor : muted);
        if (unit === 10) this.rect(x + 3, bottom - 25, 12, 3, 0, gun.ammo ? fireColor : muted);
        else this.rect(x + 6, bottom - 11, 6, 4, 2, gun.ammo ? fireColor : muted);
    }

    private drawNitro(sim: DrivingSimulation): void {
        const { x, y } = this.nitro;
        const active = sim.boost > 0;
        const ready = sim.nitroReady;
        const lit = active || ready;
        const pulse = .5 + .5 * Math.sin(sim.time * 12);
        const ring = active ? nitroBlue : ready ? nitroGold : nitroIdleRing;
        const g = this.graphic;
        if (lit) {
            g.circle(x, y, nitroRadius + 5);
            g.lineWidth = 3;
            g.strokeColor = new Color(ring.r, ring.g, ring.b, 82 + 44 * pulse);
            g.stroke();
            this.buttonFlame(x, y, sim.time, active);
        }
        this.circle(this.nitro, nitroRadius, controlGlass, lit ? ring : controlEdge);
        const start = Math.PI / 2;
        const radius = nitroRadius - 5;
        g.circle(x, y, radius);
        g.lineWidth = 5;
        g.strokeColor = new Color('#52717a');
        g.stroke();
        if (sim.nitroFill > .002) {
            g.arc(x, y, radius, start, start - Math.PI * 2 * sim.nitroFill, false);
            g.lineWidth = lit ? 7 : 6;
            g.strokeColor = ring;
            g.stroke();
        }

        this.drawNitroBottle(lit, ring);
    }

    private drawNitroBottle(lit: boolean, ring: Color): void {
        const g = this.nitroBottle;
        g.clear();
        this.rect(-8, 23, 16, 7, 2, lit ? ring : muted, g);
        this.rect(-5, 15, 10, 12, 2, lit ? nitroBlue : new Color('#688d99'), g);
        this.rect(-14, -13, 28, 34, 9, lit ? nitroBlue : new Color('#69929d'), g);
        this.rect(-10, -8, 4, 23, 2, lit ? new Color('#b6f8ff') : new Color('#87aeb7'), g);
        g.moveTo(3, 15);
        g.lineTo(-6, 1);
        g.lineTo(1, 1);
        g.lineTo(-3, -9);
        g.lineTo(9, 6);
        g.lineTo(2, 6);
        g.close();
        g.fillColor = lit ? new Color('#123845') : new Color('#253d45');
        g.fill();
    }

    private buttonFlame(x: number, y: number, time: number, active: boolean): void {
        const g = this.graphic;
        for (let i = -1; i <= 1; i++) {
            const base = x + i * 19;
            const flicker = Math.sin(time * 16 + i * 2.1);
            const top = y + 69 - Math.abs(i) * 8 + flicker * 7;
            g.moveTo(base - 13, y + 35);
            g.bezierCurveTo(base - 18, y + 50, base + flicker * 4, top - 7, base + i * 7, top);
            g.bezierCurveTo(base + 2, top - 13, base + 19, y + 55, base + 13, y + 35);
            g.close();
            g.fillColor = active ? new Color('#298fe9') : new Color('#ef742e');
            g.fill();
            g.moveTo(base - 7, y + 38);
            g.quadraticCurveTo(base - 10, y + 50, base + flicker * 4, top - 9);
            g.quadraticCurveTo(base + 10, y + 51, base + 7, y + 38);
            g.close();
            g.fillColor = active ? nitroBlue : nitroGold;
            g.fill();
        }
        for (const side of [-1, 1]) {
            const age = (time * 2.2 + (side + 1) * .24) % 1;
            this.rect(x + side * (13 + 14 * age), y + 61 + 23 * age, 3, 5 * (1 - age), 2,
                active ? nitroBlue : nitroGold);
        }
    }

    private results(track: HarborTrack, standings: Racer[], place: number, progress: ProgressDisplay, x: number, y: number): void {
        const wrecked = standings[place - 1].car.destroyed;
        const reward = progress.reward;
        const trophy = reward && reward.place <= trophies.length ? trophies[reward.place - 1] : undefined;
        const halfWidth = trophy ? 403 : 366;
        drawUIPanel(this.graphic, x - halfWidth, y - 215, halfWidth * 2, 430);
        if (trophy && reward) this.drawTrophy(trophy, reward.newTrophy, x - 268, y);
        this.label('modalTitle', wrecked ? '车辆损毁 · 退赛' : track.name + ' · 第 ' + place + ' 名',
            x, y + 168, 36, wrecked ? lowHealth : gameUI.text);
        const finalHit = standings[place - 1].car.lastHit;
        const best = wrecked ? '生命值归零' + (finalHit ? ' · ' + hitNames[finalHit.cause] : '')
            : progress.bestTime > 0
            ? (progress.reward?.newBest ? '刷新本赛道最佳  ' : '本赛道最佳  ') + formatTime(progress.bestTime)
            : '本场用时  ' + formatTime(standings[place - 1].car.time);
        this.label('modalBest', best, x, y + 125, 21, paper);
        const rowLeft = x - (trophy ? 142 : 337);
        const rowWidth = trophy ? 271 : 410;
        for (let i = 0; i < standings.length; i++) {
            const racer = standings[i];
            const row = y + 79 - i * 43;
            const isPlayer = racer.id === 0;
            if (isPlayer) this.rect(rowLeft, row - 20, rowWidth, 40, 7, mint);
            this.label('result-place-' + i, racer.car.finished ? String(i + 1) : '—', rowLeft + 19, row, 21, isPlayer ? ink : muted);
            this.circle(new Vec2(rowLeft + 45, row), 7, new Color(racer.color), isPlayer ? ink : null);
            this.label('result-name-' + i, racer.name, rowLeft + (trophy ? 107 : 157), row, 19, isPlayer ? ink : paper);
            const time = racer.car.destroyed ? '损毁 · DNF' : racer.car.finished ? formatTime(racer.car.time) : '未冲线';
            this.label('result-time-' + i, time, rowLeft + rowWidth - 50, row, 21, isPlayer ? ink : paper);
        }
        const rewardX = x + (trophy ? 258 : 216);
        drawUIPanel(this.graphic, rewardX - 120, y - 113, 240, 215, true);
        if (wrecked) {
            this.label('rewardTitle', '本场  +0', rewardX, y + 73, 25, paper);
            this.label('rewardHint', '车辆损毁退赛', rewardX, y + 35, 20, lowHealth);
        } else if (!reward) {
            this.label('rewardTitle', '奖金未确认入账', rewardX, y + 39, 23, coral);
            this.label('rewardHint', '保存失败，请重试', rewardX, y - 8, 19, paper);
            this.button('retrySettlement', '重试保存', x + 116, y - 181, 200, 57, true);
            return;
        } else {
            this.label('rewardTitle', '本场  +' + (reward.finish + reward.placing + reward.challenge + (reward.achievementCoins ?? 0) + (reward.milestoneCoins ?? 0)), rewardX, y + 76, 25, mint);
            this.label('rewardFinish', '完赛奖金  +' + reward.finish, rewardX, y + 48, 17, paper);
            this.label('rewardPlacing', '名次加成  +' + reward.placing, rewardX, y + 26, 17, paper);
            const extras: string[] = [];
            if (reward.challenge > 0) extras.push('首通 +' + reward.challenge);
            if (reward.achievementCoins) extras.push((reward.achievements?.length ?? 0) + '项成就 +' + reward.achievementCoins);
            if (reward.milestoneCoins) extras.push('里程碑 +' + reward.milestoneCoins);
            if (extras.length) this.label('rewardChallenge', extras.join(' · '), rewardX, y + 4, 17, mint);
        }
        this.label('rewardBalance', '金币余额  ' + (progress.balance ?? '—'), rewardX, y - 21, 19, mint);
        const goal = progress.garageGoal;
        const ready = goal?.remaining === 0;
        if (progress.balance !== null) this.drawGarageGoal(goal, rewardX, y);
        const garageText = ready ? (goal.tires ? '去升级轮胎' : '去购买新车')
            : goal ? '查看车库目标' : '车库';
        this.button('garage', ui('我的车库', 'My garage'), x - 337, y - 181, 190, 57, false, true, showroomControl);
        this.button('tracks', ui('关卡地图', 'Stages'), x - 114, y - 181, 178, 57, false, true, showroomControl);
        const won = !wrecked && !!reward && reward.place <= 3;
        this.button(won ? 'nextStage' : 'restart', won ? progress.nextTrack ? ui('下一关', 'Next stage') : ui('返回关卡', 'Stages') : ui('再赛一场', 'Race again'), x + 116, y - 181, 220, 57, true);
        if (progress.career.unseen.some(id => id.startsWith('car:') || id.startsWith('gear:'))) this.redDot(x - 154, y - 129);
        if (progress.career.unseen.some(id => id.startsWith('track:'))) this.redDot(x + 58, y - 129);
    }

    private drawTrophy(trophy: Trophy, newlyEarned: boolean, x: number, y: number): void {
        drawUIPanel(this.graphic, x - 110, y - 113, 220, 215, true);
        const centerY = y + 16;
        const tint = new Color(trophy.color);
        this.trophyAnchor = { x, y: centerY, trophy };
        this.label('trophyName', trophy.name, x, y - 69, 23, tint);
        this.label('trophyStatus', newlyEarned ? '新奖杯 · 已收藏' : '已收藏', x, y - 95, 17, paper);
    }

    updateCelebration(dt: number, visible: boolean, receipt: number | null): boolean {
        return this.fireworks.update(dt, visible, receipt, this.width, this.height);
    }

    private drawAchievements(track: TrackId, rows: AchievementRow[]): void {
        const width = Math.min(920, this.width - 64), left = (this.width - width) / 2, top = this.height / 2 + 268;
        this.rect(0, 0, this.width, this.height, 0, gameUI.page);
        const heading = garageHeaderLayout(), unit = heading.unit;
        garageBackArrow(this.graphic, heading.x - 15 * unit, heading.y, unit);
        this.actions.set('closeAchievements', { x: heading.x - 12 * unit, y: heading.y - 22 * unit, w: 44 * unit, h: 44 * unit });
        this.label('achievements-title', stageName(track) + ' · ' + ui('成就', 'Achievements'), heading.x + 46 * unit, heading.y, heading.font, garageHeadingColor, 'left');
        const claimed = rows.filter(row => row.claimed).length;
        this.label('achievements-total', claimed + ' / ' + rows.length, left + width - 16, top - 28, 26, fireColor, 'right');
        rows.forEach((row, i) => {
            const y = top - 170 - i * 105;
            drawUIPanel(this.graphic, left, y, width, 93, true);
            this.circle(new Vec2(left + 35, y + 49), 17, row.claimed ? mint : showroomControl, row.claimed ? null : muted);
            if (row.claimed) {
                const g = this.graphic; g.moveTo(left + 27, y + 49); g.lineTo(left + 33, y + 43); g.lineTo(left + 44, y + 57); g.lineWidth = 4; g.strokeColor = ink; g.stroke();
            }
            this.label('achievement-name-' + i, row.name, left + 70, y + 63, 27, row.claimed ? mint : paper, 'left');
            this.label('achievement-goal-' + i, row.goal, left + 70, y + 27, 23, muted, 'left');
            this.label('achievement-coins-' + i, '+' + row.coins + ' 金币', left + width - 22, y + 62, 25, fireColor, 'right');
            this.label('achievement-status-' + i, row.claimed ? '已达成 · 已发放' : '未达成', left + width - 22, y + 28, 20, row.claimed ? mint : muted, 'right');
        });
        this.label('achievement-footer', '每项仅奖励一次，达成后在完赛结算中自动发放', left + width / 2, top - 526, 22, muted);
    }

    private drawGarageGoal(goal: GarageGoal | null, x: number, y: number): void {
        this.rect(x - 98, y - 37, 196, 1, 0, showroomControl);
        if (!goal) {
            this.label('garageGoalTitle', '基础车库目标已完成', x, y - 72, 19, mint);
            return;
        }
        const name = goal.tires ? '运动轮胎' : vehicles[goal.preview].name;
        this.label('garageGoalTitle', '下一目标 · ' + name, x, y - 53, 17, paper);
        const saved = goal.price - goal.remaining;
        this.rect(x - 90, y - 76, 180, 5, 2, showroomControl);
        if (saved > 0) this.rect(x - 90, y - 76, 180 * saved / goal.price, 5, 2, mint);
        const status = goal.remaining > 0 ? saved + ' / ' + goal.price + ' · 还差 ' + goal.remaining + ' 金币'
            : '金币已够 · ' + goal.price + ' 金币';
        this.label('garageGoalStatus', status, x, y - 94, 17, goal.remaining === 0 ? mint : muted);
    }

    private challengeTarget(track: TrackId, level: TrackProgress): string {
        if (track !== 'quarry') return '首次进入前三';
        if (level.challengeComplete) return '刷新个人最佳';
        return level.bestTime > 0 ? '刷新个人最佳 · 快于 ' + formatTime(level.bestTime) : '先完赛建立记录，再刷新';
    }

    private trackPicker(current: HarborTrack, progress: ProgressDisplay, fromResult: boolean): void {
        const { left, right, top, bottom } = this.safe, width = right - left, gap = 18, cardWidth = (width - gap * 2) / 2.7;
        const cardHeight = Math.min(300, (top - bottom) * .46), cardY = bottom + 102;
        const all = [this.tracks.harbor, this.tracks.quarry, this.tracks.mountain, this.tracks.windmill,this.tracks.town,this.tracks.oasis,this.tracks.snow,this.tracks.twilight];
        const step = cardWidth + gap, contentWidth = all.length * step - gap;
        this.trackScrollMax = Math.max(0, contentWidth - width);
        if (this.trackScrollSelection !== progress.selectedTrack || this.trackScrollWidth !== width) {
            const start = all.findIndex(t => t.id === progress.selectedTrack) * step;
            if (start < this.trackScroll) this.trackScroll = start;
            else if (start + cardWidth > this.trackScroll + width) this.trackScroll = start + cardWidth - width;
            this.trackScrollSelection = progress.selectedTrack; this.trackScrollWidth = width;
        }
        this.scrollTracks(this.trackScroll);
        Object.assign(this.trackStrip, { x: left, y: cardY - 8, w: width, h: cardHeight + 16 });
        this.trackViewport.setPosition(left, cardY - 8);
        this.trackViewport.getComponent(UITransform)!.setContentSize(width, cardHeight + 16);
        this.trackContent.setPosition(-left, 8 - cardY);
        this.trackViewport.active = true;
        const chosen = this.tracks[progress.selectedTrack], chosenLevel = progress.tracks[chosen.id];
        this.rect(0, 0, this.width, this.height, 0, stageShade);
        this.rect(0, this.height - 90, this.width, 90, 0, stageHeader);
        const heading = garageHeaderLayout(), unit = heading.unit;
        garageBackArrow(this.graphic, heading.x - 15 * unit, heading.y, unit);
        this.actions.set('closeTracks', { x: heading.x - 12 * unit, y: heading.y - 22 * unit, w: 44 * unit, h: 44 * unit });
        this.label('trackTitle', ui('关卡地图', 'Stages'), heading.x + 46 * unit, heading.y, heading.font, garageHeadingColor, 'left');
        const collected = all.reduce((n, track) => n + trophies.filter(cup => (progress.tracks[track.id].trophyMask & cup.bit) !== 0).length, 0);
        this.label('trackSubtitle', ui('奖杯收藏  ', 'Trophies  ') + collected + ' / ' + all.length * 3, right, heading.y, 16 * unit, paper, 'right');
        // Snow and bright skies need a stable dark field behind the stage heading.
        this.parallelogram(left - 12, top - 189, Math.min(680, width * .62), 112, 16);
        this.graphic.fillColor = stageHeader; this.graphic.fill();
        this.label('trackHero', '0' + (all.indexOf(chosen) + 1) + '  ' + stageName(chosen.id), left + 8, top - 119, 44, paper, 'left');
        const terrain = chosen.id === 'harbor' ? ui('集装箱弯道 · 港口直线', 'Container bends · Harbor straights')
            : chosen.id === 'quarry' ? ui('赤土弯道 · 泥浆内线', 'Red-rock turns · Muddy inside line')
                : chosen.id === 'twilight' ? ui('暮色体育馆 · 公园 S 弯 · 高架直道','Twilight stadium · Park S · Viaduct corridor') : chosen.id === 'snow' ? ui('雪松蓝湖 · 林场木屋 · 湖口短桥','Cedar lake · Timber cabins · Lake outlet bridge') : chosen.id === 'oasis' ? ui('碧湖沙丘 · 砂岩通道 · 渐紧长弯','Oasis dunes · Sandstone passage · Tightening turn') : chosen.id === 'town' ? ui('沿河街道 · 双石桥 · 连续街角','River streets · Stone bridges · Linked corners') : chosen.id === 'windmill' ? ui('金色稻田 · 风车大弯 · 连续 S 弯', 'Golden fields · Windmill bends · Flowing S turns') : ui('连续发卡弯 · 窄桥捷径', 'Hairpins · Narrow bridge shortcut');
        this.label('trackTerrain', terrain, left + 10, top - 158, 21, paper, 'left');
        const mainGraphic = this.graphic;
        this.graphic = this.trackCards; this.labelParent = this.trackContent;
        all.forEach((track, index) => {
            const x = left + index * step - this.trackScroll, center = x + cardWidth / 2, cardTop = cardY + cardHeight, slant = cardHeight * .17;
            if (x + cardWidth < left - 12 || x > right + 12) return;
            const level = progress.tracks[track.id], selected = progress.selectedTrack === track.id;
            const rows = progress.achievements[track.id], count = rows.filter(row => row.claimed).length;
            const g = this.graphic;
            if (selected) {
                this.parallelogram(x, cardY, cardWidth, cardHeight, slant); g.strokeColor = stageSelectionHalo; g.lineWidth = 12; g.stroke();
                this.parallelogram(x, cardY, cardWidth, cardHeight, slant); g.strokeColor = stageSelectionGlow; g.lineWidth = 6; g.stroke();
            }
            this.parallelogram(x, cardY, cardWidth, cardHeight, slant);
            g.fillColor = selected ? stageCardSelected : stageCard; g.fill();
            g.strokeColor = selected ? stageSelectedEdge : stageEdge; g.lineWidth = selected ? 2.5 : 1.2; g.stroke();
            if (selected) this.stageSelectionLight(x, cardY, cardWidth, cardHeight, slant);
            const title = '0' + (index + 1) + '  ' + stageName(track.id), maxTitle = cardWidth - slant - 128;
            this.fitLabel('trackName-' + track.id, title, x + slant + 16, cardTop - 30, 24, paper, maxTitle, 'left');
            for (let star = 0; star < 4; star++) {
                const sx = x + cardWidth - 80 + star * 18, sy = cardTop - 29;
                for (let p = 0; p < 10; p++) { const a = Math.PI / 2 + p * Math.PI / 5, r = p % 2 ? 3.5 : 7.5;
                    if (!p) g.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); else g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
                g.close(); g.fillColor = star < count ? stageGold : stageStarOff; g.fill();
            }
            this.label('trackLaps-' + track.id, track.laps + ui(' 圈 · 单圈 ', ' laps · ') + Math.round(track.length) + ui(' 米', ' m / lap'), x + slant + 16, cardTop - 60, 18, muted, 'left');
            this.miniMap(track, x + slant + 12, cardY + 110, cardWidth - slant * 2 - 24, cardHeight - 190, [], stageMapPanel, (cardHeight - 190) * .17, !level.unlocked);
            const locked = track.id === 'twilight' ? ui('雪松湖畔前三后解锁','Top 3 in Cedar Lake to unlock') : track.id === 'snow' ? ui('绿洲前三后解锁','Top 3 in Red Sand Oasis to unlock') : track.id === 'oasis' ? ui('河湾镇前三后解锁','Top 3 in Riverside Town to unlock') : track.id === 'town' ? ui('风车村前三后解锁','Top 3 in Windmill Village to unlock') : track.id === 'windmill' ? ui('盘山公路前三后解锁', 'Top 3 in Switchback Pass to unlock') : track.id === 'mountain' ? ui('采石场前三后解锁', 'Top 3 in Red Quarry to unlock') : ui('货柜港前三后解锁', 'Top 3 in Cargo Port to unlock');
            this.label('trackChallenge-' + track.id, level.unlocked ? this.challengeTarget(track.id, level) : locked, center, cardY + 88, cardWidth < 320 ? 15 : 18, paper);
            if (level.unlocked) this.label('trackChallengeStatus-' + track.id, ui('完赛 +', 'Finish +') + stageRewards[track.id].finish + (level.challengeComplete ? '' : ui(' · 挑战 +', ' · Goal +') + trackChallengeBonus(track.id)), center, cardY + 65, cardWidth < 320 ? 14 : 17, stageCyan);
            const rowLeft = x + 14, rowWidth = cardWidth - slant - 28, rowY = cardY + 26;
            const progressWidth = Math.min(114, rowWidth * .29), progressX = rowLeft + rowWidth - progressWidth;
            const trophyWidth = (rowWidth - progressWidth - 8) / 3;
            trophies.forEach((cup, place) => {
                const start = rowLeft + place * trophyWidth, owned = (level.trophyMask & cup.bit) !== 0, color = owned ? stageCupColors[place] : muted;
                this.trophyIcon(start + 10, rowY + 1, color);
                this.fitLabel('trackTrophy-' + track.id + '-' + place, cup.name, start + 24, rowY, 14, color, trophyWidth - 27, 'left');
            });
            const achievementAction: HudAction = track.id === 'twilight' ? 'achievementsTwilight' : track.id === 'snow' ? 'achievementsSnow' : track.id === 'oasis' ? 'achievementsOasis' : track.id === 'town' ? 'achievementsTown' : track.id === 'windmill' ? 'achievementsWindmill' : track.id === 'harbor' ? 'achievementsHarbor' : track.id === 'quarry' ? 'achievementsQuarry' : 'achievementsMountain';
            const selectAction: HudAction = track.id === 'twilight' ? 'trackTwilight' : track.id === 'snow' ? 'trackSnow' : track.id === 'oasis' ? 'trackOasis' : track.id === 'town' ? 'trackTown' : track.id === 'windmill' ? 'trackWindmill' : track.id === 'harbor' ? 'trackHarbor' : track.id === 'quarry' ? 'trackQuarry' : 'trackMountain';
            this.rect(progressX, rowY - 14, progressWidth, 28, 3, stageProgressFill);
            if (count > 0) this.rect(progressX + 2, rowY - 12, (progressWidth - 4) * count / 4, 24, 1, stageAchievementFill);
            for (let section = 1; section < 4; section++) {
                const px = progressX + 2 + (progressWidth - 4) * section / 4;
                g.moveTo(px, rowY - 10); g.lineTo(px, rowY + 10); g.strokeColor = stageAchievementTick; g.lineWidth = .7; g.stroke();
            }
            const progressText = ui('成就 ', 'Goals ') + count + '/4';
            this.fitLabel('trackProgress-' + track.id, progressText, progressX + progressWidth / 2, rowY, 16, paper, progressWidth - 10);
            const actionLeft = Math.max(left, progressX - 3), actionRight = Math.min(right, progressX + progressWidth + 3);
            if (actionRight > actionLeft) this.actions.set(achievementAction, { x: actionLeft, y: rowY - 23, w: actionRight - actionLeft, h: 46 });
            this.actions.set(selectAction, { x: Math.max(left, x), y: cardY, w: Math.min(right, x + cardWidth) - Math.max(left, x), h: cardHeight });
            if (level.isNew) this.redDot(x + cardWidth - 12, cardTop - 12);
        });
        this.graphic = mainGraphic; this.labelParent = null;
        this.rect(left, cardY - 23, width, 3, 1, stageProgressFill);
        this.rect(left + width * this.trackScroll / contentWidth, cardY - 23, width * width / contentWidth, 3, 1, stageSelectedEdge);
        const playerGrade = vehicles[progress.selectedCar].grade;
        const rivalGrade = progress.selectedTrack === 'harbor' ? playerGrade : opponentGrade(playerGrade);
        const rule = progress.selectedTrack === 'harbor' ? ui('首关同车型', 'Equal cars')
            : playerGrade === rivalGrade ? ui('顶级对决', 'Top-tier race') : ui('对手高一级', 'Rivals one grade higher');
        this.label('trackScrollHint', rule + ' · ' + playerGrade + ' / ' + rivalGrade + ui(' · 滑动选图', ' · Browse stages'), left, bottom + 39, 19, paper, 'left');
        this.stageRaceButton(right - 300, bottom + 12, 300, 70, chosenLevel.unlocked, progress.pressedAction === 'confirmTrack');
    }

    private parallelogram(x: number, y: number, w: number, h: number, slant: number): void {
        const g = this.graphic; g.moveTo(x + slant, y + h); g.lineTo(x + w, y + h);
        g.lineTo(x + w - slant, y); g.lineTo(x, y); g.close();
    }

    private stageSelectionLight(x: number, y: number, w: number, h: number, slant: number): void {
        const phase = Date.now() % 7500 / 7500; if (phase >= .4) return;
        const t = phase / .4, opacity = Math.sin(t * Math.PI), top = w - slant, side = Math.hypot(slant, h), perimeter = (top + side) * 2;
        const xs = [x + slant, x + w, x + w - slant, x], ys = [y + h, y + h, y, y], lengths = [top, side, top, side];
        const stroke = (color: Color, width: number): void => {
            let distance = (perimeter * t - perimeter * .13 + perimeter) % perimeter, edge = 0, remaining = perimeter * .13;
            while (distance >= lengths[edge]) { distance -= lengths[edge]; edge++; }
            const g = this.graphic, start = distance / lengths[edge], next = (edge + 1) % 4;
            g.moveTo(xs[edge] + (xs[next] - xs[edge]) * start, ys[edge] + (ys[next] - ys[edge]) * start);
            while (remaining > .001) {
                const step = Math.min(remaining, lengths[edge] - distance), ratio = (distance + step) / lengths[edge], end = (edge + 1) % 4;
                g.lineTo(xs[edge] + (xs[end] - xs[edge]) * ratio, ys[edge] + (ys[end] - ys[edge]) * ratio);
                remaining -= step; edge = end; distance = 0;
            }
            g.strokeColor = color; g.lineWidth = width; g.stroke();
        };
        stageSelectionSweepGlow.a = Math.round(opacity * 95); stageSelectionSweep.a = Math.round(opacity * 220);
        stroke(stageSelectionSweepGlow, 6); stroke(stageSelectionSweep, 2.2);
    }

    private stageLock(x: number, y: number, size: number): void {
        const g = this.graphic;
        g.moveTo(x - size * .23, y + size * .08); g.lineTo(x - size * .23, y + size * .32);
        g.quadraticCurveTo(x - size * .23, y + size * .56, x, y + size * .56);
        g.quadraticCurveTo(x + size * .23, y + size * .56, x + size * .23, y + size * .32);
        g.lineTo(x + size * .23, y + size * .08); g.strokeColor = stageLockColor; g.lineWidth = size * .055; g.stroke();
        this.rect(x - size * .35, y - size * .35, size * .7, size * .6, size * .05, stageLockColor);
        g.circle(x, y - size * .07, size * .055); g.fillColor = stageLockKey; g.fill();
        this.rect(x - size * .022, y - size * .21, size * .044, size * .14, 0, stageLockKey);
    }

    private stageRaceButton(x: number, y: number, w: number, h: number, enabled: boolean, pressed: boolean): void {
        if (enabled) this.actions.set('confirmTrack', { x: x - 3, y: y - 7, w: w + 6, h: h + 14 });
        const faceY = drawUIButton(this.graphic, x, y, w, h, enabled ? 'primary' : 'disabled', pressed, true);
        if (enabled) {
            drawUIButtonArrow(this.graphic, x + w - 39, faceY, h, pressed);
            this.fitLabel('stageRace', ui('开始比赛', 'Race'), x + w / 2 - 10, faceY + h / 2, 32, gameUI.text, w - 66);
        } else this.stageLock(x + w / 2, faceY + h / 2, 40);
    }

    private trophyIcon(x: number, y: number, color: Color): void {
        const g = this.graphic;
        g.moveTo(x - 6, y + 6);
        g.lineTo(x + 6, y + 6);
        g.quadraticCurveTo(x + 6, y - 3, x + 1, y - 3);
        g.lineTo(x + 1, y - 6);
        g.lineTo(x + 4, y - 6);
        g.lineTo(x + 4, y - 8);
        g.lineTo(x - 4, y - 8);
        g.lineTo(x - 4, y - 6);
        g.lineTo(x - 1, y - 6);
        g.lineTo(x - 1, y - 3);
        g.quadraticCurveTo(x - 6, y - 3, x - 6, y + 6);
        g.close();
        g.fillColor = color;
        g.fill();
        for (const side of [-1, 1]) {
            g.moveTo(x + side * 5, y + 4);
            g.lineTo(x + side * 9, y + 4);
            g.quadraticCurveTo(x + side * 8, y - 1, x + side * 4, y - 1);
        }
        g.lineWidth = 1.4;
        g.strokeColor = color;
        g.stroke();
    }

    private garage(progress: ProgressDisplay, fromResult: boolean): void {
        const { top, bottom } = this.safe;
        const { x, y, w, h } = this.showroomBounds;
        const right = x + w + 24;
        const cx = right + 163;
        const { balance, tireLevel, garageNotice, previewCar, selectedCar, ownsJifeng } = progress;
        const car = vehicles[previewCar];
        const owned = progress.ownedCars.includes(previewCar);
        const selected = previewCar === selectedCar;
        const locked = !progress.carUnlocked;
        const sport = tireLevel > 0;

        this.actions.set('closeGarage', { x, y: top - 54, w: 48, h: 52 });
        garageBackArrow(this.graphic, x, top - 28);
        const ownedCount = progress.ownedCars.length;
        this.label('garageTitle', ui('我的车库', 'My Garage') + '  ' + ownedCount + '/' + Object.keys(vehicles).length,
            x + 61, top - 28, garageHeadingSize, garageHeadingColor, 'left');
        const narrowHeader = w < 700;
        this.button('tracks', ui('关卡地图', 'Stages'), x + (narrowHeader ? 320 : 340), top - 54, narrowHeader ? 115 : 150, 48, false, true, showroomControl);
        if (!sys.isNative) this.button('soundLibrary', ui('音效库', 'Sounds'), x + (narrowHeader ? 455 : 506), top - 54, narrowHeader ? 100 : 130, 48, false, true, showroomControl);
        this.button('controls', '?', x + (narrowHeader ? 578 : 660), top - 54, 48, 48, false, true, showroomControl);
        this.actions.set('controls', { x: x + (narrowHeader ? 566 : 648), y: top - 66, w: 72, h: 72 });
        const walletRight = right + 326;
        this.label('garageBalance', balance === null ? '—' : balance.toLocaleString(), walletRight - 4, top - 29, 26, mint, 'right');
        const won = fromResult && !!progress.reward && progress.reward.place <= 3;
        if (progress.career.unseen.some(id => id.startsWith('track:'))) this.redDot(x + (narrowHeader ? 430 : 485), top - 11);
        this.rect(x, top - 70, w + 350, 2, 0, showroomControl);

        this.label('garageBadge', stageName(progress.currentTrack), x + w / 2, y + h - 23, 21, locked ? muted : new Color(car.color));
        this.garageArrow('garagePrevious', x + 50, y + h / 2, -1);
        this.garageArrow('garageNext', x + w - 50, y + h / 2, 1);
        this.garageGallery(progress, x, bottom, w);

        this.rect(right, bottom + 2, 326, top - bottom - 85, 14, showroomPanel);
        this.label('garageCarName', locked ? ui('未解锁', 'Locked') : car.name, cx, top - 118, 38, paper);
        if (!locked) this.label('garageCategory', car.grade + ' · ' + car.category, cx, top - 153, 20, new Color(car.color));
        this.label('garageDescription', locked ? ui('通关后揭晓外观', 'Clear stages to reveal') : car.description, cx, top - 188, 19, paper);
        this.rect(right + 22, top - 209, 282, 1, 0, showroomControl);
        if (!locked) {
            this.drawGarageStats(carMetrics(car, progress.libraryPage.library), right + 22, top - 236, 282);
        }

        const note = garageNotice || (!owned && !locked && balance !== null && balance < car.price ? '还差 ' + (car.price - balance) + ' 金币' : '');
        if (note) this.label('garageNotice', note, cx, bottom + 156, 19, garageNotice ? coral : muted);
        const selectionY = bottom + 130, selectionX = x + w / 2;
        if (owned) {
            if (selected) this.label('garage-selected-status', ui('已选择车辆', 'Selected Car'), selectionX, selectionY, 23, mint);
            else this.button('selectCar', ui('选用', 'Select'), selectionX - 78, selectionY - 29,
                156, 58, true, balance !== null, showroomControl);
        } else {
            this.button('buyCar', progress.carUnlocked ? '购买车辆  ·  ' + car.price + ' 金币' : progress.carRequirement, selectionX - 160, selectionY - 29,
                320, 58, true, progress.carUnlocked && balance !== null && balance >= car.price, showroomControl);
        }
        this.button('equipment', '装备库', right + 22, bottom + 83, 282, 54, false, true, showroomControl);
        if (progress.career.unseen.some(id => id.startsWith('gear:'))) this.redDot(right + 298, bottom + 129);
        this.button('startRace', ui('开始比赛', 'Race'), right + 22, bottom + 17, 282, 54, true, true, showroomControl, raceGreen);
    }

    private drawGarageStats(metrics: CarMetrics, x: number, top: number, width: number): void {
        const definitions: Array<[keyof CarMetrics, string, string, number, (value: number) => number]> = [
            ['speed', '极速', ' km/h', 1, v => metricQuality('speed', v)],
            ['acceleration', '加速 ↓', ' s', 2, v => metricQuality('acceleration', v)],
            ['grip', '操控抓地', ' ×', 2, gripQuality],
            ['health', '生命上限', ' HP', 0, v => v / 230],
            ['damage', '单轮伤害', ui(' 点', ' pts'), 0, v => v / 60],
            ['nitro', '氮气持续', ' s', 1, v => v / 4.2],
        ];
        definitions.forEach(([key, name, unit, digits, quality], i) => {
            const y = top - i * 48, amount = quality(metrics[key]);
            this.label('garage-stat-name-' + key, name, x, y, 19, muted, 'left');
            this.label('garage-stat-value-' + key, metrics[key].toFixed(digits) + unit, x + width, y, 19, paper, 'right');
            drawSegmentedMeter(this.graphic, x, y - 15, width, 10, amount, amount, amount);
        });
    }

    private garageArrow(action: 'garagePrevious' | 'garageNext', x: number, y: number, direction: number): void {
        this.actions.set(action, { x: x - 50, y: y - 50, w: 100, h: 100 });
        const g = this.graphic;
        this.circle(new Vec2(x, y), 32, transparentInk, controlEdge);
        g.moveTo(x - direction * 6, y + 14); g.lineTo(x + direction * 8, y); g.lineTo(x - direction * 6, y - 14);
        g.strokeColor = mint; g.lineWidth = 4; g.stroke();
    }

    private garageGallery(progress: ProgressDisplay, x: number, bottom: number, width: number): void {
        const ids = Object.keys(vehicles) as VehicleId[], index = ids.indexOf(progress.previewCar);
        const limit = Math.min(ids.length, Math.max(3, Math.min(7, Math.floor(width / 96))));
        const start = Math.max(0, Math.min(ids.length - limit, index - Math.floor(limit / 2)));
        ids.slice(start, start + limit).forEach((id, i) => {
            const cx = x + width / 2 + (i - (limit - 1) / 2) * 96, cy = bottom + 50;
            this.actions.set(('garageDot:' + id) as HudAction, { x: cx - 48, y: bottom, w: 96, h: 100 });
            if (id === progress.previewCar) this.rect(cx - 17, cy - 4, 34, 8, 4, mint);
            else this.circle(new Vec2(cx, cy), 4.5, showroomControl, null);
            if (progress.career.unseen.includes(('car:' + id) as UnlockId)) this.redDot(cx + 15, cy + 15);
        });
    }

    private button(action: HudAction, text: string, x: number, y: number, w: number, h: number,
        primary: boolean, enabled = true, _background = glass, _accent = coral): void {
        if (enabled) this.actions.set(action, { x, y, w, h });
        const pressed = enabled && this.pressedAction === action;
        const faceY = drawUIButton(this.graphic, x, y, w, h, !enabled ? 'disabled' : primary ? 'primary' : 'secondary', pressed);
        const arrow = primary && enabled && w >= 200 && h >= 52;
        if (arrow) drawUIButtonArrow(this.graphic, x + w - 33, faceY, h, pressed);
        this.fitLabel('action-' + action, text, x + w / 2 - (arrow ? 8 : 0), faceY + h / 2,
            h >= 52 ? 26 : 21, enabled ? gameUI.text : gameUI.disabled, w - (arrow ? 60 : 24));
    }

    private dialog(x: number, y: number, w: number, h: number): void {
        this.rect(0, 0, this.width, this.height, 0, gameUI.backdrop);
        drawUIPanel(this.graphic, x - w / 2, y - h / 2, w, h);
    }

    private miniMap(track: HarborTrack, x: number, y: number, w: number, h: number, racers: readonly Racer[] = [], background = glass, slant = 0, locked = false): void {
        if (slant > 0) { this.parallelogram(x, y, w, h, slant); this.graphic.fillColor = background; this.graphic.fill(); }
        else this.rect(x, y, w, h, 10, background);
        if (locked) { this.stageLock(x + w / 2, y + h / 2, 46); return; }
        const { minX, maxX, minZ, maxZ } = track.bounds;
        const scale = Math.min((w - 29) / (maxX - minX), (h - 23) / (maxZ - minZ));
        const left = x + w / 2 - (minX + maxX) * scale / 2;
        const top = y + h / 2 + (minZ + maxZ) * scale / 2;
        const g = this.graphic;
        const route = track.samples;
        g.moveTo(left + route[0].x * scale, top - route[0].z * scale);
        for (const p of route.slice(1)) g.lineTo(left + p.x * scale, top - p.z * scale);
        g.close();
        g.lineWidth = track.fork ? 10 : 7;
        g.strokeColor = new Color('#8b9e8d');
        g.stroke();
        if (track.fork) {
            const { start, end } = track.fork;
            for (const lane of [-4.55, 4.55]) {
                for (let index = 0; index <= 20; index++) {
                    const p = track.at(start + (end - start) * index / 20);
                    const px = left + (p.x - p.tz * lane) * scale;
                    const py = top - (p.z + p.tx * lane) * scale;
                    if (index === 0) g.moveTo(px, py);
                    else g.lineTo(px, py);
                }
                g.lineWidth = 3;
                g.strokeColor = lane < 0 ? shortcutColor : bypassColor;
                g.stroke();
            }
            for (const hazard of track.hazards) {
                const p = track.at((hazard.start + hazard.end) / 2);
                const lane = (hazard.inside + hazard.outside) / 2;
                this.circle(new Vec2(left + (p.x - p.tz * lane) * scale, top - (p.z + p.tx * lane) * scale),
                    3.5, hazard.kind === 'mud' ? shortcutColor : coral, ink);
            }
        }
        if (track.mountain) {
            track.mountain.outer.forEach((p, i) => { if (!i) g.moveTo(left + p.x * scale, top - p.z * scale); else g.lineTo(left + p.x * scale, top - p.z * scale); });
            g.lineWidth = 5; g.strokeColor = shortcutColor; g.stroke();
        }
        this.circle(new Vec2(left + route[0].x * scale, top - route[0].z * scale), 4, coral, null);
        for (let i = racers.length - 1; i >= 0; i--) {
            const racer = racers[i];
            if (racer.car.destroyed) continue;
            const dot = new Vec2(left + racer.car.x * scale, top - racer.car.z * scale);
            this.circle(dot, racer.id === 0 ? 5 : 4, new Color(racer.color), ink);
        }
    }

    private circle(point: Vec2, radius: number, fill: Color, outline: Color | null): void {
        const g = this.graphic;
        g.circle(point.x, point.y, radius);
        g.fillColor = fill;
        g.fill();
        if (outline) {
            g.circle(point.x, point.y, radius);
            g.lineWidth = 3.5;
            g.strokeColor = outline;
            g.stroke();
        }
    }

    private rect(x: number, y: number, w: number, h: number, r: number, color: Color, g = this.graphic): void {
        g.fillColor = color;
        if (r) g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
        else g.rect(x, y, w, h);
        g.fill();
    }

    private fitLabel(key: string, text: string, x: number, y: number, font: number, color: Color, maxWidth: number, align?: 'left' | 'right'): void {
        const cached = this.fittedSizes.get(key);
        if (cached && cached.text === text && cached.width === maxWidth && cached.font === font) {
            this.label(key, text, x, y, cached.size, color, align); return;
        }
        const measured = this.label(key, text, x, y, font, color, align), size = measured > maxWidth ? font * maxWidth / measured : font;
        this.fittedSizes.set(key, { text, width: maxWidth, font, size });
        if (size !== font) this.label(key, text, x, y, size, color, align);
    }

    private label(key: string, text: string, x: number, y: number, size: number, color: Color,
        style?: 'gaugeValue' | 'gaugeUnit' | 'left' | 'right'): number {
        if (key === 'eq-wallet') text = text.replace(/\s*金币/g, '').trim();
        text = localize(text);
        let label = this.labels.get(key);
        const equipment = key.startsWith('eq-') && key !== 'eq-title';
        let changed = false;
        if (!label) {
            changed = true;
            const node = new Node(key);
            node.layer = Layers.Enum.UI_2D;
            (this.labelParent ?? this.root).addChild(node);
            label = node.addComponent(Label);
            label.fontFamily = equipment ? 'Microsoft YaHei' : 'Arial';
            // Keep complete per-label text textures: the shared character atlas
            // can fill after menu visits and drop newly encountered glyphs.
            label.cacheMode = Label.CacheMode.NONE;
            if (equipment && key.startsWith('eq-title-')) label.isBold = true;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
            if (style === 'left' || style === 'right') {
                node.getComponent(UITransform)!.setAnchorPoint(style === 'left' ? 0 : 1, .5);
                label.horizontalAlign = style === 'left' ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.RIGHT;
            } else if (style) {
                label.cacheMode = Label.CacheMode.NONE;
                label.isBold = true;
                label.isItalic = true;
                if (style === 'gaugeValue') node.getComponent(UITransform)!.setAnchorPoint(1, .5);
            }
            if (key.startsWith('startCountdownGo')) {
                label.fontFamily = typeof document !== 'undefined' ? (isChinese ? 'DriftChineseUI' : 'DriftLatin') : 'Microsoft YaHei';
                label.isBold = true; label.isItalic = true;
            }
            if (key.startsWith('action-') || ['exit-title', 'tutorialTitle', 'modalTitle', 'unlock-name', 'controls-title'].includes(key)) {
                label.isBold = true; label.isItalic = true;
            }
            if (key === 'trackTitle' || key === 'lib-title' || key === 'stageRace' || key === 'achievements-title') { label.isBold = true; label.isItalic = true; }
            this.labels.set(key, label);
        }
        this.visibleLabels.add(key);
        if (style === 'left' || style === 'right') {
            const anchor = style === 'left' ? 0 : 1, transform = label.node.getComponent(UITransform)!;
            if (transform.anchorX !== anchor) { transform.setAnchorPoint(anchor, .5); changed = true; }
            label.horizontalAlign = style === 'left' ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.RIGHT;
        }
        label.node.setPosition(x, y);
        if (label.string !== text) { label.string = text; changed = true; }
        const ratio = equipment ? Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) : 1;
        const scale = equipment ? this.libraryHud.pixelScale / ratio : 1;
        const renderSize = equipment ? Math.round(size / scale * 100) / 100 : size;
        label.node.setScale(scale, scale, 1);
        if (label.fontSize !== renderSize) {
            label.fontSize = renderSize;
            label.lineHeight = equipment ? renderSize * 1.5 : renderSize + 5;
            changed = true;
        }
        label.color = color;
        if (changed) label.updateRenderData(true);
        const width = label.node.getComponent(UITransform)!.width * scale;
        if (key === 'garageBalance' || key === 'eq-wallet') this.walletCoinAnchor = { x: x - width - size * .9, y, size: size * 1.35 };
        return width;
    }
}



