// Tries many tangles of every picture and prints the seeds that play best.
// Run with: node game/scripts/find-seeds.mjs [tries] [picture-id]
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

/** Wanted share of ropes that are free at the start and wanted number of solver rounds. */
const WISHES = {
  'paper-plane': [0.3, 4], suitcase: [0.4, 4], globe: [0.35, 5],
  croissant: [0.48, 4], balloon: [0.42, 5], bicycle: [0.36, 6], 'eiffel-tower': [0.26, 9],
  pyramids: [0.46, 5], felucca: [0.4, 6], cat: [0.38, 6], camel: [0.27, 9],
  sushi: [0.46, 5], fan: [0.38, 6], fuji: [0.35, 7], koi: [0.24, 10],
};

const tries = Number(process.argv[2] ?? 300);
const only = process.argv[3];
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const { LEVELS } = await server.ssrLoadModule('/src/levels/index.ts');
const { tangle } = await server.ssrLoadModule('/src/core/tangle.ts');
const { countLeaning, inspect } = await server.ssrLoadModule('/src/core/quality.ts');
const { chooseSpecials } = await server.ssrLoadModule('/src/core/specials.ts');
const { boardOf } = await server.ssrLoadModule('/src/core/level.ts');
const { solve } = await server.ssrLoadModule('/src/core/solver.ts');

for (const level of LEVELS) {
  const { picture } = level;
  if (only && picture.id !== only) continue;
  const [share, rounds] = WISHES[picture.id];
  const found = [];
  for (let seed = 1; seed <= tries; seed++) {
    const result = tangle(picture, seed);
    const specials = chooseSpecials(result, level, seed);
    const report = { ...inspect(result), ...solve(boardOf(result, specials)), leaning: countLeaning(result) };
    if (!report.solvable || specials.ice.length < level.ice || specials.locks.length < level.locks) continue;
    const cost = report.sameColor * 6 + report.hiddenCrossings * 6 + report.leaning * 6 + Math.max(0, 9 - report.shortest) * 0.8
      + Math.abs(report.freeAtStart / report.ropes - share) * 30 + Math.abs(report.rounds - rounds) * 1.2;
    found.push({ seed, cost, ...report });
  }
  found.sort((a, b) => a.cost - b.cost);
  const [best] = found;
  console.log(
    picture.id.padEnd(13), `seed ${String(best.seed).padStart(4)}  ${best.ropes} ropes, ${best.freeAtStart} free, ${best.rounds} rounds,`,
    `same colour ${best.sameColor}, hidden ${best.hiddenCrossings}, leaning ${best.leaning}, shortest ${best.shortest.toFixed(1)}`,
  );
}
await server.close();
