import { Camera, MeshRenderer, Node } from 'cc';
import { EffectMesh } from './EffectMesh';
import { Trophy } from './RaceProgression';
import { VehicleModels } from './VehicleModels';

export interface TrophyAnchor {
    x: number;
    y: number;
    trophy: Trophy;
}

const trophyLayer = 1 << 9;
const pixelsPerUnit = 59;
const beamLengths = [1.62, 1.18, 1.45, 1.26, 1.67, 1.20, 1.48, 1.28, 1.58, 1.24];
const beamSections = [
    { distance: 0, width: .01, brightness: .54 },
    { distance: .23, width: .09, brightness: .66 },
    { distance: .50, width: .16, brightness: .57 },
    { distance: .72, width: .19, brightness: .31 },
    { distance: .90, width: .17, brightness: .10 },
    { distance: 1, width: .12, brightness: 0 },
];
const beamCrossSection = [
    { offset: -1, brightness: 0 },
    { offset: -.45, brightness: .32 },
    { offset: 0, brightness: 1 },
    { offset: .45, brightness: .32 },
    { offset: 1, brightness: 0 },
];

export class TrophyShowcase {
    readonly root = new Node('Trophy Showcase');
    private readonly stage = new Node('Trophy Position');
    private readonly tilt = new Node('Trophy Tilt');
    private readonly spin = new Node('Trophy Spin');
    private readonly camera: Camera;
    private readonly renderer: MeshRenderer;
    private readonly beams: EffectMesh;
    private trophy: Trophy | null = null;
    private elapsed = 0;

    constructor(parent: Node, private readonly models: VehicleModels) {
        this.root.active = false;
        parent.addChild(this.root);
        this.root.addChild(this.stage);
        this.stage.addChild(this.tilt);
        this.tilt.addChild(this.spin);
        this.spin.layer = trophyLayer;
        this.tilt.setRotationFromEuler(18, 0, -12);
        this.renderer = this.spin.addComponent(MeshRenderer);
        const beamWidth = beamCrossSection.length;
        this.beams = new EffectMesh(this.stage, 'Trophy Light Rays', beamLengths.length * beamSections.length * beamWidth,
            beamLengths.length * (beamSections.length - 1) * (beamWidth - 1) * 6, '#ffc34d', true, trophyLayer);

        const cameraNode = new Node('Trophy Camera');
        this.root.addChild(cameraNode);
        cameraNode.setPosition(0, 0, 12);
        this.camera = cameraNode.addComponent(Camera);
        this.camera.projection = Camera.ProjectionType.ORTHO;
        this.camera.visibility = trophyLayer;
        this.camera.priority = 11;
        this.camera.near = .1;
        this.camera.far = 30;
        this.camera.clearFlags = Camera.ClearFlag.DEPTH_ONLY;
    }

    present(anchor: TrophyAnchor | null, width: number, height: number): void {
        if (!anchor) {
            this.root.active = false;
            this.elapsed = 0;
            return;
        }
        const changed = this.trophy !== anchor.trophy;
        if (changed) {
            // An existing Cocos model rebuilds its mesh only while enabled.
            if (this.trophy) this.root.active = true;
            this.trophy = anchor.trophy;
            this.models.applyTrophy(this.renderer, anchor.trophy);
            this.elapsed = 0;
        }
        this.camera.orthoHeight = height / (2 * pixelsPerUnit);
        this.stage.setPosition((anchor.x - width / 2) / pixelsPerUnit, (anchor.y - height / 2) / pixelsPerUnit, 0);
        if (changed || !this.root.active) this.animate();
        this.root.active = true;
    }

    update(dt: number): void {
        if (!this.root.active) return;
        this.elapsed = (this.elapsed + Math.min(dt, .1)) % 60;
        this.animate();
    }

    destroy(): void {
        this.root.destroy();
        this.beams.destroy();
    }

    private animate(): void {
        this.spin.setRotationFromEuler(0, 24 + this.elapsed * 42, 0);
        this.beams.begin();
        const rotation = this.elapsed * Math.PI / 3;
        const pointsPerRow = beamCrossSection.length;
        for (const [index, baseLength] of beamLengths.entries()) {
            const phase = index * 2.4;
            const angle = rotation + index * 2 * Math.PI / beamLengths.length + Math.sin(phase) * .12;
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);
            const length = baseLength * (1.02 + .13 * Math.sin(this.elapsed * Math.PI + phase)
                + .08 * Math.sin(this.elapsed * Math.PI / 2 - phase));
            for (const [row, section] of beamSections.entries()) {
                const distance = length * section.distance;
                const start = (index * beamSections.length + row) * pointsPerRow;
                for (const sample of beamCrossSection) {
                    const offset = sample.offset * section.width * 1.24;
                    this.beams.vertex(dx * distance - dy * offset, .83 * (dy * distance + dx * offset),
                        -2.2, section.brightness * sample.brightness);
                }
                if (row === 0) continue;
                const previous = start - pointsPerRow;
                for (let column = 0; column < pointsPerRow - 1; column++) {
                    this.beams.triangle(previous + column, start + column, previous + column + 1);
                    this.beams.triangle(start + column, start + column + 1, previous + column + 1);
                }
            }
        }
        this.beams.flush();
    }
}
