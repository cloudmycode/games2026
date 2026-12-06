import {
    _decorator, Component, EventKeyboard, EventMouse, EventTouch, Game, game, input, Input,
    KeyCode, native, profiler, ResolutionPolicy, sys, Vec2, view,
} from 'cc';
import { ControlMode, DrivingTutorial } from './DrivingTutorial';
import { GarageShowroom } from './GarageShowroom';
import { HarborTrack, TrackId, trackOrder } from './HarborTrack';
import { HarborView } from './HarborView';
import { HudAction, Pedal, RaceHud } from './RaceHud';
import { RaceAudio } from './RaceAudio';
import { weaponPlaytestEnabled } from './BuildFeatures';
import { RaceProgression, RaceReward } from './RaceProgression';
import { PartSlot, partAt, WeaponFamily } from './PartsCatalog';
import { RaceSession } from './RaceSession';
import { TrophyShowcase } from './TrophyShowcase';
import { VehicleId, vehicles, starterVehicle, vehicleTiers, vehicleWinsRequired } from './VehicleCatalog';
import { VehicleModels } from './VehicleModels';
import { carMetrics, gearMetrics, Gear, gearAt, gearById, gearMaxLevel, GearSlot } from './EquipmentCatalog';
import { UnlockId } from './CareerProgress';
import { WalletCoin } from './WalletCoin';
import { HomePage, HomeState, VolumeChannel, WebHomeBridge } from './WebHomeBridge';
import { isChinese, localize } from './Locale';
import { RaceResultFlow } from './RaceResultFlow';
import { ResultState, WebResultsBridge } from './WebResultsBridge';
import { stageName } from './Locale';

const { ccclass } = _decorator;
const fixedStep = 1 / 60;
const androidPause = 'national-drift:pause';
const impactVibrationMs = 28;
const impactVibrationGapMs = 250;

@ccclass('RacePrototype')
export class RacePrototype extends Component {
    private readonly tracks = { harbor: new HarborTrack(), quarry: new HarborTrack('quarry'), mountain: new HarborTrack('mountain'), windmill: new HarborTrack('windmill'), town:new HarborTrack('town'), oasis:new HarborTrack('oasis'), snow:new HarborTrack('snow'), twilight:new HarborTrack('twilight') };
    private track = this.tracks.harbor;
    private race = new RaceSession(this.track);
    private sim = this.race.player;
    private readonly pointer = new Vec2();
    private readonly stick = new Vec2();
    private readonly keyboardStick = new Vec2();
    private readonly keys = new Set<KeyCode>();
    private world!: HarborView;
    private hud!: RaceHud;
    private vehicleModels!: VehicleModels;
    private showroom!: GarageShowroom;
    private trophyShowcase!: TrophyShowcase;
    private walletCoin!: WalletCoin;
    private progression!: RaceProgression;
    private tutorial!: DrivingTutorial;
    private controlsOpen = false;
    private controlMode: ControlMode = sys.isMobile ? 'touch' : 'keyboard';
    private tutorialStartsRace = false;
    private audio!: RaceAudio;
    private practiceReturnTrack: TrackId = 'harbor';
    private steeringTouch: number | null = null;
    private drivingTouch: number | null = null;
    private actionTouch: { id: number; action: HudAction } | null = null;
    private trackTouch: { id: number; x: number; y: number; offset: number; dragged: boolean } | null = null;
    private pedal: Pedal | null = null;
    private accumulated = 0;
    private raceStartDelay: number | null = null;
    private hudClock = 0;
    private raceId: number | null = null;
    private reward: RaceReward | null = null;
    private garageOpen = false;
    private equipmentOpen = false;
    private gearSlot: GearSlot = 'tires';
    private readonly gearIndices: Record<GearSlot, number> = { tires: 0, nitro: 0, armor: 0, weapon: 0 };
    private carSpinning = true;
    private partSlot: PartSlot = 'weapon';
    private partPreview = 1;
    private previewWeaponFamily: WeaponFamily = 'rifle';
    private weaponMounted = false;
    private fireTouch: number | null = null;
    private tracksOpen = false;
    private selectedTrack: TrackId = 'harbor';
    private achievementTrack: TrackId | null = null;
    private garageNotice = '';
    private unlockError = '';
    private exitConfirm = false;
    private tracksReturnGarage = false;
    private previewCar: VehicleId = starterVehicle;
    private showroomTouch: { id: number; x: number; y: number } | null = null;
    private readonly onAndroidPause = (): void => this.onHide();
    private nextImpactVibration = 0;
    private front: WebHomeBridge | null = null;
    private frontNextPage: HomePage = 'home';
    private frontMeshKey = '';
    private results: WebResultsBridge | null = null;
    private readonly resultFlow = new RaceResultFlow();
    private resultPlace = 5;
    private resultSoundPhase = '';
    private readonly vibrateImpact = (): void => {
        const now = Date.now();
        if (now < this.nextImpactVibration) return;
        this.nextImpactVibration = now + impactVibrationGapMs;
        if (sys.isNative && sys.os === sys.OS.ANDROID) {
            native.reflection.callStaticMethod('com/cocos/game/AppActivity', 'vibrateImpact', '(I)V', impactVibrationMs);
        } else if (typeof navigator !== 'undefined') {
            navigator.vibrate?.(impactVibrationMs);
        }
    };

    start(): void {
        view.setDesignResolutionSize(1280, 720, ResolutionPolicy.FIXED_HEIGHT);
        profiler.hideStats();
        this.vehicleModels = new VehicleModels();
        this.world = new HarborView(this.node, this.track, this.race.racers, this.vehicleModels, this.race.weapons);
        this.hud = new RaceHud(this.node, this.tracks);
        this.showroom = new GarageShowroom(this.node, this.vehicleModels);
        this.trophyShowcase = new TrophyShowcase(this.node, this.vehicleModels);
        this.walletCoin = new WalletCoin(this.node);
        // Only the isolated weapon-test entry grants free testing ownership; production keeps paid progression.
        this.progression = new RaceProgression(sys.localStorage, { unlockWeaponsForTesting: weaponPlaytestEnabled() });
        this.tutorial = new DrivingTutorial(sys.localStorage, false);
        this.audio = new RaceAudio(this.node, sys.localStorage);
        if (!sys.isNative || sys.os === sys.OS.ANDROID) {
            this.front = new WebHomeBridge({ state: () => this.homeState(),
                models: () => this.homeModels(), command: (action, value, amount) => this.homeCommand(action, value, amount),
                unlockAudio: () => this.audio.unlock() });
            this.results = new WebResultsBridge({ state: () => this.resultState(), models: () => this.vehicleModels.resultMeshes(),
                command: action => this.resultCommand(action) });
        }
        this.applyVehicle();
        this.world.sync(this.race.racers, 0, true);
        this.garageOpen = true; this.previewCar = this.progression.selectedCar; this.syncShowroom();
        if (this.progression.pendingUnlock && this.results?.supported) this.resultFlow.open(true);
        this.draw();
        void Promise.all([this.audio.ready, this.vehicleModels.simple.ready, this.vehicleModels.weaponModels.loaded, this.front?.ready ?? Promise.resolve()]).then(() => this.scheduleOnce(() => {
            if (typeof window !== 'undefined' && typeof document !== 'undefined') window.dispatchEvent(new Event('national-drift:ready'));
            if (sys.isNative && sys.os === sys.OS.ANDROID) native.reflection.callStaticMethod('com/cocos/game/NativePresentation', 'gameReady', '()V');
        }, .03));

        view.on('canvas-resize', this.onResize, this);
        game.on(Game.EVENT_HIDE, this.onHide, this);
        if (sys.isNative && sys.os === sys.OS.ANDROID) {
            native.jsbBridgeWrapper.addNativeEventListener(androidPause, this.onAndroidPause);
        }
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        input.on(Input.EventType.MOUSE_WHEEL, this.onTrackWheel, this);
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    }

    onDestroy(): void {
        view.off('canvas-resize', this.onResize, this);
        game.off(Game.EVENT_HIDE, this.onHide, this);
        if (sys.isNative && sys.os === sys.OS.ANDROID) {
            native.jsbBridgeWrapper.removeNativeEventListener(androidPause, this.onAndroidPause);
        }
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        input.off(Input.EventType.MOUSE_WHEEL, this.onTrackWheel, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
        this.world?.destroy();
        this.showroom?.destroy();
        this.trophyShowcase?.destroy();
        this.walletCoin?.destroy();
        this.vehicleModels?.destroy();
        this.audio?.destroy();
        this.front?.destroy();
        this.results?.destroy();
        this.hud?.destroy();
    }

    update(dt: number): void {
        this.resultFlow.update(dt);
        if (this.resultFlow.active) {
            const key = this.resultFlow.serial + ':' + this.resultFlow.phase;
            if (key !== this.resultSoundPhase) {
                this.resultSoundPhase = key;
                if (this.resultFlow.phase === 'reward' && this.reward) this.audio.play('award');
            }
        }
        this.hud?.updateFinalLap(this.race, !this.front?.active && !this.resultFlow.active && !this.garageOpen && !this.equipmentOpen
            && !this.tracksOpen && !this.controlsOpen && !this.exitConfirm && !this.achievementTrack);
        if (this.front?.active) {
            this.race.setFiring(false);
            this.audio.update(dt, this.race, false, false, false, 'menu');
            this.hudClock += dt; if (this.hudClock >= 1 / 24) this.draw();
            return;
        }
        this.race.setFiring(!this.equipmentOpen && !this.garageOpen && !this.tracksOpen && !this.controlsOpen
            && (!this.race.practice || this.tutorial.stage === 'fire')
            && (this.fireTouch !== null || this.keys.has(KeyCode.KEY_E)));
        if (!this.hud) return;
        if (this.raceStartDelay !== null && this.race.phase === 'ready' && !this.tracksOpen && !this.garageOpen
            && !this.equipmentOpen && !this.controlsOpen && !this.exitConfirm && !this.hud.portrait.active) {
            this.raceStartDelay = Math.max(0, this.raceStartDelay - Math.min(dt, .1));
            if (this.raceStartDelay === 0) {
                this.raceStartDelay = null;
                this.beginRace();
            }
        }
        const pedal = this.currentPedal();
        if (pedal === 'gas' && !this.progression.pendingUnlock && !this.garageOpen && !this.equipmentOpen && !this.tracksOpen && !this.hud.portrait.active
            && this.tutorial.stage !== 'welcome' && this.tutorial.stage !== 'complete') this.beginRace();
        const phase = this.race.phase;
        const coastAfterResult = phase === 'finished' && (this.race.coasting || this.race.racers.some(r => r.id > 0 && r.car.active))
            && !this.garageOpen && !this.equipmentOpen && !this.tracksOpen;
        if (!this.controlsOpen && (phase === 'countdown' || phase === 'racing' || phase === 'wrecked' || coastAfterResult)
            && !this.hud.portrait.active) {
            const stickStrength = this.stick.length();
            const direction = stickStrength > 0
                ? { heading: this.world.headingForStick(this.stick.x, this.stick.y), strength: stickStrength }
                : undefined;
            const steer = this.steeringTouch === null ? this.keyboardSteer() : 0;
            this.accumulated += Math.min(dt, .1);
            while (this.accumulated >= fixedStep) {
                const finalLapBefore = this.race.finalLapElapsed;
                this.race.step(fixedStep, { steer, direction, throttle: pedal === 'gas', brake: pedal === 'brake' });
                if (finalLapBefore === null && this.race.finalLapElapsed !== null) this.audio.play('cue');
                this.accumulated -= fixedStep;
                if (this.race.practice && this.tutorial.step(fixedStep, this.sim, pedal === 'gas',
                    stickStrength > .2 || Math.abs(steer) > .2, this.race.racers[0].gun.sequence > 0)) {
                    this.audio.play('cue');
                    this.draw();
                    if (this.tutorial.stage === 'complete') {
                        this.race.pause();
                        this.clearControls();
                        this.world.clearNitro();
                        break;
                    }
                }
                if (phase !== 'finished' && this.race.phase === 'finished') {
                    this.finish();
                    break;
                }
                if (phase === 'racing' && this.race.phase === 'wrecked') {
                    this.clearControls();
                    this.world.clearNitro();
                    this.draw();
                    break;
                }
            }
            this.world.sync(this.race.racers, dt);
            this.world.updateSupplies(this.race.supplies.items);
        }
        if (!this.garageOpen && !this.equipmentOpen && !this.tracksOpen && this.race.phase !== 'paused' && !this.hud.portrait.active) {
            this.world.updateHitFlashes(dt);
            this.world.updateEffects(dt, this.race.phase === 'racing' && (pedal === 'gas' || this.sim.reversing && pedal === 'brake'), this.race.phase === 'finished');
        } else this.world.clearScreenShake();
        this.hud.setScreenShake(this.world.screenShake.x, this.world.screenShake.y);
        this.showroom.update(dt, this.showroomTouch !== null);
        this.trophyShowcase.update(dt);
        this.walletCoin.update(dt);
        this.audio.update(dt, this.race, pedal === 'gas', !this.garageOpen && !this.equipmentOpen && !this.tracksOpen
            && !this.hud.portrait.active && this.tutorial.stage !== 'welcome' && this.tutorial.stage !== 'complete', pedal === 'brake',
            this.hud.portrait.active || this.exitConfirm || this.race.phase === 'paused' ? 'silent'
                : this.garageOpen || this.equipmentOpen || this.tracksOpen ? 'menu' : 'race');
        const celebrating = !this.results?.active && this.race.phase === 'finished' && !!this.reward && this.reward.place <= 3 && !this.progression.pendingUnlock
            && !this.garageOpen && !this.equipmentOpen && !this.tracksOpen && !this.achievementTrack && !this.hud.portrait.active;
        if (this.hud.updateCelebration(dt, celebrating, this.reward?.raceId ?? null)) this.audio.play('victory');
        this.hudClock += dt;
        if (this.hudClock >= 1 / 24) this.draw();
    }

    private draw(): void {
        this.hudClock = 0;
        if (this.resultFlow.active && this.results?.supported) {
            this.front?.hide(); this.results.sync(); this.hud.canvasNode.active = false; this.hud.hideBackdrop();
            this.hud.clearActions(); this.trophyShowcase.present(null, 1280, 720); this.walletCoin.present(null, 1280, 720);
            return;
        }
        this.results?.hide();
        this.syncFront();
        this.hud.canvasNode.active = !this.front?.active;
        if (this.front?.active) {
            this.hud.hideBackdrop();
            this.front.sync();
            this.trophyShowcase.present(null, 1280, 720); this.walletCoin.present(null, 1280, 720);
            return;
        }
        const stick = this.steeringTouch === null ? this.keyboardStick.set(this.keyboardSteer(), 0) : this.stick;
        const markers = this.garageOpen || this.equipmentOpen || this.tracksOpen ? [] : this.world.projectCars(this.hud.canvasNode);
        this.hud.paint(this.race, stick, this.currentPedal(), markers, {
            achievementTrack: this.achievementTrack,
            achievements: { harbor: this.progression.achievementsFor('harbor'), quarry: this.progression.achievementsFor('quarry'), mountain: this.progression.achievementsFor('mountain'), windmill: this.progression.achievementsFor('windmill'), town:this.progression.achievementsFor('town'), oasis:this.progression.achievementsFor('oasis'), snow:this.progression.achievementsFor('snow'), twilight:this.progression.achievementsFor('twilight') },
            career: this.progression.career, unlock: this.progression.pendingUnlock, unlockError: this.unlockError,
            nextTrack: this.progression.nextTrack(this.track.id), carUnlocked: this.progression.carUnlocked(this.previewCar),
            ownedCars: (Object.keys(vehicles) as VehicleId[]).filter(id => this.progression.ownsCar(id)), carRequirement: this.progression.carRequirement(this.previewCar),
            exitConfirm: this.exitConfirm, currentTrack: this.track.id, pressedAction: this.actionTouch?.action,
            balance: this.progression.available ? this.progression.balance : null,
            tireLevel: this.progression.tireLevel,
            equipment: { tires: this.progression.partState('tires'), armor: this.progression.partState('armor'), weapon: this.progression.partState('weapon') },
            equipmentOpen: this.equipmentOpen,
            libraryPage: { library: this.progression.library, slot: this.gearSlot, index: this.gearIndices[this.gearSlot],
                newItems: this.progression.career.unseen.filter(id => id.startsWith('gear:')).map(id => id.slice(5)),
                balance: this.progression.available ? this.progression.balance : null,
                qualified: this.progression.gearQualified(this.currentGear().id), requirement: this.progression.gearRequirement(this.currentGear().id), rotating: this.carSpinning,
                notice: this.garageNotice, vehicle: vehicles[this.progression.selectedCar] },
            partSlot: this.partSlot,
            partPreview: this.partPreview,
            previewWeaponFamily: this.previewWeaponFamily,
            selectedWeaponFamily: this.progression.weaponFamily,
            weaponInventory: this.progression.weaponCollection,
            weaponMounted: this.weaponMounted,
            weaponModelsReady: this.vehicleModels.weaponModels.ready,
            bestTime: this.progression.bestTimeFor(this.track.id),
            reward: this.reward,
            garageGoal: this.race.phase === 'finished' ? this.progression.garageGoal : null,
            tracks: {
                harbor: this.progression.trackProgress('harbor'),
                quarry: this.progression.trackProgress('quarry'),
                mountain: this.progression.trackProgress('mountain'),
                windmill: this.progression.trackProgress('windmill'),
                town:this.progression.trackProgress('town'),
                oasis:this.progression.trackProgress('oasis'),
                snow:this.progression.trackProgress('snow'),
                twilight:this.progression.trackProgress('twilight'),
            },
            garageOpen: this.garageOpen,
            tracksOpen: this.tracksOpen,
            selectedTrack: this.selectedTrack,
            garageNotice: this.garageNotice,
            previewCar: this.previewCar,
            selectedCar: this.progression.selectedCar,
            ownsJifeng: this.progression.ownsCar('jifeng'),
            ownsLeiting: this.progression.ownsCar('leiting'),
            ownsGale: this.progression.ownsCar('gale'),
            tutorial: this.tutorial.stage,
            controlsOpen: this.controlsOpen, controlMode: this.controlMode,
            tutorialStartsRace: this.tutorialStartsRace,
            soundMuted: this.audio.muted,
        });
        const { width, height } = view.getVisibleSize();
        this.trophyShowcase.present(this.hud.trophyAnchor, width, height);
        this.walletCoin.present(this.hud.walletCoinAnchor, width, height);
    }

    private keyboardSteer(): number {
        const right = this.keys.has(KeyCode.KEY_D) || this.keys.has(KeyCode.ARROW_RIGHT);
        const left = this.keys.has(KeyCode.KEY_A) || this.keys.has(KeyCode.ARROW_LEFT);
        return Number(right) - Number(left);
    }

    private currentPedal(): Pedal | null {
        if (this.drivingTouch !== null) return this.pedal;
        if (this.keys.has(KeyCode.KEY_S) || this.keys.has(KeyCode.SPACE) || this.keys.has(KeyCode.ARROW_DOWN)) return 'brake';
        if (this.keys.has(KeyCode.KEY_W) || this.keys.has(KeyCode.ARROW_UP)) return 'gas';
        return null;
    }

    private onResize(): void {
        const portrait = this.hud.layout();
        this.clearControls();
        if (portrait) this.race.pause();
        this.syncShowroom();
        this.draw();
    }

    private onHide(): void {
        this.clearControls();
        this.world.clearScreenShake();
        this.hud.setScreenShake(0, 0);
        this.audio.suspend();
        this.race.pause();
        this.draw();
    }

    private beginRace(offerTutorial = true): void {
        if (this.race.phase !== 'ready' || this.raceStartDelay !== null) return;
        if (offerTutorial && !this.race.practice && this.tutorial.offer()) {
            this.clearControls(); this.practiceReturnTrack = this.track.id;
            this.tutorialStartsRace = true; this.draw(); return;
        }
        this.audio.beginRace();
        this.race.start();
    }

    private onTouchStart(event: EventTouch): void {
        if (this.front?.active || this.results?.active) return;
        this.audio.unlock();
        const id = event.getID();
        if (id === null || this.hud.portrait.active) return;
        const point = event.getUILocation(this.pointer);
        const action = this.actionAt(point);
        if (this.controlsOpen && !action) return;
        if (this.progression.pendingUnlock && action !== 'nextUnlock') return;
        if (this.tracksOpen && !this.achievementTrack && this.hud.hitTrackStrip(point)) {
            if (!this.trackTouch) {
                this.trackTouch = { id, x: point.x, y: point.y, offset: this.hud.trackScrollOffset, dragged: false };
                if (action) this.actionTouch = { id, action };
            }
            return;
        }
        if (action === 'fire') {
            if (this.fireTouch === null) { this.fireTouch = id; this.runAction('fire'); }
            return;
        }
        if ((this.tutorial.stage === 'welcome' || this.tutorial.stage === 'complete') && !action) return;
        if (action && !this.actionTouch) {
            this.actionTouch = { id, action };
        } else if (this.garageOpen || this.equipmentOpen) {
            if (!this.showroomTouch && this.hud.hitShowroom(point, this.equipmentOpen, this.equipmentOpen && this.partSlot === 'weapon'))
                this.showroomTouch = { id, x: point.x, y: point.y };
        } else if (!this.tracksOpen && (this.race.phase === 'ready' || this.race.phase === 'countdown' || this.race.phase === 'racing')) {
            if (this.steeringTouch === null && this.hud.hitWheel(point)) {
                this.steeringTouch = id;
                this.hud.readStick(point, this.stick);
            } else if (this.drivingTouch === null) {
                const pedal = this.hud.hitPedal(point);
                if (pedal) {
                    this.drivingTouch = id;
                    this.pedal = pedal;
                    if (pedal === 'gas') this.beginRace();
                }
            }
        }
    }

    private onTouchMove(event: EventTouch): void {
        const id = event.getID();
        if (id === null) return;
        const point = event.getUILocation(this.pointer);
        if (this.trackTouch?.id === id) {
            const touch = this.trackTouch;
            if (Math.hypot(point.x - touch.x, point.y - touch.y) > 10) { touch.dragged = true; this.actionTouch = null; }
            if (touch.dragged) { this.hud.scrollTracks(touch.offset + touch.x - point.x); this.draw(); }
            return;
        }
        if (this.showroomTouch?.id === id) {
            this.showroom.drag(point.x - this.showroomTouch.x, point.y - this.showroomTouch.y);
            this.showroomTouch.x = point.x;
            this.showroomTouch.y = point.y;
        }
        if (id === this.steeringTouch) this.hud.readStick(point, this.stick);
        if (id === this.drivingTouch) this.pedal = this.hud.hitPedal(point);
        if (id === this.fireTouch && !this.hud.hitFire(point)) this.fireTouch = null;
    }

    private onTouchEnd(event: EventTouch): void {
        const id = event.getID();
        if (id === null) return;
        const action = this.actionTouch?.id === id ? this.actionTouch.action : null;
        this.release(id);
        if (action && this.actionAt(event.getUILocation(this.pointer)) === action) this.runAction(action);
    }

    private actionAt(point: Vec2): HudAction | null {
        if (!this.garageOpen && !this.equipmentOpen && !this.tracksOpen && this.race.phase === 'racing') {
            if (this.hud.hitNitro(point)) return 'nitro';
            if ((!this.race.practice || this.tutorial.stage === 'fire') && this.hud.hitFire(point)) return 'fire';
        }
        return this.hud.hitAction(point);
    }

    private onTouchCancel(event: EventTouch): void {
        const id = event.getID();
        if (id !== null) this.release(id);
    }

    private release(id: number): void {
        if (id === this.trackTouch?.id) this.trackTouch = null;
        if (id === this.steeringTouch) {
            this.steeringTouch = null;
            this.stick.set(0, 0);
        }
        if (id === this.drivingTouch) {
            this.drivingTouch = null;
            this.pedal = null;
        }
        if (id === this.actionTouch?.id) this.actionTouch = null;
        if (id === this.showroomTouch?.id) this.showroomTouch = null;
        if (id === this.fireTouch) this.fireTouch = null;
    }

    private onTrackWheel(event: EventMouse): void {
        if (!this.tracksOpen || this.achievementTrack || this.front?.active || this.results?.active
            || !this.hud.hitTrackStrip(event.getUILocation(this.pointer))) return;
        const delta = Math.abs(event.getScrollX()) > Math.abs(event.getScrollY()) ? event.getScrollX() : -event.getScrollY();
        this.trackTouch = null; this.actionTouch = null;
        this.hud.scrollTracks(this.hud.trackScrollOffset + delta * .65); this.draw();
    }

    private onKeyDown(event: EventKeyboard): void {
        if (this.front?.active || this.results?.active) return;
        this.audio.unlock();
        if (this.controlsOpen) { if (event.keyCode === KeyCode.ESCAPE) this.runAction('closeControls'); return; }
        if (this.achievementTrack) { if (event.keyCode === KeyCode.ESCAPE) this.runAction('closeAchievements'); return; }
        if (this.exitConfirm) { if (event.keyCode === KeyCode.ESCAPE) this.runAction('cancelExit'); return; }
        if (this.progression.pendingUnlock && !this.tutorial.stage) {
            if (event.keyCode === KeyCode.ENTER || event.keyCode === KeyCode.ESCAPE) this.runAction('nextUnlock');
            return;
        }
        if (this.tutorial.stage === 'welcome' || this.tutorial.stage === 'complete') {
            if (event.keyCode === KeyCode.ENTER) this.runAction(this.tutorial.stage === 'welcome' ? 'startTutorial' : 'finishTutorial');
            if (event.keyCode === KeyCode.ESCAPE) this.runAction('skipTutorial');
            return;
        }
        if (this.hud.portrait.active || this.race.phase === 'wrecked' || this.keys.has(event.keyCode)) return;
        this.keys.add(event.keyCode);
        if (this.garageOpen || this.equipmentOpen) {
            if (this.garageOpen && event.keyCode === KeyCode.KEY_H) this.runAction('controls');
            if (event.keyCode === KeyCode.ESCAPE) this.runAction(this.equipmentOpen ? 'closeEquipment' : 'closeGarage');
            return;
        }
        if (this.tracksOpen) {
            if (event.keyCode === KeyCode.ESCAPE) this.runAction('closeTracks');
            if (event.keyCode === KeyCode.ARROW_LEFT || event.keyCode === KeyCode.ARROW_RIGHT) {
                const index = trackOrder.indexOf(this.selectedTrack) + (event.keyCode === KeyCode.ARROW_RIGHT ? 1 : -1);
                this.selectedTrack = trackOrder[Math.max(0, Math.min(trackOrder.length - 1, index))]; this.draw();
            }
            if (event.keyCode === KeyCode.ENTER) this.runAction('confirmTrack');
            return;
        }
        if (this.currentPedal() === 'gas') this.beginRace();
        if (event.keyCode === KeyCode.KEY_N) this.runAction('nitro');
        if (event.keyCode === KeyCode.KEY_E) this.runAction('fire');
        if (event.keyCode === KeyCode.KEY_R) this.runAction('restart');
        if (event.keyCode === KeyCode.KEY_C && this.race.phase === 'racing') this.runAction('recover');
        if (event.keyCode === KeyCode.KEY_P || event.keyCode === KeyCode.ESCAPE) {
            this.runAction(this.race.practice ? 'skipTutorial' : 'exitRace');
        }
    }

    private onKeyUp(event: EventKeyboard): void {
        this.keys.delete(event.keyCode);
    }

    private clearControls(): void {
        this.keys.clear();
        this.steeringTouch = this.drivingTouch = null;
        this.fireTouch = null;
        this.race.setFiring(false);
        this.actionTouch = null;
        this.trackTouch = null;
        this.showroomTouch = null;
        this.stick.set(0, 0);
        this.pedal = null;
        this.accumulated = 0;
    }

    private runAction(action: HudAction, animate = true): void {
        if (this.resultFlow.active && this.resultFlow.phase !== 'complete' && action !== 'retrySettlement' && action !== 'nextUnlock') return;
        if (animate && action === 'confirmTrack' && this.tracksOpen && this.progression.trackUnlocked(this.selectedTrack)) {
            const enteredTrack = this.selectedTrack;
            const revealed = (): void => {
                if (this.race.phase === 'ready' && !this.tracksOpen && !this.garageOpen && !this.equipmentOpen
                    && this.track.id === enteredTrack) this.raceStartDelay = 1;
            };
            // Block pedal shortcuts while the checker reveals the newly prepared grid.
            this.raceStartDelay = Infinity;
            if (this.front?.transition(() => this.runAction(action, false), revealed)) {
                this.clearControls(); return;
            }
            this.runAction(action, false); revealed(); return;
        }
        if (animate && ((action === 'closeTracks' && this.tracksOpen)
            || (action === 'closeEquipment' && this.equipmentOpen && !this.front?.supported))
            && this.front?.transition(() => this.runAction(action, false))) {
            this.clearControls(); return;
        }
        if (action === 'endPractice') action = 'skipTutorial';
        if (action === 'controls') {
            if (!this.garageOpen || this.progression.pendingUnlock) return;
            this.clearControls(); this.controlsOpen = true; this.syncShowroom(); this.draw(); return;
        }
        if (action === 'closeControls') { this.clearControls(); this.controlsOpen = false; this.syncShowroom(); this.draw(); return; }
        if (action === 'controlsKeyboard' || action === 'controlsTouch') {
            if (!this.controlsOpen) return;
            this.controlMode = action === 'controlsKeyboard' ? 'keyboard' : 'touch'; this.draw(); return;
        }
        if (action.startsWith('garageDot:')) {
            const id = action.slice('garageDot:'.length) as VehicleId;
            if (this.garageOpen && Object.prototype.hasOwnProperty.call(vehicles, id)) {
                this.previewVehicle(id); this.syncShowroom(); this.draw();
            }
            return;
        }
        if (action === 'achievementsHarbor' || action === 'achievementsQuarry' || action === 'achievementsMountain' || action === 'achievementsWindmill' || action === 'achievementsTown' || action === 'achievementsOasis' || action === 'achievementsSnow' || action === 'achievementsTwilight') {
            if (!this.tracksOpen) return;
            this.clearControls(); this.achievementTrack = action === 'achievementsTwilight' ? 'twilight' : action === 'achievementsSnow' ? 'snow' : action === 'achievementsOasis' ? 'oasis' : action === 'achievementsTown' ? 'town' : action === 'achievementsWindmill' ? 'windmill' : action === 'achievementsHarbor' ? 'harbor' : action === 'achievementsQuarry' ? 'quarry' : 'mountain'; this.draw(); return;
        }
        if (action === 'closeAchievements') { this.achievementTrack = null; this.draw(); return; }
        if (action === 'exitRace') {
            if (!['ready', 'countdown', 'racing'].includes(this.race.phase)) return;
            this.clearControls(); this.race.pause(); this.audio.suspend(); this.exitConfirm = true; this.draw(); return;
        }
        if (action === 'cancelExit') { this.exitConfirm = false; this.race.resume(); this.draw(); return; }
        if (action === 'confirmExit') {
            this.raceStartDelay = null;
            this.exitConfirm = false; this.clearControls(); this.race.restart(); this.applyVehicle(); this.world.resetEffects();
            this.raceId = null; this.reward = null; this.garageOpen = true; this.equipmentOpen = this.tracksOpen = false;
            this.frontNextPage = 'garage';
            this.syncShowroom(); this.draw(); return;
        }
        if (action === 'nextUnlock') {
            this.clearControls(); this.unlockError = this.progression.acknowledgeUnlock() ? '' : '保存失败，请重试';
            this.draw(); return;
        }
        if (action === 'nextStage') {
            if (!this.sim.finished || !this.reward || this.reward.place > 3 || this.progression.pendingUnlock) return;
            this.clearControls(); this.garageOpen = this.equipmentOpen = false;
            const next = this.progression.nextTrack(this.track.id);
            if (next) { this.progression.markSeen(('track:' + next) as UnlockId); this.switchTrack(next); this.beginRace(false); }
            else this.tracksOpen = true;
            this.syncShowroom(); this.draw(); return;
        }
        if (action === 'soundLibrary') {
            if (sys.isNative) return;
            const url = typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)
                ? new URL('sound-library/', window.location.href).href : 'https://play.powerboth.com/national-drift/sound-library/';
            sys.openURL(url);
            return;
        }
        if (action === 'sound') {
            this.audio.toggle();
            this.draw();
            return;
        }
        if (this.race.phase === 'wrecked') return;
        if (action === 'nitro') {
            if (this.race.activateNitro()) {
                this.audio.play('nitro');
                this.draw();
            }
            return;
        }
        if (action === 'fire') {
            if (this.race.practice && this.tutorial.stage !== 'fire') return;
            if (this.race.activateFire()) this.draw();
            return;
        }
        if (action === 'weaponZoomIn' || action === 'weaponZoomOut') {
            if (this.equipmentOpen && this.partSlot === 'weapon') this.showroom.magnify(action === 'weaponZoomIn' ? 1 : -1);
            return;
        }
        this.clearControls();
        if (/^gearDot\d+$/.test(action)) {
            const index = Number(action.slice(7));
            if (this.equipmentOpen && index >= 0 && index < gearAt(this.gearSlot).length) { this.gearIndices[this.gearSlot] = index; this.garageNotice = ''; }
            this.draw(); return;
        }
        switch (action) {
        case 'startRace':
            if (!this.garageOpen || this.progression.pendingUnlock) break;
            this.selectedTrack = this.progression.suggestedTrack(); this.tracksReturnGarage = true;
            this.garageOpen = this.equipmentOpen = false; this.tracksOpen = true;
            break;
        case 'confirmTrack':
            if (!this.tracksOpen || !this.progression.trackUnlocked(this.selectedTrack)) break;
            if (this.selectedTrack !== 'harbor') this.progression.markSeen(('track:' + this.selectedTrack) as UnlockId);
            this.switchTrack(this.selectedTrack); this.race.restart(); this.applyVehicle(); this.world.resetEffects();
            this.world.sync(this.race.racers, 0, true);
            this.raceId = null; this.reward = null; this.garageOpen = this.equipmentOpen = this.tracksOpen = false;
            break;
        case 'equipment':
            if (this.race.practice || !(this.race.phase === 'ready' || this.race.phase === 'finished' && (!!this.reward || this.sim.destroyed))) break;
            this.equipmentOpen = true;
            this.garageOpen = this.tracksOpen = false;
            this.previewCar = this.progression.selectedCar;
            this.previewWeaponFamily = this.progression.weaponFamily;
            this.weaponMounted = false;
            this.partPreview = Math.max(1, this.progression.partState(this.partSlot).equipped);
            this.garageNotice = '';
            break;
        case 'closeEquipment':
            this.equipmentOpen = false;
            this.garageOpen = true;
            this.frontNextPage = 'home';
            break;
        case 'slotTires':
        case 'slotNitro':
        case 'slotArmor':
        case 'slotWeapon':
            if (!this.equipmentOpen) break;
            this.gearSlot = action === 'slotTires' ? 'tires' : action === 'slotNitro' ? 'nitro' : action === 'slotArmor' ? 'armor' : 'weapon';
            this.garageNotice = '';
            break;
        case 'gearPrevious':
        case 'gearNext':
            if (!this.equipmentOpen) break;
            this.gearIndices[this.gearSlot] = (this.gearIndices[this.gearSlot] + (action === 'gearNext' ? 1 : gearAt(this.gearSlot).length - 1)) % gearAt(this.gearSlot).length;
            this.garageNotice = '';
            break;
        case 'gearDot0':
        case 'gearDot1':
        case 'gearDot2':
            if (this.equipmentOpen) { this.gearIndices[this.gearSlot] = Number(action.slice(-1)); this.garageNotice = ''; }
            break;
        case 'gearSpin':
            if (this.equipmentOpen) this.carSpinning = !this.carSpinning;
            break;
        case 'gearMain':
        case 'gearUpgrade': {
            if (!this.equipmentOpen) break;
            const item = this.currentGear(), library = this.progression.library;
            const before = this.progression.balance;
            const unlock = !library.unlocked[item.id], buy = !library.owned[item.id];
            const result = action === 'gearUpgrade' ? this.progression.upgradeGear(item.id)
                : unlock ? this.progression.unlockGear(item.id) : buy ? this.progression.purchaseGear(item.id) : this.progression.equipGear(item.id);
            if (this.progression.balance < before) this.audio.play('purchase');
            this.garageNotice = result === 'save-failed' ? '保存失败，金币未扣除，请重试' : result === 'insufficient' ? '金币不足，比赛后再来改装'
                : result === 'locked' ? '请先完成解锁条件并购买装备' : action === 'gearUpgrade'
                    ? '升级成功 · Lv.' + this.progression.library.owned[item.id] + (this.progression.library.owned[item.id] >= gearMaxLevel(item) ? '，已满级' : '，下一级已自动预览')
                    : unlock ? '资格已解锁，可购买永久装备' : buy ? '购买成功，点击装备应用到赛车' : '已装备 ' + item.name;
            if (this.race.phase === 'ready' && (result === 'bought' || result === 'selected')) this.applyVehicle();
            break;
        }
        case 'tutorial':
        case 'startTutorial':
            if (this.controlsOpen) {
                this.tutorialStartsRace = false; this.practiceReturnTrack = this.track.id;
            }
            this.controlsOpen = false; this.garageOpen = this.equipmentOpen = this.tracksOpen = false;
            this.tutorial.start();
            this.switchTrack('harbor', true);
            this.race.restart();
            this.world.resetEffects();
            this.world.sync(this.race.racers, 0, true);
            this.beginRace();
            break;
        case 'skipTutorial':
        case 'finishTutorial':
            this.tutorial.dismiss();
            if (this.race.practice) this.switchTrack(this.practiceReturnTrack);
            if (this.tutorialStartsRace) {
                this.tutorialStartsRace = false;
                if (this.practiceReturnTrack !== 'harbor') this.progression.markSeen(('track:' + this.practiceReturnTrack) as UnlockId);
                this.switchTrack(this.practiceReturnTrack); this.race.restart(); this.applyVehicle(); this.world.resetEffects();
                this.raceId = null; this.reward = null;
                this.garageOpen = this.equipmentOpen = this.tracksOpen = false;
                this.beginRace();
            } else { this.garageOpen = true; this.previewCar = this.progression.selectedCar; }
            break;
        case 'pause':
            this.audio.suspend();
            this.race.pause();
            break;
        case 'resume':
            this.race.resume();
            break;
        case 'recover':
            this.sim.recover();
            this.world.sync(this.race.racers, 0, true);
            break;
        case 'garage':
            this.frontNextPage = 'garage';
            this.garageOpen = this.race.phase === 'ready'
                || (this.race.phase === 'finished' && (!!this.reward || this.sim.destroyed));
            this.previewCar = (this.race.phase === 'finished' ? this.progression.garageGoal?.preview : undefined)
                ?? this.progression.selectedCar;
            this.garageNotice = '';
            break;
        case 'closeGarage':
            if (this.front?.supported) { this.frontNextPage = 'home'; this.garageOpen = true; this.front.open('home'); break; }
            this.garageOpen = false;
            this.equipmentOpen = false;
            break;
        case 'tracks':
            this.selectedTrack = this.progression.suggestedTrack();
            this.tracksReturnGarage = this.garageOpen;
            this.garageOpen = this.equipmentOpen = false;
            this.tracksOpen = this.race.phase === 'ready'
                || (this.race.phase === 'finished' && (!!this.reward || this.sim.destroyed));
            break;
        case 'closeTracks':
            this.tracksOpen = false;
            this.garageOpen = this.front?.supported || this.tracksReturnGarage;
            this.frontNextPage = 'home';
            break;
        case 'trackHarbor':
        case 'trackQuarry':
        case 'trackWindmill':
        case 'trackTown':
        case 'trackOasis':
        case 'trackSnow':
        case 'trackTwilight':
        case 'trackMountain': {
            if (!this.tracksOpen) break;
            const track = action === 'trackTwilight' ? 'twilight' : action === 'trackSnow' ? 'snow' : action === 'trackOasis' ? 'oasis' : action === 'trackTown' ? 'town' : action === 'trackWindmill' ? 'windmill' : action === 'trackMountain' ? 'mountain' : action === 'trackQuarry' ? 'quarry' : 'harbor';
            this.selectedTrack = track;
            break;
        }
        case 'garagePrevious':
        case 'garageNext': {
            if (!this.garageOpen) break;
            const ids = Object.keys(vehicles) as VehicleId[], index = ids.indexOf(this.previewCar);
            const next = ids[(index + (action === 'garageNext' ? 1 : -1) + ids.length) % ids.length];
            this.previewVehicle(next);
            break;
        }
        case 'previewFeiyan':
        case 'previewJifeng':
        case 'previewLeiting':
            this.previewVehicle(action === 'previewFeiyan' ? 'feiyan' : action === 'previewJifeng' ? 'jifeng' : 'leiting');
            break;
        case 'buyCar':
        case 'selectCar':
            if (this.garageOpen) {
                const before = this.progression.balance;
                const result = action === 'buyCar' ? this.progression.purchaseCar(this.previewCar)
                    : this.progression.selectCar(this.previewCar);
                if (this.progression.balance < before) this.audio.play('purchase');
                this.garageNotice = result === 'save-failed' ? '保存失败，请重试' : '';
                if (this.race.phase === 'ready') this.applyVehicle();
            }
            break;
        case 'buyTires':
            if (this.garageOpen) {
                const before = this.progression.balance;
                const result = this.progression.purchaseTires();
                if (this.progression.balance < before) this.audio.play('purchase');
                this.garageNotice = result === 'save-failed' ? '保存失败，请重试' : '';
                if (this.race.phase === 'ready') this.applyVehicle();
            }
            break;
        case 'retrySettlement':
            this.settleRace();
            break;
        case 'restart':
            if (this.race.practice) {
                this.runAction('startTutorial');
                return;
            }
            if (this.sim.finished && !this.reward) break;
            this.resultFlow.close();
            this.race.restart();
            this.applyVehicle();
            this.world.resetEffects();
            this.raceId = null;
            this.reward = null;
            this.garageOpen = false;
            this.equipmentOpen = false;
            this.tracksOpen = false;
            this.world.sync(this.race.racers, 0, true);
            break;
        }
        if (this.equipmentOpen) this.progression.markSeen(('gear:' + this.currentGear().id) as UnlockId);
        this.syncShowroom();
        this.draw();
    }

    private finish(): void {
        this.clearControls();
        this.world.clearNitro();
        this.settleRace();
        if (!this.race.practice && this.results?.supported) {
            this.resultPlace = this.reward?.place ?? this.race.standings.findIndex(racer => racer.id === 0) + 1;
            this.resultFlow.open();
            if (!this.sim.destroyed && this.resultPlace <= 3 && this.results?.supported) this.audio.play('victory');
        }
        this.draw();
    }

    private settleRace(): void {
        if (this.race.practice || this.race.phase !== 'finished' || !this.sim.finished || this.reward) return;
        this.raceId ??= this.progression.nextRaceId();
        if (this.raceId === null) return;
        const place = this.race.standings.findIndex(racer => racer.id === 0) + 1;
        this.reward = this.progression.settle(this.raceId, place, this.sim.time, this.track.id, {
            ...this.race.stats, hits: this.race.weapons.playerHits, healthRatio: this.sim.health / this.sim.maxHealth,
        });
        // Awards are committed atomically here; their presentation follows the four-second result reveal.
    }

    private switchTrack(id: TrackId, practice = false): void {
        this.resultFlow.close(); this.results?.hide();
        this.tracksOpen = false;
        if (this.track.id === id && this.race.practice === practice) return;
        this.world.setVisible(false);
        this.world.destroy();
        this.track = this.tracks[id];
        this.race = new RaceSession(this.track, practice);
        this.sim = this.race.player;
        this.raceId = null;
        this.reward = null;
        this.world = new HarborView(this.node, this.track, this.race.racers, this.vehicleModels, this.race.weapons);
        this.applyVehicle();
        this.world.sync(this.race.racers, 0, true);
    }

    private applyVehicle(): void {
        const vehicle = vehicles[this.progression.selectedCar];
        const unarmed = !this.race.practice && this.track.id === 'harbor' && !this.progression.career.completed.includes('harbor');
        this.race.configureOpponents(vehicle, Math.random, unarmed, this.progression.career.cars, this.progression.library);
        for (const racer of this.race.racers.slice(1)) {
            this.world.updateOpponentModel(racer);
        }
        this.sim.onImpact = this.vibrateImpact;
        this.sim.vehicle = vehicle;
        const loadout = this.progression.loadout;
        if (unarmed && !this.progression.weaponTrialActive) loadout.weapon = 0;
        else if (this.race.practice && !loadout.weapon) loadout.weapon = 1;
        const metrics = carMetrics(vehicle, this.progression.library);
        this.sim.lateralGrip = metrics.grip / vehicle.grip;
        this.sim.maxHealth = metrics.health;
        this.sim.speedModifier = metrics.speed / 3.6 - vehicle.topSpeed;
        this.sim.boostModifier = metrics.boost / 3.6 - vehicle.boostSpeed;
        this.sim.acceleration = (1000 / 60) / metrics.acceleration;
        this.sim.nitroDuration = metrics.nitro;
        this.sim.mudRetention = metrics.wet;
        this.sim.health = this.sim.maxHealth;
        this.race.racers[0].gun.level = loadout.weapon;
        this.race.racers[0].gun.family = this.progression.weaponFamily;
        this.race.weapons.reset(this.race.racers);
        this.race.racers[0].name = '你 · ' + vehicle.name;
        this.race.racers[0].color = vehicle.color;
        const bottle = gearById(this.progression.library.selected.nitro!);
        this.world.updatePlayerModel(this.sim, loadout, this.progression.weaponFamily, bottle?.variant ?? 0);
    }

    private syncShowroom(): void {
        this.syncFront();
        if (this.front?.active) { this.world.setVisible(false); this.showroom.root.active = false; return; }
        if (this.controlsOpen || this.tracksOpen) { this.world.setVisible(false); this.showroom.root.active = false; return; }
        const show = (this.garageOpen || this.equipmentOpen) && !this.hud.portrait.active;
        this.world.setVisible(!show);
        if (!show) {
            this.showroom.root.active = false;
            return;
        }
        const { width, height } = view.getVisibleSize();
        if (this.equipmentOpen) {
            const library = this.progression.library, item = this.currentGear(), bottle = gearById(library.selected.nitro!);
            this.showroom.showLibrary(vehicles[this.progression.selectedCar], this.progression.loadout, this.progression.weaponFamily,
                item, Math.max(1, library.owned[item.id]), bottle?.variant ?? 0, this.hud.libraryHud.carBounds,
                this.hud.libraryHud.itemBounds, width, height, this.carSpinning);
            return;
        }
        const weapon = this.equipmentOpen && this.partSlot === 'weapon';
        this.showroom.layout(weapon ? this.hud.weaponBounds : this.equipmentOpen ? this.hud.equipmentBounds : this.hud.showroomBounds, width, height);
        const loadout = { ...this.progression.loadout };
        if (this.equipmentOpen) loadout[this.partSlot] = this.partPreview;
        this.showroom.show(vehicles[this.previewCar], loadout, weapon ? this.previewWeaponFamily : this.progression.weaponFamily,
            weapon && !this.weaponMounted, gearById(this.progression.library.selected.nitro!)?.variant ?? 0,
            !this.progression.carUnlocked(this.previewCar));
    }

    private previewVehicle(id: VehicleId): void {
        this.previewCar = id;
        this.progression.markSeen(('car:' + id) as UnlockId);
        this.garageNotice = '';
    }

    private currentGear(): Gear { return gearAt(this.gearSlot)[this.gearIndices[this.gearSlot]]; }

    private homeState(): HomeState {
        const library = this.progression.library, unseen = this.progression.career.unseen;
        const vehicle = vehicles[this.progression.selectedCar], item = this.currentGear(), level = Math.max(1, library.owned[item.id]);
        const specs = gearMetrics(vehicle, library, item), shown = this.gearSlot === 'tires' || this.gearSlot === 'nitro' ? [0, 1, 3]
            : this.gearSlot === 'armor' ? [0, 1, 2] : [0, 1, 2, 3];
        return { chinese: isChinese, balance: this.progression.available ? this.progression.balance : null,
            selected: this.progression.selectedCar, preview: this.previewCar, volumes: this.audio.volumes, muted: this.audio.muted,
            notice: localize(this.garageNotice), newEquipment: unseen.some(id => id.startsWith('gear:')),
            equipment: { slot: this.gearSlot, index: this.gearIndices[this.gearSlot], carName: localize(vehicle.name),
                items: gearAt(this.gearSlot).map(gear => ({ id: gear.id, name: localize(gear.name), description: localize(gear.description),
                    shortName: gear.shortName, nameEn: gear.nameEn, descriptionEn: gear.descriptionEn, variant: gear.variant, maxLevel: gearMaxLevel(gear), level: library.owned[gear.id], unlocked: library.unlocked[gear.id], qualified: this.progression.gearQualified(gear.id),
                    equipped: library.selected[gear.slot] === gear.id, price: gear.price, upgrade: gear.upgrades[library.owned[gear.id] - 1] ?? 0,
                    condition: localize(this.progression.gearRequirement(gear.id)) })),
                base: { ...carMetrics(vehicle, library) }, preview: { ...carMetrics(vehicle, library, { id: item.id, level }) },
                next: { ...carMetrics(vehicle, library, { id: item.id, level: Math.min(gearMaxLevel(item), level + 1) }) },
                metrics: shown.map(index => { const spec = specs[index]; return { scale: spec.scale, name: localize(spec.name.replace(' · 越低越好', '')),
                    value: spec.value, next: spec.next, unit: spec.unit, digits: spec.digits, quality: spec.quality(spec.value), nextQuality: spec.quality(spec.next) }; }) },
            cars: vehicleTiers.map(id => ({ id, name: localize(vehicles[id].name), grade: vehicles[id].grade, requiredWins: vehicleWinsRequired(id), podiumWins: this.progression.career.vehicleWins,
                category: localize(vehicles[id].category), price: vehicles[id].price, owned: this.progression.ownsCar(id),
                unlocked: this.progression.carUnlocked(id), isNew: unseen.includes(('car:' + id) as UnlockId),
                metrics: carMetrics(vehicles[id], library) })) };
    }

    private homeModels() {
        return this.vehicleModels.homeMeshes(this.progression.loadout, this.progression.weaponFamily,
            gearById(this.progression.library.selected.nitro!)?.variant ?? 0);
    }

    private syncFront(): void {
        if (!this.front?.supported) return;
        const eligible = (this.garageOpen || this.equipmentOpen) && !this.tracksOpen && !this.controlsOpen
            && !this.progression.pendingUnlock && this.tutorial.stage !== 'welcome' && this.tutorial.stage !== 'complete';
        if (!eligible) { this.front.hide(); return; }
        const key = JSON.stringify([this.progression.loadout, this.progression.weaponFamily, this.progression.library.selected.nitro]);
        if (this.frontMeshKey !== key) { this.front.updateModels(this.homeModels()); this.frontMeshKey = key; }
        const desired: HomePage = this.equipmentOpen ? 'equipment' : this.frontNextPage;
        if (!this.front.active || this.equipmentOpen && this.front.page !== 'equipment' || !this.equipmentOpen && this.front.page === 'equipment') this.front.open(desired);
        this.world.setVisible(false); this.showroom.root.active = false;
    }

    private homeCommand(action: string, value?: string, amount?: number): void {
        if (!this.front?.active) return;
        this.audio.unlock(); this.clearControls();
        if (action === 'navigate' && (value === 'home' || value === 'garage' || value === 'options')) {
            this.frontNextPage = value;
            if (value === 'garage') this.previewCar = this.progression.selectedCar;
        } else if (action === 'preview' && value && Object.prototype.hasOwnProperty.call(vehicles, value)) {
            this.previewVehicle(value as VehicleId);
        } else if ((action === 'buy' || action === 'equip') && value && Object.prototype.hasOwnProperty.call(vehicles, value)) {
            const id = value as VehicleId, before = this.progression.balance;
            const result = action === 'buy' ? this.progression.purchaseCar(id) : this.progression.selectCar(id);
            if (this.progression.balance < before) this.audio.play('purchase');
            this.garageNotice = result === 'save-failed' ? '保存失败，请重试' : result === 'insufficient' ? '金币不足' : result === 'locked' ? '未解锁' : '';
            if ((result === 'bought' || result === 'selected') && (this.race.phase === 'ready' || this.race.phase === 'finished')) this.applyVehicle();
        } else if (action === 'volume' && ['master', 'engine', 'effects', 'music'].includes(value ?? '')) {
            this.garageNotice = this.audio.setVolume(value as VolumeChannel, amount ?? NaN) ? '' : '保存失败，请重试';
        } else if (action === 'sound') this.audio.toggle();
        else if (action === 'start') { this.runAction('startRace'); return; }
        else if (action === 'equipment') { this.runAction('equipment'); return; }
        else if (action === 'closeEquipment') { this.runAction('closeEquipment', false); return; }
        else if (action === 'gear' && this.equipmentOpen && value && (['slotTires','slotNitro','slotArmor','slotWeapon','gearPrevious','gearNext','gearMain','gearUpgrade'].includes(value) || /^gearDot\d+$/.test(value))) { this.runAction(value as HudAction, false); return; }
        else if (action === 'controls') { this.runAction('controls'); return; }
        this.draw();
    }

    private resultState(): ResultState {
        const trackData = (track: HarborTrack): ResultState['track'] => ({ id: track.id, name: stageName(track.id), laps: track.laps,
            points: track.samples.map(point => [point.x, point.z]), bounds: { ...track.bounds } });
        const notice = this.progression.pendingUnlock, item = notice?.kind === 'gear' ? gearById(notice.id.slice(5)) : undefined;
        const reward = this.reward, place = this.resultPlace;
        return { key: String(this.resultFlow.serial), phase: this.resultFlow.phase, elapsed: this.resultFlow.elapsed,
            chinese: isChinese, resumed: this.resultFlow.resumed, track: trackData(this.track), place,
            won: !this.sim.destroyed && place <= 3, wrecked: this.sim.destroyed, time: this.sim.time,
            bestTime: this.progression.bestTimeFor(this.track.id), newBest: !!reward?.newBest, newTrophy: !!reward?.newTrophy,
            balance: this.progression.available ? this.progression.balance : null,
            reward: reward ? { finish: reward.finish, placing: reward.placing, challenge: reward.challenge,
                achievements: reward.achievementCoins ?? 0, milestones: reward.milestoneCoins ?? 0,
                total: reward.finish + reward.placing + reward.challenge + (reward.achievementCoins ?? 0) + (reward.milestoneCoins ?? 0) }
                : this.sim.destroyed ? { finish: 0, placing: 0, challenge: 0, achievements: 0, total: 0 } : null,
            error: this.unlockError || (!this.resultFlow.resumed && !this.sim.destroyed && !reward ? (isChinese ? '保存失败，请重试' : 'Save failed. Please retry.') : ''),
            nextTrack: this.progression.nextTrack(this.track.id),
            careerComplete: this.progression.careerComplete, tasksComplete: this.progression.tasksComplete,
            completedTasks: this.progression.completedTaskCount, totalTasks: 32,
            rows: this.race.standings.map(racer => ({ id: racer.id, name: localize(racer.id === 0 ? racer.car.vehicle.name : racer.name), player: racer.id === 0,
                finished: racer.car.finished, destroyed: racer.car.destroyed, time: racer.car.time })),
            unlock: notice ? { ...notice, name: localize(notice.name), detail: localize(notice.detail), footer: localize(notice.footer),
                slot: item?.slot, variant: item?.variant,
                track: notice.kind === 'track' ? trackData(this.tracks[notice.id.slice(6) as TrackId]) : undefined } : null,
            unlockCount: this.progression.career.pending.length };
    }

    private resultCommand(action: string): void {
        if (!this.resultFlow.active) return;
        this.audio.unlock(); this.clearControls();
        if (action === 'retry' && this.resultFlow.phase === 'reward') this.settleRace();
        else if (action === 'continue' && this.resultFlow.phase === 'reward' && (this.reward || this.sim.destroyed)) {
            this.resultFlow.phase = this.progression.pendingUnlock ? 'unlock' : 'complete';
            if (this.resultFlow.phase === 'unlock') this.audio.play('cue');
        } else if (action === 'continue' && this.resultFlow.phase === 'unlock') {
            this.unlockError = this.progression.acknowledgeUnlock() ? '' : (isChinese ? '保存失败，请重试' : 'Save failed. Please retry.');
            if (!this.unlockError) {
                if (!this.progression.pendingUnlock) this.resultFlow.phase = 'complete';
                else this.audio.play('cue');
            }
        } else if (this.resultFlow.phase === 'complete' && (action === 'garage' || action === 'race')) {
            const won = !this.sim.destroyed && this.resultPlace <= 3;
            this.resultFlow.close(); this.results?.hide();
            this.runAction(action === 'garage' ? 'garage' : won && this.progression.nextTrack(this.track.id) ? 'nextStage' : 'restart');
            return;
        }
        if (this.resultFlow.resumed && this.resultFlow.phase === 'complete') {
            this.resultFlow.close(); this.results?.hide(); this.frontNextPage = 'home';
        }
        this.draw();
    }
}


