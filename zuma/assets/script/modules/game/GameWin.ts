import * as cc from "../../migration/Creator2D";
/**
 * 主场景
 */
import GameConst from "../../core/common/GameConst";
import LevelConfig from "../../core/common/LevelConfig";
import BasePanel from "../../core/component/BasePanel";
import { Core } from "../../core/Core";
import LevelBase from "../../core/levels/LevelBase";
import AndroidAds from '../../core/manager/AndroidAds';
import Model from "../../core/manager/Model";
import BezierUtil from "../../core/utils/BezierUtil";
import Utils from "../../core/utils/Utils";
import { gameText } from '../../ui/GameLanguage';
import RoundLoading from '../loading/RoundLoading';
import AnimationHelper from "./AnimationHelper";
import Ball from "./Ball";
import BonusScore from "./BonusScore";
import ChainTip from "./ChainTip";
import ComboTip from "./ComboTip";
import EffectHelper from "./EffectHelper";
import FirstShotGuide, { GuideShot } from './FirstShotGuide';
import Frog from "./Frog";
import GameHudUI from "./GameHudUI";
import { ArtworkLayer, BoardCover, loadMapArtwork, MapArtwork, TerrainOpening } from './MapArtwork';
import PathLine from "./PathLine";
import ScoreTip from "./ScoreTip";
import SpecialBall from "./SpecialBall";
import { GUIDE_ADJUSTMENTS, MARBLE_ENTRY_INDEX as INIT_POS } from './TrackPosition';
import {
    BOARD_ANGLE, BOARD_HEIGHT, BOARD_WIDTH, createUiChild, measureViewport, setSpriteCover,
} from '../../ui/PortraitLayout';


const baseCount: number = 60
const initBall: number = 18;
const SPEED: number = 15;//发射速度
const SPEED2: number = 30;//发射速度加快，有箭头的时候
const BALL_SIZE: number = 36
const DIS: number = 36//相差多少个单位坐标
const FIRST_PROP_DELAY = 1200;
const OPENING_GUIDE_KEY = 'zuma.adventureOpeningGuideCompleted';
const CONTINUE_BUFFER_MS = 3000;
interface BoardBounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

const { ccclass, property } = cc._decorator;

@ccclass("GameWin")
export default class GameWin extends BasePanel {

    @property(cc.Prefab)
    ballPrefab: cc.Prefab = null

    @property(cc.Prefab)
    speciallBallPrefab: cc.Prefab = null

    @property(cc.Prefab)
    frogPrefab: cc.Prefab = null

    @property(cc.Prefab)
    scoreTipPrefab: cc.Prefab = null

    @property(cc.Prefab)
    comboPrefab: cc.Prefab = null

    @property(cc.Prefab)
    chainPrefab: cc.Prefab = null

    @property(cc.Prefab)
    bonusPrefab: cc.Prefab = null

    @property(cc.Prefab)
    pathStarPrefab: cc.Prefab = null

    @property(cc.Sprite)
    private bg: cc.Sprite = null;

    @property(cc.Texture2D)
    private guideStone: cc.Texture2D = null;

 
    //  private stepData: Array<Array<number>>;

    private currentLevelData: LevelBase;
    private balls: Array<Ball> = [];

    //本游戏最多两条路径
    private balls1: Array<Ball> = [];
    private balls2: Array<Ball> = [];

    private specialBalls: Array<SpecialBall> = []
    //已经创建的球的数量
    private _createdIndex: number = 0


    @property(cc.Node)
    private container: cc.Node = null;

    @property(cc.Node)
    private effectLayer: cc.Node = null;
    private board: cc.Node;
    private terrainOpening?: TerrainOpening;
    private coastTrackMaterial?: cc.Material;
    private launcherCarriage: cc.Node;
    private tipLayer: cc.Node;
    private tipTop: number;
    private roundLoading?: RoundLoading;
    private readonly artFrames: cc.SpriteFrame[] = [];
    private readonly artTextures = new Set<cc.Texture2D>();
    private playableBounds: BoardBounds = {
        minX: -BOARD_WIDTH / 2, maxX: BOARD_WIDTH / 2,
        minY: -BOARD_HEIGHT / 2, maxY: BOARD_HEIGHT / 2,
    };
    private aimingTouch: number | null = null;
    // private shootBalls: Array<Ball>;
    private shootBall: Ball;
    private shootX: number = 0
    private shootY: number = 0
    private shooter: Frog;
    private firstShotGuide: FirstShotGuide | null = null;

    private comboCount: number = 0
    private chainCount: number = 0
    private gapCount: number = 0

    //路径
    private pathLineList: PathLine[] = [];

    //挤压的球
    private crushedBalls: any;
    //吸附的球
    private attractedBalls: any;

    //锁定，
    private lock: boolean = false;
    pause: boolean = false;
    private roundEnding = false;
    private continueUsed = false;
    private continueOffered = false;

    //小球最终到达的位置，用于加分效果
    private endPosIndex1 = 0;
    private endPosIndex2 = 0;
    private endPosIndex3 = 0;
    //移动
    private moveDelay: number = 1
    private moveDelayCount: number = 0
    //随机道具
    private randomPropDelay: number = 0
    private randomPropDelayCount: number = 0


    //buffer效果 0=暂停 1=减速 2=后退 3=瞄准 4=箭头 5=消除同色 6=闪电打一定区域的
    private bufferTime = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    private bufferAidTime = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    private bufferEffect = [0, 0, 0, 0, 0, 0, 0, 0, 0]

    //警告 单位球的距离
    private warningDis = [1, 2, 3, 4, 6, 8, 10, 12]

    //入口位置列表
    private entryList: cc.Node[] = [];
    //装饰物列表
    private decoratList: cc.Node[] = [];

    @property(GameHudUI)
    private hud: GameHudUI = null

    onLoad() {


        this.lock = true
        Model.game.score = 0;
     
        var level = LevelConfig.levels[Model.game.selectedLevel]
        this.currentLevelData = level
        this.currentLevelData.reset()

        this.hud.node.active = false;
        this.showRoundLoading(Model.game.selectedLevel);
        void this.loadRound(Model.game.selectedLevel);
    }

    private async loadRound(level: number): Promise<void> {
        let progress = 0.12;
        let failureText = gameText('无法读取关卡资源', 'Could not read level resources');
        const prepare = <T>(task: Promise<T>, weight: number, errorText: string): Promise<T> => task.then(value => {
            progress += weight;
            if (cc.isValid(this, true)) this.roundLoading?.setProgress(progress);
            return value;
        }, error => {
            failureText = errorText;
            throw error;
        });
        try {
            const map = await AnimationHelper.loadBundle('map');
            if (!cc.isValid(this, true)) return;
            this.roundLoading.setProgress(progress, gameText('正在加载地图和道具…', 'Loading map and marbles…'));
            const [artwork] = await Promise.all([
                prepare(loadMapArtwork(map, level, this.currentLevelData, {
                    retain: texture => {
                        if (!cc.isValid(this, true)) return false;
                        this.retainArtTexture(texture);
                        return true;
                    },
                    retry: (path, error) => {
                        if (!cc.isValid(this, true)) return false;
                        console.info(`Level ${level} map retry: ${path}`, error);
                        this.roundLoading?.setProgress(progress, gameText('正在重新读取地图…', 'Retrying map download…'));
                        return true;
                    },
                }), 0.42, gameText('地图图片加载失败', 'Could not load map art')),
                prepare(AnimationHelper.prepareGameplay(map, AnimationHelper.ballColorCount(level)),
                    0.40, gameText('球体或道具资源加载失败', 'Could not load marbles or effects')),
            ]);
            if (!cc.isValid(this, true)) return;
            failureText = gameText('无法初始化关卡', 'Could not initialize level');
            this.roundLoading.setProgress(0.94, gameText('正在布置棋盘…', 'Preparing board…'));
            this.hud.node.active = true;
            this.startRound(artwork);
            this.roundLoading.node.destroy();
            this.roundLoading = undefined;
        } catch (error) {
            if (!cc.isValid(this, true)) return;
            console.error(`Could not open level ${level}: ${failureText}`, error);
            this.hud.node.active = false;
            this.pathLineList = [];
            this.roundLoading.node.setSiblingIndex(this.node.children.length - 1);
            const asset = error instanceof Error ? error.message.match(/^map\/(.+?): /)?.[1] : undefined;
            this.roundLoading.fail(failureText, asset);
        }
    }

    private showRoundLoading(level: number): void {
        const root = createUiChild(this.node, 'Round loading');
        this.roundLoading = root.addComponent(RoundLoading);
        this.roundLoading.configure(level, () => {
            Core.winManager.removeWin('GameWin');
            Core.winManager.open(Model.game.isChallenge ? 'MenuWin' : 'LevelWin', true);
        }, () => {
            Core.winManager.removeWin('GameWin');
            Core.winManager.open('GameWin', true);
        });
    }

    private startRound(artwork: MapArtwork): void {
        this.setupPortraitBoard();
        this.setupMapArtwork(artwork);

        this.initMap()
        this.showPath()
        this.initShoot()

        Core.soundManager.playBGM('sound/zuma')

    }

    initMap() {

        for (var j = 1; j <= this.currentLevelData.pathCount; j++) {
            this.currentLevelData['stepData' + j] = this.getStepData(this.currentLevelData['path' + j])
            this.createEntry(this.currentLevelData['path' + j], this.currentLevelData['stepData' + j])
        }
        this.playableBounds = this.measurePlayableBounds();
        this.layoutPortraitBoard();

    }
    private setupPortraitBoard(): void {
        this.bg.node.name = 'Map background';
        this.bg.node.setSiblingIndex(0);
        this.bg.sizeMode = cc.Sprite.SizeMode.CUSTOM;

        this.board = createUiChild(this.node, 'Rotated board');
        this.board.getComponent(cc.UITransform).setContentSize(BOARD_WIDTH, BOARD_HEIGHT);
        this.board.angle = BOARD_ANGLE;
        this.board.setSiblingIndex(1);
        for (const child of [this.container, this.effectLayer]) {
            child.setParent(this.board);
        }
        this.tipLayer = createUiChild(this.node, 'Upright tips');
        this.hud.node.setSiblingIndex(this.node.children.length - 1);
        cc.view.on('canvas-resize', this.layoutPortraitBoard, this);
        this.layoutPortraitBoard();
    }

    private setupMapArtwork(artwork: MapArtwork): void {
        this.bg.spriteFrame = this.createArtFrame(artwork.terrain);
        this.terrainOpening = artwork.opening;
        artwork.behindBalls.forEach((layer, index) => this.addArtworkLayer(layer).setSiblingIndex(index));
        if (artwork.coast) {
            const { effect, mask } = artwork.coast;
            this.retainArtTexture(mask);
            this.coastTrackMaterial = new cc.Material();
            this.coastTrackMaterial.initialize({ effectAsset: effect });
            this.coastTrackMaterial.setProperty('terrainMask', mask);
            this.coastTrackMaterial.setProperty('terrainPaint', artwork.terrain);
            this.board.getChildByName('Portrait track').getComponent(cc.Sprite).customMaterial = this.coastTrackMaterial;
        }
        this.launcherCarriage = this.board.getChildByName('Launcher carriage');
        artwork.inFrontOfBalls.forEach(layer => this.addArtworkLayer(layer));
        artwork.covers.forEach(cover => this.addBoardCover(cover));
        this.layoutPortraitBoard();
    }

    private retainArtTexture(texture: cc.Texture2D): void {
        if (this.artTextures.has(texture)) return;
        texture.addRef();
        this.artTextures.add(texture);
    }

    private createArtFrame(texture: cc.Texture2D): cc.SpriteFrame {
        this.retainArtTexture(texture);
        const frame = cc.makeSpriteFrame(texture);
        frame.packable = false;
        this.artFrames.push(frame);
        return frame;
    }

    private addArtworkLayer({ name, texture, width, height, x = 0, y = 0, castShadow }: ArtworkLayer): cc.Node {
        const node = createUiChild(this.board, name);
        // Art is already portrait. The original gameplay coordinates still rotate with the board.
        node.angle = -BOARD_ANGLE;
        node.setPosition(-y, x, 0);
        node.getComponent(cc.UITransform).setContentSize(width, height);
        const frame = this.createArtFrame(texture);
        if (castShadow) {
            this.addArtworkShadow(node, frame, width, height);
            this.setArtworkSprite(createUiChild(node, 'Scenery texture'), frame, width, height);
        } else {
            this.setArtworkSprite(node, frame, width, height);
        }
        return node;
    }

    private setArtworkSprite(node: cc.Node, frame: cc.SpriteFrame, width: number, height: number): cc.Sprite {
        const sprite = node.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        node.getComponent(cc.UITransform).setContentSize(width, height);
        return sprite;
    }

    private addArtworkShadow(parent: cc.Node, frame: cc.SpriteFrame, width: number, height: number): void {
        const shadow = createUiChild(parent, 'Ground shadow');
        const falloff = [
            [6, -7, 1.12, 9],
            [7, -8, 1.07, 17],
            [5, -6, 1.045, 29],
            [3, -4, 1.02, 46],
            [1.5, -2, 1, 82],
        ];
        for (const [dx, dy, scale, alpha] of falloff) {
            const silhouette = createUiChild(shadow, 'Shadow silhouette');
            silhouette.setPosition(dx, dy, 0);
            const sprite = this.setArtworkSprite(silhouette, frame, width * scale, height * scale);
            sprite.color = new cc.Color(47, 35, 26, alpha);
        }
    }

    private addBoardCover({ kind, name, texture, width, height, x, y, angle }: BoardCover): void {
        const node = createUiChild(this.container, (kind === 'bridge' ? 'Bridge ' : 'Entrance ') + name);
        const transform = node.getComponent(cc.UITransform);
        transform.setAnchorPoint(0, 1);
        transform.setContentSize(width, height);
        node.setPosition(x, y, 0);
        node.angle = angle;
        const sprite = node.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = this.createArtFrame(texture);
        node.zIndex = kind === 'bridge' ? 1 : 10;
        (kind === 'bridge' ? this.decoratList : this.entryList).push(node);
    }

    private layoutPortraitBoard(): void {
        const viewport = measureViewport();
        const hudBottom = this.hud.layout(viewport);
        this.tipTop = hudBottom;
        setSpriteCover(this.bg, { ...viewport, width: viewport.width + 2, height: viewport.height + 2 });
        if (!this.terrainOpening) return;

        const { width, height } = this.bg.node.getComponent(cc.UITransform);
        const opening = this.terrainOpening;
        const artLeft = (opening.left - 0.5) * width;
        const artRight = (opening.right - 0.5) * width;
        const artTop = (0.5 - opening.top) * height;
        const artBottom = (0.5 - opening.bottom) * height;
        const safeHalfWidth = viewport.safeWidth / 2 - 6 * viewport.uiScale;
        const playLeft = Math.max(viewport.centerX - safeHalfWidth, artLeft);
        const playRight = Math.min(viewport.centerX + safeHalfWidth, artRight);
        const playTop = Math.min(hudBottom - 8 * viewport.uiScale, artTop);
        const playBottom = Math.max(viewport.bottom + 20 * viewport.uiScale, artBottom);

        const { minX, maxX, minY, maxY } = this.playableBounds;
        // A quarter turn swaps the two axes. One scale keeps the balls round.
        const boardWidth = maxY - minY;
        const boardHeight = maxX - minX;
        const scale = Math.min((playRight - playLeft) / boardWidth, (playTop - playBottom) / boardHeight);
        const halfWidth = boardWidth * scale / 2;
        const halfHeight = boardHeight * scale / 2;
        const anchorX = (artLeft + artRight) / 2;
        // The common anchor sits slightly above the middle of each painted opening.
        const anchorY = cc.lerp(artTop, artBottom, 0.46);
        const centerX = cc.clamp(anchorX, playLeft + halfWidth, playRight - halfWidth);
        const centerY = cc.clamp(anchorY, playBottom + halfHeight, playTop - halfHeight);
        this.board.setScale(scale, scale, 1);
        this.board.setPosition(
            centerX - (minY + maxY) / 2 * scale,
            centerY + (minX + maxX) / 2 * scale,
            0,
        );
        this.tipLayer.setScale(scale, scale, 1);
        this.tipLayer.setPosition(this.board.position);
        this.firstShotGuide?.layout(viewport);
        if (this.coastTrackMaterial) {
            const track = this.board.getChildByName('Portrait track');
            const size = track.getComponent(cc.UITransform);
            // Project the upright track into the painting's rectangle in the game panel.
            const x = this.board.position.x + track.position.y * scale - this.bg.node.position.x;
            const y = this.board.position.y - track.position.x * scale - this.bg.node.position.y;
            const u = size.width * scale / width;
            const v = size.height * scale / height;
            this.coastTrackMaterial.setProperty('terrainProjection', new cc.Vec4(u, v,
                0.5 + x / width - u / 2, 0.5 - y / height - v / 2));
        }
    }

    private measurePlayableBounds(): BoardBounds {
        const level = this.currentLevelData;
        const halfWidth = BOARD_WIDTH / 2;
        const halfHeight = BOARD_HEIGHT / 2;
        const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
        const include = (x: number, y: number, padding: number) => {
            bounds.minX = Math.min(bounds.minX, x - padding);
            bounds.maxX = Math.max(bounds.maxX, x + padding);
            bounds.minY = Math.min(bounds.minY, y - padding);
            bounds.maxY = Math.max(bounds.maxY, y + padding);
        };

        for (let index = 1; index <= level.pathCount; index++) {
            const path = level['stepData' + index] as Array<[number, number, number]>;
            for (let step = INIT_POS; step < path.length; step++) {
                const [x, y] = path[step];
                if (Math.abs(x) <= halfWidth && Math.abs(y) <= halfHeight) {
                    include(x, y, BALL_SIZE * 0.6);
                }
            }
            const controls = level['path' + index] as Array<[number, number]>;
            const [x, y] = controls[controls.length - 1];
            include(x - halfWidth, halfHeight - y, 72 * Math.SQRT1_2);
        }
        for (const [x, y] of level.shooterPos as Array<[number, number]>) {
            include(x - halfWidth, halfHeight - y, 80);
        }
        return bounds;
    }

    getStepData(arr) {
        //之前是在laya里面处理的，坐标不一样，转换下
        let paths = Utils.copy(arr)
        for (let i = 0; i < paths.length; i++) {
            let x = paths[i][0] - 400
            let y = 240 - paths[i][1]
            paths[i] = cc.v2(x, y)
        }
        var stepData = []
        //坐标返回x,y,angle等
        for (var j: number = 0; j < paths.length - 2; ++j) {
            var p0: cc.Vec2 = (j == 0) ? new cc.Vec2(paths[0].x, paths[0].y) : new cc.Vec2((paths[j].x + paths[j + 1].x) / 2, (paths[j].y + paths[j + 1].y) / 2);
            var p1: cc.Vec2 = new cc.Vec2(paths[j + 1].x, paths[j + 1].y);
            var p2: cc.Vec2 = (j <= paths.length - 4) ? new cc.Vec2((paths[j + 1].x + paths[j + 2].x) / 2, (paths[j + 1].y + paths[j + 2].y) / 2) : new cc.Vec2(paths[j + 2].x, paths[j + 2].y);
            var steps: number = BezierUtil.init(p0, p1, p2, 1);
            for (var m: number = 1; m <= steps; ++m) {
                var data: Array<number> = BezierUtil.getAnchorPoint(m);
                stepData.push(data);
            }
        }
        return stepData
    }
    //创建入口
    createEntry(arr, stepData) {
        //dst0
        var node = cc.createUiNode(this.container)
        node.name = 'Goal base';
        var dst0 = node.addComponent(cc.Sprite)
        this.setDestinationFrame(dst0, AnimationHelper.deviceArt.goal);
        this.container.addChild(node);
        node.zIndex = 0;
        node.x =arr[arr.length - 1][0]-400
        node.y =240- arr[arr.length - 1][1]
        node.angle = stepData[stepData.length - 1][2]
        //dst1
        var node1 = cc.createUiNode(this.board)
        node1.name = 'Goal foreground';
        var dst1 = node1.addComponent(cc.Sprite)
        this.setDestinationFrame(dst1, AnimationHelper.deviceArt.goalRim);
        this.board.addChild(node1);
        node1.x = node.x
        node1.y = node.y
        node1.angle = node.angle
    }

    private setDestinationFrame(sprite: cc.Sprite, frame: cc.SpriteFrame): void {
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.node.getComponent(cc.UITransform).setContentSize(72, 72);
        sprite.spriteFrame = frame;
    }
    private showPath(): void {
        const level = this.currentLevelData;
        const adjustments = GUIDE_ADJUSTMENTS[Model.game.selectedLevel];
        this.pathLineList = Array.from({ length: level.pathCount }, (_, index) =>
            new PathLine(this.pathStarPrefab, this.container, level['stepData' + (index + 1)],
                level.changeZorderIndex, level.initBallZorder, level.crossZorder,
                index === 0 ? adjustments : undefined));
        Core.soundManager.playSFX('sound/pathhint');
    }

    update(dt: number): void {
        if (this.pause || !this.pathLineList.length) return;
        this.pathLineList = this.pathLineList.filter(line => !line.update(dt));
        if (!this.pathLineList.length) this.initBall();
    }
    initBall() {
        // this.balls = []
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
            var ball = this.createBall(i)
            ball.posIndex = INIT_POS
            this['balls' + i].unshift(ball);
           // this.container.addChild(ball.node);
            this.createdIndex++
        }

        this.crushedBalls = []
        this.attractedBalls = []
        Model.game.maxCombo = 0

        Core.soundManager.playSFX('sound/rolling')
        Core.timer.register(0.016, this, this.ballRollIn)

    }
    private get totalBallCount(): number {
        return Model.game.isChallenge ? 96 : Math.floor((Model.game.selectedLevel - 1) * 1.5 + baseCount);
    }

    get createdIndex(): number {
        return this._createdIndex
    }
    set createdIndex(value) {
        this._createdIndex = value
        //  console.log(value,totalBall+initBall)
        var total = this.totalBallCount
        this.hud.setProgress(this._createdIndex / total)
    }
    initShoot() {
        var shooterPoints = this.currentLevelData.shooterPos
        this.shootX = shooterPoints[0][0]-400
        this.shootY = 240-shooterPoints[0][1]
        // this.shootBalls = [];
        this.shootBall = null;
        //此处要修改，应该传入所有的球
        let shooterNode = cc.instantiate(this.frogPrefab)
        this.shooter = shooterNode.getComponent(Frog)
        const { launcherIdle, launcherFire } = AnimationHelper.deviceArt;
        this.shooter.setLauncherArt(launcherIdle, launcherFire);
        this.shooter.setBalls(this.balls1, this.balls2)
        shooterNode.x = this.shootX
        shooterNode.y = this.shootY
        // this.shooter.init()
        this.board.addChild(shooterNode)

        this.board.on(cc.Node.EventType.TOUCH_START, this.onStageDown, this);
        this.board.on(cc.Node.EventType.TOUCH_MOVE, this.onStageMove, this);
        this.board.on(cc.Node.EventType.TOUCH_END, this.onStageUp, this);
        this.board.on(cc.Node.EventType.TOUCH_CANCEL, this.onStageCancel, this);


        //引导shooter可以放的位置
        if (this.currentLevelData.shooterPosType == 1 && this.currentLevelData.shooterPos.length == 2) {
            this.showShooterPos()
        }

      

    }
    showShooterPos() {
        var p1 = this.currentLevelData.shooterPos[0]        
        var p2 = this.currentLevelData.shooterPos[1]
        var i: number = 0;
        let t = cc.tween().to(0.5, { x: p1[0]-400, y: 240-p1[1] }).to(0.5, { x: p2[0]-400, y: 240-p2[1] })
        cc.tween(this.shooter.node).then(t).repeat(3).call(() => {
            this.shooter.node.x = p1[0]-400;
            this.shooter.node.y = 240-p1[1];
        }).start()

    }
    createBall(pathID) {
        const totalColorCount = AnimationHelper.ballColorCount(Model.game.selectedLevel);
        const rnd = Math.floor(Math.random() * totalColorCount) + 1;

        var ballNode = cc.instantiate(this.ballPrefab)
        this.container.addChild(ballNode);
        var ball = ballNode.getComponent(Ball)
        ball.code = rnd
        ball.stepData = this.currentLevelData['stepData' + pathID]
        ballNode.zIndex = this.currentLevelData.initBallZorder
        ball.pathID = pathID
        return ball;
    }
    createBallByCode(code) {       
        var ballNode = cc.instantiate(this.ballPrefab)     
        this.container.addChild(ballNode)   
        const ball = ballNode.getComponent(Ball);
        ball.code = code;
        return ball;
    }
    randomProp(): void {
        this.randomPropDelayCount += 16;
        if (this.randomPropDelayCount < this.randomPropDelay) return;

        const candidates: Ball[] = [];
        for (let path = 1; path <= this.currentLevelData.pathCount; path++) {
            for (const ball of this['balls' + path] as Ball[]) {
                if (!ball.prop && ball.node.activeInHierarchy && ball.posIndex >= INIT_POS + 4 * DIS
                    && !this.inEntry(ball) && !this.inDecorate(ball)) {
                    candidates.push(ball);
                }
            }
        }
        if (!candidates.length) {
            this.randomPropDelayCount = this.randomPropDelay - 400;
            return;
        }

        this.randomPropDelay = (Math.random() * 10 + 12) * 1000;
        this.randomPropDelayCount = 0;
        const ball = candidates[Math.floor(Math.random() * candidates.length)];
        const propTypes = [1, 2, 3, 4, 5, 6, 7, 9];
        ball.prop = propTypes[Math.floor(Math.random() * propTypes.length)];
    }

    //初始小球滚入
    ballRollIn() {
        if (this.pause) return;      
        var finishedCount = 0
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
            var balls = this['balls' + i]
            if (balls.length < initBall / this.currentLevelData.pathCount) {
                for (var j = 0; j < balls.length; j++) {
                    balls[j].posIndex += 6;
                    //每次移动6个坐标,快速移动
                    this.updateTrackDepth(balls[j]);
                }
                if (balls[0].posIndex == DIS + INIT_POS) {
                    var ball = this.createBall(i)
                    ball.posIndex = INIT_POS
                    balls.unshift(ball);
                    this.currentLevelData['created' + i]++
                    this.createdIndex++
                }
            } else {
                finishedCount++
            }
        }
        if (finishedCount == this.currentLevelData.pathCount) {
            this.lock = false;

            Core.soundManager.stopSFX('sound/rolling')
            this.randomPropDelay = FIRST_PROP_DELAY;
            this.showFirstShotGuide();

            Core.timer.clearAll(this);
            Core.timer.register(0.016, this, this.updateGame)
        }
    }

    private showFirstShotGuide(): void {
        if (Model.game.isChallenge || Model.game.selectedLevel !== 1 ||
            cc.sys.localStorage.getItem(OPENING_GUIDE_KEY) === '1') return;

        this.shooter.canSwap = false;
        this.aimingTouch = null;
        this.showGuideShot('match');
    }

    private showGuideShot(step: GuideShot): void {
        this.firstShotGuide?.destroy();

        // 两次练习都使用球链最前面的两颗球，命中后仍走普通消除流程。
        const front = this.balls1.length - 1;
        const target = this.balls1[front - 1];
        const partner = this.balls1[front];
        const color = step === 'bomb' ? 1 : 3;
        target.code = partner.code = color;
        if (this.balls1[front - 2].code === color) {
            this.balls1[front - 2].code = 2;
        }
        if (step === 'bomb') target.prop = GameConst.PROP.BOMB;
        this.shooter.currentBall.code = color;

        const origin = cc.v2(this.shootX, this.shootY);
        const aim = cc.v2(target.node.x, target.node.y);
        this.shooter.node.angle = Math.atan2(aim.y - origin.y, aim.x - origin.x) * 180 / Math.PI + 90;
        this.firstShotGuide = new FirstShotGuide(this.container, this.tipLayer,
            origin, aim, cc.v2(partner.node.x, partner.node.y), step, this.guideStone);
        this.firstShotGuide.layout(measureViewport());
    }

    private onGuideShotResolved(matched: boolean): void {
        if (!matched) {
            this.endOpeningGuide();
        } else if (this.firstShotGuide.step === 'match') {
            Core.timer.register(0.42, this, this.showGuideShot, 1, 'bomb');
        } else {
            Core.timer.register(0.5, this, this.showGuideStart, 1);
        }
    }

    private showGuideStart(): void {
        this.firstShotGuide.showReady(() => {
            if (this.pause || !this.firstShotGuide) return;
            Core.soundManager.playSFX('sound/button');
            this.endOpeningGuide();
            cc.sys.localStorage.setItem(OPENING_GUIDE_KEY, '1');
        });
    }

    private endOpeningGuide(): void {
        this.firstShotGuide.destroy();
        this.firstShotGuide = null;
        this.shooter.canSwap = true;
    }


    //游戏更新
    updateGame() {

        if (this.pause) return
        if (this.firstShotGuide) {
            this.updateShootBall();
            return;
        }
        this.createLeftBalls()
        this.updateShootBall()
        if (this.roundEnding) return;
        this.updateBallMove()
        if (this.roundEnding) return;
        this.updateBallPropTime()
        this.updateBuffer();
        this.updateSpeicalBall()
        this.randomProp()
        this.updateWarning()
    }

    onStageDown(e: cc.EventTouch) {
        if (this.pause || this.aimingTouch !== null) return;
        let wp = e.getUILocation()
        let p=this.container.convertToNodeSpaceAR(wp)
        if (this.firstShotGuide) {
            if (this.firstShotGuide.hitTest(p)) this.aimingTouch = e.getID();
            return;
        }
        
        var swapArea = this.shooter.getClickArea();
        var eStageX = p.x 
        var eStageY = p.y 
        if (eStageX > swapArea.x && eStageX < swapArea.x + swapArea.w && eStageY > swapArea.y && eStageY < swapArea.y + swapArea.h) {
            return
        }
        //是否点击的shooter的位置，比如第5关
        if (this.currentLevelData.shooterPosType == 1 && this.currentLevelData.shooterPos.length == 2) {
            var p1 = this.currentLevelData.shooterPos[0]            
            var p2 = this.currentLevelData.shooterPos[1]
            if (this.getDis(eStageX, eStageY, p1[0]-400, 240-p1[1]) <= 50) {
                this.shooter.node.x = p1[0]-400
                this.shooter.node.y = 240-p1[1]
                this.shootX = p1[0]-400
                this.shootY = 240-p1[1]
                return
            }
            else if (this.getDis(eStageX, eStageY, p2[0]-400, 240-p2[1]) <= 50) {
                this.shooter.node.x = p2[0]-400
                this.shooter.node.y = 240-p2[1]
                this.shootX = p2[0]-400
                this.shootY = 240-p2[1]
                return
            }
        }
        //第6关位置移动
        if (this.currentLevelData.shooterPosType == 2) {
            var p1 = this.currentLevelData.shooterPos[0]
            p1=[p1[0]-400,240-p1[1]]
            var p2 = this.currentLevelData.shooterPos[1]
            p2=[p2[0]-400,240-p2[1]]
            if (eStageX >= p1[0] && eStageX <= p2[0]) {
                this.shooter.node.x = eStageX
                this.shootX = eStageX
                if (this.launcherCarriage) this.launcherCarriage.x = eStageX;
            }
        }

        this.aimingTouch = e.getID();
        this.onStageMove(e);
    }
    onStageMove(e: cc.EventTouch) {
        if (this.pause || this.firstShotGuide || this.aimingTouch !== e.getID()) return;
        let wp = e.getUILocation()
        let p=this.container.convertToNodeSpaceAR(wp)
        var swapArea = this.shooter.getClickArea();
        var eStageX = p.x 
        var eStageY = p.y 
        if (eStageX > swapArea.x && eStageX < swapArea.x + swapArea.w && eStageY > swapArea.y && eStageY < swapArea.y + swapArea.h) {
            return
        }

        var disX = eStageX - this.shootX
        var disY = eStageY - this.shootY
        var dis = Math.sqrt(disX * disX + disY * disY)
        var radians = Math.atan2(disY, disX)
        var angle = 180 * radians / Math.PI
        this.shooter.node.angle = angle + 90
    }
    onStageUp(e: cc.EventTouch) {
        if (this.aimingTouch !== e.getID()) return;
        this.aimingTouch = null;
        if (this.pause || this.lock) return;
        let wp = e.getUILocation()
        let p=this.container.convertToNodeSpaceAR(wp)
        if (this.firstShotGuide) {
            if (this.firstShotGuide.hitTest(p)) {
                const { aim, node } = this.firstShotGuide;
                node.active = false;
                this.shoot(aim.x, aim.y);
            }
            return;
        }
        var eStageX = p.x 
        var eStageY = p.y 

        var swapArea = this.shooter.getClickArea();
        if (eStageX > swapArea.x && eStageX < swapArea.x + swapArea.w && eStageY > swapArea.y && eStageY < swapArea.y + swapArea.h) {
            return
        }

        if (this.shootBall == null) {
            this.shoot(eStageX, eStageY)

        }
    }
    private onStageCancel(e: cc.EventTouch): void {
        if (this.aimingTouch === e.getID()) this.aimingTouch = null;
    }
    //发射
    shoot(targetX, targetY) {
        var disX = targetX - this.shootX
        var disY = targetY - this.shootY
        var dis = Math.sqrt(disX * disX + disY * disY)
        var radians = Math.atan2(disY, disX)

        if (this.shooter.isSpecialBall()) {
            var speciallBallNode = cc.instantiate(this.speciallBallPrefab)
            var specialBall = speciallBallNode.getComponent(SpecialBall)
            specialBall.code = this.shooter.getSpecialCode()
            specialBall.node.x = this.shootX + Math.cos(radians) * BALL_SIZE
            specialBall.node.y = this.shootY + Math.sin(radians) * BALL_SIZE
            var speed = SPEED;
            if (this.shooter.hasAim())
                speed = SPEED2;
            specialBall.vx = disX / dis * speed
            specialBall.vy = disY / dis * speed
            specialBall.radians = radians
            specialBall.node.angle = radians * 180 / Math.PI + 90
            this.board.addChild(speciallBallNode)
            this.specialBalls.push(specialBall)
            if (specialBall.code == GameConst.PROP.LIGHT) {
                specialBall.vx = specialBall.vy = 0
            }
            speciallBallNode.zIndex = 100

            //火箭头
            if (this.bufferEffect[4] != 0) {
                this.bufferEffect[4]--
                if (this.bufferEffect[4] == 0) {
                    this.shooter.showFireArrow(false)
                }
                //
            } else if (this.bufferEffect[5] != 0) {
                this.bufferEffect[5]--
                if (this.bufferEffect[5] == 0) {
                    this.shooter.showClearAni(false)
                }
            } else if (this.bufferEffect[6] != 0) {
                this.bufferEffect[6]--
                if (this.bufferEffect[6] == 0) {
                    this.shooter.showLightAni(false)
                }
            }

        } else {
           
            var ball = this.shooter.getBall()      
            ball.node.parent=this.container    
            ball.stop()
            ball.node.x = this.shootX + Math.cos(radians) * Frog.MUZZLE_DISTANCE
            ball.node.y = this.shootY + Math.sin(radians) * Frog.MUZZLE_DISTANCE
            var speed = SPEED;
            if (this.shooter.hasAim())
                speed = SPEED2;
            ball.vx = disX / dis * speed
            ball.vy = disY / dis * speed
            ball.radians = radians           
            this.shootBall = ball
            ball.node.zIndex = 100
        }
        this.comboCount = 0
        this.chainCount++

        Core.soundManager.playSFX('sound/shoot')
        this.shooter.shoot()
        if (this.bufferEffect[3] != 0) {
            this.bufferEffect[3]--
            if (this.bufferEffect[3] == 0) {
                this.shooter.hideAim()
            }
        }

    }
    createLeftBalls() {
        // var hasCreated:number=0
        // var total:number=0
        var total = this.totalBallCount
        total = total / this.currentLevelData.pathCount
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
            var balls = this['balls' + i]
            if (this.currentLevelData['created' + i] < total) {
                if ((balls.length > 0 && balls[0].posIndex >= DIS + INIT_POS) || balls.length == 0) {
                    var ball = this.createBall(i)
                    ball.posIndex = INIT_POS
                    balls.unshift(ball);
                    this.currentLevelData['created' + i]++
                    this.createdIndex++
                    // hasCreated+= this.currentLevelData['created' + i]
                    //  this.hud.setProgress(hasCreated/total)
                }
            }

        }

    }
    updateBallMove() {
        var over = true
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
            if (this['balls' + i].length != 0) {
                over = false
                break;
            }
        }
        if (over) {
            this.showBonusEffect()
            return;
        }

        // if (this.balls.length > 0) {
        const moveInterval = (Model.game.isChallenge ? 0 : this.moveDelay) + this.moveDelay * this.bufferEffect[1];
        if (this.moveDelayCount >= moveInterval) {
            this.moveDelayCount = 0

            if (this.bufferTime[2] != 0)//后退道具优先
            {
                for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
                    this.pushBall(this['balls' + i], 0, 1 + this.bufferEffect[2], true)
                }
            }
            else if (this.bufferTime[0] != 0) { //暂停道具

            } else {
                for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
                    this.pushBall(this['balls' + i], 0, 1)
                }
            }
        } else {
            this.moveDelayCount++
        }

        // } else {
        // this.showBonusEffect()
        // this.gameVictory()
        //}
    }
    private updateTrackDepth(ball: Ball): void {
        const { changeZorderIndex, crossZorder, initBallZorder } = this.currentLevelData;
        if (!changeZorderIndex) return;
        const depth = ball.posIndex >= changeZorderIndex ? crossZorder : initBallZorder;
        if (ball.node.zIndex !== depth) ball.node.zIndex = depth;
    }

    updateBallPropTime() {
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {

            for (var temp of this['balls' + i]) {
                this.updateTrackDepth(temp);
                if (temp.prop > 0) temp.advancePropTime(16);
            }
        }
    }
    //更新buffer
    updateBuffer() {
        for (var i = 0; i < this.bufferTime.length; i++) {
            if (this.bufferTime[i] != 0) {
                this.bufferAidTime[i] = this.bufferAidTime[i] + 16
                if (this.bufferAidTime[i] >= this.bufferTime[i]) {
                    this.bufferTime[i] = 0
                    this.bufferEffect[i] = 0
                    this.bufferAidTime[i] = 0
                }
            }
        }
    }

    updateShootBall() {

        if (this.shootBall) {

            var ball = this.shootBall
            ball.node.x += ball.vx
            ball.node.y += ball.vy
            if (ball.node.x < -400 || ball.node.x > 400 || ball.node.y < -240 || ball.node.y >240) {

                ball.node.destroy()
                this.shootBall = null
                if (this.firstShotGuide) this.onGuideShotResolved(false);
            } else {
                var flag = this.checkCollision(ball)
                var pathID = flag[0]
                var index = flag[1]
                if (index != -1) {
                    //被碰到的小球
                    var balls = this['balls' + pathID]
                    var stepData = this.currentLevelData['stepData' + pathID]
                    var collideBall = balls[index]
                    //把球位置设置到刚好接触的位置
                    ball.node.x -= Math.cos(ball.radians) * (BALL_SIZE - flag[2])
                    ball.node.y -= Math.sin(ball.radians) * (BALL_SIZE - flag[2])
                    //算出距前一个小球的位置的距离，每个小球间距为18个坐标单位
                    var prevX: number = stepData[collideBall.posIndex - DIS][0];
                    var prevY: Number = stepData[collideBall.posIndex - DIS][1];
                    var prevDis: Number = this.getDis(ball.node.x, ball.node.y, prevX, prevY)
                    //算出距下一个小球的位置的距离
                    var nextX: number = stepData[collideBall.posIndex + DIS][0];
                    var nextY: Number = stepData[collideBall.posIndex + DIS][1];
                    var nextDis: Number = this.getDis(ball.node.x, ball.node.y, nextX, nextY)
                    var pos = prevDis < nextDis ? 1 : 0
                    this.insertBall(ball, pathID, index, pos)
                    this.shootBall = null
                }
            }

        }
    }
    updateSpeicalBall() {
        for (var i = this.specialBalls.length - 1; i >= 0; i--) {
            var specialBall = this.specialBalls[i]
            if (specialBall.code === GameConst.PROP.LIGHT) {
                if (!specialBall.finished) continue;
                const angle = specialBall.radians;
                const sourceX = specialBall.node.x - Math.cos(angle) * BALL_SIZE;
                const sourceY = specialBall.node.y - Math.sin(angle) * BALL_SIZE;
                const lineBalls = this.getLineBalls(angle, sourceX, sourceY);
                specialBall.node.destroy();
                this.specialBalls.splice(i, 1);
                if (lineBalls.length > 0) this.removeBalls(lineBalls);
                continue;
            }
            specialBall.node.x += specialBall.vx
            specialBall.node.y += specialBall.vy
            if (specialBall.node.x < -400 || specialBall.node.x >400 || specialBall.node.y < -240 || specialBall.node.y > 240) {

                specialBall.node.destroy()

                this.specialBalls.splice(i, 1)
            } else {
                var flag = this.checkCollision(specialBall)
                var pathID = flag[0]
                var index = flag[1]
                if (index != -1) {
                    var balls = this['balls' + pathID]
                    var collideBall = balls[index]
                    if (specialBall.code == GameConst.PROP.ARROW) {
                        Core.soundManager.playSFX('sound/arrow')
                        this.removeBalls([collideBall])
                    }
                    else if (specialBall.code == GameConst.PROP.CLEAR) {
                        Core.soundManager.playSFX('sound/clear')
                        var sameBalls = this.getSameColorBalls(collideBall)
                        this.removeBalls(sameBalls)
                    }
                    specialBall.node.destroy()
                    this.specialBalls.splice(i, 1)
                }

            }
        }
    }
    updateWarning() {
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
            var balls = this['balls' + i]
            if (balls.length > 0) {
                var frontBall = balls[balls.length - 1];
                var stepData = this.currentLevelData['stepData' + frontBall.pathID]
                for (var j = 0; j < this.warningDis.length; j++) {
                    if (stepData.length - frontBall.posIndex == this.warningDis[j] * DIS) {
                        Core.soundManager.playSFX('sound/warning1')
                        break
                    }
                }
            }
        }
    }
    //发射球,路径
    insertBall(ball, pathID, index, pos) {
        let insertPos: number = 0
        let insertIndex: number = 0
        let balls = this['balls' + pathID]
        //被碰撞的小球
        let collideBall = balls[index]
        //向后插入
        if (pos == 0) {
            insertPos = balls[index].posIndex + DIS
            //插入的位置后面还有小球并且在挤入的时候会发生碰撞就需要检查与这个小球的碰撞情况
            if (balls[index + 1] && (balls[index + 1].posIndex - balls[index].posIndex) < DIS * 2) {
                this.crushedBalls.push([ball, balls[index + 1], pathID])
                Core.timer.register(0.016, this, this.checkPushCollision)

            }
        } else {
            //向前插入分两种情况，第一种就是向前插入会挤到前面的球，此时插入的球的位置应是被碰小球的
            //前一个球的POS+16位置，并推动后面的球空出位置出来
            if (balls[index - 1] && (balls[index].posIndex - balls[index - 1].posIndex) < DIS * 2) {
                insertPos = balls[index - 1].posIndex + DIS;
                this.crushedBalls.push([ball, balls[index], pathID])
                Core.timer.register(0.016, this, this.checkPushCollision)

            }
            //第二种情况就是向前插入不会挤到前面的球，此时插入的球的位置应是被碰小球的POS-16个位置
            else {
                insertPos = collideBall.posIndex - DIS;

            }
        }
        let stepData = this.currentLevelData['stepData' + pathID]
        let tx = stepData[insertPos][0]
        let ty = stepData[insertPos][1]
        ball.pathID = pathID
        cc.tween(ball.node).to(0.15, { x: tx, y: ty }).call(() => {
            this.onMoveEnd(ball, insertPos)
        }).start()
    }
    //推动小球移动
    pushBall(balls, index, step, all = false) {
        if (this.roundEnding || balls.length == 0)
            return
        var temp = []
        if (all == false) {
            temp.push(balls[index]);
            //算出所有与ballArray中索引为index的小球"相连"的小球
            for (var i: number = index; i < balls.length - 1; ++i) {
                if (balls[i + 1].posIndex - balls[i].posIndex <= DIS) {
                    //如小球位置有误差则纠正
                    if (balls[i + 1].posIndex - balls[i].posIndex < DIS) {
                        balls[i + 1].posIndex = balls[i].posIndex + DIS;
                    }
                    temp.push(balls[i + 1])
                }
                else {
                    break;
                }
            }
        } else {
            temp.push(balls[index]);
            //算出所有与ballArray中索引为index的小球"相连"的小球
            for (var i: number = index; i < balls.length - 1; ++i) {
                if (balls[i + 1].posIndex - balls[i].posIndex <= DIS) {
                    //如小球位置有误差则纠正
                    if (balls[i + 1].posIndex - balls[i].posIndex < DIS) {
                        balls[i + 1].posIndex = balls[i].posIndex + DIS;
                    }

                }
                temp.push(balls[i + 1])
            }
        }
        // console.log(temp.length)
        //然后将其移动指定的步数
        for (var j = 0; j < temp.length; ++j) {
            temp[j].posIndex += step;
            var stepData = this.currentLevelData['stepData' + temp[j].pathID]
            // console.log(temp[j].posIndex,stepData.length - 1,temp[j].posIndex == stepData.length - 1)
            if (temp[j].posIndex == stepData.length - 1) {
                this.lock = true
                console.log('到达终点了')
                this.ballMoveFast();
                break
            }
        }
    }
    //修正位置
    fixPos(balls) {
        for (var i: number = 0; i < balls.length - 1; ++i) {
            if (balls[i + 1].posIndex - balls[i].posIndex <= DIS) {
                //如小球位置有误差则纠正
                if (balls[i + 1].posIndex - balls[i].posIndex < DIS) {
                    balls[i + 1].posIndex = balls[i].posIndex + DIS;
                }

            }
        }
    }
    private ballMoveFast(): void {
        if (this.roundEnding) return;
        this.roundEnding = true;
        this.aimingTouch = null;
        if (!Model.game.isChallenge && !this.firstShotGuide && !this.continueUsed && AndroidAds.rewardedReady) {
            this.continueOffered = true;
            this.pause = true;
            Core.winManager.open('FailedWin', false, opened => {
                if (!opened && cc.isValid(this, true)) {
                    this.continueOffered = false;
                    this.pause = false;
                    this.drainBalls();
                }
            });
            return;
        }
        this.drainBalls();
    }

    get canContinueRound(): boolean {
        return this.continueOffered;
    }

    continueRound(): void {
        if (!this.continueOffered) return;
        this.continueOffered = false;
        this.continueUsed = true;

        for (let path = 1; path <= this.currentLevelData.pathCount; path++) {
            const balls = this['balls' + path] as Ball[];
            if (!balls.length) continue;
            const lastIndex = this.currentLevelData['stepData' + path].length - 1;
            if (balls[balls.length - 1].posIndex <= lastIndex - 3 * DIS) continue;

            const rewind = Math.max(0, Math.min(3 * DIS, balls[0].posIndex - INIT_POS));
            for (const ball of balls) {
                if (rewind > 0) ball.posIndex -= rewind;
            }
            // When the chain fills the track, remove the marbles at the exit to make room.
            while (balls.length > 1 && balls[balls.length - 1].posIndex > lastIndex - 2 * DIS) {
                balls.pop().node.destroy();
            }
        }

        const remainingStop = this.bufferTime[0] - this.bufferAidTime[0];
        this.bufferTime[0] = Math.max(remainingStop, CONTINUE_BUFFER_MS);
        this.bufferAidTime[0] = 0;
        this.roundEnding = false;
        this.pause = false;
        this.lock = false;
    }

    private drainBalls(): void {
        Core.timer.register(0.016, this, this.onMoveFastTimer);
        Core.timer.clear(this, this.updateGame)

        this.scheduleOnce(() => {
            Core.soundManager.playSFX('sound/rolling')
        }, 0.02)

    }
    onMoveFastTimer() {
        if (this.pause) return
        //this.pushBall(0,8);
        var over = true
        for (var j = 1; j <= this.currentLevelData.pathCount; j++) {
            var balls = this['balls' + j]
            var stepData = this.currentLevelData['stepData' + j]
            for (var i = 0; i < balls.length; i++) {
                var ball = balls[i]
                ball.posIndex += 16;
                if (ball.posIndex == stepData.length - 1) {                   
                    ball.node.destroy()
                    balls.splice(i, 1)
                    i--
                }
            }
            if (balls.length != 0) {
                over = false
            }
        }
        if (over) {
            console.log('游戏OVER');
            if (Model.game.isChallenge) Model.recordChallengeScore();
            Core.winManager.open('FailedWin');
            Core.timer.clear(this, this.onMoveFastTimer)
            Core.soundManager.stopSFX('sound/rolling')
        }
    }
    //小球回弹一段距离
    bounceBalls(pathID, index) {
        var balls = this['balls' + pathID]
        var centerBall = balls[index]
        var arr = [centerBall]
        for (var j = index - 1; j >= 0; j--) {
            if (balls[j + 1].posIndex - balls[j].posIndex <= DIS + 1) {
                arr.push(balls[j]);

            } else {
                break
            }
        }
        for (var i = index + 1; i < balls.length; i++) {
            if (balls[i].posIndex - balls[i - 1].posIndex <= DIS + 1) {
                arr.push(balls[i])
            } else {
                break
            }
        }
        Core.timer.clear(this, this.updateBounce)
        this.bounceCout = 30
        Core.timer.register(0.016, this, this.updateBounce, -1, arr)
    }
    private bounceCout = 0
    updateBounce(arr) {
        if (this.pause) return
        var speed = 3
        //为了有种停顿的感觉
        if (this.bounceCout <= 10) {
            speed = 1
        }
        else if (this.bounceCout <= 20) {
            speed = 2
        }
        var pathID = 1;
        for (var temp of arr) {
            var balls = this['balls' + temp.pathID]
            pathID = temp.pathID;
            var index = balls.indexOf(temp);
            if (index != -1) {
                temp.posIndex -= speed
            }
        }
        //修正下位置
        this.fixPos(this['balls' + pathID])


        this.bounceCout--

        if (this.bounceCout <= 0) {
            Core.timer.clear(this, this.updateBounce)
        }
    }
    //添加小球到吸附列表
    addBallToAttractedList(ball) {
       // console.log('有吸附的小球')
        this.attractedBalls.push(ball)
        Core.timer.register(0.15, this, this.startMoveAttractedList, 1)
    }
    addBallsToAttractedList(balls) {
       // console.log('有吸附的小球')
        this.attractedBalls = this.attractedBalls.concat(balls)
        Core.timer.register(0.15, this, this.startMoveAttractedList, 1)
    }
    startMoveAttractedList() {
        Core.timer.register(0.016, this, this.updateAttract)
    }
    updateAttract(e) {
        if (this.pause) return
        if (this.attractedBalls.length != 0) {
            for (var i = 0; i < this.attractedBalls.length; i++) {
                var attractBall = this.attractedBalls[i]
                var balls = this['balls' + attractBall.pathID]
                var index = balls.indexOf(attractBall)
                if (index != -1 && balls[index - 1]) {
                    if (attractBall.code == balls[index - 1].code) {
                        //算出应移动多少步
                        var steps = attractBall.posIndex - balls[index - 1].posIndex > (DIS + 6) ? 6 : attractBall.posIndex - balls[index - 1].posIndex - DIS;
                        this.pushBall(balls, index, -steps);
                        //判断吸引是否结束了
                        if (attractBall.posIndex - balls[index - 1].posIndex <= DIS) {

                            this.attractedBalls.splice(i, 1);
                            i--
                            this.bounceBalls(attractBall.pathID, index)
                            Core.soundManager.playSFX('sound/collision')

                            if (this.attractedBalls.length == 0) {
                                Core.timer.clear(this, this.updateAttract)
                                //trace("移除了侦听器");
                            }
                            this.clearMatch(attractBall.pathID, index - 1);
                        }
                    }
                } else {
                    this.attractedBalls.splice(i, 1);
                    i--
                }
            }
        } else {
            Core.timer.clear(this, this.updateAttract)
        }
    }
    removeBallFromCrushedBalls(ball: Ball) {
        for (var i = 0; i < this.crushedBalls.length; i++) {
            if (this.crushedBalls[i][0] == ball) {
                this.crushedBalls.splice(i, 1)
                break;
            }
        }
    }
    onMoveEnd(ball, insertPos) {
        var index: number;
        //算出应插入到ballArray中位置的索引,这里采用传入insertPos参数的方式
        //而不是传入被碰撞小球的引用的原因是为了防止消除操作删除掉了小球而算不出
        //数组的插入位置
        var balls = this['balls' + ball.pathID]
        for (var i = 0; i < balls.length; ++i) {
            if (balls[i].posIndex > insertPos) {
                index = i;
                break;
            }
            if (i == balls.length - 1) {
                index = i + 1;
            }
        }

        //删除对应ballCrushed中的元素
        // this.crushedBalls.splice(this.crushedBalls.indexOf(ball), 1);
        this.removeBallFromCrushedBalls(ball);

        //根据插入的位置在ballArray中插入该小球
        ball.stepData = this.currentLevelData['stepData' + ball.pathID]
        ball.posIndex = insertPos
        balls.splice(index, 0, ball);
        ball.node.zIndex = this.currentLevelData.initBallZorder

        //由于小球需要100毫秒才能移动到指定位置，这时候那些球已经移动了一段距离了，所以这儿强制设置
        if (balls[index + 1] && balls[index + 1].posIndex - ball.posIndex < 1.66 * DIS) {
            ball.posIndex = balls[index + 1].posIndex - DIS
        }

        //检查插入后是否有被吸引的小球
        if (balls[index - 1] && balls[index - 1].code == balls[index].code && balls[index].posIndex - balls[index - 1].posIndex > DIS + 1) {
            this.addBallToAttractedList(balls[index]);

        }
        if (balls[index + 1] && balls[index + 1].code == balls[index].code && balls[index + 1].posIndex - balls[index].posIndex > DIS + 1) {
            this.addBallToAttractedList(balls[index + 1]);
        }
        Core.soundManager.playSFX('sound/collision')
        //清除匹配的
        var bol = this.clearMatch(ball.pathID, index)
        if (this.firstShotGuide) this.onGuideShotResolved(bol);
        if (!bol) {
            this.chainCount = 0
        }
    }
    clearMatch(pathID, index) {
        var balls = this['balls' + pathID]
        var code = balls[index].code
        var matchs = [balls[index]]

        var j = index - 1;
        while (balls[j]) {
            if (balls[j].code == code) {
                if (balls[j + 1].posIndex - balls[j].posIndex <= DIS + 1) {
                    matchs.push(balls[j])
                    j--;
                } else {
                    break
                }
            } else {
                break
            }
        }
        var i = index + 1
        while (balls[i]) {
            if (balls[i].code == code) {
                if (balls[i].posIndex - balls[i - 1].posIndex <= DIS + 1) {
                    matchs.push(balls[i])
                    i++;
                } else {
                    break
                }
            } else {
                break
            }
        }


        if (matchs.length >= 3) {   // this.clearBalls(matchs, ++j)
            this.removeBalls(matchs)
            return true
        }

        return false

    }
   
    //移除小球
    removeBalls(matchs) {

        var allList = [];
        for (var ball of matchs) {
            var tempList = this.searchAllAffectBalls(ball);
            for (var temp of tempList) {
                if (allList.indexOf(temp) == -1)
                    allList.push(temp);
            }
        }
        var neighborList = []//记录相邻的两个球,用于检测是否需要吸附
        //求出这里最大的pos坐标，用于结束时候加分效果
        var maxPos = 0;
        var pathID = 1
        var centerPoint = this.getCenterPoint(allList);


        var getScore = allList.length * 10
        if (this.comboCount > 0) {
            const multiplier = 1 + this.comboCount;
            this.showComboTip(multiplier, getScore * multiplier, centerPoint.x, centerPoint.y, allList[0].code)
            Core.soundManager.playSFX('sound/combo')
            Model.game.score += getScore * (1 + this.comboCount)

        }
        else {
            if (this.chainCount > 2) {
                this.showChainTip(this.chainCount, getScore + (this.chainCount - 1) * 10, centerPoint.x, centerPoint.y, allList[0].code)
                Model.game.score += getScore + (this.chainCount - 1) * 10
            }
            else {
                this.showScoreTip(getScore + (this.chainCount - 1) * 10, centerPoint.x, centerPoint.y, allList[0].code)
                Model.game.score += getScore + (this.chainCount - 1) * 10
            }
            Core.soundManager.playSFX('sound/blast')
        }
        this.hud.updateScore(Model.game.score)

        for (var i = 0; i < allList.length; i++) {
            var ball = allList[i]
            var balls = this['balls' + ball.pathID]
            var index = balls.indexOf(ball)
            if (index != -1) {
                pathID = ball.pathID
                EffectHelper.createBlastEffect(this.effectLayer, ball.node.x, ball.node.y, ball.code)
                if (ball.posIndex > maxPos)
                    maxPos = ball.posIndex
                if (ball.prop == GameConst.PROP.PAUSE) {
                    this.bufferTime[0] += 5000;
                    this.showPropTip(ball);
                } else if (ball.prop == GameConst.PROP.SLOW) {
                    this.bufferTime[1] += 5000
                    this.bufferEffect[1] = 2
                    Core.soundManager.playSFX('sound/slow')
                    this.showPropTip(ball);
                } else if (ball.prop == GameConst.PROP.BACK) {
                    this.bufferTime[2] += 5000
                    this.bufferEffect[2] = -2
                    Core.soundManager.playSFX('sound/back')
                    this.showPropTip(ball);
                } else if (ball.prop == GameConst.PROP.AIM) {
                    this.bufferEffect[3] += 6
                    this.shooter.showAim(ball.code)
                } else if (ball.prop == GameConst.PROP.ARROW) {
                    this.bufferEffect[4] = this.bufferEffect[5] = this.bufferEffect[6] = 0
                    this.bufferEffect[4] += 6
                    this.shooter.showFireArrow(true)
                } else if (ball.prop == GameConst.PROP.CLEAR) {
                    this.bufferEffect[4] = this.bufferEffect[5] = this.bufferEffect[6] = 0
                    this.bufferEffect[5] = 1
                    this.shooter.showClearAni(true)
                } else if (ball.prop == GameConst.PROP.LIGHT) {
                    this.bufferEffect[4] = this.bufferEffect[5] = this.bufferEffect[6] = 0
                    this.bufferEffect[6] = 1
                    this.shooter.showLightAni(true)
                } else if (ball.prop == GameConst.PROP.BOMB) {
                    EffectHelper.createBombEffect(this.effectLayer, ball.node.x, ball.node.y)
                    Core.soundManager.playSFX('sound/bomb')

                }
                if (index - 1 >= 0 && balls[index - 1] && index + 1 < balls.length && balls[index + 1]) {
                    neighborList.push([balls[index - 1], balls[index + 1]])
                }

               
                ball.node.destroy()
                balls.splice(index, 1)

            }
        }
        this.comboCount++
        if (this.comboCount > Model.game.maxCombo)
            Model.game.maxCombo = this.comboCount
        this['endPosIndex' + pathID] = maxPos;

        //吸附
        var aBalls = []
        for (var temp of neighborList) {
            var a = temp[0]
            var b = temp[1]
            if (balls.indexOf(a) != -1 && balls.indexOf(b) != -1 && a.code == b.code && b.posIndex - a.posIndex > DIS + 1) {
                // this.addBallToAttractedList(b)
                aBalls.push(b)
            }
        }
        this.addBallsToAttractedList(aBalls);
        this.shooter.check()
    }
    //查找所有被影响的ball
    searchAllAffectBalls(ball: Ball) {
        var connects = [];
        var tempList = [];
        connects.push(ball);
        while (connects.length > 0) {
            var tempBall: Ball = connects.shift();
            tempList.push(tempBall);
            if (tempBall != null && tempBall.prop > 0) {
                var r = this.getRelativeBallsByProp(tempBall);
                for (var temp of r) {
                    if (temp == tempBall) continue
                    if (temp != null && temp.prop > 0) {
                        if (tempList.indexOf(temp) == -1 && connects.indexOf(temp) == -1) {
                            connects.push(temp)
                        }
                    } else {
                        if (tempList.indexOf(temp) == -1) {
                            tempList.push(temp)
                        }
                    }

                }
            }
        }
        return tempList
    }
    getRelativeBallsByProp(ball: Ball) {
        if (ball.prop == GameConst.PROP.BOMB) {
            var list = [ball]
            for (var temp of this['balls' + ball.pathID]) {
                var dis = this.getDis(ball.node.x, ball.node.y, temp.node.x, temp.node.y)
                if (dis <= DIS * 3 && list.indexOf(temp) == -1) {
                    list.push(temp)
                }
            }
            return list
        }
        return [ball]
    }
    getSameColorBalls(temp: Ball) {
        var arr = []
        for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
            var balls = this['balls' + i]
            for (var ball of balls) {
                if (ball.node.active && ball.code == temp.code)
                    arr.push(ball)
            }
        }
        return arr
    }
    //闪电链获取线上的球
    getLineBalls(radians: number, sourceX: number, sourceY: number) {
        var list = []
        var step = 10
        while (true) {
            var nextX = sourceX + Math.cos(radians) * step
            var nextY = sourceY + Math.sin(radians) * step
            step += 10
            if (nextX <-400 || nextX > 400 || nextY < -240 || nextY > 240) {
                break
            } else {
                //获取球球
                for (var i = 1; i <= this.currentLevelData.pathCount; i++) {
                    var balls = this['balls' + i]
                    for (var ball of balls) {
                        var dis = this.getDis(nextX, nextY, ball.node.x, ball.node.y)
                        if (dis < 2 * DIS) {
                            if (list.indexOf(ball) == -1) {
                                list.push(ball)
                            }
                        }
                    }
                }
            }
        }
        return list
    }
    getDis(sx, sy, tx, ty) {
        var disX = tx - sx
        var disY = ty - sy
        var dis = Math.sqrt(disX * disX + disY * disY)
        return dis
    }
    getCenterPoint(list) {
        var tx = 0
        var ty = 0
        for (var temp of list) {
            tx += temp.node.x
            ty += temp.node.y
        }
        return cc.v2(tx / list.length, ty / list.length)
    }
    private tipPosition(x: number, y: number, horizontalPadding = 40): cc.Vec3 {
        const world = this.board.getComponent(cc.UITransform).convertToWorldSpaceAR(new cc.Vec3(x, y, 0));
        const position = this.tipLayer.getComponent(cc.UITransform).convertToNodeSpaceAR(world);
        const viewport = measureViewport();
        const scale = this.tipLayer.scale.x;
        const center = (viewport.centerX - this.tipLayer.position.x) / scale;
        const limit = Math.max(0, viewport.safeWidth / (2 * scale) - horizontalPadding);
        position.x = Math.min(center + limit, Math.max(center - limit, position.x));
        return position;
    }

    private showPropTip(ball: Ball): void {
        const { x, y } = this.tipPosition(ball.node.x, ball.node.y, 88);
        EffectHelper.createPropTipEffect(this.tipLayer, ball.prop, x, y, ball.code);
    }

    private placeScoreTip(node: cc.Node, x: number, y: number, halfWidth: number, topPadding: number, rise: number): number {
        const position = this.tipPosition(x, y, halfWidth);
        const ceiling = (this.tipTop - this.tipLayer.position.y) / this.tipLayer.scale.y - topPadding;
        position.y = Math.min(position.y, ceiling);
        this.tipLayer.addChild(node);
        node.setPosition(position);
        return Math.min(rise, ceiling - position.y);
    }

    showScoreTip(score: number, x: number, y: number, code: number): void {
        const node = Core.pool.get('ScoreTip', this.scoreTipPrefab);
        const rise = this.placeScoreTip(node, x, y, 76, 30, 67);
        node.getComponent(ScoreTip).setData(score, rise, GameConst.FontColor[code]);
    }

    showComboTip(combo: number, score: number, x: number, y: number, code: number): void {
        const node = Core.pool.get('ComboTip', this.comboPrefab);
        const rise = this.placeScoreTip(node, x, y, 98, 48, 78);
        node.getComponent(ComboTip).setData(combo, score, rise, GameConst.FontColor[code]);
    }

    showChainTip(combo: number, score: number, x: number, y: number, code: number): void {
        const node = Core.pool.get('ChainTip', this.chainPrefab);
        const rise = this.placeScoreTip(node, x, y, 98, 48, 78);
        node.getComponent(ChainTip).setData(combo, score, rise, GameConst.FontColor[code]);
    }
    //碰撞检测，返回pathID,索引和距离
    checkCollision(shootBall) {
        if (this.inEntry(shootBall))
            return [-1, -1, 0]
        for (var j = 1; j <= this.currentLevelData.pathCount; j++) {
            var balls = this['balls' + j]
            for (var i = 0; i < balls.length; i++) {
                var ball:Ball= balls[i]
                if (ball.node.active == false || this.inDecorate(ball)) continue;
                var disX = ball.node.x - shootBall.node.x
                var disY = ball.node.y - shootBall.node.y
                var dis = Math.sqrt(disX * disX + disY * disY)
                if (dis < 36) {
                    return [j, i, dis]
                }
            }
        }
        return [-1, -1, 0]
    }
    inEntry(ball: Ball): boolean {
        return this.entryList.some(cover => this.isUnderCover(ball.node, cover));
    }

    inDecorate(ball: Ball): boolean {
        return this.decoratList.some(cover => ball.node.zIndex < cover.zIndex && this.isUnderCover(ball.node, cover));
    }

    private isUnderCover(point: cc.Node, cover: cc.Node): boolean {
        const dx = point.x - cover.x;
        const dy = point.y - cover.y;
        const angle = cover.angle * Math.PI / 180;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const x = dx * cos + dy * sin;
        const y = dy * cos - dx * sin;
        const { width, height } = cover.getComponent(cc.UITransform);
        return x >= 0 && x <= width && y >= -height && y <= 0;
    }

    checkPushCollision() {
        if (this.pause || this.roundEnding) return;
        if (this.crushedBalls.length != 0) {

            for (var i = 0; i < this.crushedBalls.length; i++) {
                var shootBall = this.crushedBalls[i][0]
                var ball = this.crushedBalls[i][1]
                var pathID = this.crushedBalls[i][2]
                var balls = this['balls' + pathID]
                const index = balls.indexOf(ball)
                if (index === -1 || !cc.isValid(ball.node, true) || !cc.isValid(shootBall.node, true)) {
                    this.crushedBalls.splice(i, 1)
                    i--
                    continue
                }
                var stepData = this.currentLevelData['stepData' + pathID]
                var dis = this.getDis(ball.node.x, ball.node.y, shootBall.node.x, shootBall.node.y);
                var isCollision = dis < BALL_SIZE ? true : false;
                var moveStep: number = 0;
                while (isCollision && ball.posIndex + moveStep < stepData.length - 1) {
                    //如果是碰撞的则假设小球向前移动一步在检测是否碰撞，如此下去直到不碰撞了
                    ++moveStep;
                    var tx = stepData[ball.posIndex + moveStep][0]
                    var ty = stepData[ball.posIndex + moveStep][1]
                    dis = this.getDis(shootBall.node.x, shootBall.node.y, tx, ty)
                    isCollision = dis < BALL_SIZE ? true : false;

                }
                this.pushBall(balls, index, moveStep);
            }

        } else {
            Core.timer.clear(this, this.checkPushCollision)
        }
    }
    //胜利加分效果
    showBonusEffect() {
        //Model.game.adventureLevel++
        //Laya.LocalStorage.setItem('adventureLevel',Model.game.adventureLevel+'')


        Core.timer.clearAll(this);
        this.lock = true;
        for (var j = 1; j <= this.currentLevelData.pathCount; j++) {
            var stepData = this.currentLevelData['stepData' + j]

            if (this['endPosIndex' + j] < stepData.length) {
                //间隔3个播放一个特效
                var count = (stepData.length - this['endPosIndex' + j]) / (3 * DIS);
                for (var i = 0; i < count; i++) {
                    const bs = Core.pool.get('BonusScore', this.bonusPrefab);
                    const [x, y] = stepData[this['endPosIndex' + j] + i * 3 * DIS];
                    const rise = this.placeScoreTip(bs, x, y, 88, 35, 77);
                    bs.getComponent(BonusScore).setData(100, rise, i * 0.1 + 0.1);
                 
                    Model.game.score += 100;
                }
                Core.timer.register(count * 0.1 + 1, this, this.gameVictory, 1);
            }
        }
        // } else {
        //     this.gameVictory()
        // }
        this.hud.updateScore(Model.game.score)
        //存储
        if (Model.game.isChallenge) {
            Model.recordChallengeScore();
            return;
        }
        if (Model.game.selectedLevel == Model.game.adventureLevel) {
            Model.game.scores[Model.game.selectedLevel - 1] = Model.game.score
            Model.game.scores[Model.game.selectedLevel] = -1
            Model.game.selectedLevel++
            Model.game.adventureLevel = Model.game.selectedLevel;
            Model.save()

        } else {
            if (Model.game.score > (Model.game.scores[Model.game.selectedLevel - 1] ?? -1)) {
                Model.game.scores[Model.game.selectedLevel - 1] = Model.game.score
                Model.save();
            }
            Model.game.selectedLevel++
        }

    }
    gameVictory() {

        console.log('victory')
        this.hud.setProgress(1);
        Core.winManager.open('VictoryWin')
        Core.soundManager.playSFX('sound/chant2')
    }
   
    onDestroy()
    {
        this.firstShotGuide?.destroy();
        cc.view.off('canvas-resize', this.layoutPortraitBoard, this);
        this.coastTrackMaterial?.destroy();
        for (const frame of this.artFrames) frame.destroy();
        for (const texture of this.artTextures) texture.decRef();
        Core.timer.clearAll(this)
    }

}
