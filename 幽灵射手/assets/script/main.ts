import { AudioManager } from './framework/audioManager';
import { GameManager } from './fight/gameManager';
import { constant } from './framework/constant';
import { _decorator, Component, game, Game, PhysicsSystem, Node, profiler, find, resources, Prefab } from 'cc';
import { playerData } from './framework/playerData';
import { StorageManager } from './framework/storageManager';
import { localConfig } from './framework/localConfig';
import { util } from './framework/util';
import { SdkUtil } from './framework/sdkUtil';
import { uiManager } from './framework/uiManager';
import { initializeLanguage, text } from './framework/localization';
import { AdMob } from './framework/adMob';
import type { HomePanel } from './ui/home/homePanel';

const { ccclass, property } = _decorator;

@ccclass('Main')
export class Main extends Component {
    @property(Node)
    public ndGameStart: Node = null!;

    private _initialFloor?: Promise<void>;

    start () {
        initializeLanguage();
        AdMob.initialize();

        let frameRate = StorageManager.instance.getGlobalData("frameRate");
        if (typeof frameRate !== "number") {
            frameRate = constant.GAME_FRAME;
            //@ts-ignore
            if (window.wx && util.checkIsLowPhone()) {
                frameRate = 30;
            } 

            StorageManager.instance.setGlobalData("frameRate", frameRate);
        } 

        console.log("###frameRate", frameRate);

        game.frameRate = frameRate;
        PhysicsSystem.instance.fixedTimeStep = 1 / frameRate;


        if (SdkUtil.debugToolsEnabled && StorageManager.instance.getGlobalData('debug') === true) {
            profiler.showStats();
        } else {
            profiler.hideStats();
        }

        this.ndGameStart.active = true;

        //@ts-ignore
        if (!AdMob.isAndroid && window.cocosAnalytics) {
            //@ts-ignore
            window.cocosAnalytics.init({
                appID: "605630324",              // 游戏ID
                version: '1.0.0',           // 游戏/应用版本号
                storeID: "cocosPlay",     // 分发渠道
                engine: "cocos",            // 游戏引擎
            });
        }
        
        playerData.instance.loadGlobalCache();
        if (!playerData.instance.userId) {
            playerData.instance.generateRandomAccount();
            console.log("###生成随机userId", playerData.instance.userId);
        }

        playerData.instance.loadFromCache();

        if (!playerData.instance.playerInfo || !playerData.instance.playerInfo.createDate) {
            playerData.instance.createPlayerInfo();
        }

        uiManager.instance.showDialog('home/homePanel', [() => this._startFirstFight()], (panel: HomePanel) => {
            this.ndGameStart.removeFromParent();
            panel.node.setSiblingIndex(this.node.children.length - 1);
            void this._prepareFirstFloor().catch(error => console.error('First-floor preload failed', error));
        }, constant.PRIORITY.ZERO);

        //引导
        //GuideManager.instance.start();

        //加载子包
        // SubPackageManager.instance.loadAllPackage();

        //记录离线时间
        game.on(Game.EVENT_HIDE, ()=>{
            if (!playerData.instance.settings) {
                playerData.instance.settings = {}
            }

            playerData.instance.settings.hideTime = Date.now();
            playerData.instance.saveAll();
            StorageManager.instance.save();
        })
    }

    private _prepareFirstFloor () {
        if (!this._initialFloor) {
            this._initialFloor = localConfig.instance.loadConfig().then(async () => {
                SdkUtil.shareGame(text('gameTitle'), '');
                const manager = find('gameManager')!.getComponent(GameManager)!;
                const hud = new Promise<void>((resolve, reject) => {
                    resources.load(['prefab/ui/fight/fightPanel', 'prefab/ui/fight/playerBloodBar'], Prefab, error => {
                        if (error) reject(error);
                        else resolve();
                    });
                });
                const results = await Promise.allSettled([manager.prepareFirstFloor(), hud]);
                for (const result of results) {
                    if (result.status === 'rejected') throw result.reason;
                }
                AudioManager.instance.preloadMusic(constant.MUSIC.FIGHT);
                AudioManager.instance.preloadSound(constant.SOUND.ENTER_WARP_GATE);
            }).catch(error => {
                this._initialFloor = undefined;
                throw error;
            });
        }
        return this._initialFloor;
    }

    private async _startFirstFight () {
        const dialogs = uiManager.instance;

        try {
            await this._prepareFirstFloor();
        } catch (error) {
            console.error('First-floor load failed', error);
            dialogs.showTips(text('loadFloorFailed'));
            return;
        }

        await new Promise<void>(resolve => {
            dialogs.showDialog('fight/fightPanel', [], () => {
                playerData.instance.addFightTimes();
                dialogs.hideDialog('home/homePanel');
                resolve();
            }, constant.PRIORITY.ZERO);
        });
    }
}
