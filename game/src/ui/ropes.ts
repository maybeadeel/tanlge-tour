import { comeIn, pop } from '../animations/motion';
import { SKINS, unlockText } from '../rewards';
import type { Save } from '../save';
import { byId, icon, onPress } from './dom';
import type { Page } from './nav';
import { drawRopeSample, pluckRopeSample, SKIN_NAMES } from './ropeSample';
import './ropes.css';

/** Size of a painted rope in pixels. */
const SAMPLE = [110, 66] as const;

/** The wardrobe: all ropes, first the ones the player has won. */
export class Ropes implements Page {
  onChange: () => void = () => {};
  readonly root = byId('ropes');
  private readonly save: Save;
  private readonly list = byId('skins');
  private readonly note = byId('ropes-note');

  constructor(save: Save) {
    this.save = save;
  }

  open(): void {
    const { skins, skin } = this.save;
    byId('ropes-count').textContent = `${skins.length} / ${SKINS.length}`;
    this.note.textContent = `${SKIN_NAMES[skin]} equipped`;
    const order = [skin, ...skins.filter((id) => id !== skin), ...SKINS.map((_, i) => i).filter((i) => !skins.includes(i))];
    this.list.replaceChildren(...order.map((id) => this.choice(id, skins.includes(id))));
    this.list.scrollTop = 0;
    comeIn(this.list.children, 110, 24);
  }

  close(): void {
    this.list.replaceChildren();
  }

  private choice(id: number, isOwned: boolean): HTMLElement {
    const item = SKINS[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = isOwned ? 'rope-choice' : 'rope-choice locked';
    button.dataset.rarity = item.rarity;
    button.setAttribute('aria-label', `${item.name}, ${item.rarity}, ${isOwned ? 'equip' : 'locked, ' + unlockText(item)}`);
    if (isOwned) button.setAttribute('aria-pressed', String(id === this.save.skin));
    button.innerHTML = `<small>${item.rarity}</small><span>${item.name}</span><i>${icon(isOwned ? 'check' : 'lock')}</i>`;
    const canvas = document.createElement('canvas');
    drawRopeSample(canvas, id, ...SAMPLE);
    button.querySelector('span')!.before(canvas);
    onPress(button, () => {
      this.list.querySelector('.preview')?.classList.remove('preview');
      pluckRopeSample(canvas, id, ...SAMPLE);
      if (!isOwned) {
        button.classList.add('preview');
        button.querySelector('i')!.animate({ rotate: ['0deg', '-22deg', '20deg', '-12deg', '8deg', '0deg'] }, 460);
        this.note.textContent = `${item.name} · ${unlockText(item)}`;
        return;
      }
      this.note.textContent = `${item.name} equipped`;
      if (id === this.save.skin) return;
      this.list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      pop(button.querySelector('i')!);
      this.save.skin = id;
      this.onChange();
    });
    return button;
  }
}
