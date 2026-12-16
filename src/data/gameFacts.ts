export const GAME_CONSTANTS = {
  TILE_PX: 16,
  WALK_SPEED: 75,
  SPRINT_MULT: 1.6,
  BIOME_SPEED: { rocky: 1, grassland: 1, desert: 0.92, snow: 0.88 },
  SPRINT: { MAX: 100, MIN_TO_START: 5, REGEN_PER_S: 20, DRAIN_PER_S: [28, 20, 14] as const },
  SONAR: {
    COOLDOWN_S: 5.0,
    RADIUS_PX: [280, 350, 420] as const,
    MINIMAP_REVEAL_TILES: [18, 22, 26] as const,
    PING_REVEAL_BONUS_TILES: 8,
  },
  PET: { RANGE_PX: 45, DURATION_S: 6.0, SPEED_MULT: 1.15 },
  NOVA: {
    BOND_MAX: 100,
    TIERS: [25, 50, 80] as const,
    TIER_DIG: 25,
    TIER_WARN: 50,
    TIER_FETCH: 80,
    PET_BOND_GAIN: 4,
    PET_BOND_CAP_PER_MIN: 12,
    EXPLORE_BOND_PER_S: 0.08,
    EXPLORE_NEAR_PX: 72,
    QUEST_BOND_GAIN: 6,
    IDLE_SIT_DELAY_S: 5.0,
    EAR_PERK_DURATION_S: 1.4,
    EAR_FLICK_DURATION_S: 1.6,
    REACTION_TROT_DURATION_S: 1.5,
    DIG_INTERVAL_S: 28,
    DIG_RETRY_S: 10,
    DIG_RADIUS_PX: 6 * 16,
    DIG_CANCEL_PLAYER_DIST_PX: 10 * 16,
    DIG_CANCEL_NOVA_DIST_PX: 110,
    SIT_MAX_DIST_PX: 32,
    DIG_DURATION_S: 2.0,
    STORM_WARN_LEAD_S: 3.0,
    DUST_DEVIL_WARN_RADIUS_PX: 7 * 16,
    DUST_DEVIL_WARN_COOLDOWN_S: 35,
    NIGHT_FAR_FROM_SHIP_PX: 8 * 16,
    NIGHT_FOLLOW_REST_GAP_PX: 14,
    NIGHT_NERVE_INTERVAL_S: 45,
    FETCH_MIN_DIST_PX: 8 * 16,
    FETCH_MAX_DIST_PX: 15 * 16,
    FETCH_COOLDOWN_S: 22,
    FETCH_RUN_SPEED: 145,
  },
  SOL: { REAL_SECONDS: 180, NIGHT_AFTER: 0.75, NIGHT_BEFORE: 0.22, START: 0.35 },
  UPGRADE_COST: { jetpack: [3, 6], scan: [4, 8], minimap: [5, 10], o2Tank: [4, 9] } as const,
  OXYGEN: {
    BASE_MAX: 100,
    BASE_DRAIN_PER_S: 100 / 240,
    SPRINT_MULT: 2.0,
    STORM_MULT: 1.5,
    NIGHT_MULT: 1.2,
    SHIP_REFILL_TIME_S: 2.0,
    ROVER_REFILL_PER_S: 8.0,
    SUPPLY_DROP_REFILL: 50,
    CAPACITY_MULT_BY_LEVEL: [1.0, 1.35, 1.7] as const,
    WARN_THRESHOLD_RATIO: 0.3,
    CRITICAL_THRESHOLD_RATIO: 0.15,
    ALARM_INTERVAL_S: 1.8,
    RESPAWN_FADE_DURATION_S: 1.5,
  },
  WEATHER_STATION: {
    /** One station per entry, at roughly this distance from the ship (tiles). */
    DISTANCES_TILES: [22, 34, 46, 60, 76, 94] as const,
    SEARCH_RADIUS_TILES: 8,
    MIN_SPACING_TILES: 16,
    INTERACT_RADIUS_PX: 28,
    /** Repair puzzle: lock the sweeping needle in the band this many times. */
    HITS_REQUIRED: 3,
    SWEEP_TIME_S: 1.1,
    ZONE_WIDTH: 0.18,
    ZONE_WIDEN_ON_MISS: 0.04,
    ZONE_MAX_WIDTH: 0.34,
    LOCK_FLASH_S: 0.35,
    REPAIR_RP: 1,
    /** Seconds ahead the network sees the next storm with 1, 2, 3+ stations repaired. */
    FORECAST_HORIZON_S: [45, 90, Infinity] as const,
    /** Keep finds, fragments and outposts this far from stations (tiles). */
    CLEARANCE_TILES: 3,
  },
  OUTPOST: {
    /** RP deposit for the 1st, 2nd and 3rd outpost. */
    COSTS: [3, 5, 8] as const,
    /** Share of the deposit returned on pack-up (rounded down), so moving one always costs something. */
    REFUND_RATIO: 0.5,
    MAX: 3,
    MIN_SHIP_DIST_TILES: 20,
    MIN_OUTPOST_DIST_TILES: 18,
    /** Standing this close refills O2, shelters from storms and banks finds. */
    SHELTER_PX: 40,
    /** [B] within this distance packs the outpost up. */
    PACK_RADIUS_PX: 30,
    /** Seconds to refill an empty tank at an outpost (the ship takes OXYGEN.SHIP_REFILL_TIME_S). */
    REFILL_TIME_S: 10,
    /** Seconds the explorer has to press [B] again to confirm. */
    CONFIRM_WINDOW_S: 4,
  },
  CAIRN: {
    /** Stone waypoint markers the explorer stacks with [C]; free, but only this many at once. */
    MAX: 8,
    /** No two cairns closer than this (tiles). */
    MIN_SPACING_TILES: 6,
    /** The ship is already a landmark: no cairns right beside it (tiles). */
    MIN_SHIP_DIST_TILES: 6,
    /** [C] within this distance knocks your cairn down instead. */
    REMOVE_RADIUS_PX: 24,
  },
  VISTA: {
    /** Scenic photo spots, one per entry at roughly this distance from the ship (tiles). */
    DISTANCES_TILES: [28, 42, 58, 74, 90] as const,
    SEARCH_RADIUS_TILES: 8,
    MIN_SPACING_TILES: 16,
    INTERACT_RADIUS_PX: 28,
    PHOTO_RP: 1,
    /** Keep finds, fragments, outposts and cairns this far from vistas (tiles). */
    CLEARANCE_TILES: 3,
  },
  TIME_TRIAL: {
    /** One looped rover course per entry: centre distance from the ship and loop radius (tiles). */
    CENTER_DIST_TILES: [24, 38, 52] as const,
    LOOP_RADIUS_TILES: [7, 9, 11] as const,
    /** Checkpoint gates between the start/finish gate and the return to it. */
    CHECKPOINTS: 5,
    /** Driving within this distance of a gate's centre counts as passing it. */
    GATE_RADIUS_PX: 26,
    /** Courses are given up (no reward) after this long. */
    MAX_RUN_S: 120,
    /** Par time = course length / this speed (half the LRV top speed of 158 px/s). */
    PAR_SPEED_PX_S: 79,
    /** Paid once per course: the first finish, and the first time under par. */
    FINISH_RP: 2,
    PAR_RP: 1,
    /** Keep finds, fragments, outposts and cairns this far from gates (tiles). */
    CLEARANCE_TILES: 2,
  },
  BOUNTY: {
    /** Offers on the Ship Terminal board (refreshed every sol) and how many can be active. */
    OFFERS: 3,
    MAX_ACTIVE: 2,
  },
  SKY: {
    /** Chance each sol (after the first) of each twist; the rest are ordinary sols. */
    CALM_CHANCE: 0.2,
    BRIGHT_CHANCE: 0.2,
    CLEAR_CHANCE: 0.2,
    /** A Phobos transit happens on every clear sol and on this share of other sols. */
    TRANSIT_CHANCE: 0.25,
    /** Real transits last about half a minute. */
    TRANSIT_DURATION_S: 25,
    TRANSIT_PHOTO_RP: 2,
    /** Time of day (sol fraction) of the blue sunset, when vista photos pay a bonus. */
    BLUE_HOUR_START: 0.66,
    BLUE_HOUR_END: 0.74,
    BLUE_HOUR_BONUS_RP: 1,
    CLEAR_SOL_VISTA_BONUS_RP: 1,
    /** Parked rover solar charging on a bright sol. */
    BRIGHT_RECHARGE_MULT: 2,
    /** On a calm sol a due storm is put off in steps of this many seconds until the sol ends. */
    CALM_STORM_DELAY_S: 20,
  },
  DUST_DEVIL: {
    MAX_NORMAL: 1,
    MAX_BRIGHT: 3,
    SPAWN_MIN_S: 20,
    SPAWN_RANGE_S: 25,
    LIFE_MIN_S: 40,
    LIFE_RANGE_S: 30,
    SPEED_MIN_PX_S: 16,
    SPEED_MAX_PX_S: 30,
    SPAWN_DIST_MIN_TILES: 9,
    SPAWN_DIST_MAX_TILES: 16,
    /** Daytime window (sol fraction) when the ground is hot enough for dust devils. */
    DAY_START: 0.3,
    DAY_END: 0.62,
    HIT_RADIUS_PX: 18,
    /** Battery the rover gets back when a dust devil blows its solar panels clean. */
    ROVER_CHARGE: 30,
  },
  LAVA_TUBE: {
    /** Cave entrances, one per entry at roughly this distance from the ship (tiles). */
    DISTANCES_TILES: [34, 56, 80] as const,
    SEARCH_RADIUS_TILES: 10,
    MIN_SPACING_TILES: 18,
    /** Keep finds, samples and other sites this far from an entrance (tiles). */
    CLEARANCE_TILES: 3,
    ENTER_RADIUS_PX: 22,
    /** Inside: reach for the exit ladder, ice and the rare find (px). */
    INTERACT_RADIUS_PX: 18,
    ICE_RP: 1,
    RARE_RP: 3,
  },
  METEOR_SHOWER: {
    /** Seconds of unblocked play before the first shower may start (then it waits for night). */
    FIRST_DELAY_S: 300,
    INTERVAL_S: 320,
    WARNING_S: 8,
    FALL_S: 9,
    /** Fragments per shower (each is a normal meteorite find; night bonus applies). */
    IMPACTS: 3,
    /** Mostly off-screen (half a screen is ~14 tiles): follow NOVA's direction and the map dot. */
    MIN_DIST_TILES: 14,
    MAX_DIST_TILES: 32,
    /** If too few sites fit (water, rock fields, map edge), the search widens by this much once. */
    WIDEN_DIST_TILES: 10,
    MIN_SPACING_TILES: 8,
    SHIP_CLEARANCE_TILES: 6,
    /** Seconds before wind-blown dust buries a fresh fragment. */
    FRAGMENT_LIFETIME_S: 40,
    /** Landings closer than this shake the camera and rumble. */
    FELT_RADIUS_PX: 260,
    MAX_SKY_STREAKS: 6,
  },
  FIELD_SITES: {
    /**
     * Chance a chunk holds one buried O2 cache (~1 every 5 chunks). Balanced so that
     * pinging constantly while exploring new ground finds well under the suit drain
     * (~0.4 O2/s): caches stretch a trip, they don't replace the ship.
     */
    O2_CACHE_CHANCE: 0.2,
    O2_CACHE_PLACE_ATTEMPTS: 8,
    O2_CACHE_REFILL: 20,
    /** Sonar picks up buried canisters at shorter range than the visible ping (10 tiles). */
    O2_CACHE_DETECT_RADIUS_PX: 160,
    O2_CACHE_INTERACT_RADIUS_PX: 26,
    /** Minor-find progress ticks a cache gives (so it still matters in relaxed mode). */
    O2_CACHE_PROGRESS_TICKS: 1,
    /** Chance a chunk holds one drone survey beacon (~1 every 3 chunks). */
    SURVEY_CHANCE: 0.35,
    /** A survey host must have a walkable tile within this many tiles (well inside the base drone tether). */
    SURVEY_MAX_REACH_TILES: 4,
    /** Beacons prefer hosts with every tile this close also blocked, so the drone must fly out. */
    SURVEY_MIN_GAP_TILES: 1,
    SURVEY_SCAN_RADIUS_PX: 22,
    SURVEY_SCAN_TIME_S: 1.5,
    SURVEY_RP: 1,
    /** Walking this close to a beacon shows the "launch the drone" hint. */
    SURVEY_FOOT_HINT_RADIUS_PX: 48,
  },
  RP: { LANDMARK: 1, DEPTH_SOUNDER: 3, BONUS_3_STAR: 1, MOON_CARRYOVER_CAP: 4 },
  MINOR_FINDS: {
    ATTEMPTS_PER_CHUNK: 6,
    PER_RP: 4,
    NIGHT_BONUS_TICKS: 2,
    INTERACT_RADIUS_PX: 26,
  },
  SUPPLY_DROP: {
    FIRST_DELAY_S: 90,
    INTERVAL_S: 165,
    MIN_DIST_TILES: 25,
    MAX_DIST_TILES: 50,
    DURATION_S: 75,
    RP_REWARD: 2,
    BOOST_DURATION_S: 25,
    BOOST_SPEED_MULT: 1.25,
    INTERACT_RADIUS_PX: 34,
  },
  DUST_STORM: {
    FIRST_DELAY_S: 120,
    INTERVAL_S: 170,
    WARNING_DURATION_S: 12,
    ACTIVE_DURATION_S: 38,
    SLOW_MULT: 0.78,
    SHIP_SHELTER_PX: 72,
    WRECK_SHELTER_PX: 52,
  },
  CALIBRATION: {
    gimbal: { target: 0, tolerance: 2, start: 12 },
    powerBusHz: { min: 58, max: 62, target: 60, start: 30 },
    gyroTrim: { target: 0, tolerance: 1, start: -15 },
  },
  MOON: { HOP_MULT: 1.4, HOP_AIRTIME_S: 0.8, HOP_COOLDOWN_S: 0.4 },
  PARTS_REQUIRED: 8,
} as const;

export interface MinigameHowto {
  goal: string;
  controls: string;
  realHistory: string;
}

export const MINIGAME_HOWTO: Record<string, MinigameHowto> = {
  eq_sojourner: {
    goal: 'Program a command sequence and run it to reach the rock "Yogi".',
    controls: 'forward [W/Up/Space], turn left [A/Left], turn right [D/Right], undo [Backspace/Z], then run the sequence.',
    realHistory: 'Real: first wheeled rover on Mars (Pathfinder & Sojourner, 1997, Ares Vallis).',
  },
  eq_opportunity: {
    goal: 'Abrade the sulfate outcrop and zap the hematite "blueberries".',
    controls: 'Interactive outcrop abrasion and zap controls on screen.',
    realHistory: 'Real: confirmed past standing and ground water; ran 14 years (Opportunity, 2004-2018, Meridiani Planum).',
  },
  eq_insight: {
    goal: 'Tune out wind vibration on the seismometer.',
    controls: 'Adjust frequency tuning with [A/D] or Left/Right arrow keys.',
    realHistory: 'Real: found a liquid core, measured over 1,300 marsquakes (InSight, 2018-2022, Elysium Planitia).',
  },
  eq_spirit: {
    goal: 'Counter-steer the locked, dragged wheel to stay on the silica vein.',
    controls: 'Counter-steer with [A/D].',
    realHistory: 'Real: found silica-rich deposits pointing to hot-spring/steam environments before getting stuck in sand (Spirit, 2004-2010, Gusev Crater).',
  },
  eq_deep_space_dish: {
    goal: 'Move the mirror to bounce 5 blue beams into the feed horn; dodge red solar flares.',
    controls: 'Move mirror with [A/D], arrows, or drag/tap.',
    realHistory: 'Real: 70 m-class dishes link craft to Earth. Active, on Earth (Deep Space Network, 1963-present).',
  },
  eq_phoenix: {
    goal: 'Dig down to the subsurface ice, then bag chunks before they sublimate.',
    controls: 'Dig down [S/Down], rise slower [W/Up], move sideways [A/D], bag ice with [Space/E].',
    realHistory: 'Real: directly saw subsurface water ice (Phoenix, 2008, Vastitas Borealis).',
  },
  eq_lrv_buggy: {
    goal: 'Drive the buggy across lunar craters and collect 4 sample crates.',
    controls: 'Throttle [W/Up], steer left/right, jump craters [Space/Shift].',
    realHistory: 'Real: extended astronaut range from about 1 km to over 7 km (Apollo LRV, 1971-1972, Taurus-Littrow). It is on the Moon.',
  },
  eq_surveyor: {
    goal: 'Catch floating samples with the hopper and build combos.',
    controls: 'Move hopper [A/D], launch/jump [Space/Up/W].',
    realHistory: 'Real: the only robotic craft on another world visited by humans (Surveyor 3, 1967-1969, Oceanus Procellarum; visited by Apollo 12). It is on the Moon.',
  },
};
