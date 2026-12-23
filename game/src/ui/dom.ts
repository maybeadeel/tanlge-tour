/** An element of index.html. A missing one is a programming mistake, so it fails loudly. */
export function byId<T extends Element = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no #${id}`);
  return element as unknown as T;
}

export const icon = (name: string): string => `<svg aria-hidden="true"><use href="#i-${name}" /></svg>`;

/**
 * Runs when an element is tapped. The finger must have come down on it, so a tap that was
 * meant for the board never presses a button that has just appeared under the finger.
 */
export function onPress(element: Element, run: () => void): void {
  let pressed = false;
  element.addEventListener('pointerdown', () => {
    pressed = true;
  });
  element.addEventListener('click', (event) => {
    // Keyboards and screen readers click without a finger.
    const isMeant = pressed || (event as MouseEvent).detail === 0;
    pressed = false;
    if (isMeant) run();
  });
}

export const onTap = (id: string, run: () => void): void => onPress(byId(id), run);

/** Waits until the browser has drawn once more. Hidden pages do not draw, so a timer helps out. */
export const nextFrame = (): Promise<void> => new Promise((resolve) => {
  const timer = setTimeout(done, 100);
  const frame = requestAnimationFrame(() => setTimeout(done, 0));
  function done(): void {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    resolve();
  }
});

const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--top) 0 var(--bottom)';

/** Pixels that notches and gesture bars take away. */
export function safeArea(): { top: number; bottom: number } {
  if (!probe.isConnected) document.body.append(probe);
  const { paddingTop, paddingBottom } = getComputedStyle(probe);
  return { top: parseFloat(paddingTop) || 0, bottom: parseFloat(paddingBottom) || 0 };
}
