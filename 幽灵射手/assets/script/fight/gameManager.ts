import { EffectManager } from './../framework/effectManager';
import { clientEvent } from './../framework/clientEvent';
import { playerData } from './../framework/playerData';
import { Monster } from './monster';
import { uiManager } from './../framework/uiManager';
import { MapManager } from './mapManager';
import { _decorator, Component, Node, CameraComponent, Vec3, SkeletalAnimationComponent, ParticleSystemComponent, AnimationComponent, find, resources, Prefab, error, BoxColliderComponent, RigidBodyComponent, MeshRenderer, Mesh } from 'cc';
import { GameCamera } from './gameCamera';
import { Player } from './player';
import { resourceUtil } from '../framework/resourceUtil';
import { poolManager } from '../framework/poolManager';
import { constant } from '../framework/constant';
import { localConfig } from '../framework/localConfig';
import { Boss } from './boss';
import { AudioManager } from '../framework/audioManager';
import { util } from '../framework/util';
import { text } from '../framework/localization';
const { ccclass, property } = _decorator;

@ccclass('GameManager')
export class GameManager extends Component {
    @property(GameCamera)
    public camera: GameCamera = null!;//相机组件

    @property({type: MapManager})
    public scriptMapManager: MapManager = null!;//地图脚本组件

    @property(Node)
    public ndLight: Node = null!; //主光源

    public mapInfo: any = {};//地图信息
    private readonly _preloadedMonsterSkills = new Set<string>();

    public static mainCamera: CameraComponent | null = null;//相机组件
    public static isGameStart: boolean = false;//游戏是否开始
    public static isGamePause: boolean = false;//游戏是否暂停
    public static isGameOver: boolean = false;//游戏是否结束
    public static scriptPlayer: Player = null!;//玩家脚本
    public static scriptGameCamera: GameCamera;//相机脚本
    public static ndPlayer: Node = null!;//玩家节点
    public static ndBoss: Node = null!;//小怪节点
    public static scriptBoss: Boss = null!;//boss脚本
    public static ndGameManager: Node;//游戏全局管理节点
    public static ndEffectManager: Node = null!;//特效节点
    public static ndMapManager: Node = null!;//地图节点
    public static isRevive: boolean = false;//玩家是否复活
    public static isTesting: boolean = false;//是否开启测试代码
    public static arrMonster: Node[] = []; //小怪、boss数组
    public static existentNum: number = 0;//本层加载的npc、大爱心现存数量（怪物不会和npc、大爱心同时出现，配置表格需注意）
    //本层敌人加成
    public static attackAddition: number = 1;//本层敌人攻击加成
    public static defenseAddition: number = 1;//本层敌人防御加成
    public static hpAddition: number = 1;//本层敌人生命加成
    public static moveSpeedAddition: number = 1;//本层敌人移速加成
    public static attackSpeedAddition: number = 1;//本层敌人攻速加成

    public static set isWin (value: boolean) {
        this._isWin = value;

        if (GameManager.isGameStart) {
            clientEvent.dispatchEvent(constant.EVENT_TYPE.ON_GAME_OVER);            
        }
    }

    public static get isWin () {
        return this._isWin;
    }

    public static set gameSpeed (value: number) {
        console.log("gameSpeed",GameManager.gameSpeed);

        this._gameSpeed = value;
        GameManager.refreshEffectSpeed(GameManager.ndGameManager, this._gameSpeed);
        GameManager.refreshEffectSpeed(GameManager.ndPlayer as Node, this._gameSpeed);
        GameManager.refreshEffectSpeed(GameManager.ndEffectManager as Node, this._gameSpeed);
    };

    public static get gameSpeed () {
        return this._gameSpeed;
    }

    private _oriMainLightWorPos: Vec3 = null!;//主光源节点初始世界坐标
    private _offsetWorPosMainLight: Vec3 = new Vec3();//主光源和玩家的向量差

    private static _gameSpeed: number = 1;//游戏速度
    private static _isWin: boolean = false;//是否取得胜利

    onEnable () {
        clientEvent.on(constant.EVENT_TYPE.ON_GAME_INIT, this._onGameInit, this);
        clientEvent.on(constant.EVENT_TYPE.ON_GAME_OVER, this._onGameOver, this);
        clientEvent.on(constant.EVENT_TYPE.ON_GAME_PAUSE, this._onGamePause, this);
        clientEvent.on(constant.EVENT_TYPE.REFRESH_LEVEL, this._refreshLevel, this);
        clientEvent.on(constant.EVENT_TYPE.RECYCLE_ALL, this._recycleAll, this);
    }

    onDisable () {
        clientEvent.off(constant.EVENT_TYPE.ON_GAME_INIT, this._onGameInit, this);
        clientEvent.off(constant.EVENT_TYPE.ON_GAME_OVER, this._onGameOver, this);
        clientEvent.off(constant.EVENT_TYPE.ON_GAME_PAUSE, this._onGamePause, this);
        clientEvent.off(constant.EVENT_TYPE.REFRESH_LEVEL, this._refreshLevel, this);
        clientEvent.off(constant.EVENT_TYPE.RECYCLE_ALL, this._recycleAll, this);
    }

    start () {
        GameManager.mainCamera = this.camera?.getComponent(CameraComponent) as CameraComponent;
        GameManager.scriptGameCamera = this.camera?.getComponent(GameCamera) as GameCamera;
        GameManager.ndGameManager = this.node;
        GameManager.ndMapManager = find("mapManager") as Node;
        GameManager.ndEffectManager = find("effectManager") as Node;

        this._oriMainLightWorPos = this.ndLight.worldPosition.clone();

        if (GameManager.isTesting) {
            //@ts-ignore
            window.uiManager = uiManager.instance;      
            //@ts-ignore
            window.AudioManager = AudioManager.instance;
            //@ts-ignore
            window.playerData = playerData.instance;
            //@ts-ignore
            window.clientEvent = clientEvent;      
            //@ts-ignore
            window.ndGameManager = GameManager.ndGameManager;
            //@ts-ignore
            window.GameManager = GameManager;
            //@ts-ignore
            window.ndMapManager = GameManager.ndMapManager;
            //@ts-ignore
            window.EffectManager = EffectManager.instance;
            //@ts-ignore
            window.ndEffectManager = GameManager.ndEffectManager;
            //@ts-ignore
            window.constant = constant;
            //@ts-ignore
            //@ts-ignore
        }
    }

    /**
     * 初始化游戏
     */
    private _resetFloorState () {
        let level = playerData.instance.playerInfo.level;

        let totalLevel = localConfig.instance.getTableArr("checkpoint").length;
        //游戏通关后从倒数第10关开始循环(61-70)
        if (level > totalLevel) {
            level = totalLevel - 9 + (level - totalLevel - 1) % 10;
        } 
        
        this.mapInfo = localConfig.instance.queryByID("checkpoint", String(level));
        //设置本层敌人属性加成比例
        GameManager.attackAddition = this.mapInfo.attackAddition;
        GameManager.defenseAddition = this.mapInfo.defenseAddition;
        GameManager.hpAddition = this.mapInfo.hpAddition;
        GameManager.moveSpeedAddition = this.mapInfo.moveSpeedAddition;
        GameManager.attackSpeedAddition = this.mapInfo.attackSpeedAddition;

        clientEvent.dispatchEvent(constant.EVENT_TYPE.HIDE_WARP_GATE);

        GameManager.isGameStart = false;
        GameManager.isGamePause = false;
        GameManager.isGameOver = false;    
        GameManager.isWin = false;
        GameManager.isRevive = false;
        GameManager.arrMonster = [];
        GameManager.gameSpeed = 1;
        GameManager.ndBoss = null!;
        GameManager.existentNum = 0;
    }

    public async prepareFirstFloor () {
        this._resetFloorState();
        const reusePlayer = await this._prepareLevel();
        if (reusePlayer) {
            GameManager.scriptPlayer.resetPlayerState();
        }
    }

    private _onGameInit () {
        AudioManager.instance.pauseAll();
        this._resetFloorState();
        uiManager.instance.showDialog('loading/loadingPanel', [() => this._refreshLevel()]);
    }

    private async _refreshLevel () {
        try {
            const reusePlayer = await this._prepareLevel();
            playerData.instance.addFightTimes();
            clientEvent.dispatchEvent(constant.EVENT_TYPE.HIDE_LOADING_PANEL, () => {
                if (reusePlayer) GameManager.scriptPlayer.resetPlayerState();
            });
        } catch (error) {
            console.error('Floor load failed', error);
            this._recycleAll();
            uiManager.instance.hideDialog('fight/fightPanel');
            uiManager.instance.hideDialog('loading/loadingPanel');
            uiManager.instance.showDialog('home/homePanel');
            uiManager.instance.showTips(text('loadFloorFailed'));
        }
    }

    private async _prepareLevel () {
        const maps = this.mapInfo.mapName.split('#');
        const map = maps[Math.floor(Math.random() * maps.length)];
        const reusePlayer = Boolean(GameManager.ndPlayer);

        this._recycleAll();

        // Download the independent assets together. Create a new player only after the
        // map has chosen the starting position.
        const [terrain, player, arrows, enemySkills] = await Promise.allSettled([
            this.scriptMapManager.buildMap(map, Number(this.mapInfo.ID)),
            reusePlayer ? null : resourceUtil.loadModelRes('player/player01'),
            Player.loadArrowModels(playerData.instance.playerInfo.arrSkill),
            this._preloadMonsterSkills(map),
        ]);
        if (terrain.status === 'rejected') throw terrain.reason;
        if (player.status === 'rejected') throw player.reason;
        if (arrows.status === 'rejected') throw arrows.reason;
        if (enemySkills.status === 'rejected') throw enemySkills.reason;

        if (player.value) {
            this._createPlayer(player.value);
        }
        GameManager.scriptPlayer.warmArrows(arrows.value);
        return reusePlayer;
    }

    private _createPlayer (prefab: Prefab) {
        GameManager.ndPlayer = poolManager.instance.getNode(prefab, this.node);
        GameManager.scriptGameCamera.ndFollowTarget = GameManager.ndPlayer;
        GameManager.scriptPlayer = GameManager.ndPlayer.getComponent(Player)!;
        GameManager.scriptPlayer.init();
    }

    /**
     * 回收怪兽, 武器，特效等
     *
     * @private
     * @memberof GameManager
     */
    private _recycleAll () {
        this.scriptMapManager.recycle();

        for (let i = this.node.children.length - 1; i >= 0; i--) {
            const ndChild = this.node.children[i];
            if (ndChild.name !== "player01") {
                poolManager.instance.putNode(ndChild);
            }
        }

        while(GameManager.ndEffectManager.children.length) {
            poolManager.instance.putNode(GameManager.ndEffectManager.children[0]);
        }
    }

    /**
     * 游戏结束
     */
    private _onGameOver () {
        if (GameManager.isGameOver) {
            return;
        }

        GameManager.isGamePause = true;

        console.log("game over!", "isWin ?", GameManager.isWin);

        if (GameManager.isWin) {
            uiManager.instance.hideDialog("fight/fightPanel");

            GameManager.isGameOver = true;

            this._recycleAll();

            let nextLevel = Number( playerData.instance.playerInfo.level) + 1;
            playerData.instance.playerInfo.level = nextLevel;

            //更新已解锁最高层级
            if (nextLevel > playerData.instance.playerInfo.highestLevel) {
                playerData.instance.playerInfo.highestLevel = nextLevel;
            }

            clientEvent.dispatchEvent(constant.EVENT_TYPE.ON_GAME_INIT);
        } else {            
            uiManager.instance.showDialog("revive/revivePanel", [()=>{
                if (GameManager.ndPlayer) {
                    poolManager.instance.putNode(GameManager.ndPlayer);
                    GameManager.ndPlayer = null!;
                    GameManager.scriptPlayer = null!;
                }

                this._recycleAll();
            }]);
        }
    }

    /**
     * 游戏暂停
     */
    private _onGamePause () {
        GameManager.isGamePause = true;
    }

    /**
     * 获取距离最近的小怪、boss节点
     * @returns 
     */
    public static getNearestMonster () {
        if (GameManager.arrMonster.length) {
            let arr = GameManager.arrMonster.sort((a: any, b: any)=>{
                let distanceA = util.getTwoNodeXZLength(GameManager.ndPlayer, a);
                let distanceB = util.getTwoNodeXZLength(GameManager.ndPlayer, b);
                return  distanceA - distanceB;
            })
    
            arr = arr.filter((item: Node)=>{
                let scriptMonster = item.getComponent(Monster) as Monster;
                return item.parent !== null && !scriptMonster.isDie;
            })

            return arr[0];
        } else if (GameManager.ndBoss && !GameManager.scriptBoss.isDie) {
            return GameManager.ndBoss;
        } else {
            return null;
        }
    }

    /**
     * 获取除了怪物本身自己外一定范围内的怪物
     *
     * @static
     * @param {Node} ndMonster 被击中的敌人
     * @param {boolean} [isAll=false] 是否返回全部敌人,否则只随机返回一个
     * @param {number} [range=5] 范围
     * @return {*} 
     * @memberof GameManager
     */
    public static getNearbyMonster (ndMonster: Node, isAll: boolean = false, range: number = 7) {
        //范围
        let arrMonster: any[] = [];

        if (GameManager.arrMonster.length) {
            arrMonster = GameManager.arrMonster.concat();
        }

        arrMonster = arrMonster.filter((item: Node)=>{
            let scriptMonster = item.getComponent(Monster) as Monster;
            let length = util.getTwoNodeXZLength(GameManager.ndPlayer, item);
            return item.parent !== null && !scriptMonster.isDie && length <= range && ndMonster.worldPosition !== item.worldPosition;
        })

        if (arrMonster.length) {
            if (!isAll) {
                let index = Math.floor(Math.random() * arrMonster.length);
                return arrMonster = arrMonster.filter((ndChild: Node, idx: number)=>{
                    return idx === index;
                })
            } else {
                return arrMonster;
            }
        } else {
            return arrMonster;
        }
    }

    /**
     * 刷新自节点的动画、粒子播放速度
     * @param targetNode 
     * @param value 
     * @returns 
     */
     public static refreshEffectSpeed (targetNode: Node, value: number) {
        if (!targetNode) {
            return;
        }   
        let arrAni = targetNode.getComponentsInChildren(AnimationComponent);
        arrAni.forEach((item: AnimationComponent)=>{
            item.clips.forEach((clip: any)=>{
                let aniName = clip?.name as string
                let aniState = item.getState(aniName);
                aniState.speed = value;
            })
        })

        let arrSkeletalAni = targetNode.getComponentsInChildren(SkeletalAnimationComponent);
        arrSkeletalAni.forEach((item: SkeletalAnimationComponent)=>{
            item.clips.forEach((clip: any)=>{
                let aniName = clip?.name as string
                let aniState = item.getState(aniName);
                aniState.speed = value;
            })
        })

        let arrParticle = targetNode.getComponentsInChildren(ParticleSystemComponent);
        arrParticle.forEach((item: ParticleSystemComponent)=>{
            item.simulationSpeed = value;
        })
    }

    /**
     * 添加钻石
     *
     * @static
     * @param {number} [value=1]
     * @memberof GameManager
     */
    public static addGold (value: number = 1) {
        playerData.instance.updatePlayerInfo('gold', Math.ceil(value));
        clientEvent.dispatchEvent(constant.EVENT_TYPE.REFRESH_GOLD);
    }

    private async _preloadMonsterSkills (map: string) {
        const config = localConfig.instance;
        const pending = new Set<string>();

        for (const row of config.getTableArr(map)) {
            if (!row.ID.startsWith('2') || !row.skill) {
                continue;
            }
            for (const skill of row.skill.split('#')) {
                if (skill && !this._preloadedMonsterSkills.has(skill)) {
                    pending.add(skill);
                }
            }
        }

        await Promise.all(Array.from(pending, async id => {
            const { resName } = config.queryByID('monsterSkill', id);
            await resourceUtil.loadEffectRes(resName + '/' + resName);
            this._preloadedMonsterSkills.add(id);
        }));
    }

    /**
     * 判断本层的爱心、npc是否都已经触发
     *
     * @static
     * @memberof GameManager
     */
    public static checkTriggerAll () {
        GameManager.existentNum -= 1;

        if (GameManager.existentNum <= 0) {
            clientEvent.dispatchEvent(constant.EVENT_TYPE.SHOW_WARP_GATE);
        }
    }

    update (deltaTime: number) {
         //光源跟随玩家人物移动
         if (GameManager.scriptPlayer && GameManager.scriptPlayer.node && !GameManager.isGameOver) {
            Vec3.subtract(this._offsetWorPosMainLight, GameManager.ndPlayer.worldPosition, this._oriMainLightWorPos);
            this._offsetWorPosMainLight.set(this._offsetWorPosMainLight.x, 0, this._offsetWorPosMainLight.z);
            this.ndLight.setWorldPosition(this._offsetWorPosMainLight.add(this._oriMainLightWorPos));
        }
    }
}
