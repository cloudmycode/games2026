import { _decorator, Component, Node, ProgressBar, Label, UITransform } from 'cc';
import { Language } from '../Language';
import EventManager from '../Managers/EventManager';
import { EventTypes } from '../Managers/EventTypes';
const { ccclass, property } = _decorator;

@ccclass('InitProgressBar')
export class InitProgressBar extends Component {
    @property(ProgressBar)
    progressBar: ProgressBar = null;
    @property(Label)
    progressLabel: Label = null;

    onLoad() {
        this.node.getComponent(UITransform).width = 580;
        const percent = this.node.getChildByName('font_%');
        if (percent) percent.active = false;
        this.progressLabel.node.getComponent(UITransform).setContentSize(600, 45);
        this.progressLabel.node.setPosition(0, 48);
        this.progressLabel.fontSize = 26;
        EventManager.on(EventTypes.GameEvents.InitLoadFinished, this.onInitLoadFinished, this);
    }

    onEnable() {
        this.progressBar.progress = 0;
        this.progressLabel.string = Language.locale === 'zh' ? '正在准备战场…' : 'Preparing the battlefield…';
        this.curWt = 0;
        this.isWait = false;
    }
    spd = 0.15;
    waitTime = 1;
    curWt = 0;
    isWait = false;
    update(dt: number) {
        if (this.isWait) {
            this.curWt += dt;
            if (this.curWt > this.waitTime) {
                this.curWt = 0;
                this.isWait = false;
                this.progressBar.progress = 0;
            }
        } else {
            let step = this.spd * dt;
            this.progressBar.progress += step;
            if (this.progressBar.progress >= 1) {
                this.progressBar.progress = 1;
                this.isWait = true;
            }
        }
    }

    onInitLoadFinished() {
        this.isWait = true;
        this.progressBar.progress = 1;
    }
}

