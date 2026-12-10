import type { BiomeType } from '../world/biomes';

export type MinorFindCategory =
  | 'meteorite'
  | 'backshell'
  | 'instrument'
  | 'ventifact'
  | 'basalt'
  | 'frost';

export interface MinorFindDefinition {
  id: MinorFindCategory;
  name: string;
  shortLabel: string;
  spriteKey: string;
  preferredBiomes: BiomeType[];
  accentColor: string;
  facts: string[];
}

export const MINOR_FIND_DEFS: Record<MinorFindCategory, MinorFindDefinition> = {
  meteorite: {
    id: 'meteorite',
    name: 'Iron-Nickel Meteorite Fragment',
    shortLabel: 'Meteorite Fragment',
    spriteKey: 'minor_meteorite',
    preferredBiomes: ['rocky', 'desert'],
    accentColor: '#fbbf24',
    facts: [
      "Mars's thin atmosphere (~1% of Earth's) lets dense iron meteorites survive entry and sit unweathered for eons.",
      "In 2005, Opportunity found 'Heat Shield Rock'—an iron-nickel meteorite resting intact on Meridiani Planum.",
      "Curiosity photographed the 2-meter iron meteorite 'Lebanon' on Aeolis Mons; Martian sand polishes them smooth.",
    ],
  },
  backshell: {
    id: 'backshell',
    name: 'Backshell & Parachute Scrap',
    shortLabel: 'EDL Hardware Scrap',
    spriteKey: 'minor_backshell',
    preferredBiomes: ['rocky', 'desert', 'grassland', 'snow'],
    accentColor: '#fb923c',
    facts: [
      'Mars landers jettison supersonic parachutes and heat shields kilometers up before final retro-propulsion.',
      'Ingenuity spotted Perseverance’s crushed composite backshell and 21.5 m parachute on the Jezero Crater floor.',
      'Pathfinder, Spirit, and Opportunity bounced across Mars inside woven Vectran airbags up to 15 times.',
    ],
  },
  instrument: {
    id: 'instrument',
    name: 'Dropped Instrument Component',
    shortLabel: 'Instrument Part',
    spriteKey: 'minor_instrument',
    preferredBiomes: ['rocky', 'desert', 'grassland', 'snow'],
    accentColor: '#38bdf8',
    facts: [
      'Rovers eject dust covers and single-use sample tube seals directly onto the Martian regolith during operations.',
      'NASA rovers carry MarsDial sundials with color calibration swatches so scientists can true-color Mars photos.',
      'SuperCam and ChemCam fire laser pulses up to 7 meters away to read rock chemistry from plasma spectra.',
    ],
  },
  ventifact: {
    id: 'ventifact',
    name: 'Wind-Carved Ventifact Cobble',
    shortLabel: 'Ventifact Cobble',
    spriteKey: 'minor_ventifact',
    preferredBiomes: ['desert', 'rocky', 'grassland'],
    accentColor: '#f59e0b',
    facts: [
      'Ventifacts are cobbles faceted into sharp ridges by millions of years of windblown Martian sandblasting.',
      'Viking and Pathfinder spotted three-sided dreikanter stones aligned with ancient Martian prevailing winds.',
      'Since widespread liquid water vanished ~3 billion years ago, wind abrasion dominates Martian surface carving.',
    ],
  },
  basalt: {
    id: 'basalt',
    name: 'Vesicular Basalt Float',
    shortLabel: 'Vesicular Basalt',
    spriteKey: 'minor_basalt',
    preferredBiomes: ['rocky', 'grassland'],
    accentColor: '#a8a29e',
    facts: [
      'Dark basalt pitted with gas bubbles (vesicles) formed as ancient Martian lava cooled rapidly near the surface.',
      "Spirit's first rock target, 'Adirondack' in Gusev Crater, was dense volcanic basalt rich in olivine and pyroxene.",
      "Mars's crust is mostly volcanic basalt, chemically similar to Earth's ocean floors and Hawaiian shields.",
    ],
  },
  frost: {
    id: 'frost',
    name: 'Frost-Rimmed Regolith Pebble',
    shortLabel: 'Frost Pebble',
    spriteKey: 'minor_frost',
    preferredBiomes: ['snow', 'rocky'],
    accentColor: '#7dd3fc',
    facts: [
      'During cold polar nights, carbon dioxide dry-ice frost condenses directly out of Mars’s 95% CO₂ atmosphere.',
      'Viking 2 photographed bright seasonal water-frost coatings blanketing rocks at Utopia Planitia in winter.',
      'In spring sunlight, Martian CO₂ frost sublimates straight from solid ice into gas without ever melting.',
    ],
  },
};

export const MINOR_FIND_LIST: MinorFindDefinition[] = Object.values(MINOR_FIND_DEFS);

/**
 * Deterministically select a biome-appropriate minor find category given a uniform roll in [0, 1).
 */
export function pickMinorFindCategory(biome: BiomeType, roll: number): MinorFindCategory {
  const candidates = MINOR_FIND_LIST.filter((def) => def.preferredBiomes.includes(biome));
  const pool = candidates.length > 0 ? candidates : MINOR_FIND_LIST;
  const idx = Math.min(pool.length - 1, Math.floor(roll * pool.length));
  return pool[idx].id;
}
