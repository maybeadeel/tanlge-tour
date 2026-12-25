import { describe, expect, it } from 'vitest';
import type { Point } from '../src/core/geometry';
import { roomBetween } from '../src/core/room';
import type { Tangle } from '../src/core/tangle';

const straight = (id: number, y: number): Tangle['ropes'][number] =>
  ({ id, color: 'red', points: Array.from({ length: 41 }, (_, i): Point => [10 + i, y]) }) as Tangle['ropes'][number];
const boardWith = (...ropes: Tangle['ropes'][number][]) => ({ ropes, contacts: [] }) as unknown as Tangle;

describe('room between ropes', () => {
  it('measures the closest pair', () => {
    expect(roomBetween(boardWith(straight(0, 20), straight(1, 22.5), straight(2, 60)))).toBeCloseTo(2.5, 1);
  });

  it('does not take a crossing for a narrow place', () => {
    const across = { id: 1, color: 'blue', points: Array.from({ length: 41 }, (_, i): Point => [30, i]) } as Tangle['ropes'][number];
    const crossing = { ...boardWith(straight(0, 20), across), contacts: [{ upper: 1, lower: 0, at: [30, 20], kind: 'cross' }] } as unknown as Tangle;
    expect(roomBetween(crossing)).toBe(4);
  });

  it('does not look further than it has to', () => {
    expect(roomBetween(boardWith(straight(0, 20), straight(1, 60)))).toBe(4);
  });
});
