import { Button, Color, Font, Graphics, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';

let fontAsset: Font | null = null;
export function setFont(font: Font): void { fontAsset = font; }

export function color(hex: string, alpha = 255): Color {
  const result = new Color();
  Color.fromHEX(result, hex);
  result.a = alpha;
  return result;
}

export function place(parent: Node, name: string, x = 0, y = 0, width = 0, height = 0): Node {
  const node = new Node(name);
  parent.addChild(node);
  node.layer = parent.layer;
  node.setPosition(x, y);
  node.addComponent(UITransform).setContentSize(width, height);
  return node;
}

export function size(node: Node, width: number, height: number): void {
  node.getComponent(UITransform)!.setContentSize(width, height);
}

export function box(g: Graphics, width: number, height: number, radius: number, fill: Color, stroke?: Color, line = 1, dx = 0, dy = 0): void {
  g.fillColor = fill;
  g.roundRect(dx - width / 2, dy - height / 2, width, height, radius);
  g.fill();
  if (!stroke) return;
  g.strokeColor = stroke;
  g.lineWidth = line;
  g.roundRect(dx - width / 2, dy - height / 2, width, height, radius);
  g.stroke();
}

export function disc(g: Graphics, x: number, y: number, radius: number, fill: Color): void {
  g.fillColor = fill;
  g.circle(x, y, radius);
  g.fill();
}

export function line(g: Graphics, points: readonly [number, number][], ink: Color, width: number): void {
  if (points.length < 2) return;
  g.strokeColor = ink;
  g.lineWidth = width;
  g.lineCap = Graphics.LineCap.ROUND;
  g.lineJoin = Graphics.LineJoin.ROUND;
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  g.stroke();
}

export function label(parent: Node, name: string, string: string, x: number, y: number, width: number, height: number, font: number, ink = color('#20483c'), bold = false): Label {
  const node = place(parent, name, x, y, width, height);
  const text = node.addComponent(Label);
  if (fontAsset) text.font = fontAsset;
  text.string = string;
  text.fontSize = Math.round(font);
  text.lineHeight = Math.round(font * 1.19);
  text.color = ink;
  text.isBold = bold;
  text.horizontalAlign = Label.HorizontalAlign.CENTER;
  text.verticalAlign = Label.VerticalAlign.CENTER;
  text.overflow = Label.Overflow.SHRINK;
  size(node, width, height);
  return text;
}

export function picture(parent: Node, name: string, frame: SpriteFrame, x: number, y: number, width: number, height: number): Sprite {
  const node = place(parent, name, x, y, width, height);
  const sprite = node.addComponent(Sprite);
  sprite.sizeMode = Sprite.SizeMode.CUSTOM;
  sprite.spriteFrame = frame;
  size(node, width, height);
  return sprite;
}

export function contain(frame: SpriteFrame, width: number, height: number): [number, number] {
  const source = frame.originalSize;
  const ratio = Math.min(width / source.width, height / source.height);
  return [source.width * ratio, source.height * ratio];
}

export function cover(frame: SpriteFrame, width: number, height: number): [number, number] {
  const source = frame.originalSize;
  const ratio = Math.max(width / source.width, height / source.height);
  return [source.width * ratio, source.height * ratio];
}

export function interact(node: Node, callback: () => void, scale = .96): Button {
  const button = node.addComponent(Button);
  button.transition = Button.Transition.SCALE;
  button.target = node;
  button.zoomScale = scale;
  button.duration = .09;
  node.on(Button.EventType.CLICK, callback);
  return button;
}

export type Glyph = 'back' | 'retry' | 'gear' | 'hint' | 'guides' | 'play' | 'video' | 'close' | 'sound' | 'vibration' | 'motion' | 'language';

function arc(g: Graphics, x: number, y: number, radius: number, from: number, to: number, ink: Color, width: number): void {
  const points: [number, number][] = [];
  for (let i = 0; i <= 22; i++) {
    const angle = from + (to - from) * i / 22;
    points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
  }
  line(g, points, ink, width);
}

export function glyph(g: Graphics, kind: Glyph, dimension: number, ink = color('#2a5a4b')): void {
  const scale = dimension / 24;
  const stroke = (points: [number, number][]) => line(g, points.map(([x, y]) => [x * scale, y * scale]), ink, 2.1 * scale);
  const circle = (radius: number, x = 0, y = 0) => arc(g, x * scale, y * scale, radius * scale, 0, 2 * Math.PI, ink, 1.65 * scale);
  switch (kind) {
    case 'back': stroke([[3, 7], [-4, 0], [3, -7]]); break;
    case 'retry':
      arc(g, 0, 0, 7.2 * scale, 2.65, -2.07, ink, 1.7 * scale);
      stroke([[-7.5, 6.8], [-7.5, 2], [-2.6, 2]]); break;
    case 'gear':
      circle(7.4); circle(2.8);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        stroke([[Math.cos(a) * 8, Math.sin(a) * 8], [Math.cos(a) * 10, Math.sin(a) * 10]]);
      }
      break;
    case 'guides':
      stroke([[-9, 5], [-7, 5]]); stroke([[-3, 5], [-1, 5]]);
      stroke([[3, 5], [6, 5], [6, 2]]); stroke([[6, -2], [6, -4]]); stroke([[6, -8], [6, -10]]); break;
    case 'hint':
      arc(g, 0, 3 * scale, 5.5 * scale, -.4, 3.54, ink, 1.7 * scale);
      stroke([[-5, 1], [-3, -2], [-3, -4], [3, -4], [3, -2], [5, 1]]);
      stroke([[-3, -7], [3, -7]]); stroke([[-1.5, -9], [1.5, -9]]); break;
    case 'play':
      g.fillColor = ink; g.moveTo(-4 * scale, 7 * scale); g.lineTo(7 * scale, 0);
      g.lineTo(-4 * scale, -7 * scale); g.close(); g.fill(); break;
    case 'video':
      g.strokeColor = ink; g.lineWidth = 2.1 * scale;
      g.roundRect(-10 * scale, -6 * scale, 13 * scale, 12 * scale, 2.5 * scale); g.stroke();
      stroke([[3, 2], [9, 5.5], [9, -5.5], [3, -2]]); break;
    case 'close': stroke([[-5, -5], [5, 5]]); stroke([[-5, 5], [5, -5]]); break;
    case 'sound':
      stroke([[-9, -2.5], [-5, -2.5], [0, -6], [0, 6], [-5, 2.5], [-9, 2.5], [-9, -2.5]]);
      arc(g, 0, 0, 5 * scale, -.72, .72, ink, 1.5 * scale);
      arc(g, 0, 0, 8.5 * scale, -.7, .7, ink, 1.5 * scale); break;
    case 'vibration':
      stroke([[-3.6, -8], [3.6, -8], [3.6, 8], [-3.6, 8], [-3.6, -8]]);
      stroke([[-7, -5], [-7, 5]]); stroke([[7, -5], [7, 5]]); break;
    case 'motion':
      stroke([[-10, 0], [-7, 0], [-3, 6], [3, -6], [7, 0], [10, 0]]); break;
    case 'language':
      circle(8); stroke([[-7.5, 0], [7.5, 0]]);
      g.strokeColor = ink; g.lineWidth = 1.6 * scale; g.ellipse(0, 0, 3.7 * scale, 8 * scale); g.stroke(); break;
  }
}

export function tapHand(g: Graphics, height: number): void {
  const u = height / 34;
  const outline = (offset: number) => {
    const y = (value: number) => (value - offset) * u;
    g.moveTo(-2.8 * u, y(-4));
    g.quadraticCurveTo(-2.8 * u, y(0), .2 * u, y(0));
    g.quadraticCurveTo(3.4 * u, y(0), 3.4 * u, y(-4));
    g.lineTo(3.4 * u, y(-14));
    g.quadraticCurveTo(6.3 * u, y(-10.8), 8.5 * u, y(-15.2));
    g.quadraticCurveTo(11.5 * u, y(-14.7), 12 * u, y(-18));
    g.quadraticCurveTo(15.9 * u, y(-18), 15.9 * u, y(-22));
    g.quadraticCurveTo(15.8 * u, y(-31.7), 11 * u, y(-33.4));
    g.lineTo(2 * u, y(-33.4));
    g.quadraticCurveTo(-1.1 * u, y(-31.6), -3.4 * u, y(-27.9));
    g.lineTo(-9.2 * u, y(-21));
    g.quadraticCurveTo(-11.6 * u, y(-18.3), -9.6 * u, y(-16.2));
    g.quadraticCurveTo(-7.7 * u, y(-14.3), -5.5 * u, y(-16.7));
    g.lineTo(-2.8 * u, y(-19.4));
    g.close();
  };
  g.fillColor = color('#102f28', 128);
  outline(2.2); g.fill();
  g.fillColor = color('#fff4d6');
  outline(0); g.fill();
  g.strokeColor = color('#31564a');
  g.lineJoin = Graphics.LineJoin.ROUND;
  g.lineWidth = Math.max(1.35, 1.7 * u);
  outline(0); g.stroke();
}

export function levelLock(g: Graphics, extent: number): void {
  const n = extent;
  const r = n * .253;
  const stem = n * .085;
  line(g, [[-r, -n * .17], [-r, stem]], color('#52796a'), n * .117);
  line(g, [[r, stem], [r, -n * .17]], color('#52796a'), n * .117);
  arc(g, 0, stem, r, 0, Math.PI, color('#52796a'), n * .117);
  arc(g, 0, stem + n * .017, r, .36, 2.74, color('#a4c4b4'), n * .055);
  box(g, n * .78, n * .48, n * .133, color('#52796a'), undefined, 1, 0, -n * .254);
  box(g, n * .74, n * .44, n * .113, color('#709a89'), color('#c5dcd0'), n * .044, 0, -n * .206);
  line(g, [[0, -n * .20], [0, -n * .285]], color('#e9f5ed'), n * .055);
  disc(g, 0, -n * .20, n * .060, color('#e9f5ed'));
}

export function star(g: Graphics, x: number, y: number, radius: number, earned: boolean): void {
  g.fillColor = color(earned ? '#dfaa4c' : '#cdd4d1');
  g.moveTo(x, y + radius);
  for (let i = 1; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const length = radius * (i % 2 ? .46 : 1);
    g.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
  }
  g.close();
  g.fill();
}
