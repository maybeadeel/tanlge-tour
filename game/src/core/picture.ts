import type { Path } from './geometry';

/** Every picture is drawn on a sheet of this size. */
export const PICTURE_WIDTH = 100;
export const PICTURE_HEIGHT = 140;

export type RopeColor =
  | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'sky' | 'blue' | 'purple' | 'pink' | 'brown';

/** One sheet of coloured paper in the finished picture. */
export interface PictureLayer {
  path: Path;
  fill: string;
  /** Height in the pop-up picture: 0 lies on the stamp, 10 is closest to the player. */
  z: number;
  /** Printed on the sheet below, so it has no edge and no shadow. */
  flat?: boolean;
}

/** One line of the drawing that the ropes follow. */
export interface PictureLine {
  path: Path;
  /** How many ropes the line is cut into. */
  parts: number;
  /** The ropes choose from these colours. */
  colors: readonly RopeColor[];
}

export interface Picture {
  id: string;
  name: string;
  place: string;
  sky: string;
  layers: readonly PictureLayer[];
  lines: readonly PictureLine[];
}

export const sheet = (z: number, fill: string, ...paths: Path[]): PictureLayer[] =>
  paths.map((path) => ({ path, fill, z }));

export const print = (z: number, fill: string, ...paths: Path[]): PictureLayer[] =>
  paths.map((path) => ({ path, fill, z, flat: true }));

export const ropes = (parts: number, colors: readonly RopeColor[], ...paths: Path[]): PictureLine[] =>
  paths.map((path) => ({ path, parts, colors }));
