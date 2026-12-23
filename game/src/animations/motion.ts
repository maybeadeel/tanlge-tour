const query = window.matchMedia('(prefers-reduced-motion: reduce)');
let chosen: boolean | null = null;

/** Lets the player overrule the phone. `null` follows the phone again. */
export function setReducedMotion(value: boolean | null): void {
  chosen = value;
  document.documentElement.classList.toggle('calm', reducedMotion());
}

/** True when the player wants less movement. */
export const reducedMotion = (): boolean => chosen ?? query.matches;
