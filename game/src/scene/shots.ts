import { homeArea, safeArea } from '../ui/dom';
import type { Shot } from './stage';
import { LOGO_HEIGHT, LOGO_MIDDLE_Y, LOGO_TOP, LOGO_WIDTH } from './logo';
import { STAMP_HEIGHT, STAMP_MIDDLE_Y, STAMP_WIDTH } from './stampArt';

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

/** The current stamp and the name of the game above it. The rest of the table stays empty. */
export function homeShot(): Shot {
  const { top, bottom } = homeArea();
  const low = STAMP_MIDDLE_Y - STAMP_HEIGHT / 2;
  return { ...stamp, y: (LOGO_TOP + low) / 2, height: LOGO_TOP - low, depth: 0, tilt: 9, turn: 0, top, bottom, side: 28 };
}

/** Only the name of the game, a little above the middle of the screen. */
export function nameShot(): Shot {
  const side = Math.max(window.innerWidth * 0.075, (window.innerWidth - 480) / 2);
  return { x: 0, y: LOGO_MIDDLE_Y, width: LOGO_WIDTH, height: LOGO_HEIGHT, depth: 0, tilt: 9, turn: 0, top: 0, bottom: 64, side };
}
