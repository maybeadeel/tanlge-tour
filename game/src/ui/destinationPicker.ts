import { LEVELS } from '../levels';
import type { Country } from '../levels/countries';
import { byId, icon, onPress } from './dom';

/** Only include places on the playable route. Do not materialize their pictures here. */
export const route = [...new Set(LEVELS.map(({ country }) => country))];

export const currentStop = (next: number): Country =>
  (LEVELS[next - 1] ?? LEVELS[LEVELS.length - 1]).country;

/** Both the map and passport offer one-tap steps and a native jump list. */
export class DestinationPicker {
  private readonly select = document.createElement('select');
  private readonly title = document.createElement('span');
  private readonly count = document.createElement('small');
  private readonly back = document.createElement('button');
  private readonly next = document.createElement('button');

  constructor(id: string, choose: (country: Country) => void) {
    const label = document.createElement('label');
    label.append(this.count, this.title, this.select);
    this.select.setAttribute('aria-label', 'Choose a destination');
    this.select.replaceChildren(...route.map(({ id, name }, index) => new Option(`${index + 1}. ${name}`, id)));
    this.select.addEventListener('change', () => choose(route[this.select.selectedIndex]));

    for (const button of [this.back, this.next]) {
      const previous = button === this.back;
      button.type = 'button';
      button.innerHTML = icon('arrow');
      button.setAttribute('aria-label', previous ? 'Previous destination' : 'Next destination');
      onPress(button, () => {
        const stop = route[this.select.selectedIndex + (previous ? -1 : 1)];
        if (stop) choose(stop);
      });
    }
    byId(id).replaceChildren(this.back, label, this.next);
  }

  set(country: Country): void {
    const index = route.indexOf(country);
    this.select.selectedIndex = index;
    this.title.textContent = country.name;
    this.count.textContent = `STOP ${index + 1} OF ${route.length}`;
    this.back.disabled = index === 0;
    this.next.disabled = index === route.length - 1;
  }
}
