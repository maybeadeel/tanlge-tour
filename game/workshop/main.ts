// Shows every picture in colour, as blank paper and as ropes. Only for making new levels: it is not part of the game.
// Open /workshop/ on the dev server. Add ?only=camel to see one picture, and &seed=5 for another tangle.
import { freeRopes } from '../src/core/rules';
import { boardOf } from '../src/core/level';
import { solve } from '../src/core/solver';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';
import { ROPE_COLORS } from '../src/scene/palette';
import { paintPicture } from '../src/scene/painter';

const params = new URLSearchParams(location.search);
const only = params.get('only')?.split(',');
const scale = Number(params.get('scale') ?? 2.6);

for (const { picture, seed: levelSeed, density } of LEVELS) {
  if (only && !only.includes(picture.id)) continue;
  const result = tangle(picture, Number(params.get('seed') ?? levelSeed), density);
  const board = boardOf(result);
  const report = solve(board);
  const views = [
    (ctx: CanvasRenderingContext2D) => paintPicture(ctx, picture, scale),
    (ctx: CanvasRenderingContext2D) => {
      paintPicture(ctx, picture, scale, true);
      for (const id of result.order) {
        const rope = result.ropes[id];
        const color = `#${ROPE_COLORS[rope.color].toString(16).padStart(6, '0')}`;
        for (const [style, width] of [['rgba(30,20,60,.35)', 4.2], [color, 2.7]] as const) {
          ctx.beginPath();
          rope.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.strokeStyle = style;
          ctx.lineWidth = width;
          ctx.lineJoin = ctx.lineCap = 'round';
          ctx.stroke();
        }
        for (const [x, y] of [rope.points[0], rope.points[rope.points.length - 1]]) {
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, 7);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.lineWidth = 0.4;
          ctx.strokeStyle = 'rgba(0,0,0,.4)';
          ctx.stroke();
        }
      }
    },
  ];
  const cell = document.createElement('div');
  cell.innerHTML = `<div>${picture.id}: ${result.ropes.length} ropes, ${freeRopes(board, new Set(board.ropeIds)).length} free, ${report.rounds} rounds${report.solvable ? '' : ', NOT SOLVABLE'}</div>`;
  for (const draw of views) {
    const canvas = document.createElement('canvas');
    canvas.width = 100 * scale;
    canvas.height = 140 * scale;
    canvas.style.marginRight = '4px';
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    draw(ctx);
    cell.append(canvas);
  }
  document.getElementById('sheet')!.append(cell);
}
document.body.dataset.ready = 'yes';
