import type { RopeColor } from '../core/picture';

/** Neighbours in a level never share a colour, and shadows show what lies on top without any colour. */
export const ROPE_COLORS: Record<RopeColor, number> = {
  red: 0xf0343f,
  orange: 0xff8418,
  yellow: 0xffbe0b,
  green: 0x23a94f,
  teal: 0x10b3a6,
  sky: 0x2aa8f2,
  blue: 0x2a56e0,
  purple: 0x8a45e6,
  pink: 0xff5fa8,
  brown: 0x8c4b2f,
};
