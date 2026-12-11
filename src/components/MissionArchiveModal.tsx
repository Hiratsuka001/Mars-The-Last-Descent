import React, { useState } from 'react';
import { MISSIONS_DATA, MissionDiscovery } from '../data/missions';
import { SCIENCE_SAMPLES, getSampleResearchPoints } from '../data/samples';
import { MINOR_FIND_LIST, type MinorFindCategory } from '../data/minorFinds';
import {
  ALL_MINOR_ANALYSIS_CATEGORIES,
  ALL_SAMPLE_ANALYSIS_IDS,
  canAnalyseMinorCategory,
  canAnalyseSample,
  isMinorCategoryCollectedForAnalysis,
  MINOR_CATEGORY_ANALYSES,
  SAMPLE_ANALYSES,
} from '../data/rockAnalysis';
import { STORY_SPOT_LIST } from '../data/storySpots';
import { MYSTERY_SITE_DEFINITION } from '../data/mysterySignal';
import { ORDERED_LOGS, LogEntry } from '../data/logs';
import { atlas } from '../render/atlas';
import { sound } from '../systems/audio';
import { X, Award, ExternalLink, Cpu, Compass, Sparkles, CheckCircle2, ChevronDown, ChevronUp, Lock, Microscope, Radio, Moon, Heart, Gauge, FlaskConical } from 'lucide-react';
import { MOON_RELICS, MOON_SECRETS, MOON_MONUMENTS, MOON_ROCKS, MOON_SEISMIC_THUMPER } from '../data/moonMap';
import { DID_YOU_KNOW } from '../data/didYouKnow';
import { getSavedProgress, type PlayerUpgrades } from '../systems/saveManager';
import { getUpgradeLevel } from '../data/upgrades';
import { useModalA11y } from '../systems/useModalA11y';
import { NovaAvatar } from './NovaAvatar';

export interface CodexEntry {
  id: string;
  name: string;
  agencyYear: string;
  spriteKey: string;
  headlineFact: string;
  bullets: string[];
}

export const MARS_CODEX_ENTRIES: CodexEntry[] = [
  {
    id: 'eq_sojourner',
    name: 'Sojourner Microrover',
    agencyYear: 'NASA / JPL · 1997',
    spriteKey: 'wreck_sojourner',
    headlineFact: 'First wheeled rover on Mars, proving extraterrestrial mobility across Ares Vallis with a 6-wheel rocker-bogie chassis.',
    bullets: [
      'Operated 83 Martian days (12x beyond designed 7-day lifespan).',
      'Autonomous hazard sensors detected rocks and prevented rollovers.',
      'Alpha Proton X-ray Spectrometer measured volcanic rock compositions.',
    ],
  },
  {
    id: 'eq_opportunity',
    name: 'Opportunity Rover (MER-B)',
    agencyYear: 'NASA / JPL · 2004',
    spriteKey: 'wreck_opportunity',
    headlineFact: 'Discovered hematite spherules and sedimentary sulfate ripples in Meridiani Planum, definitively confirming ancient Martian standing liquid water.',
    bullets: [
      'Explored Mars for 14 years and drove over 45 kilometers.',
      'Surfaced evidence of acidic lakes and flowing groundwater.',
      'Endured dust storms via periodic wind-cleaning of solar panels.',
    ],
  },
  {
    id: 'eq_insight',
    name: 'InSight Geophysical Station',
    agencyYear: 'NASA / CNES · 2018',
    spriteKey: 'wreck_insight',
    headlineFact: 'Probed the deep Martian interior with a dome-shielded seismometer, confirming a liquid iron-nickel core and recording 1,300+ marsquakes.',
    bullets: [
      'Wind & Thermal Shield isolated sensors down to picometer vibrations.',
      'Mapped crust thickness between 24 km and 72 km.',
      'Measured core radius at approximately 1,830 kilometers.',
    ],
  },
  {
    id: 'eq_spirit',
    name: 'Spirit Rover (MER-A)',
    agencyYear: 'NASA / JPL · 2004',
    spriteKey: 'wreck_spirit',
    headlineFact: 'Uncovered 90% pure silica deposits at Gusev Crater, proving ancient volcanic hot springs once bubbled on early Mars.',
    bullets: [
      'Stalled front wheel churned up bright white subsurface silica.',
      'Explored Columbia Hills and survived severe Martian winters.',
      'Operated for over 2,200 sols—more than 24x design expectations.',
    ],
  },
  {
    id: 'eq_deep_space_dish',
    name: 'Deep Space Relay Array',
    agencyYear: 'NASA / JPL · 1963–Present',
    spriteKey: 'wreck_deep_space_dish',
    headlineFact: 'Global parabolic antenna network providing uninterrupted microwave telemetry, high-bandwidth data transmission, and navigation to deep-space probes.',
    bullets: [
      'Features 70-meter dishes stationed 120° apart worldwide.',
      'Maintains contact with probes billions of kilometers from Earth.',
      'Critical communication bridge for all Mars orbiters and rovers.',
    ],
  },
  {
    id: 'eq_phoenix',
    name: 'Phoenix Polar Ice Lander',
    agencyYear: 'NASA / Univ of Arizona · 2008',
    spriteKey: 'wreck_phoenix',
    headlineFact: 'Dug trenches into northern arctic permafrost, directly exposing and imaging subsurface water ice sublimating in sunlight.',
    bullets: [
      'Robotic scoop arm excavated bright white pure water ice slabs.',
      'Detected perchlorate salts that lower water freezing point.',
      'Observed snow falling from Martian cirrus clouds via lidar.',
    ],
  },
  {
    id: 'eq_lrv_buggy',
    name: 'Apollo Lunar Roving Vehicle',
    agencyYear: 'NASA / Boeing · 1971–1972',
    spriteKey: 'wreck_lrv_buggy',
    headlineFact: 'Electric 4-wheel rover with woven piano-wire mesh wheels that expanded astronaut surface exploration traverse radius from 1 km to 7 km.',
    bullets: [
      'Driven across Apollo 15, 16, and 17 rilles and mountains.',
      'Woven zinc-coated steel mesh prevented vacuum blowouts.',
      'Carried 490 kg of astronauts, equipment, and geological samples.',
    ],
  },
  {
    id: 'eq_surveyor',
    name: 'Surveyor 3 Lunar Lander',
    agencyYear: 'NASA / JPL · 1967',
    spriteKey: 'wreck_surveyor',
    headlineFact: 'First robotic probe visited by humans on another world when Apollo 12 astronauts walked to it and retrieved its camera.',
    bullets: [
      'Proved lunar soil was firm enough for astronaut landers.',
      'Robotic scoop dug trenches televised live back to Earth.',
      'Returned camera helped scientists study long-term space radiation exposure.',
    ],
  },
];

interface MissionArchiveModalProps {
  completedEquipmentIds?: string[];
  unlockedMissionIds?: string[];
  collectedSampleIds?: string[];
  collectedMinorFindsCount?: number;
  collectedMinorFindCategories?: string[];
  analysedSampleIds?: string[];
  analysedMinorFindCategories?: string[];
  upgrades?: PlayerUpgrades;
  discoveredStorySpotKinds?: string[];
  mysterySiteDiscovered?: boolean;
  discoveredLandmarkIds?: string[];
  recoveredLogIds?: string[];
  researchPoints?: number;
  novaBond?: number;
  moonRelicIds?: string[];
  onClose: () => void;
  onAnalyseSample?: (sampleId: string) => void;
  onAnalyseMinorCategory?: (category: MinorFindCategory) => void;
  onSelectDiscovery?: (discovery: MissionDiscovery) => void;
}

export const MissionArchiveModal: React.FC<MissionArchiveModalProps> = ({
  completedEquipmentIds = [],
  unlockedMissionIds = [],
  collectedSampleIds = [],
  collectedMinorFindsCount = 0,
  collectedMinorFindCategories = [],
  analysedSampleIds = [],
  analysedMinorFindCategories = [],
  upgrades = {},
  discoveredStorySpotKinds = [],
  mysterySiteDiscovered = false,
  discoveredLandmarkIds = [],
  recoveredLogIds = [],
  researchPoints = 0,
  novaBond,
  moonRelicIds: propMoonRelicIds,
  onClose,
  onAnalyseSample,
  onAnalyseMinorCategory,
}) => {
  const [activeTab, setActiveTab] = useState<'mars' | 'samples' | 'sites' | 'logs' | 'moon' | 'legacy'>('mars');
  const [selectedMarsId, setSelectedMarsId] = useState<string>(
    completedEquipmentIds[0] || MARS_CODEX_ENTRIES[0].id
  );
  const [isLearnMoreOpen, setIsLearnMoreOpen] = useState<boolean>(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const { dialogRef, titleId } = useModalA11y({ onClose });

  const toggleCardExpanded = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const effectiveMoonRelicIds = propMoonRelicIds ?? getSavedProgress().moonChapter?.relicIds ?? [];
  const unlockedMoonCount = effectiveMoonRelicIds.length;
  const effectiveMoonSecretIds = getSavedProgress().moonChapter?.secretIds ?? [];
  const effectiveMoonIceIds = getSavedProgress().moonChapter?.iceScannedIds ?? [];
  const effectiveMoonMonumentIds = getSavedProgress().moonChapter?.monumentIds ?? [];
  const effectiveMoonRockIds = getSavedProgress().moonChapter?.lunarRockIds ?? [];
  const isThumperFired = getSavedProgress().moonChapter?.thumperFired ?? false;
  const hasCosmicCompanion = (getSavedProgress().badges ?? []).includes('Cosmic Companion');
  const hasLunarGrandPrix = (getSavedProgress().badges ?? []).includes('Lunar Grand Prix');
  const hasCosmicVanguard = (getSavedProgress().badges ?? []).includes('Cosmic Vanguard');
  const hasSilentSurveyor = (getSavedProgress().badges ?? []).includes('Silent Surveyor');
  const hasSeismicSounder = (getSavedProgress().badges ?? []).includes('Seismic Sounder');
  const hasLunarPetrologist = (getSavedProgress().badges ?? []).includes('Lunar Petrologist');

  // Legacy tab state
  const allLegacyMissions = Object.values(MISSIONS_DATA);
  const [selectedLegacyId, setSelectedLegacyId] = useState<string>(
    unlockedMissionIds[0] || allLegacyMissions[0].id
  );

  const unlockedCount = completedEquipmentIds.length;
  const samplesCount = collectedSampleIds.length;
  const unlockedLogsCount = ORDERED_LOGS.filter(
    (log) =>
      recoveredLogIds.includes(log.id) ||
      recoveredLogIds.includes(log.wreckId) ||
      recoveredLogIds.includes(log.partId)
  ).length;
  const activeMarsEntry = MARS_CODEX_ENTRIES.find((e) => e.id === selectedMarsId) || MARS_CODEX_ENTRIES[0];
  const isMarsUnlocked = completedEquipmentIds.includes(activeMarsEntry.id);

  const activeLegacyMission = MISSIONS_DATA[selectedLegacyId] || allLegacyMissions[0];
  const isLegacyUnlocked = unlockedMissionIds.includes(activeLegacyMission.id);

  return (
    <div
      data-testid="codex-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 select-none cursor-pointer"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-4xl bg-slate-950 border border-cyan-500/40 rounded-2xl shadow-[0_16px_60px_rgba(0,0,0,0.8)] overflow-hidden text-slate-200 flex flex-col max-h-[92vh] cursor-default focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-semibold">
                PLANETARY EXPLORATION CODEX
              </div>
              <h3 id={titleId} className="text-base font-semibold text-white font-display">
                Field Discoveries & Machine Lore
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
            {typeof novaBond === 'number' && (
              <div
                data-testid="codex-nova-bond"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs font-mono text-rose-200 font-bold"
                title="NOVA Bond unlocks Sniff & Dig (25), Hazard Alerts (50), and Fetch (80)"
              >
                <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/70" />
                <span>NOVA {Math.round(novaBond)}/100</span>
              </div>
            )}
            <div
              data-testid="landmarks-codex-counter"
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-950/60 border border-indigo-500/40 text-xs font-mono text-indigo-300 font-bold"
            >
              <span>Landmarks {discoveredLandmarkIds.length}/5</span>
            </div>
            <div
              data-testid="codex-research-points"
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs font-mono text-amber-300 font-bold"
            >
              <span>{researchPoints} RP</span>
            </div>
            <button
              data-testid="codex-close-btn"
              aria-label="Close Mission Codex"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center border-b border-slate-800/80 bg-slate-950 px-4 pt-2 gap-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('mars');
            }}
            data-testid="mars-relics-tab-btn"
            className={`px-4 py-2 rounded-t-xl text-xs font-mono font-bold transition-all cursor-pointer border-t border-x ${
              activeTab === 'mars'
                ? 'bg-slate-900 text-cyan-300 border-cyan-500/40 shadow-sm'
                : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            Mars Surface Relics ({unlockedCount}/8)
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('samples');
            }}
            data-testid="specimen-book-tab-btn"
            className={`px-4 py-2 rounded-t-xl text-xs font-mono font-bold transition-all cursor-pointer border-t border-x flex items-center gap-1.5 ${
              activeTab === 'samples'
                ? 'bg-slate-900 text-cyan-300 border-cyan-500/40 shadow-sm'
                : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Microscope className="w-3.5 h-3.5 text-cyan-400" />
            <span>Specimen Book ({collectedSampleIds.length}/18)</span>
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('sites');
            }}
            data-testid="field-sites-tab-btn"
            className={`px-4 py-2 rounded-t-xl text-xs font-mono font-bold transition-all cursor-pointer border-t border-x flex items-center gap-1.5 shrink-0 ${
              activeTab === 'sites'
                ? 'bg-slate-900 text-amber-300 border-amber-500/40 shadow-sm'
                : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>Field Sites ({discoveredStorySpotKinds.length}/{STORY_SPOT_LIST.length})</span>
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('logs');
            }}
            data-testid="logs-tab-btn"
            className={`px-4 py-2 rounded-t-xl text-xs font-mono font-bold transition-all cursor-pointer border-t border-x flex items-center gap-1.5 ${
              activeTab === 'logs'
                ? 'bg-slate-900 text-cyan-300 border-cyan-500/40 shadow-sm'
                : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            <span>Logs ({unlockedLogsCount}/8)</span>
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('moon');
            }}
            data-testid="moon-relics-tab-btn"
            className={`px-4 py-2 rounded-t-xl text-xs font-mono font-bold transition-all cursor-pointer border-t border-x flex items-center gap-1.5 ${
              activeTab === 'moon'
                ? 'bg-slate-900 text-cyan-300 border-cyan-500/40 shadow-sm'
                : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-cyan-400" />
            <span>Moon Relics ({unlockedMoonCount}/3)</span>
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('legacy');
            }}
            data-testid="legacy-archive-tab-btn"
            className={`px-4 py-2 rounded-t-xl text-xs font-mono font-medium transition-all cursor-pointer border-t border-x ${
              activeTab === 'legacy'
                ? 'bg-slate-900 text-cyan-300 border-cyan-500/40 shadow-sm'
                : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            Historical Apollo Archive
          </button>
        </div>

        {/* Tab 1: Mars Open-World Codex */}
        {activeTab === 'mars' && (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
            {/* Left Equipment List */}
            <div className="w-full md:w-72 border-r border-slate-800/80 p-2.5 space-y-1.5 overflow-y-auto bg-slate-950/50 shrink-0">
              {MARS_CODEX_ENTRIES.map((entry) => {
                const isUnlocked = completedEquipmentIds.includes(entry.id);
                const isSelected = selectedMarsId === entry.id;

                return (
                  <button
                    key={entry.id}
                    onClick={() => {
                      sound.playClick();
                      setSelectedMarsId(entry.id);
                      setIsLearnMoreOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/40 text-white shadow-sm'
                        : 'border-slate-800/80 bg-slate-900/20 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {/* Silhouette or Icon */}
                      <div className={`w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 ${
                        !isUnlocked ? 'brightness-0 opacity-30 contrast-200' : ''
                      }`}>
                        {isUnlocked ? (
                          <div className="w-5 h-5 flex items-center justify-center text-xs font-mono text-cyan-300 font-bold">
                            {entry.name.slice(0, 2).toUpperCase()}
                          </div>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-600" />
                        )}
                      </div>

                      <div className="truncate">
                        <div className="text-xs font-semibold truncate text-slate-100">
                          {isUnlocked ? entry.name : '???'}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          {isUnlocked ? entry.agencyYear : 'Signal Uncharted'}
                        </div>
                      </div>
                    </div>

                    {isUnlocked ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[9px] font-mono text-slate-600 shrink-0">LOCKED</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right Entry Inspector */}
            <div className="flex-1 p-5 sm:p-7 overflow-y-auto space-y-4">
              {isMarsUnlocked ? (
                <>
                  <div className="border-b border-slate-800/80 pb-3">
                    <div className="text-xs font-mono text-cyan-400 font-semibold uppercase tracking-wider">
                      {activeMarsEntry.agencyYear}
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold font-display text-white mt-0.5">
                      {activeMarsEntry.name}
                    </h3>
                  </div>

                  {/* Headline Fact (Single sentence, max ~20 words) */}
                  <div className="p-4 rounded-xl bg-slate-900/50 border border-cyan-500/20 text-slate-100 text-sm leading-relaxed">
                    {activeMarsEntry.headlineFact}
                  </div>

                  {/* Collapsible Learn More */}
                  <div className="border border-slate-800 rounded-xl bg-slate-900/30 overflow-hidden">
                    <button
                      onClick={() => setIsLearnMoreOpen((prev) => !prev)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-mono text-cyan-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <span className="font-semibold uppercase tracking-wider">
                        {isLearnMoreOpen ? 'Hide Engineering Notes' : 'Learn More (Engineering Notes)'}
                      </span>
                      {isLearnMoreOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {isLearnMoreOpen && (
                      <div className="px-4 pb-4 pt-1 space-y-2 text-xs text-slate-300 border-t border-slate-800/60 animate-in fade-in duration-200">
                        {activeMarsEntry.bullets.map((bullet, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <span className="text-cyan-400 font-mono mt-0.5">▪</span>
                            <span className="leading-relaxed">{bullet}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center brightness-0 opacity-40">
                    <Lock className="w-8 h-8 text-slate-500" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h4 className="text-base font-semibold text-slate-200 font-display">
                      Signal Undetected
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Traverse the Martian surface and locate this relic to extract its telemetry and unlock its entry.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Specimen Book (Martian Geological & Astrobiological Specimens) */}
        {activeTab === 'samples' && (() => {
          const hasRockAnalyser = getUpgradeLevel(upgrades, 'rockAnalyser') >= 1;
          const totalAnalysedCount =
            ALL_SAMPLE_ANALYSIS_IDS.filter((id) => analysedSampleIds.includes(id)).length +
            ALL_MINOR_ANALYSIS_CATEGORIES.filter((cat) => analysedMinorFindCategories.includes(cat)).length;
          return (
          <div data-testid="specimen-book-tab" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                  Specimen Book · Martian Field Science
                </h4>
                <p className="text-xs text-slate-400">
                  6 unique specimens & 8 minor-find categories.{' '}
                  {hasRockAnalyser
                    ? 'Rock Analyser active — spend RP to assay collected entries for deep Mars science.'
                    : 'Install the Rock Analyser at the Ship Terminal (8 RP) to unlock lab assays.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  data-testid="codex-analysed-count"
                  className="px-3 py-1 rounded-xl bg-violet-950/60 border border-violet-500/40 text-violet-300 font-mono text-xs font-bold shrink-0"
                >
                  Analysed {totalAnalysedCount} / 14
                </div>
                <div
                  data-testid="codex-minor-finds-count"
                  className="px-3 py-1 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold shrink-0"
                >
                  {collectedMinorFindsCount} Minor Finds
                </div>
                <div
                  data-testid="specimen-book-total-gathered"
                  className="px-3 py-1 rounded-xl bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-bold shrink-0"
                >
                  {samplesCount} / 18 Found
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {Object.values(SCIENCE_SAMPLES).map((sample) => {
                const collectedOfType = collectedSampleIds.filter((id) => id.includes(sample.id) || id === sample.id).length;
                const isDiscovered = collectedOfType > 0;
                const rpVal = getSampleResearchPoints(sample.rarity);
                const analysisEntry = SAMPLE_ANALYSES[sample.id];
                const isAnalysed = analysedSampleIds.includes(sample.id);
                const canAnalyse = canAnalyseSample(
                  sample.id,
                  upgrades,
                  researchPoints,
                  collectedSampleIds,
                  analysedSampleIds,
                );

                const rarityColor =
                  sample.rarity === 'exotic'
                    ? 'border-amber-500/50 bg-amber-950/30 text-amber-300'
                    : sample.rarity === 'rare'
                    ? 'border-cyan-500/50 bg-cyan-950/30 text-cyan-300'
                    : 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300';

                return (
                  <div
                    key={sample.id}
                    data-testid={`specimen-card-${sample.id}`}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                      isAnalysed
                        ? 'border-violet-500/50 bg-slate-900/60 shadow-sm'
                        : isDiscovered
                          ? 'border-slate-800 bg-slate-900/40 shadow-sm'
                          : 'border-slate-800/40 bg-slate-950/40 opacity-75'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            data-testid={isDiscovered ? `specimen-sprite-${sample.id}` : `specimen-silhouette-${sample.id}`}
                            className={`w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 ${
                              !isDiscovered ? 'brightness-0 opacity-25 contrast-200' : ''
                            }`}
                          >
                            <canvas
                              ref={(node) => {
                                if (node) {
                                  const c = node.getContext('2d');
                                  if (c) {
                                    c.clearRect(0, 0, 32, 32);
                                    c.imageSmoothingEnabled = false;
                                    atlas.drawSprite(c, sample.spriteKey, 0, 0, 32, 32);
                                  }
                                }
                              }}
                              width={32}
                              height={32}
                              className="w-8 h-8"
                            />
                          </div>
                          <div>
                            <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-semibold">
                              {sample.category === 'fossil' ? 'Mineral' : sample.category}
                            </div>
                            <h5
                              data-testid={`specimen-name-${sample.id}`}
                              className={`text-xs font-bold leading-tight ${isDiscovered ? 'text-white' : 'text-slate-500'}`}
                            >
                              {isDiscovered ? sample.name : 'Unknown Specimen'}
                            </h5>
                          </div>
                        </div>

                        <span
                          data-testid={`specimen-rarity-${sample.id}`}
                          className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider font-bold border ${rarityColor}`}
                        >
                          {sample.rarity} (+{rpVal} RP)
                        </span>
                      </div>

                      {isDiscovered ? (
                        <div className="space-y-2">
                          <p
                            data-testid={`specimen-fact-${sample.id}`}
                            className="text-[11px] text-slate-300 leading-relaxed"
                          >
                            {sample.scienceFact}
                          </p>

                          <div>
                            <button
                              type="button"
                              onClick={() => toggleCardExpanded(sample.id)}
                              className="text-[10px] text-cyan-400 hover:text-cyan-300 font-mono underline cursor-pointer"
                              data-testid={`specimen-toggle-${sample.id}`}
                            >
                              {expandedCards[sample.id] ? 'Hide details' : 'Learn more'}
                            </button>

                            {expandedCards[sample.id] && (
                              <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded border border-slate-800/80">
                                {sample.description}
                              </p>
                            )}
                          </div>

                          {analysisEntry && isAnalysed && (
                            <div
                              data-testid={`specimen-deep-fact-${sample.id}`}
                              className="p-2.5 rounded-lg bg-violet-950/35 border border-violet-500/40 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-violet-300 font-bold uppercase">
                                <span>{analysisEntry.method}</span>
                                <span data-testid={`specimen-analysed-${sample.id}`} className="text-emerald-300">
                                  ANALYSED
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-cyan-300">{analysisEntry.mineralSignature}</div>
                              <p className="text-[11px] text-slate-200 leading-relaxed">{analysisEntry.deepFact}</p>
                            </div>
                          )}

                          {analysisEntry && !isAnalysed && onAnalyseSample && (
                            <div className="pt-1">
                              {hasRockAnalyser ? (
                                <button
                                  type="button"
                                  data-testid={`analyse-sample-${sample.id}`}
                                  disabled={!canAnalyse}
                                  onClick={() => onAnalyseSample(sample.id)}
                                  className={`w-full py-1.5 px-2.5 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center gap-1.5 transition-colors ${
                                    canAnalyse
                                      ? 'bg-violet-500 hover:bg-violet-400 text-slate-950 cursor-pointer shadow-sm'
                                      : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                                  }`}
                                >
                                  <FlaskConical className="w-3 h-3" />
                                  <span>
                                    {canAnalyse
                                      ? `Analyse Specimen (${analysisEntry.costRp} RP)`
                                      : `Need ${analysisEntry.costRp - researchPoints} more RP`}
                                  </span>
                                </button>
                              ) : (
                                <div className="text-[10px] font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-lg px-2.5 py-1.5 text-center">
                                  Rock Analyser required (Ship Terminal · 8 RP)
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="py-4 text-center space-y-1.5">
                          <Lock className="w-5 h-5 text-slate-600 mx-auto" />
                          <p
                            data-testid={`specimen-fact-${sample.id}`}
                            className="text-[11px] text-slate-500 font-mono"
                          >
                            Undiscovered · Survey {sample.preferredBiomes.join(' or ')} to discover and record.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-500">Native: {sample.preferredBiomes.join(', ')}</span>
                      <span
                        data-testid={`specimen-status-${sample.id}`}
                        className={isDiscovered ? 'text-emerald-400 font-bold' : 'text-slate-600'}
                      >
                        {isDiscovered ? 'FOUND' : 'SILHOUETTE'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Minor-Find Category Rock Analyser Lab Assays */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-xs font-bold text-white font-mono uppercase tracking-wider flex items-center gap-1.5">
                    <FlaskConical className="w-3.5 h-3.5 text-violet-400" />
                    <span>Minor-Find Categories · Lab Assays</span>
                  </h5>
                  <p className="text-[11px] text-slate-400">
                    Collect a minor-find category in the field, then analyse it with the Rock Analyser for deeper Mars science.
                  </p>
                </div>
              </div>

              <div data-testid="minor-find-assay-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {MINOR_FIND_LIST.map((mfDef) => {
                  const isCollected = isMinorCategoryCollectedForAnalysis(
                    mfDef.id,
                    collectedMinorFindCategories,
                    collectedMinorFindsCount,
                  );
                  const entry = MINOR_CATEGORY_ANALYSES[mfDef.id];
                  const isAnalysed = analysedMinorFindCategories.includes(mfDef.id);
                  const canAnalyse = canAnalyseMinorCategory(
                    mfDef.id,
                    upgrades,
                    researchPoints,
                    collectedMinorFindCategories,
                    collectedMinorFindsCount,
                    analysedMinorFindCategories,
                  );

                  return (
                    <div
                      key={mfDef.id}
                      data-testid={`minor-category-card-${mfDef.id}`}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                        isAnalysed
                          ? 'border-violet-500/50 bg-slate-900/65'
                          : isCollected
                            ? 'border-slate-800 bg-slate-900/40'
                            : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 ${
                                !isCollected ? 'brightness-0 opacity-25' : ''
                              }`}
                            >
                              <canvas
                                ref={(node) => {
                                  if (node) {
                                    const c = node.getContext('2d');
                                    if (c) {
                                      c.clearRect(0, 0, 24, 24);
                                      c.imageSmoothingEnabled = false;
                                      atlas.drawSprite(c, mfDef.spriteKey, 0, 0, 24, 24);
                                    }
                                  }
                                }}
                                width={24}
                                height={24}
                                className="w-6 h-6"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">
                                {isCollected ? mfDef.shortLabel : 'Uncharted Find'}
                              </div>
                              <div className="text-[9px] font-mono text-slate-400">
                                {mfDef.nightOnly ? 'Night Headlamp' : mfDef.preferredBiomes.join(', ')}
                              </div>
                            </div>
                          </div>
                          {isAnalysed && (
                            <span
                              data-testid={`minor-analysed-${mfDef.id}`}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[8px] font-mono font-bold text-emerald-300 shrink-0"
                            >
                              ANALYSED
                            </span>
                          )}
                        </div>

                        {isCollected ? (
                          isAnalysed ? (
                            <div
                              data-testid={`minor-deep-fact-${mfDef.id}`}
                              className="p-2 rounded-lg bg-violet-950/35 border border-violet-500/40 space-y-1"
                            >
                              <div className="text-[9px] font-mono text-violet-300 font-bold uppercase">
                                {entry.method}
                              </div>
                              <div className="text-[9px] font-mono text-cyan-300">{entry.mineralSignature}</div>
                              <p className="text-[10px] text-slate-200 leading-snug">{entry.deepFact}</p>
                            </div>
                          ) : (
                            <p className="text-[10px] text-slate-300 leading-snug">{mfDef.facts[0]}</p>
                          )
                        ) : (
                          <p className="text-[10px] font-mono text-slate-500">
                            Collect in {mfDef.preferredBiomes.join(' or ')} terrain to unlock assay.
                          </p>
                        )}
                      </div>

                      {isCollected && !isAnalysed && onAnalyseMinorCategory && (
                        hasRockAnalyser ? (
                          <button
                            type="button"
                            data-testid={`analyse-minor-${mfDef.id}`}
                            disabled={!canAnalyse}
                            onClick={() => onAnalyseMinorCategory(mfDef.id)}
                            className={`w-full py-1 px-2 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition-colors ${
                              canAnalyse
                                ? 'bg-violet-500 hover:bg-violet-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                            }`}
                          >
                            <FlaskConical className="w-3 h-3" />
                            <span>
                              {canAnalyse
                                ? `Analyse (${entry.costRp} RP)`
                                : `Need ${entry.costRp - researchPoints} RP`}
                            </span>
                          </button>
                        ) : (
                          <div className="text-[9px] font-mono text-slate-500 text-center">
                            Requires Rock Analyser (8 RP)
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })()}

        {/* Tab 2b: Field Sites (Story Spots & Minor Finds) */}
        {activeTab === 'sites' && (
          <div data-testid="field-sites-tab" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                  Martian Field Sites & Micro-Geology
                </h4>
                <p className="text-xs text-slate-400">
                  8 distinctive Martian terrain micro-scenes. First catalog of each type awards +1 RP.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="px-3 py-1 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                  {collectedMinorFindsCount} Minor Finds
                </div>
                <div
                  data-testid="field-sites-count"
                  className="px-3 py-1 rounded-xl bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-bold"
                >
                  {discoveredStorySpotKinds.length} / {STORY_SPOT_LIST.length} Sites
                </div>
              </div>
            </div>

            <div
              data-testid="mystery-site-codex-card"
              className={`p-4 rounded-xl border transition-all space-y-2 ${
                mysterySiteDiscovered
                  ? 'border-fuchsia-500/50 bg-fuchsia-950/20 shadow-sm'
                  : 'border-slate-800/60 bg-slate-950/40 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono text-fuchsia-300 uppercase tracking-widest font-bold flex items-center gap-1.5">
                    <span>401.5 MHz MYSTERY SIGNAL SOURCE</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[8px]">
                      FICTION
                    </span>
                  </div>
                  <h5 className={`text-xs sm:text-sm font-bold ${mysterySiteDiscovered ? 'text-white' : 'text-slate-400'}`}>
                    {mysterySiteDiscovered ? MYSTERY_SITE_DEFINITION.name : 'Unverified 401.5 MHz Repeating Carrier'}
                  </h5>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase font-bold border ${
                    mysterySiteDiscovered
                      ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                      : 'border-fuchsia-500/40 bg-fuchsia-950/30 text-fuchsia-300'
                  }`}
                >
                  {mysterySiteDiscovered ? 'DECODED (+6 RP)' : 'LOCKED AT 6 WRECKS'}
                </span>
              </div>
              {mysterySiteDiscovered ? (
                <div className="space-y-1.5 text-[11px] text-slate-200 leading-relaxed">
                  <p>{MYSTERY_SITE_DEFINITION.discoverySummary}</p>
                  <p className="text-cyan-200/90 border-t border-slate-800/80 pt-1.5">
                    <span className="font-mono font-bold text-cyan-300">REAL MARS SCIENCE: </span>
                    {MYSTERY_SITE_DEFINITION.scienceFact}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 font-mono">
                  Salvage 6 of 8 wrecks to triangulate the faint 401.5 MHz transponder beyond the outer wreck ring.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {STORY_SPOT_LIST.map((spot) => {
                const isDiscovered = discoveredStorySpotKinds.includes(spot.id);
                return (
                  <div
                    key={spot.id}
                    data-testid={`story-spot-card-${spot.id}`}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                      isDiscovered
                        ? 'border-amber-500/30 bg-slate-900/50 shadow-sm'
                        : 'border-slate-800/50 bg-slate-950/40 opacity-75'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-mono text-amber-400 uppercase tracking-widest font-semibold">
                            {spot.category}
                          </div>
                          <h5 className={`text-xs font-bold leading-tight ${isDiscovered ? 'text-white' : 'text-slate-500'}`}>
                            {isDiscovered ? spot.name : 'Uncharted Field Site'}
                          </h5>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase font-bold border ${
                            isDiscovered
                              ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                              : 'border-slate-700 bg-slate-900/60 text-slate-500'
                          }`}
                        >
                          {isDiscovered ? 'CATALOGED' : 'LOCKED'}
                        </span>
                      </div>

                      {isDiscovered ? (
                        <p className="text-[11px] text-slate-300 leading-relaxed">{spot.scienceFact}</p>
                      ) : (
                        <p className="text-[11px] text-slate-500 font-mono py-2">
                          Survey {spot.preferredBiomes.join(' or ')} terrain to observe this feature.
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-500">Biomes: {spot.preferredBiomes.join(', ')}</span>
                      <span className={isDiscovered ? 'text-emerald-400 font-bold' : 'text-slate-600'}>
                        {isDiscovered ? '+1 RP RECORDED' : 'UNDISCOVERED'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Story Memory Logs (FICTION) */}
        {activeTab === 'logs' && (
          <div data-testid="codex-logs-tab-content" className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
              <div>
                <div className="text-xs font-mono text-cyan-400 font-semibold uppercase tracking-wider flex items-center gap-2">
                  <span>Telemetric Memory Fragments</span>
                  <span
                    data-testid="fiction-tag"
                    className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase"
                  >
                    FICTION
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Nova wrote these notes on old probes while you recovered from the crash.
                </p>
              </div>
              <div className="text-xs font-mono text-cyan-300 bg-cyan-950/40 border border-cyan-500/30 px-3 py-1 rounded-xl">
                Decrypted: {unlockedLogsCount} / 8
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ORDERED_LOGS.map((log) => {
                const isUnlocked =
                  recoveredLogIds.includes(log.id) ||
                  recoveredLogIds.includes(log.wreckId) ||
                  recoveredLogIds.includes(log.partId);

                return (
                  <div
                    key={log.id}
                    data-testid={`codex-log-entry-${log.order}`}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isUnlocked
                        ? 'bg-slate-900/60 border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.08)]'
                        : 'bg-slate-950/40 border-slate-800/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono mb-2">
                      <div className="flex items-center gap-2">
                        <span className={isUnlocked ? 'text-cyan-400 font-bold' : 'text-slate-500'}>
                          Log #{log.order}: {log.probeName}
                        </span>
                        {isUnlocked && (
                          <span
                            data-testid="fiction-tag"
                            className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase"
                          >
                            FICTION
                          </span>
                        )}
                      </div>
                      {isUnlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <div
                          data-testid={`codex-log-locked-${log.order}`}
                          className="flex items-center gap-1 text-[10px] text-slate-500"
                        >
                          <Lock className="w-3 h-3" />
                          <span>LOCKED</span>
                        </div>
                      )}
                    </div>

                    {isUnlocked ? (
                      <p
                        data-testid={`log-text-${log.order}`}
                        className="text-xs text-slate-200 italic font-mono leading-relaxed"
                      >
                        "{log.text}"
                      </p>
                    ) : (
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono text-slate-500 tracking-wider flex items-center gap-1.5">
                          <Lock className="w-3 h-3 text-slate-600" />
                          <span>[ ENCRYPTED TELEMETRY FRAGMENT ]</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-600">
                          Salvage probe to decrypt memory fragment.
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab: Historical Moon Mission Relics */}
        {activeTab === 'moon' && (
          <div data-testid="codex-moon-tab-content" className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
              <div>
                <div className="text-xs font-mono text-cyan-400 font-semibold uppercase tracking-wider flex items-center gap-2">
                  <Moon className="w-4 h-4 text-cyan-400" />
                  <span>Historical Moon Mission Relics</span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Survey records of 20th-century lunar landing sites logged prior to Mars transit.
                </p>
              </div>
              <div className="text-xs font-mono text-cyan-300 bg-cyan-950/40 border border-cyan-500/30 px-3 py-1 rounded-xl">
                Logged: {unlockedMoonCount} / 3
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {MOON_RELICS.map((relic) => {
                const isFound = effectiveMoonRelicIds.includes(relic.id);
                const fact = DID_YOU_KNOW[relic.id] || '';

                return (
                  <div
                    key={relic.id}
                    data-testid={`moon-relic-card-${relic.id}`}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                      isFound
                        ? 'border-slate-800 bg-slate-900/40 shadow-sm'
                        : 'border-slate-800/40 bg-slate-950/40 opacity-75'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            data-testid={isFound ? `moon-relic-sprite-${relic.id}` : `moon-relic-silhouette-${relic.id}`}
                            className={`w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 ${
                              !isFound ? 'brightness-0 opacity-25 contrast-200' : ''
                            }`}
                          >
                            <canvas
                              ref={(node) => {
                                if (node) {
                                  const c = node.getContext('2d');
                                  if (c) {
                                    c.clearRect(0, 0, 32, 32);
                                    c.imageSmoothingEnabled = false;
                                    atlas.drawSprite(c, relic.placeholderSprite, 0, 0, 32, 32);
                                  }
                                }
                              }}
                              width={32}
                              height={32}
                              className="w-8 h-8"
                            />
                          </div>
                          <div>
                            <div
                              data-testid={`moon-relic-year-${relic.id}`}
                              className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-semibold"
                            >
                              {isFound ? `Year ${relic.historicYear}` : '???'}
                            </div>
                            <h5
                              data-testid={`moon-relic-name-${relic.id}`}
                              className={`text-xs font-bold leading-tight ${isFound ? 'text-white' : 'text-slate-500'}`}
                            >
                              {isFound ? relic.name : '???'}
                            </h5>
                          </div>
                        </div>

                        {isFound ? (
                          <span
                            data-testid={`moon-relic-status-${relic.id}`}
                            className="px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider font-bold border border-emerald-500/50 bg-emerald-950/30 text-emerald-300"
                          >
                            FOUND
                          </span>
                        ) : (
                          <span
                            data-testid={`moon-relic-status-${relic.id}`}
                            className="px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider font-bold border border-slate-700 bg-slate-900/60 text-slate-500"
                          >
                            LOCKED
                          </span>
                        )}
                      </div>

                      {isFound ? (
                        <div className="space-y-2">
                          <p
                            data-testid={`moon-relic-fact-${relic.id}`}
                            className="text-[11px] text-slate-300 leading-relaxed font-mono"
                          >
                            {fact}
                          </p>
                        </div>
                      ) : (
                        <div className="py-4 text-center space-y-1.5">
                          <Lock className="w-5 h-5 text-slate-600 mx-auto" />
                          <p
                            data-testid={`moon-relic-fact-${relic.id}`}
                            className="text-[11px] text-slate-500 font-mono"
                          >
                            Uncharted Lunar Instrument. Survey Moon surface to recover telemetry.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-500">Target: {relic.id.replace('moon_', '').toUpperCase()}</span>
                      <span className={isFound ? 'text-emerald-400 font-bold' : 'text-slate-600'}>
                        {isFound ? 'LOGGED' : 'SILHOUETTE'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Section: Lunar Secrets & Anomalies */}
            <div className="pt-4 border-t border-slate-800/80">
              <div className="flex items-center justify-between pb-3">
                <div>
                  <h4 className="text-xs font-mono text-amber-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Apollo Anomalies & Hidden Relics</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Secret historical artifacts and geological formations discovered across the lunar terrain.
                  </p>
                </div>
                <div className="text-[11px] font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                  Secrets: {effectiveMoonSecretIds.length} / {MOON_SECRETS.length}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {MOON_SECRETS.map((sec) => {
                  const isFound = effectiveMoonSecretIds.includes(sec.id);
                  const fact = DID_YOU_KNOW[sec.id] || '';

                  return (
                    <div
                      key={sec.id}
                      data-testid={`moon-secret-card-${sec.id}`}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                        isFound
                          ? 'border-amber-900/40 bg-amber-950/20 shadow-sm'
                          : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-mono text-amber-400 uppercase tracking-widest font-semibold">
                              {isFound ? `Apollo Era · ${sec.historicYear}` : '???'}
                            </div>
                            <h5 className={`text-xs font-bold leading-tight ${isFound ? 'text-amber-200' : 'text-slate-500'}`}>
                              {isFound ? sec.name : 'Unknown Lunar Anomaly'}
                            </h5>
                          </div>
                          {isFound ? (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-amber-500/50 bg-amber-950/40 text-amber-300">
                              {sec.badge}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-slate-700 bg-slate-900/60 text-slate-500">
                              UNDISCOVERED
                            </span>
                          )}
                        </div>

                        {isFound ? (
                          <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                            {fact}
                          </p>
                        ) : (
                          <div className="py-2 text-center text-[11px] text-slate-500 font-mono">
                            <Lock className="w-4 h-4 text-slate-600 mx-auto mb-1" />
                            Explore off the beaten path to discover.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Permanently Shadowed Regions (PSR) & Subsurface Water Ice */}
              <div className="p-3.5 rounded-xl border border-sky-900/40 bg-sky-950/20 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-400" />
                    <h5 className="text-xs font-bold text-sky-200">
                      Permanently Shadowed Regions (PSR) & Lunar Water Ice
                    </h5>
                  </div>
                  <span className="text-[10px] font-mono text-sky-400 uppercase font-semibold">
                    {effectiveMoonIceIds.length > 0 ? `${effectiveMoonIceIds.length}/6 Ice Deposits Scanned` : 'Uncharted'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 font-mono leading-relaxed">
                  {effectiveMoonIceIds.length > 0
                    ? DID_YOU_KNOW.moon_ice_psr
                    : 'Deep crater basins at the lunar south pole remain in eternal darkness at 30–40 Kelvin. Use your EVA helmet floodlight to illuminate the shadows and discover ancient volatile ice deposits.'}
                </p>
              </div>

              {/* Nova Feline EVA Companion & Microgravity Play */}
              <div
                data-testid="moon-companion-card"
                className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                  hasCosmicCompanion
                    ? 'border-rose-900/40 bg-rose-950/20 shadow-sm'
                    : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Heart className={`w-4 h-4 ${hasCosmicCompanion ? 'text-rose-400 fill-rose-400/30' : 'text-slate-500'}`} />
                    <h5 className={`text-xs font-bold ${hasCosmicCompanion ? 'text-rose-200' : 'text-slate-400'}`}>
                      Nova · Feline EVA Companion & Low-G Play
                    </h5>
                  </div>
                  {hasCosmicCompanion ? (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-rose-500/50 bg-rose-950/40 text-rose-300">
                      Cosmic Companion
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-slate-700 bg-slate-900/60 text-slate-500">
                      Undiscovered
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 font-mono leading-relaxed">
                  {hasCosmicCompanion
                    ? "Nova's custom feline EVA suit allows her to explore the lunar regolith safely. In 1/6th gravity, petting Nova triggers zero-G belly rolls and resonant purring, while her predatory instincts track helmet floodlight reflections and stray golf balls."
                    : "Approach Nova on the lunar surface while stationary to pet her in 1/6th gravity, or watch her predatory instincts react to helmet floodlight dots and struck golf balls."}
                </p>
              </div>

              {/* LADEE Electrostatic Horizon Shimmer & Cosmic Sky */}
              <div
                data-testid="moon-horizon-card"
                className="p-3.5 rounded-xl border border-cyan-900/40 bg-cyan-950/20 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-cyan-400" />
                    <h5 className="text-xs font-bold text-cyan-200">
                      LADEE Horizon Shimmer & Silent Micrometeorites
                    </h5>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-cyan-500/50 bg-cyan-950/40 text-cyan-300">
                    Cosmic Dynamic
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 font-mono leading-relaxed">
                  {DID_YOU_KNOW.moon_cosmic_horizon} {DID_YOU_KNOW.moon_micrometeorite}
                </p>
              </div>

              {/* Apollo Lunar Roving Vehicle (LRV) Moon Buggy */}
              <div
                data-testid="moon-rover-card"
                className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                  hasLunarGrandPrix
                    ? 'border-amber-900/40 bg-amber-950/20 shadow-sm'
                    : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gauge className={`w-4 h-4 ${hasLunarGrandPrix ? 'text-amber-400' : 'text-slate-500'}`} />
                    <h5 className={`text-xs font-bold ${hasLunarGrandPrix ? 'text-amber-200' : 'text-slate-400'}`}>
                      Apollo Lunar Roving Vehicle (LRV "Moon Buggy")
                    </h5>
                  </div>
                  {hasLunarGrandPrix ? (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-amber-500/50 bg-amber-950/40 text-amber-300">
                      Lunar Grand Prix
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-slate-700 bg-slate-900/60 text-slate-500">
                      Undiscovered
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 font-mono leading-relaxed">
                  {hasLunarGrandPrix
                    ? DID_YOU_KNOW.moon_lrv_buggy
                    : "Find the parked Apollo Lunar Roving Vehicle near the landing zone to take it for a spin across the lunar regolith with 4-wheel electric motors and low-gravity suspension."}
                </p>
              </div>

              {/* Historical Lunar Monuments & Pioneers */}
              <div className="pt-4 border-t border-slate-800/80">
                <div className="flex items-center justify-between pb-3">
                  <div>
                    <h4 className="text-xs font-mono text-amber-300 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-300" />
                      <span>Historical Lunar Monuments & Pioneers</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Historic human memorials and pioneering robotic probes preserved in the pristine lunar vacuum.
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                    Monuments: {effectiveMoonMonumentIds.length} / {MOON_MONUMENTS.length}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {MOON_MONUMENTS.map((monument) => {
                    const isFound =
                      effectiveMoonMonumentIds.includes(monument.id) ||
                      (monument.type === 'fallen_astronaut' && hasCosmicVanguard) ||
                      (monument.type === 'surveyor3' && hasSilentSurveyor);
                    const fact = DID_YOU_KNOW[monument.id] || '';

                    return (
                      <div
                        key={monument.id}
                        data-testid={`moon-monument-${monument.type.replace('_', '-')}`}
                        className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                          isFound
                            ? 'border-amber-900/40 bg-amber-950/20 shadow-sm'
                            : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[10px] font-mono text-amber-400 uppercase tracking-widest font-semibold">
                                {isFound ? `Apollo Era · ${monument.historicYear}` : '???'}
                              </div>
                              <h5 className={`text-xs font-bold leading-tight ${isFound ? 'text-amber-200' : 'text-slate-500'}`}>
                                {isFound ? monument.name : 'Unexplored Lunar Landmark'}
                              </h5>
                            </div>
                            {isFound ? (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-amber-500/50 bg-amber-950/40 text-amber-300">
                                {monument.badge}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-slate-700 bg-slate-900/60 text-slate-500">
                                UNDISCOVERED
                              </span>
                            )}
                          </div>

                          {isFound ? (
                            <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                              {fact}
                            </p>
                          ) : (
                            <div className="py-2 text-center text-[11px] text-slate-500 font-mono">
                              <Lock className="w-4 h-4 text-slate-600 mx-auto mb-1" />
                              Explore the lunar surface to uncover this historical milestone.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section: Apollo Active Seismic Sounding */}
              <div className="pt-4 border-t border-slate-800/80">
                <div
                  data-testid="moon-seismic-thumper-card"
                  className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                    isThumperFired || hasSeismicSounder
                      ? 'border-yellow-900/40 bg-yellow-950/20 shadow-sm'
                      : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Radio className={`w-4 h-4 ${isThumperFired || hasSeismicSounder ? 'text-yellow-400' : 'text-slate-500'}`} />
                      <div>
                        <div className="text-[10px] font-mono text-yellow-400 uppercase tracking-widest font-semibold">
                          Apollo 14 / 16 · Active Seismic Experiment
                        </div>
                        <h5 className={`text-xs font-bold ${isThumperFired || hasSeismicSounder ? 'text-yellow-200' : 'text-slate-400'}`}>
                          ALSEP Seismic Thumper & Deep Crust Sounding
                        </h5>
                      </div>
                    </div>
                    {isThumperFired || hasSeismicSounder ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-yellow-500/50 bg-yellow-950/40 text-yellow-300">
                        Seismic Sounder
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-slate-700 bg-slate-900/60 text-slate-500">
                        Undetonated
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 font-mono leading-relaxed">
                    {isThumperFired || hasSeismicSounder
                      ? DID_YOU_KNOW.seismic_thumper
                      : "Locate the ALSEP seismic thumper station in Zone 2 to detonate acoustic geophone pulses, mapping the lunar megaregolith, basalt thickness, and subterranean lava tube caverns."}
                  </p>
                </div>
              </div>

              {/* Section: Lunar Geological Return Kit (Petrological Prospecting) */}
              <div className="pt-4 border-t border-slate-800/80">
                <div className="flex items-center justify-between pb-3">
                  <div>
                    <h4 className="text-xs font-mono text-emerald-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Microscope className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Lunar Geological Return Kit</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Pristine mineral specimens sampled across Apollo exploration zones.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {hasLunarPetrologist && (
                      <span className="px-2 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-emerald-500/50 bg-emerald-950/40 text-emerald-300">
                        Lunar Petrologist
                      </span>
                    )}
                    <div className="text-[11px] font-mono text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg">
                      Samples: {effectiveMoonRockIds.length} / {MOON_ROCKS.length}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {MOON_ROCKS.map((rock) => {
                    const isFound = effectiveMoonRockIds.includes(rock.id);
                    const fact = DID_YOU_KNOW[rock.id] || '';

                    return (
                      <div
                        key={rock.id}
                        data-testid={`moon-rock-card-${rock.id}`}
                        className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                          isFound
                            ? 'border-emerald-900/40 bg-emerald-950/20 shadow-sm'
                            : 'border-slate-800/40 bg-slate-950/40 opacity-70'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-semibold">
                                {isFound ? `${rock.historicMission} · ${rock.mineralAge}` : '???'}
                              </div>
                              <h5 className={`text-xs font-bold leading-tight ${isFound ? 'text-emerald-200' : 'text-slate-500'}`}>
                                {isFound ? rock.name : 'Uncataloged Rock'}
                              </h5>
                            </div>
                            {isFound ? (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-emerald-500/50 bg-emerald-950/40 text-emerald-300">
                                {rock.badge}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-bold border border-slate-700 bg-slate-900/60 text-slate-500">
                                UNSAMPLED
                              </span>
                            )}
                          </div>

                          {isFound ? (
                            <div className="space-y-1.5">
                              <div className="text-[10px] font-mono text-emerald-300/80 bg-slate-950/60 px-2 py-1 rounded border border-emerald-900/50">
                                {rock.chemicalFormula}
                              </div>
                              <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                                {fact}
                              </p>
                            </div>
                          ) : (
                            <div className="py-2 text-center text-[11px] text-slate-500 font-mono">
                              <Lock className="w-4 h-4 text-slate-600 mx-auto mb-1" />
                              Collect this rock specimen on the lunar surface.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Historical Apollo Archive (Preserved Legacy Content) */}
        {activeTab === 'legacy' && (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
            {/* Left Mission List */}
            <div className="w-full md:w-72 border-r border-slate-800/80 p-2.5 space-y-1.5 overflow-y-auto bg-slate-950/50 shrink-0">
              {allLegacyMissions.map((m) => {
                const isUnlocked = unlockedMissionIds.includes(m.id);
                const isSelected = selectedLegacyId === m.id;

                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      sound.playClick();
                      setSelectedLegacyId(m.id);
                    }}
                    className={`w-full p-2.5 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/40 text-white'
                        : 'border-slate-800/80 bg-slate-900/20 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                      <span className={isUnlocked ? 'text-cyan-400' : 'text-slate-600'}>
                        {m.year}
                      </span>
                      {isUnlocked ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <span className="text-[9px] text-slate-600">LOCKED</span>
                      )}
                    </div>
                    <div className="text-xs font-semibold truncate text-slate-100">
                      {isUnlocked ? m.name : 'Unknown Signal'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Legacy Details */}
            <div className="flex-1 p-5 sm:p-7 overflow-y-auto space-y-4">
              {isLegacyUnlocked ? (
                <>
                  <div>
                    <div className="text-xs font-mono text-cyan-400">{activeLegacyMission.location}</div>
                    <h3 className="text-xl font-bold font-display text-white mt-0.5">
                      {activeLegacyMission.name}
                    </h3>
                    <p className="text-xs text-slate-300 italic mt-0.5">"{activeLegacyMission.tagline}"</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900/40 border border-slate-800 space-y-1.5">
                    <div className="text-xs font-mono text-cyan-400 font-semibold">1. THE MACHINE</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{activeLegacyMission.machine.description}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900/40 border border-slate-800 space-y-1.5">
                    <div className="text-xs font-mono text-emerald-400 font-semibold">2. THE SCIENCE</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{activeLegacyMission.science.description}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900/40 border border-slate-800 space-y-1.5">
                    <div className="text-xs font-mono text-amber-400 font-semibold">3. WHY IT MATTERS</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{activeLegacyMission.whyItMatters.keyTakeaway}</p>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-2">
                  <NovaAvatar mood="curious" size={60} />
                  <div className="text-sm font-semibold text-slate-200">Uncharted Sector</div>
                  <p className="text-xs text-slate-400">Play the Earth and Moon chapters to unlock these historical files.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/60 flex items-center justify-between shrink-0">
          <div className="text-[11px] font-mono text-slate-400">
            Inspired by real NASA missions · Mars Exploration Surface Survey
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Close Codex
          </button>
        </div>

      </div>
    </div>
  );
};
