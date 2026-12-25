// Draws the app icon, the name of the game and the plane of the loading picture, all out of the real parts of the game.
// Open /workshop/icon.html on the dev server. Not part of the game.
import '@fontsource/lilita-one/400.css';
import { CanvasTexture, Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { box, curve, line, shape, type Point } from '../src/core/geometry';
import { print, ropes, sheet, type Picture } from '../src/core/picture';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';
import { cloud } from '../src/levels/pictures/parts';
import { Logo } from '../src/scene/logo';
import { Cutouts } from '../src/scene/cutouts';
import { RopeBoard } from '../src/scene/ropeBoard';
import { girthOf, stackRopes } from '../src/scene/ropeStack';
import { Stamp } from '../src/scene/stamp';
import { STAMP_HEIGHT, STAMP_MIDDLE_Y, STAMP_WIDTH } from '../src/scene/stampArt';
import { Table } from '../src/scene/table';
import gamePage from '../index.html?raw';

const SIZE = 1024;
/** Drawn twice as big and made smaller, for smooth edges. */
const SHARPER = 2;
const GIRTH = girthOf(2.5);

/** Seam of the balloon: -1 is its left side and 1 its right side. */
const seam = (side: number): Point[] =>
  ([[0, 11], [22, 17], [39, 33], [44.5, 53], [38, 73], [22, 90], [10, 101]] as const).map(([x, y]) => [50 + side * x, y]);
/** Cloth between two seams. It ends a little above the ropes, so they hide its edge. */
const panel = (a: number, b: number) => ({
  points: [...curve(...seam(a)).points, ...curve(...seam(b)).points.toReversed()].map(([x, y]): Point => [x, Math.min(y, 97)]),
  closed: true,
});

const balloon: Picture = {
  id: 'balloon', name: '', place: '', sky: '#aee3f4',
  layers: [
    ...sheet(-3, '#ffffff', cloud(97, 106, 1.25), cloud(9, 119, 0.95)),
    ...sheet(0, '#d0914a', shape(3, [37, 111], [63, 111], [60, 130], [40, 130])),
    ...print(0.1, '#a9692c', box(38, 114.5, 24, 1.8), box(39, 119.5, 22, 1.8), box(40, 124.5, 20, 1.8)),
    ...sheet(0.6, '#ff7d74', panel(-1, 1)),
    ...sheet(1, '#fff1cf', panel(-0.62, 0.62)),
    ...sheet(1.4, '#5cc4f0', panel(-0.36, 0.36)),
  ],
  lines: [
    ...ropes(1, ['brown'], line(4, [40, 101], [37, 113], [41, 130], [59, 130], [63, 113], [60, 101])),
    ...ropes(1, ['yellow'], curve(...seam(-0.36).slice(0, -1), [40.5, 101])),
    ...ropes(1, ['green'], curve(...seam(0.36).slice(0, -1), [59.5, 101])),
    ...ropes(1, ['red'], curve(...seam(-1))),
    ...ropes(1, ['blue'], curve(...seam(1))),
    ...ropes(1, ['purple'], curve([1, 47], [26, 59], [50, 63], [74, 59], [99, 47])),
  ],
};
/** Where a ball sits on the first and last point of every rope. The others are only joints. */
const BALLS = [[0, 0], [0, 0], [0, 0], [0, 1], [1, 1], [1, 1]] as const;
const BELT = balloon.lines.length - 1;
const pile = tangle(balloon, 1);

/** A square stamp: white border and a sunny sky. */
function paintSquareStamp(sky: string, sun: string): CanvasTexture {
  const scale = 12;
  const canvas = document.createElement('canvas');
  canvas.width = STAMP_WIDTH * scale;
  canvas.height = STAMP_HEIGHT * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, STAMP_WIDTH, STAMP_HEIGHT);
  const border = 8;
  const top = (STAMP_HEIGHT - STAMP_WIDTH) / 2 + border;
  const size = STAMP_WIDTH - border * 2;
  ctx.beginPath();
  ctx.rect(border, top, size, size);
  ctx.clip();
  ctx.fillStyle = sky;
  ctx.fill();
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(STAMP_WIDTH / 2 + 4, STAMP_HEIGHT / 2 - 2, 36, 0, 7);
  ctx.fill();
  return new CanvasTexture(canvas);
}

function squareStamp(sky: string, sun: string): Group {
  const stamp = new Stamp(1);
  const uniforms = stamp['uniforms'];
  uniforms.blank.value = uniforms.color.value = paintSquareStamp(sky, sun);
  uniforms.halfSize.value.y = STAMP_WIDTH / 2;
  uniforms.teeth.value.y = uniforms.teeth.value.x;
  stamp.group.position.y = -STAMP_MIDDLE_Y;
  return stamp.group;
}

/** Ropes on top of the coloured paper picture they stand for. */
function ropePicture(): Group {
  const shapes = stackRopes({ ...pile, order: balloon.lines.map((_, i) => i) }, GIRTH);
  const radius = GIRTH.rope;
  // Tidier than in the game: the belt lies on top and everything else stays flat.
  shapes.forEach(({ points, count }, id) => {
    for (let i = 0; i < count; i++) points[i * 3 + 2] = id === BELT ? radius * 2.9 : radius;
  });
  // The ball on the crown sits on the ends of the other ropes.
  const right = shapes[BELT - 1].points;
  for (let i = 0; i < 8; i++) right[i * 3 + 2] += radius * 0.9 * (1 - i / 8);
  const board = new RopeBoard(shapes, GIRTH);
  board.states.forEach((state, id) => ([state.ballA, state.ballB] = BALLS[id]));
  board.update();
  board.group.position.z = 2.4;
  const group = new Group();
  group.add(new Cutouts(balloon.layers, 1).group, board.group);
  group.position.z = 3;
  return group;
}

/** `room` is the part of the picture that one stamp fills. */
function draw(parts: Group[], room: number, withTable: boolean, turn = 8): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0, 0);
  renderer.setSize(SIZE * SHARPER, SIZE * SHARPER, false);
  const scene = new Scene();
  if (withTable) {
    const table = new Table();
    table.show(LEVELS[0].country.table);
    scene.add(table.mesh);
  }
  const middle = new Group();
  if (parts.length) middle.add(...parts);
  middle.rotation.z = (turn * Math.PI) / 180;
  scene.add(middle);
  const camera = new PerspectiveCamera(20, 1, 60, 3000);
  const distance = STAMP_WIDTH / room / 2 / Math.tan((10 * Math.PI) / 180);
  camera.position.set(0, -Math.sin(0.2) * distance, Math.cos(0.2) * distance);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);

  const small = document.createElement('canvas');
  small.width = small.height = SIZE;
  const ctx = small.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, SIZE, SIZE);
  renderer.dispose();
  return small;
}

/** One colour for themed icons: only the ropes, with a gap where one lies on another. */
function drawOutline(room: number, turn = 8): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.rotate((-turn * Math.PI) / 180);
  ctx.scale((SIZE * room) / STAMP_WIDTH, (SIZE * room) / STAMP_WIDTH);
  ctx.translate(-50, -70);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle = '#ffffff';
  pile.ropes.forEach(({ points }, id) => {
    const ends = [points[0], points[points.length - 1]].filter((_, end) => BALLS[id][end]);
    for (const [mode, width, ball] of [['destination-out', 11, 9], ['source-over', 6, 6.4]] as const) {
      // Only the belt cuts a gap into the ropes below it.
      if (mode === 'destination-out' && id !== BELT) continue;
      ctx.globalCompositeOperation = mode;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      for (const [x, y] of ends) {
        ctx.beginPath();
        ctx.arc(x, y, ball, 0, 7);
        ctx.fill();
      }
    }
  });
  return canvas;
}

function drawLogo(): HTMLCanvasElement {
  const logo = new Logo();
  logo.group.visible = true;
  logo.group.position.set(0, 0, 0);
  logo.group.scale.setScalar(1);
  logo.ropes.update();
  return draw([logo.group], 0.62, false, 0);
}

/** The plane that waits while the game loads. The opening goes on with exactly this one. */
function drawPlane(size = 384): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill(new Path2D(gamePage.match(/id="i-plane"[^>]*><path d="([^"]+)"/)![1]));
  return canvas;
}

await document.fonts.load('20px "Lilita One"');
const query = new URLSearchParams(location.search);
const [sky, sun] = (query.get('sky') ?? 'aee3f4,d3f1f9').split(',').map((color) => `#${color}`);
const room = Number(query.get('room') ?? 0.76);
const pictures: Record<string, HTMLCanvasElement> = {
  'icon': draw([squareStamp(sky, sun), ropePicture()], room, true),
  // Android cuts its own shape out of the middle two thirds of these.
  'android-icon-foreground': draw([squareStamp(sky, sun), ropePicture()], room * 0.655, false),
  'android-icon-background': draw([], room * 0.655, true),
  'android-icon-monochrome': drawOutline(room * 0.62),
  'logo': drawLogo(),
  'splash-icon': drawPlane(),
};
for (const [name, canvas] of Object.entries(pictures)) {
  canvas.id = name;
  canvas.style.width = '360px';
  document.body.append(canvas);
}
document.body.dataset.ready = 'yes';
