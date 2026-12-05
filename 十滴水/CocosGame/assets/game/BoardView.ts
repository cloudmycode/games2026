import { Button, Color, Graphics, Label, Mask, Node, Sprite, SpriteFrame } from 'cc';
import { box, color, contain, disc, interact, label, line, picture, place, size, tapHand } from './Art';
import { addPipeArt, drawPipeFlow, PipeArtwork, PipeSprites } from './PipeArt';
import { CELL_COUNT, FlightFrame, gateApproaches, Gates, neighbor, Pipe, pipeOutlets, Pipes, reflect, Segment, SIZE, STEPS } from './Rules';
import type { Point, Rect } from './Responsive';
import { WaterFX } from './WaterFX';

interface Cell {
  node: Node; button: Button; artwork: Node; sprite: Sprite; light: Graphics; text: Label;
  mirror?: Graphics; width: number; height: number; level: number; gate: number; impact: number; press: number; pipe?: PipeVisual;
}

interface TutorialMarker { node: Node; hand: Node; rings: Graphics }
interface PipeVisual extends PipeArtwork {
  node: Node; kind: Pipe['kind']; inlet: Pipe['inlet'];
  angle: number; start: number; goal: number; elapsed: number; flow: number;
}

const LEVEL_SCALE = [.51, .63, .77, .83];
const NUM_Y = [.24, .14, .07, .035];
const GUIDE_CENTER = color('#f6c674');
const GUIDE_TIP = color('#fff3d7');
const PIPE_TURN_TIME = .17;
const PIPE_FLOW_TIME = .24;

export class BoardView {
  readonly node: Node;
  readonly points: Point[];
  readonly pitch: number;
  private cells: Cell[] = [];
  private selection: Graphics;
  private guides: Graphics;
  private guidedBoard?: readonly number[];
  private guidedGates?: Gates;
  private guidedPipes?: Pipes;
  private fx: WaterFX;
  private tutorial?: TutorialMarker;
  private tutorialCell: number | null = null;
  private tutorialTime = 0;
  private t = 0;

  constructor(parent: Node, region: Rect, private art: SpriteFrame[], texture: SpriteFrame, pipeSprites: PipeSprites,
    onCell: (i: number) => void, private pipes: Pipes = {}) {
    const side = region.width;
    this.node = place(parent, 'Board', region.x + side / 2, region.y + side / 2, side, side);
    this.pitch = side * .94 / SIZE;
    const surface = this.node.addComponent(Graphics);
    box(surface, side + 11, side + 11, side * .086, color('#325a50', 44), undefined, 1, 0, -7);
    box(surface, side + 2, side + 2, side * .08, color('#719a8b'), color('#ecfff0', 220), 1.8);
    box(surface, side - 9, side - 9, side * .065, color('#284f49'), color('#9bc2b1'), 1.2);
    const basin = place(this.node, 'Rounded basin', 0, 0, side * .954, side * .954);
    const stencil = basin.addComponent(Mask);
    stencil.type = Mask.Type.GRAPHICS_STENCIL;
    box(basin.getComponent(Graphics)!, side * .954, side * .954, side * .059, color('#ffffff'));
    picture(basin, 'Glazed water surface', texture, 0, 0, side * .954, side * .954);
    const tiles = place(this.node, 'Grid shading').addComponent(Graphics);
    this.points = Array.from({length: CELL_COUNT}, (_, index) => ({x: (index % SIZE - 2) * this.pitch, y: (2 - Math.floor(index / SIZE)) * this.pitch}));
    this.points.forEach(({x, y}) => {
      box(tiles, this.pitch - 3, this.pitch - 3, this.pitch * .13, color('#badfd4', 13), color('#bbedd9', 100), 1.65, x, y);
    });
    this.selection = place(this.node, 'Selection rings').addComponent(Graphics);
    for (let index = 0; index < CELL_COUNT; index++) {
      const p = this.points[index];
      const node = place(this.node, `Cell ${index + 1}`, p.x, p.y, this.pitch, this.pitch);
      const button = interact(node, () => onCell(index), 1);
      const pipe = this.pipes[index];
      const mirror = pipe ? undefined : place(node, 'Deflector').addComponent(Graphics);
      let pipeVisual: PipeVisual | undefined;
      if (pipe) {
        const fitting = place(node, `Pipe ${pipe.kind}`);
        const angle = (2 - pipe.inlet) * 90;
        fitting.angle = angle;
        const art = addPipeArt(fitting, pipeSprites[pipe.kind], pipe.kind, this.pitch);
        pipeVisual = {...art, node: fitting, kind: pipe.kind, inlet: pipe.inlet,
          angle, start: angle, goal: angle, elapsed: PIPE_TURN_TIME, flow: 0};
      }
      const artwork = place(node, 'Water bead');
      const sprite = picture(artwork, 'Water refraction', art[0], 0, 0, 1, 1);
      const light = place(artwork, 'Moving highlights').addComponent(Graphics);
      const text = label(artwork, 'Water level', '', 0, 0, this.pitch * .63, this.pitch * .47, this.pitch * .28, color('#153c35'), true);
      this.cells.push({node, button, artwork, sprite, light, text, mirror, width: 1, height: 1, level: -1, gate: -2, impact: 0, press: 0, pipe: pipeVisual});
      node.on(Node.EventType.TOUCH_START, () => { this.cells[index].press = 1; });
      node.on(Node.EventType.TOUCH_CANCEL, () => { this.cells[index].press = 0; });
      node.on(Node.EventType.TOUCH_END, () => { this.cells[index].press = 0; });
    }
    this.guides = place(this.node, 'Deflector guides').addComponent(Graphics);
    this.fx = new WaterFX(this.node);
  }

  render(board: number[], gates: Gates, pipes: Pipes, highlight: number | null, active: boolean, reduced: boolean): void {
    this.pipes = pipes;
    this.selection.clear();
    if (highlight !== null) {
      const p = this.points[highlight];
      box(this.selection, this.pitch - 4, this.pitch - 4, this.pitch * .14, color('#a7ddbf', 28), color('#f4df9d'), 2, p.x, p.y);
    }
    this.cells.forEach((cell, index) => {
      const level = board[index];
      const gate = gates[index] ?? -1;
      cell.button.interactable = active && (level > 0 || gate >= 0 || !!cell.pipe);
      if (!cell.button.interactable) cell.press = 0;
      if (cell.pipe) {
        const inlet = pipes[index].inlet;
        if (cell.pipe.inlet !== inlet) {
          const turns = (inlet - cell.pipe.inlet + 4) % 4;
          cell.pipe.inlet = inlet;
          cell.pipe.start = cell.pipe.angle;
          cell.pipe.goal -= turns * 90;
          cell.pipe.elapsed = 0;
        }
        if ((reduced || !active) && cell.pipe.elapsed < PIPE_TURN_TIME) this.updatePipeTurn(cell.pipe, PIPE_TURN_TIME);
      } else if (cell.mirror && cell.gate !== gate) {
        cell.gate = gate;
        this.drawGate(cell.mirror, gate);
      }
      if (level === cell.level) return;
      cell.level = level;
      cell.artwork.active = !!level;
      if (!level) return;
      const frame = this.art[level - 1];
      const extent = this.pitch * LEVEL_SCALE[level - 1];
      const [width, height] = contain(frame, extent, extent);
      cell.width = width;
      cell.height = height;
      cell.sprite.spriteFrame = frame;
      size(cell.sprite.node, width, height);
      cell.text.fontSize = Math.round(this.pitch * (level === 1 ? .20 : .25));
      cell.text.lineHeight = cell.text.fontSize + 3;
      cell.text.string = String(level);
      cell.text.node.setPosition(0, -height * NUM_Y[level - 1]);
    });
  }

  private drawGate(g: Graphics, direction: number): void {
    g.clear();
    if (direction < 0) return;
    const radius = this.pitch * .28;
    disc(g, 0, -radius * .12, radius + 2, color('#062923', 156));
    disc(g, 0, 0, radius, color('#28574d'));
    g.lineWidth = Math.max(.8, radius * .064);
    g.strokeColor = color('#b0c7ad');
    g.circle(0, 0, radius);
    g.stroke();
    g.strokeColor = color('#96b8a6', 130);
    g.circle(0, 0, radius * .79);
    g.stroke();
    const half = radius * .96;
    const sign = direction ? -1 : 1;
    line(g, [[-half, -half * sign - 1.8], [half, half * sign - 1.8]], color('#283e29'), radius * .34);
    line(g, [[-half, -half * sign], [half, half * sign]], color('#bb8d55'), radius * .31);
    line(g, [[-half, -half * sign + .9], [half, half * sign + .9]], color('#f6dfaa'), radius * .16);
  }

  private updatePipeTurn(pipe: PipeVisual, dt: number): void {
    pipe.elapsed = Math.min(PIPE_TURN_TIME, pipe.elapsed + dt);
    const t = pipe.elapsed / PIPE_TURN_TIME;
    if (t === 1) {
      pipe.angle = pipe.goal = (2 - pipe.inlet) * 90;
    } else {
      const eased = 1 - (1 - t) ** 3;
      pipe.angle = pipe.start + (pipe.goal - pipe.start) * eased;
    }
    pipe.node.angle = pipe.angle;
  }

  private fadeGuide(index: number, direction: number, length: number): void {
    const {x, y} = this.points[index];
    const [dx, dy] = STEPS[direction];
    const step = Math.max(4, this.pitch * .145);
    const width = Math.max(1.35, this.pitch * .029);
    for (let start = 0; start < length; start += step) {
      const end = Math.min(length, start + step * .53);
      const t = (start + end) / (2 * length);
      const ink = Color.lerp(new Color(), GUIDE_CENTER, GUIDE_TIP, t);
      ink.a = Math.round(248 * (1 - t) ** 1.65);
      if (ink.a) line(this.guides, [[x + dx * start, y - dy * start], [x + dx * end, y - dy * end]], ink, width);
    }
  }

  guideDeflectors(board?: readonly number[], gates?: Gates): void {
    if (this.guidedBoard === board && this.guidedGates === gates && this.guidedPipes === this.pipes) return;
    this.guidedBoard = board;
    this.guidedGates = gates;
    this.guidedPipes = this.pipes;
    this.guides.clear();
    if (!board || !gates) return;
    const reach = (index: number, direction: number) => {
      const next = neighbor(index, direction);
      if (next === null) return .49;
      return next in gates || this.pipes[next] || board[next] ? .72 : 1.04;
    };
    for (const {index, incoming} of gateApproaches(board, gates, this.pipes)) {
      const entry = (incoming + 2) % 4;
      const exit = reflect(gates[index], incoming);
      const length = this.pitch * Math.min(reach(index, entry), reach(index, exit));
      this.fadeGuide(index, entry, length);
      this.fadeGuide(index, exit, length);
    }
  }

  showTutorial(index: number | null, reduced: boolean): void {
    if (this.tutorialCell === index) return;
    this.tutorialCell = index;
    this.tutorialTime = 0;
    if (index === null) {
      if (this.tutorial) this.tutorial.node.active = false;
      return;
    }
    if (!this.tutorial) {
      const node = place(this.node, 'Tap tutorial');
      const rings = node.addComponent(Graphics);
      const hand = place(node, 'Tutorial hand');
      hand.angle = 30;
      tapHand(hand.addComponent(Graphics), this.pitch * .56);
      this.tutorial = {node, hand, rings};
    }
    const {x, y} = this.points[index];
    this.tutorial.node.setPosition(x, y);
    this.tutorial.node.active = true;
    this.drawTutorial(reduced);
  }

  private drawTutorial(reduced: boolean): void {
    const marker = this.tutorial;
    if (!marker || this.tutorialCell === null) return;
    const period = 1.22;
    const phase = this.tutorialTime % period;
    const press = reduced ? 1 : Math.max(0, 1 - Math.abs(phase - .34) / .25) ** 1.35;
    const hover = .12 * (1 - press);
    marker.hand.setPosition(this.pitch * (.035 + hover), -this.pitch * (.035 + hover));
    marker.hand.setScale(1 - press * .08, 1 - press * .08, 1);
    const rings = marker.rings;
    rings.clear();
    rings.lineWidth = Math.max(1.1, this.pitch * .019);
    rings.strokeColor = color('#ffe9a1', Math.round(135 + 55 * press));
    rings.circle(0, 0, this.pitch * .41);
    rings.stroke();
    const ripple = (phase - .34) / .38;
    if (!reduced && ripple >= 0 && ripple < 1) {
      rings.strokeColor = color('#fff5c2', Math.round(185 * (1 - ripple) ** 1.55));
      rings.circle(0, 0, this.pitch * (.15 + .35 * ripple));
      rings.stroke();
    }
  }

  private flightPoint(index: number, other: number): Point {
    const point = this.points[index];
    const pipe = this.cells[index].pipe;
    if (!pipe) return point;
    const dx = Math.sign(this.points[other].x - point.x);
    const dy = Math.sign(point.y - this.points[other].y);
    const side = STEPS.findIndex(([x, y]) => x === dx && y === dy);
    const port = [pipe.inlet, ...pipeOutlets(pipe)].indexOf(side);
    if (port < 0) return point;
    const {x, y} = pipe.mouths[port];
    const angle = pipe.angle * Math.PI / 180;
    const cs = Math.cos(angle), sn = Math.sin(angle);
    return {x: point.x + x * cs - y * sn, y: point.y + x * sn + y * cs};
  }

  launch(rays: Segment[], tick: number, age: number): void {
    for (const [from, to] of rays) this.fx.flight(this.flightPoint(from, to), this.flightPoint(to, from), tick, this.pitch, age);
  }

  impact(frame: FlightFrame): void {
    for (const [, to] of frame.rays) {
      if (this.cells[to].gate >= 0) this.fx.fill(this.points[to], this.pitch * .57);
    }
    for (const index of frame.splits) {
      const pipe = this.cells[index].pipe!;
      pipe.flow = PIPE_FLOW_TIME;
      drawPipeFlow(pipe, this.pitch, 1);
      this.fx.fill(this.points[index], this.pitch * .8);
    }
    for (const index of frame.hits) {
      if (frame.bursts.indexOf(index) >= 0) continue;
      this.cells[index].impact = .26;
      this.fx.fill(this.points[index], this.pitch);
    }
    for (const index of frame.bursts) this.fx.burst(this.points[index], this.pitch);
  }

  update(dt: number, reduced: boolean): void {
    this.t += dt;
    if (!reduced && this.tutorialCell !== null) {
      this.tutorialTime += dt;
      this.drawTutorial(false);
    }
    this.cells.forEach((cell, index) => {
      if (cell.pipe) {
        const pipe = cell.pipe;
        if (pipe.elapsed < PIPE_TURN_TIME) this.updatePipeTurn(pipe, dt);
        if (pipe.flow > 0) {
          pipe.flow = Math.max(0, pipe.flow - dt);
          drawPipeFlow(pipe, this.pitch, pipe.flow / PIPE_FLOW_TIME);
        }
      }
      if (cell.level <= 0) return;
      const phase = (this.t + (index * 1.77) % 3.8) % 3.8;
      const pressure = !reduced && cell.level === 4 && phase > 3 ? Math.sin((phase - 3) * Math.PI * 4.4) * (3.8 - phase) * .085 : 0;
      cell.impact = Math.max(0, cell.impact - dt);
      const bounce = Math.sin(cell.impact / .26 * Math.PI) * .115;
      cell.artwork.setScale(1 + pressure + bounce + .078 * cell.press, 1 - pressure + bounce - .11 * cell.press);
      const g = cell.light;
      g.clear();
      if (reduced) return;
      const wave = Math.sin(this.t * 1.19 + index * .37);
      const w = cell.width, h = cell.height;
      g.fillColor = color('#f7fff5', Math.round(30 + 19 * wave));
      const y = h * ([.07, .19, .20, .26][cell.level - 1] + wave * .026);
      g.ellipse(w * (-.12 + wave * .057), y, w * .16, h * .045);
      g.fill();
      g.fillColor = color('#bdffe7', Math.round(19 + 11 * wave));
      g.ellipse(w * (.13 - wave * .039), -h * .245, w * .21, h * .029);
      g.fill();
    });
    this.fx.update(dt);
  }
}
