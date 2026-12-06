import { Color, Graphics, Layers, Node } from 'cc';
interface Spark { x: number; y: number; vx: number; vy: number; life: number; age: number; color: Color; size: number; }
export class VictoryFireworks {
    private readonly node = new Node('Victory Fireworks');
    private readonly graphic: Graphics;
    private readonly sparks: Spark[] = [];
    private elapsed = 8;
    private receipt: number | null = null;
    private seed = 1;
    private readonly waves = [0, .48, .95, 1.5, 2.1];
    constructor(parent: Node) { this.node.layer = Layers.Enum.UI_2D; parent.addChild(this.node); this.graphic = this.node.addComponent(Graphics); this.node.active = false; }
    update(dt: number, visible: boolean, receipt: number | null, width: number, height: number): boolean {
        let started = false;
        if (visible && receipt !== null && receipt !== this.receipt) {
            this.receipt = receipt; this.seed = receipt + 179; this.elapsed = 0; this.sparks.length = 0;
            started = true;
        }
        this.node.active = visible && this.elapsed < 5.1;
        if (!this.node.active) return false;
        this.node.setSiblingIndex(-1);
        const before = started ? -.001 : this.elapsed; this.elapsed += Math.min(.1, dt);
        const centers = [[width * .16, height * .77], [width * .84, height * .76], [width * .5, height * .88], [width * .23, height * .72], [width * .77, height * .79]];
        const palette = ['#ffcf66', '#71dff3', '#ffd997', '#f1a3da', '#ade9cb'];
        this.waves.forEach((time, i) => { if (before < time && this.elapsed >= time) this.burst(centers[i][0], centers[i][1], palette[i]); });
        const g = this.graphic; g.clear();
        let count = 0;
        for (const p of this.sparks) {
            p.age += dt; if (p.age >= p.life) continue;
            p.vx *= Math.exp(-dt * .35); p.vy -= 39 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            const opacity = Math.pow(1 - p.age / p.life, 1.25), c = p.color;
            g.moveTo(p.x - p.vx * .085, p.y - p.vy * .085); g.lineTo(p.x, p.y);
            g.lineWidth = 4.2; g.strokeColor = new Color(c.r, c.g, c.b, 235 * opacity); g.stroke();
            g.circle(p.x, p.y, p.size * 2.7); g.fillColor = new Color(c.r, c.g, c.b, 35 * opacity); g.fill();
            g.circle(p.x, p.y, p.size); g.fillColor = new Color(255, 249, 218, 245 * opacity); g.fill();
            this.sparks[count++] = p;
        }
        this.sparks.length = count;
        return started;
    }
    private random(): number { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
    private burst(x: number, y: number, color: string): void {
        for (let i = 0; i < 36; i++) {
            const a = i * Math.PI * 2 / 36 + this.random() * .07, speed = 75 + this.random() * 110;
            this.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: 1.3 + this.random() * .8, color: new Color(i % 6 === 0 ? '#fff1c3' : color), size: 3.5 + this.random() * 2.3 });
        }
    }
}
