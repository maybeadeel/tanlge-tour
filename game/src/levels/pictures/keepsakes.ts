import {
  arc, box, circle, closed, curve, ellipse, flip, join, line, loop, ribbon, shape, turn, type Point,
} from '../../core/geometry';
import { leaf, star, wave } from './parts';
import { aqua, blue, coral, cream, facet, gold, green, ink, path, plum, row, type Studio, white, wood } from './studio';

function camera(s: Studio) {
  s.frame();
  const r = 17 + s.variant % 5;
  const body = box(7, 41, 86, 60, 9);
  const finder = path([28, 41], [33, 28], [63, 28], [68, 41]);
  const strap = curve([16, 101], [20, 117], [47, 126], [74, 118], [82, 101]);
  s.paper(2.2, s.base, ribbon(strap, 6));
  s.paint(2.4, cream, ribbon(strap, 1));
  s.paper(3, ink, closed(finder), box(13, 33, 11, 11, 3));
  s.paint(3.1, aqua, box(38, 31, 21, 9, 2));
  s.paper(4, s.red, body);
  s.paper(4.5, s.accent, box(7, 44, 86, 12, 3));
  s.paint(4.6, gold, circle(80, 51, 5), circle(17, 68, 3));
  s.paper(5, ink, circle(50, 72, r + 6));
  s.paper(5.5, cream, circle(50, 72, r + 2));
  s.paper(6, blue, circle(50, 72, r));
  s.paper(6.5, ink, circle(50, 72, 11));
  s.paper(7, white, circle(43, 66, 5), circle(59, 80, 2.5));
  s.trace(7, body);
  s.trace(3, finder);
  s.trace(3, strap);
  s.trace(4, circle(50, 72, r + 5));
  s.trace(2, circle(50, 73, 8.5));
  s.trace(1, circle(80, 51, 5));
  s.trace(3, path([7, 60], [93, 60]));
}

function tea(s: Studio) {
  s.frame();
  const bowl = curve([11, 56], [19, 93], [40, 105], [61, 95], [71, 56]);
  const handle = curve([70, 65], [88, 64], [91, 80], [75, 92], [62, 92]);
  const plate = ellipse(48, 109, 41, 12);
  s.paper(3, s.accent, plate);
  s.paper(3.4, ink, ellipse(48, 109, 31, 7));
  s.paper(4, s.base, ribbon(handle, 8));
  s.paper(5, s.red, closed(bowl));
  s.paper(5.6, cream, ellipse(41, 56, 31, 9));
  s.paper(6, wood, ellipse(41, 56, 27, 6));
  s.paint(6.2, '#ffc387', ellipse(46, 56, 15, 3));
  s.paint(6.3, gold, ...row(4, (i) => star(23 + i * 12, 80, 5, 6)));
  s.trace(4, bowl);
  s.trace(2, handle);
  s.trace(4, plate, ellipse(41, 56, 31, 9));
  s.trace(2, wave(17, 65, 73, 1.5, 24), wave(22, 60, 87, 1.5, 24));
  for (const x of [26, 41, 56]) {
    const steam = curve([x, 44], [x - 4, 32], [x, 22], [x + 2, 11 + s.variant % 5]);
    s.paper(7, white, ribbon(steam, 3.5));
    s.trace(1, steam);
  }
}

function kite(s: Studio) {
  s.skyScene();
  const x = 42 + (s.variant * 7) % 17;
  const head: Point = [x, 9], tail: Point = [x, 91];
  const outline = shape(2, head, [88, 40], tail, [12, 40]);
  const thread = curve(tail, [35, 105], [39, 118], [68, 115], [82, 130]);
  s.paper(3, s.accent, ribbon(thread, 2.5));
  s.paper(4, s.base, outline);
  s.paper(4.2, gold, facet(head, [88, 40], [x, 40]), facet([12, 40], [x, 40], tail));
  s.paper(5, s.red, circle(x, 40, 15));
  s.paint(5.1, cream, star(x, 40, 10, 5, 0.53));
  s.paper(5.5, coral, facet([24, 99], [35, 104], [24, 110]), facet([35, 104], [47, 108], [46, 96]), facet([57, 108], [68, 115], [55, 121]), facet([68, 115], [75, 123], [81, 108]));
  s.trace(7, outline);
  s.trace(3, path(head, tail), path([12, 40], [88, 40]));
  s.trace(4, circle(x, 40, 15));
  s.trace(4, thread);
  s.trace(1, path([24, 99], [47, 108]), path([57, 108], [75, 123]));
}

function compass(s: Studio) {
  s.frame();
  const a = 19 + (s.variant * 7) % 55, r = 30;
  const north = turn(facet([50, 39], [60, 70], [40, 70]), a, 50, 70);
  const south = turn(north, 180, 50, 70);
  const rim = circle(50, 70, 42);
  s.paper(2.4, gold, circle(50, 20, 12));
  s.paper(2.8, ink, circle(50, 20, 7));
  s.paper(3, s.base, rim);
  s.paper(3.5, gold, circle(50, 70, 38));
  s.paper(4, cream, circle(50, 70, r + 4));
  s.paint(4.1, s.hill, star(50, 70, 27, 8, 0.42));
  s.paint(4.2, ink, ...row(24, (i) => turn(box(49.5, 37, 1, i % 3 === 0 ? 5 : 2.5), 15 * i, 50, 70)));
  s.paper(5, coral, north);
  s.paper(5, ink, south);
  s.paper(6, gold, circle(50, 70, 6));
  s.trace(7, rim);
  s.trace(5, circle(50, 70, r));
  s.trace(2, circle(50, 16, 8));
  s.trace(4, turn(facet([50, 46], [60, 70], [50, 94], [40, 70]), a, 50, 70));
  s.trace(3, path([8, 70], [92, 70]), path([50, 28], [50, 112]));
}

function bloom(s: Studio) {
  s.frame();
  const n = 5 + s.variant % 3;
  const stem = curve([50, 71], [55, 102], [47, 128]);
  s.paper(2.1, green, ribbon(stem, 5));
  s.paper(2.4, '#167e67', leaf([53, 114], [9, 92], 10), leaf([52, 119], [90, 91], 9, 3));
  s.paint(2.5, '#bdeda2', ribbon(path([52, 114], [13, 94]), 1), ribbon(path([52, 119], [88, 93]), 1));
  s.trace(2, stem);
  s.trace(2, path([53, 114], [9, 92]), path([52, 119], [90, 91]));
  for (let i = 0; i < n; i++) {
    const angle = i * 360 / n;
    const petal = turn(ellipse(50, 29, 10, 19), angle, 50, 52);
    s.paper(3 + i * 0.24, [s.red, s.accent, coral][i % 3], petal);
    s.paint(3.1 + i * 0.24, cream, turn(ellipse(50, 35, 3, 11), angle, 50, 52));
    s.trace(2, turn(curve([46, 39], [42, 22], [50, 10], [58, 22], [54, 39]), angle, 50, 52));
  }
  s.paper(6, gold, circle(50, 52, 14));
  s.paint(6.1, white, ...row(7, (i) => turn(circle(50, 44, 1.5), i * 360 / 7, 50, 52)));
  s.trace(3, circle(50, 52, 14));
}

function pot(s: Studio) {
  s.frame();
  const h = 35 + (s.variant * 7) % 15;
  const profile = curve([30, 20], [34, h], [14, 77], [24, 106], [32, 121]);
  const body = closed(join(profile, { points: [...flip(profile).points].reverse(), closed: false }));
  s.paper(3, s.base, body);
  s.paper(4, s.red, box(24, 15, 52, 10, 4), box(26, 117, 48, 9, 4));
  s.paint(4.1, gold, box(27, 19, 46, 2), box(28, 121, 44, 2));
  s.paper(5, s.accent, circle(50, 75, 18));
  s.paper(5.5, cream, star(50, 75, 15, 6 + s.variant % 3, 0.66));
  s.paper(6, s.base, circle(50, 75, 7));
  s.trace(5, profile, flip(profile));
  s.trace(2, path([24, 20], [76, 20]), path([26, 121], [74, 121]));
  s.trace(4, circle(50, 75, 18));
  s.trace(2, circle(50, 75, 7));
  for (const y of [49, 102]) {
    // Anchor the gold band to the varying shoulder so no crossing hides under its end cap.
    const [edge] = profile.points.reduce((best, p) => Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best);
    const stripe = wave(edge, 100 - edge, y, 3, 50 - edge, -edge);
    s.paper(5, gold, ribbon(stripe, 3));
    s.trace(2, stripe);
  }
}

function butterfly(s: Studio) {
  s.frame();
  const upper = curve([43, 62], [25, 34], [8, 20], [6, 49], [17, 62], [44, 70]);
  const lower = curve([43, 81], [17, 77], [10, 98], [24, 115], [44, 89]);
  const body = ellipse(50, 71, 7, 32);
  const spot = circle(21, 47, 6.5 + (s.variant % 3) * 0.5);
  for (const side of [false, true]) {
    const mirror = (p: typeof upper) => side ? flip(p) : p;
    s.paper(3, s.red, mirror(closed(upper)));
    s.paper(3.5, s.base, mirror(closed(lower)));
    s.paper(4, cream, mirror(spot), mirror(ellipse(26, 92, 10, 14, 20)));
    s.paint(4.1, s.accent, mirror(circle(21, 47, 4)), mirror(circle(26, 92, 7)));
    s.paper(5, ink, mirror(ribbon(curve([50, 48], [45, 28], [32, 13]), 2.3)), mirror(circle(32, 13, 3)));
    s.trace(4, mirror(upper));
    s.trace(3, mirror(lower));
    s.trace(1, mirror(spot), mirror(ellipse(26, 93, 7, 10)));
    s.trace(1, mirror(curve([50, 48], [45, 28], [32, 13])));
  }
  s.paper(5.3, ink, body);
  s.paper(6, gold, circle(50, 46, 7));
  s.trace(5, body);
}

function mail(s: Studio) {
  s.frame();
  const flap = path([8, 44], [50, 81], [92, 44]);
  const angle = s.variant % 2 ? 6 : -8;
  const card = turn(box(23, 13, 55, 75, 3), angle, 50, 45);
  s.paper(3, s.base, card);
  s.paint(3.1, cream, ...row(4, (i) => turn(box(31, 19 + i * 7, 35, 2, 1), angle, 50, 45)));
  s.paper(4, s.accent, box(8, 44, 84, 64, 4));
  s.paper(5, cream, facet([8, 108], [50, 61], [92, 108]));
  s.paper(6, white, closed(flap));
  s.paint(6.1, s.red, ...row(9, (i) => facet([12 + i * 8, 47], [16 + i * 8, 47], [18 + i * 8, 51], [14 + i * 8, 51])));
  s.paper(7, coral, circle(50, 81, 14));
  s.paint(7.1, gold, star(50, 81, 10, 5, 0.48));
  s.trace(6, card);
  s.trace(8, box(8, 44, 84, 64, 4));
  s.trace(4, flap);
  s.trace(3, circle(50, 81, 14));
  s.trace(2, path([8, 108], [33, 78]), path([92, 108], [67, 78]));
}

function train(s: Studio) {
  s.skyScene();
  const body = box(17, 28, 66, 80, 10);
  const windscreen = box(25, 40, 50, 28, 6);
  const rail = path([12, 132], [37, 95]);
  s.paper(2.7, ink, ribbon(rail, 5), ribbon(flip(rail), 5));
  s.paint(2.8, cream, box(13, 124, 74, 2), box(25, 115, 50, 2));
  s.paper(3.5, ink, box(24, 68, 52, 46, 4));
  s.paper(4, s.red, body);
  s.paper(4.3, s.base, box(13, 24, 74, 10, 4), box(16, 72, 68, 10, 2));
  s.paper(5, ink, windscreen);
  s.paint(5.1, aqua, box(28, 43, 20, 22, 4), box(52, 43, 20, 22, 4));
  s.paint(5.3, gold, box(36, 26, 28, 5, 1));
  s.paper(6, cream, circle(30, 91, 8), circle(70, 91, 8));
  s.paint(6.1, gold, circle(30, 91, 6), circle(70, 91, 6));
  s.trace(7, body);
  s.trace(5, windscreen);
  s.trace(1, path([50, 40], [50, 68]));
  s.trace(2, rail, flip(rail));
  s.trace(3, path([13, 24], [87, 24]), path([17, 77], [83, 77]));
  s.trace(2, circle(30, 91, 8), circle(70, 91, 8));
}

function lantern(s: Studio) {
  s.frame();
  const body = ellipse(50, 62, 38, 41);
  s.paper(3, ink, box(49, 5, 2, 18));
  s.paper(4, s.red, body);
  s.paper(4.5, gold, ellipse(50, 62, 22, 40));
  s.paper(5, cream, ellipse(50, 62, 9, 39));
  s.paper(5.7, s.base, box(29, 16, 42, 11, 4), box(29, 96, 42, 11, 4));
  s.paper(6, coral, ...row(5, (i) => ribbon(path([50, 106], [34 + 8 * i, 131]), 4)));
  s.paper(6.4, gold, circle(50, 111, 6));
  s.trace(7, body);
  s.trace(6, ellipse(50, 62, 21, 32));
  s.trace(3, path([50, 7], [50, 103]));
  s.trace(2, path([18, 40], [82, 40]), path([18, 84], [82, 84]));
  s.trace(3, path([12, 62], [88, 62]));
  s.trace(1, ...[34, 50, 66].map((x) => path([50, 108], [x, 131])));
}

function umbrella(s: Studio) {
  s.skyScene();
  const dome = arc(50, 72, 43, 180, 360, 47);
  const handle = curve([50, 17], [50, 103], [43, 122], [26, 119], [24, 104]);
  s.paper(3, wood, ribbon(handle, 6));
  s.paper(4, s.red, closed(dome));
  s.paper(4.5, s.accent, closed(arc(50, 72, 22, 180, 360, 37)));
  s.trace(3, curve([50, 84], [50, 103], [43, 122], [26, 119], [24, 104]));
  s.trace(6, dome);
  s.trace(4, arc(50, 72, 22, 180, 360, 37));
  for (const x of [17.75, 39.25, 60.75, 82.25]) {
    const scallop = arc(x, 72, 10.75, 0, 180, 9);
    s.paper(5, x % 1 > 0.5 ? s.red : s.accent, closed(scallop));
    s.trace(1, scallop);
  }
  for (const [x, y] of [[14, 31], [78, 18], [87, 96], [66, 115]]) {
    s.paper(5.6, blue, leaf([x, y - 8], [x - 5, y + 6], 4));
    s.trace(1, path([x, y - 8], [x - 5, y + 6]));
  }
}

function balloon(s: Studio) {
  s.skyScene();
  const curveA = curve([37, 93], [12, 56], [17, 27], [32, 15], [50, 12]);
  const curveB = curve([45, 93], [30, 56], [32, 27], [50, 12]);
  s.paper(3, s.red, closed(join(curveA, { points: [...flip(curveA).points].reverse(), closed: false })));
  s.paper(3.5, s.accent, closed(join(curveB, { points: [...flip(curveB).points].reverse(), closed: false })));
  s.paper(4, cream, ellipse(50, 51, 10, 39));
  s.paper(4.6, ink, box(36, 89, 28, 8, 3), box(38, 97, 2, 12), box(60, 97, 2, 12));
  s.paper(5, wood, box(36, 106, 28, 20, 3));
  s.paint(5.2, coral, box(36, 108, 28, 4));
  s.trace(4, curveA, flip(curveA));
  s.trace(3, curveB, flip(curveB));
  s.trace(3, path([50, 12], [50, 93]));
  s.trace(3, wave(12, 88, 55, 4, 38));
  s.trace(1, path([37, 93], [37, 106]), path([63, 93], [63, 106]));
  s.trace(3, box(36, 106, 28, 20, 3));
}

function guitar(s: Studio) {
  s.frame();
  const body = loop([50, 54], [75, 57], [71, 79], [85, 103], [73, 122], [50, 128], [27, 122], [15, 103], [29, 79], [25, 57]);
  s.paper(3, s.red, body);
  s.paper(4, plum, circle(50, 83, 17));
  s.paper(4.5, gold, circle(50, 83, 14));
  s.paper(5, ink, circle(50, 83, 12), box(42, 18, 16, 52, 1), box(31, 108, 38, 7, 2));
  s.paper(5.4, wood, box(38, 8, 24, 22, 4));
  s.paint(5.6, gold, ...row(6, (i) => circle(43 + i % 2 * 14, 12 + Math.floor(i / 2) * 6, 2)));
  s.paint(5.7, cream, ...row(4, (i) => box(44 + 3.5 * i, 22, 0.8, 91)));
  s.trace(7, body);
  s.trace(4, circle(50, 83, 16));
  s.trace(3, path([44, 18], [44, 111]), path([56, 18], [56, 111]));
  s.trace(2, path([31, 111], [69, 111]));
  s.trace(3, box(38, 8, 24, 22, 4));
}

function fruit(s: Studio) {
  s.frame();
  const citrus = circle(50, 78, 39), n = 6 + s.variant % 4;
  s.paper(3, green, leaf([50, 48], [11, 21], 12), leaf([50, 48], [81, 14], 11));
  s.paper(4, s.red, citrus);
  s.paper(4.8, cream, circle(50, 78, 34));
  s.paper(5, s.accent, ...row(n, (i) => turn(closed(join(arc(50, 78, 31, 2, 360 / n - 2), line(0, [50, 78]))), 360 * i / n, 50, 78)));
  s.paint(5.3, white, ...row(n, (i) => turn(ellipse(67, 83, 3, 1.6), 360 * i / n, 50, 78)));
  s.paper(5.8, cream, circle(50, 78, 5));
  s.trace(7, citrus);
  s.trace(5, circle(50, 78, 29));
  s.trace(1, ...row(n, (i) => turn(path([50, 78], [89, 78]), 360 * i / n, 50, 78)));
  s.trace(2, path([43, 40], [11, 21]), path([57, 40], [81, 14]));
}

export const KEEPSAKES = { camera, kite, guitar, train, tea, compass, balloon, bloom, pot, butterfly, mail, lantern, umbrella, fruit };
