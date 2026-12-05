import { uiManager } from './../../framework/uiManager';
import { BossBloodBar } from './bossBloodBar';
import { GameManager } from './../../fight/gameManager';
import { util } from './../../framework/util';
import { playerData } from './../../framework/playerData';
import { constant } from './../../framework/constant';
import { clientEvent } from './../../framework/clientEvent';
import { _decorator, Button, Component, Node, LabelComponent } from 'cc';
import { AudioManager } from '../../framework/audioManager';
import { SdkUtil } from '../../framework/sdkUtil';
import { LANGUAGE_CHANGED, languageEvents, text } from '../../framework/localization';
const { ccclass, property } = _decorator;

@ccclass('FightPanel')
export class FightPanel extends Component {
    @property(Node)
    public ndJoystick: Node = null!;//手柄节点

    @property(LabelComponent)
    public lbGold: LabelComponent = null!;//金币数量

    @property(LabelComponent)
    public lbLevel: LabelComponent = null!;//等级

    @property(Node)
    public ndBossBloodBar: Node = null!;//boss血量进度条节点

    onEnable () {
        clientEvent.on(constant.EVENT_TYPE.REFRESH_GOLD, this._refreshGold, this);
        clientEvent.on(constant.EVENT_TYPE.REFRESH_LEVEL, this._refreshLevel, this);
        languageEvents.on(LANGUAGE_CHANGED, this._refreshLevel, this);
        this._refreshLevel();
    }

    onDisable () {
        clientEvent.off(constant.EVENT_TYPE.REFRESH_GOLD, this._refreshGold, this);
        clientEvent.off(constant.EVENT_TYPE.REFRESH_LEVEL, this._refreshLevel, this);
        languageEvents.off(LANGUAGE_CHANGED, this._refreshLevel, this);
    }

    onLoad () {
        const debugButton = this.lbLevel.node.getComponent(Button);
        if (debugButton) debugButton.enabled = SdkUtil.debugToolsEnabled;
    }

    show () {
        this.ndBossBloodBar.active = false;

        this._refreshGold();
        this._refreshLevel();

        if (GameManager.ndBoss) {
            let scriptBossBloodBar = this.ndBossBloodBar.getComponent(BossBloodBar) as BossBloodBar;
            scriptBossBloodBar.show(GameManager.scriptBoss, GameManager.scriptBoss.baseInfo.hp);
        }

    }

    private _refreshGold () {
        this.lbGold.string = util.formatMoney(playerData.instance.playerInfo.gold);
    }

    private _refreshLevel () {
        this.lbLevel.string = text('currentFloor', playerData.instance.playerInfo.level);
    }

    public onBtnPauseClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        uiManager.instance.showDialog("pause/pausePanel", [], ()=>{}, constant.PRIORITY.DIALOG);
        GameManager.isGamePause = true;
    }

    public onBtnDebugClick () {
        if (!SdkUtil.debugToolsEnabled) return;
        AudioManager.instance.playSound(constant.SOUND.CLICK);
        uiManager.instance.showDialog('debug/debugPanel', [], undefined, constant.PRIORITY.DIALOG);
    }
}
