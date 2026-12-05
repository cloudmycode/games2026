import {
    Color, Label, Node, Sprite, UITransform, sys, view,
} from 'cc';

export const BOARD_WIDTH = 800;
export const BOARD_HEIGHT = 480;
export const BOARD_ANGLE = -90;

export interface PlayViewport {
    width: number;
    height: number;
    safeWidth: number;
    safeHeight: number;
    centerX: number;
    top: number;
    bottom: number;
    uiScale: number;
}

export function measureViewport(): PlayViewport {
    const { width, height } = view.getVisibleSize();
    const origin = view.getVisibleOrigin();
    const safe = sys.getSafeAreaRect(false);
    const leftInset = Math.max(0, safe.x - origin.x);
    const rightInset = Math.max(0, origin.x + width - safe.xMax);
    const topInset = Math.max(0, origin.y + height - safe.yMax);
    const bottomInset = Math.max(0, safe.y - origin.y);
    const safeWidth = Math.max(1, width - leftInset - rightInset);
    const safeHeight = Math.max(1, height - topInset - bottomInset);

    return {
        width, height, safeWidth, safeHeight,
        centerX: (leftInset - rightInset) / 2,
        top: height / 2 - topInset,
        bottom: -height / 2 + bottomInset,
        uiScale: Math.min(safeWidth / 480, safeHeight / 650, 1.2),
    };
}

export function setSpriteCover(sprite: Sprite, viewport: PlayViewport): void {
    if (!sprite.spriteFrame) return;
    const { width, height } = sprite.spriteFrame.originalSize;
    const scale = Math.max(viewport.width / width, viewport.height / height);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.node.getComponent(UITransform)!.setContentSize(width * scale, height * scale);
    sprite.node.setPosition(0, 0, 0);
}

export function createUiChild(parent: Node, name: string): Node {
    const child = new Node(name);
    child.layer = parent.layer;
    parent.addChild(child);
    child.addComponent(UITransform);
    return child;
}

export function makeLabel(parent: Node, name: string, value: string, fontSize: number, color: Color): Label {
    const node = createUiChild(parent, name);
    const label = node.addComponent(Label);
    label.string = value;
    label.fontSize = fontSize;
    label.lineHeight = Math.ceil(fontSize * 1.2);
    label.color = color;
    return label;
}
