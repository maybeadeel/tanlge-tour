import type { Board } from './rules';
import type { Specials } from './specials';
import type { Tangle } from './tangle';

/** The part of a tangle the rules need: which ropes hold down which. */
export function boardOf({ ropes, contacts }: Pick<Tangle, 'ropes' | 'contacts'>, specials?: Specials): Board {
  const coveredBy = new Map<number, Set<number>>(ropes.map((rope) => [rope.id, new Set()]));
  for (const { upper, lower } of contacts) coveredBy.get(lower)!.add(upper);
  for (const { lock, key } of specials?.locks ?? []) coveredBy.get(lock)!.add(key);
  const feature = specials?.feature;
  // Markers are ordered from the top of the pile down so extra constraints cannot form a cycle.
  if (feature?.kind === 'route' || feature?.kind === 'gate') {
    const [a, b, c] = feature.tags.map((tag) => tag.id);
    coveredBy.get(c)!.add(b);
    if (feature.kind === 'route') coveredBy.get(b)!.add(a);
    else coveredBy.get(c)!.add(a);
  }
  return { ropeIds: ropes.map((rope) => rope.id), coveredBy, frozen: new Set(specials?.ice) };
}
