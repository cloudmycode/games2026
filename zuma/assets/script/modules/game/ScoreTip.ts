import { _decorator, Color, Component } from 'cc';
import { Core } from '../../core/Core';
import ScoreFeedback from './ScoreFeedback';

@_decorator.ccclass('ScoreTip')
export default class ScoreTip extends Component {
    private feedback?: ScoreFeedback;

    setData(score: number, rise: number, color: Color): void {
        this.feedback ??= new ScoreFeedback(this.node, 'score');
        this.feedback.setValue(score, color);
        this.feedback.play(rise, () => Core.pool.recover('ScoreTip', this.node));
    }
}
