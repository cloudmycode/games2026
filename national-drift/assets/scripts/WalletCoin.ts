import { Camera, Mesh, MeshRenderer, Material, Node } from 'cc';
import { ModelGeometry } from './VehicleModels';

export interface WalletCoinAnchor { x: number; y: number; size: number; }
const coinLayer = 1 << 10;

export class WalletCoin {
    readonly root = new Node('Wallet Gold Coin');
    private readonly position = new Node('Coin Position');
    private readonly spin = new Node('Coin Spin');
    private readonly camera: Camera;
    private readonly mesh: Mesh;
    private readonly material = new Material();
    private elapsed = 0;

    constructor(parent: Node) {
        parent.addChild(this.root); this.root.addChild(this.position); this.position.addChild(this.spin);
        const modelNode = new Node('Bevelled Gold Coin'); modelNode.layer = coinLayer; this.spin.addChild(modelNode);
        modelNode.setRotationFromEuler(90, 0, 0);
        const m = new ModelGeometry();
        m.revolve([[0, -.22], [.73, -.22], [.83, -.19], [.86, -.15], [.86, .15], [.83, .19], [.73, .22], [0, .22]], '#db9b29');
        for (const side of [-1, 1]) {
            m.disc('#f5c858', [0, side * .225, 0], 1.48, .025);
            const rim: [number, number][] = [[.67, side * .24], [.72, side * .25], [.76, side * .225]];
            m.revolve(side > 0 ? rim.reverse() : rim, '#ffe696');
            const dollar = ['..#..', '.###.', '#.#..', '#.#..', '.###.', '..#.#', '..#.#', '.###.', '..#..'];
            for (let row = 0; row < dollar.length; row++) for (let col = 0; col < dollar[row].length; col++) {
                if (dollar[row][col] === '#') m.box('#fff0b2', [(col - 2) * .12 * side, side * .265, (row - 4) * .12], [.123, .03, .123]);
            }
        }
        for (let i = 0; i < 40; i++) {
            const a = i * Math.PI / 20, b = a + .035;
            m.polygon([[Math.cos(a) * .861, .15, Math.sin(a) * .861], [Math.cos(b) * .861, .15, Math.sin(b) * .861],
                [Math.cos(b) * .861, -.15, Math.sin(b) * .861], [Math.cos(a) * .861, -.15, Math.sin(a) * .861]], i % 2 ? '#f9d775' : '#ba7d22');
        }
        this.mesh = m.mesh(); this.material.initialize({ effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: true } });
        const renderer = modelNode.addComponent(MeshRenderer); renderer.mesh = this.mesh; renderer.setSharedMaterial(this.material, 0);
        const camera = new Node('Wallet Coin Camera'); this.root.addChild(camera); camera.setPosition(0, 0, 12);
        this.camera = camera.addComponent(Camera); this.camera.projection = Camera.ProjectionType.ORTHO;
        this.camera.visibility = coinLayer; this.camera.priority = 12; this.camera.near = .1; this.camera.far = 30;
        this.camera.clearFlags = Camera.ClearFlag.DEPTH_ONLY; this.root.active = false;
    }
    present(anchor: WalletCoinAnchor | null, width: number, height: number): void {
        this.root.active = !!anchor; if (!anchor) return;
        const scale = anchor.size / 1.72; this.camera.orthoHeight = height / (2 * scale);
        this.position.setPosition((anchor.x - width / 2) / scale, (anchor.y - height / 2) / scale, 0);
        this.spin.setRotationFromEuler(0, -20 + this.elapsed * 68, 0);
    }
    update(dt: number): void { if (this.root.active) { this.elapsed = (this.elapsed + Math.min(.1, dt)) % 360; this.spin.setRotationFromEuler(0, -20 + this.elapsed * 68, 0); } }
    destroy(): void { this.root.destroy(); this.mesh.destroy(); this.material.destroy(); }
}
