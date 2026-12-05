import { BlockInputEvents, Button, Color, EventTouch, Graphics, Label, Mask, Node, Rect, Sprite, SpriteFrame, Texture2D, UITransform, Vec2 } from 'cc';
import { makeSpriteFrame } from '../migration/Creator2D';
import { createUiChild, makeLabel, measureViewport } from './PortraitLayout';

export const WARM_GOLD = new Color(255, 220, 148);
export const MARBLE_GOLD = new Color(255, 209, 91);
export const DARK_JADE = new Color(14, 45, 25);

export function skinSprite(parent: Node, name: string, frame: SpriteFrame, x = 0, y = 0): Node {
    const node = createUiChild(parent, name);
    node.setPosition(x, y, 0);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.RAW;
    sprite.trim = false;
    sprite.spriteFrame = frame;
    return node;
}

export function skinLabel(parent: Node, name: string, text: string, size: number, x: number, y: number,
    color: Color = WARM_GOLD): Label {
    const label = makeLabel(parent, name, text, size, color);
    label.node.setPosition(x, y, 0);
    label.fontFamily = 'Georgia, serif';
    label.isBold = true;
    label.enableShadow = color !== DARK_JADE;
    label.shadowColor = new Color(19, 13, 4, 230);
    label.shadowOffset = new Vec2(0, -3);
    label.shadowBlur = 2;
    return label;
}

export function skinButton(parent: Node, name: string, x: number, y: number, width: number, height: number,
    action: () => void, art?: SpriteFrame): Node {
    const node = art ? skinSprite(parent, name, art, x, y) : createUiChild(parent, name);
    node.setPosition(x, y, 0);
    node.getComponent(UITransform).setContentSize(width, height);
    if (art) node.getComponent(Sprite).sizeMode = Sprite.SizeMode.CUSTOM;
    const button = node.addComponent(Button);
    button.target = node;
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.97;
    button.duration = 0.09;
    node.on(Button.EventType.CLICK, action);
    return node;
}

function buttonPlate(graphics: Graphics, width: number, height: number, corner: number, color: Color): void {
    const x = width / 2;
    const y = height / 2;
    graphics.fillColor = color;
    graphics.moveTo(-x + corner, y);
    graphics.lineTo(x - corner, y);
    graphics.lineTo(x, y - corner);
    graphics.lineTo(x, -y + corner);
    graphics.lineTo(x - corner, -y);
    graphics.lineTo(-x + corner, -y);
    graphics.lineTo(-x, -y + corner);
    graphics.lineTo(-x, y - corner);
    graphics.close();
    graphics.fill();
}

export function dialogButton(parent: Node, name: string, x: number, y: number, width: number, height: number,
    action: () => void, frame: SpriteFrame, textureRegion: Rect, primary = false): Node {
    const target = createUiChild(parent, name);
    target.setPosition(x, y, 0);
    const hitArea = target.getComponent(UITransform);
    hitArea.setContentSize(width, height);

    const base = createUiChild(target, 'Stone base').addComponent(Graphics);
    const corner = 19;
    buttonPlate(base, width, height, corner, new Color(17, 24, 11));
    buttonPlate(base, width - 4, height - 4, corner - 1, new Color(114, 77, 31));
    buttonPlate(base, width - 10, height - 10, corner - 2, new Color(34, 33, 17));

    const face = createUiChild(target, 'Button face');
    const bevel = face.addComponent(Graphics);
    buttonPlate(bevel, width - 10, height - 12, corner, new Color(109, 65, 20));
    buttonPlate(bevel, width - 14, height - 16, corner - 1, primary ? MARBLE_GOLD : new Color(197, 154, 77));
    buttonPlate(bevel, width - 20, height - 22, corner - 3, new Color(44, 31, 12));

    const insetWidth = width - 25;
    const insetHeight = height - 27;
    const inset = createUiChild(face, 'Stone surface');
    inset.getComponent(UITransform).setContentSize(insetWidth, insetHeight);
    const mask = inset.addComponent(Mask);
    mask.type = Mask.Type.GRAPHICS_STENCIL;
    buttonPlate(mask.subComp as Graphics, insetWidth, insetHeight, corner - 5, Color.WHITE);
    const textureFrame = makeSpriteFrame(frame.texture as Texture2D, textureRegion);
    textureFrame.packable = false;
    const surface = skinSprite(inset, 'Button texture', textureFrame);
    surface.getComponent(Sprite).sizeMode = Sprite.SizeMode.CUSTOM;
    surface.getComponent(UITransform).setContentSize(insetWidth, insetHeight);
    target.once(Node.EventType.NODE_DESTROYED, () => textureFrame.destroy());

    const shade = createUiChild(face, 'Press shade').addComponent(Graphics);
    buttonPlate(shade, width - 14, height - 16, corner - 1, new Color(6, 13, 8, primary ? 80 : 109));
    let activeTouch: number | null = null;
    const showPress = (pressed: boolean) => {
        face.setPosition(0, pressed ? -height * 0.045 : 3, 0);
        face.setScale(pressed ? 0.983 : 1, pressed ? 0.955 : 1, 1);
        shade.enabled = pressed;
    };
    showPress(false);
    const hits = (event: EventTouch) => hitArea.hitTest(event.getLocation(), event.windowId);
    const release = (event: EventTouch) => {
        event.propagationStopped = true;
        if (activeTouch !== event.getID()) return false;
        activeTouch = null;
        showPress(false);
        return true;
    };
    target.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
        event.propagationStopped = true;
        if (activeTouch !== null) return;
        activeTouch = event.getID();
        showPress(true);
    });
    target.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
        event.propagationStopped = true;
        if (activeTouch === event.getID()) showPress(hits(event));
    });
    target.on(Node.EventType.TOUCH_CANCEL, release);
    target.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
        if (release(event) && hits(event)) action();
    });
    return face;
}

export function skinnedDialog(root: Node, art: SpriteFrame): { panel: Node; layout: () => void } {
    const screen = createUiChild(root, 'Modal dimmer');
    screen.addComponent(BlockInputEvents);
    const dimmer = screen.addComponent(Graphics);
    const panel = skinSprite(root, 'Jade dialog', art);
    const layout = () => {
        const { width, height, safeWidth, safeHeight, centerX, top, bottom } = measureViewport();
        screen.getComponent(UITransform).setContentSize(width, height);
        dimmer.clear();
        dimmer.fillColor = new Color(3, 12, 9, 155);
        dimmer.rect(-width / 2, -height / 2, width, height);
        dimmer.fill();

        const size = art.originalSize;
        const scale = Math.min(safeWidth * 0.90 / size.width, safeHeight * 0.81 / size.height);
        panel.setScale(scale, scale, 1);
        panel.setPosition(centerX, (top + bottom) / 2, 0);
    };
    layout();
    return { panel, layout };
}
