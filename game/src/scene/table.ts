import { Color, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RepeatWrapping, ShaderMaterial, type Texture } from 'three';
import { paintedTexture } from './painted';
import { paperGrain, rgb } from './shading';
import { STAMP_MIDDLE_Y } from './stampArt';

export type Pattern = 'flights' | 'harlequin' | 'zigzag' | 'waves';

export interface TableTheme {
  pattern: Pattern;
  /** Main colour, colour of the pattern and colour in the corners of the screen. */
  base: string;
  print: string;
  deep: string;
}

/** What the quiet poster needs of a theme. */
export type PosterColors = Pick<TableTheme, 'base' | 'print' | 'deep'>;

const TILE = 38;
const TILE_PIXELS = 256;

/** The desk under the stamps: one big sheet of patterned paper per country. */
export class Table {
  readonly mesh: Mesh;
  private readonly uniforms = {
    tile: { value: null as Texture | null },
    grain: { value: paperGrain() },
    base: { value: new Color() },
    accent: { value: new Color() },
    deep: { value: new Color() },
    glow: { value: 0 },
    calm: { value: 0 },
    light: { value: 1 },
    source: { value: STAMP_MIDDLE_Y },
  };
  private readonly tiles = new Map<string, Texture>();

  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(1200, 1600), new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthWrite: false,
    }));
    this.mesh.position.z = -2;
    this.mesh.renderOrder = -10;
  }

  set glow(t: number) {
    this.uniforms.glow.value = t;
  }

  /** 0 is the patterned paper. 1 is a quiet travel poster: soft rays and a light behind the stamp. */
  set calm(t: number) {
    this.uniforms.calm.value = t;
  }

  /** The light of the poster and its rays. 0 leaves one plain colour. */
  set light(t: number) {
    this.uniforms.light.value = t;
  }

  /** The height on the table from which the rays come. */
  set source(y: number) {
    this.uniforms.source.value = y;
  }

  /** Dyes the poster with colours between two themes. */
  dye(from: PosterColors, to: PosterColors, share: number): void {
    const { base, accent, deep } = this.uniforms;
    for (const [color, key] of [[base, 'base'], [accent, 'print'], [deep, 'deep']] as const) {
      const [r, g, b] = rgb(from[key]);
      const [r2, g2, b2] = rgb(to[key]);
      color.value.setRGB(r + (r2 - r) * share, g + (g2 - g) * share, b + (b2 - b) * share);
    }
  }

  show(theme: TableTheme): void {
    const key = `${theme.pattern}${theme.base}`;
    let tile = this.tiles.get(key);
    if (!tile) {
      tile = paintTile(theme);
      // Only the last three desks need to stay on the GPU.
      if (this.tiles.size >= 3) {
        const [oldKey, old] = this.tiles.entries().next().value!;
        old.dispose();
        this.tiles.delete(oldKey);
      }
      this.tiles.set(key, tile);
    }
    this.uniforms.tile.value = tile;
    this.dye(theme, theme, 1);
  }
}

/** One square of the pattern. It repeats without a seam. */
function patternCanvas({ pattern, base, print }: TableTheme): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE_PIXELS;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, TILE_PIXELS, TILE_PIXELS);
  ctx.scale(TILE_PIXELS, TILE_PIXELS);
  ctx.fillStyle = ctx.strokeStyle = print;
  ctx.lineCap = ctx.lineJoin = 'round';
  PATTERNS[pattern](ctx);
  return canvas;
}

/** The pattern of a table, ready to be laid out in all directions. */
export function paintTile(theme: TableTheme): Texture {
  const texture = paintedTexture(() => patternCanvas(theme));
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

/** Each pattern fills a square from 0, 0 to 1, 1 that repeats without a seam. */
const PATTERNS: Record<Pattern, (ctx: CanvasRenderingContext2D) => void> = {
  flights(ctx) {
    const plane = (x: number, y: number, turn: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.moveTo(0.13, 0);
      ctx.lineTo(-0.1, -0.1);
      ctx.lineTo(-0.045, 0);
      ctx.lineTo(-0.1, 0.1);
      ctx.fill();
      ctx.restore();
    };
    plane(0.3, 0.27, -0.6);
    plane(0.8, 0.77, -0.6);
    ctx.lineWidth = 0.022;
    ctx.setLineDash([0.05, 0.055]);
    for (const [x, y] of [[0.3, 0.27], [0.8, 0.77], [0.8, -0.23], [-0.2, 0.77]]) {
      ctx.beginPath();
      ctx.arc(x - 0.32, y - 0.1, 0.33, 0.55, 1.75);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  },
  harlequin(ctx) {
    for (const [x, y] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 0.5);
      ctx.lineTo(x + 0.25, y);
      ctx.lineTo(x, y + 0.5);
      ctx.lineTo(x - 0.25, y);
      ctx.fill();
    }
    // Stitches along the seams.
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.008;
    ctx.setLineDash([0.045, 0.035]);
    for (const shift of [-1, 0, 1]) {
      for (const lean of [0.5, -0.5]) {
        ctx.beginPath();
        ctx.moveTo(shift + 0.25 - lean / 2, 0);
        ctx.lineTo(shift + 0.25 + lean / 2, 1);
        ctx.moveTo(shift + 0.75 - lean / 2, 0);
        ctx.lineTo(shift + 0.75 + lean / 2, 1);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  },
  zigzag(ctx) {
    ctx.lineWidth = 0.09;
    ctx.lineJoin = 'miter';
    for (const y of [-0.25, 0.25, 0.75, 1.25]) {
      ctx.beginPath();
      for (let i = -1; i <= 5; i++) ctx.lineTo(i * 0.25, y + (i % 2 === 0 ? 0 : 0.22));
      ctx.stroke();
    }
  },
  waves(ctx) {
    ctx.lineWidth = 0.035;
    for (let row = 0; row <= 6; row++) {
      for (let col = -1; col <= 2; col++) {
        const x = col * 0.5 + (row % 2 === 0 ? 0 : 0.25);
        const y = row * 0.25;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 0.25, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalCompositeOperation = 'source-over';
        for (const r of [0.225, 0.15, 0.075]) {
          ctx.beginPath();
          ctx.arc(x, y, r, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  },
};

const VERTEX = /* glsl */ `
  varying vec2 vPlace;
  varying vec3 vClip;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vClip = gl_Position.xyw;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tile;
  uniform sampler2D grain;
  uniform vec3 base;
  uniform vec3 accent;
  uniform vec3 deep;
  uniform float glow;
  uniform float calm;
  uniform float light;
  uniform float source;
  varying vec2 vPlace;
  varying vec3 vClip;
  void main() {
    vec2 screen = vClip.xy / vClip.z;
    vec3 color = texture2D(tile, vPlace / ${TILE.toFixed(1)}).rgb * 1.1;
    if (calm > 0.0) {
      vec2 spoke = vPlace - vec2(0.0, source);
      float away = length(spoke);
      float ray = smoothstep(0.32, 0.68, 0.5 + 0.5 * cos(atan(spoke.y, spoke.x) * 14.0 + calm * 2.4));
      vec3 poster = mix(base, accent, ray * 0.75 * light * smoothstep(30.0, 120.0, away)) * (1.0 + 0.05 * light);
      poster += 0.17 * light * (1.0 - smoothstep(20.0, 150.0, away));
      color = mix(color, poster, calm);
    }
    float dark = smoothstep(0.35, 1.9, length((screen - mix(vec2(-0.35, 0.45), vec2(0.0, 0.1), calm)) * vec2(0.8, 0.9)));
    color = mix(color, deep, dark * 0.75);
    // Daylight crosses the tabletop at arrival. A resting board needs no animation frames.
    vec2 paper = screen + vec2(1.6 - glow * 3.2, 0.3);
    float shine = 1.0 - smoothstep(0.0, 0.85, abs(paper.x + 0.42 * paper.y));
    color += vec3(0.12, 0.11, 0.06) * shine * sin(glow * 3.14159);
    float fibres = texture2D(grain, vPlace * 0.002 + vec2(glow * 0.065, 0.0)).r;
    color *= 0.94 + fibres * 0.12;
    color += (texture2D(grain, vPlace * 0.03).g - 0.5) * 0.05;
    gl_FragColor = vec4(color, 1.0);
  }
`;
