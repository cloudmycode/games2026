import { Graphics, Node, SpriteFrame } from 'cc';
import { color, line, picture, place } from './Art';
import { Pipe, pipeOutlets, STEPS } from './Rules';

type Point = [number, number];
type Mouth = {x: number; y: number; axis: Point; across: Point; depth: number; radius: number};

export type PipeSprites = Record<Pipe['kind'], SpriteFrame>;
export interface PipeArtwork { mouths: Mouth[]; glow: Graphics }

const SOURCE_SIZE = 1254;
const SOURCE_PIXELS_PER_TILE = 1490;

// Coordinates on the transparent source images, in inlet / left outlet / right outlet order.
const FITTINGS = {
  T: {joint: [624, 450], mouths: [[614, 1033, 35, 154], [85, 447, 29, 154], [1168, 447, 29, 154]]},
  Y: {joint: [626, 626], mouths: [[627, 1122, 33, 155], [191, 229, 44, 143], [1060, 230, 44, 143]]},
};

function oval(mouth: Mouth, scale = 1): Point[] {
  return Array.from({length: 25}, (_, index) => {
    const t = 2 * Math.PI * index / 24;
    const along = Math.cos(t) * mouth.depth * scale;
    const across = Math.sin(t) * mouth.radius * scale;
    return [
      mouth.x + mouth.axis[0] * along + mouth.across[0] * across,
      mouth.y + mouth.axis[1] * along + mouth.across[1] * across,
    ];
  });
}

export function addPipeArt(parent: Node, frame: SpriteFrame, kind: Pipe['kind'], pitch: number): PipeArtwork {
  const {joint: [x, y], mouths: sourceMouths} = FITTINGS[kind];
  const scale = pitch / SOURCE_PIXELS_PER_TILE;
  const center = SOURCE_SIZE / 2;
  const side = SOURCE_SIZE * scale;
  picture(parent, 'Steel pipe illustration', frame, (center - x) * scale, (y - center) * scale, side, side);

  const inlet = 2;
  const directions = [inlet, ...pipeOutlets({kind, inlet})];
  const mouths = sourceMouths.map(([cx, cy, depth, radius], index): Mouth => {
    const [dx, dy] = STEPS[directions[index]];
    const length = Math.hypot(dx, dy);
    const axis: Point = [dx / length, -dy / length];
    return {x: (cx - x) * scale, y: (y - cy) * scale, axis, across: [-axis[1], axis[0]], depth: depth * scale, radius: radius * scale};
  });
  return {mouths, glow: place(parent, 'Water in the pipe').addComponent(Graphics)};
}

export function drawPipeFlow({glow, mouths}: PipeArtwork, pitch: number, flow: number): void {
  glow.clear();
  if (flow <= 0) return;
  for (const mouth of mouths) {
    const contour = oval(mouth, .82);
    glow.fillColor = color('#63ecdc', Math.round(178 * flow));
    glow.moveTo(...contour[0]);
    for (let i = 1; i < contour.length; i++) glow.lineTo(...contour[i]);
    glow.close();
    glow.fill();
    line(glow, oval(mouth, .93), color('#dbfff5', Math.round(215 * flow)), pitch * .015);
  }
}
