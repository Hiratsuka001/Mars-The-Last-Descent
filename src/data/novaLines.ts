export type NovaLineCategory =
  | 'tier_25'
  | 'tier_50'
  | 'tier_80'
  | 'dig_hint'
  | 'storm_warning'
  | 'dust_devil_warning'
  | 'night_nerves'
  | 'pet_calm_night'
  | 'pet_regular'
  | 'fetch_start'
  | 'fetch_done';

export const NOVA_LINES: Record<NovaLineCategory, readonly string[]> = {
  tier_25: [
    'Bond Lv.1 (25): Ears tuned! I can sniff out shallow field finds and dig them up for you.',
    'Bond Lv.1 (25): Our field rhythm clicked—I will paw at hidden regolith finds nearby!',
  ],
  tier_50: [
    'Bond Lv.2 (50): Whisker radar online! I will chirp early before dust walls or dust devils hit.',
    'Bond Lv.2 (50): Telemetry synced—trust my ear-flick warnings when pressure drops or vortices spin up.',
  ],
  tier_80: [
    'Bond Lv.3 (80): True partners! Press [F] to send me fetching distant samples or finds—and watch my back after dusk.',
    'Bond Lv.3 (80): Full trust unlocked! Tap [F] anytime a sample glints far out on Mars.',
  ],
  dig_hint: [
    '*scratch-scratch* Buried object under this dust—take a closer look, Explorer!',
    '*sniff sniff* Shallow regolith signature right under my paws!',
    'Mrrp! My claw hit something metallic or mineral just beneath this crust.',
    'I cleared the loose fines—there is a small find waiting right here!',
  ],
  storm_warning: [
    '*ears twitch* Barometer tanking! Dust front hits in 3 seconds—head for cover!',
    'Mrrow! High-altitude iron dust wall inbound in 3 seconds—shelter by a wreck or the ship!',
    '*flick!* Charged sand static rising fast! Storm arrival in 3 seconds!',
  ],
  dust_devil_warning: [
    '*ears flatten!* Thermal dust devil spinning right ahead—keep your visor clear!',
    'Mrr-hiss! Convective vortex nearby—careful with that electrostatic swirl!',
    'Watch the whirlpool of fines just ahead! Martian dust devils pack serious static.',
  ],
  night_nerves: [
    '*shiver* Minus ninety Celsius out here away from the ship... staying right at your boots.',
    'The ship beacon feels awful far in the dark... keep your headlamp sweeping.',
    '*soft whine* Long shadows on the basalt tonight. Glad I am sticking close.',
    'CO₂ frost is crunching under my paws out here—stick together till sunrise!',
  ],
  pet_calm_night: [
    'Purrrr... warm suit gloves beat Martian midnight. Okay, whiskers steady—let us keep moving!',
    '*happy trill* Telemetry calmed! Nothing out here in the dark can rattle us together.',
    'Mrrp~ Needed that chin rub out in the frost. Right beside you, Commander!',
  ],
  pet_regular: [
    'Purrrrr... *meow*! Morale Overdrive engaged (+15% Speed)!',
    '*trill!* Hydraulic purr nominal! (+15% Speed boost!)',
    'Mrrrow~ Best crewmate on the Red Planet! (+15% Speed!)',
  ],
  fetch_start: [
    'On it! Watch these titanium paws fly!',
    '*sprint chirp!* Bounding out to grab that specimen for you!',
    'Target locked—fetching it right back to your suit!',
  ],
  fetch_done: [
    'Special delivery! Logged straight into your satchel—purr-fect retrieval!',
    'Brought it back dust-free! Telemetry synced and counted.',
    'Special Martian courier service complete! Check your field count.',
  ],
};

/**
 * Selects a variant from NOVA's line bank while avoiding repeating the exact
 * previous index for that category whenever multiple lines exist.
 */
export function pickNovaLine(
  category: NovaLineCategory,
  lastUsedByCategory: Record<string, number>,
  seedHint = 0,
): string {
  const pool = NOVA_LINES[category];
  if (!pool || pool.length === 0) return '';
  if (pool.length === 1) {
    lastUsedByCategory[category] = 0;
    return pool[0];
  }
  const prev = lastUsedByCategory[category];
  let idx = Math.abs(Math.floor(seedHint)) % pool.length;
  if (idx === prev) {
    idx = (prev + 1) % pool.length;
  }
  lastUsedByCategory[category] = idx;
  return pool[idx];
}
