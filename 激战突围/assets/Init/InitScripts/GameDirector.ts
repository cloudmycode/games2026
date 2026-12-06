import { _decorator, Component, Node, Prefab, instantiate, Vec3 } from 'cc';
import GlobalData from '../Config/GlobalData';
import { GlobalEnum } from '../Config/GlobalEnum';
import EventManager from '../Managers/EventManager';
import { EventTypes } from '../Managers/EventTypes';
import { PlatformType, SDKSystem } from '../SystemSDK/SDKSystem';
import { AndroidSDK } from '../SystemSDK/AndroidSDK';
import { StorageSystem } from '../SystemStorage/StorageSystem';
import { UIEnum } from '../SystemUI/UIEnum';
import { UISystem } from '../SystemUI/UISystem';
import { clog } from '../Tools/ColorLog';
import GlobalPool from '../Tools/GlobalPool';
import Loader from '../Tools/Loader';
const { ccclass, property } = _decorator;
/**
 * 控制整个游戏的流程
 */
@ccclass('GameDirector')
export class GameDirector extends Component {
    private _levelManager: Node = null;
    private _isOver = false;

    // #region ---------------------生命周期--------------------
    protected onLoad() {
        this.onEvents();
        // Overlap game downloads with home UI downloads on the first visit.
        this.prepareAssets();
    }

    private preparing = false;
    private prepared = false;
    private prepareCallbacks: (() => void)[] = [];
    private prepareAssets(cb?: () => void) {
        if (this.prepared) { cb && cb(); return; }
        if (cb) this.prepareCallbacks.push(cb);
        if (this.preparing) return;
        this.preparing = true;
        this.loadSubBound(() => this.loadCustomPrefabs(() => {
            this.prepared = true;
            this.preparing = false;
            const callbacks = this.prepareCallbacks.splice(0);
            callbacks.forEach(done => done());
        }));
    }

    protected onEvents() {
        EventManager.on(EventTypes.GameEvents.GameStart, this.onGameStart, this);
        EventManager.on(EventTypes.GameEvents.GameOver, this.onGameOver, this);
        EventManager.on(EventTypes.GameEvents.SetLevelManagerEnable, this.onSetLevelManagerEnable, this);
        EventManager.on(EventTypes.GameEvents.SetTouchMaskEnable, this.onSetTouchMaskEnable, this);
        EventManager.on(EventTypes.GameEvents.LoadSubPkg, this.onLoadSubPkg, this);
    }

    // #endregion

    // #region ---------------------加载方法--------------------

    /**必须加载的额外子包 */
    private subPackgeArr = ['Game', 'Effect', 'Roles'];
    /**记录加载状态 */
    private subPackgeRec: { [bound: string]: boolean } = {};
    /**加载必要的子包 */
    protected loadSubBound(cb) {
        if (this.subPackgeArr.length == 0) {
            cb && cb();
            return;
        }

        this.subPackgeArr.forEach(name => { if (!this.subPackgeRec[name]) this.subPackgeRec[name] = false; });
        let completed = false;
        let loadFinishCb = (boundName: string) => {
            this.subPackgeRec[boundName] = true;
            // 检测是否加载完毕
            let isFinished = true;
            for (const key in this.subPackgeRec) {
                isFinished = isFinished && this.subPackgeRec[key];
            }
            if (isFinished && !completed) {
                completed = true;
                cb && cb();
            }
        }
        for (let i = 0, c = this.subPackgeArr.length; i < c; ++i) {
            const boundName = this.subPackgeArr[i];
            if (undefined === this.subPackgeRec[boundName]) {
                this.subPackgeRec[boundName] = false;
            }
            if (!this.subPackgeRec[boundName]) {
                Loader.loadBundle(this.subPackgeArr[i], () => {
                    loadFinishCb(boundName);
                }, false, false);
            } else {
                loadFinishCb(boundName);
            }
        }
    }
    //记录加载状态
    private isLoadFinish = false;
    //加载游戏中必要的资源
    private loadGameAssets(cb) {
        if (this.isLoadFinish) {
            cb && cb();
        } else {
            //先加载自定义资源
            this.prepareAssets(() => {
                //获取 levelManager
                this._levelManager = GlobalPool.get('LevelManager');
                this._levelManager.setPosition(Vec3.ZERO);
                this._levelManager.parent = this.node;

                this.isLoadFinish = true;
                clog.log('-----游戏中预制体加载完成-----');
                cb && cb();
            })
        }
    }

    /**游戏自定义的预制体路径,bound : url */
    private customPrefabUrl: { [bound: string]: string | string[] } = {
        'Game': 'Prefabs', //默认主要流程预制体的路径
        // Only the pickup effects are needed to construct the first battlefield.
        'Effect': ['Prefabs/Effect_IS_buff_get_001', 'Prefabs/Effect_IS_buff_prop_001'],
    };
    /**自定义预制加载状态记录 */
    private customPrefabState: { [bound: string]: boolean } = {};

    /**加载关卡自定义的预制体 并创建对象池 */
    private loadCustomPrefabs(cb) {
        Object.keys(this.customPrefabUrl).forEach(name => { if (!this.customPrefabState[name]) this.customPrefabState[name] = false; });
        let completed = false;
        let loadPerfabFinish = (boundName: string) => {
            this.customPrefabState[boundName] = true;
            // 检测是否加载完毕
            let isFinished = true;
            for (const key in this.customPrefabState) {
                isFinished = isFinished && this.customPrefabState[key];
            }
            if (isFinished && !completed) {
                completed = true;
                cb && cb();
            }
        }

        for (const bound in this.customPrefabUrl) {
            if (undefined == this.customPrefabState[bound]) {
                this.customPrefabState[bound] = false;
            }
            if (!this.customPrefabState[bound]) {
                const url = this.customPrefabUrl[bound];
                Loader.loadBundle(bound, () => {
                    const loaded = (prefabs: Prefab[]) => {
                        for (let i = 0; i < prefabs.length; i++) {
                            const p = prefabs[i];
                            GlobalPool.createPool(p.data.name, p);
                        }
                        loadPerfabFinish(bound);
                    };
                    if (Array.isArray(url)) Loader.loadBundleArray(bound, url, loaded, Prefab, false);
                    else Loader.loadBundleDir(bound, url, loaded, Prefab, false);
                }, false);
            } else {
                loadPerfabFinish(bound);
            }
        }
    }

    /**根据实际关卡需要 来加载额外的资源 -todo*/
    private loadExtralAssets(cb) {

        cb();
    }

    /**配置预先需要创建的预制 */
    private preLoadCfg: { [name: string]: number } = {

    }
    /**预先需要创建的预制 */
    private preLoadPrefabs() {
        for (const key in this.preLoadCfg) {
            if (Object.prototype.hasOwnProperty.call(this.preLoadCfg, key)) {
                const num = this.preLoadCfg[key];
                GlobalPool.preCreate(key, num);
            }
        }
    }

    // #endregion

    // #region ---------------------事件回调--------------------
    /**控制touchMask显隐 */
    private _touchMask: Node = null;
    protected onSetTouchMaskEnable(isEnable = false) {
        if (!this._touchMask) {
            let cvs = GlobalData.get(GlobalEnum.GlobalDataType.Canvas) as Node;
            this._touchMask = cvs.getChildByName('TouchMask');
        }
        this._touchMask.active = isEnable;
        clog.warn('TouchMask: ' + isEnable);
    }

    /**控制游戏内容显隐 */
    protected onSetLevelManagerEnable(isEnable) {
        if (undefined == isEnable || !this._levelManager) return;
        this._levelManager.active = isEnable;
    }

    /**开始游戏 */
    protected onGameStart(cb?) {
        //开启initUI
        EventManager.emit(EventTypes.GameEvents.SetInitUIEnable, true);
        //
        this._isOver = false;
        //加载游戏必须的其他子包
        this.prepareAssets(() => {
            //加载关卡额外需要的分包
            this.loadExtralAssets(() => {
                //加载关卡必须的预制体
                this.loadGameAssets(() => {
                    //预先创建指定的预制数量
                    this.preLoadPrefabs();
                    //激活游戏内容
                    this._levelManager.active = true;
                    //关闭initUI
                    EventManager.emit(EventTypes.GameEvents.SetInitUIEnable, false);
                    //回调
                    cb && cb();
                })
            });
        })
    }

    private optionalEffectsStarted = false;
    public preloadOptionalEffects() {
        if (this.optionalEffectsStarted) return;
        this.optionalEffectsStarted = true;
        // Large explosion atlases should not hold the first playable frame.
        this.scheduleOnce(() => Loader.loadBundleDir('Effect', 'Prefabs', (prefabs: Prefab[]) => {
            if (prefabs) prefabs.forEach(p => GlobalPool.createPool(p.data.name, p));
        }, Prefab, false), 1);
    }

    /**游戏结束 */
    protected async onGameOver(isWin) {
        if (this._isOver) return;
        this._isOver = true;

        UISystem.hideUI(UIEnum.LevelController);
        if (AndroidSDK.available) await AndroidSDK.roundFinished();
        if (isWin) {

            switch (SDKSystem._curPlatform) {
                case PlatformType.PCMiniGame:
                case PlatformType.WXMiniGame:
                case PlatformType.Android:
                    //宝箱页面
                    UISystem.showUI(UIEnum.FinishAwardBoxUI, () => {
                        UISystem.showUI(UIEnum.WinUI);
                        //关卡+1
                        StorageSystem.addLv();
                    })
                    break;
                default:
                    UISystem.showUI(UIEnum.WinUI);
                    //关卡+1
                    StorageSystem.addLv();
                    break;
            }

        } else {
            UISystem.showUI(UIEnum.LoseUI);
        }
    }

    private _tmpLoadState: { [bound: string]: boolean } = {};
    /**动态加载指定的分包资源 并实例化预制体-创建对象池*/
    protected onLoadSubPkg(data: { [bound: string]: { isLoadPrefab: boolean, prefabUrl: string, isMask: boolean } }, cb) {
        //初始化状态
        this._tmpLoadState = {};

        let loadPerfabFinish = (boundName: string) => {
            this._tmpLoadState[boundName] = true;
            // 检测是否加载完毕
            let isFinished = true;
            for (const key in this._tmpLoadState) {
                isFinished = isFinished && this._tmpLoadState[key];
            }
            console.log('#2 动态加载分包:', boundName, '完成');
            if (isFinished) {
                cb && cb();
            }
        }

        for (const bound in data) {
            const d = data[bound];
            this._tmpLoadState[bound] = false;
            const isMask = d.isMask || false;
            console.log('#1 动态加载分包开始:', bound);

            Loader.loadBundle(bound, () => {
                //加载预制体-创建对象池
                if (d.isLoadPrefab) {
                    const url = d.prefabUrl || '';
                    Loader.loadBundleDir(bound, url, (prefabs: Prefab[]) => {
                        for (let i = 0; i < prefabs.length; i++) {
                            const p = prefabs[i];
                            GlobalPool.createPool(p.data.name, p);
                        }
                        loadPerfabFinish(bound);
                    }, Prefab, isMask);
                } else {
                    loadPerfabFinish(bound);
                }
            }, isMask);
        }
    }

    // #endregion

}

