import { PICTURE_HEIGHT, PICTURE_WIDTH } from '../core/picture';
import type { Tangle } from '../core/tangle';

const ROPE_RADIUS = 1.4;
const BALL_RADIUS = 2.55;

/** How thick ropes and their balls are, in picture units. Both numbers are half of the width. */
export interface Girth {
  rope: number;
  ball: number;
}

/** 1 is the thinnest rope that is still easy to see. The balls may grow a little less than the ropes. */
export const girthOf = (rope: number, ball = rope): Girth => ({ rope: ROPE_RADIUS * rope, ball: BALL_RADIUS * ball });

const HUMP_FLAT = 1.4;
const HUMP_REACH = 6.5;
const SMOOTHING = 5;

/** A rope in 3D: x, y, z for every point. The middle of the picture is 0, 0 and z is up. */
export interface RopeShape {
  id: number;
  color: Tangle['ropes'][number]['color'];
  points: Float32Array;
  count: number;
  length: number;
}

/**
 * Lays the ropes on the board from the bottom of the pile to the top.
 * Each rope rises just enough to pass over everything that is already there.
 */
export function stackRopes({ ropes, order }: Pick<Tangle, 'ropes' | 'order'>, { rope: radius, ball }: Girth): RopeShape[] {
  const cellSize = radius * 2 + 0.01;
  const laid = new Map<string, number[]>();
  const shapes: RopeShape[] = [];

  /** Lowest centre height at which a round thing clears the ropes below this place. */
  const restingHeight = (x: number, y: number, lift: number, reach: number): number => {
    let height = 0;
    const cells = Math.ceil(reach / cellSize);
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    for (let i = cx - cells; i <= cx + cells; i++) {
      for (let j = cy - cells; j <= cy + cells; j++) {
        const here = laid.get(`${i},${j}`);
        if (!here) continue;
        for (let k = 0; k < here.length; k += 3) {
          const side = Math.hypot(here[k] - x, here[k + 1] - y) / reach;
          if (side < 1) height = Math.max(height, here[k + 2] + lift * Math.sqrt(1 - side * side));
        }
      }
    }
    return height;
  };

  for (const id of order) {
    const { points: flat, color } = ropes[id];
    const count = flat.length;
    const points = new Float32Array(count * 3);
    const along = new Float32Array(count);
    const wanted = new Float32Array(count);
    flat.forEach(([x, y], i) => {
      points[i * 3] = x - PICTURE_WIDTH / 2;
      points[i * 3 + 1] = PICTURE_HEIGHT / 2 - y;
      if (i > 0) along[i] = along[i - 1] + Math.hypot(x - flat[i - 1][0], y - flat[i - 1][1]);
      wanted[i] = Math.max(radius, restingHeight(points[i * 3], points[i * 3 + 1], radius * 2, radius * 2));
    });
    // The ends carry a ball, which is thicker than the rope and may rest on another rope.
    for (const end of [0, count - 1]) {
      const on = restingHeight(points[end * 3], points[end * 3 + 1], radius + ball * 0.5, radius + ball * 0.4);
      wanted[end] = Math.max(ball, wanted[end], on);
    }
    const heights = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let height = radius;
      for (let j = i; j >= 0 && along[i] - along[j] < HUMP_REACH; j--) height = Math.max(height, blend(along[i] - along[j], wanted[j]));
      for (let j = i + 1; j < count && along[j] - along[i] < HUMP_REACH; j++) height = Math.max(height, blend(along[j] - along[i], wanted[j]));
      heights[i] = height;
    }
    smooth(heights, wanted);
    for (let i = 0; i < count; i++) {
      points[i * 3 + 2] = heights[i];
      const key = `${Math.floor(points[i * 3] / cellSize)},${Math.floor(points[i * 3 + 1] / cellSize)}`;
      const here = laid.get(key) ?? [];
      here.push(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
      laid.set(key, here);
    }
    shapes[id] = { id, color, points, count, length: along[count - 1] };
  }
  return shapes;

  function blend(away: number, height: number): number {
    const t = Math.min(1, Math.max(0, (HUMP_REACH - away) / (HUMP_REACH - HUMP_FLAT)));
    return radius + (height - radius) * t * t * (3 - 2 * t);
  }
}

/** Takes the kinks out of a rope without pushing it into what lies below. The light shows every kink. */
function smooth(heights: Float32Array, wanted: Float32Array): void {
  for (let round = 0; round < SMOOTHING; round++) {
    let before = heights[0];
    for (let i = 1; i < heights.length - 1; i++) {
      const here = heights[i];
      heights[i] = Math.max(wanted[i] - 0.12, (before + here * 2 + heights[i + 1]) / 4);
      before = here;
    }
  }
}
