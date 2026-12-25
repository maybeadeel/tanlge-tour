import { comeIn, pop } from '../animations/motion';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import {
  canCollect, challenges, checkIn, claimReward, giftIsReady, milestones, MILES_PER_GIFT, nextGift,
  SKINS, towardsGift, type Gift, type Goal,
} from '../rewards';
import { dayOf, storeSave, type Save } from '../save';
import { chestArt } from './cards';
import { byId, icon, onPress } from './dom';
import type { GiftCard } from './giftCard';
import type { Page } from './nav';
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
export class RewardCenter implements Page {
  onChange: () => void = () => {};
  private readonly save: Save;
  private readonly sounds: Sounds;
  private readonly gifts: GiftCard;
  readonly root = document.createElement('section');
  private readonly content = document.createElement('div');
  private tab: Tab = 'Today';
  private showingGift = false;
  private refreshTimer?: number;
  private day = '';

  constructor(save: Save, sounds: Sounds, gifts: GiftCard) {
    this.save = save;
    this.sounds = sounds;
    this.gifts = gifts;
    this.root.hidden = true;
    this.root.id = 'rewards';
    this.root.className = 'screen';
    this.root.setAttribute('aria-labelledby', 'rewards-title');
    this.root.innerHTML = `<header class="page-top"><h2 id="rewards-title">Rewards</h2><span class="page-count rc-balance" role="img">${icon('bulb')}<b></b></span></header>`;
    this.content.className = 'rc-scroll';
    this.root.append(this.content);
    byId('nav').before(this.root);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !this.root.hidden && this.day !== today()) this.fill();
    });
  }

  open(): void {
    const day = today();
    this.tab = checkIn(this.save, day).ready || giftIsReady(this.save) ? 'Today'
      : challenges(this.save, day).some(canCollect) ? 'Weekly'
      : milestones(this.save).some(canCollect) ? 'Milestones' : 'Today';
    this.fill();
    this.content.scrollTop = 0;
    this.enter(100, '.rc-chest', 'nav');
  }

  close(): void {
    clearTimeout(this.refreshTimer);
    this.content.replaceChildren();
  }

  /** The back button of Android takes an opened gift. Returns false when there is none. */
  back(): boolean {
    if (!this.showingGift) return false;
    byId('gift-take').click();
    return true;
  }

  /** Everything on the page springs in, `first` the things that are not part of a tab. Then the bars fill up. */
  private enter(delay: number, ...first: string[]): void {
    const all = [...first, '.rc-daily', '.rc-daily h3', '.rc-daily li', '.rc-daily .rc-claim', '.rc-note', '.rc-goals li'];
    comeIn(all.flatMap((name) => [...this.content.querySelectorAll(name)]), delay, 30);
    this.content.querySelectorAll('.rc-meter i').forEach((bar, i) => bar.animate(
      [{ scale: '0 1' }, { scale: '1 1' }], { duration: 800, delay: delay + 240 + i * 45, easing: 'cubic-bezier(.3, 1.4, .5, 1)', fill: 'backwards' },
    ));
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
    balance.querySelector('b')!.textContent = String(save.hints);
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
        this.enter(0);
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
      <svg class="${ready ? 'ready' : ''}" viewBox="0 0 100 84" aria-hidden="true">${chestArt}</svg>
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
    await this.gifts.open(gift);
    this.root.inert = false;
    this.showingGift = false;
    this.onChange();
    this.fill();
    // The number of hints jumps, because the prize has just arrived there.
    if (gift.kind === 'hints') pop(this.root.querySelector('.rc-balance')!);
    this.activeTab().focus({ preventScroll: true });
  }
}
