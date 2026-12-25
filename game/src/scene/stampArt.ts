import { PICTURE_HEIGHT, PICTURE_WIDTH, type Picture } from '../core/picture';
import { PAPER, paintPicture } from './painter';
import { rgb } from './shading';

/** Paper around the picture, in picture units. */
export const BORDER = { side: 7, top: 7, bottom: 13 };
export const STAMP_WIDTH = PICTURE_WIDTH + BORDER.side * 2;
export const STAMP_HEIGHT = PICTURE_HEIGHT + BORDER.top + BORDER.bottom;
/** The middle of the stamp lies a little below the middle of the picture. */
export const STAMP_MIDDLE_Y = (BORDER.top - BORDER.bottom) / 2;

export const FONT = '"Lilita One", system-ui, sans-serif';

export interface StampLabel {
  /** Printed on the left of the lower border, for example FRANCE. */
  left: string;
  /** Printed on the right, for example 7. */
  right: string;
  ink: string;
}

/** Paints a whole stamp without its toothed edge. The context must be scaled to picture units. */
export function paintStamp(
  ctx: CanvasRenderingContext2D, picture: Picture, label: StampLabel, scale: number, blank = false,
): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, STAMP_WIDTH, STAMP_HEIGHT);
  ctx.save();
  ctx.translate(BORDER.side, BORDER.top);
  paintPicture(ctx, picture, scale, blank);
  // A pressed line around the picture.
  ctx.strokeStyle = 'rgba(60, 45, 110, 0.16)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(-0.25, -0.25, PICTURE_WIDTH + 0.5, PICTURE_HEIGHT + 0.5);
  ctx.restore();

  const line = STAMP_HEIGHT - BORDER.bottom / 2 + 0.4;
  ctx.fillStyle = label.ink;
  ctx.textBaseline = 'middle';
  ctx.font = `6.4px ${FONT}`;
  ctx.textAlign = 'left';
  spacedText(ctx, label.left, BORDER.side, line, 0.7);
  ctx.textAlign = 'right';
  ctx.fillText(label.right, STAMP_WIDTH - BORDER.side, line);
}

/** Cuts the teeth into the edge of a stamp that is painted on a canvas of its own. */
export function cutTeeth(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const [size, across] of [[STAMP_WIDTH, STAMP_HEIGHT], [STAMP_HEIGHT, STAMP_WIDTH]]) {
    const count = teethOn(size);
    for (let i = 0; i < count; i++) {
      const along = ((i + 0.5) / count) * size;
      for (const edge of [0, across]) {
        ctx.beginPath();
        if (size === STAMP_WIDTH) ctx.arc(along, edge, TOOTH_RADIUS, 0, Math.PI * 2);
        else ctx.arc(edge, along, TOOTH_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export const TOOTH_RADIUS = 1.75;
export const teethOn = (size: number): number => Math.round(size / 5.7);

function spacedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number): void {
  let at = x;
  for (const letter of text) {
    ctx.fillText(letter, at, y);
    at += ctx.measureText(letter).width + gap;
  }
}

/** Dark ink cannot be seen on a night sky, so dark pictures get white ink. */
export function postmarkInk(sky: string): string {
  const [r, g, b] = rgb(sky);
  return r * 0.3 + g * 0.59 + b * 0.11 < 0.52 ? '#fffdf7' : '#1c2350';
}

/** A round postmark with the place, the day and wavy lines. Drawn around 0, 0, about 44 wide. */
export function drawPostmark(ctx: CanvasRenderingContext2D, place: string, day: string, ink: string): void {
  const [year, month, date] = day.split('-');
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1.1;
  for (const r of [16, 10.6]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = `4.3px ${FONT}`;
  textOnCircle(ctx, place, 13.2, -Math.PI / 2);
  textOnCircle(ctx, 'TANGLE TOUR', -13.2, Math.PI / 2);
  ctx.font = `6.6px ${FONT}`;
  ctx.fillText(`${date}.${month}`, 0, -2.2);
  ctx.font = `4.8px ${FONT}`;
  ctx.fillText(year, 0, 4.4);
  ctx.lineWidth = 1;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    for (let x = 17.5; x <= 40; x += 1) {
      const y = -7.5 + row * 5 + Math.sin(x * 0.55) * 1.1;
      if (x === 17.5) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** A positive radius writes along the top, a negative one along the bottom of the circle. */
function textOnCircle(ctx: CanvasRenderingContext2D, text: string, radius: number, middle: number): void {
  const gap = 0.7;
  const size = Math.abs(radius);
  const widths = [...text].map((letter) => ctx.measureText(letter).width + gap);
  const total = widths.reduce((sum, width) => sum + width, 0);
  const direction = Math.sign(radius);
  let angle = middle - (direction * total) / size / 2;
  [...text].forEach((letter, i) => {
    const at = angle + (direction * widths[i]) / size / 2;
    ctx.save();
    ctx.translate(Math.cos(at) * size, Math.sin(at) * size);
    ctx.rotate(at + (direction * Math.PI) / 2);
    ctx.fillText(letter, 0, 0);
    ctx.restore();
    angle += (direction * widths[i]) / size;
  });
}
