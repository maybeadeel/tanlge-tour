import {
  BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial, ShapeUtils, Vector2,
} from 'three';
import { resample, type Point } from '../core/geometry';
import { PICTURE_HEIGHT, PICTURE_WIDTH, type PictureLayer } from '../core/picture';
import { rgb } from './shading';

/** Thickness of one sheet of paper, in picture units. */
const THICKNESS = 1.1;
const SHADOW_SOFTNESS = 2.6;
const SHADOW_SHIFT: Point = [0.75, 1.15];

interface Frame {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const PICTURE_FRAME: Frame = { left: 0, top: 0, right: PICTURE_WIDTH, bottom: PICTURE_HEIGHT };

/**
 * Sheets of cut paper in 3D, each with an edge and a soft shadow.
 * `rise` lifts every sheet to its own height, like a pop-up card.
 */
export class Cutouts {
  readonly group = new Group();
  private readonly uniforms = {
    rise: { value: 1 }, spread: { value: 2 }, fade: { value: 1 },
    sceneId: { value: 0 }, story: { value: 0 }, takeoff: { value: 0 },
  };
  private readonly meshes: Mesh[];

  constructor(layers: readonly PictureLayer[], spread: number, frame?: Frame) {
    this.uniforms.spread.value = spread;
    const sheets = new SheetBuilder();
    const shades = new SheetBuilder();
    for (const layer of [...layers].sort((a, b) => a.z - b.z)) {
      const outline = prepare(layer, frame);
      if (!outline) continue;
      const { color, alpha } = readFill(layer.fill);
      if (layer.flat) {
        (alpha < 1 ? shades : sheets).addTop(outline, layer.z, 0.14, color, alpha);
        continue;
      }
      shades.addShadow(outline, layer.z, frame);
      sheets.addWall(outline, layer.z, color);
      sheets.addTop(outline, layer.z, 0, color, 1);
    }
    const paper = new Mesh(sheets.build(), new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide,
    }));
    const shadow = new Mesh(shades.build(), new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide,
      transparent: true, depthWrite: false,
    }));
    this.meshes = [paper, shadow];
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  /** Only the sheets of the matching illustration move. The paper frame stays put. */
  set storyId(id: string) {
    this.uniforms.sceneId.value = id === 'paper-plane' ? 1 : id === 'pyramids' ? 2 : id === 'eiffel-tower' ? 3 : 0;
  }

  set story(progress: number) {
    this.uniforms.story.value = progress;
  }

  set takeoff(progress: number) {
    this.uniforms.takeoff.value = progress;
  }

  /** 0 is a flat picture, 1 is fully popped up. */
  set rise(value: number) {
    this.uniforms.rise.value = value;
  }

  set renderOrder(value: number) {
    this.meshes[1].renderOrder = value;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
    }
  }
}

/** Collects triangles. `level` is the z of the sheet, `offset` the height relative to its top. */
class SheetBuilder {
  private readonly position: number[] = [];
  private readonly level: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];

  addTop(outline: readonly Point[], level: number, offset: number, color: readonly number[], alpha: number): void {
    const first = this.count;
    for (const point of outline) this.vertex(point, level, offset, color, alpha);
    for (const [a, b, c] of triangulate(outline)) this.index.push(first + a, first + b, first + c);
  }

  addWall(outline: readonly Point[], level: number, color: readonly number[]): void {
    const count = outline.length;
    for (let i = 0; i < count; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % count];
      const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      // The outline runs clockwise on the screen, so this points away from the sheet.
      const facing = ((b[1] - a[1]) / size) * -0.45 + (-(b[0] - a[0]) / size) * -0.6;
      const light = 0.76 + facing * 0.3;
      const tone = color.map((value) => Math.min(1, value * light + 0.03));
      const first = this.count;
      this.vertex(a, level, 0, tone, 1);
      this.vertex(b, level, 0, tone, 1);
      this.vertex(a, level, -THICKNESS, tone, 1);
      this.vertex(b, level, -THICKNESS, tone, 1);
      this.index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }

  addShadow(outline: readonly Point[], level: number, frame?: Frame): void {
    const color = [0.15, 0.07, 0.3];
    const strength = 0.3;
    const drop = -THICKNESS - 0.25;
    const count = outline.length;
    const inside: Point[] = [];
    const outside: Point[] = [];
    for (let i = 0; i < count; i++) {
      const before = outline[(i - 1 + count) % count];
      const after = outline[(i + 1) % count];
      const size = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      const nx = (after[1] - before[1]) / size;
      const ny = -(after[0] - before[0]) / size;
      const x = outline[i][0] + SHADOW_SHIFT[0];
      const y = outline[i][1] + SHADOW_SHIFT[1];
      inside.push(keepIn([x - nx * SHADOW_SOFTNESS * 0.35, y - ny * SHADOW_SOFTNESS * 0.35], frame));
      outside.push(keepIn([x + nx * SHADOW_SOFTNESS * 0.65, y + ny * SHADOW_SOFTNESS * 0.65], frame));
    }
    const first = this.count;
    for (const point of inside) this.vertex(point, level, drop, color, strength);
    for (const [a, b, c] of triangulate(inside)) this.index.push(first + a, first + b, first + c);
    const rim = this.count;
    for (const point of outside) this.vertex(point, level, drop, color, 0);
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      this.index.push(first + i, first + next, rim + i, first + next, rim + next, rim + i);
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    geometry.setAttribute('level', new BufferAttribute(new Float32Array(this.level), 1));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 4));
    geometry.setIndex(this.index);
    return geometry;
  }

  private get count(): number {
    return this.level.length;
  }

  private vertex([x, y]: Point, level: number, offset: number, color: readonly number[], alpha: number): void {
    this.position.push(x - PICTURE_WIDTH / 2, PICTURE_HEIGHT / 2 - y, offset);
    this.level.push(level);
    this.color.push(color[0], color[1], color[2], alpha);
  }
}

/** Even points, clockwise on the screen, cut off at the frame. */
function prepare({ path }: PictureLayer, frame?: Frame): Point[] | null {
  let outline: Point[] = path.points.length > 40 ? resample(path, 1.5) : [...path.points];
  if (frame) outline = clip(outline, frame);
  outline = outline.filter((point, i) => {
    const before = outline[(i - 1 + outline.length) % outline.length];
    return Math.hypot(point[0] - before[0], point[1] - before[1]) > 0.02;
  });
  if (outline.length < 3) return null;
  if (signedArea(outline) < 0) outline.reverse();
  return outline;
}

const signedArea = (outline: readonly Point[]): number =>
  outline.reduce((sum, [x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;

const keepIn = ([x, y]: Point, frame?: Frame): Point =>
  frame ? [Math.min(frame.right, Math.max(frame.left, x)), Math.min(frame.bottom, Math.max(frame.top, y))] : [x, y];

/** Cuts a shape off at the edges of the frame, one side after the other. */
function clip(outline: readonly Point[], frame: Frame): Point[] {
  const sides: [axis: 0 | 1, limit: number, sign: number][] = [
    [0, frame.left, 1], [0, frame.right, -1], [1, frame.top, 1], [1, frame.bottom, -1],
  ];
  let points = [...outline];
  for (const [axis, limit, sign] of sides) {
    const result: Point[] = [];
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length];
      const here = (point[axis] - limit) * sign;
      const there = (next[axis] - limit) * sign;
      if (here >= 0) result.push(point);
      if (here >= 0 !== there >= 0) {
        const t = here / (here - there);
        result.push([point[0] + (next[0] - point[0]) * t, point[1] + (next[1] - point[1]) * t]);
      }
    });
    points = result;
  }
  return points;
}

const triangulate = (outline: readonly Point[]): number[][] =>
  ShapeUtils.triangulateShape(outline.map(([x, y]) => new Vector2(x, y)), []);

function readFill(fill: string): { color: readonly number[]; alpha: number } {
  if (fill.startsWith('#')) return { color: rgb(fill), alpha: 1 };
  const [r, g, b, a] = fill.match(/[\d.]+/g)!.map(Number);
  return { color: [r / 255, g / 255, b / 255], alpha: a };
}

const VERTEX = /* glsl */ `
  uniform float rise;
  uniform float sceneId;
  uniform float story;
  uniform float takeoff;
  uniform float spread;
  attribute float level;
  attribute vec4 color;
  varying vec4 vColor;
  void main() {
    // Lower sheets start first. Each one swings a little past its height and settles.
    float t = clamp(rise * 1.7 - level * 0.07, 0.0, 1.0);
    float swing = 1.0 - exp(-6.0 * t) * cos(t * 9.0);
    float up = t >= 1.0 ? 1.0 : swing;
    vColor = color;
    vec3 place = vec3(position.xy, max(level * spread * up, level * 0.05) + position.z * mix(0.12, 1.0, min(1.0, up)));
    if (sceneId == 1.0 && level >= 4.0 && takeoff > 0.0) {
      // Bank the four folded sheets around their centre of mass before lifting off the stamp.
      float tFly = takeoff;
      float roll = sin(tFly * 3.14159) * -0.83;
      float turn = sin(tFly * 5.4) * 0.36;
      place.z -= 11.0;
      place.xz = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * place.xz;
      place.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * place.xy;
      place += vec3(-9.0 * sin(4.0 * tFly) + 151.0 * tFly * tFly,
                    132.0 * tFly * tFly + 20.0 * tFly, 11.0 + 70.0 * tFly);
    }
    if (sceneId == 2.0 && story > 0.0) {
      // The two solar discs sink behind the nearer stonework. Leave the foreground warm.
      if (level == 0.0 || abs(level - 0.6) < 0.01) place.y -= 40.0 * story;
      vec3 dusk = (level < 0.2) ? mix(vec3(0.99, 0.39, 0.26), vec3(0.28, 0.17, 0.55), smoothstep(-18.0, 68.0, position.y))
                  : (level < 1.0 ? vec3(1.0, 0.76, 0.34) : vColor.rgb * vec3(0.82, 0.56, 0.68));
      if (level < 0.2 && position.z > 0.0) vColor.rgb = mix(vColor.rgb, dusk, story);
      else if (level > 0.2) vColor.rgb = mix(vColor.rgb, dusk, story * 0.85);
    }
    if (sceneId == 3.0 && story > 0.0) {
      if (level < 2.1) vColor.rgb = mix(vColor.rgb, vColor.rgb * vec3(0.24, 0.34, 0.66), story * 0.85);
      if (abs(level - 7.1) < 0.01) {
        float lit = smoothstep(0.04, 0.25, story - 0.52 * fract(abs(position.x) * 0.09));
        vColor.rgb = mix(vColor.rgb, vec3(1.0, 0.91, 0.41), lit);
      }
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float fade;
  varying vec4 vColor;
  void main() {
    gl_FragColor = vec4(vColor.rgb, vColor.a * fade);
  }
`;
