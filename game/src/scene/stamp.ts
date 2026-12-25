import { DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from 'three';
import type { Picture } from '../core/picture';
import { PICTURE_HEIGHT, PICTURE_WIDTH } from '../core/picture';
import { PaintMask } from './paint';
import { paintedTexture } from './painted';
import { Ripples, RIPPLE_GLSL } from './ripples';
import { paperGrain } from './shading';
import {
  BORDER, paintStamp, STAMP_HEIGHT, STAMP_MIDDLE_Y, STAMP_WIDTH, teethOn, TOOTH_RADIUS, type StampLabel,
} from './stampArt';

const SHADOW_ROOM = 16;
/** Colours are paler while ropes lie on them. */
const PLAY_STRENGTH = 0.72;

/** A big postage stamp. White paper at first, and a painted picture where paint has flowed. */
export class Stamp {
  /** The card, and its shadow on the table. */
  readonly group = new Group();
  /** The paper. What lies on it belongs in here, so it rises and turns with it. */
  readonly card = new Group();
  readonly paint = new PaintMask();
  private readonly uniforms;
  private readonly scale: number;
  private readonly meshes: Mesh[];

  /** The `ripples` also run through the paper. */
  constructor(pixelsPerUnit: number, ripples = new Ripples()) {
    this.scale = pixelsPerUnit;
    this.uniforms = {
      blank: { value: null as Texture | null },
      color: { value: null as Texture | null },
      mask: { value: this.paint.texture },
      grain: { value: paperGrain() },
      halfSize: { value: new Vector2(STAMP_WIDTH / 2, STAMP_HEIGHT / 2) },
      teeth: { value: new Vector2(STAMP_WIDTH / teethOn(STAMP_WIDTH), STAMP_HEIGHT / teethOn(STAMP_HEIGHT)) },
      flood: { value: 0 },
      floodFrom: { value: new Vector2() },
      strength: { value: PLAY_STRENGTH },
      lift: { value: 0 },
      narrow: { value: 1 },
      waves: ripples.uniform,
    };
    const sheet = new Mesh(new PlaneGeometry(STAMP_WIDTH, STAMP_HEIGHT), new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: SHEET, transparent: true, side: DoubleSide,
    }));
    const shadow = new Mesh(
      new PlaneGeometry(STAMP_WIDTH + SHADOW_ROOM * 2, STAMP_HEIGHT + SHADOW_ROOM * 2),
      new ShaderMaterial({
        uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: SHADOW, transparent: true, depthWrite: false,
      }),
    );
    shadow.position.z = -0.3;
    shadow.renderOrder = -3;
    sheet.renderOrder = -2;
    this.meshes = [shadow, sheet];
    this.card.add(sheet);
    this.group.add(shadow, this.card);
    for (const mesh of this.meshes) mesh.position.y = STAMP_MIDDLE_Y;
  }

  paintBlank(picture: Picture, label: StampLabel): void {
    this.uniforms.blank.value = canvasTexture(this.scale, (ctx) => paintStamp(ctx, picture, label, this.scale, true));
  }

  paintColor(picture: Picture, label: StampLabel): void {
    this.uniforms.color.value = canvasTexture(this.scale, (ctx) => paintStamp(ctx, picture, label, this.scale));
  }

  /** Colour runs over the whole stamp from the place of the last rope. 0 is nothing, 1 is everything. */
  set flood(value: number) {
    this.uniforms.flood.value = value;
  }

  floodFrom(x: number, y: number): void {
    this.uniforms.floodFrom.value.set(x, y - STAMP_MIDDLE_Y);
  }

  /** How strong the colours are. Paler while ropes lie on them. */
  set strength(value: number) {
    this.uniforms.strength.value = value;
  }

  /** Height above the table. The shadow wanders off and grows soft. */
  set lift(value: number) {
    this.uniforms.lift.value = value;
    this.card.position.z = value;
  }

  get lift(): number {
    return this.uniforms.lift.value;
  }

  /** Turns the card over, in radians. A whole turn shows the picture again. */
  set turn(value: number) {
    this.card.rotation.y = value;
    this.uniforms.narrow.value = Math.max(0.05, Math.abs(Math.cos(value)));
  }

  get turn(): number {
    return this.card.rotation.y;
  }

  /** 1 is its real size. */
  set size(value: number) {
    const [shadow] = this.meshes;
    this.card.scale.setScalar(value);
    shadow.scale.setScalar(value);
    shadow.position.y = STAMP_MIDDLE_Y * value;
  }

  get size(): number {
    return this.card.scale.x;
  }

  get pictures(): (Texture | null)[] {
    return [this.uniforms.blank.value, this.uniforms.color.value];
  }

  /** Back to white paper. */
  reset(): void {
    this.paint.clear();
    this.flood = this.lift = this.turn = 0;
    this.size = 1;
    this.strength = PLAY_STRENGTH;
  }

  update(seconds: number): boolean {
    return this.paint.update(seconds, PICTURE_WIDTH / 2 + BORDER.side, PICTURE_HEIGHT / 2 + BORDER.bottom);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.paint.dispose();
    this.uniforms.blank.value?.dispose();
    this.uniforms.color.value?.dispose();
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
    }
  }
}

function canvasTexture(scale: number, paint: (ctx: CanvasRenderingContext2D) => void): Texture {
  const texture = paintedTexture(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(STAMP_WIDTH * scale);
    canvas.height = Math.round(STAMP_HEIGHT * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    paint(ctx);
    return canvas;
  });
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vPlace;
  void main() {
    vUv = uv;
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHEET = /* glsl */ `
  uniform sampler2D blank;
  uniform sampler2D color;
  uniform sampler2D mask;
  uniform sampler2D grain;
  uniform vec2 halfSize;
  uniform vec2 teeth;
  uniform float flood;
  uniform vec2 floodFrom;
  uniform float strength;
  varying vec2 vUv;
  varying vec2 vPlace;
  ${RIPPLE_GLSL}

  float bite(float across, float along, float pitch) {
    float middle = (floor(along / pitch) + 0.5) * pitch;
    return length(vec2(across, along - middle)) - ${TOOTH_RADIUS.toFixed(2)};
  }
  void main() {
    vec2 corner = vPlace + halfSize;
    vec2 inner = halfSize - abs(vPlace);
    float edge = min(min(bite(inner.x, corner.y, teeth.y), bite(inner.y, corner.x, teeth.x)), min(inner.x, inner.y));
    float soft = fwidth(edge);
    float alpha = smoothstep(-soft * 0.5, soft * 0.5, edge);
    if (alpha < 0.01) discard;
    if (!gl_FrontFacing) {
      // The back: plain paper with dry gum on it.
      float gum = texture2D(grain, vPlace * 0.021).r * 0.05 + texture2D(grain, vPlace * 0.06).g * 0.035;
      gl_FragColor = vec4(vec3(0.985, 0.955, 0.88) - 0.04 + gum - 0.1 * (1.0 - smoothstep(0.0, 1.1, edge)), alpha);
      return;
    }

    // The paper bulges where a wave passes: the picture shifts, and one side of the crest catches the light.
    vec2 push = ripple(vPlace + vec2(0.0, ${STAMP_MIDDLE_Y.toFixed(1)})).xy;
    vec2 at = vUv - push * 0.8 / (halfSize * 2.0);
    vec4 cloud = texture2D(grain, vPlace * 0.018);
    vec4 fine = texture2D(grain, vPlace * 0.05);
    float wet = texture2D(mask, at).r;
    float reach = flood * 230.0 - distance(vPlace, floodFrom);
    wet = max(wet, smoothstep(-4.0, 26.0, reach));
    float ragged = wet + (cloud.r - 0.5) * 0.55 * smoothstep(0.02, 0.4, wet) * (1.0 - smoothstep(0.75, 1.0, wet));
    float ink = smoothstep(0.34, 0.46, ragged);
    // Pigment gathers at the rim of a watercolour stain.
    float rim = ink * (1.0 - smoothstep(0.46, 0.72, ragged));

    vec3 paper = texture2D(blank, at).rgb;
    vec3 paint = texture2D(color, at).rgb;
    paint = mix(paint, paint * paint, rim * 0.55);
    vec3 result = mix(paper, paint, ink * mix(strength, 1.0, rim * 0.4));
    result += (fine.g - 0.5) * 0.035;
    result *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 1.1, edge));
    result += clamp(dot(push, vec2(-0.45, 0.65)) * 0.045, -0.13, 0.1);
    gl_FragColor = vec4(result, alpha);
  }
`;

const SHADOW = /* glsl */ `
  uniform vec2 halfSize;
  uniform float lift;
  uniform float narrow;
  varying vec2 vPlace;
  float box(vec2 place, float soft) {
    vec2 d = abs(place) - halfSize * vec2(narrow, 1.0) + soft * 0.4;
    float away = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    return 1.0 - smoothstep(-soft, soft, away);
  }
  void main() {
    float high = min(lift, 26.0);
    float near = box(vPlace - vec2(0.8, -1.3), 1.8) * 0.34 / (1.0 + lift * 0.2);
    float wide = box(vPlace - vec2(2.6, -4.4) * (1.0 + high * 0.12), 9.0 + high * 0.24) * 0.36 / (1.0 + high * 0.012);
    gl_FragColor = vec4(0.05, 0.02, 0.18, max(near, wide) + near * 0.3);
  }
`;
