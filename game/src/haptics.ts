export type Buzz = 'light' | 'medium' | 'heavy' | 'success' | 'error';

/** Milliseconds for browsers. The phone app uses the finer motors of the phone instead. */
const PATTERNS: Record<Buzz, number | number[]> = {
  light: 8, medium: 16, heavy: 34, success: [14, 60, 24], error: [22, 40, 22],
};

interface PhoneApp {
  postMessage(message: string): void;
}

let enabled = true;

export function setBuzz(value: boolean): void {
  enabled = value;
}

export function buzz(kind: Buzz): void {
  if (!enabled) return;
  if (phoneApp()) tellApp({ buzz: kind });
  else if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(PATTERNS[kind]);
}

/** Sends a message to the phone app around this page, if there is one. */
export function tellApp(message: Record<string, unknown>): void {
  phoneApp()?.postMessage(JSON.stringify(message));
}

const phoneApp = (): PhoneApp | undefined => (window as { ReactNativeWebView?: PhoneApp }).ReactNativeWebView;
