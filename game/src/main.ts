import '@fontsource/lilita-one/latin-400.css';
import gsap from 'gsap';
import { Sounds } from './audio/sounds';
import { tellApp } from './haptics';
import { loadSave } from './save';
import { Stage } from './scene/stage';
import { Tour } from './tour';
import './ui/ui.css';
import './ui/hud.css';
import './ui/thrill.css';

const canvas = document.getElementById('board') as HTMLCanvasElement;
const stage = new Stage(canvas);

let last = 0;
gsap.ticker.add((time) => {
  stage.tick(Math.min(time - last, 0.05));
  last = time;
});
// After a pause, animations go on where they were instead of jumping.
gsap.ticker.lagSmoothing(200, 33);

// The stamps carry printed names, so the font must be there before the first one is painted.
await document.fonts.load('20px "Lilita One"').catch(() => undefined);
const sounds = new Sounds();
const tour = new Tour(canvas, stage, sounds, loadSave());
/** The phone app calls these: for the back button of Android, and when the player leaves the app or returns. */
Object.assign(window, {
  tangleTourBack: () => tellApp({ back: tour.back() ? 'stay' : 'leave' }),
  tangleTourSleep: (isAsleep: boolean) => sounds.sleep(isAsleep),
});
tellApp({ ready: true });
// Lets test scripts look inside. Left out of the finished game.
if (import.meta.env.DEV) Object.assign(window, { tour });
await tour.begin(() => tellApp({ shown: true }));
