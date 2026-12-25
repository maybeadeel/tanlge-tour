import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  ShaderMaterial, SphereGeometry, type Vector3,
} from 'three';
import { candyLight, CANDY_GLSL, rgb, type Rgb } from './shading';

/** What a flat light can look like. */
const KINDS = { shadow: 0, target: 1, ring: 2, rays: 3, glow: 4 } as const;

/** Something flat between the toys: a shadow, a ring, rays or a glow. It reaches from -1 to 1 before it is scaled. */
export class Light {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor(kind: keyof typeof KINDS, color: number, order: number) {
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { kind: { value: KINDS[kind] }, color: { value: new Color().setRGB(...rgb(color)) }, alpha: { value: 0 }, phase: { value: 0 } },
      transparent: true, depthTest: false, depthWrite: false, vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT,
    }));
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = this.mesh.visible = false;
  }

  /** How strong it is. 0 is not drawn at all. */
  get alpha(): number {
    return this.mesh.material.uniforms.alpha.value as number;
  }

  set alpha(value: number) {
    this.mesh.material.uniforms.alpha.value = value;
    this.mesh.visible = value > 0.004;
  }

  /** The turn of a target and of rays. For a ring 0 is thick and 1 is as thin as a hair. */
  get phase(): number {
    return this.mesh.material.uniforms.phase.value as number;
  }

  set phase(value: number) {
    this.mesh.material.uniforms.phase.value = value;
  }

  put({ x, y, z }: Vector3, radius: number): this {
    this.mesh.position.set(x, y, z);
    this.mesh.scale.set(radius, radius, 1);
    return this;
  }
}

/** Glossy balls: caught ropes, puffs of smoke and clouds of dust. All of them cost two draw calls. */
export class Beads {
  readonly mesh: Mesh;
  private readonly rim: Mesh;
  private readonly form = new InstancedBufferGeometry();
  private readonly place: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;

  constructor(most: number, order: number, rim = 0) {
    const ball = new SphereGeometry(1, 18, 12);
    this.form.index = ball.index;
    this.form.setAttribute('position', ball.getAttribute('position'));
    const attribute = (name: string) => {
      const buffer = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
      buffer.setUsage(DynamicDrawUsage);
      this.form.setAttribute(name, buffer);
      return buffer;
    };
    this.place = attribute('place');
    this.tint = attribute('tint');
    this.form.instanceCount = most;
    const make = (thick: number) => {
      const mesh = new Mesh(this.form, new ShaderMaterial({
        uniforms: { candy: { value: candyLight() }, rim: { value: thick } }, transparent: true, vertexShader: BEAD_VERTEX, fragmentShader: BEAD_FRAGMENT,
      }));
      mesh.frustumCulled = false;
      return mesh;
    };
    this.mesh = make(0);
    this.mesh.renderOrder = order + 1;
    this.mesh.visible = false;
    this.rim = make(rim);
    this.rim.renderOrder = order;
    this.rim.visible = rim > 0;
    this.mesh.add(this.rim);
  }

  /** `light` runs from -1, dull like smoke, over 0, glossy, to 1, white. A radius of 0 hides a ball. */
  set(i: number, x: number, y: number, z: number, radius: number, [r, g, b]: Rgb, light = 0): void {
    this.place.setXYZW(i, x, y, z, radius);
    this.tint.setXYZW(i, r, g, b, light);
    this.place.needsUpdate = this.tint.needsUpdate = true;
  }

  clear(): void {
    this.place.array.fill(0);
    this.place.needsUpdate = true;
    this.mesh.visible = false;
  }
}

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  /** Below zero it waits for its turn. */
  age: number;
  life: number;
  /** From the first moment to the last. */
  colors: readonly Rgb[];
  /** See `Beads.set`. */
  light: number;
}

const MOST_PUFFS = 72;
/** Seconds after which a puff has lost most of its speed. */
const BRAKES = 0.2;
/** Smoke rises slowly, in pixels per second for every second. */
const RISING = 60;

/** Round clouds that swell, slow down and shrink away: fire, smoke and dust. */
export class Puffs {
  private readonly beads: Beads;
  private alive: Puff[] = [];

  constructor(order: number) {
    this.beads = new Beads(MOST_PUFFS, order);
  }

  get mesh(): Mesh {
    return this.beads.mesh;
  }

  add({ x, y, z }: Vector3, { speed: [vx, vy, vz], size, life, colors, light = -1, after = 0 }: {
    speed: readonly [number, number, number]; size: number; life: number; colors: readonly Rgb[]; light?: number; after?: number;
  }): void {
    if (this.alive.length >= MOST_PUFFS) this.alive.shift();
    this.alive.push({ x, y, z, vx, vy, vz, size, life, colors, light, age: -after });
  }

  /** Dust rolls away from something heavy that has just landed. The table is seen from above, so the ring is flat. */
  dust(place: Vector3, reach: number, count: number, colors: readonly Rgb[], size = reach * 0.2): void {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random() * 0.7) / count) * Math.PI * 2;
      const pace = (0.75 + Math.random() * 0.5) * (reach / BRAKES);
      this.add(place, {
        speed: [Math.cos(angle) * pace, Math.sin(angle) * pace * 0.5, 0], size: size * (0.8 + Math.random() * 0.6), life: 0.34 + Math.random() * 0.2, colors,
      });
    }
  }

  /** Returns false when nothing is left. */
  update(seconds: number): boolean {
    if (this.alive.length === 0) return false;
    this.alive = this.alive.filter((puff) => (puff.age += seconds) < puff.life);
    const { beads } = this;
    beads.clear();
    beads.mesh.visible = this.alive.length > 0;
    this.alive.forEach((puff, i) => {
      if (puff.age <= 0) return;
      const slow = Math.exp(-seconds / BRAKES);
      puff.vx *= slow;
      puff.vy = puff.vy * slow + RISING * seconds;
      puff.vz *= slow;
      puff.x += puff.vx * seconds;
      puff.y += puff.vy * seconds;
      puff.z += puff.vz * seconds;
      const t = puff.age / puff.life;
      const size = puff.size * Math.min(1, t / 0.16) ** 0.5 * (1 - Math.max(0, (t - 0.3) / 0.7) ** 1.8);
      const step = t * (puff.colors.length - 1);
      const [from, to] = [puff.colors[Math.floor(step)], puff.colors[Math.min(puff.colors.length - 1, Math.floor(step) + 1)]];
      const share = step % 1;
      beads.set(i, puff.x, puff.y, puff.z, size, [
        from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share,
      ], puff.light);
    });
    return true;
  }

  clear(): void {
    this.alive = [];
    this.beads.clear();
  }
}

/** One line of lightning. The points come one after the other, and `width` is its half. */
export interface Spark {
  points: readonly Vector3[];
  width: number;
}

const MOST_CORNERS = 420;

/** Lightning: ribbons of light with a white core that always face the player. */
export class Lightning {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly position = new BufferAttribute(new Float32Array(MOST_CORNERS * 3), 3);
  private readonly side = new BufferAttribute(new Float32Array(MOST_CORNERS), 1);
  private readonly index = new BufferAttribute(new Uint16Array(MOST_CORNERS * 3), 1);

  constructor(order: number) {
    const form = new BufferGeometry();
    for (const attribute of [this.position, this.side, this.index]) attribute.setUsage(DynamicDrawUsage);
    form.setAttribute('position', this.position);
    form.setAttribute('side', this.side);
    form.setIndex(this.index);
    this.mesh = new Mesh(form, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, vertexShader: BOLT_VERTEX, fragmentShader: BOLT_FRAGMENT,
    }));
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = this.mesh.visible = false;
  }

  /** Shows these lines and forgets the last ones. */
  show(sparks: readonly Spark[]): void {
    let corner = 0;
    let count = 0;
    for (const { points, width } of sparks) {
      if (corner + points.length * 2 > MOST_CORNERS) break;
      points.forEach((point, i) => {
        const before = points[Math.max(0, i - 1)];
        const after = points[Math.min(points.length - 1, i + 1)];
        const [dx, dy] = [after.x - before.x, after.y - before.y];
        const size = Math.hypot(dx, dy) || 1;
        // Both ends run out into a point.
        const wide = width * (i === 0 || i === points.length - 1 ? 0.35 : 1);
        for (const side of [-1, 1]) {
          this.position.setXYZ(corner, point.x - (dy / size) * side * wide, point.y + (dx / size) * side * wide, point.z);
          this.side.setX(corner++, side);
        }
        if (i === 0) return;
        for (const k of [4, 3, 2, 2, 3, 1]) this.index.setX(count++, corner - k);
      });
    }
    this.mesh.geometry.setDrawRange(0, count);
    this.mesh.visible = count > 0;
    this.position.needsUpdate = this.side.needsUpdate = this.index.needsUpdate = true;
  }
}

const LIGHT_VERTEX = /* glsl */ `
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LIGHT_FRAGMENT = /* glsl */ `
  uniform float kind;
  uniform vec3 color;
  uniform float alpha;
  uniform float phase;
  varying vec2 vPlace;
  void main() {
    float away = length(vPlace);
    if (away > 1.0) discard;
    float soft = fwidth(away) * 1.2;
    vec3 shown = color;
    float here;
    if (kind < 0.5) {
      here = smoothstep(1.0, 0.15, away);
    } else if (kind < 1.5) {
      // A paper ring with dashes on it, and a cross in the middle.
      float ring = abs(away - 0.88);
      float dash = abs(fract((atan(vPlace.y, vPlace.x) + phase) * 2.2282) - 0.5);
      float line = (1.0 - smoothstep(0.045, 0.045 + soft, ring)) * smoothstep(0.17, 0.2, dash);
      here = 1.0 - smoothstep(0.1, 0.1 + soft, ring);
      shown = mix(vec3(1.0, 0.98, 0.94), color, line);
    } else if (kind < 2.5) {
      float thick = mix(0.42, 0.03, phase);
      here = smoothstep(1.0, 1.0 - soft * 2.0, away) * smoothstep(1.0 - thick, 1.0 - thick * 0.35, away);
      shown = mix(color, vec3(1.0), smoothstep(1.0 - thick * 0.7, 1.0 - thick * 0.2, away) * 0.85);
    } else if (kind < 3.5) {
      float ray = 0.5 + 0.5 * cos((atan(vPlace.y, vPlace.x) + phase) * 9.0);
      here = smoothstep(0.42, 0.6, ray) * (1.0 - away) * (0.4 + 0.6 * smoothstep(0.0, 0.25, away));
    } else {
      here = (1.0 - away) * (1.0 - away);
      shown = mix(color, vec3(1.0), smoothstep(0.5, 0.0, away) * 0.9);
    }
    gl_FragColor = vec4(shown, here * alpha);
  }
`;

const BEAD_VERTEX = /* glsl */ `
  uniform float rim;
  attribute vec4 place;
  attribute vec4 tint;
  varying vec3 vNormal;
  varying vec4 vTint;
  void main() {
    vNormal = normalMatrix * position;
    vTint = tint;
    // The rim lies a little behind its ball.
    vec3 at = place.xyz + position * (place.w + rim * step(0.5, place.w)) - vec3(0.0, 0.0, rim > 0.0 ? place.w + rim : 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }
`;

const BEAD_FRAGMENT = /* glsl */ `
  uniform float rim;
  varying vec3 vNormal;
  varying vec4 vTint;
  ${CANDY_GLSL}
  void main() {
    vec3 color = candyColor(vTint.rgb, vNormal, 1.0 - clamp(-vTint.a, 0.0, 1.0));
    color = mix(color, vTint.rgb, clamp(-vTint.a, 0.0, 1.0) * 0.45);
    color = mix(color, vec3(1.0), clamp(vTint.a, 0.0, 1.0));
    gl_FragColor = vec4(rim > 0.0 ? vec3(1.0, 0.98, 0.94) : color, 1.0);
  }
`;

const BOLT_VERTEX = /* glsl */ `
  attribute float side;
  varying float vSide;
  void main() {
    vSide = side;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BOLT_FRAGMENT = /* glsl */ `
  varying float vSide;
  void main() {
    float away = abs(vSide);
    float glow = 1.0 - away;
    float core = 1.0 - smoothstep(0.16, 0.3, away);
    vec3 color = mix(vec3(0.42, 0.62, 1.0), vec3(0.72, 0.88, 1.0), smoothstep(0.55, 0.25, away));
    gl_FragColor = vec4(mix(color, vec3(1.0), core), max(core, glow * glow * 0.95));
  }
`;
