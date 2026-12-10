export const SIGNAL_LOCK_WRECKS_REQUIRED = 6;
export const MYSTERY_SITE_RP_REWARD = 6;

export interface MysterySiteDefinition {
  id: string;
  name: string;
  subtitle: string;
  frequencyMhz: string;
  fictionTagNote: string;
  discoverySummary: string;
  scienceFact: string;
  novaReaction: string;
}

export const MYSTERY_SITE_DEFINITION: MysterySiteDefinition = {
  id: 'ares4_precursor_beacon',
  name: 'Ares-IV Precursor Homing Beacon',
  subtitle: 'Automated Advance Surface Depot · Orbital Uplink Cache',
  frequencyMhz: '401.5 MHz UHF',
  fictionTagNote: 'FICTION · Uncrewed advance supply & telemetry lander placed in-game ahead of Ascendant-IV.',
  discoverySummary:
    'Beyond the outer wreck ring sits an upright three-legged precursor depot. Its shielded UHF homing beacon was still broadcasting our mission’s encrypted entry corridor and archival weather frames.',
  scienceFact:
    'Real NASA Mars orbiters—including Mars Reconnaissance Orbiter, Odyssey, MAVEN, and ESA’s Trace Gas Orbiter—use Electra proximity UHF radios near ~401.5 MHz to detect surface beacons and relay rover data to Earth at up to ~2 Mbps.',
  novaReaction:
    'That precursor depot was broadcasting our original landing corridor at 401.5 MHz—extra orbital calibration data secured! (+6 RP)',
};
