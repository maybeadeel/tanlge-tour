// Makes every sound of the game from plain maths, so no licence is needed.
// Run with: npm run sounds
import { Buffer } from 'node:buffer';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LETTER_NOTES, OPENING } from '../src/audio/openingScore.ts';

const RATE = 24000;
const folder = fileURLToPath(new URL('../src/audio/files/', import.meta.url));

// The same noise every time, so the files only change when this script changes.
let seed = 1;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const noise = () => random() * 2 - 1;
const silence = (seconds) => new Float32Array(Math.ceil(seconds * RATE));
const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** Sounds with a tune are written in C. The music of the game is in D, two half tones higher. */
const tune = (midi) => pitch(midi + 2);

/** Fills a new sound with a function of the time in seconds. */
function make(seconds, wave) {
  const out = silence(seconds);
  for (let i = 0; i < out.length; i++) out[i] = wave(i / RATE);
  return out;
}

function mix(seconds, ...layers) {
  const out = silence(seconds);
  for (const [samples, at = 0, gain = 1] of layers) {
    const start = Math.floor(at * RATE);
    for (let i = 0; i < samples.length && start + i < out.length; i++) out[start + i] += samples[i] * gain;
  }
  return out;
}

/** Sine that slides from one pitch to another. */
function sweep(from, to, seconds, { slide = seconds, decay = 5, attack = 0.003 } = {}) {
  let phase = 0;
  return make(seconds, (t) => {
    phase += (from * (to / from) ** Math.min(1, t / slide)) / RATE;
    return Math.sin(phase * 2 * Math.PI) * Math.min(1, t / attack) * Math.exp((-t * decay) / seconds);
  });
}

/** Noise through a band that can move from one pitch to another. */
function wind(from, to, seconds, shape, width = 0.7) {
  let low = 0;
  let band = 0;
  return make(seconds, (t) => {
    const at = from * (to / from) ** (t / seconds);
    const f = 2 * Math.sin((Math.PI * Math.min(at, RATE / 6)) / RATE);
    low += f * band;
    band += f * (noise() - low - width * band);
    return band * shape(t / seconds);
  });
}

/** Partials with their own loudness and decay, like bells and music boxes. */
function bell(freq, seconds, partials) {
  return make(seconds, (t) => Math.min(1, t / 0.002) * partials.reduce(
    (sum, [ratio, gain, decay]) => sum + (freq * ratio < RATE / 2.2 ? gain * Math.sin(2 * Math.PI * freq * ratio * t) * Math.exp(-t * decay) : 0), 0));
}

/** A plucked string (Karplus-Strong). `bright` is the softness of the pick, `ring` how long it sings. */
function pluck(freq, seconds, { bright = 0.6, ring = 0.996, body = 0 } = {}) {
  // The loop filter below delays by half a sample, which must be taken off the string.
  const period = RATE / freq - 0.5;
  const size = Math.floor(period);
  const part = period - size;
  const line = new Float32Array(size + 2);
  let smooth = 0;
  for (let i = 0; i < size + 1; i++) {
    smooth += (noise() - smooth) * bright;
    line[i] = smooth;
  }
  const mean = line.reduce((sum, value) => sum + value, 0) / (size + 1);
  for (let i = 0; i < size + 1; i++) line[i] -= mean;
  const out = silence(seconds);
  let at = 0;
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    const a = line[at];
    const b = line[(at + 1) % (size + 1)];
    const value = a * part + b * (1 - part);
    out[i] = value;
    line[at] = (value * 0.5 + last * 0.5) * ring;
    last = value;
    at = (at + 1) % (size + 1);
  }
  if (body) {
    let low = 0;
    for (let i = 0; i < out.length; i++) {
      low += (out[i] - low) * 0.12;
      out[i] = out[i] * (1 - body) + low * body * 2.2;
    }
  }
  return out;
}

/** A small, soft room. */
function room(samples, amount = 0.18, tail = 0.35) {
  const out = silence(samples.length / RATE + tail);
  out.set(samples);
  for (const [delay, back] of [[0.0297, 0.74], [0.0371, 0.71], [0.0411, 0.69], [0.0437, 0.67]]) {
    const size = Math.floor(delay * RATE);
    const line = new Float32Array(size);
    let soft = 0;
    for (let i = 0; i < out.length; i++) {
      const echo = line[i % size];
      soft += (echo - soft) * 0.45;
      line[i % size] = (i < samples.length ? samples[i] : 0) + soft * back;
      out[i] += (echo * amount) / 2;
    }
  }
  return out;
}

function save(name, samples, loudness = 0.8) {
  const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const fade = Math.min(1200, Math.floor(samples.length / 4));
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 2, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => {
    const tail = Math.min(1, (samples.length - 1 - i) / fade);
    data.writeInt16LE(Math.round(Math.tanh((value / peak) * 1.15) * loudness * tail * 32767), 44 + i * 2);
  });
  writeFileSync(`${folder}${name}.wav`, data);
  console.log(name.padEnd(10), `${(data.length / 1024).toFixed(0)} KB`.padStart(7), `${(samples.length / RATE).toFixed(2)} s`);
}

mkdirSync(folder, { recursive: true });
for (const file of readdirSync(folder)) if (file.endsWith('.wav')) rmSync(folder + file);

const BOX = [[1, 1, 3.2], [2, 0.16, 5], [3.01, 0.34, 9], [5.4, 0.16, 16], [8.9, 0.06, 26]];
const GLASS = [[1, 1, 4], [2.76, 0.4, 7], [5.4, 0.2, 12], [8.93, 0.08, 20]];

// One instrument per country. Each file is one note, the game changes its pitch.
save('box', room(bell(pitch(76), 1.1, BOX), 0.22));
save('harp', room(mix(1.1, [pluck(pitch(72), 1.1, { bright: 0.45, ring: 0.9975 })], [bell(pitch(72), 0.7, [[1, 0.3, 7], [2, 0.1, 9]])]), 0.2));
save('oud', room(mix(1.1,
  [pluck(pitch(64), 1.1, { bright: 0.55, ring: 0.994, body: 0.35 })],
  [pluck(pitch(64.07), 1.1, { bright: 0.5, ring: 0.994, body: 0.35 }), 0.006, 0.8],
), 0.16));
save('koto', room(mix(1.2,
  [pluck(pitch(69), 1.2, { bright: 0.85, ring: 0.9965 })],
  [wind(3000, 1500, 0.03, (t) => 1 - t), 0, 0.5],
), 0.2));

save('pop', mix(0.2,
  [sweep(420, 1300, 0.09, { slide: 0.05, decay: 4 })],
  [wind(2400, 5200, 0.05, (t) => (1 - t) ** 2), 0, 0.5],
  [sweep(1500, 2100, 0.12, { slide: 0.04, decay: 6 }), 0.03, 0.22],
), 0.7);
save('tick', mix(0.07, [sweep(1500, 900, 0.05, { decay: 7 })], [wind(3500, 2500, 0.02, (t) => 1 - t), 0, 0.5]), 0.5);
save('button', mix(0.14, [sweep(520, 820, 0.1, { slide: 0.05, decay: 5 })], [wind(2500, 1500, 0.025, (t) => 1 - t), 0, 0.45]), 0.6);
save('blocked', mix(0.42,
  [sweep(190, 120, 0.2, { decay: 6 })], [sweep(182, 108, 0.22, { decay: 6 }), 0.1, 0.9],
  [sweep(520, 300, 0.09, { decay: 7 }), 0, 0.35], [sweep(480, 280, 0.09, { decay: 7 }), 0.1, 0.35],
), 0.85);
save('crack', room(mix(0.4,
  [bell(2900, 0.3, GLASS), 0, 0.5], [bell(3700, 0.25, GLASS), 0.03, 0.4], [bell(2300, 0.3, GLASS), 0.055, 0.35],
  [wind(5000, 3000, 0.08, (t) => (1 - t) ** 2), 0, 1.1],
), 0.2, 0.2), 0.7);
save('unlock', room(mix(0.5,
  [sweep(900, 700, 0.05, { decay: 6 }), 0, 0.8], [wind(3000, 2000, 0.03, (t) => 1 - t), 0, 0.6],
  [bell(tune(79), 0.4, BOX), 0.09, 0.6], [bell(tune(84), 0.4, BOX), 0.17, 0.7],
), 0.2, 0.25), 0.75);
save('whoosh', wind(500, 2600, 0.42, (t) => Math.sin(t * Math.PI) ** 2, 0.5), 0.5);
// Colour floods the stamp: a rising run of glassy notes over a breath of wind.
save('flood', room(mix(1.3,
  [wind(600, 5200, 1.2, (t) => Math.sin(t * Math.PI) ** 1.5, 0.5), 0, 0.4],
  ...[72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96].map((midi, i) => [bell(tune(midi), 0.6, BOX), i * 0.075, 0.26 + i * 0.02]),
), 0.28), 0.7);
// The picture pops up: a warm chord with a little lift before it.
save('popup', room(mix(1.7,
  [sweep(260, 780, 0.16, { slide: 0.14, decay: 2 }), 0, 0.35],
  ...[48, 60, 64, 67, 72, 76, 79, 84].map((midi, i) => [
    mix(1.4, [pluck(tune(midi), 1.4, { bright: 0.5, ring: 0.9972 })], [bell(tune(midi), 1.2, BOX), 0, 0.5]), 0.12 + i * 0.022, 0.42]),
), 0.3), 0.8);
save('slam', room(mix(0.45,
  [sweep(150, 52, 0.3, { slide: 0.1, decay: 6 }), 0, 1.3], [wind(900, 300, 0.09, (t) => (1 - t) ** 2), 0, 1.4],
  [sweep(700, 300, 0.04, { decay: 6 }), 0, 0.5],
), 0.12, 0.15), 0.95);
save('star', room(mix(0.8, [bell(tune(79), 0.8, BOX)], [bell(tune(86), 0.7, BOX), 0.05, 0.55], [bell(tune(91), 0.6, GLASS), 0.09, 0.2]), 0.25), 0.7);
save('gift', room(mix(1.4,
  ...[67, 72, 76, 79, 84, 88, 91, 96].map((midi, i) => [bell(tune(midi), 0.9, BOX), i * 0.07, 0.4]),
  [wind(2500, 7000, 0.8, (t) => Math.sin(t * Math.PI)), 0.1, 0.18],
), 0.3), 0.75);
save('lose', room(mix(1.1,
  ...[67, 64, 60].map((midi, i) => [mix(0.8, [pluck(tune(midi), 0.8, { bright: 0.35, ring: 0.995, body: 0.4 })], [sweep(tune(midi), tune(midi - 0.4), 0.5), 0, 0.3]), i * 0.17, 0.7]),
), 0.2), 0.7);
save('cheer', room(mix(0.9, ...Array.from({ length: 16 }, (_, i) => [
  mix(0.08, [wind(1800 + random() * 2500, 1500, 0.05, (t) => (1 - t) ** 3)], [sweep(500 + random() * 500, 300, 0.05, { decay: 7 }), 0, 0.5]), 0.02 + i * 0.04 + random() * 0.03, 0.7 - i * 0.03,
])), 0.25), 0.6);

// The helpers that clear many ropes in one go. First the bomb: it whistles down, burns and goes off.
save('fall', mix(0.5, [sweep(1900, 560, 0.48, { decay: 1.1, attack: 0.05 })], [wind(1800, 900, 0.45, (t) => Math.sin(t * Math.PI)), 0, 0.4]), 0.55);
save('fuse', mix(0.6,
  [wind(3900, 3300, 0.58, (t) => (0.6 + 0.4 * Math.sin(t * 95) * Math.sin(t * 41)) * (0.45 + 0.55 * t), 1), 0, 1],
  ...Array.from({ length: 9 }, () => [wind(3000, 2000, 0.012, (t) => 1 - t), random() * 0.52, 0.9]),
), 0.5);
save('boom', room(mix(1.35,
  [sweep(190, 36, 1.1, { slide: 0.32, decay: 4.4, attack: 0.002 }), 0, 1.4],
  [wind(1500, 170, 0.6, (t) => (1 - t) ** 2.2, 0.9), 0, 1.8],
  [wind(3800, 1000, 0.16, (t) => (1 - t) ** 2, 1), 0, 1.1],
  // Bits rain down.
  ...Array.from({ length: 14 }, (_, i) => [wind(900 + random() * 2600, 700, 0.05, (t) => (1 - t) ** 3), 0.24 + random() * 0.75, 0.55 - i * 0.03]),
), 0.3, 0.4), 0.98);
// A storm rolls in, and lightning strikes again and again.
save('thunder', room(mix(1.7,
  [wind(2600, 500, 0.2, (t) => (1 - t) ** 2, 0.9), 0.04, 0.9],
  [wind(300, 110, 1.6, (t) => (1 - t) ** 1.2 * (0.62 + 0.38 * Math.sin(t * 27) * Math.sin(t * 11)) * Math.min(1, t * 14), 0.8), 0, 1.6],
), 0.25, 0.3), 0.8);
save('zap', mix(0.3,
  [make(0.24, (t) => (((t * 132) % 1) * 2 - 1) * (Math.sin(t * 2 * Math.PI * 47) > 0 ? 1 : 0.35) * Math.exp(-t * 12)), 0, 0.55],
  [sweep(3300, 230, 0.16, { slide: 0.1, decay: 4 }), 0, 0.5],
  [wind(3900, 2400, 0.13, (t) => (1 - t) ** 1.5), 0, 1.2],
), 0.75);
// The magnet hums louder and higher while it pulls. Every ball that sticks to it clacks.
let turns = 0;
save('hum', make(1.15, (t) => {
  turns += (98 + 125 * (t / 1.15) ** 2) / RATE;
  const wave = [1, 2, 3, 5].reduce((sum, part, i) => sum + Math.sin(turns * part * 2 * Math.PI) / (1 + i * 0.8), 0);
  return wave * (0.72 + 0.28 * Math.sin(t * 2 * Math.PI * 13)) * Math.sin(Math.min(1, t / 1.15) * Math.PI) ** 0.6;
}), 0.6);
save('clack', mix(0.13, [bell(2350, 0.12, [[1, 1, 34], [1.51, 0.6, 42], [2.32, 0.35, 55]])], [wind(3800, 2400, 0.012, (t) => 1 - t), 0, 0.9]), 0.7);

// The opening. It starts together with the music and plays along with it: one note for every letter,
// and when the name is complete a wide chord that belongs to the second bar of the song.
const strike = (midi, seconds, bright = 0.5) =>
  mix(seconds, [pluck(pitch(midi), seconds, { bright, ring: 0.997 })], [bell(pitch(midi), seconds, BOX), 0, 0.6])
    .map((value, i, all) => value * Math.min(1, (all.length - i) / (0.4 * RATE)));
const [landing, shine] = [OPENING.landing - OPENING.music, OPENING.shine - OPENING.music];
save('opening', room(mix(4.1,
  ...LETTER_NOTES.flatMap(([at, midi], i) => [
    [strike(midi, 1), at - OPENING.music, 0.36 + i * 0.014],
    [sweep(420, 1300, 0.08, { slide: 0.05, decay: 5 }), at - OPENING.music, 0.13],
  ]),
  [sweep(190, 80, 0.16, { slide: 0.08, decay: 5 }), landing, 0.5],
  ...[57, 61, 64, 69, 73, 76].map((midi, i) => [strike(midi, 1.2, 0.45), landing + i * 0.012, 0.3]),
  ...[45, 57, 64, 69, 73, 76, 81, 85].map((midi, i) => [strike(midi, 1.4, 0.45), shine + i * 0.014, 0.38]),
  ...[88, 93, 97, 100, 105].map((midi, i) => [bell(pitch(midi), 1, BOX), shine + 0.12 + i * 0.07, 0.15 - i * 0.017]),
  [wind(2400, 6800, 1, (t) => Math.sin(t * Math.PI) ** 2, 0.7), shine - 0.1, 0.11],
), 0.3, 0.3), 0.85);
