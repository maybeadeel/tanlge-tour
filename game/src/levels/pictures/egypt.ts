import {
  box, circle, closed, curve, ellipse, flip, join, line, loop, reversed, ribbon, shape, type Path,
} from '../../core/geometry';
import { print, ropes, sheet, type Picture } from '../../core/picture';
import { below, leaf, leafLine, wave } from './parts';

const mirrored = (path: Path): Path[] => [path, flip(path)];

const fronds: [number, number, number][] = [[62, 78, 4], [64, 92, -5], [76, 72, 3], [98, 76, -3], [101, 90, 5], [88, 70, -3]];
const palmTop: [number, number] = [82, 84];
export const pyramids: Picture = {
  id: 'pyramids',
  name: 'Pyramids',
  place: 'Giza',
  sky: '#ffdc97',
  layers: [
    ...sheet(0, '#ffcf7a', circle(73, 34, 27)),
    ...sheet(0.6, '#ff8a3c', circle(73, 34, 16)),
    ...sheet(2, '#dd9242', shape(0, [76, 58], [116, 112], [40, 112])),
    ...sheet(2.4, '#bd7230', shape(0, [76, 58], [116, 112], [87, 112])),
    ...sheet(4, '#ffc462', shape(0, [40, 32], [58, 114], [-14, 114])),
    ...print(4.1, '#f0a945', ...[48, 62, 76, 90, 104].map((y) => { const half = (y - 32) / 82; return shape(0, [40 - 54 * half, y], [40 + 18 * half, y], [40 + 18 * half, y + 1.6], [40 - 54 * half - 1, y + 1.6]); }), ...[55, 69, 83, 97].flatMap((y, row) => [0, 1, 2, 3].filter((i) => i <= row).map((i) => box(36 - (y - 32) * 0.5 + i * 13, y - 7, 1.4, 7)))),
    ...sheet(4.4, '#d5812f', shape(0, [40, 32], [94, 114], [58, 114])),
    ...print(4.5, '#bf6d25', ...[48, 62, 76, 90, 104].map((y) => { const t = (y - 32) / 82; return shape(0, [40 + 18 * t, y], [40 + 54 * t, y], [40 + 54 * t + 1, y + 1.6], [40 + 18 * t, y + 1.6]); })),
    ...sheet(5.5, '#ffd98f', below(curve([-4, 110], [18, 104], [44, 112], [74, 106], [104, 113]))),
    ...sheet(6.5, '#f4b85f', below(curve([-4, 126], [24, 119], [52, 127], [80, 120], [104, 124]))),
    ...sheet(7, '#8a5a2b', closed(join(curve([78, 130], [77, 112], [80, 96], palmTop), curve([84, 84], [83, 98], [81, 113], [84, 130])))),
    ...sheet(8, '#24946f', ...fronds.slice(0, 3).map(([x, y, bend]) => leaf(palmTop, [x, y], 3.6, bend))),
    ...sheet(9, '#3cb98a', ...fronds.slice(3).map(([x, y, bend]) => leaf(palmTop, [x, y], 3.6, bend))),
    ...sheet(9.5, '#c4532b', circle(80, 87, 2.2), circle(84.5, 87.5, 2.2)),
  ],
  lines: [
    ...ropes(2, ['orange', 'red', 'yellow'], line(0, [40, 32], [5, 104])),
    ...ropes(2, ['red', 'pink', 'orange'], line(0, [40, 32], [75.2, 106.8])),
    ...ropes(1, ['yellow', 'purple'], line(0, [40, 32], [57, 108])),
    ...ropes(1, ['blue', 'teal', 'sky'], line(0, [30, 52], [49.5, 52])),
    ...ropes(2, ['blue', 'teal', 'sky'], line(0, [21, 71], [58.3, 71])),
    ...ropes(2, ['blue', 'purple', 'sky'], line(0, [12, 89], [66.8, 89])),
    ...ropes(3, ['yellow', 'orange', 'pink'], circle(73, 34, 16)),
    ...ropes(2, ['brown', 'purple', 'red'], line(0, [57, 68], [76, 58], [76, 58], [92, 80])),
    ...ropes(3, ['yellow', 'orange', 'brown'], curve([5, 108], [18, 104], [44, 111], [60, 108.5], [79, 106.5])),
    ...ropes(1, ['brown'], curve([80, 128], [78.5, 112], [81, 96], palmTop)),
    ...ropes(1, ['green', 'teal', 'sky', 'yellow'], leafLine(palmTop, [63, 76], 4), leafLine(palmTop, [64, 97], -5), leafLine(palmTop, [96, 74], -3), leafLine(palmTop, [96, 96], 5)),
    ...ropes(3, ['orange', 'yellow', 'red'], curve([5, 125], [24, 119], [52, 127], [80, 121], [95, 122])),
  ],
};

const yard = line(0, [20, 78], [71, 9]);
const leech = curve([71, 9], [83, 34], [86, 60], [80, 87]);
const foot = curve([80, 87], [62, 88], [42, 86], [20, 78]);
const deck = curve([9, 92], [28, 99], [52, 101], [74, 98], [92, 88]);
const hull = curve([92, 88], [84, 105], [66, 113], [40, 113], [20, 106], [9, 92]);
export const felucca: Picture = {
  id: 'felucca',
  name: 'Felucca',
  place: 'On the Nile',
  sky: '#ffe2ad',
  layers: [
    ...sheet(0, '#ffd189', circle(24, 34, 24)),
    ...sheet(0.6, '#ff8a3c', circle(24, 34, 13)),
    ...sheet(1.2, '#e3a253', below(curve([-4, 90], [14, 84], [34, 88], [66, 84], [88, 89], [104, 85]))),
    ...sheet(1.8, '#2c9a78', ...[8, 14, 90, 96].flatMap((x, i) => [leaf([x, 84 + (i % 2)], [x - 6, 78], 1.8, 1.5), leaf([x, 84 + (i % 2)], [x + 6, 78], 1.8, -1.5), leaf([x, 84 + (i % 2)], [x + 0.5, 75], 1.8, 0)])),
    ...sheet(2.2, '#25a79c', below(line(0, [-4, 95], [104, 95]))),
    ...print(2.3, '#58cbbf', ...[[8, 102], [80, 116], [30, 122], [62, 130], [12, 134]].map(([x, y]) => ribbon(wave(x, x + 18, y, 1, 9), 1.6))),
    ...sheet(4, '#6b3a22', ribbon(line(0, [47, 100], [47, 36]), 3)),
    ...sheet(6, '#fff8e8', closed(join(yard, leech, foot))),
    ...sheet(6.5, '#ee4f3a', closed(line(0, [35.5, 57], [84.5, 72], [82, 81], [28.5, 66.5]))),
    ...sheet(6.5, '#ffbe2e', closed(line(0, [56, 29.5], [83.5, 38], [85, 44], [51.5, 35.5]))),
    ...sheet(7, '#7a4527', ribbon(line(0, [16, 83], [74, 5]), 2.8)),
    ...sheet(8, '#1ba6a0', shape(0.5, [74, 5], [88, 3], [83, 8], [89, 13], [73, 11])),
    ...sheet(8, '#8c4b2a', closed(join(deck, hull))),
    ...sheet(8.5, '#ffbe2e', ribbon(curve([14, 98.5], [30, 104], [52, 106], [74, 103], [88, 95]), 2.6)),
    ...sheet(8.8, '#ffffff', ellipse(80, 97, 3.4, 2.2, -28)),
    ...print(8.9, '#26315f', circle(80.4, 96.9, 1.3)),
    ...sheet(9.5, '#1b8f88', below(wave(-4, 104, 114, 1.8, 18))),
    ...print(9.6, '#48beb3', ribbon(wave(4, 40, 121, 1.2, 12), 1.6), ribbon(wave(52, 96, 126, 1.2, 12), 1.6), ribbon(wave(14, 60, 133, 1.2, 12), 1.6)),
  ],
  lines: [
    ...ropes(3, ['brown', 'red', 'orange'], line(0, [14, 86], [75, 4])),
    ...ropes(3, ['yellow', 'orange', 'pink'], leech),
    ...ropes(2, ['orange', 'red', 'yellow'], foot),
    ...ropes(1, ['red', 'pink', 'purple'], line(0, [34, 60], [84, 74]), line(0, [39.5, 51.7], [85.5, 63])),
    ...ropes(1, ['purple', 'yellow', 'green'], line(0, [54.5, 32], [83, 40])),
    ...ropes(1, ['brown', 'green'], line(0, [47, 100], [47, 42])),
    ...ropes(2, ['brown', 'red', 'purple'], deck),
    ...ropes(3, ['brown', 'orange', 'red'], hull),
    ...ropes(2, ['yellow', 'orange', 'pink'], circle(24, 34, 14)),
    ...ropes(2, ['teal', 'sky', 'blue'], wave(5, 95, 119.5, 1.8, 18)),
    ...ropes(3, ['blue', 'teal', 'sky', 'green'], wave(5, 95, 130, 1.8, 18, 6)),
  ],
};

const cheek = curve([50, 66], [40, 64], [34, 56], [33, 45]);
const earLine = join(cheek, line(1.5, [33, 45], [32, 18], [46, 36]), curve([46, 36], [50, 35]));
const flank = curve([42, 63], [35, 78], [28, 96], [30, 114]);
export const cat: Picture = {
  id: 'cat',
  name: 'Temple Cat',
  place: 'Luxor',
  sky: '#1fa79c',
  layers: [
    ...sheet(0, '#36b8ac', circle(50, 50, 44)),
    ...sheet(0.8, '#ffcf55', circle(50, 48, 33)),
    ...sheet(1, '#ffe08a', circle(50, 48, 26)),
    ...sheet(2, '#c9502f', box(10, 121, 80, 26, 1)),
    ...print(2.1, '#ffd27a', ...[0, 1, 2, 3, 4, 5, 6].map((i) => shape(0, [14 + i * 10.6, 135], [18.3 + i * 10.6, 126], [22.6 + i * 10.6, 135]))),
    ...sheet(3, '#f49a3f', box(16, 113, 68, 9, 1.5)),
    ...sheet(4, '#26315f', ribbon(curve([68, 110], [82, 110], [88, 98], [82, 86], [84, 78]), 5.5)),
    ...sheet(5, '#26315f', closed(join(flank, reversed(flip(flank))))),
    ...sheet(6, '#324080', ellipse(36, 104, 8.5, 11), ellipse(64, 104, 8.5, 11)),
    ...sheet(7, '#3b4b92', box(41.5, 84, 8, 31, 3.5), box(50.5, 84, 8, 31, 3.5)),
    ...sheet(7.5, '#ffbe2e', closed(join(curve([39, 64], [50, 71], [61, 64]), curve([64, 70], [50, 80], [36, 70])))),
    ...print(7.6, '#e4453a', ribbon(curve([38, 67], [50, 74.5], [62, 67]), 1.8)),
    ...sheet(8.2, '#17a89c', circle(50, 81, 4.5)),
    ...print(8.3, '#ffe08a', circle(50, 81, 2)),
    ...sheet(8, '#26315f', closed(join(earLine, reversed(flip(earLine))))),
    ...sheet(8.4, '#ff8f6b', ...mirrored(shape(1, [35.2, 38], [34.4, 25], [42, 35]))),
    ...sheet(9, '#ffd84f', ...mirrored(loop([37, 48], [41, 45], [46.5, 50.5], [41, 52]))),
    ...print(9.1, '#1b2348', ...mirrored(ellipse(42, 48.6, 1.3, 2.9))),
    ...sheet(9, '#ff8f6b', shape(0.8, [47.6, 55.5], [52.4, 55.5], [50, 58.5])),
    ...print(9, '#f7e6c4', ...mirrored(ribbon(line(0, [43, 57], [26, 54]), 0.8)), ...mirrored(ribbon(line(0, [43, 59], [27, 61]), 0.8))),
    ...sheet(9, '#ffbe2e', ribbon(circle(69.5, 34, 3), 1.4)),
  ],
  lines: [
    ...ropes(6, ['blue', 'purple', 'sky', 'pink'], closed(join(earLine, reversed(flip(earLine))))),
    ...ropes(1, ['yellow', 'orange'], ...mirrored(curve([37, 49], [41, 45], [46, 50]))),
    ...ropes(1, ['red', 'pink', 'teal'], ...mirrored(line(0, [44, 55], [22, 52])), ...mirrored(line(0, [44, 59.5], [23, 63]))),
    ...ropes(2, ['yellow', 'red', 'orange'], curve([36, 71], [50, 79], [64, 71])),
    ...ropes(2, ['blue', 'purple', 'sky', 'teal'], join(curve([41, 64.5], [35, 78], [28, 96], [30, 113])), flip(curve([41, 64.5], [35, 78], [28, 96], [30, 113]))),
    ...ropes(1, ['teal', 'pink'], circle(50, 87.5, 5)),
    ...ropes(1, ['sky', 'pink', 'green'], line(0, [41.5, 113], [41.5, 90]), line(0, [50, 113], [50, 97]), line(0, [58.5, 113], [58.5, 90])),
    ...ropes(2, ['purple', 'blue', 'pink'], curve([71.5, 105], [83, 107], [88, 98], [82, 86], [84, 76])),
    ...ropes(3, ['orange', 'red', 'yellow'], line(0, [12, 114], [88, 114])),
    ...ropes(2, ['red', 'brown', 'orange'], line(0, [12, 124], [88, 124])),
    ...ropes(1, ['green', 'yellow', 'teal'], line(1, [12, 136], [24, 128], [36, 136], [48, 128]), line(1, [52, 128], [64, 136], [76, 128], [88, 136])),
    ...ropes(1, ['orange', 'pink'], ...mirrored(line(0, [34.5, 24], [42, 36]))),
  ],
};

const camelBody = loop(
  [17, 74], [21, 65], [31, 59], [39, 47], [47, 42], [55, 47], [61, 58], [68, 64], [74, 62], [77, 52], [78, 41],
  [81, 34], [87, 32.5], [94, 37], [96, 42], [91, 45.5], [86, 46], [85, 55], [83, 67], [77, 77], [71, 83],
  [70, 92], [69.5, 106], [71, 118], [73, 122.5], [63.5, 122.5], [63.5, 106], [62, 92], [55, 87], [42, 87], [36, 92], [34.5, 106],
  [36, 118], [38, 122.5], [28, 122.5], [28, 106], [24, 93], [18, 85],
);
export const camel: Picture = {
  id: 'camel',
  name: 'Camel',
  place: 'Crossing the desert',
  sky: '#ffbf73',
  layers: [
    ...sheet(0, '#ffd293', circle(28, 28, 30)),
    ...sheet(0.6, '#ff7f36', circle(28, 28, 17)),
    ...sheet(1.4, '#e08a3a', shape(0, [14, 72], [42, 112], [-14, 112])),
    ...sheet(1.6, '#c06d2b', shape(0, [14, 72], [42, 112], [22, 112])),
    ...sheet(2.2, '#ffd08a', below(curve([-4, 108], [22, 100], [54, 110], [82, 101], [104, 107]))),
    ...sheet(3, '#f4ae57', below(curve([-4, 120], [30, 114], [66, 121], [104, 115]))),
    ...sheet(4, '#a9682b', shape(2, [52, 84], [60, 84], [57, 104], [58, 121], [50, 121], [51, 104]), shape(2, [30, 84], [42, 84], [42, 104], [45, 121], [37, 121], [36, 104])),
    ...sheet(5, '#e3a052', camelBody),
    ...sheet(5.5, '#c9853b', ribbon(curve([17, 75], [10, 84], [12, 96]), 2.4), loop([12, 94], [14.5, 98], [12.5, 104], [9.5, 99])),
    ...sheet(5.5, '#c9853b', loop([79, 37], [76, 31], [81, 33])),
    ...sheet(6.5, '#e4403a', closed(join(curve([33, 56], [40, 46], [47, 41.5], [54, 46], [60, 56]), line(0, [64, 80], [31, 80])))),
    ...print(6.6, '#ffc02e', shape(0, [32.3, 62], [61.2, 62], [61.7, 65], [32, 65]), shape(0, [31.5, 72], [63, 72], [63.3, 75], [31.3, 75])),
    ...print(6.6, '#17a89c', ...[0, 1, 2, 3, 4].map((i) => shape(0, [34 + i * 5.6, 71], [36.8 + i * 5.6, 66], [39.6 + i * 5.6, 71]))),
    ...sheet(7, '#ffc02e', ...[0, 1, 2, 3, 4, 5].map((i) => ribbon(line(0, [33.5 + i * 5.7, 80], [33.5 + i * 5.7, 86]), 2.2))),
    ...sheet(7.5, '#7a3527', ribbon(curve([37, 47], [42, 41], [47, 39.5], [52, 41], [57, 47]), 5)),
    ...sheet(8, '#ffc02e', circle(37, 46, 3.2), circle(57, 46, 3.2)),
    ...sheet(7, '#e4403a', ribbon(curve([84, 33], [86, 39], [86, 46]), 2), ribbon(line(0, [86, 41], [95, 41]), 1.8)),
    ...sheet(7.2, '#17a89c', ribbon(curve([87, 45], [80, 60], [66, 62], [58, 52]), 1.8)),
    ...print(7.3, '#3a1f16', circle(87.5, 37, 1.3)),
    ...sheet(9, '#e08f3c', below(curve([-4, 131], [34, 126], [70, 132], [104, 127]))),
  ],
  lines: [
    ...ropes(11, ['orange', 'brown', 'red', 'yellow'], camelBody),
    ...ropes(1, ['red', 'pink', 'purple'], line(0, [35, 53], [31, 81]), line(0, [59, 54], [64, 81])),
    ...ropes(2, ['pink', 'purple', 'red'], line(0, [31, 81], [64, 81])),
    ...ropes(1, ['teal', 'blue', 'green'], line(0, [33.5, 62], [60.7, 62]), line(0, [32, 71], [62.5, 71])),
    ...ropes(1, ['purple', 'blue'], curve([37, 49], [42, 37], [52, 37], [57, 49])),
    ...ropes(1, ['teal', 'sky'], curve([90, 46], [82, 59], [70, 56], [61, 48], [55.3, 43])),
    ...ropes(1, ['blue', 'pink'], line(0, [83, 33.5], [87, 46])),
    ...ropes(1, ['brown', 'purple'], curve([17, 75], [9, 84], [11, 99])),
    ...ropes(1, ['brown', 'purple', 'orange'], line(0, [44, 87], [44, 119]), line(0, [55, 87], [54, 119])),
    ...ropes(3, ['yellow', 'orange', 'pink'], circle(25, 26.5, 15)),
    ...ropes(1, ['red', 'yellow', 'brown'], line(0, [17, 84], [5, 92])),
    ...ropes(2, ['green', 'teal', 'yellow'], curve([5, 108], [16, 103], [28, 103.5])),
    ...ropes(1, ['green', 'teal', 'yellow'], curve([70, 105], [84, 102], [95, 106])),
    ...ropes(3, ['green', 'yellow', 'teal', 'sky'], curve([5, 122.5], [28, 122.5], [50, 123], [73, 122.5], [95, 121])),
    ...ropes(2, ['orange', 'red', 'yellow'], curve([5, 132], [34, 128], [70, 133], [95, 130])),
  ],
};
