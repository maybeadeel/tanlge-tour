import { PICTURE_HEIGHT, PICTURE_WIDTH, type Picture } from '../core/picture';
import type { Path } from '../core/geometry';

export const PAPER = '#fffdf7';

function trace(ctx: CanvasRenderingContext2D, path: Path): void {
  ctx.beginPath();
  path.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (path.closed) ctx.closePath();
}

/**
 * Paints a picture as stacked sheets of cut paper. `blank` leaves every sheet white,
 * so only soft edges give the picture away. The context must be scaled to picture units.
 */
export function paintPicture(ctx: CanvasRenderingContext2D, picture: Picture, scale: number, blank = false): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
  ctx.clip();
  ctx.fillStyle = blank ? PAPER : picture.sky;
  ctx.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);

  const layers = [...picture.layers].sort((a, b) => a.z - b.z);
  for (const { path, fill, flat } of layers) {
    if (flat) {
      if (blank) continue;
      trace(ctx, path);
      ctx.fillStyle = fill;
      ctx.fill();
      continue;
    }
    trace(ctx, path);
    ctx.save();
    // Canvas shadows ignore the scale of the context, so they are given in real pixels.
    ctx.shadowColor = blank ? 'rgba(70, 60, 110, 0.2)' : 'rgba(30, 14, 60, 0.34)';
    ctx.shadowBlur = (blank ? 1.6 : 2.4) * scale;
    ctx.shadowOffsetX = 0.45 * scale;
    ctx.shadowOffsetY = 0.8 * scale;
    ctx.fillStyle = blank ? PAPER : fill;
    ctx.fill();
    ctx.restore();

    // Light catches the upper left edge of each sheet.
    ctx.save();
    ctx.clip();
    ctx.translate(0.3, 0.4);
    trace(ctx, path);
    ctx.strokeStyle = blank ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
