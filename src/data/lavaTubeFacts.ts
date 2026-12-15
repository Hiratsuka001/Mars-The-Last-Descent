/** Real-science lines NOVA shares on entering a lava tube (one per visit, cycling). */
export const LAVA_TUBE_FACTS: readonly string[] = [
  'Lava tubes form when the top of a lava flow cools into a hard roof while molten rock keeps flowing underneath, then drains away and leaves a tunnel.',
  "In 2007 the Mars Odyssey orbiter's THEMIS camera spotted seven dark pits on the volcano Arsia Mons, thought to be skylights into caves.",
  'A skylight is a hole where part of a lava tube roof has collapsed, letting sunlight reach the cave floor.',
  "Mars has about 38% of Earth's gravity, so its lava tubes could be much wider than the ones we know on Earth.",
  'A few metres of rock overhead would shield explorers from radiation and micrometeorites, which is why lava tubes are studied as possible shelters.',
  'Caves keep a steady temperature, so ice can last in cold pockets, as it does in the ice caves of Lava Beds National Monument in California.',
  'ESA has trained astronauts and tested exploration gear in lava tubes on Lanzarote in the Canary Islands.',
];

/** One rare find per tube. */
export const LAVA_TUBE_RARE_FINDS: readonly { name: string; fact: string }[] = [
  {
    name: 'Lavacicle',
    fact: 'Lavacicles are drips of re-melted rock that hardened on a lava tube ceiling, like stone icicles.',
  },
  {
    name: 'Gypsum crystals',
    fact: 'Gypsum is a mineral that forms when water evaporates; orbiters have mapped gypsum-rich dunes near the north pole of Mars.',
  },
  {
    name: 'Opal vein',
    fact: 'Opal is silica that holds water inside its structure; orbiters have found opal-bearing deposits around Valles Marineris.',
  },
];
