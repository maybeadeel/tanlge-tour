import { reducedMotion } from '../animations/motion';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import {
  canCollect, challenges, checkIn, claimReward, giftIsReady, milestones, MILES_PER_GIFT, nextGift,
  SKINS, towardsGift, type Gift, type Goal,
} from '../rewards';
import { dayOf, storeSave, type Save } from '../save';
import { chestArt, showGift } from './cards';
import { byId, icon, onPress } from './dom';
import { drawRopeSample } from './ropeSample';
import './rewardCenter.css';

type Tab = 'Today' | 'Weekly' | 'Milestones';
const tabs: Tab[] = ['Today', 'Weekly', 'Milestones'];
const today = () => dayOf(new Date());
const giftLabel = (gift: Gift) => gift.kind === 'skin' ? SKINS[gift.skin].name : `+${gift.count} ${gift.count === 1 ? 'hint' : 'hints'}`;
const progress = (count: number, goal: number) =>
  `<div class="rc-meter"><i style="transform:scaleX(${Math.min(1, count / goal)})"></i></div>`;

const flame = `<svg viewBox="0 0 42 50" aria-hidden="true">
  <path d="M18 1C31 7 30 20 34 21c2-3 2-6 2-6 9 15 6 33-15 34C4 49-5 32 7 16c0 4 1 7 3 8C10 13 20 11 18 1Z" fill="#ff7049"/>
  <path d="M22 19c2 8-11 11-10 20 1 10 18 11 20 0 2-9-7-13-10-20Z" fill="#ffd047"/>
  <path d="M22 32c0 5-5 6-5 10 0 6 10 5 10 0s-4-6-5-10Z" fill="#fff6c3"/>
</svg>`;

/** All claims use the same persisted reward logic, including chests skipped during travel. */
export class RewardCenter {
  onChange: () => void = () => {};
  private readonly save: Save;
  private readonly sounds: Sounds;
  private readonly root = document.createElement('section');
  private readonly content = document.createElement('div');
  private tab: Tab = 'Today';
  private previous: HTMLElement | null = null;
  private showingGift = false;
  private refreshTimer?: number;
  private day = '';

  constructor(save: Save, sounds: Sounds) {
    this.save = save;
    this.sounds = sounds;
    this.root.hidden = true;
    this.root.id = 'rewards';
    this.root.className = 'screen';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'rewards-title');
    this.root.innerHTML = `<header>
      <h2 id="rewards-title">Rewards</h2>
      <div class="rc-balance">${icon('bulb')}<span></span></div>
      <button type="button" class="round red" aria-label="Close rewards">${icon('close')}</button>
    </header>`;
    this.content.className = 'rc-scroll';
    this.root.append(this.content);
    document.body.append(this.root);
    onPress(this.root.querySelector('header button')!, () => this.close());
    this.root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.close();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.isOpen && this.day !== today()) this.fill();
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  show(): void {
    if (this.isOpen) return;
    this.previous = document.activeElement as HTMLElement | null;
    this.root.hidden = false;
    byId('home').inert = true;
    const day = today();
    this.tab = checkIn(this.save, day).ready || giftIsReady(this.save) ? 'Today'
      : challenges(this.save, day).some(canCollect) ? 'Weekly'
      : milestones(this.save).some(canCollect) ? 'Milestones' : 'Today';
    this.fill();
    this.content.scrollTop = 0;
    this.root.querySelector('button')!.focus({ preventScroll: true });
    if (!reducedMotion()) this.root.animate([{ transform: 'translateY(8%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 210);
  }

  close(): void {
    if (this.showingGift) {
      byId('gift-take').click();
      return;
    }
    clearTimeout(this.refreshTimer);
    this.root.hidden = true;
    byId('home').inert = false;
    this.previous?.focus({ preventScroll: true });
    this.sounds.play('button');
    this.onChange();
  }

  private fill(): void {
    this.day = today();
    const next = new Date();
    next.setHours(24, 0, 0, 50);
    clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => this.fill(), next.getTime() - Date.now());
    const { save, day } = this;
    const balance = this.root.querySelector('.rc-balance')!;
    balance.setAttribute('aria-label', `${save.hints} hints`);
    balance.querySelector('span')!.textContent = String(save.hints);
    const weekly = challenges(save, day);
    const permanent = milestones(save);
    const pending = [checkIn(save, day).ready, weekly.some(canCollect), permanent.some(canCollect)];
    const nav = tabs.map((name, i) =>
      `<button type="button" aria-pressed="${name === this.tab}" data-tab="${name}">${name}${pending[i] ? '<i aria-label="Reward ready"></i>' : ''}</button>`,
    ).join('');
    const section = this.tab === 'Today' ? this.daily()
      : this.tab === 'Weekly' ? this.goals(weekly, 'Claim by Sunday night. Replays don’t count.')
      : this.goals(permanent, 'Collect stamps in the tour. Three stars make a perfect stamp.');
    this.content.innerHTML = `<div class="rc-page">${this.chest()}<nav aria-label="Reward categories">${nav}</nav>${section}</div>`;
    this.content.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button) => {
      onPress(button, () => {
        if (button.dataset.tab === this.tab) return;
        this.sounds.play('button');
        this.tab = button.dataset.tab as Tab;
        this.fill();
        this.activeTab().focus({ preventScroll: true });
      });
    });
    this.content.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((button) => {
      onPress(button, () => void this.claim(button.dataset.claim!));
    });
    this.content.querySelectorAll<HTMLCanvasElement>('canvas').forEach((canvas) => {
      drawRopeSample(canvas, Number(canvas.dataset.skin), 106, 66);
    });
  }

  private activeTab(): HTMLButtonElement {
    return this.content.querySelector('nav [aria-pressed="true"]')!;
  }

  private chest(): string {
    const miles = Math.min(MILES_PER_GIFT, towardsGift(this.save));
    const ready = giftIsReady(this.save);
    const action = ready ? '<button type="button" class="rc-claim" data-claim="chest">Open chest</button>'
      : `${progress(miles, MILES_PER_GIFT)}<p>${miles} / ${MILES_PER_GIFT} miles</p>`;
    return `<section class="rc-chest">
      <svg viewBox="0 0 100 84" aria-hidden="true">${chestArt}</svg>
      <div><h3>Treasure chest</h3><span>${giftLabel(nextGift(this.save))}</span>${action}</div>
    </section>`;
  }

  private daily(): string {
    const { ready, index, streak, prizes } = checkIn(this.save, this.day);
    const tiles = prizes.map((gift, i) => {
      const done = i < index || (i === index && !ready);
      const state = done ? 'done' : i === index ? 'current' : '';
      const art = gift.kind === 'hints' ? icon('bulb') : `<canvas data-skin="${gift.skin}"></canvas>`;
      const label = done ? 'Claimed' : giftLabel(gift);
      return `<li class="${state}"><span>Day ${i + 1}</span>${done ? icon('check') : art}<b>${label}</b></li>`;
    }).join('');
    const action = ready
      ? `<button type="button" data-claim="login" class="rc-claim">Claim ${giftLabel(prizes[index])}</button>`
      : `<p class="rc-tomorrow">${icon('check')} Claimed today · Come back tomorrow</p>`;
    const current = ready ? streak - 1 : streak;
    return `<section class="rc-daily">
      <h3>${flame} ${current ? current + '-day streak' : 'Start a streak'}<small>Best ${this.save.bestStreak}</small></h3>
      <p>Check in 7 days in a row for ${prizes[6].kind === 'skin' ? 'an exclusive rope' : '5 extra hints'}.</p>
      <ol>${tiles}</ol>${action}
    </section>`;
  }

  private goals(rows: Goal[], note: string): string {
    const goals = rows.map((row) => {
      const { title, count, target, gift, taken, id } = row;
      const art = gift.kind === 'skin'
        ? `<canvas data-skin="${gift.skin}"></canvas>` : icon('bulb');
      const status = taken ? `<span class="rc-taken">${icon('check')} Claimed</span>`
        : canCollect(row) ? `<button type="button" data-claim="${id}" class="rc-claim" aria-label="Claim ${giftLabel(gift)} for ${title}">Claim</button>`
        : `<span class="rc-total">${count} / ${target}</span>`;
      return `<li class="${taken ? 'taken' : ''}">
        <div class="rc-prize">${art}</div>
        <div><h3>${title}</h3><p>${giftLabel(gift)}</p>${taken ? '' : progress(count, target)}</div>
        ${status}
      </li>`;
    }).join('');
    return `<p class="rc-note">${note}</p><ul class="rc-goals">${goals}</ul>`;
  }

  private async claim(id: string): Promise<void> {
    if (this.showingGift) return;
    const day = today();
    const gift = this.day === day ? claimReward(this.save, day, id) : null;
    if (!gift) {
      this.fill();
      return;
    }
    this.showingGift = true;
    storeSave(this.save);
    buzz('success');
    this.root.inert = true;
    await showGift(gift, this.sounds);
    this.root.inert = false;
    this.showingGift = false;
    this.onChange();
    this.fill();
    this.activeTab().focus({ preventScroll: true });
  }
}
