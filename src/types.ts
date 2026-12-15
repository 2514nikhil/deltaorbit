export type WeaponType = 'pulse_cannon' | 'bullet' | 'laser' | 'missile' | 'mini_missile';

export type HullClass = 'viper' | 'phantom' | 'sentinel' | 'titan' | 'archon';

export interface HullInfo {
  id: HullClass;
  name: string;
  designation: string;
  role: string;
  requiredStars: number;
  baseHealth: number;
  baseShield: number;
  speedMultiplier: number;
  agilityMultiplier: number;
  collisionResistance: number;
  description: string;
  primaryColor: string;
  accentColor: string;
}

export const HULL_CATALOG: HullInfo[] = [
  {
    id: 'viper',
    name: 'Delta Viper',
    designation: 'MK-I INTERCEPTOR',
    role: 'Light Strike Fighter',
    requiredStars: 0,
    baseHealth: 200,
    baseShield: 100,
    speedMultiplier: 1.0,
    agilityMultiplier: 1.0,
    collisionResistance: 1.0,
    description: 'Standard carrier-launched strike fighter. Responsive roll authority and balanced twin pulse hardpoints.',
    primaryColor: '#cbd5e1',
    accentColor: '#f59e0b'
  },
  {
    id: 'phantom',
    name: 'Phantom Spectre',
    designation: 'MK-II RECON',
    role: 'High-Velocity Interceptor',
    requiredStars: 15,
    baseHealth: 240,
    baseShield: 140,
    speedMultiplier: 1.25,
    agilityMultiplier: 1.2,
    collisionResistance: 0.85,
    description: 'Swept-wing airframe built for high-speed pursuit and flanking passes. Lighter armor, superior top speed.',
    primaryColor: '#475569',
    accentColor: '#38bdf8'
  },
  {
    id: 'sentinel',
    name: 'Aegis Sentinel',
    designation: 'MK-III CORVETTE',
    role: 'Armored Patrol Craft',
    requiredStars: 40,
    baseHealth: 380,
    baseShield: 220,
    speedMultiplier: 0.9,
    agilityMultiplier: 0.88,
    collisionResistance: 1.6,
    description: 'Twin-boom armored patrol frame with heavy deflector arrays and reinforced collision bulkheads.',
    primaryColor: '#3b82f6',
    accentColor: '#93c5fd'
  },
  {
    id: 'titan',
    name: 'Titan Dread',
    designation: 'MK-IV GUNSHIP',
    role: 'Heavy Assault Frame',
    requiredStars: 75,
    baseHealth: 550,
    baseShield: 300,
    speedMultiplier: 0.82,
    agilityMultiplier: 0.8,
    collisionResistance: 2.2,
    description: 'Thick composite hull plating and quad thrusters. Built to absorb sustained fire and asteroid grazing impacts.',
    primaryColor: '#64748b',
    accentColor: '#f97316'
  },
  {
    id: 'archon',
    name: 'Solaris Archon',
    designation: 'MK-V PROTOTYPE',
    role: 'Heavy Strike Flagship',
    requiredStars: 120,
    baseHealth: 800,
    baseShield: 450,
    speedMultiplier: 1.35,
    agilityMultiplier: 1.15,
    collisionResistance: 1.5,
    description: 'Experimental high-output drive with twin radiator vanes and maximum-capacity capacitor banks.',
    primaryColor: '#1e293b',
    accentColor: '#fbbf24'
  }
];

export const UPGRADE_COSTS: Record<keyof UpgradesState, number[]> = {
  weapon: [250, 600, 1400, 3200, 7500],
  shield: [200, 500, 1200, 2800, 6500],
  engine: [180, 450, 1000, 2400, 5500],
  cargo: [150, 350, 800, 1800, 4000],
  magnet: [120, 300, 700, 1600, 3500],
  hull: [220, 550, 1300, 3000, 7000]
};

export const MINERAL_PRICES: Record<'iron' | 'titanium' | 'plasma' | 'nova', number> = {
  iron: 15,
  titanium: 40,
  plasma: 90,
  nova: 220
};

export interface WeaponSpec {
  id: WeaponType;
  label: string;
  name: string;
  description: string;
  hotkey: string;
}

export const WEAPON_CATALOG: WeaponSpec[] = [
  { id: 'pulse_cannon', label: 'PULSE', name: 'Pulse Cannon', description: 'Twin plasma bolts with balanced heat.', hotkey: '1' },
  { id: 'bullet', label: 'AUTOCANNON', name: 'Kinetic Autocannon', description: 'High-ROF armor-piercing rounds.', hotkey: '2' },
  { id: 'laser', label: 'LASER', name: 'Photon Lance', description: 'High-velocity coherent beam.', hotkey: '3' },
  { id: 'missile', label: 'TORPEDO', name: 'Homing Torpedo', description: 'Guided warhead with blast radius.', hotkey: '4' },
  { id: 'mini_missile', label: 'SWARM', name: 'Micro-Missile Pod', description: '4-round homing interceptor salvo.', hotkey: '5' }
];

export interface WeaponInfo {
  id: WeaponType;
  name: string;
  description: string;
  damage: number;
  fireRate: number; // shots per sec
  speed: number;
  heatPerShot: number;
  color: string;
  unlocked: boolean;
}

export type EnemyType = 'fighter' | 'interceptor' | 'bomber' | 'support' | 'cruiser' | 'turret' | 'boss';

export interface EnemyEntity {
  id: string;
  type: EnemyType;
  name: string;
  position: [number, number, number];
  velocity: [number, number, number];
  rotation: [number, number, number];
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  speed: number;
  state: 'patrol' | 'chase' | 'attack' | 'flee';
  lastShotTime: number;
  attackPattern?: 'bullet_burst' | 'laser_beam' | 'missile' | 'mini_salvo';
  burstRemaining?: number;
  lastMissileTime?: number;
  lastMiniSalvoTime?: number;
  targetId?: string;
  lastDodgeTime?: number;
  dodgeDir?: [number, number, number];
  dodgeDuration?: number;
  breakawayDuration?: number;
  breakawayDir?: [number, number, number];
  phase?: 1 | 2;
  chargeStartTime?: number;
  lastHealTime?: number;
  lastTelegraphTime?: number;
  escortsSpawned?: boolean;
  creditsReward: number;
  scoreReward: number;
  starsReward: number;
}

export interface AsteroidEntity {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  rotSpeed: [number, number, number];
  scale: number;
  health: number;
  maxHealth: number;
  mineralType: 'iron' | 'titanium' | 'plasma' | 'nova';
}

export interface TacticalAlert {
  id: string;
  message: string;
  subtext?: string;
  type: 'info' | 'hostile' | 'boss' | 'victory';
  expiresAt: number;
}

export interface CollectibleEntity {
  id: string;
  position: [number, number, number];
  velocity: [number, number, number];
  mineralType: 'iron' | 'titanium' | 'plasma' | 'nova' | 'shield_core' | 'health_core';
  amount: number;
  createdAt: number;
}

export interface PlanetEntity {
  id: string;
  name: string;
  type: 'terrestrial' | 'volcanic' | 'ice' | 'gas_giant' | 'desert' | 'moon';
  position: [number, number, number];
  radius: number;
  color: string;
  atmosphereColor: string;
  hasRings?: boolean;
  description: string;
  resources: string[];
}

export type LandmarkType = 'station' | 'relay' | 'derelict' | 'contested_zone';

export interface SectorLandmark {
  id: string;
  type: LandmarkType;
  name: string;
  position: [number, number, number];
  radius: number;
  health: number;
  maxHealth: number;
  captureProgress: number; // 0 to 100
  isCompleted: boolean;
  faction: 'friendly' | 'hostile' | 'neutral';
}

export type SectorModifier = 'clear' | 'debris_belt' | 'ion_storm' | 'solar_flare' | 'high_piracy';

export interface SectorData {
  coord: [number, number, number]; // e.g. [0, 0, 0]
  id: string;
  name: string;
  dangerLevel: number; // 1 to 5
  description: string;
  planets: PlanetEntity[];
  landmarks: SectorLandmark[];
  modifier: SectorModifier;
  modifierLabel: string;
  modifierDesc: string;
  starColor: string;
  asteroidDensity: number;
  enemyCount: number;
  hasBoss: boolean;
}

export type ShipModId =
  | 'vampiric_shield'
  | 'chain_arc'
  | 'volatile_core'
  | 'overclock_cooling'
  | 'afterburner_cap'
  | 'salvage_drone';

export interface ShipModInfo {
  id: ShipModId;
  name: string;
  cost: number;
  description: string;
  accent: string;
}

export const SHIP_MODS_CATALOG: ShipModInfo[] = [
  {
    id: 'vampiric_shield',
    name: 'Siphon Deflectors',
    cost: 900,
    description: 'Restores 18% max shield immediately on every enemy kill.',
    accent: '#38bdf8'
  },
  {
    id: 'chain_arc',
    name: 'Arc Capacitor',
    cost: 1200,
    description: 'Photon Lance hits arc 50% damage to the nearest enemy within 160m.',
    accent: '#22d3ee'
  },
  {
    id: 'volatile_core',
    name: 'Volatile Reactors',
    cost: 1100,
    description: 'Destroyed hostiles detonate for blast damage against nearby enemies.',
    accent: '#f97316'
  },
  {
    id: 'overclock_cooling',
    name: 'Cryo Heatsinks',
    cost: 800,
    description: 'Increases weapon thermal dissipation rate by 40%.',
    accent: '#60a5fa'
  },
  {
    id: 'afterburner_cap',
    name: 'Overdrive Injectors',
    cost: 950,
    description: '+15% cruise/boost velocity and +40% faster boost fuel recovery.',
    accent: '#f59e0b'
  },
  {
    id: 'salvage_drone',
    name: 'Salvage Magnetics',
    cost: 750,
    description: '+50% credit payouts and +40m tractor pickup range.',
    accent: '#10b981'
  }
];

export interface ProjectileEntity {
  id: string;
  type: WeaponType;
  position: [number, number, number];
  velocity: [number, number, number];
  damage: number;
  isPlayer: boolean;
  targetId?: string;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  homingSpeed?: number;
  homingTurnRate?: number;
  trailTimer?: number;
  burstSeed?: number;
}

export interface ParticleEntity {
  id: string;
  position: [number, number, number];
  velocity: [number, number, number];
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface CargoItem {
  id: 'iron' | 'titanium' | 'plasma' | 'nova';
  name: string;
  quantity: number;
  unitValue: number;
  color: string;
}

export interface UpgradesState {
  hull: number;     // max level 5
  engine: number;   // max level 5
  shield: number;   // max level 5
  weapon: number;   // max level 5
  cargo: number;    // max level 5
  magnet: number;   // max level 5
}

export interface ControlsInput {
  forward: boolean;
  backward: boolean;
  strafeLeft: boolean;
  strafeRight: boolean;
  ascend: boolean;
  descend: boolean;
  rollLeft: boolean;
  rollRight: boolean;
  boost: boolean;
  brake: boolean;
  firePrimary: boolean;
  fireSecondary: boolean;
  mouseX: number;
  mouseY: number;
  joystickX: number;
  joystickY: number;
}

export type QuestType =
  | 'kill_enemies'
  | 'kill_boss'
  | 'mine_asteroids'
  | 'collect_cores'
  | 'warp_sector'
  | 'reach_score';

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: QuestType;
  target: number;
  progress: number;
  rewardCredits: number;
  isCompleted: boolean;
}

export type MusicTheme = 'adaptive' | 'ambient' | 'combat' | 'math_trig' | 'off';

export interface AudioConfig {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  musicTheme: MusicTheme;
  muted: boolean;
}

export interface LeaderboardEntry {
  id: string;
  pilotName: string;
  score: number;
  kills: number;
  sectorName: string;
  hullName: string;
  credits: number;
  timestamp: number;
}


