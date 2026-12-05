import { clamp01, instantiate, lerp, Node, Prefab } from 'cc';
import FeedbackArtwork from './FeedbackArtwork';
import PathStar from './PathStar';
import { GuideAdjustment, MARBLE_ENTRY_INDEX } from './TrackPosition';

const SPEED = 1125;
const PARTICLE_SPACING = 18;
const TAIL = [
    { size: 51, opacity: 1 },
    { size: 35, opacity: 0.92 },
    { size: 31, opacity: 0.82 },
    { size: 29, opacity: 0.70 },
    { size: 24, opacity: 0.58 },
    { size: 20, opacity: 0.47 },
    { size: 17, opacity: 0.38 },
    { size: 14, opacity: 0.29 },
    { size: 11, opacity: 0.22 },
    { size: 9, opacity: 0.15 },
];

function smooth(t: number): number {
    const u = clamp01(t);
    return u * u * (3 - 2 * u);
}

export default class PathLine {
    private readonly stars: PathStar[];
    private cursor = MARBLE_ENTRY_INDEX + 32;

    constructor(
        prefab: Prefab,
        container: Node,
        private readonly route: readonly number[][],
        private readonly depthChange: number,
        initialDepth: number,
        private readonly crossingDepth: number,
        private readonly adjustments: readonly GuideAdjustment[] = [],
    ) {
        this.stars = TAIL.map(({ size }, index) => {
            const node = instantiate(prefab);
            node.name = index === 0 ? 'Track guide head' : 'Track guide trail';
            const star = node.getComponent(PathStar);
            star.configure(index === 0 ? FeedbackArtwork.guideHead : FeedbackArtwork.guideTrail, size);
            container.addChild(node);
            node.zIndex = initialDepth;
            return star;
        });
        this.update(0);
    }

    // Returns true once the tail has reached the end of the track.
    update(dt: number): boolean {
        this.cursor += Math.min(dt, 0.05) * SPEED;
        const last = this.route.length - 1;
        if (this.cursor - (TAIL.length - 1) * PARTICLE_SPACING >= last) {
            this.stars.forEach(star => star.node.destroy());
            return true;
        }
        for (let index = this.stars.length - 1; index >= 0; index--) {
            const star = this.stars[index];
            const step = this.cursor - index * PARTICLE_SPACING;
            star.node.active = step >= MARBLE_ENTRY_INDEX && step < last;
            if (!star.node.active) continue;

            const floor = Math.floor(step);
            const a = this.route[floor];
            const b = this.route[floor + 1];
            const before = this.route[Math.max(0, floor - 2)];
            const after = this.route[Math.min(last, floor + 3)];
            const angle = Math.atan2(after[1] - before[1], after[0] - before[0]);
            const lateral = this.lateralOffset(step);
            const opacity = TAIL[index].opacity * smooth((step - MARBLE_ENTRY_INDEX) / 19) * smooth((last - step) / 25);
            star.place(lerp(a[0], b[0], step - floor) - Math.sin(angle) * lateral,
                lerp(a[1], b[1], step - floor) + Math.cos(angle) * lateral, angle * 180 / Math.PI, opacity);
            if (this.depthChange > 0 && step >= this.depthChange && star.node.zIndex !== this.crossingDepth) {
                star.node.zIndex = this.crossingDepth;
            }
        }
        return false;
    }

    private lateralOffset(step: number): number {
        for (const [start, from, to, end, offset] of this.adjustments) {
            if (step >= start && step <= end) {
                return offset * smooth((step - start) / (from - start)) * smooth((end - step) / (end - to));
            }
        }
        return 0;
    }
}
