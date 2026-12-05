import { _decorator, Component, Sprite, SpriteFrame, UIOpacity, UITransform } from 'cc';

@_decorator.ccclass('PathStar')
export default class PathStar extends Component {
    private opacity: UIOpacity;

    configure(frame: SpriteFrame, size: number): void {
        const sprite = this.getComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        const transform = this.getComponent(UITransform);
        transform.setAnchorPoint(0.5, 0.5);
        transform.setContentSize(size, size);
        this.opacity = this.getComponent(UIOpacity);
    }

    place(x: number, y: number, degrees: number, opacity: number): void {
        this.opacity.opacity = Math.round(255 * opacity);
        this.node.setPosition(x, y, 0);
        this.node.angle = degrees;
    }
}
