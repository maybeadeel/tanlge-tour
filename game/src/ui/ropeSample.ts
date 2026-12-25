import { SKINS } from '../rewards';
import { hex } from '../scene/shading';

/** The looks of the ropes, in the order of the `skin` number. */
export const SKIN_NAMES = SKINS.map(({ name }) => name);

/** Plucks a painted rope: it swings back and forth until it comes to rest. Times are milliseconds. */
export function pluckRopeSample(canvas: HTMLCanvasElement, skin: number, width: number, height: number, life = 1100): void {
  const start = performance.now();
  const swing = () => {
    const t = Math.min(1, (performance.now() - start) / life);
    drawRopeSample(canvas, skin, width, height, 1 + Math.sin(t * 34) * 1.35 * (1 - t) ** 2);
    if (t < 1 && canvas.isConnected) requestAnimationFrame(swing);
  };
  swing();
}

/** Paints a short wavy rope in one of the looks, for buttons and gifts. `bend` is the height of its waves, 1 at rest. */
export function drawRopeSample(canvas: HTMLCanvasElement, skin: number, width: number, height: number, bend = 1): void {
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * sharp;
  canvas.height = height * sharp;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(sharp, sharp);
  ctx.translate(width / 2, height / 2);
  const thick = Math.min(width, height) * 0.19;
  const reach = width * 0.33;
  const place = (t: number) => ({
    x: -reach + reach * 2 * t,
    y: Math.sin(t * Math.PI * 2) * height * 0.17 * bend,
  });
  const steps = 60;
  const trace = () => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const { x, y } = place(i / steps);
      ctx.lineTo(x, y);
    }
  };
  const stroke = (color: string, size: number, dx = 0, dy = 0) => {
    ctx.save();
    ctx.translate(dx, dy);
    trace();
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.stroke();
    ctx.restore();
  };
  ctx.lineCap = ctx.lineJoin = 'round';
  const { tint, pattern } = SKINS[skin] ?? SKINS[0];
  const color = hex(tint);
  stroke(color, thick);
  // Stripes and light stay on the rope.
  ctx.globalCompositeOperation = 'source-atop';

  if (pattern === 1 || pattern === 2) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const a = place(i / steps);
      const b = place((i + 1) / steps);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      if (i % (pattern === 1 ? 7 : 4) !== 0) continue;
      const lean = angle + (pattern === 1 ? 1.05 : 0.8);
      const size = thick * 0.9;
      ctx.moveTo(a.x - Math.cos(lean) * size, a.y - Math.sin(lean) * size);
      ctx.lineTo(a.x + Math.cos(lean) * size, a.y + Math.sin(lean) * size);
    }
    ctx.strokeStyle = pattern === 1 ? '#fffaf0' : 'rgba(70, 25, 0, 0.42)';
    ctx.lineWidth = thick * (pattern === 1 ? 0.36 : 0.13);
    ctx.lineCap = 'butt';
    ctx.stroke();
    ctx.restore();
  } else if (pattern === 3) {
    for (let i = 0; i <= 11; i++) {
      const { x, y } = place(i / 11);
      ctx.beginPath();
      ctx.arc(x, y, thick * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 40, 110, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else if (pattern >= 4) {
    const repeats = pattern === 4 ? 9 : 6;
    for (let i = 1; i < repeats; i++) {
      const { x, y } = place(i / repeats);
      const b = place((i + 0.1) / repeats);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(b.y - y, b.x - x));
      ctx.scale(thick, thick);
      ctx.fillStyle = ctx.strokeStyle = '#fff9e9';
      ctx.lineWidth = 0.15;
      ctx.beginPath();
      if (pattern === 4) {
        ctx.moveTo(-0.26, 0.1);
        ctx.lineTo(0.26, 0.1);
        ctx.stroke();
      } else if (pattern === 5) {
        ctx.moveTo(0, -0.44);
        ctx.lineTo(0.55, 0);
        ctx.lineTo(0, 0.44);
        ctx.lineTo(-0.55, 0);
        ctx.fill();
      } else if (pattern === 6) {
        ctx.ellipse(0, 0, 0.58, 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        for (let j = 0; j < 10; j++) {
          const a = j * Math.PI / 5;
          const r = j % 2 ? 0.21 : 0.46;
          ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
        }
        ctx.fill();
      }
      ctx.restore();
    }
  }
  stroke('rgba(255, 255, 255, 0.55)', thick * 0.16, -thick * 0.08, -thick * 0.25);
  ctx.globalCompositeOperation = 'destination-over';
  stroke('rgba(40, 20, 90, 0.22)', thick, thick * 0.2, thick * 0.34);
  ctx.globalCompositeOperation = 'source-over';

  for (const t of [0, 1]) {
    const { x, y } = place(t);
    const ball = ctx.createRadialGradient(x - thick * 0.3, y - thick * 0.35, thick * 0.05, x, y, thick * 0.95);
    ball.addColorStop(0, '#fff');
    ball.addColorStop(0.28, color);
    ball.addColorStop(1, shade(color));
    ctx.beginPath();
    ctx.arc(x, y, thick * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = ball;
    ctx.fill();
  }
}

/** A darker version of a colour like #ff8800. */
function shade(color: string): string {
  const value = parseInt(color.slice(1), 16);
  const part = (shift: number) => Math.round(((value >> shift) & 255) * 0.62);
  return `rgb(${part(16)}, ${part(8)}, ${part(0) + 20})`;
}
