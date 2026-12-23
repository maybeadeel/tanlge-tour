import { arc, box, circle, curve, ellipse, line, loop, ribbon, shape, type Point } from '../../core/geometry';
import { print, ropes, sheet, type Picture } from '../../core/picture';
import { cloud, star } from './parts';

const nose: Point = [89, 34];
const leftTip: Point = [10, 62];
const leftFold: Point = [38, 80];
const keel: Point = [46, 111];
const rightFold: Point = [57, 90];
const rightTip: Point = [78, 106];
const trail = curve([7, 116], [15, 129], [30, 131], [40, 122], keel);

export const paperPlane: Picture = {
  id: 'paper-plane',
  name: 'Paper Plane',
  place: 'Ready for take-off',
  sky: '#a9e2ef',
  layers: [
    ...sheet(0, '#c3ecf4', circle(52, 68, 47)),
    ...sheet(0.5, '#daf5f9', circle(52, 68, 34)),
    ...sheet(1, '#ffffff', cloud(24, 34, 1.5), cloud(82, 131, 1.7)),
    ...sheet(1.5, '#eefafc', cloud(80, 20, 1), cloud(10, 98, 1.1)),
    ...sheet(2, '#4fb6cc', ...[0, 1, 2, 3, 4, 5].map((i) => ribbon({ points: trail.points.slice(2 + i * 9, 7 + i * 9), closed: false }, 2.2))),
    ...sheet(4, '#8f2443', shape(1, nose, keel, rightFold)),
    ...sheet(5, '#c7354d', shape(1, nose, leftFold, keel)),
    ...sheet(7, '#ff8b6a', shape(1.5, nose, rightFold, rightTip)),
    ...sheet(8, '#ff5c57', shape(1.5, nose, leftTip, leftFold)),
  ],
  lines: [
    ...ropes(1, ['red'], line(3, leftFold, leftTip, nose)),
    ...ropes(1, ['blue'], line(3, nose, rightTip, rightFold)),
    ...ropes(1, ['yellow'], line(3, leftFold, keel, rightFold)),
    ...ropes(1, ['green'], trail),
  ],
};

const caseTop = 46;
export const suitcase: Picture = {
  id: 'suitcase',
  name: 'Suitcase',
  place: 'Packed and ready',
  sky: '#ffd98c',
  layers: [
    ...sheet(0, '#ffe6ab', circle(50, 74, 48)),
    ...sheet(0.5, '#f3a953', box(-4, 118, 108, 30)),
    ...print(0.6, '#e8963e', box(-4, 124, 108, 2), box(-4, 133, 108, 2)),
    ...sheet(2, '#7a3527', ribbon(line(6, [36, 52], [36, 32], [64, 32], [64, 52]), 5.5)),
    ...sheet(4, '#ee4f45', box(11, caseTop, 78, 72, 10)),
    ...print(4.1, '#d63b3b', box(11, 82, 78, 3)),
    ...sheet(4.5, '#7a3527', shape(3, [11, 46], [27, 46], [11, 62]), shape(3, [89, 46], [89, 62], [73, 46]), shape(3, [11, 118], [11, 102], [27, 118]), shape(3, [89, 118], [73, 118], [89, 102])),
    ...sheet(6, '#ffbe2e', box(29, caseTop - 1, 8, 74, 1), box(63, caseTop - 1, 8, 74, 1)),
    ...sheet(7, '#fff3d6', box(26.5, 78, 13, 11, 2), box(60.5, 78, 13, 11, 2)),
    ...print(7.1, '#ffbe2e', box(30, 81, 6, 5, 1), box(64, 81, 6, 5, 1)),
    ...sheet(5, '#17a89c', circle(50, 65, 10)),
    ...print(5.1, '#ffffff', star(50, 65, 7.5, 5, 0.45)),
    ...sheet(5, '#2d62d3', circle(50, 101, 9)),
    ...print(5.1, '#ffd98c', circle(50, 101, 5.5)),
  ],
  lines: [
    ...ropes(3, ['red', 'pink', 'purple'], box(11, caseTop, 78, 72, 10)),
    ...ropes(1, ['brown'], line(6, [36, 46], [36, 30], [64, 30], [64, 46])),
    ...ropes(1, ['yellow'], line(0, [33, caseTop], [33, 118])),
    ...ropes(1, ['orange'], line(0, [67, caseTop], [67, 118])),
    ...ropes(1, ['blue'], line(0, [11, 83], [89, 83])),
    ...ropes(1, ['teal'], circle(50, 65, 9.5)),
    ...ropes(1, ['green'], circle(50, 101, 9)),
  ],
};

const planet = circle(50, 58, 33);
export const globe: Picture = {
  id: 'globe',
  name: 'Globe',
  place: 'The whole world waits',
  sky: '#273a86',
  layers: [
    ...sheet(0, '#32489c', circle(50, 58, 46)),
    ...sheet(0.5, '#ffe07a', star(12, 20, 5), star(90, 26, 4), star(16, 104, 4), star(88, 112, 5.5), star(74, 9, 3), star(30, 8, 2.5)),
    ...sheet(2, '#e0912a', shape(3, [30, 128], [70, 128], [64, 118], [36, 118])),
    ...sheet(2.5, '#f7b733', box(46.5, 95, 7, 25, 2)),
    ...sheet(3, '#f7b733', ribbon(arc(50, 58, 39.5, -72, 96), 4.5)),
    ...sheet(5, '#2f9fe0', planet),
    ...print(5.1, '#4fb8ee', ellipse(42, 48, 20, 19)),
    ...sheet(6, '#6fcf6a', loop([24, 44], [31, 34], [42, 32], [46, 38], [40, 45], [38, 53], [30, 55]), loop([36, 62], [45, 63], [48, 71], [43, 80], [38, 84], [35, 73]), loop([56, 47], [66, 45], [73, 53], [70, 64], [64, 76], [59, 66], [53, 58]), loop([55, 35], [62, 30], [72, 36], [79, 46], [70, 43], [61, 42])),
    ...sheet(9, '#ff5c57', shape(1, [16, 80], [4, 68], [9, 67], [20, 72], [27, 70], [22, 77])),
  ],
  lines: [
    ...ropes(4, ['blue', 'sky', 'teal', 'purple'], planet),
    ...ropes(2, ['green', 'yellow'], arc(50, 58, 33, 180, 0, 9)),
    ...ropes(1, ['orange'], arc(50, 58, 13, -90, -270, 33)),
    ...ropes(1, ['pink'], arc(50, 58, 13, -90, 90, 33)),
    ...ropes(2, ['yellow', 'red', 'orange'], arc(50, 58, 41, -74, 90)),
    ...ropes(1, ['brown'], line(0, [50, 99], [50, 118])),
    ...ropes(2, ['red', 'green', 'brown'], shape(3, [30, 129], [70, 129], [64, 118], [36, 118])),
  ],
};

