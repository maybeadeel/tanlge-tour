import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from 'three';
import { rgb } from './shading';
import { paintTile, type TableTheme } from './table';

/**
 * A sheet of patterned paper that is pulled over the whole screen from the left to the right, and later on out of it.
 * Its ends are slanted and have the teeth of a stamp. All lengths are pixels of the screen.
 */
export class Sheet {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly uniforms = {
    tile: { value: null as Texture | null }, deep: { value: new Color() }, screen: { value: new Vector2(1, 1) },
    unit: { value: 1 }, slant: { value: 0 }, lead: { value: 0 }, trail: { value: 0 }, wind: { value: 0 },
  };

  constructor(order: number) {
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    }));
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = this.mesh.visible = false;
  }

  /** `unit` is how much larger than on a phone everything is. */
  show(theme: TableTheme, width: number, height: number, unit: number): void {
    const { uniforms } = this;
    this.hide();
    uniforms.tile.value = paintTile(theme);
    uniforms.deep.value.setRGB(...rgb(theme.deep));
    uniforms.screen.value.set(width, height);
    uniforms.unit.value = unit;
    uniforms.slant.value = this.slant;
    uniforms.lead.value = uniforms.trail.value = this.start;
    uniforms.wind.value = 0;
    this.mesh.visible = true;
  }

  hide(): void {
    this.mesh.visible = false;
    this.uniforms.tile.value?.dispose();
    this.uniforms.tile.value = null;
  }

  /** By how much the upper end of an edge is ahead of its lower end. */
  get slant(): number {
    const { x, y } = this.uniforms.screen.value;
    return Math.min(x * 0.36, y * 0.2);
  }

  /** Places of an edge at which it cannot be seen, on the left and on the right side of the screen. */
  get start(): number {
    return -60 * this.uniforms.unit.value;
  }

  get end(): number {
    return this.uniforms.screen.value.x + this.slant + 60 * this.uniforms.unit.value;
  }

  /** Where both edges cross the top of the screen. The paper lies between them. */
  get lead(): number {
    return this.uniforms.lead.value;
  }

  set lead(value: number) {
    this.uniforms.lead.value = value;
  }

  get trail(): number {
    return this.uniforms.trail.value;
  }

  set trail(value: number) {
    this.uniforms.trail.value = value;
  }

  /** How far the pattern has moved to the left. */
  get wind(): number {
    return this.uniforms.wind.value;
  }

  set wind(value: number) {
    this.uniforms.wind.value = value;
  }
}

const VERTEX = /* glsl */ `
  uniform vec2 screen;
  varying vec2 vPlace;
  void main() {
    vPlace = vec2(position.x + 1.0, 1.0 - position.y) * 0.5 * screen;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tile;
  uniform vec3 deep;
  uniform vec2 screen;
  uniform float unit;
  uniform float slant;
  uniform float lead;
  uniform float trail;
  uniform float wind;
  varying vec2 vPlace;
  void main() {
    float slope = slant / screen.y;
    float across = vPlace.x + slope * vPlace.y;
    float straight = inversesqrt(1.0 + slope * slope);
    // Above zero on the paper.
    float edge = min(lead - across, across - trail) * straight / unit;
    float along = (vPlace.y - slope * vPlace.x) * straight / unit;
    float hole = length(vec2(edge, (fract(along / 17.0) - 0.5) * 17.0)) - 5.4;
    float inside = min(edge, hole);
    if (inside < -44.0) discard;

    vec3 color = texture2D(tile, (vPlace + vec2(wind, 0.0)) / (132.0 * unit)).rgb * 1.08;
    // Gusts of wind that rush by.
    float line = vPlace.y / (21.0 * unit);
    float luck = fract(sin(floor(line) * 91.7) * 437.5);
    float run = fract((vPlace.x + wind * (1.5 + luck)) / (760.0 * unit) + luck * 9.0);
    float gust = step(0.66, luck) * smoothstep(0.0, 0.05, run) * smoothstep(0.34, 0.06, run) * smoothstep(0.09, 0.05, abs(fract(line) - 0.5));
    color = mix(color, vec3(1.0), gust * 0.42);
    float dark = smoothstep(0.3, 1.25, length(vPlace / screen - vec2(0.42, 0.34)) * 1.25);
    color = mix(color, deep, dark * 0.8);
    // A rim of bare paper, like around a stamp.
    color = mix(vec3(1.0, 0.984, 0.945), color, smoothstep(13.0, 14.2, edge));
    float paper = smoothstep(0.0, 1.2, inside);
    float shadow = 0.42 * smoothstep(-44.0, 4.0, edge);
    gl_FragColor = vec4(mix(vec3(0.06, 0.05, 0.2), color, paper), mix(shadow, 1.0, paper));
  }
`;
