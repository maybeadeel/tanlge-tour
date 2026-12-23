import { safeArea } from '../ui/dom';
import type { Shot } from './stage';
import { STAMP_MIDDLE_Y } from './stamp';
import { STAMP_HEIGHT, STAMP_WIDTH } from './stampArt';

const stamp = { x: 0, y: STAMP_MIDDLE_Y, width: STAMP_WIDTH, height: STAMP_HEIGHT };

/** The whole stamp between the display at the top and the hint button. */
export function playShot(): Shot {
  const { top, bottom } = safeArea();
  return { ...stamp, depth: 0, tilt: 9, turn: 0, top: top + 110, bottom: bottom + 96, side: 8 };
}

/** The finished picture from the side, so its layers stand out. */
export function endShot(): Shot {
  const { top, bottom } = safeArea();
  const small = window.innerHeight < 640;
  return { ...stamp, depth: 16, tilt: 34, turn: -13, top: top + (small ? 112 : 152), bottom: bottom + (small ? 196 : 250), side: 8 };
}

/** The name of the game above the current stamp, with room for the ticket. */
export function homeShot(): Shot {
  const { top, bottom } = safeArea();
  const small = window.innerHeight < 640;
  return { x: 0, y: 47, width: 172, height: 254, depth: 0, tilt: 12, turn: 0, top: top + 56, bottom: bottom + (small ? 190 : 262), side: 0 };
}
