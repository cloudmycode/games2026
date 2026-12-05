import { _decorator, Button, Component, Label } from 'cc';
import { uiManager } from '../../framework/uiManager';
import { playerData } from '../../framework/playerData';
import { clientEvent } from '../../framework/clientEvent';
import { constant } from '../../framework/constant';
import { AudioManager } from '../../framework/audioManager';
import { LANGUAGE_CHANGED, languageEvents, text } from '../../framework/localization';
import { LocalizedLabel } from '../common/localizedLabel';

const { ccclass, property } = _decorator;

@ccclass('HomePanel')
export class HomePanel extends Component {
    @property(Label)
    public lbLevel: Label = null!;

    private _onStart?: () => Promise<void>;
    private _isStarting = false;

    onEnable () {
        languageEvents.on(LANGUAGE_CHANGED, this.refreshLevel, this);
    }

    onDisable () {
        languageEvents.off(LANGUAGE_CHANGED, this.refreshLevel, this);
        AudioManager.instance.stop(constant.MUSIC.MENU);
    }

    show (onStart?: () => Promise<void>) {
        const audio = AudioManager.instance;
        audio.playMusic(constant.MUSIC.MENU, true);
        audio.resumeAll();
        this._onStart = onStart;
        this.refreshLevel();
    }

    private refreshLevel () {
        this.lbLevel.string = text('bestFloor', playerData.instance.playerInfo.highestLevel);
    }

    onBtnSettingClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);
        uiManager.instance.showDialog('setting/settingPanel', [], undefined, constant.PRIORITY.DIALOG);
    }

    async onBtnStartClick () {
        if (this._isStarting) {
            return;
        }
        AudioManager.instance.playSound(constant.SOUND.HOME_PANEL_CLICK);
        if (!this._onStart) {
            uiManager.instance.hideDialog('home/homePanel');
            clientEvent.dispatchEvent(constant.EVENT_TYPE.ON_GAME_INIT);
            return;
        }

        this.setStarting(true);
        try {
            await this._onStart();
        } finally {
            this.setStarting(false);
        }
    }

    private setStarting (isStarting: boolean) {
        this._isStarting = isStarting;
        const start = this.node.getChildByName('btnStart')!;
        start.getComponent(Button)!.interactable = !isStarting;
        this.node.getChildByName('btnSetting')!.getComponent(Button)!.interactable = !isStarting;
        start.getChildByName('caption')!.getComponent(LocalizedLabel)!
            .setMessage(isStarting ? 'loadingGame' : 'startGame');
    }
}
