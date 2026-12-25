import { squash } from '../animations/motion';

/** An element of index.html. A missing one is a programming mistake, so it fails loudly. */
export function byId<T extends Element = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no #${id}`);
  return element as unknown as T;
}

export const icon = (name: string): string => `<svg aria-hidden="true"><use href="#i-${name}" /></svg>`;

/**
 * Runs when an element is tapped, and lets it bounce. The finger must have come down on it, so a tap that was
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
    if (!isMeant) return;
    squash(element);
    run();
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

/** Waits until the pictures follow each other smoothly again after hard work, but never for long. */
export async function calmFrames(patience = 1500): Promise<void> {
  const start = performance.now();
  let last = start;
  for (let smooth = 0; smooth < 4 && last - start < patience;) {
    await nextFrame();
    const now = performance.now();
    smooth = now - last < 45 ? smooth + 1 : 0;
    last = now;
  }
}

/** Lets the style sheet do the sums, so each length is written down only once. */
function measure(top: string, bottom: string): () => { top: number; bottom: number } {
  const probe = document.createElement('div');
  probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;padding:${top} 0 ${bottom}`;
  return () => {
    if (!probe.isConnected) document.body.append(probe);
    const { paddingTop, paddingBottom } = getComputedStyle(probe);
    return { top: parseFloat(paddingTop) || 0, bottom: parseFloat(paddingBottom) || 0 };
  };
}

/** Pixels that notches and gesture bars take away. */
export const safeArea = measure('var(--top)', 'var(--bottom)');

/** Pixels that everything around the stamp takes away on the home screen. */
export const homeArea = measure('calc(var(--top) + var(--home-top))', 'calc(var(--bottom) + var(--home-bottom))');
