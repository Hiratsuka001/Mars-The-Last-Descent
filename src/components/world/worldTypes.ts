import type { EquipmentDefinition } from '../../data/equipment';
import { getHeadlampProfile } from '../../data/upgrades';
import type { CardinalDirection } from '../../systems/useDirectionalInput';
import type { NovaBehaviourMode } from './novaBrain';

export interface WorldSceneConfig {
  seed: number | string;
  shipTileX?: number;
  shipTileY?: number;
}

export interface WorldSceneProps {
  config?: WorldSceneConfig;
  onExitToMenu?: () => void;
  onOpenArchive?: () => void;
  onOpenSettings?: () => void;
  onRestartWithSeed?: (seed: number | string) => void;
  isMuted?: boolean;
  onToggleSound?: () => void;
}

export interface RenderEntity {
  type: 'prop' | 'player' | 'nova' | 'ship' | 'equipment' | 'sample' | 'landmark' | 'minorFind' | 'storySpot' | 'supplyDrop' | 'drone' | 'mysterySite' | 'rover' | 'fieldSite';
  sortY: number;
  render: (ctx: CanvasRenderingContext2D) => void;
}

export interface ActiveSupplyDrop {
  id: string;
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
  directionLabel: string;
  distTiles: number;
  timeLeftS: number;
  totalS: number;
  descendProgress: number; // 0..1 landing animation
}

export interface SupplyDropHudState {
  directionLabel: string;
  distTiles: number;
  timeLeftS: number;
}

export interface QuestToastData {
  title: string;
  rewardRp: number;
}

export type DustStormPhase = 'clear' | 'warning' | 'active';

export interface DustStormHudState {
  phase: DustStormPhase;
  timeLeftS: number;
  isSheltered: boolean;
  penaltyPct?: number;
}

/**
 * Returns true if world point (wx, wy) falls inside the player's headlamp cone,
 * immediate suit light, or NOVA's companion light aura.
 */
export function isIlluminatedByBeam(
  wx: number,
  wy: number,
  player: Pick<WorldPlayerState, 'x' | 'y' | 'facing'>,
  nova: Pick<WorldNovaState, 'x' | 'y'>,
  headlampLevel = 0,
): boolean {
  // NOVA companion glow (~28 world px)
  const ndx = wx - nova.x;
  const ndy = wy - (nova.y - 4);
  if (ndx * ndx + ndy * ndy <= 28 * 28) return true;

  // Player close suit aura (~18 world px)
  const pdx = wx - player.x;
  const pdy = wy - (player.y - 6);
  const pDistSq = pdx * pdx + pdy * pdy;
  if (pDistSq <= 18 * 18) return true;

  // Player headlamp cone scaled by headlamp upgrade level
  const profile = getHeadlampProfile(headlampLevel);
  if (pDistSq <= profile.rangePx * profile.rangePx && pDistSq > 0) {
    const pDist = Math.sqrt(pDistSq);
    let fx = 0;
    let fy = 1;
    if (player.facing === 'up') {
      fx = 0;
      fy = -1;
    } else if (player.facing === 'left') {
      fx = -1;
      fy = 0;
    } else if (player.facing === 'right') {
      fx = 1;
      fy = 0;
    }
    const dot = (pdx * fx + pdy * fy) / pDist;
    if (dot >= profile.minDot) return true;
  }

  return false;
}

export interface MinorFindToastData {
  name: string;
  fact: string;
  progress: number;
  perRp: number;
  awardedRp: boolean;
  nightBonus?: boolean;
}

export interface StorySpotToastData {
  name: string;
  category: string;
  fact: string;
  isNewKind: boolean;
}

export interface FootprintDecal {
  x: number;
  y: number;
  angle: number;
  alpha: number;
  type: 'boot' | 'paw' | 'rover_track';
  color: string;
  lifetime: number;
  maxLifetime: number;
}

export interface WorldParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape?: 'circle' | 'heart' | 'spark';
}

export interface CompassPointerSnapshot {
  labelText?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  distTiles: number;
}

export interface WorldPlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: CardinalDirection;
  isMoving: boolean;
  walkFrame: number;
  stepTimer: number;
}

export interface WorldNovaState {
  x: number;
  y: number;
  facing: CardinalDirection;
  isMoving: boolean;
  walkFrame: number;
  trail: Array<{ x: number; y: number; facing: CardinalDirection }>;
  behaviour?: NovaBehaviourMode;
  earPerk?: boolean;
  earFlick?: boolean;
  carryingItem?: boolean;
}

export interface WorldShipPosition {
  x: number;
  y: number;
  tileX: number;
  tileY: number;
}

export interface WorldActiveMiniGame {
  equipId: string;
  type: EquipmentDefinition['miniGameType'];
  def: EquipmentDefinition;
}

export interface WorldNovaDialogue {
  text: string;
  mood?: 'idle' | 'happy' | 'curious' | 'warning' | 'scanning' | 'celebrate';
  actionLabel?: string;
  onAction?: () => void;
}

export interface WorldDebugInfo {
  fps: number;
  seed: number | string;
  tileX: number;
  tileY: number;
  biome: string;
  chunksLoaded: number;
  playerFacing: string;
  playerSprite: string;
  novaFacing: string;
  novaSprite: string;
  heldKeysList: string;
  exploredTiles: number;
  exploredChunks: number;
  viewRadius: number;
  revealRadius: number;
}

export interface SolTimeDisplay {
  sol: number;
  timeStr: string;
  isNight: boolean;
}
