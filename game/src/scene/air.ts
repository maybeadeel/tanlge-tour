import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, type Object3D } from 'three';
import { Puffs } from './lights';
import { Particles } from './particles';

/** A narrow view, so a toy looks the same everywhere on the screen. */
const FOV = 26;
/** Everything in the air is made for screens up to this width. Larger ones show it larger, like their board. */
const PHONE = 480;
/** Particles count in the units of the board. This many pixels on a phone are one of them. */
const GRAIN = 3.4;

/**
 * The room between the table and the eye of the player. Toys fly through it, in front of the whole board and behind
 * the buttons. It has its own camera, so they stay where they are while the camera of the board moves.
 */
export class Air {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 60, 9000);
  /** Everything that flies. One unit is one pixel on a phone, 0, 0 is the middle of the screen and y points up. */
  readonly space = new Group();
  readonly particles = new Particles();
  readonly puffs = new Puffs(44);
  /** Something covers the whole board, so nobody has to draw it. */
  isOpaque = false;
  private readonly curtain = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { shade: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: CURTAIN_VERTEX, fragmentShader: CURTAIN_FRAGMENT,
  }));
  private width = 1;
  private height = 1;
  /** From the eye to the place where one unit is one pixel. */
  private away = 1;

  constructor() {
    this.curtain.frustumCulled = this.curtain.visible = false;
    this.curtain.renderOrder = -10;
    this.particles.mesh.scale.setScalar(GRAIN);
    this.particles.mesh.renderOrder = 90;
    this.space.add(this.puffs.mesh, this.particles.mesh);
    this.scene.add(this.curtain, this.space);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.away = height / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
    this.camera.aspect = width / height;
    this.camera.position.z = this.away;
    this.camera.updateProjectionMatrix();
    this.space.scale.setScalar(Math.max(1, Math.min(width, height * 0.6) / PHONE));
  }

  /** Returns true while something in here moves by itself. */
  update(seconds: number): boolean {
    const isSmoky = this.puffs.update(seconds);
    return this.particles.update(seconds) || isSmoky;
  }

  /** How much larger than on a phone everything is. */
  get scale(): number {
    return this.space.scale.x;
  }

  /** Darkens the board behind the toys, from 0 to 1. */
  get shade(): number {
    return this.curtain.material.uniforms.shade.value as number;
  }

  set shade(value: number) {
    this.curtain.material.uniforms.shade.value = value;
    this.curtain.visible = value > 0.004;
  }

  /** Nothing to draw. */
  get isEmpty(): boolean {
    return !this.curtain.visible && !this.space.children.some((child) => child.visible);
  }

  add(...things: readonly { group?: Object3D; mesh?: Object3D }[]): void {
    for (const { group, mesh } of things) this.space.add(group ?? mesh!);
  }

  /** Where something must be to be seen at a point of the screen. `z` is how far it has come towards the eye. */
  at(x: number, y: number, z = 0): Vector3 {
    const near = (1 - (z * this.scale) / this.away) / this.scale;
    return new Vector3((x - this.width / 2) * near, (this.height / 2 - y) * near, z);
  }

  /** The same place in the units of the particles. */
  grain({ x, y, z }: Vector3): [x: number, y: number, z: number] {
    return [x / GRAIN, y / GRAIN, z / GRAIN];
  }
}

const CURTAIN_VERTEX = /* glsl */ `
  varying float vHeight;
  void main() {
    vHeight = position.y * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CURTAIN_FRAGMENT = /* glsl */ `
  uniform float shade;
  varying float vHeight;
  void main() {
    gl_FragColor = vec4(mix(vec3(0.106, 0.125, 0.376), vec3(0.078, 0.078, 0.29), vHeight), shade * mix(0.5, 0.66, vHeight));
  }
`;
