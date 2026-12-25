import { PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer, type Object3D, type Texture } from 'three';
import gsap from 'gsap';
import { Air } from './air';
import { paintAgain } from './painted';

const MAX_PIXEL_RATIO = 2;
const MIN_PIXEL_RATIO = 1;
const ECONOMY = (navigator.hardwareConcurrency || 8) <= 4;
const PIXEL_LIMIT = ECONOMY ? 1_050_000 : 2_400_000;
const SLOW_FRAME = 1 / 40;
const MAX_ZOOM = 2.6;
const RAD = Math.PI / 180;

/** A box in the scene that must stay visible, and the screen space menus take away from it. */
export interface Shot {
  /** Middle of the box, in picture units. */
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  /** Camera angles in degrees. `tilt` looks from below, `turn` from the side. */
  tilt: number;
  turn: number;
  /** Margins in CSS pixels. */
  top: number;
  bottom: number;
  side: number;
}

interface Pose {
  x: number;
  y: number;
  tilt: number;
  turn: number;
  distance: number;
  shiftX: number;
  shiftY: number;
}

/** Renderer and camera. Draws only when something asked for it. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(24, 1, 60, 2600);
  /** Toys that fly in front of the board. */
  readonly air = new Air();
  /** Called before each drawn frame. Return true to keep drawing. */
  readonly updaters = new Set<(seconds: number) => boolean>();
  readonly onDraw = new Set<() => void>();
  private zoomReset: gsap.core.Tween | null = null;
  onResize: () => void = () => {};
  /** Called when the graphics chip had forgotten everything and is back. Canvases on the pages are empty, too. */
  onRestored: () => void = () => {};
  /** A short shake of the camera, in picture units. */
  shake = 0;
  revision = 0;

  private readonly renderer: WebGLRenderer;
  private readonly spot = new Vector3();
  /** How far a blow has thrown the camera out of its pose: angles in degrees, and the share of the way by which it is closer. */
  private readonly lean = { tilt: 0, turn: 0, near: 0 };
  /** How far it leans over because it flies a curve. */
  private readonly bank = { tilt: 0, turn: 0 };
  private readonly pose: Pose = { x: 0, y: 0, tilt: 0, turn: 0, distance: 600, shiftX: 0, shiftY: 0 };
  private shot: (() => Shot) | null = null;
  /** Where the camera stands for the current shot, without anything on top. */
  private base: Pose = { ...this.pose };
  private flight: gsap.core.Tween | null = null;
  private zoom = 1;
  private panX = 0;
  private panY = 0;
  private width = 1;
  private height = 1;
  /** Called when the player looks closer or moves the view. 1 shows the whole board. */
  onZoom: (zoom: number) => void = () => {};

  private pixelRatio = Math.min(window.devicePixelRatio || 1, ECONOMY ? 1.5 : MAX_PIXEL_RATIO);
  private dirty = true;
  private drewLastTick = false;
  private slowFrames = 0;
  private clock = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x14304f);
    // Asking for mistakes in a shader stops everything until the graphics chip has built it.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    // Phones may take the graphics memory away while the app is in the background.
    canvas.addEventListener('webglcontextrestored', () => {
      paintAgain();
      this.dirty = true;
      this.onRestored();
    });
    new ResizeObserver(() => this.resize()).observe(canvas);
    // The bars of the phone may change without any change of the canvas.
    window.addEventListener('resize', () => {
      if (this.shot) this.base = this.findPose(this.shot());
      this.dirty = true;
    });
    this.resize();
  }

  /** CSS pixels on the screen for one picture unit, seen through the current camera. */
  get unit(): number {
    return this.toScreen(1, 0, 0).x - this.toScreen(0, 0, 0).x;
  }

  get isZoomed(): boolean {
    return this.zoom > 1.01;
  }

  get textureScale(): number {
    return this.renderer.getPixelRatio();
  }

  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  /** Flies the camera to a new view. The shot is a function because margins change with the screen size. */
  show(shot: () => Shot, seconds = 0, ease = 'power2.inOut'): gsap.core.Tween | null {
    this.flight?.kill();
    this.flight = null;
    this.shot = shot;
    this.resetZoom(seconds);
    this.base = this.findPose(shot());
    if (seconds === 0) {
      Object.assign(this.pose, this.base);
      this.aim();
      this.dirty = true;
      return null;
    }
    this.flight = gsap.to(this.pose, { ...this.base, duration: seconds, ease, onUpdate: this.invalidate });
    return this.flight;
  }

  /** Jumps to the end of the current camera flight. */
  finishFlight(): void {
    this.flight?.progress(1);
  }

  /** Extra turning on top of the current shot, for looking around a finished picture. */
  lookAround(turn: number, tilt: number, seconds: number): void {
    if (!this.shot) return;
    // The whole pose, because this may cut a flight short that was still on its way to the shot.
    const { base } = this;
    const target = { ...base, turn: base.turn + turn, tilt: base.tilt + tilt };
    this.flight?.kill();
    if (seconds === 0) {
      Object.assign(this.pose, target);
      this.dirty = true;
      return;
    }
    this.flight = gsap.to(this.pose, { ...target, duration: seconds, ease: 'power2.out', onUpdate: this.invalidate });
  }

  /** Something heavy happens: the camera is thrown off its place and swings back. */
  kick(near: number, tilt = 0, turn = 0): void {
    gsap.fromTo(this.lean, { near, tilt, turn }, {
      near: 0, tilt: 0, turn: 0, duration: 0.75, ease: 'elastic.out(1.1, 0.36)', overwrite: true, onUpdate: this.invalidate,
    });
  }

  /** The camera leans over on its way like a plane in a curve. It is straight again when it arrives. */
  swoop(seconds: number, tilt: number, turn: number): void {
    gsap.killTweensOf(this.bank);
    gsap.timeline({ onUpdate: this.invalidate })
      .to(this.bank, { tilt, turn, duration: seconds * 0.45, ease: 'sine.out' })
      .to(this.bank, { tilt: 0, turn: 0, duration: seconds * 0.55, ease: 'sine.inOut' });
  }

  zoomBy(factor: number, x: number, y: number): void {
    this.zoomReset?.kill();
    const before = this.toBoard(x, y);
    this.zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom * factor));
    this.aim();
    const after = this.toBoard(x, y);
    this.pan(before.x - after.x, before.y - after.y);
  }

  /** Moves the view over the board, in picture units. The board can never leave the screen. */
  pan(dx: number, dy: number): void {
    const shot = this.shot?.();
    if (!shot) return;
    const roomX = (shot.width / 2) * (1 - 1 / this.zoom) + 4 * (this.zoom - 1);
    const roomY = (shot.height / 2) * (1 - 1 / this.zoom) + 4 * (this.zoom - 1);
    this.panX = Math.min(roomX, Math.max(-roomX, this.panX + dx));
    this.panY = Math.min(roomY, Math.max(-roomY, this.panY + dy));
    this.aim();
    this.dirty = true;
    this.onZoom(this.zoom);
  }

  resetZoom(seconds = 0.35): void {
    if (this.zoom === 1) return;
    this.zoomReset?.kill();
    if (seconds <= 0) {
      this.zoom = 1;
      this.panX = this.panY = 0;
      this.aim();
      this.dirty = true;
      this.onZoom(1);
      return;
    }
    const view = { zoom: this.zoom, x: this.panX, y: this.panY };
    this.zoomReset = gsap.to(view, {
      zoom: 1, x: 0, y: 0, duration: Math.max(0.01, seconds), ease: 'power2.out',
      onUpdate: () => {
        this.zoom = view.zoom;
        this.panX = view.x;
        this.panY = view.y;
        this.aim();
        this.dirty = true;
        this.onZoom(this.zoom);
      },
    });
  }

  /** Sends pictures to the graphics chip early, so the first frame that shows them does not stutter. */
  upload(...textures: (Texture | null)[]): void {
    for (const texture of textures) if (texture) this.renderer.initTexture(texture);
  }

  /** Prepares the shaders of everything in the scene, also of parts that are still hidden. */
  prepare(): void {
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(this.air.scene, this.air.camera);
  }

  /** Draws a view right away. Nobody sees it, because the next picture follows before the screen refreshes. */
  rehearse(shot: () => Shot): void {
    const next = this.shot;
    this.show(shot);
    // Hidden things as well, or their great moment would have to wait until the graphics chip knows them.
    const hidden: Object3D[] = [];
    for (const scene of [this.scene, this.air.scene]) scene.traverse((thing) => void (thing.visible || hidden.push(thing)));
    for (const thing of hidden) thing.visible = true;
    this.draw();
    for (const thing of hidden) thing.visible = false;
    if (next) this.show(next);
  }

  invalidate = (): void => {
    this.dirty = true;
  };

  /** Call once per screen refresh. */
  tick(seconds: number): void {
    const start = performance.now();
    this.clock += seconds;
    let moving = this.shake > 0.01;
    for (const update of this.updaters) moving = update(seconds) || moving;
    if (!this.dirty && !moving) {
      this.drewLastTick = false;
      return;
    }
    const isInFlow = this.drewLastTick;
    this.drewLastTick = true;
    this.dirty = false;
    this.shake = this.shake > 0.01 ? this.shake * Math.exp(-9 * seconds) : 0;
    this.aim();
    for (const draw of this.onDraw) draw();
    this.draw();
    if (isInFlow) this.watchSpeed(seconds, (performance.now() - start) / 1000);
  }

  private draw(): void {
    const { renderer, air } = this;
    if (air.isOpaque) {
      renderer.render(air.scene, air.camera);
      return;
    }
    renderer.render(this.scene, this.camera);
    if (air.isEmpty) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(air.scene, air.camera);
    renderer.autoClear = true;
  }

  /** Scene position to CSS pixels. */
  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    this.spot.set(x, y, z).project(this.camera);
    return { x: ((this.spot.x + 1) / 2) * this.width, y: ((1 - this.spot.y) / 2) * this.height };
  }

  private readonly ray = new Raycaster();
  private readonly ground = new Plane(new Vector3(0, 0, 1), 0);

  /** Project a whole rope without allocating a vector and a tuple per vertex. */
  projectPath(points: Float32Array): Float32Array {
    const output = new Float32Array(points.length);
    for (let i = 0; i < points.length; i += 3) {
      this.spot.fromArray(points, i).project(this.camera);
      output[i] = (1 + this.spot.x) * this.width * 0.5;
      output[i + 1] = (1 - this.spot.y) * this.height * 0.5;
      output[i + 2] = points[i + 2];
    }
    return output;
  }

  /** The place on the board under a point on the screen. */
  toBoard(x: number, y: number): { x: number; y: number } {
    this.ray.setFromCamera(new Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera);
    const hit = this.ray.ray.intersectPlane(this.ground, new Vector3());
    return { x: hit?.x ?? 0, y: hit?.y ?? 0 };
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    if (!clientWidth || !clientHeight) return;
    this.revision++;
    this.width = clientWidth;
    this.height = clientHeight;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.sharpen();
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    this.air.resize(clientWidth, clientHeight);
    if (this.shot) {
      this.flight?.kill();
      this.base = this.findPose(this.shot());
      Object.assign(this.pose, this.base);
    }
    this.aim();
    this.dirty = true;
    this.onResize();
  }

  /** As sharp as the screen, but never more pixels than the graphics chip can fill in time. */
  private sharpen(): void {
    const costLimit = Math.sqrt(PIXEL_LIMIT / (this.width * this.height));
    this.renderer.setPixelRatio(Math.min(this.pixelRatio, Math.max(1, costLimit)));
  }

  private previousPose: number[] = [];

  private aim(): void {
    const { pose, lean, bank } = this;
    const wobble = this.shake * Math.sin(this.clock * 75);
    const [turn, tilt, distance] = [pose.turn + lean.turn + bank.turn, pose.tilt + lean.tilt + bank.tilt, (pose.distance * (1 - lean.near)) / this.zoom];
    const params = [pose.x, pose.y, turn, tilt, distance, pose.shiftX, pose.shiftY, this.panX, this.panY, wobble];
    if (params.some((value, i) => value !== this.previousPose[i])) {
      this.previousPose = params;
      this.revision++;
    }
    this.place({ x: pose.x + this.panX + wobble, y: pose.y + this.panY + wobble * 0.6, turn, tilt, distance });
    this.camera.setViewOffset(this.width, this.height, pose.shiftX, pose.shiftY, this.width, this.height);
  }

  private place({ x, y, tilt, turn, distance }: Omit<Pose, 'shiftX' | 'shiftY'>): void {
    const up = tilt * RAD;
    const side = turn * RAD;
    this.camera.position.set(
      x + Math.sin(side) * Math.cos(up) * distance,
      y - Math.sin(up) * distance,
      Math.cos(side) * Math.cos(up) * distance,
    );
    this.camera.lookAt(x, y, 0);
    this.camera.updateMatrixWorld();
  }

  /** Finds the closest camera distance at which the box fits between the menus. */
  private findPose(shot: Shot): Pose {
    this.camera.clearViewOffset();
    const roomX = this.width - shot.side * 2;
    const roomY = this.height - shot.top - shot.bottom;
    let near = 90;
    let far = 2000;
    let box = this.measure(shot, far);
    for (let i = 0; i < 26; i++) {
      const middle = (near + far) / 2;
      const size = this.measure(shot, middle);
      if (size.right - size.left <= roomX && size.bottom - size.top <= roomY) {
        far = middle;
        box = size;
      } else {
        near = middle;
      }
    }
    const { x, y, tilt, turn } = shot;
    return {
      x, y, tilt, turn,
      distance: far,
      shiftX: (box.left + box.right) / 2 - this.width / 2,
      shiftY: (box.top + box.bottom) / 2 - (shot.top + roomY / 2),
    };
  }

  private measure(shot: Shot, distance: number) {
    this.place({ ...shot, distance });
    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (const x of [-shot.width / 2, shot.width / 2]) {
      for (const y of [-shot.height / 2, shot.height / 2]) {
        for (const z of [0, shot.depth]) {
          const p = this.toScreen(shot.x + x, shot.y + y, z);
          box.left = Math.min(box.left, p.x);
          box.right = Math.max(box.right, p.x);
          box.top = Math.min(box.top, p.y);
          box.bottom = Math.max(box.bottom, p.y);
        }
      }
    }
    return box;
  }

  /**
   * Draws fewer pixels when the graphics chip cannot keep up. A frame that is slow because of our
   * own `work` would not get faster that way, only blurry.
   */
  private watchSpeed(seconds: number, work: number): void {
    const isChipSlow = seconds > SLOW_FRAME && work < seconds * 0.4;
    this.slowFrames = isChipSlow ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    const now = this.renderer.getPixelRatio();
    if (this.slowFrames < 20 || now <= MIN_PIXEL_RATIO) return;
    this.slowFrames = 0;
    this.pixelRatio = Math.max(MIN_PIXEL_RATIO, now - 0.25);
    // In the middle of a flight, too. The canvas is empty after its size has changed.
    this.sharpen();
    this.draw();
  }
}
