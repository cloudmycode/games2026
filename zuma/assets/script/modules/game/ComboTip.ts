import { _decorator, Color, Component } from 'cc';
import { Core } from '../../core/Core';
import ScoreFeedback from './ScoreFeedback';

@_decorator.ccclass('ComboTip')
export default class ComboTip extends Component {
    private feedback?: ScoreFeedback;

    setData(count: number, score: number, rise: number, color: Color): void {
        this.feedback ??= new ScoreFeedback(this.node, 'combo');
        this.feedback.setValue(score, color, count);
        this.feedback.play(rise, () => Core.pool.recover('ComboTip', this.node));
    }
}
