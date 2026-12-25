import {
  arc, box, circle, closed, curve, ellipse, flip, join, line, ribbon, turn, type Point,
} from '../../core/geometry';
import { below, cloud, leaf, wave } from './parts';
import { aqua, coral, cream, facet, gold, green, ink, path, plum, row, type Studio, white, wood } from './studio';

function mountain(s: Studio, flat = false) {
  s.skyScene(true);
  const x = 38 + (s.variant * 7 + 12) % 24, y = flat ? 44 : 25 + s.variant % 5;
  const ridge = path([6, 95], [22, 78], [x - 13, 58], [x - 9, y + 19], [x, y], [x + 13, y + 24], [76, 71], [94, 95]);
  const table = path([6, 95], [19, 74], [22, 47], [40, 46], [57, 47], [77, 45], [83, 76], [94, 95]);
  const edge = flat ? table : ridge;
  s.paper(2.7, s.hill, below(path([-6, 82], [13, 58], [39, 76], [89, 52], [106, 72]), 99));
  s.paper(3, s.base, below(edge, 100));
  if (flat) {
    s.paint(3.1, plum, facet([22, 47], [40, 46], [30, 90], [17, 82]), facet([77, 45], [83, 76], [94, 95], [68, 78]));
    const cliff = path([20, 61], [37, 67], [61, 61], [80, 64]);
    s.paper(4, cream, ribbon(cliff, 3), cloud(72, 46, 1.6));
    s.trace(3, cliff);
    s.trace(1, path([40, 46], [34, 86]), path([57, 47], [60, 86]));
  } else {
    const tail = path([x - 13, 58], [x - 6, 53], [x - 1, 61], [x + 4, 46], [x + 14, y + 26]);
    s.paint(3.1, ink, facet([x, y], [x + 13, y + 24], [76, 71], [94, 95], [x + 13, 90], [x - 1, 61]));
    s.paper(4, white, closed(join(tail, path([x + 13, y + 24], [x, y], [x - 9, y + 19]))));
    s.paint(4.1, '#c2e5ff', facet([x, y], [x + 13, y + 24], [x + 4, 46]));
    s.trace(2, tail);
    s.trace(2, path([x - 1, 61], [x - 5, 73], [x - 11, 87]));
  }
  const bank = curve([5, 89], [25, 85], [48, 93], [71, 85], [95, 89]);
  s.paper(5, green, below(bank, 107));
  s.water(100, 6);
  for (const [a, b, r] of [[15, 94, 11], [25, 96, 17], [82, 94, 12], [90, 95, 15]]) {
    s.paper(7, '#135855', facet([a - 5, b], [a, b - r], [a + 5, b]));
  }
  s.paper(7.5, cream, cloud(14, 53), cloud(81, 61));
  s.trace(7, edge);
  s.trace(4, bank);
  s.trace(3, circle(s.variant % 2 ? 21 : 79, 20 + s.variant % 6, 12));
  s.trace(3, wave(6, 94, 103, 2.5, 33), wave(9, 91, 117, 2, 33, 13));
  s.trace(2, wave(24, 76, 129, 2, 33));
}

function mosque(s: Studio, marble = false) {
  s.skyScene();
  const side = marble ? white : '#bb4c38', front = marble ? cream : '#ed8250';
  const dome = (x: number, y: number, r: number) => {
    const top = curve([x - r, y], [x - r, y - 0.82 * r], [x, y - 1.8 * r], [x + r, y - 0.82 * r], [x + r, y]);
    s.paper(3.5, white, closed(top));
    s.paint(3.6, '#afdbed', leaf([x, y - 1.8 * r], [x + r * 0.92, y], r * 0.23, -r * 0.26));
    s.paper(4, gold, circle(x, y - 1.8 * r - 2.3, 2), box(x - 0.6, y - 1.8 * r - 7, 1.2, 8));
    s.trace(r > 10 ? 3 : 2, top);
  };
  const height = marble ? 69 : 75;
  s.paper(4.1, side, box(10, 67, 80, 40));
  for (const x of [11, 89]) {
    s.paper(4.5, side, box(x - 4, 99 - height, 8, height + 8));
    s.paper(4.6, white, closed(arc(x, 99 - height, 5, 180, 360, 8)));
    s.paint(4.7, gold, circle(x, 89 - height, 1.4));
    s.paper(4.8, cream, ...row(4, (i) => box(x - 6, 99 - height + i * 19, 12, 3)));
    s.trace(5, box(x - 4, 99 - height, 8, height + 8, 2));
  }
  dome(50, 51, 15);
  dome(25, 67, 6);
  dome(75, 67, 6);
  s.paper(5, front, box(34, 51, 32, 56));
  s.paper(5.3, cream, box(32, 51, 36, 3), box(16, 67, 18, 2), box(66, 67, 18, 2));
  const gate = (x: number, y: number, w: number) => path([x - w, 105], [x - w, y + 10], [x, y], [x + w, y + 10], [x + w, 105]);
  const door = gate(50, 62, 10);
  s.paper(6, ink, closed(door), closed(gate(25, 76, 6)), closed(gate(75, 76, 6)));
  s.paper(6.4, cream, ribbon(door, 2.2));
  s.paper(7, gold, box(4, 105, 92, 4));
  s.paper(7.3, aqua, facet([43, 110], [57, 110], [76, 143], [24, 143]));
  s.paint(7.4, white, ...row(4, (i) => box(42 - i * 2, 115 + i * 7, 16 + i * 4, 1)));
  s.trace(3, path([34, 105], [34, 51], [66, 51], [66, 105]));
  s.trace(3, door);
  s.trace(1, path([15, 67], [34, 67]), path([66, 67], [85, 67]));
  s.trace(4, path([7, 107], [93, 107]));
  s.trace(2, path([29, 133], [43, 113], [57, 113], [71, 133]));
}

function spire(s: Studio, style: 'minar' | 'spire' | 'beacon' | 'clock') {
  const minar = style === 'minar', beacon = style === 'beacon', clock = style === 'clock';
  s.skyScene(beacon, false);
  const h = beacon ? 52 : clock ? 37 : 25;
  const w = minar ? 6 : beacon ? 12 : clock ? 15 : 7;
  const base = clock ? 15 : beacon ? 20 : minar ? 15 : 8;
  const shaft = facet([50 - w, h], [50 + w, h], [50 + base, 106], [50 - base, 106]);
  const fill = clock ? gold : white;
  s.paper(3, fill, shaft);
  s.paint(3.1, clock ? '#c6812d' : '#adcee5', facet([50, h], [50 + w, h], [50 + base, 106], [50, 106]));
  if (clock || beacon) s.trace(8, facet([50 - w, h], [50 + w, h], [50 + base, 99], [50 - base, 99]));
  else s.trace(3, path([43, 37], [50 - base, 104]), path([57, 37], [50 + base, 104]));
  if (clock || beacon) {
    s.paper(4, beacon ? coral : s.base, facet([50 - w - 3, h], [50, h - 24], [50 + w + 3, h]));
    s.trace(2, path([50 - w, h], [50, h - 24], [50 + w, h]));
    if (clock) {
      s.paper(4.5, ink, circle(50, 53, 13));
      s.paper(4.8, white, circle(50, 53, 11));
      s.paint(4.9, ink, ribbon(path([50, 45], [50, 53], [57, 57]), 2));
      s.paint(4.9, ink, ...row(12, (i) => turn(box(49.5, 43, 1, 1.7), i * 30, 50, 53)));
      s.trace(3, circle(50, 53, 11));
      s.trace(1, ...[42, 50, 58].map((x) => path([x, 74], [x, 99])));
      s.paper(5, ink, ...[42, 50, 58].map((x) => box(x - 2, 74, 4, 25, 2)));
    } else {
      s.paper(4.6, gold, box(39, 39, 22, 12, 1));
      s.paper(5, ink, box(33, 49, 34, 4));
      s.paper(5.3, coral, facet([37, 61], [63, 61], [65, 72], [35, 72]), facet([34, 83], [66, 83], [68, 94], [32, 94]));
      s.trace(1, ...[61, 72, 83, 94].map((y) => path([38 - (y - 52) / 7, y], [62 + (y - 52) / 7, y])));
      s.paper(5.8, amber, circle(50, 45, 4));
    }
  } else {
    if (minar) {
      const jade = '#065244';
      // Tapered concrete ribs, green glass, and a lantern below the finial.
      s.paint(3.2, jade, facet([46, h], [54, h], [61, 98], [39, 98]));
      s.paint(3.3, '#149f83', facet([47, h], [50, h], [50, 98], [41, 98]));
      s.paint(3.4, white, ...[-1, 1].map((side) => ribbon(path([50 + side * 2, h], [50 + side * 5, 97]), 1.8)));
      s.paper(3.5, jade, box(44, 18, 12, 14, 2));
      s.paint(3.6, cream, ...row(3, (i) => box(45 + 3.8 * i, 19, 2, 13)));
      s.paper(3.8, white, closed(arc(50, 19, 7, 180, 360, 6)));
      s.paper(4, jade, box(49, 6, 2, 9), box(42, 18, 16, 2, 1));
      s.paper(4.1, gold, circle(50, 7, 1.9));
    } else {
      s.paper(3.8, ink, box(49, 7, 2, 25));
      s.paper(4, cream, ellipse(50, h, 9, 7));
    }
    s.trace(2, circle(50, h, 8));
    s.trace(1, path([50, 6], [50, 17]));
    const tiers = minar ? [37, 48, 59, 70] : [37, 49, 75];
    for (const y of tiers) {
      const reach = minar ? 10 + (y - 37) / 7 : y === 49 ? 20 : 18;
      s.paper(4.2, minar ? cream : s.red, box(50 - reach, y - 2, reach * 2, minar ? 3.5 : 6, 1.5));
      s.paint(4.3, minar ? s.base : ink, box(51 - reach, y, reach * 2 - 2, 1.3));
      const span = minar ? 18 : reach;
      s.trace(2, path([50 - span, y], [50 + span, y]));
    }
    if (minar) {
      for (const i of [-3, 3, -2, 2, -1, 1, 0]) {
        const x = 50 + i * 10;
        const y = 72 + Math.abs(i) * 3;
        const z = 5.8 - Math.abs(i) * 0.25;
        s.paper(z, i % 2 ? '#e8f6ee' : cream, leaf([50, 108], [x, y], 8.5));
        s.paint(z + 0.1, '#9acfc6', leaf([50, 108], [x, y + 3], 3, -2));
      }
      s.paint(5.95, '#065244', closed(arc(50, 105, 6, 180, 360, 12)));
      s.trace(2, path([23, 104], [24, 82], [38, 91]), path([62, 91], [76, 82], [77, 104]));
    }
  }
  s.paper(6, s.base, box(14, 104, 72, 8, 3));
  s.paper(6.5, cream, box(7, 110, 86, 6, 2));
  s.trace(4, path([8, 105], [92, 105]), path([8, 116], [92, 116]));
  s.trace(3, circle(19, 35, 12));
  s.paper(2.8, s.night ? cream : gold, circle(19, 35, 12));
  s.paper(4, white, cloud(76, 22, 1.3));
  s.trace(2, curve([66, 22], [74, 11], [85, 16], [90, 22]));
  s.trace(3, wave(12, 88, 128, 3, 38));
}

const amber = '#ffdb58';

function bridge(s: Studio) {
  s.skyScene(true);
  const h = 23 + s.variant % 9;
  const cable = curve([6, 66], [24, h], [50, 53], [76, h], [94, 66]);
  const truss = path([6, 90], [25, 80], [45, 90], [65, 80], [86, 90]);
  s.paper(3.3, ink, ribbon(cable, 3));
  for (const x of [24, 76]) {
    s.paper(4, coral, box(x - 5, h - 6, 10, 117 - h, 2));
    s.paint(4.1, plum, box(x + 1, h - 6, 3, 116 - h));
    s.paper(4.3, cream, ...[h, h + 20, h + 40, 99].map((y) => box(x - 6, y, 12, 3)));
    s.trace(6, box(x - 5, h - 6, 10, 117 - h, 2));
  }
  const hangers = [35, 45, 55, 65].map((x) => path([x, 53 - Math.max(0, (Math.abs(x - 50) - 5))], [x, 79]));
  s.paint(4.7, ink, ...hangers.map((p) => ribbon(p, 1.6)));
  s.paper(5, ink, box(2, 76, 96, 15, 2));
  s.paint(5.1, s.red, ribbon(truss, 4));
  s.paper(5.5, gold, box(2, 75, 96, 5));
  s.water(107, 6);
  s.trace(6, cable);
  s.trace(1, ...hangers);
  s.trace(4, path([5, 78], [95, 78]), path([5, 91], [95, 91]));
  s.trace(3, wave(5, 95, 112, 2, 30), wave(12, 88, 126, 2, 44));
}

function pagoda(s: Studio) {
  s.skyScene();
  s.paper(3.2, ink, box(49, 6, 2, 27));
  s.paper(3.5, gold, circle(50, 10, 3), circle(50, 16, 2));
  for (let i = 0; i < 3; i++) {
    const y = 34 + i * 27, w = 18 + i * 9;
    const roof = curve([50 - w - 5, y - 4], [50 - w / 2, y - 6], [50, y - 16], [50 + w / 2, y - 6], [50 + w + 5, y - 4]);
    const wall = box(56 - w, y, (w - 6) * 2, 25);
    const z = 3.8 + i;
    s.paper(z, coral, wall);
    s.paint(z + 0.1, ink, ...row(3, (k) => box(47 + (k - 1) * (w - 10), y + 5, 6, 18, 3)));
    s.paper(z + 0.4, s.base, closed(join(roof, path([50 + w, y + 3], [50 - w, y + 3]))));
    s.paint(z + 0.5, amber, ribbon(roof, 2));
    s.trace(3 + i, roof);
    s.trace(2, path([50 - w, y + 3], [50 + w, y + 3]));
    s.trace(1, path([56 - w, y + 3], [56 - w, y + 17]), path([44 + w, y + 3], [44 + w, y + 17]));
  }
  const step = path([7, 113], [93, 113]);
  s.paper(7, cream, box(4, 110, 92, 8));
  s.paper(7.5, s.hill, box(13, 117, 74, 5), box(8, 122, 84, 5));
  s.trace(4, step);
  s.trace(3, path([11, 125], [89, 125]));
  s.trace(1, path([50, 7], [50, 18]));
}

function sail(s: Studio) {
  s.skyScene(true);
  const x = 42 + s.variant % 9;
  const mast = path([x, 12], [x, 95]);
  const main = curve([x + 6, 25], [74, 52], [87, 83]);
  const jib = curve([x - 6, 39], [20, 56], [10, 85]);
  const hull = path([6, 94], [93, 94], [76, 113], [24, 113], [6, 94]);
  s.paper(3.5, wood, ribbon(mast, 3));
  s.paper(4, white, closed(join(main, path([x + 6, 83], [x + 6, 25]))));
  s.paper(4.5, gold, closed(join(jib, path([x - 6, 85], [x - 6, 39]))));
  s.paint(4.6, s.red, facet([x + 7, 61], [79, 61], [84, 73], [x + 7, 73]));
  s.paper(5, coral, facet([x, 12], [x + 22, 18], [x, 24]));
  s.paper(5.5, ink, closed(hull));
  s.paint(5.6, white, box(11, 97, 78, 4), ...row(5, (i) => circle(26 + i * 12, 106, 2.3)));
  s.water(110, 6);
  s.trace(4, mast);
  s.trace(3, main, jib);
  s.trace(3, path([87, 83], [x + 6, 83], [x + 6, 25]), path([10, 85], [x - 6, 85], [x - 6, 39]));
  s.trace(1, path([x + 7, 66], [81, 66]));
  s.trace(2, path([x, 12], [x + 22, 18], [x, 24]));
  s.trace(6, hull);
  s.trace(4, wave(5, 95, 119, 2, 40), wave(6, 94, 128, 3, 38));
}

function village(s: Studio, fort = false) {
  s.skyScene(true);
  const x = 50;
  const houses = [x, 20, 80];
  for (const [i, cx] of houses.entries()) {
    const w = i === 0 ? 16 : 11;
    const y = i ? 54 + (i * 13 + s.variant * 7) % 16 : 38;
    const roof = fort
      ? line(1, [cx - w, y], [cx - w, y - 10], [cx - 6, y - 10], [cx - 6, y - 3], [cx + 6, y - 3], [cx + 6, y - 10], [cx + w, y - 10], [cx + w, y])
      : path([cx - w, y], [cx, y - (i ? 16 : 22)], [cx + w, y]);
    const walls = box(cx - w, y, 2 * w, 107 - y, 1);
    const z = 3 + i;
    s.paper(z, [cream, s.accent, s.red][i], walls);
    s.paper(z + 0.3, fort ? '#cc704e' : [s.red, s.base, gold][i], closed(roof));
    s.paint(z + 0.4, ink, box(cx - 6, 84, 12, 23, 5), ...row(i === 0 ? 2 : 1, (j) => box(cx - 6, y + 6 + j * 16, 12, 9, 2)));
    s.paint(z + 0.5, cream, ...row(i === 0 ? 2 : 1, (j) => box(cx - 1, y + 6 + j * 16, 2, 9)));
    if (i === 0) s.trace(2, circle(cx, y + 17, 10));
    s.trace(i === 0 ? 6 : 5, walls);
    s.trace(2, roof);
    s.trace(1, path([cx - 6, 105], [cx - 6, 85], [cx + 6, 85], [cx + 6, 105]));
  }
  s.paper(6.2, wood, box(2, 104, 96, 7));
  s.water(111, 7);
  s.trace(4, wave(6, 94, 122, 3, 39));
}

function temple(s: Studio, steps = false) {
  s.skyScene();
  const x = 50 + s.variant % 3 - 1;
  if (steps) {
    s.paper(3, '#d59961', box(x - 12, 26, 24, 23));
    s.paint(3.1, ink, box(x - 5, 32, 10, 15));
    s.trace(3, box(x - 12, 26, 24, 23));
    for (let i = 0; i < 5; i++) {
      const y = 48 + i * 13, w = 21 + 5 * i;
      s.paper(3.3 + i * 0.4, i % 2 ? '#c38d57' : '#ddb274', box(x - w, y, 2 * w, 14, 1));
      s.paint(3.4 + i * 0.4, cream, box(x - w, y, 2 * w, 2));
      s.trace(i < 2 ? 2 : 3, path([x - w - 3, y + 4], [x + w + 3, y + 4]));
    }
    s.paper(6, cream, facet([x - 6, 48], [x + 6, 48], [x + 16, 115], [x - 16, 115]));
    s.paint(6.1, wood, ...row(12, (i) => box(x - 6 - i * 0.8, 52 + i * 5, 12 + i * 1.6, 1)));
    const side = path([x - 36, 111], [x - 16, 40], [x - 5, 40], [x - 16, 111]);
    s.trace(6, side, flip(side, x));
  } else {
    const roof = facet([8, 55], [x, 26], [92, 55]);
    s.paper(3, '#855056', box(14, 52, 72, 56));
    for (let i = 0; i < 5; i++) {
      const cx = 18 + i * 16;
      s.paper(4, cream, box(cx - 5, 55, 10, 55, 2));
      s.paint(4.1, '#db9864', box(cx + 1, 55, 3, 55));
      s.trace(2, path([cx, 55], [cx, 109]));
    }
    s.paper(5, gold, roof, box(7, 52, 86, 8, 1));
    s.paint(5.1, cream, facet([23, 49], [x, 33], [77, 49]));
    s.trace(7, roof);
    s.trace(3, path([10, 68], [90, 68]));
  }
  s.paper(6.7, cream, box(5, 109, 90, 7, 2), box(1, 116, 98, 5));
  s.trace(4, path([5, 111], [95, 111]));
  s.trace(3, circle(s.variant % 2 ? 21 : 79, 20 + s.variant % 6, 12));
}

function oasis(s: Studio, desert = false) {
  s.skyScene(false, false);
  const bend = 32 + s.variant % 8;
  const trunk = curve([14, 119], [21, 83], [bend, 49]);
  s.paper(3, desert ? '#e29346' : s.sea, below(wave(-5, 105, 85, 5, 94)));
  s.paper(3.5, desert ? '#ffbd61' : aqua, below(wave(-5, 105, 101, 6, 147)));
  s.paper(4.5, desert ? '#933a36' : cream, below(curve([-5, 105], [37, 110], [106, 129])));
  s.paper(5, wood, ribbon(trunk, 7));
  s.paint(5.1, '#ef9661', ribbon(trunk, 2));
  s.trace(3, curve([14, 115], [21, 83], [bend, 49]));
  for (const [i, tip] of ([[6, 65], [5, 40], [17, 19], [42, 13], [63, 28], [76, 57], [51, 77]] as Point[]).entries()) {
    const from: Point = [bend, 49];
    const blade = leaf(from, tip, 5.7, i < 3 ? 5 : -5);
    s.paper(6 + i * 0.2, [aqua, '#176b53', green][i % 3], blade);
    s.paint(6.1 + i * 0.2, '#b4f98b', ribbon(path(from, tip), 0.85));
    s.trace(i === 5 ? 2 : 1, path(from, tip));
  }
  s.paper(8, gold, circle(bend - 4, 53, 4), circle(bend + 3, 53, 4));
  s.trace(3, circle(78, 29, 14));
  s.paper(2, gold, circle(78, 29, 14));
  s.trace(4, wave(6, 94, 85, 5, 94), wave(6, 94, 101, 6, 147), curve([6, 115], [37, 118], [94, 128]));
}

function falls(s: Studio) {
  s.skyScene();
  const top = 40 + s.variant % 10;
  s.paper(3, green, below(wave(-4, 104, top, 4, 43)));
  s.paper(3.5, ink, below(wave(-4, 104, top + 12, 4, 43)));
  s.trace(4, wave(6, 94, top, 4, 43), wave(6, 94, top + 12, 4, 43));
  for (const [i, x] of [20, 33, 46, 59, 72, 85].entries()) {
    const flow = curve([x - 9, top - 4], [x, top + 10], [x - 3, 78], [x + 2, 111]);
    s.paper(4.2 + i * 0.2, i % 2 ? white : aqua, ribbon(flow, 16));
    s.paint(4.3 + i * 0.2, '#8fe5ff', ribbon(flow, 4));
    s.trace(3, flow);
  }
  s.water(106, 6);
  s.paper(7, white, ...row(6, (i) => cloud(i * 16 + 8, 113, 1 + i % 2 * 0.5)));
  s.trace(3, circle(s.variant % 2 ? 21 : 79, 18 + s.variant % 3, 12));
  s.trace(4, wave(6, 94, 112, 4, 33), wave(6, 94, 126, 2, 41));
}

export const SCENES = {
  mountain, table: (s: Studio) => mountain(s, true), mosque, marble: (s: Studio) => mosque(s, true),
  minar: (s: Studio) => spire(s, 'minar'), tower: (s: Studio) => spire(s, 'spire'),
  beacon: (s: Studio) => spire(s, 'beacon'), clock: (s: Studio) => spire(s, 'clock'),
  bridge, pagoda, sail, village, fort: (s: Studio) => village(s, true),
  temple, steps: (s: Studio) => temple(s, true), oasis, desert: (s: Studio) => oasis(s, true), falls,
};
