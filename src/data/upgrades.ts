import { GAME_CONSTANTS } from './gameFacts';

export type UpgradeKey =
  | 'jetpack'
  | 'scan'
  | 'minimap'
  | 'stormResist'
  | 'headlamp'
  | 'coldResist'
  | 'o2Tank'
  | 'drone'
  | 'droneRange'
  | 'droneBattery'
  | 'rockAnalyser';

export type UpgradeCategory = 'core' | 'suit' | 'drone' | 'science';

export type PlayerUpgradesState = {
  jetpack?: number;
  scan?: number;
  minimap?: number;
  stormResist?: number;
  headlamp?: number;
  coldResist?: number;
  o2Tank?: number;
  drone?: number;
  droneRange?: number;
  droneBattery?: number;
  rockAnalyser?: number;
};

export interface UpgradeSpec {
  key: UpgradeKey;
  category: UpgradeCategory;
  title: string;
  shortLabel: string;
  description: string;
  maxLevel: number;
  costs: readonly number[];
  effects: readonly string[];
  requires?: UpgradeKey;
}

export const ALL_UPGRADE_KEYS: readonly UpgradeKey[] = [
  'jetpack',
  'scan',
  'minimap',
  'stormResist',
  'headlamp',
  'coldResist',
  'o2Tank',
  'drone',
  'droneRange',
  'droneBattery',
  'rockAnalyser',
] as const;

export const UPGRADE_SPECS: readonly UpgradeSpec[] = [
  {
    key: 'jetpack',
    category: 'core',
    title: 'Jetpack Thruster Capacitor',
    shortLabel: 'Jetpack',
    description: 'Extended thruster sprint duration with reduced battery drain rate.',
    maxLevel: 2,
    costs: GAME_CONSTANTS.UPGRADE_COST.jetpack,
    effects: [
      'Sprint Drain: Standard (100%)',
      'Sprint Drain: -30% (Lv.1)',
      'Sprint Drain: -50% (Lv.2 Max)',
    ],
  },
  {
    key: 'scan',
    category: 'core',
    title: 'Deep Resonance Sonar Antenna',
    shortLabel: 'Scan',
    description: "Expands NOVA's acoustic radar ping wave radius.",
    maxLevel: 2,
    costs: GAME_CONSTANTS.UPGRADE_COST.scan,
    effects: [
      'Scan Radius: 280m (Standard)',
      'Scan Radius: 350m (+25% Lv.1)',
      'Scan Radius: 420m (+50% Lv.2 Max)',
    ],
  },
  {
    key: 'minimap',
    category: 'core',
    title: 'Orbital Cartography Uplink',
    shortLabel: 'Minimap',
    description: 'Expands the fog-of-war exploration reveal radius.',
    maxLevel: 2,
    costs: GAME_CONSTANTS.UPGRADE_COST.minimap,
    effects: [
      'Reveal Radius: 18 tiles (Standard)',
      'Reveal Radius: 22 tiles (+4 Lv.1)',
      'Reveal Radius: 26 tiles (+8 Lv.2 Max)',
    ],
  },
  {
    key: 'stormResist',
    category: 'suit',
    title: 'Dust-Sealed Exo-Weave',
    shortLabel: 'Storm Resist',
    description: 'Electrostatic dust seals and weighted boots counter gale-force Martian storm drag.',
    maxLevel: 3,
    costs: [5, 10, 18],
    effects: [
      'Storm Speed: 78% (Standard)',
      'Storm Speed: 86% (Lv.1)',
      'Storm Speed: 93% (Lv.2)',
      'Storm Speed: 100% Immune (Lv.3 Max)',
    ],
  },
  {
    key: 'headlamp',
    category: 'suit',
    title: 'High-Output UV Headlamp',
    shortLabel: 'Headlamp',
    description: 'Extends and widens your night beam to spot distant frost & mineral glints.',
    maxLevel: 3,
    costs: [5, 10, 17],
    effects: [
      'Night Beam: 54 px (Standard)',
      'Night Beam: 72 px Wide (Lv.1)',
      'Night Beam: 92 px Wider (Lv.2)',
      'Night Beam: 114 px Flood (Lv.3 Max)',
    ],
  },
  {
    key: 'coldResist',
    category: 'suit',
    title: 'Aerogel Cryo Insulation',
    shortLabel: 'Cold Resist',
    description: 'Silica-aerogel thermal lining preserves polar snow pace & cuts night sprint drain.',
    maxLevel: 3,
    costs: [5, 10, 17],
    effects: [
      'Snow Stride: 88% (Standard)',
      'Snow 94% · Night Drain -15% (Lv.1)',
      'Snow 100% · Night Drain -25% (Lv.2)',
      'Snow 105% · Night Drain -35% (Lv.3 Max)',
    ],
  },
  {
    key: 'o2Tank',
    category: 'suit',
    title: 'O₂ Tank Composite Reservoir',
    shortLabel: 'O₂ Tank',
    description: 'High-pressure carbon-wrapped suit tanks extend exploration time away from the ship.',
    maxLevel: 2,
    costs: GAME_CONSTANTS.UPGRADE_COST.o2Tank,
    effects: [
      'Capacity: 100 O₂ (Standard)',
      'Capacity: 135 O₂ (+35% Lv.1)',
      'Capacity: 170 O₂ (+70% Lv.2 Max)',
    ],
  },
  {
    key: 'drone',
    category: 'drone',
    title: 'Coaxial Scout Drone',
    shortLabel: 'Scout Drone',
    description: 'Deploy a remote aerial scout ([X] or DRONE) to map fog & spot finds while waiting.',
    maxLevel: 1,
    costs: [6],
    effects: [
      'Status: Docked / Locked',
      'Operational: Launch [X] (Lv.1 Max)',
    ],
  },
  {
    key: 'droneRange',
    category: 'drone',
    title: 'Drone Telemetry Uplink',
    shortLabel: 'Drone Range',
    description: 'Boosts scout drone tether distance, flight speed, and minimap sensor sweep radius.',
    maxLevel: 3,
    costs: [5, 11, 18],
    requires: 'drone',
    effects: [
      'Tether 20t · Sweep 10t (Standard)',
      'Tether 30t · Sweep 13t (Lv.1)',
      'Tether 42t · Sweep 16t (Lv.2)',
      'Tether 56t · Sweep 20t (Lv.3 Max)',
    ],
  },
  {
    key: 'droneBattery',
    category: 'drone',
    title: 'Drone Solid-State Cell',
    shortLabel: 'Drone Battery',
    description: 'Extends scout drone flight endurance and accelerates automatic solar trickle recharge.',
    maxLevel: 3,
    costs: [5, 11, 18],
    requires: 'drone',
    effects: [
      'Flight 12s · Standard Charge',
      'Flight 18s · +30% Charge (Lv.1)',
      'Flight 25s · +65% Charge (Lv.2)',
      'Flight 34s · +100% Charge (Lv.3 Max)',
    ],
  },
  {
    key: 'rockAnalyser',
    category: 'science',
    title: 'APXS & SHERLOC Rock Analyser',
    shortLabel: 'Rock Analyser',
    description: 'Unlocks deep laboratory spectroscopy inside the Codex ([C]) for samples & minor finds.',
    maxLevel: 1,
    costs: [8],
    effects: [
      'Codex Lab: Not Installed',
      'Codex Lab: Active in Codex [C] (Lv.1 Max)',
    ],
  },
] as const;

export const UPGRADE_SPECS_BY_KEY: Record<UpgradeKey, UpgradeSpec> = Object.fromEntries(
  UPGRADE_SPECS.map((spec) => [spec.key, spec]),
) as Record<UpgradeKey, UpgradeSpec>;

export const STORM_RESIST_SPEED_MULTS = [
  GAME_CONSTANTS.DUST_STORM.SLOW_MULT,
  0.86,
  0.93,
  1.0,
] as const;

export interface HeadlampProfile {
  rangePx: number;
  minDot: number;
  coneRadiusPx: number;
  coneHalfAngle: number;
}

export const HEADLAMP_PROFILES: readonly HeadlampProfile[] = [
  { rangePx: 54, minDot: 0.81, coneRadiusPx: 150, coneHalfAngle: 0.58 },
  { rangePx: 72, minDot: 0.74, coneRadiusPx: 185, coneHalfAngle: 0.68 },
  { rangePx: 92, minDot: 0.68, coneRadiusPx: 220, coneHalfAngle: 0.76 },
  { rangePx: 114, minDot: 0.6, coneRadiusPx: 260, coneHalfAngle: 0.86 },
] as const;

export interface ColdResistanceProfile {
  snowSpeedMult: number;
  nightSprintDrainMult: number;
}

export const COLD_RESIST_PROFILES: readonly ColdResistanceProfile[] = [
  { snowSpeedMult: GAME_CONSTANTS.BIOME_SPEED.snow, nightSprintDrainMult: 1.0 },
  { snowSpeedMult: 0.94, nightSprintDrainMult: 0.85 },
  { snowSpeedMult: 1.0, nightSprintDrainMult: 0.75 },
  { snowSpeedMult: 1.05, nightSprintDrainMult: 0.65 },
] as const;

/** Clamp an unknown saved upgrade value into `[0, maxLevel]`, handling legacy boolean flags. */
export function parseUpgradeValue(raw: unknown, maxLevel: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.min(maxLevel, Math.max(0, Math.round(raw)));
  }
  if (raw === true) return Math.min(maxLevel, 1);
  return 0;
}

/** Normalize a partial/legacy upgrades object into a deterministic canonical shape. */
export function normalizePlayerUpgrades(raw: unknown): Required<PlayerUpgradesState> {
  const obj = typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  return {
    jetpack: parseUpgradeValue(obj.jetpack, UPGRADE_SPECS_BY_KEY.jetpack.maxLevel),
    scan: parseUpgradeValue(obj.scan, UPGRADE_SPECS_BY_KEY.scan.maxLevel),
    minimap: parseUpgradeValue(obj.minimap, UPGRADE_SPECS_BY_KEY.minimap.maxLevel),
    stormResist: parseUpgradeValue(obj.stormResist, UPGRADE_SPECS_BY_KEY.stormResist.maxLevel),
    headlamp: parseUpgradeValue(obj.headlamp, UPGRADE_SPECS_BY_KEY.headlamp.maxLevel),
    coldResist: parseUpgradeValue(obj.coldResist, UPGRADE_SPECS_BY_KEY.coldResist.maxLevel),
    o2Tank: parseUpgradeValue(obj.o2Tank, UPGRADE_SPECS_BY_KEY.o2Tank.maxLevel),
    drone: parseUpgradeValue(obj.drone, UPGRADE_SPECS_BY_KEY.drone.maxLevel),
    droneRange: parseUpgradeValue(obj.droneRange, UPGRADE_SPECS_BY_KEY.droneRange.maxLevel),
    droneBattery: parseUpgradeValue(obj.droneBattery, UPGRADE_SPECS_BY_KEY.droneBattery.maxLevel),
    rockAnalyser: parseUpgradeValue(obj.rockAnalyser, UPGRADE_SPECS_BY_KEY.rockAnalyser.maxLevel),
  };
}

export function getUpgradeLevel(upgrades: PlayerUpgradesState, key: UpgradeKey): number {
  const spec = UPGRADE_SPECS_BY_KEY[key];
  return parseUpgradeValue(upgrades[key], spec.maxLevel);
}

export function getNextUpgradeCost(key: UpgradeKey, currentLevel: number): number | null {
  const spec = UPGRADE_SPECS_BY_KEY[key];
  if (currentLevel >= spec.maxLevel) return null;
  return spec.costs[currentLevel] ?? null;
}

export function isUpgradePrerequisiteMet(upgrades: PlayerUpgradesState, key: UpgradeKey): boolean {
  const spec = UPGRADE_SPECS_BY_KEY[key];
  if (!spec.requires) return true;
  return getUpgradeLevel(upgrades, spec.requires) >= 1;
}

export function canPurchaseUpgrade(
  key: UpgradeKey,
  upgrades: PlayerUpgradesState,
  researchPoints: number,
): boolean {
  const lvl = getUpgradeLevel(upgrades, key);
  const cost = getNextUpgradeCost(key, lvl);
  if (cost === null) return false;
  if (!isUpgradePrerequisiteMet(upgrades, key)) return false;
  return researchPoints >= cost;
}

export function getStormSlowMultiplier(stormResistLvl: number): number {
  const idx = Math.min(STORM_RESIST_SPEED_MULTS.length - 1, Math.max(0, Math.floor(stormResistLvl)));
  return STORM_RESIST_SPEED_MULTS[idx];
}

export function getHeadlampProfile(headlampLvl: number): HeadlampProfile {
  const idx = Math.min(HEADLAMP_PROFILES.length - 1, Math.max(0, Math.floor(headlampLvl)));
  return HEADLAMP_PROFILES[idx];
}

export function getColdResistanceProfile(coldResistLvl: number): ColdResistanceProfile {
  const idx = Math.min(COLD_RESIST_PROFILES.length - 1, Math.max(0, Math.floor(coldResistLvl)));
  return COLD_RESIST_PROFILES[idx];
}

export function getTotalTerminalUpgradeCost(): number {
  return UPGRADE_SPECS.reduce(
    (sum, spec) => sum + spec.costs.reduce((s, c) => s + c, 0),
    0,
  );
}
