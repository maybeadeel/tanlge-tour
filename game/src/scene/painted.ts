import { CanvasTexture } from 'three';

/** Every picture that is in use, and how it is painted. */
const pictures = new Map<CanvasTexture, () => HTMLCanvasElement>();

/**
 * A painted picture for the graphics chip. A phone may take the memory of the chip away while the app is in the
 * background. The canvas is empty afterwards as well, so every picture can be painted once more.
 */
export function paintedTexture(paint: () => HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(paint());
  pictures.set(texture, paint);
  texture.addEventListener('dispose', () => pictures.delete(texture));
  return texture;
}

/** The chip has its memory back. */
export function paintAgain(): void {
  for (const [texture, paint] of pictures) {
    texture.image = paint();
    texture.needsUpdate = true;
  }
}
