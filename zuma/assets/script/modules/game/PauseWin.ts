import { _decorator, Rect, SpriteFrame, view } from 'cc';
import BasePanel from '../../core/component/BasePanel';
import { Core } from '../../core/Core';
import Model from '../../core/manager/Model';
import WXTTUtils from '../../core/manager/WXTTUtils';
import { gameText } from '../../ui/GameLanguage';
import { DARK_JADE, dialogButton, skinLabel, skinnedDialog } from '../../ui/GamePanelSkin';
import type GameWin from './GameWin';

const { ccclass, property } = _decorator;

@ccclass('PauseWin')
export default class PauseWin extends BasePanel {
    @property(SpriteFrame) private pauseArt: SpriteFrame;
    private layout: () => void;

    onLoad(): void {
        const { panel, layout } = skinnedDialog(this.node, this.pauseArt);
        this.layout = layout;
        view.on('canvas-resize', layout);
        skinLabel(panel, 'Pause title', gameText('游戏暂停', 'Paused'), 75, 0, 183);
        const resume = dialogButton(panel, 'Resume game', 0, 46, 650, 120, () => this.onContinueClick(),
            this.pauseArt, new Rect(260, 232, 320, 83), true);
        skinLabel(resume, 'Resume label', gameText('继续游戏', 'Resume'), 49, 0, 0, DARK_JADE);
        const retry = dialogButton(panel, 'Restart game', 0, -84, 650, 120, () => this.onRetryClick(),
            this.pauseArt, new Rect(125, 369, 483, 76));
        skinLabel(retry, 'Restart label', gameText('重新开始', 'Restart'), 46, 0, 0);
        const menu = dialogButton(panel, 'Leave game', 0, -211, 650, 120, () => this.onMenuClick(),
            this.pauseArt, new Rect(125, 498, 483, 65));
        const menuLabel = Model.game.isChallenge ? gameText('返回首页', 'Home') : gameText('返回选关', 'Select Level');
        skinLabel(menu, 'Menu label', menuLabel, 46, 0, 0);
    }

    start(): void {
        WXTTUtils.showBanner();
        WXTTUtils.showInterstitialAd();
    }

    private onMenuClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.timer.resume();
        Core.winManager.open(Model.game.isChallenge ? 'MenuWin' : 'LevelWin', true);
    }

    private onContinueClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.timer.resume();
        const game = Core.winManager.getWin('GameWin')?.getComponent('GameWin') as GameWin;
        if (game) game.pause = false;
        this.close();
    }

    private onRetryClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.timer.resume();
        Core.winManager.removeAll();
        Core.winManager.open('GameWin');
    }

    onDestroy(): void {
        view.off('canvas-resize', this.layout);
        WXTTUtils.destroyBanner();
    }
}
