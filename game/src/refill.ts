/**
 * One more of a helper for a player who has none left. Right now it is simply free.
 * This is the only place that has to change when a video should play first: resolve with true when it was
 * watched to its end, and with false when it was closed early or could not be loaded.
 */
export async function earnHelper(): Promise<boolean> {
  return true;
}
