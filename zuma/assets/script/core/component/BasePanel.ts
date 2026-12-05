import { Component } from 'cc';
import { Core } from '../Core';

export default class BasePanel extends Component {
    public close(): void {
        Core.winManager.removeWin(this.node.name);
    }
}
