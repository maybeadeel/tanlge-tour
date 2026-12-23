import {
  arc, box, circle, closed, curve, ellipse, flip, join, line, loop, reversed, ribbon, shape, type Path, type Point,
} from '../../core/geometry';
import { print, ropes, sheet, type Picture } from '../../core/picture';
import { below, cloud, cloudLine, leaf } from './parts';

const mirrored = (path: Path): Path[] => [path, flip(path)];

const crust = curve([9, 102], [12, 84], [25, 66], [50, 57], [75, 66], [88, 84], [91, 102]);
const hollow = curve([24, 103], [34, 90], [50, 86], [66, 90], [76, 103]);
const awning = [0, 1, 2, 3, 4].map((i) => i * 20);
export const croissant: Picture = {
  id: 'croissant',
  name: 'Croissant',
  place: 'Breakfast in Paris',
  sky: '#ffe3c4',
  layers: [
    ...sheet(0.2, '#ffd2b0', circle(50, 62, 40)),
    ...sheet(0.5, '#e8474c', box(-4, 98, 108, 50)),
    ...print(0.6, 'rgba(255,255,255,0.22)', ...[0, 1, 2, 3, 4, 5].map((i) => box(2 + i * 18, 98, 9, 50)), ...[0, 1, 2].map((i) => box(-4, 102 + i * 15, 108, 7.5))),
    ...sheet(2, '#ffffff', ellipse(50, 106, 44, 19)),
    ...print(2.1, '#dfeaf8', ellipse(50, 105, 34, 13)),
    ...sheet(4, '#c26d22', loop([9, 104], [11, 88], [22, 82], [31, 98], [20, 106])),
    ...sheet(4, '#c26d22', flip(loop([9, 104], [11, 88], [22, 82], [31, 98], [20, 106]))),
    ...sheet(5, '#df8d33', ...mirrored(loop([13, 86], [20, 71], [31, 64], [40, 88], [30, 97]))),
    ...sheet(6, '#f0a443', ...mirrored(loop([25, 68], [36, 59], [46, 57], [48, 86], [37, 90]))),
    ...sheet(7, '#ffbd5b', loop([39, 60], [50, 54], [61, 60], [62, 85], [50, 90], [38, 85])),
    ...print(7.1, '#ffd88d', leaf([44, 61], [45, 82], 2.4, -1.5), leaf([53, 59], [54, 80], 1.8, 1)),
    ...print(6.1, '#ffc772', leaf([33, 65], [40, 83], 1.8, -1), leaf([67, 65], [60, 83], 1.8, 1)),
    ...print(5.1, '#f2ab55', leaf([21, 75], [30, 90], 1.6, -1), leaf([79, 75], [70, 90], 1.6, 1)),
    ...sheet(1.5, '#ffffff', ...[34, 50, 66].map((x) => ribbon(curve([x, 50], [x - 4, 43], [x + 3, 36], [x - 2, 28]), 2.6))),
    ...sheet(3, '#ffffff', ...awning.map((x) => closed(join(line(0, [x, -4], [x + 20, -4], [x + 20, 12]), arc(x + 10, 12, 10, 0, 180, 7))))),
    ...sheet(3.2, '#2d62d3', ...awning.filter((_, i) => i % 2 === 0).map((x) => closed(join(line(0, [x, -4], [x + 20, -4], [x + 20, 12]), arc(x + 10, 12, 10, 0, 180, 7))))),
  ],
  lines: [
    ...ropes(4, ['orange', 'yellow', 'red', 'brown'], crust),
    ...ropes(2, ['orange', 'brown', 'red'], hollow),
    ...ropes(1, ['yellow', 'brown'], line(0, [9, 102], [24, 103]), line(0, [91, 102], [76, 103])),
    ...ropes(1, ['yellow', 'red', 'pink', 'orange'], curve([25, 66], [32, 78], [34, 90]), curve([41, 58.5], [44, 72], [43, 87]), curve([59, 58.5], [56, 72], [57, 87]), curve([75, 66], [68, 78], [66, 90])),
    ...ropes(3, ['blue', 'sky', 'teal'], arc(50, 105, 45, 6, 174, 22)),
    ...ropes(2, ['purple', 'blue', 'sky'], arc(50, 106, 30, 20, 160, 12)),
    ...ropes(1, ['sky', 'purple', 'teal'], curve([36, 48], [31, 41], [38, 34], [33, 26]), curve([50, 47], [45, 40], [54, 32], [49, 23]), curve([64, 48], [59, 41], [68, 34], [63, 26])),
    ...ropes(1, ['blue', 'red', 'sky'], join(...awning.slice(0, 3).map((x) => arc(x + 14, 9, 9, 180, 0, 7))), arc(72, 9, 11, 180, 0, 7)),
  ],
};

const envelope = loop([50, 12], [70, 18], [83, 36], [82, 57], [69, 77], [59, 90], [41, 90], [31, 77], [18, 57], [17, 36], [30, 18]);
const goreLeft = curve([50, 12], [36, 22], [31, 45], [36, 68], [46, 90]);
const goreMiddle = curve([50, 12], [44.5, 24], [43, 45], [45, 68], [48.5, 90]);
const hillLine = curve([-4, 122], [16, 113], [40, 116], [64, 124], [104, 112]);
export const balloon: Picture = {
  id: 'balloon',
  name: 'Hot-Air Balloon',
  place: 'Over Provence',
  sky: '#aadcf2',
  layers: [
    ...sheet(0, '#c5e9f7', circle(50, 50, 46)),
    ...sheet(0.5, '#ffe07a', circle(88, 16, 11)),
    ...sheet(1, '#ffffff', cloud(12, 84, 1.3), cloud(92, 76, 1.2)),
    ...sheet(1.2, '#eaf7fc', cloud(10, 18, 0.9)),
    ...sheet(1.5, '#6cbf84', below(curve([-4, 112], [24, 104], [52, 112], [80, 102], [104, 108]))),
    ...sheet(2, '#9b7bd6', below(hillLine)),
    ...print(2.1, '#b79be8', ...[0, 1, 2, 3, 4, 5].map((i) => ribbon(curve([-6 + i * 20, 144], [8 + i * 16, 130], [20 + i * 13, 117 + (i > 3 ? 2 : 0)]), 2.4))),
    ...sheet(3, '#7a4527', ribbon(line(0, [43, 94], [44, 108]), 1.4), ribbon(line(0, [57, 94], [56, 108]), 1.4)),
    ...sheet(4, '#c98a45', shape(3, [41, 106], [59, 106], [57, 121], [43, 121])),
    ...print(4.1, '#a86c2f', box(41.5, 110, 17, 1.3), box(42, 114, 16, 1.3), box(46, 107, 1.2, 13), box(52.8, 107, 1.2, 13)),
    ...sheet(5, '#8c5326', ribbon(line(0, [41, 106.5], [59, 106.5]), 3)),
    ...sheet(5, '#a92a3a', shape(1, [41, 89], [59, 89], [57, 97], [43, 97])),
    ...sheet(6, '#ee4549', envelope),
    ...sheet(7, '#fff0d2', closed(join(goreLeft, reversed(flip(goreLeft))))),
    ...sheet(8, '#2d62d3', closed(join(goreMiddle, reversed(flip(goreMiddle))))),
    ...sheet(9, '#ffbe2e', closed(join(curve([17.5, 44], [50, 52], [82.5, 44]), curve([82.8, 55], [50, 63.5], [17.6, 55])))),
    ...print(9.1, '#ee4549', ...[-26, -13, 0, 13, 26].map((d) => circle(50 + d, 57.6 - (d / 26) ** 2 * 5.6, 3))),
  ],
  lines: [
    ...ropes(5, ['red', 'pink', 'orange', 'purple'], envelope),
    ...ropes(2, ['sky', 'blue', 'teal'], goreLeft, flip(goreLeft)),
    ...ropes(1, ['yellow', 'orange', 'red'], curve([18, 44], [50, 52], [82, 44]), curve([18, 55], [50, 63.5], [82, 55])),
    ...ropes(1, ['brown', 'green'], line(0, [42, 90], [43, 106]), line(0, [58, 90], [57, 106])),
    ...ropes(2, ['orange', 'brown', 'yellow'], shape(3, [40, 106], [60, 106], [57, 122], [43, 122])),
    ...ropes(1, ['green', 'purple', 'teal'], curve([5, 118], [16, 113.5], [30, 114], [43, 116]), curve([58, 121], [74, 121], [95, 113])),
    ...ropes(1, ['sky', 'teal'], cloudLine(16, 98, 1.1), cloudLine(84, 92, 1.1)),
  ],
};

const wheel = (x: number): Path => circle(x, 104, 19);
export const bicycle: Picture = {
  id: 'bicycle',
  name: 'Bicycle',
  place: 'A Sunday ride',
  sky: '#ffe8d2',
  layers: [
    ...print(0, '#ffdcbf', ...[0, 1, 2, 3, 4].map((i) => box(i * 24 - 2, 0, 12, 140))),
    ...sheet(0.6, '#cfa57a', box(-4, 124, 108, 24)),
    ...print(0.7, '#bd9064', ...[0, 1, 2, 3, 4, 5].map((i) => box(i * 19 - 3, 130, 13, 3.4, 1)), ...[0, 1, 2, 3, 4, 5].map((i) => box(i * 19 - 12, 136, 13, 3.4, 1))),
    ...sheet(1, '#ffffff', box(12, 8, 38, 40, 2)),
    ...sheet(1.4, '#8fd3ee', box(16, 12, 14, 32, 1), box(32, 12, 14, 32, 1)),
    ...print(1.5, '#c9ecf8', shape(0, [16, 30], [30, 14], [30, 22], [16, 38]), shape(0, [32, 30], [46, 14], [46, 22], [32, 38])),
    ...sheet(2, '#2d62d3', box(1, 6, 11, 44, 1), box(50, 6, 11, 44, 1)),
    ...print(2.1, '#2450b4', ...[0, 1, 2, 3, 4, 5].flatMap((i) => [box(3, 10 + i * 6.5, 7, 3, 0.5), box(52, 10 + i * 6.5, 7, 3, 0.5)])),
    ...sheet(3, '#c46a3a', box(12, 47, 38, 8, 2)),
    ...sheet(3.5, '#4bb06c', loop([10, 48], [16, 41], [24, 43], [31, 40], [38, 43], [46, 41], [52, 48], [40, 51], [22, 51])),
    ...sheet(4, '#ff6f91', circle(17, 44, 3), circle(27, 43, 3), circle(36, 44.5, 3), circle(45, 44, 3)),
    ...sheet(5, '#2b2f55', ribbon(wheel(24), 4), ribbon(wheel(76), 4)),
    ...sheet(5.2, '#a9b2d6', ...[24, 76].flatMap((x) => [ribbon(line(0, [x - 13, 90], [x + 13, 118]), 1), ribbon(line(0, [x + 13, 90], [x - 13, 118]), 1), ribbon(line(0, [x, 85], [x, 123]), 1)])),
    ...sheet(6, '#ee4549', ribbon(line(1, [47.5, 104], [24, 104], [38, 76]), 3.2), ribbon(line(0, [47.5, 104], [36, 68]), 3.6), ribbon(line(0, [38, 75], [67, 72]), 3.6), ribbon(line(0, [47.5, 104], [68, 76]), 3.6), ribbon(line(0, [65, 60], [76, 104]), 3.6)),
    ...sheet(7, '#ffbe2e', circle(47.5, 104, 5), circle(24, 104, 3), circle(76, 104, 3)),
    ...sheet(7, '#7a3527', loop([26, 64], [37, 62], [46, 64], [42, 69], [30, 69])),
    ...sheet(7, '#2b2f55', ribbon(curve([54, 60], [60, 56], [66, 60], [70, 58]), 3)),
    ...sheet(7.5, '#e9a94c', ribbon(line(0, [78, 66], [86, 38]), 6.5), ribbon(line(0, [85, 66], [96, 42]), 6.5)),
    ...print(7.6, '#fbd38c', ...[0, 1, 2].map((i) => ribbon(line(0, [80 + i * 2.4, 57 - i * 7], [84 + i * 2.4, 55 - i * 7]), 1.2)), ...[0, 1, 2].map((i) => ribbon(line(0, [87.5 + i * 2.6, 58 - i * 6], [91 + i * 2.6, 57 - i * 6]), 1.2))),
    ...sheet(8.5, '#d99a4e', shape(2, [70, 62], [98, 62], [94, 82], [74, 82])),
    ...print(8.6, '#b97a35', box(71, 67, 26, 1.4), box(72, 72, 24, 1.4), box(73, 77, 22, 1.4), box(78, 63, 1.4, 18), box(84, 63, 1.4, 18), box(90, 63, 1.4, 18)),
  ],
  lines: [
    ...ropes(3, ['blue', 'purple', 'sky', 'teal'], wheel(24), wheel(76)),
    ...ropes(1, ['sky', 'yellow', 'green'], line(0, [24, 104], [10.6, 117.4]), line(0, [89.4, 90.6], [62.6, 117.4])),
    ...ropes(1, ['red', 'orange', 'pink'], line(1, [47.5, 104], [24, 104], [38, 76])),
    ...ropes(1, ['orange', 'red', 'yellow'], line(0, [47.5, 104], [36, 68]), line(0, [38, 75], [68, 72])),
    ...ropes(1, ['pink', 'orange', 'yellow'], line(0, [47.5, 104], [69, 76])),
    ...ropes(1, ['red', 'green'], line(0, [65, 59], [76, 104])),
    ...ropes(1, ['brown', 'purple'], curve([25, 65], [36, 67], [47, 64])),
    ...ropes(1, ['blue', 'teal'], curve([52, 60], [59, 55], [65, 59], [72, 56])),
    ...ropes(2, ['orange', 'yellow', 'brown'], shape(2, [71, 62], [97, 62], [93, 80.5], [75, 80.5])),
    ...ropes(1, ['yellow', 'brown'], line(2, [79, 62], [84, 38], [91, 40], [87, 62])),
    ...ropes(2, ['sky', 'blue', 'teal'], box(12, 9, 38, 38, 2)),
    ...ropes(1, ['teal', 'purple'], line(0, [31, 9], [31, 47])),
    ...ropes(1, ['green', 'pink'], curve([5, 46], [16, 38], [24, 43], [33, 37], [42, 43], [56, 40])),
    ...ropes(1, ['green', 'brown', 'purple'], line(0, [5, 128], [50, 128]), line(0, [50, 128], [95, 128])),
  ],
};

const leg = curve([12, 122], [24, 102], [33, 80], [40, 56], [44.5, 34], [47, 18]);
const arch = arc(50, 122, 18, 180, 360, 19);
const legSide = (y: number): number => leg.points.reduce((best, p) => (Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best), [0, 999] as Point)[0];
const brace = (top: number, bottom: number): Path[] =>
  mirrored(line(0, [legSide(top) + 1, top], [100 - legSide(bottom) - 1, bottom]));
export const eiffelTower: Picture = {
  id: 'eiffel-tower',
  name: 'Eiffel Tower',
  place: 'Paris',
  sky: '#ffc2a3',
  layers: [
    ...sheet(0, '#ffb08c', circle(50, 58, 46)),
    ...sheet(0.6, '#ff7d5e', circle(50, 58, 33)),
    ...sheet(1.5, '#ffe6d6', cloud(14, 44, 1.3), cloud(88, 70, 1.4)),
    ...sheet(2, '#fff4ea', cloud(86, 28, 1), cloud(8, 88, 1.1)),
    ...sheet(2.5, '#57a878', below(curve([-4, 118], [20, 113], [50, 116], [80, 113], [104, 118]))),
    ...sheet(3, '#8fd08a', below(line(0, [-4, 124], [104, 124]))),
    ...sheet(3.2, '#ffe9bf', shape(0, [44, 124], [56, 124], [70, 146], [30, 146])),
    ...sheet(5, '#2f3f87', closed(join(leg, line(0, [53, 18]), reversed(flip(leg)), reversed(arch)))),
    ...sheet(5.5, '#ff9a78', closed(line(0, [40.5, 87], [59.5, 87], [55.5, 70], [44.5, 70])), closed(line(0, [46, 59], [54, 59], [51.6, 36], [48.4, 36]))),
    ...sheet(6, '#4358ab', ...brace(70, 90).map((path) => ribbon(path, 1.8)), ...brace(46, 62).map((path) => ribbon(path, 1.5))),
    ...sheet(6, '#5a70c6', ...mirrored(ribbon(line(0, [19, 114], [35, 108]), 1.6)), ...mirrored(ribbon(line(0, [25, 102], [33, 117]), 1.6))),
    ...sheet(7, '#4358ab', box(25, 91, 50, 7, 1), box(36.5, 62, 27, 6, 1), box(43.5, 29, 13, 4.5, 1)),
    ...print(7.1, '#7f92dd', ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(28 + i * 5.8, 93, 3, 3, 0.5)), ...[0, 1, 2, 3].map((i) => box(39.5 + i * 5.6, 63.7, 3, 2.6, 0.5))),
    ...sheet(7, '#4358ab', box(45.5, 14, 9, 6, 2)),
    ...sheet(7, '#2f3f87', ribbon(line(0, [50, 15], [50, 4]), 1.8)),
    ...sheet(8, '#ee4549', shape(0.5, [50, 4], [61, 6.5], [50, 10])),
    ...sheet(8, '#2f8f63', ...[6, 18, 82, 94].map((x, i) => circle(x, 121 + (i % 2) * 2, 8))),
    ...sheet(9, '#45ad78', ...[-1, 11, 89, 101].map((x) => circle(x, 128, 7.5))),
  ],
  lines: [
    ...ropes(3, ['blue', 'purple', 'sky', 'red'], leg, flip(leg)),
    ...ropes(1, ['orange', 'yellow'], line(0, [41, 17], [59, 17])),
    ...ropes(2, ['orange', 'yellow', 'red'], arch),
    ...ropes(1, ['yellow', 'red', 'pink'], line(0, [27.5, 92], [72.5, 92])),
    ...ropes(1, ['teal', 'yellow'], line(0, [24.5, 99], [75.5, 99])),
    ...ropes(1, ['red', 'pink', 'orange'], line(0, [37.7, 65], [62.3, 65])),
    ...ropes(1, ['yellow', 'teal'], line(0, [45, 33], [55, 33])),
    ...ropes(1, ['sky', 'green', 'pink', 'orange'], ...brace(66, 91), ...brace(40, 63)),
    ...ropes(1, ['sky', 'teal', 'purple'], ...mirrored(line(0, [20, 109], [34, 113]))),
    ...ropes(1, ['red'], line(0, [50, 18], [50, 5])),
    ...ropes(1, ['orange', 'yellow', 'pink'], ...mirrored(curve([35, 74], [20, 66], [18, 50], [27, 34], [43, 26]))),
    ...ropes(1, ['sky', 'teal'], cloudLine(15, 40, 1), cloudLine(85, 84, 1)),
    ...ropes(2, ['green', 'teal', 'brown'], line(0, [5, 123], [32, 123])),
    ...ropes(2, ['green', 'teal', 'brown'], line(0, [68, 123], [95, 123])),
    ...ropes(1, ['green', 'yellow', 'brown'], curve([44, 124], [40, 130], [32, 135]), curve([56, 124], [60, 130], [68, 135])),
  ],
};
