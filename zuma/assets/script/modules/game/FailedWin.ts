import { _decorator, isValid, Label, Rect, SpriteFrame, sys, view } from 'cc';
import BasePanel from '../../core/component/BasePanel';
import { Core } from '../../core/Core';
import AndroidAds from '../../core/manager/AndroidAds';
import Model from '../../core/manager/Model';
import WXTTUtils from '../../core/manager/WXTTUtils';
import { gameText } from '../../ui/GameLanguage';
import { DARK_JADE, MARBLE_GOLD, dialogButton, skinButton, skinLabel, skinnedDialog } from '../../ui/GamePanelSkin';
import type GameWin from './GameWin';

const { ccclass, property } = _decorator;

@ccclass('FailedWin')
export default class FailedWin extends BasePanel {
    @property(SpriteFrame) private failureArt: SpriteFrame;
    private layout: () => void;
    private rewardedLabel: Label;
    private adPending = false;

    onLoad(): void {
        const { panel, layout } = skinnedDialog(this.node, this.failureArt);
        this.layout = layout;
        view.on('canvas-resize', layout);

        const { width, height } = this.failureArt.originalSize;
        const localY = (fraction: number) => (0.5 - fraction) * height;
        const { isChallenge, challengeBest, scores, score, selectedLevel } = Model.game;
        const best = isChallenge ? challengeBest : Math.max(0, scores[selectedLevel - 1] ?? 0);

        skinLabel(panel, 'Failure title', gameText('闯关失败', 'Game Over'), width * 0.115, 0, localY(0.23), MARBLE_GOLD);
        const columns = [
            { name: 'Round', text: gameText('本局得分', 'Score'), value: score, x: -width * 0.21 },
            { name: 'Record', text: gameText('最高分', 'Best'), value: best, x: width * 0.21 },
        ];
        for (const column of columns) {
            skinLabel(panel, column.name + ' caption', column.text, width * 0.045, column.x, localY(0.405));
            skinLabel(panel, column.name + ' total', column.value.toLocaleString('en-US'), width * 0.083, column.x, localY(0.50), MARBLE_GOLD);
        }

        const buttonWidth = width * 0.895;
        const buttonHeight = height * 0.153;
        const game = Core.winManager.getWin('GameWin')?.getComponent('GameWin') as GameWin | undefined;
        if (game?.canContinueRound) {
            const reward = dialogButton(panel, 'Watch ad to continue', 0, localY(0.699), buttonWidth, buttonHeight,
                () => this.onRewardedClick(game), this.failureArt, new Rect(268, 534, 348, 80), true);
            this.rewardedLabel = skinLabel(reward, 'Rewarded continue label',
                gameText('看广告 · 续关 1 次', 'Watch ad · Continue once'), width * 0.06, 0, 0, DARK_JADE);

            const secondaryWidth = buttonWidth * 0.48;
            const secondaryOffset = buttonWidth * 0.26;
            const jade = new Rect(122, 683, 553, 72);
            const retry = dialogButton(panel, 'Retry failed level', -secondaryOffset, localY(0.86), secondaryWidth,
                buttonHeight, () => this.onRetryClick(), this.failureArt, jade);
            skinLabel(retry, 'Retry label', gameText('再试一次', 'Try Again'), width * 0.055, 0, 0);
            const leave = dialogButton(panel, 'Leave failed level', secondaryOffset, localY(0.86), secondaryWidth,
                buttonHeight, () => this.onMenuClick(), this.failureArt, jade);
            skinLabel(leave, 'Leave label', gameText('返回选关', 'Select Level'), width * 0.055, 0, 0);
            return;
        }

        const retry = dialogButton(panel, 'Retry failed level', 0, localY(0.699), buttonWidth, buttonHeight,
            () => this.onRetryClick(), this.failureArt, new Rect(268, 534, 348, 80), true);
        skinLabel(retry, 'Retry icon', '↻', width * 0.095, -buttonWidth * 0.35, 0, DARK_JADE);
        skinLabel(retry, 'Retry label', gameText('再试一次', 'Try Again'), width * 0.072, width * 0.035, 0, DARK_JADE);
        const leave = dialogButton(panel, 'Leave failed level', 0, localY(0.86), buttonWidth, buttonHeight,
            () => this.onMenuClick(), this.failureArt, new Rect(122, 683, 553, 72));
        const exit = isChallenge ? gameText('返回首页', 'Home') : gameText('返回选关', 'Select Level');
        skinLabel(leave, 'Leave label', exit, width * 0.065, 0, 0);

        if (sys.platform === sys.Platform.WECHAT_GAME) {
            const share = skinButton(panel, 'Share result', 0, localY(1.06), width * 0.54, height * 0.09, () => {
                Core.soundManager.playSFX('sound/button');
                WXTTUtils.share();
            });
            skinLabel(share, 'Share label', gameText('分享成绩', 'Share Score'), width * 0.047, 0, 0);
        }
    }

    start(): void {
        WXTTUtils.showBanner();
        WXTTUtils.showInterstitialAd();
    }

    private onRewardedClick(game: GameWin): void {
        if (this.adPending) return;
        Core.soundManager.playSFX('sound/button');
        this.adPending = true;
        this.rewardedLabel.string = gameText('正在打开广告…', 'Opening ad…');
        AndroidAds.showRewarded(result => {
            if (!isValid(this, true) || !isValid(game, true)) return;
            this.adPending = false;
            if (result === 'rewarded') {
                game.continueRound();
                this.close();
                return;
            }
            this.rewardedLabel.string = result === 'closed'
                ? gameText('看广告 · 续关 1 次', 'Watch ad · Continue once')
                : gameText('广告暂不可用', 'Ad unavailable');
        });
    }

    private onMenuClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.winManager.open(Model.game.isChallenge ? 'MenuWin' : 'LevelWin', true);
    }

    private onRetryClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.winManager.removeAll();
        Core.winManager.open('GameWin');
    }

    onDestroy(): void {
        view.off('canvas-resize', this.layout);
        WXTTUtils.destroyBanner();
    }
}
