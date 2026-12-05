import { _decorator, Component, Label } from 'cc';
import { LANGUAGE_CHANGED, languageEvents, MessageKey, text } from '../../framework/localization';

const { ccclass, property, requireComponent } = _decorator;

@ccclass('LocalizedLabel')
@requireComponent(Label)
export class LocalizedLabel extends Component {
    @property
    public message: MessageKey | '' = '';

    @property
    public count = 0;

    onEnable() {
        this.refresh();
        languageEvents.on(LANGUAGE_CHANGED, this.refresh, this);
    }

    onDisable() {
        languageEvents.off(LANGUAGE_CHANGED, this.refresh, this);
    }

    public setMessage(message: MessageKey) {
        this.message = message;
        this.refresh();
    }

    private refresh() {
        if (this.message) {
            this.getComponent(Label)!.string = text(this.message, this.count);
        }
    }
}
