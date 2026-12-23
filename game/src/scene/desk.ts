import { reducedMotion } from '../animations/motion';
import type { Scene } from 'three';
import type { Country } from '../levels/countries';
import { Cutouts } from './cutouts';
import { tableProps } from './props';
import { Table } from './table';

/** The table and the travel things on it. Both change with the country. */
export class Desk {
  private readonly scene: Scene;
  private readonly table = new Table();
  private props: Cutouts | null = null;
  private country: Country['id'] | null = null;

  private elapsed = 0;

  arrive(): void {
    this.elapsed = 0;
    this.table.glow = 0;
  }

  update(seconds: number): boolean {
    if (this.elapsed >= 4) return false;
    this.elapsed = reducedMotion() ? 4 : Math.min(4, this.elapsed + seconds);
    this.table.glow = this.elapsed / 4;
    return true;
  }

  constructor(scene: Scene) {
    this.scene = scene;
    scene.add(this.table.mesh);
  }

  show(country: Country): void {
    if (this.country === country.id) return;
    this.country = country.id;
    this.table.show(country.table);
    this.arrive();
    this.props?.dispose();
    this.props = new Cutouts(tableProps(country.id), 1);
    this.props.group.position.z = -1.7;
    this.props.renderOrder = -5;
    this.scene.add(this.props.group);
  }
}
