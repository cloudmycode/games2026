import {
    AudioClip, AudioSource, Color, Director, Node, Rect, Sprite, SpriteFrame, Texture2D,
    Tween, UIOpacity, UIRenderer, UITransform, Vec2, Vec3, director,
    isValid, setDisplayStats, isDisplayStats, tween,
} from 'cc';

export * from 'cc';
export { CCBoolean as Boolean, CCFloat as Float, CCInteger as Integer } from 'cc';

declare module 'cc' {
    interface Node {
        x: number;
        y: number;
        width: number;
        height: number;
        anchorX: number;
        anchorY: number;
        scaleX: number;
        scaleY: number;
        opacity: number;
        color: Color;
        zIndex: number;
        readonly childrenCount: number;
        convertToNodeSpaceAR(point: Vec2 | Vec3): Vec3;
        convertToWorldSpaceAR(point: Vec2 | Vec3): Vec3;
        setAnchorPoint(anchor: Vec2): void;
        setContentSize(width: number, height: number): void;
        runAction(action: Tween<Node>): void;
        stopAllActions(): void;
    }
}

function transform(node: Node): UITransform {
    return node.getComponent(UITransform) ?? node.addComponent(UITransform);
}

function registerNodeProperty(
    name: string,
    get: (node: Node) => unknown,
    set?: (node: Node, value: any) => void,
): void {
    if (name in Node.prototype) return;
    Object.defineProperty(Node.prototype, name, {
        configurable: true,
        get(this: Node) { return get(this); },
        set: set && function (this: Node, value: unknown) { set(this, value); },
    });
}

const order = new WeakMap<Node, number>();

registerNodeProperty('x', node => node.position.x, (node, x) => node.setPosition(x, node.position.y, node.position.z));
registerNodeProperty('y', node => node.position.y, (node, y) => node.setPosition(node.position.x, y, node.position.z));
registerNodeProperty('width', node => transform(node).width, (node, value) => { transform(node).width = value; });
registerNodeProperty('height', node => transform(node).height, (node, value) => { transform(node).height = value; });
registerNodeProperty('anchorX', node => transform(node).anchorX, (node, value) => { transform(node).anchorX = value; });
registerNodeProperty('anchorY', node => transform(node).anchorY, (node, value) => { transform(node).anchorY = value; });
registerNodeProperty('scaleX', node => node.scale.x, (node, x) => node.setScale(x, node.scale.y, node.scale.z));
registerNodeProperty('scaleY', node => node.scale.y, (node, y) => node.setScale(node.scale.x, y, node.scale.z));
registerNodeProperty('opacity', node => node.getComponent(UIOpacity)?.opacity ?? 255, (node, value) => {
    const opacity = node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
    opacity.opacity = value;
});
registerNodeProperty('color', node => node.getComponent(UIRenderer)?.color ?? Color.WHITE, (node, value) => {
    const renderer = node.getComponent(UIRenderer);
    if (renderer) renderer.color = value;
});
registerNodeProperty('childrenCount', node => node.children.length);
registerNodeProperty('zIndex', node => order.get(node) ?? 0, (node, value) => {
    order.set(node, value);
    if (!node.parent) return;
    const siblings = node.parent.children.filter(child => child !== node);
    const following = siblings.findIndex(child => (order.get(child) ?? 0) > value);
    node.setSiblingIndex(following === -1 ? siblings.length : following);
});

Node.prototype.convertToNodeSpaceAR = function (point: Vec2 | Vec3): Vec3 {
    return transform(this).convertToNodeSpaceAR(new Vec3(point.x, point.y, 'z' in point ? point.z : 0));
};
Node.prototype.convertToWorldSpaceAR = function (point: Vec2 | Vec3): Vec3 {
    return transform(this).convertToWorldSpaceAR(new Vec3(point.x, point.y, 'z' in point ? point.z : 0));
};
Node.prototype.setAnchorPoint = function (anchor: Vec2): void {
    transform(this).setAnchorPoint(anchor);
};
Node.prototype.setContentSize = function (width: number, height: number): void {
    transform(this).setContentSize(width, height);
};
Node.prototype.runAction = function (action: Tween<Node>): void {
    action.target(this).start();
};
Node.prototype.stopAllActions = function (): void {
    Tween.stopAllByTarget(this);
};

export const debug = { setDisplayStats, isDisplayStats };
export const delayTime = (seconds: number) => tween<Node>().delay(seconds);
export const callFunc = (callback: () => void) => tween<Node>().call(callback);
export const scaleTo = (seconds: number, x: number, y = x) => tween<Node>().to(seconds, { scale: new Vec3(x, y, 1) });
export const moveTo = (seconds: number, x: number | Vec2, y = 0) => tween<Node>().to(seconds, {
    position: x instanceof Vec2 ? new Vec3(x.x, x.y, 0) : new Vec3(x, y, 0),
});
export const moveBy = (seconds: number, x: number | Vec2, y = 0) => tween<Node>().by(seconds, {
    position: x instanceof Vec2 ? new Vec3(x.x, x.y, 0) : new Vec3(x, y, 0),
});
export const sequence = (...actions: Array<Tween<Node> | Tween<Node>[]>) =>
    actions.flat().reduce((sequence, action) => sequence.then(action), tween<Node>());

export function makeSpriteFrame(texture: Texture2D, bounds?: Rect): SpriteFrame {
    const frame = new SpriteFrame();
    frame.texture = texture;
    if (bounds) {
        frame.rect = bounds;
        frame.originalSize = bounds.size;
    }
    return frame;
}

export function createUiNode(parent: Node, name?: string): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    return node;
}

let nextAudioId = 0;
let audioHost: Node | undefined;
const playing = new Map<number, AudioSource>();

export const audioEngine = {
    play(clip: AudioClip, loop: boolean, volume: number): number {
        if (!clip) return -1;
        if (!isValid(audioHost)) {
            audioHost = new Node('Audio');
            director.getScene()?.addChild(audioHost);
        }
        const track = new Node();
        audioHost.addChild(track);
        const audio = track.addComponent(AudioSource);
        audio.clip = clip;
        audio.loop = loop;
        audio.volume = volume;
        const id = nextAudioId++;
        playing.set(id, audio);
        if (!loop) track.once(AudioSource.EventType.ENDED, () => this.stop(id));
        audio.play();
        return id;
    },
    stop(id: number): void {
        const audio = playing.get(id);
        if (!audio) return;
        playing.delete(id);
        if (isValid(audio)) {
            audio.stop();
            audio.node.destroy();
        }
    },
    pause(id: number): void { playing.get(id)?.pause(); },
    resume(id: number): void { playing.get(id)?.play(); },
    setVolume(id: number, value: number): void {
        const audio = playing.get(id);
        if (audio) audio.volume = value;
    },
};

director.on(Director.EVENT_BEFORE_SCENE_LAUNCH, () => playing.clear());
