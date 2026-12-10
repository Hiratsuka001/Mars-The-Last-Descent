import type { MinorFindCategory } from './minorFinds';
import { getUpgradeLevel, type PlayerUpgradesState } from './upgrades';

export interface RockAnalysisEntry {
  id: string;
  kind: 'sample' | 'minor';
  costRp: number;
  method: string;
  mineralSignature: string;
  deepFact: string;
}

export const SAMPLE_ANALYSES: Record<string, RockAnalysisEntry> = {
  sample_hematite_blueberry: {
    id: 'sample_hematite_blueberry',
    kind: 'sample',
    costRp: 4,
    method: 'Mössbauer Spectrometer',
    mineralSignature: 'α-Fe₂O₃ (Gray Hematite)',
    deepFact:
      'Opportunity paired gray hematite with jarosite—a hydrous iron sulfate that only precipitates in acidic sulfur-rich water (pH < 4), locking in Meridiani Planum’s wet chemical history.',
  },
  sample_olivine_crystal: {
    id: 'sample_olivine_crystal',
    kind: 'sample',
    costRp: 4,
    method: 'THEMIS Thermal IR + APXS',
    mineralSignature: '(Mg,Fe)₂SiO₄ (Forsterite-Olivine)',
    deepFact:
      'Because olivine dissolves rapidly in warm acidic water, MRO CRISM detections of intact Mg-rich olivine across Nili Fossae prove Mars dried and cooled billions of years ago.',
  },
  sample_cryo_ice_core: {
    id: 'sample_cryo_ice_core',
    kind: 'sample',
    costRp: 6,
    method: 'TEGA Thermal Evolved Gas',
    mineralSignature: 'H₂O Ice + CaCO₃ Matrix',
    deepFact:
      'Phoenix’s TEGA oven recorded an unmistakable 0 °C latent-heat plateau as trenched subsurface grains melted, releasing water vapor alongside ~3–5% alkaline calcium carbonate.',
  },
  sample_chondrite_meteorite: {
    id: 'sample_chondrite_meteorite',
    kind: 'sample',
    costRp: 6,
    method: 'ChemCam LIBS + APXS',
    mineralSignature: 'Fe ~93% · Ni ~7% (Kamacite)',
    deepFact:
      'Heat Shield Rock and Curiosity’s iron finds preserve intact iron-nickel grains with almost zero rust rind, showing how sluggish chemical weathering is on dry modern Mars.',
  },
  sample_perchlorate_crust: {
    id: 'sample_perchlorate_crust',
    kind: 'sample',
    costRp: 6,
    method: 'Wet Chemistry Ion Lab',
    mineralSignature: 'Mg(ClO₄)₂ / Ca(ClO₄)₂ (~0.5 wt%)',
    deepFact:
      'Perchlorate salts absorb scarce Martian water vapor through deliquescence, forming transient brines liquid down to −70 °C—while also breaking down heated organics in ovens.',
  },
  sample_stromatolite_fossil: {
    id: 'sample_stromatolite_fossil',
    kind: 'sample',
    costRp: 8,
    method: 'Micro-Raman & Mini-TES IR',
    mineralSignature: 'Amorphous SiO₂·nH₂O (~90 wt%)',
    deepFact:
      'At Columbia Hills’ Home Plate, Spirit imaged knobby opaline silica nodules matching terrestrial hydrothermal sinters in Chile where microbial mats trap mineral terraces.',
  },
};

export const MINOR_CATEGORY_ANALYSES: Record<MinorFindCategory, RockAnalysisEntry> = {
  meteorite: {
    id: 'meteorite',
    kind: 'minor',
    costRp: 3,
    method: 'X-Ray Fluorescence Scan',
    mineralSignature: 'Fe-Ni Widmanstätten Lamellae',
    deepFact:
      'Intergrown kamacite and taenite iron crystals form only inside shattered proto-planetary cores cooling slower than ~100 °C per million years before surviving Mars’s thin entry.',
  },
  backshell: {
    id: 'backshell',
    kind: 'minor',
    costRp: 3,
    method: 'FTIR Polymer & Char Assay',
    mineralSignature: 'PICA Ablator / Dacron Ripstop',
    deepFact:
      'Phenolic-impregnated carbon ablator heat shields shed over 98% of ~5.5 km/s entry kinetic energy in under four minutes before supersonic parachutes deploy.',
  },
  instrument: {
    id: 'instrument',
    kind: 'minor',
    costRp: 3,
    method: 'Contact Lens & Alloy Probe',
    mineralSignature: 'Ti-6Al-4V · Ferrite Dust Magnet',
    deepFact:
      'NASA rover calibration decks embed ring magnets that segregate iron-oxide dust from background non-magnetic silicate grains so spectrometers read true rock baselines.',
  },
  ventifact: {
    id: 'ventifact',
    kind: 'minor',
    costRp: 3,
    method: 'Aeolian Facet Profilometry',
    mineralSignature: 'Dreikanter Wind Keels',
    deepFact:
      'Initiating sand saltation in Mars’s 6 mbar air needs ~25–35 m/s winds, yet 0.38g lets grains rebound roughly three times higher—sandblasting sharp basaltic ridges.',
  },
  basalt: {
    id: 'basalt',
    kind: 'minor',
    costRp: 3,
    method: 'APXS Whole-Rock Chemistry',
    mineralSignature: 'FeO-Enriched Tholeiitic Basalt',
    deepFact:
      'Martian basaltic crust averages ~18 wt% iron oxide—nearly double typical Earth mid-ocean ridges—explaining why fresh abraded interiors gleam slate-gray beneath orange dust.',
  },
  frost: {
    id: 'frost',
    kind: 'minor',
    costRp: 3,
    method: 'MCS Cryo-Reflectance Scan',
    mineralSignature: 'Condensing CO₂ (~148 K)',
    deepFact:
      'Seasonal carbon dioxide freezing out at Mars’s winter poles locks up roughly 25–30% of the planet’s entire atmospheric mass, causing measurable global pressure swings.',
  },
  night_frost_glint: {
    id: 'night_frost_glint',
    kind: 'minor',
    costRp: 4,
    method: 'Nocturnal Lidar Backscatter',
    mineralSignature: 'Sub-Monolayer H₂O Frost Film',
    deepFact:
      'As surface regolith plunges past −90 °C after sunset, trace atmospheric water vapor nucleates micron-thin specular frost coatings on top grains hours before dawn.',
  },
  night_mineral_glint: {
    id: 'night_mineral_glint',
    kind: 'minor',
    costRp: 4,
    method: 'UV-LED Induced Fluorescence',
    mineralSignature: 'Cleaved Feldspar & Sulfate',
    deepFact:
      'Perseverance’s SHERLOC UV spectrometer and Curiosity’s night-LED MAHLI campaigns reveal subtle mineral luminescence and cleavage glints otherwise drowned by noon glare.',
  },
};

export const ALL_SAMPLE_ANALYSIS_IDS: readonly string[] = Object.keys(SAMPLE_ANALYSES);
export const ALL_MINOR_ANALYSIS_CATEGORIES: readonly MinorFindCategory[] = Object.keys(
  MINOR_CATEGORY_ANALYSES,
) as MinorFindCategory[];

export function isSampleCollectedForAnalysis(sampleId: string, collectedSampleIds: readonly string[]): boolean {
  return collectedSampleIds.some((cid) => cid === sampleId || cid.includes(sampleId));
}

export function isMinorCategoryCollectedForAnalysis(
  category: MinorFindCategory,
  collectedCategories: readonly string[],
  collectedMinorFindsCount: number,
): boolean {
  if (collectedCategories.includes(category)) return true;
  // Backward compatibility with saves created before per-category minor find tracking existed
  return collectedCategories.length === 0 && collectedMinorFindsCount > 0;
}

export function canAnalyseSample(
  sampleId: string,
  upgrades: PlayerUpgradesState,
  researchPoints: number,
  collectedSampleIds: readonly string[],
  analysedSampleIds: readonly string[],
): boolean {
  const entry = SAMPLE_ANALYSES[sampleId];
  if (!entry) return false;
  if (getUpgradeLevel(upgrades, 'rockAnalyser') < 1) return false;
  if (analysedSampleIds.includes(sampleId)) return false;
  if (!isSampleCollectedForAnalysis(sampleId, collectedSampleIds)) return false;
  return researchPoints >= entry.costRp;
}

export function canAnalyseMinorCategory(
  category: MinorFindCategory,
  upgrades: PlayerUpgradesState,
  researchPoints: number,
  collectedCategories: readonly string[],
  collectedMinorFindsCount: number,
  analysedMinorCategories: readonly string[],
): boolean {
  const entry = MINOR_CATEGORY_ANALYSES[category];
  if (!entry) return false;
  if (getUpgradeLevel(upgrades, 'rockAnalyser') < 1) return false;
  if (analysedMinorCategories.includes(category)) return false;
  if (!isMinorCategoryCollectedForAnalysis(category, collectedCategories, collectedMinorFindsCount)) return false;
  return researchPoints >= entry.costRp;
}

export function getTotalRockAnalysisCost(): number {
  const sampleCost = Object.values(SAMPLE_ANALYSES).reduce((s, e) => s + e.costRp, 0);
  const minorCost = Object.values(MINOR_CATEGORY_ANALYSES).reduce((s, e) => s + e.costRp, 0);
  return sampleCost + minorCost;
}
