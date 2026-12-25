/** A little swing before the jump. */
const WINDUP = 'cubic-bezier(.36, -.28, .8, .6)';
/** Everything that is still on the screen, but on its way out. */
const leaving = new Map<HTMLElement, Animation[]>();

/** False for whatever is hidden or just leaves. */
export const isThere = (element: HTMLElement): boolean => !element.hidden && !leaving.has(element);

/**
 * Lets an element leave with a movement and hides it afterwards. Its parts may go different ways, each from
 * where it is now. The browser moves them by itself, so they stay smooth while the next screen is being built.
 */
export function sendOff(element: HTMLElement, duration: number, ...ways: [part: Element, property: 'opacity' | 'transform', to: string][]): void {
  if (!isThere(element)) return;
  const animations = ways.map(([part, property, to]) =>
    part.animate({ [property]: [getComputedStyle(part)[property], to] }, { duration, easing: WINDUP, fill: 'forwards' }));
  animations[0].onfinish = () => {
    stay(element);
    element.hidden = true;
  };
  leaving.set(element, animations);
}

export const fadeOut = (element: HTMLElement): void => sendOff(element, 190, [element, 'opacity', '0']);

/** Shows an element, even if it is just leaving. Returns true when it was there all the time. */
export function bringBack(element: HTMLElement): boolean {
  const wasThere = isThere(element);
  stay(element);
  element.hidden = false;
  return wasThere;
}

function stay(element: HTMLElement): void {
  leaving.get(element)?.forEach((animation) => animation.cancel());
  leaving.delete(element);
}

/** More parts than fit on a screen do not have to come in. */
const MOST = 26;

/** Answers a finger like rubber. `scale` is a property of its own, so it never fights with a transform. */
export function squash(element: Element): void {
  element.animate({ scale: [1, 0.87, 1.1, 0.97, 1] }, { duration: 420, easing: 'ease-out' });
}

/** Something has just changed: it jumps up for a moment. */
export function pop(element: Element): void {
  element.animate({ scale: [1, 1.36, 0.93, 1.05, 1], rotate: ['0deg', '-6deg', '3deg', '0deg', '0deg'] }, { duration: 480, easing: 'ease-out' });
}

/** The parts of a page spring in, one after the other. Times are milliseconds. */
export function comeIn(parts: Iterable<Element>, delay = 0, step = 32): void {
  [...parts].slice(0, MOST).forEach((part, i) => part.animate([
    { opacity: 0, translate: '0 44px', scale: 0.78 },
    { opacity: 1, translate: '0 -6px', scale: 1.05, offset: 0.6 },
    { opacity: 1, translate: '0 0', scale: 1 },
  ], { duration: 440, delay: delay + i * step, easing: 'cubic-bezier(.25, .7, .35, 1)', fill: 'backwards' }));
}

/** Plays the way out of an element and then takes it off the page. */
export function removeWith(element: HTMLElement, frames: Keyframe[], duration: number): void {
  element.animate(frames, { duration, easing: 'ease-in', fill: 'forwards' }).onfinish = () => element.remove();
}
