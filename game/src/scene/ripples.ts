import { Vector4 } from 'three';

/** More waves at once would only be noise. The oldest one makes room. */
const MOST = 4;

interface Wave {
  x: number;
  y: number;
  power: number;
  reach: number;
  life: number;
  age: number;
}

/**
 * Waves that run through everything on the board, as if it lay on a cloth. The graphics chip bends ropes, balls and
 * paper with the same four numbers per wave, so a wave costs next to nothing, no matter how many ropes there are.
 */
export class Ripples {
  /** Place, radius and strength of every wave. */
  readonly uniform = { value: Array.from({ length: MOST }, () => new Vector4()) };
  private alive: Wave[] = [];

  /** Pushes everything away from a place, or pulls it closer with a negative `power`. All lengths are picture units. */
  add(x: number, y: number, power: number, reach = 46, life = 0.5): void {
    if (this.alive.length >= MOST) this.alive.shift();
    this.alive.push({ x, y, power, reach, life, age: 0 });
  }

  /** Returns true while a wave is on its way. */
  update(seconds: number): boolean {
    if (this.alive.length === 0) return false;
    this.alive = this.alive.filter((wave) => (wave.age += seconds) < wave.life);
    this.uniform.value.forEach((spot, i) => {
      const wave = this.alive[i];
      if (!wave) {
        spot.set(0, 0, 0, 0);
        return;
      }
      const left = 1 - wave.age / wave.life;
      spot.set(wave.x, wave.y, wave.reach * (1 - left * left), wave.power * left);
    });
    return true;
  }

  clear(): void {
    this.alive = [];
    for (const spot of this.uniform.value) spot.set(0, 0, 0, 0);
  }
}

/** `ripple` tells how far the waves move a place on the board: sideways in x and y, and up in z. */
export const RIPPLE_GLSL = /* glsl */ `
  uniform vec4 waves[${MOST}];
  vec3 ripple(vec2 place) {
    vec3 moved = vec3(0.0);
    for (int i = 0; i < ${MOST}; i++) {
      vec4 wave = waves[i];
      if (wave.w == 0.0) continue;
      vec2 away = place - wave.xy;
      float far = length(away) + 0.001;
      float crest = (far - wave.z) / (8.0 + abs(wave.w));
      // A crest with a shallow trough on both sides. Nothing tears apart in the middle.
      float push = wave.w * exp(-crest * crest) * cos(crest * 1.6) * smoothstep(0.0, 9.0, far);
      moved += vec3(away / far * push, abs(push) * 1.3);
    }
    return moved;
  }
`;
