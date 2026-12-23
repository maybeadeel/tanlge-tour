import { describe, expect, it } from 'vitest';
import { pickRope, type ScreenRope } from '../src/scene/pick';

const options = { bodyRadius: 5, maxDistance: 27, forgiveness: 6 };
const line = (id: number, free: boolean, z: number, ...at: [number, number][]): ScreenRope =>
  ({ id, free, points: at.flatMap(([x, y]) => [x, y, z]) });

const flat = line(0, false, 1, [0, 100], [200, 100]);
const upright = line(1, true, 4, [100, 0], [100, 200]);

describe('finding the rope under a finger', () => {
  it('finds nothing far away from every rope', () => {
    expect(pickRope([flat, upright], 30, 30, options)).toBeNull();
    expect(pickRope([], 30, 30, options)).toBeNull();
  });

  it('allows a thick finger to land beside a rope', () => {
    expect(pickRope([flat], 50, 126, options)).toBe(0);
    expect(pickRope([flat], 50, 128, options)).toBeNull();
  });

  it('takes the upper rope on a crossing', () => {
    expect(pickRope([flat, upright], 100, 100, options)).toBe(1);
    const lowFree = line(2, true, 1, [0, 100], [200, 100]);
    const highBlocked = line(3, false, 4, [100, 0], [100, 200]);
    expect(pickRope([lowFree, highBlocked], 100, 103, options)).toBe(2);
  });

  it('takes the nearest rope elsewhere', () => {
    expect(pickRope([flat, upright], 40, 104, options)).toBe(0);
    expect(pickRope([flat, upright], 104, 40, options)).toBe(1);
  });

  it('prefers a free rope when both are about as close', () => {
    const free = line(4, true, 1, [0, 120], [200, 120]);
    expect(pickRope([flat, free], 50, 108, options), 'two pixels closer to the blocked rope').toBe(4);
    expect(pickRope([flat, free], 50, 101, options), 'right on the blocked rope').toBe(0);
  });

  it('measures to the line and not only to its points', () => {
    expect(pickRope([line(5, true, 0, [0, 0], [300, 300])], 150, 152, options)).toBe(5);
  });
});
