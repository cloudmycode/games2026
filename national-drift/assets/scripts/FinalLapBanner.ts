import { Color, Graphics, Label, Layers, Mask, Node, UIOpacity, UITransform } from 'cc';
import { isChinese, ui } from './Locale';

export const finalLapHold = 1.5;
export const finalLapDuration = 2.05;

/** Screen-space notice. Both masks meet at the exact horizontal text center. */
export class FinalLapBanner {
    private readonly root = new Node('Final Lap Notice');
    private readonly effects: Graphics;
    private readonly halves: { node: Node; label: Label; transform: UITransform }[] = [];
    private readonly opacity: UIOpacity;
    private width = 0;
    private readonly streaks = Array.from({ length: 22 }, (_, i) => ({
        side: i % 2 ? -1 : 1, offset: ((i * 47) % 110) - 55,
        speed: 260 + i * 19, length: 18 + (i * 13) % 68, delay: (i % 6) * .036,
    }));

    constructor(parent: Node) {
        this.root.layer = Layers.Enum.UI_2D; parent.addChild(this.root);
        this.effects = this.root.addComponent(Graphics);
        this.opacity = this.root.addComponent(UIOpacity);
        for (const upper of [true, false]) {
            const node = new Node(upper ? 'Final Lap Upper Slice' : 'Final Lap Lower Slice');
            node.layer = Layers.Enum.UI_2D; this.root.addChild(node);
            const transform = node.addComponent(UITransform);
            transform.setAnchorPoint(.5, upper ? 0 : 1);
            node.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
            const text = new Node('Final Lap Italic Text'); text.layer = Layers.Enum.UI_2D; node.addChild(text);
            const label = text.addComponent(Label);
            label.string = ui('最后一圈', 'FINAL LAP');
            label.fontFamily = typeof document !== 'undefined' ? (isChinese ? 'DriftChineseUI' : 'DriftLatin') : 'Microsoft YaHei';
            label.cacheMode = Label.CacheMode.NONE; label.isBold = true; label.isItalic = true;
            label.horizontalAlign = Label.HorizontalAlign.CENTER; label.verticalAlign = Label.VerticalAlign.CENTER;
            label.color = new Color('#fff3cc'); label.enableOutline = true;
            label.outlineColor = new Color('#15344c'); label.outlineWidth = 2;
            label.enableShadow = true; label.shadowColor = new Color('#09283be0');
            label.shadowOffset.set(4, -4); label.shadowBlur = 0;
            this.halves.push({ node, label, transform });
        }
        this.root.active = false;
    }

    present(elapsed: number | null, width: number, height: number, top: number): void {
        this.root.active = elapsed !== null && elapsed >= 0 && elapsed < finalLapDuration;
        if (!this.root.active || elapsed === null) return;
        this.root.setSiblingIndex(-1);
        if (width !== this.width) {
            this.width = width;
            const size = Math.min(72, Math.max(46, width * .055));
            for (const half of this.halves) {
                half.transform.setContentSize(Math.min(620, width * .60), size * .8);
                half.label.fontSize = size; half.label.lineHeight = size * 1.3;
                half.label.updateRenderData(true);
            }
        }
        const enter = Math.min(1, elapsed / .2), exit = Math.min(1, Math.max(0, (elapsed - finalLapHold) / (finalLapDuration - finalLapHold)));
        const scale = 1 + .18 * Math.pow(1 - enter, 3);
        this.root.setPosition(width / 2 + 70 * Math.pow(1 - enter, 3), top - Math.min(92, height * .14));
        this.root.setScale(scale, scale, 1);
        this.opacity.opacity = Math.round(255 * (1 - Math.pow(exit, 2)));
        const slide = exit * exit * (width * .5 + 350);
        this.halves[0].node.setPosition(-slide, 0);
        this.halves[1].node.setPosition(slide, 0);
        this.drawEffects(elapsed, enter, exit, slide);
    }

    hide(): void { this.root.active = false; }

    private drawEffects(time: number, enter: number, exit: number, slide: number): void {
        const g = this.effects; g.clear();
        const accent = new Color('#ffbc5b'), white = new Color('#e5faff');
        // Compact amber warning marks, with open space around the italic headline.
        const spread = isChinese ? 175 : 185;
        if (exit < .15) for (const side of [-1, 1]) {
            const x = side * (spread + 22 * (1 - enter));
            g.strokeColor = accent; g.lineWidth = 3;
            g.moveTo(x - 7, -17); g.lineTo(x + 6, 18); g.stroke();
            g.moveTo(x + side * 12 - 7, -17); g.lineTo(x + side * 12 + 6, 18); g.stroke();
        }
        for (let i = 0; i < this.streaks.length; i++) {
            const p = this.streaks[i], age = time - p.delay;
            if (age < 0) continue;
            const travel = (age * p.speed) % 500;
            const fade = Math.pow(1 - travel / 500, 1.4) * (exit > 0 ? 1 : .65);
            const x = p.side * (115 + travel) + (exit > 0 ? (p.offset > 0 ? -slide : slide) * .3 : 0);
            const y = p.offset;
            const color = i % 3 ? white : accent; color.a = Math.round(190 * fade);
            g.strokeColor = color; g.lineWidth = i % 4 ? 1.5 : 3;
            g.moveTo(x, y); g.lineTo(x + p.side * p.length, y + 2); g.stroke();
            if (i % 3 === 0) {
                g.fillColor = color; g.rect(x, y - 2, 3, 3); g.fill();
            }
        }
        if (exit > 0) {
            const color = new Color(255, 218, 144, Math.round(220 * (1 - exit)));
            g.strokeColor = color; g.lineWidth = 1.5;
            g.moveTo(-165 - slide, 1); g.lineTo(165 - slide, 1); g.stroke();
            g.moveTo(-165 + slide, -1); g.lineTo(165 + slide, -1); g.stroke();
        }
    }
}
