import { Layers, Node, resources, Sprite, SpriteFrame, Texture2D, Tween, tween, UITransform, UIOpacity } from 'cc';
import { TrackId } from './HarborTrack';

/** Bounded, shared stage backdrops; no per-frame loads or allocations. */
export class TrackBackdrop {
    private readonly root = new Node('Stage Illustration');
    private readonly frames = new Map<TrackId, SpriteFrame>();
    private readonly textures = new Map<TrackId, Texture2D>();
    private readonly requested = new Set<TrackId>();
    private readonly front: Sprite;
    private readonly back: Sprite;
    private readonly frontOpacity: UIOpacity;
    private readonly backOpacity: UIOpacity;
    private selected: TrackId | null = null;
    private shown: TrackId | null = null;
    private width = 0;
    private height = 0;
    private disposed = false;

    constructor(parent: Node) {
        this.root.layer = Layers.Enum.UI_2D; parent.addChild(this.root); this.root.setSiblingIndex(0);
        const layer = (name: string): Sprite => {
            const node = new Node(name); node.layer = Layers.Enum.UI_2D; this.root.addChild(node);
            const sprite = node.addComponent(Sprite); sprite.sizeMode = Sprite.SizeMode.CUSTOM; return sprite;
        };
        this.back = layer('Previous Landscape'); this.front = layer('Selected Landscape');
        this.backOpacity = this.back.node.addComponent(UIOpacity); this.frontOpacity = this.front.node.addComponent(UIOpacity);
        this.root.active = false;
        // Keep the original small backdrops warm. Large expansion illustrations load
        // only when selected, leaving startup bandwidth available for cars and sound.
        for (const id of ['harbor', 'quarry', 'mountain'] as TrackId[]) this.loadArtwork(id);
    }

    present(id: TrackId | null, width: number, height: number): void {
        if (this.disposed) return;
        if (id === null) {
            this.selected = null;
            if (this.root.active) {
                this.stop(); this.root.active = false; this.frontOpacity.opacity = 255;
                this.back.spriteFrame = null; this.backOpacity.opacity = 0;
            }
            return;
        }
        if (width !== this.width || height !== this.height) {
            this.width = width; this.height = height; const scale = Math.max(width / 512, height / 288);
            for (const sprite of [this.front, this.back]) sprite.node.getComponent(UITransform)!.setContentSize(512 * scale, 288 * scale);
        }
        this.root.active = this.frames.has(id); this.selected = id; this.loadArtwork(id);
        if (this.shown !== id && this.frames.has(id)) this.show(id);
    }

    destroy(): void {
        if (this.disposed) return;
        this.disposed = true; this.stop(); this.front.spriteFrame = this.back.spriteFrame = null;
        this.root.destroy(); for (const frame of this.frames.values()) frame.destroy(); this.frames.clear();
        for (const texture of this.textures.values()) texture.decRef(); this.textures.clear(); this.requested.clear();
    }

    private loadArtwork(id: TrackId): void {
        if (this.requested.has(id) || this.disposed) return;
        this.requested.add(id);
        const artwork = id === 'harbor' || id === 'quarry' || id === 'mountain' ? id : id + '-illustration-v1';
        resources.load('track-art/' + artwork + '/texture', Texture2D, (error, texture) => {
            if (error || !texture) return;
            texture.addRef();
            if (this.disposed) { texture.decRef(); return; }
            texture.setFilters(Texture2D.Filter.NEAREST, Texture2D.Filter.NEAREST);
            const frame = new SpriteFrame(); frame.texture = texture; frame.packable = false;
            this.textures.set(id, texture); this.frames.set(id, frame);
            if (this.selected === id) { this.root.active = true; this.show(id); }
        });
    }

    private show(id: TrackId): void {
        this.stop(); this.back.spriteFrame = this.front.spriteFrame; this.backOpacity.opacity = this.back.spriteFrame ? 255 : 0;
        this.front.spriteFrame = this.frames.get(id)!; this.shown = id;
        if (!this.back.spriteFrame) { this.frontOpacity.opacity = 255; return; }
        this.frontOpacity.opacity = 0;
        tween(this.frontOpacity).to(.22, { opacity: 255 }).start();
        tween(this.backOpacity).to(.22, { opacity: 0 }).call(() => { this.back.spriteFrame = null; }).start();
    }

    private stop(): void { Tween.stopAllByTarget(this.frontOpacity); Tween.stopAllByTarget(this.backOpacity); }
}
