import type { BiomeType } from '../world/biomes';

export type StorySpotKind =
  | 'bedrock_patch'
  | 'fresh_crater'
  | 'frost_edge'
  | 'layered_sediment'
  | 'dust_devil_tracks'
  | 'rsl_streak'
  | 'mineral_vein'
  | 'polygon_permafrost';

export interface StorySpotDefinition {
  id: StorySpotKind;
  name: string;
  category: string;
  preferredBiomes: BiomeType[];
  accentColor: string;
  novaReaction: string;
  scienceFact: string;
  isGroundDecal: boolean; // True = rendered flat on ground layer; false = Y-sorted outcrop
}

export const STORY_SPOT_DEFINITIONS: Record<StorySpotKind, StorySpotDefinition> = {
  bedrock_patch: {
    id: 'bedrock_patch',
    name: 'Wind-Scoured Bedrock Patch',
    category: 'Aeolian Erosion',
    preferredBiomes: ['rocky'],
    accentColor: '#f97316',
    novaReaction: 'Bare volcanic bedrock! Katabatic winds scoured every speck of dust off these plates.',
    scienceFact:
      'Martian katabatic winds sweep lighter dust off exposed basalt bedrock, letting orbiters and rovers read Mars’s ancient crustal minerals directly.',
    isGroundDecal: true,
  },
  fresh_crater: {
    id: 'fresh_crater',
    name: 'Fresh Impact Crater & Rays',
    category: 'Impact Geology',
    preferredBiomes: ['rocky', 'desert'],
    accentColor: '#fbbf24',
    novaReaction: 'Fresh impact rays! That meteoroid punched straight into clean subsurface regolith.',
    scienceFact:
      'Mars’s thin atmosphere lets small meteoroids strike intact—orbiters spot over 200 brand-new impact craters every Earth year, often exposing bright buried ice.',
    isGroundDecal: true,
  },
  frost_edge: {
    id: 'frost_edge',
    name: 'Sublimating Frost Margin',
    category: 'Cryospheric Cycle',
    preferredBiomes: ['snow'],
    accentColor: '#38bdf8',
    novaReaction: 'Crisp frost crystals clinging to cold regolith—solid CO₂ and water ice!',
    scienceFact:
      'At cold Martian margins, carbon dioxide freezes directly from the 95% CO₂ atmosphere as dry-ice frost alongside water ice, then sublimates straight to gas in spring.',
    isGroundDecal: true,
  },
  layered_sediment: {
    id: 'layered_sediment',
    name: 'Layered Sediment Outcrop',
    category: 'Paleolake Stratigraphy',
    preferredBiomes: ['grassland', 'rocky'],
    accentColor: '#fb923c',
    novaReaction: 'Fine horizontal rock beds! Ancient lake mud and wind-blown sand turned to stone.',
    scienceFact:
      'NASA’s Curiosity rover climbed hundreds of meters of finely laminated mudstone and cross-bedded sandstone in Gale Crater, recording alternating ancient lakes and dunes.',
    isGroundDecal: false,
  },
  dust_devil_tracks: {
    id: 'dust_devil_tracks',
    name: 'Dust-Devil Track Cluster',
    category: 'Atmospheric Vortex',
    preferredBiomes: ['desert', 'rocky'],
    accentColor: '#f59e0b',
    novaReaction: 'Criss-crossing dark ribbons! Passing dust devils vacuumed away the bright surface dust.',
    scienceFact:
      'Warm convective dust devils leave dark tracks across Martian plains by lifting thin coatings of bright reddish dust to expose coarser, darker basalt sand underneath.',
    isGroundDecal: true,
  },
  rsl_streak: {
    id: 'rsl_streak',
    name: 'Recurring Slope Lineae Streak',
    category: 'Slope Dynamics',
    preferredBiomes: ['rocky', 'desert'],
    accentColor: '#ea580c',
    novaReaction: 'Dark finger-like streaks running down the scarp—dry grain flows or salty seeps?',
    scienceFact:
      'Recurring Slope Lineae are narrow dark streaks that lengthen down warm steep Martian slopes in summer and fade in winter; planetary scientists debate dry sand flows versus transient brines.',
    isGroundDecal: false,
  },
  mineral_vein: {
    id: 'mineral_vein',
    name: 'Pale Fracture Halo Vein',
    category: 'Hydrothermal Alteration',
    preferredBiomes: ['grassland', 'desert'],
    accentColor: '#bae6fd',
    novaReaction: 'Bright mineral veins in the rock! Ancient groundwater once crystallized in these cracks.',
    scienceFact:
      'Curiosity discovered networks of bright calcium-sulfate (gypsum) and silica fracture halos at Gale Crater—mineral plumbing preserved from ancient neutral-pH groundwater.',
    isGroundDecal: true,
  },
  polygon_permafrost: {
    id: 'polygon_permafrost',
    name: 'Thermal-Contraction Polygons',
    category: 'Permafrost Geomorphology',
    preferredBiomes: ['snow', 'grassland'],
    accentColor: '#7dd3fc',
    novaReaction: 'Honeycomb polygon cracks! Seasonal freeze-thaw flexing patterned the frozen soil.',
    scienceFact:
      'Thermal contraction cracks ice-cemented Martian permafrost into honeycomb polygons meters wide—the exact patterned terrain NASA’s Phoenix lander dug into in 2008.',
    isGroundDecal: true,
  },
};

export const STORY_SPOT_LIST: StorySpotDefinition[] = Object.values(STORY_SPOT_DEFINITIONS);
