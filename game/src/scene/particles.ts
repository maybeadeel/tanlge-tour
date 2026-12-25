import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial,
} from 'three';
import type { Rgb } from './shading';

const LIMIT = 280;
const GRAVITY = 150;

type Kind = 'drop' | 'ring' | 'spark' | 'paper' | 'petal' | 'ember';
const KINDS: Record<Kind, number> = { drop: 0, ring: 1, spark: 2, paper: 3, petal: 4, ember: 5 };

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  spin: number;
  turn: number;
  weight: number;
  drag: number;
  age: number;
  life: number;
  color: Rgb;
}

/** Small short-lived things: droplets, rings, sparks and confetti. All of them cost one draw call. */
export class Particles {
  readonly mesh: Mesh;
  private readonly place: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  private readonly form: InstancedBufferAttribute;
  private readonly geometry = new InstancedBufferGeometry();
  private alive: Particle[] = [];

  constructor() {
    const quad = new PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name: string) => {
      const buffer = new InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4);
      buffer.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, buffer);
      return buffer;
    };
    this.place = attribute('place');
    this.look = attribute('look');
    this.form = attribute('form');
    this.geometry.instanceCount = 0;
    this.mesh = new Mesh(this.geometry, new ShaderMaterial({
      transparent: true, depthWrite: false, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 20;
  }

  /** A rope's two balls have met. */
  burst(x: number, y: number, z: number, color: Rgb, power = 1): void {
    this.add({ kind: 'ring', x, y, z, size: 3, grow: 46 * power, life: 0.42, color });
    const count = Math.round(11 * power);
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) / count) * Math.PI * 2;
      const speed = (22 + Math.random() * 46) * power;
      this.add({
        kind: 'drop', x, y, z, color, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, vz: 30 + Math.random() * 60,
        size: 0.8 + Math.random() * 1.5, grow: -1.2, life: 0.45 + Math.random() * 0.3, weight: 1, drag: 2.4,
      });
    }
    for (let i = 0; i < 4 * power; i++) this.sparkle(x, y, z, 14, [1, 0.96, 0.8]);
  }

  sparkle(x: number, y: number, z: number, reach: number, color: Rgb): void {
    const angle = Math.random() * Math.PI * 2;
    const away = Math.random() * reach;
    this.add({
      kind: 'spark', x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away, z: z + 6, color,
      size: 1.8 + Math.random() * 2.4, life: 0.4 + Math.random() * 0.35, age: -Math.random() * 0.12, turn: 2,
    });
  }

  /** Splinters of ice. */
  shatter(x: number, y: number, z: number): void {
    for (let i = 0; i < 4; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 14 + Math.random() * 34;
      this.add({
        kind: 'paper', x, y, z: z + 3, color: [0.86 - Math.random() * 0.2, 0.96, 1],
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed + 12, size: 0.9 + Math.random() * 1.2,
        spin: Math.random() * 6, turn: (Math.random() - 0.5) * 22, life: 0.45 + Math.random() * 0.3, weight: 0.8, drag: 2,
      });
    }
  }

  /** Glowing sparks shoot out and rain down. `reach` is how far they get. */
  embers(x: number, y: number, z: number, reach: number, count: number, color: Rgb = [1, 0.78, 0.25]): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = reach * (1.4 + Math.random() * 3.4);
      this.add({
        kind: 'ember', x, y, z, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color: i % 3 ? color : [1, 1, 0.9],
        size: 1.7 + Math.random(), grow: -1.4, life: 0.4 + Math.random() * 0.5, weight: 0.5, drag: 3,
      });
    }
  }

  /** What is left of a rope flies away from `fromX`, `fromY`. */
  scraps(x: number, y: number, z: number, color: Rgb, fromX: number, fromY: number): void {
    const away = Math.atan2(y - fromY, x - fromX);
    for (let i = 0; i < 5; i++) {
      const angle = away + (Math.random() - 0.5) * 1.5;
      const speed = 55 + Math.random() * 95;
      this.add({
        kind: 'paper', x, y, z: z + 8, color, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed + 20, vz: 20 + Math.random() * 30,
        size: 1.3 + Math.random() * 1.2, spin: Math.random() * 6, turn: (Math.random() - 0.5) * 20, life: 0.5 + Math.random() * 0.4, weight: 0.9, drag: 1.8,
      });
    }
  }

  /** Confetti that shoots up from a point below the board. */
  confetti(x: number, y: number, count: number, colors: readonly Rgb[], direction = Math.PI / 2, power = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = direction + (Math.random() - 0.5) * 0.9;
      const speed = (150 + Math.random() * 190) * power;
      this.add({
        kind: 'paper', x: x + (Math.random() - 0.5) * 8, y, z: 24 + Math.random() * 26, color: colors[i % colors.length],
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, vz: Math.random() * 20,
        size: 1.6 + Math.random() * 1.3, spin: Math.random() * 6, turn: (Math.random() - 0.5) * 16,
        life: 1.7 + Math.random() * 1.1, weight: 0.85, drag: 1.7,
      });
    }
  }

  /** Distant fireworks start at a single point above the skyline and fall in arcs. */
  firework(x: number, y: number, color: Rgb): void {
    for (let i = 0; i < 32; i++) {
      const angle = Math.PI * 2 * i / 32;
      const speed = i % 2 === 0 ? 52 + 10 * Math.random() : 24 + 13 * Math.random();
      this.add({
        kind: 'ember', x, y, z: 23, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        vz: (Math.random() - 0.5) * 35, color: i % 5 ? color : [1, 1, 0.95],
        size: 1.6, grow: -0.8, life: 0.74 + Math.random() * 0.52, weight: 0.19, drag: 1.38,
      });
    }
  }

  /** A brief breeze through the diorama. Petals tumble about their long axis. */
  drift(color: Rgb, flakes = false): void {
    for (let i = 0; i < 38; i++) {
      this.add({
        kind: flakes ? 'drop' : 'petal', x: Math.random() * 119 - 72, y: 65 + Math.random() * 32,
        z: 14 + Math.random() * 24, vx: 14 + Math.random() * 14, vy: -18 - Math.random() * 19,
        size: flakes ? 0.65 + Math.random() : 1.5 + Math.random() * 1.7,
        age: -Math.random() * 1.9, life: 2.3 + Math.random() * 1.1,
        spin: Math.random() * 6.28, turn: 1.4 + Math.random() * 3.2, drag: 0.12,
        color: i % 4 === 0 ? [1, 0.97, 0.95] : color,
      });
    }
  }

  /** Moves everything. Returns false when nothing is left. */
  update(seconds: number): boolean {
    if (this.alive.length === 0) return false;
    this.alive = this.alive.filter((p) => (p.age += seconds) < p.life);
    this.alive.forEach((p, i) => {
      if (p.age > 0) {
        const slow = Math.exp(-p.drag * seconds);
        p.vx *= slow;
        p.vy = p.vy * slow - (p.kind === 'paper' || p.kind === 'ember' ? GRAVITY * p.weight * seconds : 0);
        if (p.kind === 'petal') p.vx += Math.sin(p.age * 3 + p.spin) * 28 * seconds;
        p.vz = p.vz * slow - (p.kind === 'drop' ? GRAVITY * p.weight * seconds : 0);
        p.x += p.vx * seconds;
        p.y += p.vy * seconds;
        p.z = Math.max(1, p.z + p.vz * seconds);
        p.spin += p.turn * seconds;
        p.size = Math.max(0, p.size + p.grow * seconds * (p.kind === 'ring' ? Math.exp(-p.age * 5) : 1));
      }
      const left = 1 - Math.max(0, p.age) / p.life;
      const shown = p.age < 0 ? 0 : 1;
      const size = p.kind === 'spark' ? p.size * Math.sin(left * Math.PI) : p.size;
      this.place.setXYZW(i, p.x, p.y, p.z, size * shown);
      this.look.setXYZW(i, p.color[0], p.color[1], p.color[2], p.kind === 'ring' ? left * 0.8 : Math.min(1, left * 4));
      this.form.setXYZW(i, KINDS[p.kind], p.spin, p.kind === 'paper' || p.kind === 'petal' ? Math.cos(p.spin * 1.7 + i) : 1, left);
    });
    this.geometry.instanceCount = this.alive.length;
    this.mesh.visible = this.alive.length > 0;
    this.place.needsUpdate = this.look.needsUpdate = this.form.needsUpdate = true;
    return true;
  }

  clear(): void {
    this.alive = [];
    this.geometry.instanceCount = 0;
    this.mesh.visible = false;
  }

  private add(particle: Partial<Particle> & Pick<Particle, 'kind' | 'x' | 'y' | 'z' | 'size' | 'life' | 'color'>): void {
    if (this.alive.length >= LIMIT) this.alive.shift();
    this.alive.push({ vx: 0, vy: 0, vz: 0, grow: 0, spin: 0, turn: 0, weight: 0, drag: 0, age: 0, ...particle });
  }
}

const VERTEX = /* glsl */ `
  attribute vec4 place;
  attribute vec4 look;
  attribute vec4 form;
  varying vec2 vPlace;
  varying vec4 vLook;
  varying vec2 vForm;
  void main() {
    vPlace = position.xy;
    vLook = look;
    vForm = vec2(form.x, form.w);
    vec2 corner = position.xy * place.w;
    if (form.x > 2.5 && form.x < 4.5) corner *= vec2(1.0, 0.72 * form.z);
    if (form.x > 4.5) corner *= 1.65;
    float c = cos(form.y);
    float s = sin(form.y);
    vec4 seen = modelViewMatrix * vec4(place.xyz, 1.0);
    seen.xy += vec2(corner.x * c - corner.y * s, corner.x * s + corner.y * c) * length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix * seen;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec2 vPlace;
  varying vec4 vLook;
  varying vec2 vForm;
  void main() {
    float away = length(vPlace);
    vec3 color = vLook.rgb;
    float alpha = vLook.a;
    if (vForm.x < 0.5) {
      // A droplet with a small highlight.
      alpha *= smoothstep(1.0, 0.86, away);
      color = mix(color * 0.82, color, smoothstep(0.9, 0.2, length(vPlace - vec2(-0.2, 0.2))));
      color += smoothstep(0.34, 0.18, length(vPlace - vec2(-0.34, 0.36))) * 0.75;
    } else if (vForm.x < 1.5) {
      float thin = 0.10 + vForm.y * 0.26;
      alpha *= smoothstep(1.0, 0.94, away) * smoothstep(1.0 - thin - 0.08, 1.0 - thin, away);
      color = mix(color, vec3(1.0), 0.35);
    } else if (vForm.x < 2.5) {
      vec2 p = abs(vPlace);
      float star = sqrt(p.x) + sqrt(p.y);
      alpha *= 1.0 - smoothstep(0.8, 1.0, star);
    } else if (vForm.x > 4.5) {
      alpha *= max(0.0, 1.0 - away) * vForm.y;
      color = mix(color, vec3(1.0), 1.0 - smoothstep(0.0, 0.4, away));
    } else if (vForm.x > 3.5) {
      vec2 p = vPlace;
      p.x += 0.19 * p.y * p.y;
      float dip = 0.23 * max(0.0, 1.0 - abs(p.y) * 3.0) * step(0.0, p.x);
      alpha *= 1.0 - smoothstep(0.83, 0.99, length(p) + dip);
      color = mix(color, vec3(1.0, 0.55, 0.7), (1.0 - p.x) * 0.32);
    }
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
  }
`;
