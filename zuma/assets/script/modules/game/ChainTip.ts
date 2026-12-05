import { _decorator, Color, Component } from 'cc';
import { Core } from '../../core/Core';
import ScoreFeedback from './ScoreFeedback';

@_decorator.ccclass('ChainTip')
export default class ChainTip extends Component {
    private feedback?: ScoreFeedback;

    setData(count: number, score: number, rise: number, color: Color): void {
        this.feedback ??= new ScoreFeedback(this.node, 'chain');
        this.feedback.setValue(score, color, count);
        this.feedback.play(rise, () => Core.pool.recover('ChainTip', this.node));
    }
}
