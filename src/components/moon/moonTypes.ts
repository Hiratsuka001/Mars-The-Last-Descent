import type { CardinalDirection } from '../../systems/useDirectionalInput';

export interface MoonSceneProps {
  onComplete: () => void;
  onSkip: () => void;
  isMuted: boolean;
  onToggleSound: () => void;
}

export interface Footprint {
  x: number;
  y: number;
  angle: number;
  isLeft: boolean;
  type: 'boot' | 'paw';
  alpha: number;
  age: number;
}

export interface DustParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  alpha: number;
  maxLife: number;
  life: number;
  color: string;
  shape?: 'dot' | 'heart';
}

export interface Micrometeorite {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  length: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface KineticImpactFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SeismicWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface LunarRoverState {
  x: number;
  y: number;
  angle: number;
  speed: number;
  steerAngle: number;
  isDriving: boolean;
  bounceOffset: number;
  roosterTimer: number;
  dustTimer: number;
  motorSoundTimer: number;
}

export interface MoonPlayerState {
  x: number;
  y: number;
  facing: CardinalDirection;
  isMoving: boolean;
  walkFrame: number;
}

export interface MoonNovaState {
  x: number;
  y: number;
  facing: CardinalDirection;
  isMoving: boolean;
  walkFrame: number;
  trail: Array<{ x: number; y: number; facing: CardinalDirection }>;
  idleTimer: number;
  isHopping: boolean;
  hopTimer: number;
  hopLift: number;
  floatOffset: number;
  isPetting: boolean;
  petTimer: number;
  pounceCooldown: number;
  pounceTarget: { x: number; y: number } | null;
  ballChaseTimer: number;
}

export interface FlyingGolfBallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  trail: Array<{ x: number; y: number }>;
  active: boolean;
}

export interface MoonDialogueState {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}
