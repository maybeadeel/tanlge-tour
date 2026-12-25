import { arc, box, circle, closed, curve, ellipse, flip, loop, ribbon, turn, type Path } from '../../core/geometry';
import { leaf, star, wave } from './parts';
import { aqua, coral, cream, facet, gold, green, ink, path, row, type Studio, white, wood } from './studio';

/** Drawings that belong to certain countries. They keep a chapter from looking like the one before. */

/** The open sea, for pictures that play under water. */
function sea(s: Studio) {
  s.paint(0.2, s.sea, box(-6, -6, 112, 152));
  s.paint(0.3, '#ffffff2b', facet([10, -6], [34, -6], [8, 146], [-30, 146]), facet([58, -6], [72, -6], [66, 146], [38, 146]));
  s.paper(1.2, s.hill, closed(curve([-8, 150], [-6, 112], [20, 122], [48, 114], [80, 124], [108, 110], [110, 150])));
  s.paper(1.8, '#f6d9a0', closed(curve([-8, 150], [-6, 128], [30, 132], [66, 127], [108, 133], [110, 150])));
}

function truck(s: Studio) {
  s.skyScene();
  const crown = path([10, 30], [18, 13], [34, 20], [50, 8], [66, 20], [82, 13], [90, 30]);
  const body = box(14, 30, 72, 74, 5);
  const glass = box(22, 57, 56, 21, 4);
  const gem = facet([50, 34], [62, 43], [50, 52], [38, 43]);
  s.paper(2.8, ink, box(18, 106, 15, 24, 4), box(67, 106, 15, 24, 4));
  s.paper(3.4, s.red, closed(crown));
  s.paint(3.5, gold, circle(18, 21, 3), circle(34, 26, 3), circle(50, 18, 4.5), circle(66, 26, 3), circle(82, 21, 3));
  s.paper(4, s.base, body);
  s.paper(4.4, gold, box(14, 30, 72, 4, 1), box(14, 52, 72, 3, 1), box(14, 80, 72, 3, 1));
  s.paint(4.5, cream, ...row(9, (i) => facet([16 + i * 8, 100], [20 + i * 8, 95], [24 + i * 8, 100])));
  s.paper(4.8, coral, gem);
  s.paint(4.9, cream, star(50, 43, 6, 8, 0.6));
  s.paint(4.6, aqua, star(25, 43, 7, 6, 0.55), star(75, 43, 7, 6, 0.55));
  s.paper(5, ink, glass);
  s.paint(5.1, '#9fe3f0', box(25, 60, 23, 15, 3), box(52, 60, 23, 15, 3));
  s.paper(5.6, cream, circle(28, 92, 8), circle(72, 92, 8));
  s.paint(5.7, gold, circle(28, 92, 5), circle(72, 92, 5));
  s.paper(6, wood, box(7, 104, 86, 8, 3));
  s.paint(6.1, gold, ...row(8, (i) => circle(15 + i * 10, 108, 1.7)));
  s.trace(5, crown);
  s.trace(7, body);
  s.trace(4, glass);
  s.trace(1, path([50, 57], [50, 78]));
  s.trace(2, gem, circle(28, 92, 8), circle(72, 92, 8));
  s.trace(3, path([7, 109], [93, 109]));
}

function rickshaw(s: Studio) {
  s.skyScene();
  const roof = arc(50, 46, 36, 180, 360, 31);
  const body = path([14, 46], [18, 108], [82, 108], [86, 46]);
  const glass = box(24, 46, 52, 25, 5);
  s.paper(2.8, ink, box(12, 100, 12, 24, 5), box(76, 100, 12, 24, 5));
  s.paper(4, s.base, closed(body));
  s.paper(4.4, s.red, closed(roof));
  s.paint(4.5, gold, ...row(7, (i) => circle(23 + i * 9, 40, 2)));
  s.paper(5, ink, glass);
  s.paint(5.1, '#a7e7f3', box(27, 49, 21, 19, 3), box(52, 49, 21, 19, 3));
  s.paper(5.4, gold, box(17, 75, 66, 5, 2));
  s.paint(5.3, s.accent, star(29, 93, 7, 6, 0.5), star(71, 93, 7, 6, 0.5));
  s.paper(6, ink, ellipse(50, 119, 8, 14));
  s.paper(6.4, s.red, box(38, 100, 24, 10, 4));
  s.paper(6.8, cream, circle(50, 91, 8.5));
  s.paint(6.9, gold, circle(50, 91, 5.5));
  s.trace(5, roof);
  s.trace(7, body);
  s.trace(5, glass);
  s.trace(1, path([50, 46], [50, 71]));
  s.trace(2, path([16, 77], [84, 77]));
  s.trace(2, circle(50, 91, 8), ellipse(50, 119, 8, 14));
}

function elephant(s: Studio) {
  s.frame();
  const skin = '#8796c4', dark = '#6474a6';
  const head = ellipse(50, 58, 22, 26);
  const ear = curve([32, 44], [10, 28], [6, 58], [16, 84], [33, 74]);
  const trunk = curve([50, 68], [49, 98], [52, 119], [66, 124], [72, 113]);
  const tusk = curve([38, 80], [30, 93], [35, 105]);
  s.paper(3, dark, closed(ear), flip(closed(ear)));
  s.paint(3.1, coral, closed(curve([28, 49], [14, 38], [11, 58], [19, 76], [29, 70])), flip(closed(curve([28, 49], [14, 38], [11, 58], [19, 76], [29, 70]))));
  s.paper(4, skin, head);
  s.paper(4.6, cream, ribbon(tusk, 5), flip(ribbon(tusk, 5)));
  s.paper(5.2, skin, ribbon(trunk, 14));
  s.paint(5.3, dark, ...row(5, (i) => box(45, 82 + i * 7, 9, 1.6, 0.8)));
  s.paper(5.8, s.red, facet([50, 33], [59, 46], [50, 59], [41, 46]));
  s.paper(6.2, gold, star(50, 46, 7, 6, 0.55));
  s.paint(4.4, ink, circle(37, 62, 2.6), circle(63, 62, 2.6));
  s.trace(5, head);
  s.trace(4, ear, flip(ear));
  s.trace(3, trunk);
  s.trace(1, tusk, flip(tusk));
  s.trace(2, facet([50, 36], [58, 46], [50, 57], [42, 46]));
}

function fish(s: Studio) {
  sea(s);
  const body = ellipse(46, 70, 32, 24);
  const tail = path([76, 62], [94, 46], [89, 70], [94, 94], [76, 78]);
  const top = curve([45, 46], [51, 28], [67, 33], [64, 50]);
  const fin = curve([45, 94], [51, 110], [62, 105], [59, 92]);
  const weed = curve([12, 133], [17, 121], [10, 109], [16, 98]);
  s.paper(2.4, green, ribbon(weed, 5), ribbon(curve([86, 133], [81, 122], [88, 111]), 5));
  s.paper(3, s.accent, closed(tail), closed(top), closed(fin));
  s.paper(4, s.red, body);
  s.paper(4.6, cream, ribbon(curve([37, 47], [34, 70], [37, 93]), 6), ribbon(curve([58, 48], [55, 70], [58, 92]), 6));
  s.paper(5, white, circle(24, 64, 6));
  s.paint(5.1, ink, circle(23, 64, 3));
  s.paint(5, ink, ribbon(curve([15, 76], [20, 79], [25, 78]), 1.4));
  s.paper(5.4, '#d8f6fb', circle(15, 34, 5), circle(27, 20, 6), circle(12, 15, 3));
  s.trace(7, body);
  s.trace(4, tail);
  s.trace(2, top, fin, weed);
  s.trace(2, curve([37, 47], [34, 70], [37, 93]), curve([56, 47], [53, 70], [56, 93]));
  s.trace(1, circle(24, 64, 5), circle(15, 34, 5), circle(27, 20, 6), curve([86, 133], [81, 122], [88, 111]));
}

function turtle(s: Studio) {
  sea(s);
  const shell = ellipse(50, 72, 28, 32);
  const head = curve([42, 42], [41, 22], [50, 14], [59, 22], [58, 42]);
  const front = curve([28, 52], [7, 34], [5, 52], [23, 64]);
  const back = curve([27, 90], [11, 104], [18, 118], [36, 100]);
  const plate = facet([50, 58], [62, 65], [62, 79], [50, 86], [38, 79], [38, 65]);
  s.paper(2.6, green, closed(front), flip(closed(front)), closed(back), flip(closed(back)), leaf([50, 100], [50, 118], 4));
  s.paper(3, '#5fc98a', closed(head));
  s.paint(3.1, ink, circle(45, 25, 2), circle(55, 25, 2));
  s.paper(4, s.base, shell);
  s.paper(4.5, s.accent, ellipse(50, 72, 23, 27));
  s.paper(5, s.red, plate);
  s.paint(5.1, cream, star(50, 72, 8, 6, 0.5));
  const spokes = [path([50, 58], [50, 40]), path([50, 86], [50, 104]), path([62, 65], [75, 58]), path([62, 79], [75, 86]), path([38, 65], [25, 58]), path([38, 79], [25, 86])];
  s.paint(4.8, cream, ...spokes.map((line) => ribbon(line, 1.6)));
  s.trace(7, shell);
  s.trace(3, head, front, flip(front));
  s.trace(2, back, flip(back));
  s.trace(4, plate);
  s.trace(1, ...spokes);
}

function icecream(s: Studio) {
  s.frame();
  const low = arc(50, 66, 30, 180, 360, 30);
  const high = arc(50, 43.6, 20, 180, 360, 24);
  const cone = path([27, 66], [50, 130], [73, 66]);
  s.paper(2.8, wood, ribbon(path([62, 32], [78, 8]), 6));
  s.paper(3.2, coral, circle(50, 16, 6));
  s.paper(3.8, s.accent, closed(high));
  s.paper(4.2, s.red, closed(low));
  s.paint(4.3, cream, ...row(9, (i) => turn(box(30 + i * 5, 46 + (i * 7) % 13, 5, 1.8, 0.9), i * 47, 32 + i * 5, 47 + (i * 7) % 13)));
  s.paper(4.8, '#e9a34f', closed(cone));
  s.paint(4.9, wood, ribbon(path([35, 88], [59, 106]), 1.6), ribbon(path([65, 88], [41, 106]), 1.6));
  s.paper(5.4, '#f6c06b', box(19, 63, 62, 8, 4));
  s.trace(4, low);
  s.trace(4, high);
  s.trace(4, cone);
  s.trace(3, path([17, 66], [83, 66]));
  s.trace(1, path([35, 88], [59, 106]), path([65, 88], [41, 106]), path([64, 26.5], [78, 8]));
  s.trace(2, wave(24, 76, 54, 3, 26));
  s.trace(1, circle(50, 16, 6));
}

function cactus(s: Studio) {
  s.skyScene();
  const trunk = curve([40, 112], [40, 74], [40, 40], [50, 27], [60, 40], [60, 74], [60, 112]);
  const left = curve([40, 87], [21, 82], [14, 64], [15, 48], [22, 42], [29, 48], [30, 62], [40, 70]);
  const right = curve([60, 76], [79, 71], [86, 53], [85, 38], [78, 32], [71, 38], [70, 51], [60, 58]);
  const pot = path([32, 112], [36, 132], [64, 132], [68, 112]);
  s.paper(3, '#2f9e6b', closed(left), closed(right));
  s.paper(3.6, green, closed(trunk));
  s.paint(3.7, '#d6f3b4', ...row(6, (i) => box(49.4, 46 + i * 10, 1.4, 5, 0.7)), ...row(3, (i) => box(21, 52 + i * 8, 1.3, 4, 0.6)), ...row(3, (i) => box(77, 42 + i * 8, 1.3, 4, 0.6)));
  s.paper(4.2, coral, ...row(5, (i) => turn(ellipse(50, 17, 3.4, 6), i * 72, 50, 23)));
  s.paper(4.6, gold, circle(50, 23, 3));
  s.paper(5, s.red, closed(pot));
  s.paper(5.4, s.accent, box(27, 108, 46, 8, 3));
  s.trace(6, trunk);
  s.trace(4, left, right);
  s.trace(3, pot);
  s.trace(2, path([27, 112], [73, 112]), path([50, 44], [50, 98]), circle(50, 23, 6));
}

function owl(s: Studio) {
  s.frame();
  const body = loop([50, 22], [74, 28], [82, 60], [74, 104], [50, 116], [26, 104], [18, 60], [26, 28]);
  const tuft = path([26, 28], [20, 9], [42, 23]);
  const wing = curve([19, 56], [31, 78], [27, 104]);
  s.paper(2.4, wood, box(6, 121, 88, 7, 3));
  s.paper(2.8, green, leaf([84, 121], [96, 106], 4), leaf([14, 121], [4, 107], 4));
  s.paper(3, s.base, closed(tuft), flip(closed(tuft)));
  s.paper(3.6, s.base, body);
  s.paper(4, cream, ellipse(50, 90, 18, 23));
  s.paint(4.1, s.accent, ...row(9, (i) => facet([40 + (i % 3) * 8, 80 + Math.floor(i / 3) * 9], [44 + (i % 3) * 8, 86 + Math.floor(i / 3) * 9], [48 + (i % 3) * 8 - 8 + 4, 80 + Math.floor(i / 3) * 9])));
  s.paper(4.4, s.red, closed(wing), flip(closed(wing)));
  s.paper(5, cream, circle(37, 48, 12), circle(63, 48, 12));
  s.paper(5.4, gold, circle(37, 48, 8), circle(63, 48, 8));
  s.paint(5.5, ink, circle(37, 48, 5), circle(63, 48, 5));
  s.paint(5.6, white, circle(35, 46, 1.6), circle(61, 46, 1.6));
  s.paper(6, coral, facet([44, 61], [56, 61], [50, 74]));
  s.trace(7, body);
  s.trace(2, tuft, flip(tuft), wing, flip(wing));
  s.trace(3, circle(37, 48, 11), circle(63, 48, 11));
  s.trace(2, facet([43, 62], [57, 62], [50, 75]));
  s.trace(1, wave(37, 63, 86, 3, 20), wave(37, 63, 99, 3, 20));
  s.trace(3, path([7, 124.5], [93, 124.5]));
}

function whale(s: Studio) {
  s.skyScene(true);
  const body = curve([76, 61], [62, 60], [44, 51], [22, 56], [9, 78], [20, 99], [48, 106], [72, 93], [84, 61]);
  const fluke = loop([80, 64], [66, 52], [61, 34], [75, 37], [80, 47], [85, 37], [94, 35], [92, 53]);
  const belly = curve([9.5, 84], [34, 91], [58, 89], [79, 78]);
  const spout: [Path, Path] = [curve([26, 53], [25, 36], [16, 26], [9, 37]), curve([35, 51], [36, 34], [46, 25], [53, 36])];
  s.paper(3, '#d8f6fb', ...spout.map((line) => ribbon(line, 5)));
  s.paper(3.6, '#3f7fc4', fluke);
  s.paper(4, '#3f7fc4', closed(body));
  s.paper(4.5, cream, closed(curve([9.5, 84], [34, 91], [58, 89], [79, 78], [68, 96], [48, 106], [20, 99])));
  s.paint(4.6, s.hill, ribbon(curve([20, 96], [36, 99], [54, 96]), 1.4), ribbon(curve([26, 101], [40, 103], [54, 101]), 1.4));
  s.paper(5, white, circle(24, 71, 5));
  s.paint(5.1, ink, circle(24, 71, 2.8));
  s.paper(5.4, '#2c5f9e', leaf([44, 92], [58, 112], 6));
  s.trace(8, body);
  s.trace(5, fluke);
  s.trace(3, belly);
  s.trace(2, ...spout);
  s.trace(1, circle(24, 71, 5));
  s.trace(4, wave(5, 95, 121, 2.4, 30));
}

function windmill(s: Studio) {
  s.skyScene();
  const tower = path([45, 66], [36, 128]);
  const dome = arc(50, 66, 16, 180, 360, 18);
  const arm = path([50, 6], [50, 106]);
  const blade = path([50, 29], [60, 29], [60, 12], [50, 12]);
  const angles = [45, 135, 225, 315];
  s.paper(3, cream, facet([44, 64], [56, 64], [65, 128], [35, 128]));
  s.paper(3.4, s.red, closed(dome));
  s.paint(3.3, s.base, box(45, 82, 10, 12, 5));
  s.paper(3.6, wood, box(45, 110, 10, 18, 5));
  s.paper(5, wood, turn(box(48.7, 6, 2.6, 100, 1), 45, 50, 56), turn(box(48.7, 6, 2.6, 100, 1), 135, 50, 56));
  s.paper(5.4, s.accent, ...angles.map((a) => turn(box(50, 11, 11, 19, 1), a, 50, 56)));
  s.paint(5.5, white, ...angles.flatMap((a) => row(3, (i) => turn(box(51.5, 14 + i * 5.5, 8, 1.4, 0.5), a, 50, 56))));
  s.paper(6, gold, circle(50, 56, 4.5));
  s.trace(4, dome);
  s.trace(3, path([34, 66], [66, 66]), path([20, 128], [80, 128]));
  s.trace(3, tower, flip(tower));
  s.trace(4, turn(arm, 45, 50, 56), turn(arm, 135, 50, 56));
  s.trace(2, ...angles.map((a) => turn(blade, a, 50, 56)));
  s.trace(2, path([45, 128], [45, 110], [55, 110], [55, 128]));
}

export const LOCALS = { truck, rickshaw, elephant, fish, turtle, icecream, cactus, owl, whale, windmill };
