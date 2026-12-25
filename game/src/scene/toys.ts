import {
  BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, Euler, ExtrudeGeometry, Group, LatheGeometry, Matrix4, Mesh,
  Quaternion, ShaderMaterial, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3, type Object3D,
} from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { arc, box, shape, type Point } from '../core/geometry';
import { candyLight, CANDY_GLSL, rgb, type Rgb } from './shading';

type Triple = readonly [x: number, y: number, z: number];
/** One colour, or what the colour is at a place. */
type Paint = string | ((x: number, y: number, z: number) => Rgb);

interface Pose {
  at?: Triple;
  turn?: Triple;
  size?: Triple | number;
  /** How much a lamp mirrors in it. */
  gloss?: number;
}

/** Width of the paper rim around a toy, in pixels on a phone. */
const RIM = 3.6;

/** Simple shapes, pressed together to one solid. */
class Clay {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly paint: number[] = [];
  private readonly index: number[] = [];

  add(form: BufferGeometry, paint: Paint, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, gloss = 0.9 }: Pose = {}): this {
    const scale = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size);
    form.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), scale));
    const first = this.position.length / 3;
    const { position, normal } = form.attributes;
    for (let i = 0; i < position.count; i++) {
      const place: Triple = [position.getX(i), position.getY(i), position.getZ(i)];
      this.position.push(...place);
      this.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.paint.push(...(typeof paint === 'string' ? rgb(paint) : paint(...place)), gloss);
    }
    for (let i = 0; i < (form.index ?? position).count; i++) this.index.push(first + (form.index?.getX(i) ?? i));
    form.dispose();
    return this;
  }

  fire(): BufferGeometry {
    const solid = new BufferGeometry();
    const attribute = (name: string, values: number[], size: number) => solid.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    attribute('position', this.position, 3);
    attribute('normal', this.normal, 3);
    attribute('paint', this.paint, 4);
    attribute('outward', this.outward(), 3);
    solid.setIndex(this.index);
    return solid;
  }

  /** One direction for every corner, also where the faces beside it have their own. Otherwise the rim would tear open. */
  private outward(): number[] {
    const sums = new Map<string, [number, number, number]>();
    const keys: string[] = [];
    for (let i = 0; i < this.position.length; i += 3) {
      const key = this.position.slice(i, i + 3).map((value) => value.toFixed(1)).join();
      const sum = sums.get(key) ?? [0, 0, 0];
      sum.forEach((_, axis) => (sum[axis] += this.normal[i + axis]));
      sums.set(key, sum);
      keys.push(key);
    }
    return keys.flatMap((key) => {
      const [x, y, z] = sums.get(key)!;
      const size = Math.hypot(x, y, z) || 1;
      return [x / size, y / size, z / size];
    });
  }
}

/** Something solid and glossy with a paper rim, like a sticker that has come to life. */
export class Toy {
  readonly group = new Group();
  private readonly look = { heat: { value: 0 }, flash: { value: 0 }, candy: { value: candyLight() } };
  private readonly body = new ShaderMaterial({ uniforms: this.look, transparent: true, vertexShader: VERTEX, fragmentShader: FRAGMENT });
  private readonly rim = new ShaderMaterial({
    side: BackSide, transparent: true, depthTest: false, depthWrite: false, vertexShader: RIM_VERTEX, fragmentShader: RIM_FRAGMENT,
  });
  private readonly order: number;

  /** Toys with a higher `order` are drawn on top of the others. */
  constructor(order: number, ...solids: Clay[]) {
    this.order = order;
    this.group.visible = false;
    for (const solid of solids) this.add(solid);
  }

  /** A piece that can move by itself. */
  add(solid: Clay, parent: Object3D = this.group): Group {
    const form = solid.fire();
    const piece = new Group();
    for (const [material, order] of [[this.rim, this.order], [this.body, this.order + 1]] as const) {
      const mesh = new Mesh(form, material);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      piece.add(mesh);
    }
    parent.add(piece);
    return piece;
  }

  /** 1 glows red-hot. */
  get heat(): number {
    return this.look.heat.value;
  }

  set heat(value: number) {
    this.look.heat.value = value;
  }

  /** 1 is white. */
  get flash(): number {
    return this.look.flash.value;
  }

  set flash(value: number) {
    this.look.flash.value = value;
  }
}

// ---------- Shapes ----------

const ball = (radius: number, sides = 28): BufferGeometry => new SphereGeometry(radius, sides, Math.round(sides * 0.7));

/** Turned on a lathe: radius and height of every ring, from the bottom to the top. */
const turned = (...rings: Point[]): BufferGeometry => new LatheGeometry(rings.map(([radius, height]) => new Vector2(radius, height)), 30);

/** Cut out of a thick board. All of its edges are round. */
function cut(outline: readonly Point[] | Shape, depth: number, round: number, steps = 4): BufferGeometry {
  const form = new ExtrudeGeometry(outline instanceof Shape ? outline : new Shape(outline.map(([x, y]) => new Vector2(x, y))), {
    depth: depth - round * 2, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: steps, curveSegments: 14,
  });
  form.translate(0, 0, round - depth / 2);
  return toCreasedNormals(form, 0.8);
}

/** Blown up like a cushion. Only for outlines that can be seen completely from 0, 0. */
function cushion(outline: readonly Point[], depth: number): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const count = outline.length;
  // Rings from the middle of the front over the edge to the middle of the back.
  const rings = Array.from({ length: 15 }, (_, i) => (i / 14) * Math.PI);
  rings.forEach((angle, r) => {
    const share = Math.sin(angle) ** 0.62;
    for (const [x, y] of outline) position.push(x * share, y * share, (Math.cos(angle) * depth) / 2);
    if (r === 0) return;
    for (let k = 0; k < count; k++) {
      const [a, b] = [(r - 1) * count + k, (r - 1) * count + ((k + 1) % count)];
      index.push(a, a + count, b, b, a + count, b + count);
    }
  });
  const form = new BufferGeometry();
  form.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  form.setIndex(index);
  return toCreasedNormals(form, 1.1);
}

/** A bar that follows a line. Its edges are round, its ends are flat. */
function bar(line: readonly Point[], width: number, depth: number, round: number): BufferGeometry {
  const profile = box(-width / 2, -depth / 2, width, depth, round).points;
  const sides = profile.length;
  const position: number[] = [];
  const index: number[] = [];
  const ring = ([x, y]: Point, [dx, dy]: Point) => profile.forEach(([across, up]) => position.push(x - dy * across, y + dx * across, up));
  line.forEach((point, i) => {
    const [ax, ay] = line[Math.max(0, i - 1)];
    const [bx, by] = line[Math.min(line.length - 1, i + 1)];
    const size = Math.hypot(bx - ax, by - ay);
    ring(point, [(bx - ax) / size, (by - ay) / size]);
    if (i === 0) return;
    const [here, before] = [i * sides, (i - 1) * sides];
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      index.push(before + k, before + next, here + k, before + next, here + next, here + k);
    }
  });
  for (const [first, isEnd] of [[0, false], [(line.length - 1) * sides, true]] as const) {
    for (let k = 1; k < sides - 1; k++) index.push(first, first + (isEnd ? k : k + 1), first + (isEnd ? k + 1 : k));
  }
  const form = new BufferGeometry();
  form.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  form.setIndex(index);
  return toCreasedNormals(form, 0.8);
}

const wire = (radius: number, ...through: Triple[]): BufferGeometry =>
  new TubeGeometry(new CatmullRomCurve3(through.map((place) => new Vector3(...place))), 24, radius, 10);

const mix = (from: string, to: string, share: number): Rgb => {
  const [a, b] = [rgb(from), rgb(to)];
  const t = Math.min(1, Math.max(0, share));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

const starOutline = (outer: number, inner: number, round: number): readonly Point[] => shape(round, ...Array.from({ length: 10 }, (_, i): Point => {
  const angle = Math.PI / 2 + (i * Math.PI) / 5;
  const reach = i % 2 === 0 ? outer : inner;
  return [Math.cos(angle) * reach, Math.sin(angle) * reach];
})).points;

// ---------- Toys. They look like the pictures on their buttons. ----------

/** The end of its fuse hangs in `tip`. */
export function makeBomb(): Toy & { tip: Group } {
  const fuse: Triple[] = [[0, 40, 0], [-1, 50, 1], [-9, 60, 4], [-22, 60, 6]];
  const toy = new Toy(30, new Clay()
    .add(wire(3.6, ...fuse), (x, y) => (Math.floor((x - y) / 4.5) % 2 ? rgb('#ffd9a0') : rgb('#b9622b')), { gloss: 0.2 })
    .add(turned([0, 29], [13, 29], [14.5, 31], [14, 40], [12.5, 42.5], [0, 42.5]), '#9aa8e0')
    .add(ball(34), '#39417e', { gloss: 1.1 }));
  const tip = new Group();
  tip.position.set(...fuse[3]);
  toy.group.add(tip);
  return Object.assign(toy, { tip });
}

/** A storm cloud. Its lower side is dark. */
export function makeCloud(): Toy {
  const storm = (_: number, y: number) => (y > 0 ? mix('#7f8cf0', '#c9d5ff', y / 52) : mix('#7f8cf0', '#4149a8', -y / 38));
  const clay = new Clay();
  for (const [x, y, z, radius] of [
    [-92, -10, 0, 32], [-58, 12, -6, 43], [-10, 24, 0, 54], [46, 16, -4, 47], [88, -4, 0, 36],
    [-52, -14, 22, 36], [-4, -14, 30, 40], [48, -16, 22, 37],
  ]) clay.add(ball(radius), storm, { at: [x, y, z], gloss: 0.55 });
  return new Toy(30, clay);
}

export function makeBolt(): Toy {
  const outline: Point[] = [[7, 38], [-29, -6], [-8, -6], [-18, -39], [29, 10], [6, 10], [20, 38]];
  const toy = new Toy(32, new Clay().add(cut(outline, 17, 4.5), (_, y) => mix('#ffa81c', '#ffe23d', (y + 34) / 60)));
  return toy;
}

/** Its ends point down. */
export function makeMagnet(): Toy {
  const line: Point[] = [[31.5, -38], [31.5, -15], [31.5, 8], ...arc(0, 14, 31.5, 0, -180).points.map(([x, y]): Point => [x, 28 - y]), [-31.5, 8], [-31.5, -15], [-31.5, -38]];
  const steel = (shift: number): Point[] => [[shift, -14], [shift, -26], [shift, -39]];
  const round = line.map(([x, y]): Point => [x, y]);
  return new Toy(30, new Clay()
    .add(bar(round, 29, 27, 8), '#f0343f', { gloss: 1 })
    .add(bar(steel(31.5), 31, 29, 8), '#dfe7f8', { gloss: 1 })
    .add(bar(steel(-31.5), 31, 29, 8), '#dfe7f8', { gloss: 1 }));
}

/** Seen from above. Its nose points to the right. */
export function makeJet(order = 34): Toy {
  const mirrored = (outline: readonly Point[]) => outline.map(([x, y]): Point => [x, -y]).reverse();
  const wing: Point[] = [[14, 4], [-9, 44], [-20, 44], [-9, 4]];
  const tip: Point[] = [[-3.6, 36], [-9, 45.5], [-20.5, 45.5], [-18, 36]];
  const tail: Point[] = [[-30, 2], [-40, 18], [-47, 18], [-42, 2]];
  const clay = new Clay()
    .add(turned([0, -46], [4, -45], [6.5, -34], [10, -12], [11, 10], [10.4, 26], [7.6, 37], [4, 43], [0, 45.5]), '#fbfcff', { turn: [0, 0, -Math.PI / 2] })
    .add(ball(1), '#2aa8f2', { at: [27, 0, 5], size: [10.5, 7.6, 6.6], gloss: 1.2 })
    .add(cut([[-26, 0], [-39, 21], [-48, 21], [-44, 0]], 5, 2), '#ff5a3c', { at: [0, 0, 3], turn: [Math.PI / 2, 0, 0] });
  for (const side of [1, -1]) {
    const lay = (outline: Point[]) => (side > 0 ? outline : mirrored(outline));
    clay
      .add(cut(lay(wing), 6, 2.4), '#f1f5ff', { at: [0, 0, -2] })
      .add(cut(lay(tip), 7.4, 2.8), '#ff5a3c', { at: [0, 0, -2] })
      .add(cut(lay(tail), 5, 2), '#ff5a3c', { at: [0, 0, 2] })
      .add(turned([0, -10], [3.4, -9.4], [5.2, 0], [5.4, 7], [4, 10], [0, 10.4]), '#ffbe0b', { at: [1, side * 21, -5], turn: [0, 0, -Math.PI / 2] });
  }
  return new Toy(order, clay);
}

export function makeStar(): Toy {
  return new Toy(40, new Clay().add(cushion(starOutline(33, 17, 6), 24), (_, y) => mix('#ffab0a', '#ffdc45', (y + 26) / 52), { gloss: 1.1 }));
}

/** A travelling trunk. Its `lid` turns around the hinge at the back. */
export function makeTrunk(): Toy & { lid: Group } {
  const [half, deep, low, high] = [80, 50, 62, 40];
  const sideways: Triple = [0, Math.PI / 2, 0];
  const hull = (grow: number) => box(-deep - grow, -low - grow, (deep + grow) * 2, low + grow * 0.2, 7).points;
  const dome = (grow: number) => arc(0, grow * 0.4, deep + grow, 0, 180, high + grow * 0.6).points;
  const gold = '#ffc62b';
  const toy = new Toy(30);
  const base = new Clay().add(cut(hull(0), half * 2, 5), '#d2602c', { turn: sideways, gloss: 0.5 });
  const top = new Clay().add(cut(dome(0), half * 2, 5), (_, y) => (y < 1.5 ? rgb('#8c3b1f') : rgb('#ff8a3c')), { turn: sideways, gloss: 0.6 });
  for (const x of [-46, 46]) {
    base.add(cut(hull(3), 17, 2.5), gold, { at: [x, 0, 0], turn: sideways });
    top.add(cut(dome(3), 17, 2.5), gold, { at: [x, 0, 0], turn: sideways });
  }
  base.add(cut(box(-half - 3, -deep - 3, half * 2 + 6, deep * 2 + 6, 8).points, 11, 3), gold, { at: [0, -6, 0], turn: [Math.PI / 2, 0, 0] });
  // The treasure. While the lid is closed, it is hidden inside of it.
  for (let i = 0; i < 15; i++) {
    base.add(ball(13 + (i % 3) * 2, 16), i % 4 === 1 ? '#fff1a8' : '#ffd23c', { at: [((i % 5) - 2) * 27 + (i % 2) * 6, -3 + (i % 3), (Math.floor(i / 5) - 1) * 26], gloss: 1.2 });
  }
  top.add(cut(shape(6, [-15, 9], [15, 9], [15, -9], [0, -19], [-15, -9]).points, 9, 3), '#ffdf57', { at: [0, 1, deep + 4] });
  top.add(cut(starOutline(8, 4.2, 1), 5, 1.4), '#a3451e', { at: [0, 0, deep + 8] });
  toy.add(base);
  const hinge = new Group();
  hinge.position.set(0, 0, -deep);
  toy.group.add(hinge);
  toy.add(top, hinge).position.set(0, 0, deep);
  return Object.assign(toy, { lid: hinge });
}

/** The rubber stamp of a post office. It stands on 0, 0, 0 and its handle points to the player. */
export function makePostmarker(): Toy {
  const upright: Triple = [Math.PI / 2, 0, 0];
  return new Toy(30, new Clay()
    .add(turned([0, 0], [55, 0], [57, 3], [57, 12], [54, 14], [0, 14]), '#2b3160', { turn: upright, gloss: 0.3 })
    .add(turned([0, 13], [58, 13], [60, 15], [60, 21], [57, 23.5], [0, 23.5]), '#ffc62b', { turn: upright })
    .add(turned([0, 22], [50, 22], [50, 28], [40, 36], [20, 47], [15, 60], [17, 72], [0, 74]), '#e0572f', { turn: upright, gloss: 0.8 })
    .add(ball(28), '#f0653a', { at: [0, 0, 92], gloss: 1.1 }));
}

/** Both halves of a heart, the left one first. They fit together at 0, 0. */
export function makeHeart(): readonly [Toy, Toy] {
  const crack: Point[] = [[-3.2, -8], [3.4, -1.5], [-3, 5]];
  const half = (side: 1 | -1) => {
    const outline = new Shape();
    outline.moveTo(0, 11.4);
    outline.bezierCurveTo(side * 0.9, 12.8, side * 2.1, 14, side * 3.6, 14.8);
    outline.bezierCurveTo(side * 14, 20.8, side * 23, 7, side * 14.8, -1.4);
    outline.lineTo(0, -16);
    for (const [x, y] of crack) outline.lineTo(x, y);
    outline.closePath();
    return new Toy(36, new Clay().add(cut(outline, 13, 3.6), '#f5333f', { gloss: 1.1 }));
  };
  return [half(-1), half(1)];
}

const VERTEX = /* glsl */ `
  attribute vec4 paint;
  varying vec3 vNormal;
  varying vec4 vPaint;
  void main() {
    vNormal = normalMatrix * normal;
    vPaint = paint;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float heat;
  uniform float flash;
  varying vec3 vNormal;
  varying vec4 vPaint;
  ${CANDY_GLSL}
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 color = candyColor(vPaint.rgb, normal, vPaint.a);
    float edge = 1.0 - clamp(normal.z, 0.0, 1.0);
    color += vec3(0.34, 0.32, 0.62) * edge * edge * edge * 0.55;
    float shine = max(0.0, color.g - vPaint.g * 1.3);
    vec3 hot = mix(vec3(0.93, 0.10, 0.10), vec3(1.0, 0.52, 0.10), smoothstep(0.35, 1.0, normal.z)) + shine;
    color = mix(color, hot, heat);
    gl_FragColor = vec4(mix(color, vec3(1.0), flash), 1.0);
  }
`;

const RIM_VERTEX = /* glsl */ `
  attribute vec3 outward;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    // The rim keeps its width on a phone while the toy grows, and grows with a larger screen.
    float unit = length(viewMatrix[0].xyz) * ${RIM.toFixed(2)} * min(1.5, length(modelMatrix[2].xyz));
    seen.xyz += normalize(normalMatrix * outward) * unit;
    gl_Position = projectionMatrix * seen;
  }
`;

const RIM_FRAGMENT = /* glsl */ `
  void main() {
    gl_FragColor = vec4(1.0, 0.98, 0.94, 1.0);
  }
`;
