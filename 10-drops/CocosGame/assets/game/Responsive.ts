export interface Rect { x: number; y: number; width: number; height: number }
export interface Point { x: number; y: number }

export interface PlayLayout {
  unit: number;
  wide: boolean;
  board: Rect;
  hud: Point;
  tools: Point;
  message: Point;
  bar: number;
}

export function layoutFor(area: Rect): PlayLayout {
  const {x, y, width, height} = area;
  const unit = Math.max(.55, Math.min(1.6, Math.min(width, height) / 420));
  const wide = width / height >= 1.13;
  const bar = y + height - 36 * unit;
  if (wide) {
    const side = Math.min(height - 158 * unit, width * .58, 580 * unit);
    const available = Math.min(width - 36 * unit, side + 264 * unit);
    const left = x + (width - available) / 2;
    const centerY = y + (height - 118 * unit) / 2;
    const centerX = left + side + (available - side) / 2;
    return {unit, wide, board: {x: left, y: centerY - side / 2, width: side, height: side}, bar,
      hud: {x: left + side / 2, y: centerY + side / 2 + 36 * unit}, tools: {x: centerX, y: centerY + side * .12},
      message: {x: centerX, y: centerY - side * .28}};
  }
  const side = Math.min(width - 34 * unit, height - 252 * unit, 470 * unit);
  const centerX = x + width / 2;
  const centerY = y + height / 2 - 17 * unit;
  return {unit, wide, board: {x: centerX - side / 2, y: centerY - side / 2, width: side, height: side}, bar,
    hud: {x: centerX, y: centerY + side / 2 + 65 * unit}, tools: {x: centerX, y: centerY - side / 2 - 75 * unit},
    message: {x: centerX, y: centerY - side / 2 - 29 * unit}};
}

export function safeWithin(width: number, height: number, safe?: Rect): Rect {
  const left = Math.max(0, safe?.x ?? 0);
  const bottom = Math.max(0, safe?.y ?? 0);
  const right = Math.min(width, safe ? safe.x + safe.width : width);
  const top = Math.min(height, safe ? safe.y + safe.height : height);
  if (right - left < width * .45 || top - bottom < height * .45) return {x: -width / 2, y: -height / 2, width, height};
  return {x: left - width / 2, y: bottom - height / 2, width: right - left, height: top - bottom};
}
