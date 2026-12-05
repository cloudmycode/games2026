export const SIZE = 5;
export const CELL_COUNT = SIZE * SIZE;
const CARDINALS = [0, 1, 2, 3] as const;
export const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const;
const REFLECT = [[1, 0, 3, 2], [3, 2, 1, 0]] as const;

export type Orientation = 0 | 1;
export type Gates = Record<number, Orientation>;
export type PipeInlet = typeof CARDINALS[number];
export interface Pipe { kind: 'T' | 'Y'; inlet: PipeInlet }
export type Pipes = Readonly<Record<number, Pipe>>;
export type PipeTurns = Record<number, PipeInlet>;
export type Segment = [from: number, to: number];
export interface Move { target: number; gates: Gates; pipes?: PipeTurns }
export interface PresetMove extends Move { board: string; left: number }
export interface Level {
  id: number;
  name: string;
  budget: number;
  drops: Array<[number, number]>;
  gates: Gates;
  pipes?: Pipes;
  hints: PresetMove[];
}
export interface FlightFrame {
  board: number[];
  rays: Segment[];
  hits: number[];
  bursts: number[];
  splits: number[];
}
export interface Shot {
  board: number[];
  frames: FlightFrame[];
  exploded: number;
  firstTracks: Segment[];
}

interface Ray { index: number; direction: number; first: boolean; visited: Set<number> }

export function boardFor(level: Level): number[] {
  const board = Array<number>(CELL_COUNT).fill(0);
  for (const [index, water] of level.drops) board[index] = water;
  return board;
}

export function neighbor(index: number, direction: number): number | null {
  const [dx, dy] = STEPS[direction];
  const x = index % SIZE + dx;
  const y = Math.floor(index / SIZE) + dy;
  return x >= 0 && x < SIZE && y >= 0 && y < SIZE ? y * SIZE + x : null;
}

export function reflect(orientation: Orientation, incoming: number): number {
  return REFLECT[orientation][incoming];
}

export function pipeOutlets({kind, inlet}: Pipe): [number, number] {
  return kind === 'T' ? [(inlet + 1) % 4, (inlet + 3) % 4] : [4 + (inlet + 1) % 4, 4 + (inlet + 2) % 4];
}

export function turnPipe(inlet: PipeInlet, steps = 1): PipeInlet {
  return CARDINALS[(inlet + steps) % 4];
}

export function orientPipes(pipes: Pipes = {}, turns?: PipeTurns): Pipes {
  if (!turns) return pipes;
  const result = {...pipes};
  for (const key of Object.keys(turns)) {
    const index = Number(key);
    if (result[index]) result[index] = {...result[index], inlet: turns[index]};
  }
  return result;
}

export function simulate(board: readonly number[], gates: Gates, target: number, trace = true, pipes: Pipes = {}): Shot {
  const next = [...board];
  const frames: FlightFrame[] = [];
  const firstTracks: Segment[] = [];
  const fired = new Set<number>();
  let exploded = 0;
  const emit = (index: number, first = false): Ray[] => CARDINALS.map(direction => ({index, direction, first, visited: new Set<number>()}));
  const addWater = (index: number, amount: number): boolean => {
    next[index] += amount;
    if (next[index] <= 4) return false;
    next[index] = 0;
    exploded++;
    return true;
  };

  if (!next[target]) return {board: next, frames, exploded, firstTracks};
  const firstBurst = addWater(target, 1);
  if (trace) frames.push({board: [...next], rays: [], hits: [target], bursts: firstBurst ? [target] : [], splits: []});
  let rays = firstBurst ? emit(target, true) : [];
  while (rays.length) {
    const following: Ray[] = [];
    const tracks: Segment[] = [];
    const incoming = new Map<number, number>();
    const bursts: number[] = [];
    const splits: number[] = [];
    for (const ray of rays) {
      const index = neighbor(ray.index, ray.direction);
      if (index === null) continue;
      const visit = index * STEPS.length + ray.direction;
      if (ray.visited.has(visit)) continue;
      ray.visited.add(visit);
      if (trace) {
        const segment: Segment = [ray.index, index];
        tracks.push(segment);
        if (ray.first) firstTracks.push(segment);
      }
      const pipe = pipes[index];
      if (pipe) {
        if (ray.direction !== (pipe.inlet + 2) % 4 || fired.has(index)) continue;
        fired.add(index);
        if (trace) splits.push(index);
        for (const direction of pipeOutlets(pipe)) {
          following.push({...ray, index, direction, visited: new Set(ray.visited)});
        }
      } else if (index in gates) {
        if (ray.direction < CARDINALS.length) {
          following.push({...ray, index, direction: reflect(gates[index], ray.direction)});
        }
      } else if (next[index]) {
        incoming.set(index, (incoming.get(index) || 0) + 1);
      } else {
        following.push({...ray, index});
      }
    }
    for (const [index, amount] of incoming) {
      if (!addWater(index, amount)) continue;
      bursts.push(index);
      following.push(...emit(index));
    }
    if (trace && tracks.length) frames.push({board: [...next], rays: tracks, hits: Array.from(incoming.keys()), bursts, splits});
    rays = following;
  }
  return {board: next, frames, exploded, firstTracks};
}

function gateArrangements(gates: Gates): Gates[] {
  const positions = Object.keys(gates).map(Number);
  return Array.from({length: 2 ** positions.length}, (_, mask) => {
    const result = {...gates};
    positions.forEach((position, offset) => { result[position] = (gates[position] ^ ((mask >> offset) & 1)) as Orientation; });
    return result;
  });
}

function pipeArrangements(pipes: Pipes): {pipes: Pipes; turns: PipeTurns}[] {
  const cells = Object.keys(pipes).map(Number);
  return Array.from({length: 4 ** cells.length}, (_, mask) => {
    const turns: PipeTurns = {};
    cells.forEach((cell, offset) => { turns[cell] = turnPipe(pipes[cell].inlet, (mask >> (2 * offset)) & 3); });
    return {pipes: orientPipes(pipes, turns), turns};
  });
}

// Yield after a bounded number of simulations, including when one board has many layouts.
export function* seekMove(board: number[], gates: Gates, water: number, pipes: Pipes = {}, rotatePipes = true): Generator<void, Move | null> {
  if (!water) return null;
  const gateOptions = gateArrangements(gates);
  const pipeOptions = rotatePipes ? pipeArrangements(pipes) : [{pipes, turns: {}}];
  const layouts: {gates: Gates; pipes: Pipes; turns: PipeTurns}[] = [];
  for (const gates of gateOptions) {
    for (const option of pipeOptions) layouts.push({gates, ...option});
  }
  const queue: Array<{board: number[]; water: number; first: Move | null}> = [{board, water, first: null}];
  const seen = new Set([board.join('')]);
  let examined = 0;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const state = queue[cursor];
    for (let layout = 0; layout < layouts.length; layout++) {
      const arrangement = layouts[layout];
      for (let target = 0; target < CELL_COUNT; target++) {
        const charge = state.board[target];
        if (!charge || (charge < 4 && (layout !== 0 || state.water === 1))) continue;
        if (++examined % 256 === 0) yield;
        const after = simulate(state.board, arrangement.gates, target, false, arrangement.pipes).board;
        const first = state.first || {target, gates: arrangement.gates, pipes: arrangement.turns};
        if (!after.some(Boolean)) return first;
        if (state.water === 1) continue;
        const key = after.join('');
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({board: after, water: state.water - 1, first});
      }
    }
  }
  return null;
}

export function canRescue(board: number[], gates: Gates, pipes?: Pipes): boolean {
  const search = seekMove(board, gates, 1, pipes);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value !== null;
}

export function gateApproaches(board: readonly number[], gates: Gates, pipes?: Pipes): {index: number; incoming: number}[] {
  const positions = Object.keys(gates).map(Number);
  if (!positions.length) return [];
  const hits = new Map<number, Set<number>>();
  board.forEach((level, target) => {
    if (level !== 4) return;
    for (const [from, to] of simulate(board, gates, target, true, pipes).firstTracks) {
      if (!(to in gates)) continue;
      const direction = CARDINALS.find(side => neighbor(from, side) === to);
      if (direction === undefined) continue;
      const sides = hits.get(to) ?? new Set<number>();
      sides.add(direction);
      hits.set(to, sides);
    }
  });
  const order = [1, 2, 3, 0];
  return positions.map(index => {
    const sides = hits.get(index);
    const hasEntry = (direction: number) => neighbor(index, (direction + 2) % 4) !== null;
    const incoming = order.find(direction => sides?.has(direction))
      ?? order.find(direction => hasEntry(direction) && neighbor(index, reflect(gates[index], direction)) !== null)
      ?? order.find(hasEntry) ?? 1;
    return {index, incoming};
  });
}

export function starsFor(hinted: boolean, rescued: boolean): 1 | 2 | 3 {
  return rescued ? 1 : hinted ? 2 : 3;
}
