import { _decorator, Component } from 'cc';
import { Core } from '../../core/Core';
import ScoreFeedback from './ScoreFeedback';

@_decorator.ccclass('BonusScore')
export default class BonusScore extends Component {
    private feedback?: ScoreFeedback;

    setData(score: number, rise: number, delay: number): void {
        this.feedback ??= new ScoreFeedback(this.node, 'bonus');
        this.feedback.setValue(score);
        this.feedback.play(rise, () => Core.pool.recover('BonusScore', this.node), delay,
            () => Core.soundManager.playSFX('sound/endoflevelpop1'));
    }
}
