import type { Picture } from '../core/picture';
import type { Level } from './index';
import { DESTINATIONS } from './countries';
import { FESTIVALS } from './pictures/festivals';
import { KEEPSAKES } from './pictures/keepsakes';
import { SCENES } from './pictures/scenes';
import { Studio } from './pictures/studio';
import { bicycle, camel, cat, fan, koi } from './pictures';
import { LOCALS } from './pictures/locals';
import { DENSITIES, SEEDS } from './seeds';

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
  camera: 'Film Roll', kite: 'Kite', guitar: 'Serenade', train: 'Express Train', tea: 'Tea Break', compass: 'Compass',
  balloon: 'Balloon Ride', bloom: 'Wild Flower', pot: 'Ceramics', butterfly: 'Butterfly', mail: 'Air Mail',
  lantern: 'Lantern', umbrella: 'Rain Song', fruit: 'Citrus',
};
const EVENTS = { carpet: 'Tapestry', wheel: 'Ferris Wheel', windowPane: 'Mosaic', lanterns: 'Light Parade' };
/** Hand-made drawings of the first chapters that are worth meeting again far away from home. */
const CLASSICS = { camel, cat, koi, bicycle, fan };
const designs = { ...SCENES, ...KEEPSAKES, ...FESTIVALS, ...LOCALS };
type Design = keyof typeof designs | keyof typeof CLASSICS;
const objects = Object.keys(OBJECTS) as (keyof typeof OBJECTS)[];
const events = Object.keys(EVENTS) as (keyof typeof EVENTS)[];

/** Four things in every country that the player has not just seen next door. */
const TREASURES: Record<keyof typeof VIEWS, [Design, string][]> = {
  pakistan: [['truck', 'Painted Truck'], ['rickshaw', 'Karachi Rickshaw'], ['camel', 'Thar Camel'], ['turtle', 'Green Turtle']],
  india: [['elephant', 'Jaipur Elephant'], ['rickshaw', 'Mumbai Rickshaw'], ['icecream', 'Mango Ice Cream'], ['truck', 'Highway Truck']],
  nepal: [['owl', 'Himalayan Owl'], ['elephant', 'Chitwan Elephant'], ['bicycle', 'Kathmandu Ride'], ['truck', 'Mountain Truck']],
  thailand: [['rickshaw', 'Tuk-tuk'], ['fish', 'Andaman Fish'], ['elephant', 'Thai Elephant'], ['icecream', 'Coconut Ice Cream']],
  china: [['koi', 'Lucky Koi'], ['fan', 'Silk Fan'], ['turtle', 'River Turtle'], ['bicycle', 'Beijing Bicycle']],
  indonesia: [['turtle', 'Bali Turtle'], ['elephant', 'Sumatran Elephant'], ['fish', 'Coral Fish'], ['rickshaw', 'Jakarta Bajaj']],
  australia: [['whale', 'Hervey Bay Whale'], ['fish', 'Reef Fish'], ['icecream', 'Bondi Ice Cream'], ['turtle', 'Reef Turtle']],
  newzealand: [['owl', 'Morepork'], ['whale', 'Kaikoura Whale'], ['icecream', 'Hokey Pokey'], ['fish', 'Bay Snapper']],
  chile: [['cactus', 'Atacama Cactus'], ['whale', 'Patagonian Whale'], ['bicycle', 'Santiago Ride'], ['fish', 'Pacific Fish']],
  peru: [['owl', 'Andean Owl'], ['cactus', 'Andean Cactus'], ['turtle', 'Amazon Turtle'], ['truck', 'Andean Truck']],
  brazil: [['fish', 'Amazon Fish'], ['icecream', 'Açaí Cone'], ['owl', 'Burrowing Owl'], ['turtle', 'Bahia Turtle']],
  mexico: [['cactus', 'Sonoran Cactus'], ['turtle', 'Oaxaca Turtle'], ['fish', 'Baja Fish'], ['icecream', 'Nieve']],
  usa: [['truck', 'Road Trip'], ['cactus', 'Arizona Cactus'], ['owl', 'Great Horned Owl'], ['icecream', 'Boardwalk Cone']],
  canada: [['owl', 'Snowy Owl'], ['whale', 'Fundy Whale'], ['bicycle', 'Montréal Ride'], ['fish', 'Salmon Run']],
  iceland: [['whale', 'Húsavík Whale'], ['fish', 'Arctic Char'], ['icecream', 'Soft Serve'], ['owl', 'Short-eared Owl']],
  norway: [['fish', 'Fjord Salmon'], ['owl', 'Arctic Owl'], ['whale', 'Fjord Whale'], ['bicycle', 'Oslo Ride']],
  netherlands: [['windmill', 'Kinderdijk Mill'], ['bicycle', 'Amsterdam Bicycle'], ['fish', 'North Sea Fish'], ['icecream', 'Waffle Cone']],
  uk: [['owl', 'Barn Owl'], ['icecream', 'Seaside Cone'], ['bicycle', 'Cambridge Bicycle'], ['cat', 'Tabby Cat']],
  spain: [['windmill', 'La Mancha Mill'], ['fan', 'Flamenco Fan'], ['fish', 'Costa Fish'], ['icecream', 'Helado']],
  italy: [['cat', 'Roman Cat'], ['icecream', 'Gelato'], ['bicycle', 'Tuscan Ride'], ['fish', 'Amalfi Fish']],
  greece: [['windmill', 'Mykonos Mill'], ['turtle', 'Zakynthos Turtle'], ['cat', 'Island Cat'], ['fish', 'Aegean Fish']],
  turkey: [['cat', 'Istanbul Cat'], ['icecream', 'Dondurma'], ['windmill', 'Bodrum Mill'], ['turtle', 'Caretta']],
  morocco: [['camel', 'Sahara Camel'], ['cactus', 'Desert Cactus'], ['cat', 'Medina Cat'], ['fish', 'Atlantic Fish']],
  kenya: [['elephant', 'Amboseli Elephant'], ['truck', 'Safari Truck'], ['turtle', 'Watamu Turtle'], ['fish', 'Lamu Fish']],
  southafrica: [['whale', 'Hermanus Whale'], ['elephant', 'Kruger Elephant'], ['owl', 'Eagle Owl'], ['fish', 'Cape Fish']],
};
const TREASURE_SLOTS = [2, 8, 13, 18];

/** What people call the everyday things in some places. */
const LOCAL_NAMES: Partial<Record<keyof typeof VIEWS, Partial<Record<Design, string>>>> = {
  pakistan: { tea: 'Doodh Patti Chai', kite: 'Basant Kite', pot: 'Multani Pottery', fruit: 'Kinnow', lantern: 'Eid Lantern', train: 'Khyber Train', carpet: 'Lahore Carpet' },
  india: { tea: 'Masala Chai', kite: 'Uttarayan Kite', pot: 'Jaipur Pottery', lantern: 'Diwali Lantern', train: 'Toy Train', fruit: 'Nagpur Orange' },
  nepal: { tea: 'Himalayan Tea', kite: 'Dashain Kite' },
  thailand: { lantern: 'Loy Krathong Light', guitar: 'Beach Song' },
  china: { tea: 'Jasmine Tea', kite: 'Weifang Kite', pot: 'Ming Vase', umbrella: 'Paper Umbrella' },
  indonesia: { tea: 'Java Tea', kite: 'Bali Kite' },
  mexico: { pot: 'Talavera', guitar: 'Mariachi Guitar', butterfly: 'Monarch' },
  brazil: { guitar: 'Bossa Nova' },
  usa: { guitar: 'Nashville Guitar', balloon: 'Albuquerque Balloon', fruit: 'Florida Orange' },
  uk: { tea: 'Afternoon Tea', umbrella: 'London Rain' },
  spain: { guitar: 'Flamenco Guitar', fruit: 'Valencia Orange' },
  italy: { tea: 'Cappuccino', fruit: 'Sicilian Orange', pot: 'Terracotta' },
  greece: { pot: 'Amphora' },
  turkey: { balloon: 'Cappadocia Balloon', carpet: 'Anatolian Carpet', tea: 'Turkish Coffee', lantern: 'Bazaar Lamp' },
  morocco: { tea: 'Mint Tea', carpet: 'Berber Rug', lantern: 'Marrakesh Lantern', pot: 'Fez Pottery' },
  kenya: { tea: 'Kericho Tea', balloon: 'Safari Balloon' },
  southafrica: { tea: 'Rooibos' },
};

// Retain a handful of recently painted stamps. The rest of the passport is just its titles and seeds.
const art = new Map<string, ReturnType<Studio['finish']>>();
function picture(country: Stop, index: number, slot: number, design: Design, name: string): Picture {
  const id = country.id + '-' + design;
  if (design in CLASSICS) return { ...CLASSICS[design as keyof typeof CLASSICS], id, name, place: country.name };
  const draw = () => {
    let drawing = art.get(id);
    if (!drawing) {
      const studio = new Studio(country, index, slot);
      designs[design as keyof typeof designs](studio);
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
  const home = country.id as keyof typeof VIEWS;
  const places = VIEWS[home];
  const titled = (design: Design, title: string): [Design, string] => [design, LOCAL_NAMES[home]?.[design] ?? title];
  // A different itinerary of souvenirs in every country.
  let item = index * 9;
  return Array.from({ length: 20 }, (_, i) => {
    const slot = i + 1;
    let entry: [Design, string];
    if (slot === 5 || slot === 15) {
      const event = events[(index + (slot === 5 ? 0 : 2)) % events.length];
      entry = titled(event, EVENTS[event]);
    } else if ([1, 6, 11, 16, 20].includes(slot)) {
      entry = places[[1, 6, 11, 16, 20].indexOf(slot)];
    } else if (TREASURE_SLOTS.includes(slot)) {
      entry = TREASURES[home][TREASURE_SLOTS.indexOf(slot)];
    } else {
      const object = objects[(item++ * (index % 2 ? 5 : 11)) % objects.length];
      entry = titled(object, OBJECTS[object]);
    }
    const challenge = slot === 5 || slot === 15;
    return {
      country, picture: picture(country, index, slot, ...entry), seed: SEEDS[index]?.[i] ?? 200 + index * 20 + slot,
      density: DENSITIES[index]?.[i] ?? 1,
      challenge, thickness: challenge ? 0.95 : 1, tutorial: false,
      ice: slot === 16 ? 3 : challenge || slot === 19 ? 2 : slot === 7 || slot === 12 ? 2 : 0,
      locks: slot === 20 ? 2 : challenge || [4, 9, 14, 17].includes(slot) ? 1 : 0,
    };
  });
});
