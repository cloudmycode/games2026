import { _decorator, Component, Node, Sprite, UITransform } from 'cc';

const { ccclass, requireComponent } = _decorator;

@ccclass('CoverArt')
@requireComponent(Sprite)
export class CoverArt extends Component {
    onEnable () {
        this.node.parent?.on(Node.EventType.SIZE_CHANGED, this.resizeToCover, this);
        this.resizeToCover();
    }

    onDisable () {
        this.node.parent?.off(Node.EventType.SIZE_CHANGED, this.resizeToCover, this);
    }

    private resizeToCover () {
        const viewport = this.node.parent?.getComponent(UITransform);
        const art = this.getComponent(Sprite)?.spriteFrame;
        if (!viewport || !art) {
            return;
        }

        const size = art.originalSize;
        const scale = Math.max(viewport.width / size.width, viewport.height / size.height);
        const height = size.height * scale;
        this.getComponent(UITransform)!.setContentSize(size.width * scale, height);
        this.node.setPosition(0, (viewport.height - height) / 2);
    }
}
