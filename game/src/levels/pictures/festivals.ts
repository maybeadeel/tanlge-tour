import { arc, box, circle, closed, ellipse, join, line, ribbon, turn } from '../../core/geometry';
import { star, wave } from './parts';
import { coral, cream, facet, gold, ink, path, row, type Studio, white } from './studio';

/** Denser, interwoven designs for the two regional challenge stamps. */
function carpet(s: Studio) {
  const n = s.variant % 3;
  s.paper(1, ink, box(4, 13, 92, 114, 3));
  s.paint(1.2, cream, ...row(14, (i) => box(10 + i * 6, 7, 2, 126)));
  s.paper(2, s.base, box(8, 17, 84, 106, 1));
  s.paper(2.7, s.red, facet([50, 20], [90, 70], [50, 120], [10, 70]));
  s.paper(3.1, s.accent, facet([50, 29], [83, 70], [50, 111], [17, 70]));
  s.paper(3.7, cream, star(50, 70, 25, 8 + n, 0.63));
  s.paper(4.5, s.base, star(50, 70, 17, 8 + n, 0.52));
  s.paper(5, gold, circle(50, 70, 6));
  for (const x of [17, 83]) {
    s.paper(5.5, gold, star(x, 30, 7), star(x, 110, 7));
  }
  s.trace(10, box(9, 17, 82, 106, 2));
  s.trace(8, facet([50, 21], [87, 70], [50, 119], [13, 70]));
  s.trace(5, circle(50, 70, 21 + n));
  s.trace(3, path([9, 70], [91, 70]));
  s.trace(4, path([50, 17], [50, 123]));
  s.trace(4, path([9, 29], [91, 111]), path([9, 111], [91, 29]));
}

function wheel(s: Studio) {
  s.skyScene(true);
  const n = 10 + s.variant % 3;
  const centre = 58;
  const rot = (i: number) => i * 360 / n;
  const support = path([16, 124], [50, centre], [84, 124]);
  s.paper(2.7, ink, ribbon(support, 6), box(6, 120, 88, 9, 2));
  s.paper(3.2, s.red, ribbon(circle(50, centre, 38), 5));
  s.paper(3.5, cream, ribbon(circle(50, centre, 24), 3));
  s.trace(4, path([16, 124], [50, 98], [84, 124]));
  s.trace(8, circle(50, centre, 38));
  s.trace(5, circle(50, centre, 24));
  for (let i = 0; i < n; i++) {
    const spoke = turn(path([50, centre - 10], [50, centre - 38]), rot(i), 50, centre);
    const [x, y] = spoke.points[spoke.points.length - 1];
    s.paint(3.8, ink, ribbon(spoke, 1.4));
    s.paper(4.5, [s.base, gold, coral][i % 3], box(x - 6, y, 12, 11, 2));
    s.paint(4.6, white, box(x - 4, y + 2, 8, 3, 0.5));
    s.trace(1, spoke);
  }
  s.paper(5.6, gold, circle(50, centre, 11));
  s.paint(5.7, cream, star(50, centre, 8, 5));
  s.trace(3, circle(50, centre, 10));
  s.trace(3, path([6, 124], [94, 124]));
}

function windowPane(s: Studio) {
  const w = 37 + s.variant % 4;
  const arch = closed(join(arc(50, 52, w, 180, 360), line(0, [50 + w, 124], [50 - w, 124])));
  s.paper(1.3, ink, arch);
  s.paper(2, s.sea, circle(50, 52, 33));
  s.paper(2.6, gold, star(50, 52, 29, 8, 0.65));
  s.paper(3, s.red, circle(50, 52, 16));
  s.paper(3.7, cream, star(50, 52, 11, 6));
  s.trace(10, arch);
  s.trace(6, circle(50, 52, 28));
  s.trace(4, circle(50, 52, 15));
  for (const i of [0, 1, 2, 3]) {
    const spoke = turn(path([50, 24], [50, 80]), 45 * i, 50, 52);
    s.paint(3.8, ink, ribbon(spoke, 1.25));
    s.trace(2, spoke);
  }
  s.trace(3, path([50 - w, 86], [50 + w, 86]));
  s.paper(4, s.base, ...row(4, (i) => box(16 + 18 * i, 89, 14, 30, 5)));
  for (let i = 0; i < 4; i++) {
    const x = 23 + 18 * i;
    s.paint(4.2, gold, star(x, 103, 6));
    s.trace(1, path([x, 86], [x, 124]));
  }
  s.trace(3, wave(50 - w, 50 + w, 103, 5, 36));
}

function lanterns(s: Studio) {
  s.skyScene();
  for (const [i, x] of [21, 50, 79].entries()) {
    const y = (i === 1 ? 53 : 72) + Math.max(1, s.variant % 5);
    const body = ellipse(x, y, 13, 27);
    const cord = path([x, 8], [x, y + 43]);
    s.paper(3, cream, ribbon(cord, 1.8));
    s.paper(3.5, [s.red, gold, s.base][i], body);
    s.paper(4, white, ellipse(x, y, 6, 24));
    s.paper(4.5, ink, box(x - 9, y - 28, 18, 5, 2), box(x - 9, y + 23, 18, 5, 2));
    s.paper(5.5, coral, facet([x, y + 25], [x - 7, y + 43], [x + 7, y + 43]));
    s.trace(4, cord);
    s.trace(4, body);
    s.trace(1, path([x - 13, y - 9], [x + 13, y - 9]), path([x - 13, y + 9], [x + 13, y + 9]));
  }
  s.trace(4, wave(6, 94, 19, 2, 63), wave(6, 94, 41, 2, 63));
  s.trace(3, wave(6, 94, 125, 2, 40));
}

export const FESTIVALS = { carpet, wheel, windowPane, lanterns };
