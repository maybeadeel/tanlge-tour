import {
  BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3, Vector4,
} from 'three';
import { SKINS } from '../rewards';
import { ROPE_COLORS } from './palette';
import { BALL_RADIUS, ROPE_RADIUS, type RopeShape } from './ropeStack';
import { candyLight, CANDY_GLSL, rgb } from './shading';

/** Two vec4 per rope must fit into the 256 vectors every phone offers. */
export const MAX_ROPES = 90;
const SIDES = 8;

/** Everything an animation can change about one rope. */
export class RopeState {
  /** Height above its place on the board. */
  lift = 0;
  /** The visible part of the rope, from 0 to 1. The balls sit at both ends of it. */
  from = 0;
  to = 1;
  /** Sideways swing in the middle, like a plucked string. */
  swing = 0;
  shiftX = 0;
  glow = 0;
  /** 1 turns the rope white. */
  flash = 0;
  /** 1 is frozen in ice. Frozen ropes do not glow. */
  ice = 0;
  thickness = 1;
  ballA = 1;
  ballB = 1;
}

const ROPE_STATE_GLSL = /* glsl */ `
  uniform vec4 stateA[${MAX_ROPES}];
  uniform vec4 stateB[${MAX_ROPES}];
  attribute vec3 info;
  float inside(float t, vec4 a) { return step(a.y - 0.0001, t) * step(t, a.z + 0.0001) * step(a.y + 0.0005, a.z); }
  vec3 bend(vec3 place, vec2 side, float t, vec4 a, vec4 b) {
    place.xy += side * a.w * sin(t * 3.14159);
    place.x += b.w;
    place.z += a.x * (0.75 + 0.25 * sin(t * 3.14159));
    return place;
  }
`;

/**
 * All ropes of a board. They share a handful of draw calls: the shapes never change,
 * the graphics chip bends them with a few numbers per rope.
 */
export class RopeBoard {
  readonly group = new Group();
  readonly shapes: readonly RopeShape[];
  readonly states: readonly RopeState[];
  readonly radius: number;
  readonly ballRadius: number;

  private readonly stateA = Array.from({ length: MAX_ROPES }, () => new Vector4());
  private readonly stateB = Array.from({ length: MAX_ROPES }, () => new Vector4());
  private readonly balls: InstancedBufferGeometry;
  private readonly ballShadows: InstancedBufferGeometry;
  private readonly glowMesh: Mesh;
  private readonly meshes: Mesh[];
  private readonly spot = new Vector3();
  private skinIndex = 0;
  private readonly look = { value: 0 };
  private readonly dye = { value: new Vector4() };

  /** A skin selects a pattern and a secondary dye without changing puzzle colours. */
  constructor(shapes: readonly RopeShape[], thickness = 1, skin = 0) {
    this.shapes = shapes;
    this.skin = skin;
    this.states = shapes.map(() => new RopeState());
    this.radius = ROPE_RADIUS * thickness;
    this.ballRadius = BALL_RADIUS * thickness;
    const uniforms = { stateA: { value: this.stateA }, stateB: { value: this.stateB } };

    const tubes = new Mesh(buildTubes(shapes), new ShaderMaterial({
      uniforms: { ...uniforms, candy: { value: candyLight() }, radius: { value: this.radius }, skin: this.look, dye: this.dye },
      vertexShader: TUBE_VERTEX,
      fragmentShader: TUBE_FRAGMENT,
    }));
    const ribbons = buildRibbons(shapes);
    const shadows = new Mesh(ribbons, ribbonMaterial({ ...uniforms, width: { value: this.radius * 2.3 }, isGlow: { value: 0 } }));
    this.glowMesh = new Mesh(ribbons, ribbonMaterial({ ...uniforms, width: { value: this.radius * 4.6 }, isGlow: { value: 1 } }));

    // Only the upper part of a ball can ever be seen.
    const dome = new SphereGeometry(1, 20, 11, 0, Math.PI * 2, 0, Math.PI * 0.62);
    dome.rotateX(Math.PI / 2);
    this.balls = instanced(dome, shapes.length * 2);
    const ballMesh = new Mesh(this.balls, new ShaderMaterial({
      uniforms: { candy: { value: candyLight() }, dye: this.dye }, vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT,
    }));
    this.ballShadows = instanced(new PlaneGeometry(2, 2), shapes.length * 2);
    this.ballShadows.setAttribute('ball', this.balls.getAttribute('ball'));
    this.ballShadows.setAttribute('tint', this.balls.getAttribute('tint'));
    const ballShadowMesh = new Mesh(this.ballShadows, new ShaderMaterial({
      transparent: true, depthWrite: false, vertexShader: BALL_SHADOW_VERTEX, fragmentShader: BALL_SHADOW_FRAGMENT,
      uniforms: { ballRadius: { value: this.ballRadius } },
    }));

    shadows.renderOrder = 1;
    ballShadowMesh.renderOrder = 1;
    this.glowMesh.renderOrder = 2;
    this.meshes = [tubes, ballMesh, shadows, ballShadowMesh, this.glowMesh];
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.update();
  }

  get skin(): number {
    return this.skinIndex;
  }

  set skin(value: number) {
    const skin = SKINS[value] ?? SKINS[0];
    this.skinIndex = value;
    this.look.value = skin.pattern;
    this.dye.value.set(...rgb(skin.tint), value < 4 ? 0 : 0.22);
  }

  /** Sends the numbers in `states` to the graphics chip. Call before drawing when something changed. */
  update(): void {
    const ball = this.balls.getAttribute('ball') as InstancedBufferAttribute;
    const tint = this.balls.getAttribute('tint') as InstancedBufferAttribute;
    let anyGlow = false;
    this.shapes.forEach((shape, i) => {
      const s = this.states[i];
      this.stateA[i].set(s.lift, s.from, s.to, s.swing);
      // Glow and ice share a number, because the graphics chip has little room: ice is below zero.
      this.stateB[i].set(s.ice > 0 ? -s.ice : s.glow, s.flash, s.thickness, s.shiftX);
      anyGlow ||= s.glow > 0.01 || s.ice > 0.01;
      const [r, g, b] = rgb(ROPE_COLORS[shape.color]);
      const light = s.ice > 0 && s.flash < 0.1 ? -s.ice : Math.max(s.flash, s.glow * 0.25);
      for (const end of [0, 1]) {
        this.pointAt(i, end === 0 ? s.from : s.to, this.spot);
        const size = this.ballRadius * (end === 0 ? s.ballA : s.ballB);
        ball.setXYZW(i * 2 + end, this.spot.x, this.spot.y, this.spot.z, s.to > s.from ? size : 0);
        tint.setXYZW(i * 2 + end, r, g, b, light);
      }
    });
    ball.needsUpdate = true;
    tint.needsUpdate = true;
    this.glowMesh.visible = anyGlow;
  }

  /** The place on a rope, from 0 to 1, as it is drawn right now. */
  pointAt(id: number, t: number, target: Vector3): Vector3 {
    const { points, count } = this.shapes[id];
    const s = this.states[id];
    const at = Math.min(1, Math.max(0, t)) * (count - 1);
    const i = Math.min(count - 2, Math.floor(at));
    const f = at - i;
    const mix = (axis: number) => points[i * 3 + axis] * (1 - f) + points[i * 3 + 3 + axis] * f;
    const wave = Math.sin(t * Math.PI);
    const dx = points[i * 3 + 3] - points[i * 3];
    const dy = points[i * 3 + 4] - points[i * 3 + 1];
    const size = Math.hypot(dx, dy) || 1;
    return target.set(
      mix(0) - (dy / size) * s.swing * wave + s.shiftX,
      mix(1) + (dx / size) * s.swing * wave,
      mix(2) + s.lift * (0.75 + 0.25 * wave),
    );
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
    }
  }
}

function instanced(shape: BufferGeometry, count: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.index = shape.index;
  geometry.setAttribute('position', shape.getAttribute('position'));
  geometry.setAttribute('uv', shape.getAttribute('uv'));
  geometry.setAttribute('ball', new InstancedBufferAttribute(new Float32Array(count * 4), 4));
  geometry.setAttribute('tint', new InstancedBufferAttribute(new Float32Array(count * 4), 4));
  geometry.instanceCount = count;
  return geometry;
}

/** Sideways direction and slope at every point of a rope. */
function framesOf({ points, count }: RopeShape): { side: Float32Array; slope: Float32Array; along: Float32Array } {
  const side = new Float32Array(count * 2);
  const slope = new Float32Array(count);
  const along = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1) * 3;
    const b = Math.min(count - 1, i + 1) * 3;
    const dx = points[b] - points[a];
    const dy = points[b + 1] - points[a + 1];
    const size = Math.hypot(dx, dy) || 1;
    side[i * 2] = -dy / size;
    side[i * 2 + 1] = dx / size;
    slope[i] = (points[b + 2] - points[a + 2]) / size;
    if (i > 0) along[i] = along[i - 1] + Math.hypot(points[i * 3] - points[i * 3 - 3], points[i * 3 + 1] - points[i * 3 - 2]);
  }
  return { side, slope, along };
}

function buildTubes(shapes: readonly RopeShape[]): BufferGeometry {
  const rings = shapes.reduce((sum, shape) => sum + shape.count, 0);
  const vertices = rings * (SIDES + 1);
  const position = new Float32Array(vertices * 3);
  const frame = new Float32Array(vertices * 3);
  const arc = new Float32Array(vertices);
  const info = new Float32Array(vertices * 3);
  const tint = new Float32Array(vertices * 3);
  const index: number[] = [];
  let v = 0;
  shapes.forEach((shape, rope) => {
    const { side, slope, along } = framesOf(shape);
    const color = rgb(ROPE_COLORS[shape.color]);
    for (let i = 0; i < shape.count; i++) {
      for (let s = 0; s <= SIDES; s++) {
        // The camera looks from above, so the underside is left out.
        const angle = -0.45 + (s / SIDES) * (Math.PI + 0.9);
        position.set(shape.points.subarray(i * 3, i * 3 + 3), v * 3);
        frame.set([side[i * 2], side[i * 2 + 1], slope[i]], v * 3);
        arc[v] = angle;
        info.set([i / (shape.count - 1), rope, along[i]], v * 3);
        tint.set(color, v * 3);
        if (i > 0 && s > 0) index.push(v - SIDES - 2, v - SIDES - 1, v - 1, v - 1, v - SIDES - 1, v);
        v++;
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('frame', new BufferAttribute(frame, 3));
  geometry.setAttribute('arc', new BufferAttribute(arc, 1));
  geometry.setAttribute('info', new BufferAttribute(info, 3));
  geometry.setAttribute('tint', new BufferAttribute(tint, 3));
  geometry.setIndex(index);
  return geometry;
}

function buildRibbons(shapes: readonly RopeShape[]): BufferGeometry {
  // Both ends get one more ring, which gives the glow a round end.
  const rings = shapes.reduce((sum, shape) => sum + shape.count + 2, 0);
  const position = new Float32Array(rings * 6);
  const spread = new Float32Array(rings * 6);
  const cap = new Float32Array(rings * 2);
  const info = new Float32Array(rings * 6);
  const tint = new Float32Array(rings * 6);
  const index: number[] = [];
  let v = 0;
  shapes.forEach((shape, rope) => {
    const { side, along } = framesOf(shape);
    const color = rgb(ROPE_COLORS[shape.color]);
    for (let ring = -1; ring <= shape.count; ring++) {
      const i = Math.min(shape.count - 1, Math.max(0, ring));
      for (const edge of [-1, 1]) {
        position.set(shape.points.subarray(i * 3, i * 3 + 3), v * 3);
        spread.set([side[i * 2], side[i * 2 + 1], edge * roomBeside(shape, i, side[i * 2] * edge, side[i * 2 + 1] * edge)], v * 3);
        info.set([i / (shape.count - 1), rope, along[i]], v * 3);
        tint.set(color, v * 3);
        cap[v] = ring - i;
        if (ring >= 0 && edge === 1) index.push(v - 3, v - 2, v - 1, v - 2, v, v - 1);
        v++;
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('spread', new BufferAttribute(spread, 3));
  geometry.setAttribute('cap', new BufferAttribute(cap, 1));
  geometry.setAttribute('info', new BufferAttribute(info, 3));
  geometry.setAttribute('tint', new BufferAttribute(tint, 3));
  geometry.setIndex(index);
  return geometry;
}

/** How far a ribbon may reach sideways before it would cover another part of the same rope twice. */
function roomBeside({ points, count }: RopeShape, i: number, nx: number, ny: number): number {
  let room = 12;
  for (let j = 0; j < count; j++) {
    const dx = points[i * 3] - points[j * 3];
    const dy = points[i * 3 + 1] - points[j * 3 + 1];
    const towards = -(dx * nx + dy * ny);
    if (towards > 1e-4) room = Math.min(room, (dx * dx + dy * dy) / (2 * towards));
  }
  return Math.max(0.01, room);
}

const TUBE_VERTEX = /* glsl */ `
  uniform float radius;
  attribute vec3 frame;
  attribute float arc;
  attribute vec3 tint;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec2 vTwist;
  varying vec2 vLight;
  varying float vGlint;
  ${ROPE_STATE_GLSL}
  void main() {
    int rope = int(info.y + 0.5);
    vec4 a = stateA[rope];
    vec4 b = stateB[rope];
    vec3 side = vec3(frame.xy, 0.0);
    vec3 forward = normalize(vec3(frame.y, -frame.x, frame.z));
    vec3 up = normalize(cross(forward, side));
    vec3 outward = side * cos(arc) + up * sin(arc);
    vec3 lamp = vec3(-0.40, 0.52, 0.76);
    vGlint = arc - atan(dot(lamp, up), dot(lamp, side));
    vec3 place = bend(position, frame.xy, info.x, a, b);
    place += outward * radius * b.z * inside(info.x, a);
    vNormal = normalMatrix * outward;
    vTint = tint;
    vTwist = vec2(info.z, arc);
    vLight = vec2(b.x, b.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`;

const TUBE_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec2 vTwist;
  varying vec2 vLight;
  varying float vGlint;
  uniform float skin;
  uniform vec4 dye;
  ${CANDY_GLSL}
  // Pattern coordinates follow arc length and the angle around the cable.
  float band(float value, float radius) {
    float blur = max(0.012, fwidth(value) * 0.55);
    return 1.0 - smoothstep(radius - blur, radius + blur, abs(value));
  }
  vec3 dress(vec3 base) {
    float s = vTwist.x;
    float side = (vTwist.y - 1.5708) * 0.74;
    vec3 body = mix(base, dye.rgb, dye.w);
    vec3 trim = mix(vec3(1.0, 0.985, 0.94), dye.rgb, dye.w * 2.4);
    float cord = s * 3.0 + vTwist.y * 3.0;
    float detail = 1.0 - smoothstep(1.3, 3.3, fwidth(cord));
    float weave = 1.0 + 0.065 * cos(cord) * detail;
    if (skin < 0.5) return body * weave;
    if (skin < 1.5) {
      float turn = fract((s * 0.9 + vTwist.y) / 3.14159) - 0.5;
      return mix(body * weave, trim, band(turn, 0.15) * 0.92);
    }
    if (skin < 2.5) {
      float strand = abs(fract((s * 1.15 + vTwist.y * 1.1) / 1.9) - 0.5) * 2.0;
      return mix(body, body * mix(0.48, 1.16, smoothstep(0.03, 0.52, strand)), detail);
    }
    if (skin < 3.5) {
      float bead = abs(fract(s / 3.4) - 0.5) * 2.0;
      return body * mix(1.15, 0.4, smoothstep(0.48, 1.0, bead)) + trim * band(bead - 0.92, 0.06) * 0.28;
    }
    vec2 p = vec2((fract(s / 5.4) - 0.5) * 2.0, side);
    float mask;
    if (skin < 4.5) {
      mask = band(abs(side) - 0.46, 0.09) * band(p.x, 0.56);
    } else if (skin < 5.5) {
      mask = band(abs(p.x) + abs(p.y) - 0.68, 0.13);
    } else if (skin < 6.5) {
      mask = band(length(vec2(p.x * 0.75, p.y)) - 0.49, 0.13);
      mask = max(mask, band(p.y, 0.12) * smoothstep(0.5, 0.75, abs(p.x)));
    } else {
      vec2 star = sqrt(abs(p));
      mask = band(star.x + star.y, 0.93);
    }
    return mix(body * weave, trim, mask);
  }
  void main() {
    vec3 color = candyColor(dress(vTint), vNormal, 0.22);
    float glint = 1.0 - smoothstep(0.08, 0.34, abs(vGlint));
    color += vec3(0.07, 0.09, 0.15) * pow(1.0 - clamp(vNormal.z, 0.0, 1.0), 3.0);
    color += vec3(1.0, 0.98, 0.95) * glint * 0.62;
    float ice = clamp(-vLight.x, 0.0, 1.0);
    vec2 facet = floor(vec2(vTwist.x * 0.55, vTwist.y * 1.6));
    float glitter = fract(sin(dot(facet, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 frost = mix(color, vec3(0.80, 0.94, 1.0), 0.3 + glitter * 0.3) + smoothstep(0.8, 1.0, glitter) * 0.25;
    color = mix(color, frost, ice);
    color = mix(color, vec3(1.0), clamp(vLight.y + max(0.0, vLight.x) * 0.22, 0.0, 1.0));
    gl_FragColor = vec4(color, 1.0);
  }
`;

function ribbonMaterial(uniforms: ShaderMaterial['uniforms']): ShaderMaterial {
  return new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: DoubleSide, vertexShader: RIBBON_VERTEX, fragmentShader: RIBBON_FRAGMENT,
  });
}

/** Light comes from the upper left, so shadows fall to the lower right. */
const SHADOW_DIRECTION = 'vec2(0.42, -0.62)';

const RIBBON_VERTEX = /* glsl */ `
  uniform float width;
  uniform float isGlow;
  attribute vec3 spread;
  attribute float cap;
  attribute vec3 tint;
  varying vec2 vEdge;
  varying vec4 vColor;
  varying float vIce;
  ${ROPE_STATE_GLSL}
  void main() {
    int rope = int(info.y + 0.5);
    vec4 a = stateA[rope];
    vec4 b = stateB[rope];
    float visible = inside(info.x, a);
    vec3 place = bend(position, spread.xy, info.x, a, b);
    float grown = width;
    vIce = 0.0;
    if (isGlow < 0.5) {
      float height = max(0.0, a.x);
      place.z = position.z - 1.15;
      place.xy += ${SHADOW_DIRECTION} * (1.5 + height * 0.55);
      grown += height * 0.16;
      float over = smoothstep(width * 0.62, width * 1.15, position.z);
      vColor = vec4(0.15, 0.08, 0.34, (0.5 + over * 0.34) / (1.0 + height * 0.09));
    } else {
      place.z -= 0.2;
      vColor = vec4(mix(tint, vec3(1.0, 0.95, 0.75), 0.15), max(0.0, b.x));
      vIce = max(0.0, -b.x);
      if (vIce > 0.0) {
        // A bumpy shell of ice around the rope.
        grown *= 0.52 + 0.045 * sin(info.z * 0.9) + 0.03 * sin(info.z * 2.3 + sign(spread.z));
        vColor = vec4(0.74, 0.91, 1.0, vIce);
      }
    }
    vColor.a *= visible;
    float reach = min(grown, abs(spread.z));
    float beyond = cap * isGlow;
    place.xy += (spread.xy * sign(spread.z) * reach + vec2(spread.y, -spread.x) * beyond * grown) * visible;
    vEdge = vec2(reach / grown * sign(spread.z), beyond);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`;

const RIBBON_FRAGMENT = /* glsl */ `
  varying vec2 vEdge;
  varying vec4 vColor;
  varying float vIce;
  void main() {
    float away = length(vEdge);
    float fade = 1.0 - smoothstep(0.13, 1.0, away);
    vec3 color = vColor.rgb;
    if (vIce > 0.0) {
      // Clear in the middle, white along the edge, lighter on the side of the lamp.
      float rim = smoothstep(0.66, 0.86, away);
      fade = (1.0 - smoothstep(0.94, 1.0, away)) * mix(0.62, 0.96, rim);
      color = mix(color, vec3(0.97, 0.995, 1.0), rim * 0.85);
    }
    gl_FragColor = vec4(color, vColor.a * fade);
  }
`;

const BALL_VERTEX = /* glsl */ `
  attribute vec4 ball;
  attribute vec4 tint;
  varying vec3 vNormal;
  varying vec4 vTint;
  void main() {
    vNormal = normalMatrix * position;
    vTint = tint;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(ball.xyz + position * ball.w, 1.0);
  }
`;

const BALL_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec4 vTint;
  uniform vec4 dye;
  ${CANDY_GLSL}
  void main() {
    vec3 color = candyColor(mix(vTint.rgb, dye.rgb, dye.w), vNormal, 1.0);
    color = mix(color, vec3(0.82, 0.95, 1.0), clamp(-vTint.a, 0.0, 1.0) * 0.5);
    gl_FragColor = vec4(mix(color, vec3(1.0), clamp(vTint.a, 0.0, 1.0)), 1.0);
  }
`;

const BALL_SHADOW_VERTEX = /* glsl */ `
  uniform float ballRadius;
  attribute vec4 ball;
  varying vec2 vPlace;
  varying float vStrength;
  void main() {
    float height = max(0.0, ball.z - ballRadius);
    vPlace = position.xy;
    vStrength = 0.5 / (1.0 + height * 0.08) * step(0.05, ball.w);
    vec3 place = vec3(ball.xy + ${SHADOW_DIRECTION} * (1.9 + height * 0.55), max(0.12, ball.z - ballRadius * 1.15 - height * 0.55));
    place.xy += position.xy * ball.w * (1.42 + height * 0.03);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`;

const BALL_SHADOW_FRAGMENT = /* glsl */ `
  varying vec2 vPlace;
  varying float vStrength;
  void main() {
    gl_FragColor = vec4(0.17, 0.10, 0.36, vStrength * smoothstep(1.0, 0.3, length(vPlace)));
  }
`;
