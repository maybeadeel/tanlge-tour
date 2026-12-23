import type { Picture } from '../core/picture';
import type { Level } from './index';
import { DESTINATIONS } from './countries';
import { FESTIVALS } from './pictures/festivals';
import { KEEPSAKES } from './pictures/keepsakes';
import { SCENES } from './pictures/scenes';
import { Studio } from './pictures/studio';
import { SEEDS } from './seeds';

type View = [keyof typeof SCENES, string];
type Stop = (typeof DESTINATIONS)[number];

/** Five illustrated locations per stop. The last one is the full-page closing stamp. */
const VIEWS: Record<Exclude<Stop['id'], 'welcome' | 'egypt' | 'france' | 'japan'>, View[]> = {
  pakistan: [['mountain', 'K2'], ['sail', 'Karachi Harbour'], ['minar', 'Minar-e-Pakistan'], ['fort', 'Lahore Fort'], ['mosque', 'Badshahi Mosque']],
  india: [['oasis', 'Goa Palms'], ['fort', 'Red Fort'], ['mountain', 'Kanchenjunga'], ['sail', 'Kochi Harbour'], ['marble', 'Taj Mahal']],
  nepal: [['village', 'Namche Bazaar'], ['pagoda', 'Bhaktapur'], ['sail', 'Phewa Lake'], ['falls', 'Davis Falls'], ['mountain', 'Everest']],
  thailand: [['oasis', 'Phuket'], ['sail', 'Krabi Coast'], ['village', 'Chiang Mai'], ['falls', 'Erawan Falls'], ['pagoda', 'Bangkok Roofs']],
  china: [['village', 'Lijiang'], ['mountain', 'Jade Dragon'], ['sail', 'West Lake'], ['tower', 'Shanghai Skyline'], ['pagoda', 'Leifeng Pagoda']],
  indonesia: [['oasis', 'Bali Palms'], ['sail', 'Flores Sea'], ['mountain', 'Mount Bromo'], ['falls', 'Sekumpul'], ['pagoda', 'Lake Temple']],
  australia: [['desert', 'Outback Oasis'], ['sail', 'Sydney Harbour'], ['beacon', 'Cape Byron'], ['falls', 'Barron Falls'], ['bridge', 'Brisbane River']],
  newzealand: [['village', 'Queenstown'], ['beacon', 'Cape Reinga'], ['falls', 'Milford Sound'], ['sail', 'Auckland Sails'], ['mountain', 'Aoraki']],
  chile: [['desert', 'Atacama'], ['sail', 'Valparaíso Bay'], ['village', 'Chiloé'], ['beacon', 'La Serena'], ['mountain', 'Torres del Paine']],
  peru: [['oasis', 'Huacachina'], ['village', 'Cusco'], ['mountain', 'Huascarán'], ['falls', 'Gocta Falls'], ['steps', 'Huaca del Sol']],
  brazil: [['oasis', 'Copacabana'], ['sail', 'Salvador Bay'], ['village', 'Olinda'], ['beacon', 'Barra Lighthouse'], ['falls', 'Iguaçu Falls']],
  mexico: [['oasis', 'Tulum Beach'], ['sail', 'Veracruz Bay'], ['mountain', 'Pico de Orizaba'], ['village', 'Guanajuato'], ['steps', 'Chichén Itzá']],
  usa: [['village', 'Cape Cod'], ['mountain', 'Denali'], ['tower', 'Seattle Skyline'], ['beacon', 'Portland Head'], ['bridge', 'Golden Gate']],
  canada: [['sail', 'Halifax Bay'], ['tower', 'CN Tower'], ['mountain', 'Mount Robson'], ['village', 'Old Québec'], ['falls', 'Niagara Falls']],
  iceland: [['village', 'Reykjavík'], ['beacon', 'Grótta'], ['mountain', 'Kirkjufell'], ['sail', 'Húsavík Bay'], ['falls', 'Skógafoss']],
  norway: [['mountain', 'Troll Peaks'], ['beacon', 'Lindesnes'], ['sail', 'Oslo Fjord'], ['falls', 'Seven Sisters'], ['village', 'Bryggen']],
  netherlands: [['sail', 'Frisian Lakes'], ['village', 'Canal Houses'], ['clock', 'Delft Clock'], ['beacon', 'Texel Light'], ['bridge', 'Rotterdam Skyline']],
  uk: [['mountain', 'Ben Nevis'], ['sail', 'Windermere'], ['fort', 'Windsor Castle'], ['bridge', 'Clifton Bridge'], ['clock', 'Big Ben']],
  spain: [['oasis', 'Canary Palms'], ['fort', 'Alhambra'], ['mountain', 'Sierra Nevada'], ['sail', 'Barcelona Bay'], ['village', 'Andalusian Hills']],
  italy: [['sail', 'Lake Como'], ['mountain', 'Dolomites'], ['village', 'Cinque Terre'], ['temple', 'Roman Forum'], ['clock', 'Venice Bells']],
  greece: [['oasis', 'Crete Beach'], ['sail', 'Aegean Blue'], ['mountain', 'Mount Olympus'], ['village', 'Santorini'], ['temple', 'Parthenon']],
  turkey: [['sail', 'Bodrum'], ['village', 'Safranbolu'], ['mountain', 'Mount Ararat'], ['bridge', 'Bosphorus'], ['marble', 'Blue Mosque']],
  morocco: [['desert', 'Sahara Sunset'], ['mountain', 'Atlas Mountains'], ['village', 'Chefchaouen'], ['beacon', 'Cape Spartel'], ['fort', 'Aït Ben Haddou']],
  kenya: [['oasis', 'Diani Beach'], ['sail', 'Lamu Island'], ['fort', 'Fort Jesus'], ['falls', 'Thomson Falls'], ['mountain', 'Mount Kenya']],
  southafrica: [['sail', 'Cape Town Bay'], ['beacon', 'Cape Agulhas'], ['mountain', 'Drakensberg'], ['falls', 'Lisbon Falls'], ['table', 'Table Mountain']],
};

const OBJECTS = {
  camera: 'Film roll', kite: 'Kite', guitar: 'Serenade', train: 'Express', tea: 'Tea break', compass: 'Compass',
  balloon: 'Balloon ride', bloom: 'Flower', pot: 'Ceramics', butterfly: 'Butterfly', mail: 'Air mail',
  lantern: 'Lantern', umbrella: 'Rain song', fruit: 'Citrus',
};
const EVENTS = { carpet: 'Tapestry', wheel: 'Ferris wheel', windowPane: 'Mosaic', lanterns: 'Light parade' };
const designs = { ...SCENES, ...KEEPSAKES, ...FESTIVALS };
type Design = keyof typeof designs;
const objects = Object.keys(OBJECTS) as (keyof typeof OBJECTS)[];
const events = Object.keys(EVENTS) as (keyof typeof EVENTS)[];

// Retain a handful of recently painted stamps. The rest of the passport is just its titles and seeds.
const art = new Map<string, ReturnType<Studio['finish']>>();
function picture(country: Stop, index: number, slot: number, design: Design, name: string): Picture {
  const id = country.id + '-' + design;
  const draw = () => {
    let drawing = art.get(id);
    if (!drawing) {
      const studio = new Studio(country, index, slot);
      designs[design](studio);
      drawing = studio.finish();
      if (art.size >= 8) art.delete(art.keys().next().value!);
      art.set(id, drawing);
    }
    return drawing;
  };
  return {
    id, name, place: country.name, sky: new Studio(country, index, slot).sky,
    get layers() { return draw().layers; },
    get lines() { return draw().lines; },
  };
}

export const WORLD: readonly Omit<Level, 'number'>[] = DESTINATIONS.flatMap((country, index) => {
  const places = VIEWS[country.id as keyof typeof VIEWS];
  // A different itinerary of souvenirs in every country.
  let item = index * 3;
  return Array.from({ length: 20 }, (_, i) => {
    const slot = i + 1;
    let entry: [Design, string];
    if (slot === 5 || slot === 15) {
      const event = events[(index + (slot === 5 ? 0 : 2)) % events.length];
      entry = [event, country.code + ' · ' + EVENTS[event]];
    } else if ([1, 6, 11, 16, 20].includes(slot)) {
      entry = places[[1, 6, 11, 16, 20].indexOf(slot)];
    } else {
      const object = objects[(item++ * (index % 2 ? 5 : 11)) % objects.length];
      entry = [object, country.code + ' · ' + OBJECTS[object]];
    }
    const challenge = slot === 5 || slot === 15;
    return {
      country, picture: picture(country, index, slot, ...entry), seed: SEEDS[index]?.[i] ?? 200 + index * 20 + slot,
      challenge, thickness: challenge ? 0.95 : 1, tutorial: false,
      ice: slot === 16 ? 3 : challenge || slot === 19 ? 2 : slot === 7 || slot === 12 ? 2 : 0,
      locks: slot === 20 ? 2 : challenge || [4, 9, 14, 17].includes(slot) ? 1 : 0,
    };
  });
});
