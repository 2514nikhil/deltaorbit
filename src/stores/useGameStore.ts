import { create } from 'zustand';
import {
  WeaponType,
  SectorData,
  AsteroidEntity,
  EnemyEntity,
  EnemyType,
  CollectibleEntity,
  ProjectileEntity,
  ParticleEntity,
  UpgradesState,
  ControlsInput,
  HullClass,
  HULL_CATALOG,
  UPGRADE_COSTS,
  MINERAL_PRICES,
  SHIP_MODS_CATALOG,
  ShipModId,
  TacticalAlert,
  Quest,
  QuestType,
  MusicTheme,
  LeaderboardEntry
} from '../types';
import {
  generateSectorData,
  generateInitialSectorAsteroids,
  generateSectorAsteroids,
  getInitialChunkKeys,
  posToChunkCoord,
  chunkCoordToKey,
  keyToChunkCoord,
  generateChunkAsteroids,
  createContinuousSpawnEnemy
} from '../systems/procedural';
import { soundManager } from '../systems/audio';

const SAVE_STORAGE_KEY = 'delta_orbit_save_v4';
const LEADERBOARD_STORAGE_KEY = 'delta_orbit_exhibition_leaderboard_v1';
const PILOT_NAME_STORAGE_KEY = 'delta_orbit_pilot_name';
let debouncedSaveTimer: number | null = null;

export const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'entry-1',
    pilotName: 'ACE-MAVERICK',
    score: 12450,
    kills: 14,
    sectorName: 'Sol Primus',
    hullName: 'Delta Viper',
    credits: 3200,
    timestamp: Date.now() - 1000 * 60 * 120
  },
  {
    id: 'entry-2',
    pilotName: 'NOVA-VALKYRIE',
    score: 8900,
    kills: 10,
    sectorName: 'Sol Primus',
    hullName: 'Phantom Spectre',
    credits: 2100,
    timestamp: Date.now() - 1000 * 60 * 360
  },
  {
    id: 'entry-3',
    pilotName: 'TITAN-WARP',
    score: 6300,
    kills: 7,
    sectorName: 'Sol Primus',
    hullName: 'Aegis Sentinel',
    credits: 1400,
    timestamp: Date.now() - 1000 * 60 * 720
  },
  {
    id: 'entry-4',
    pilotName: 'GHOST-7',
    score: 4150,
    kills: 4,
    sectorName: 'Sol Primus',
    hullName: 'Delta Viper',
    credits: 800,
    timestamp: Date.now() - 1000 * 60 * 1440
  }
];

function loadStoredLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_LEADERBOARD;
}

function loadStoredPilotName(): string {
  try {
    const raw = localStorage.getItem(PILOT_NAME_STORAGE_KEY);
    if (raw && raw.trim().length > 0) return raw.trim();
  } catch {}
  return 'PILOT-01';
}

export const QUEST_TEMPLATES = [
  {
    type: 'kill_enemies' as const,
    title: 'Sector Patrol Sweep',
    desc: 'Destroy {target} hostile fighters or cruisers',
    targets: [4, 6, 8, 12],
    rewards: [600, 900, 1300, 1900]
  },
  {
    type: 'kill_boss' as const,
    title: 'Capital Threat Elimination',
    desc: 'Engage and destroy {target} Sector Flagship Boss',
    targets: [1, 2],
    rewards: [2000, 3800]
  },
  {
    type: 'mine_asteroids' as const,
    title: 'Ore Extraction',
    desc: 'Break and extract {target} mineral asteroids',
    targets: [3, 5, 8],
    rewards: [500, 800, 1200]
  },
  {
    type: 'collect_cores' as const,
    title: 'Salvage Field Cores',
    desc: 'Recover {target} dropped shield or repair cores',
    targets: [2, 3, 4],
    rewards: [650, 1000, 1500]
  },
  {
    type: 'warp_sector' as const,
    title: 'Frontier Transit',
    desc: 'Warp to {target} neighboring star sector',
    targets: [1, 2],
    rewards: [750, 1400]
  },
  {
    type: 'reach_score' as const,
    title: 'Combat Merit Target',
    desc: 'Reach {target} points in combat score',
    targets: [4000, 8000, 15000],
    rewards: [600, 1200, 2200]
  }
];

export function generateNewQuest(_existingIds: string[] = []): Quest {
  const tpl = QUEST_TEMPLATES[Math.floor(Math.random() * QUEST_TEMPLATES.length)];
  const idx = Math.floor(Math.random() * tpl.targets.length);
  const target = tpl.targets[idx];
  const reward = tpl.rewards[idx];
  const id = `quest-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  return {
    id,
    type: tpl.type,
    title: tpl.title,
    description: tpl.desc.replace('{target}', target.toString()),
    target,
    progress: 0,
    rewardCredits: reward,
    isCompleted: false
  };
}

export const INITIAL_QUESTS: Quest[] = [
  {
    id: 'quest-init-1',
    type: 'kill_enemies',
    title: 'Sector Patrol Sweep',
    description: 'Destroy 5 hostile fighters or cruisers',
    target: 5,
    progress: 0,
    rewardCredits: 850,
    isCompleted: false
  },
  {
    id: 'quest-init-2',
    type: 'mine_asteroids',
    title: 'Ore Extraction',
    description: 'Break and extract 4 mineral asteroids',
    target: 4,
    progress: 0,
    rewardCredits: 600,
    isCompleted: false
  },
  {
    id: 'quest-init-3',
    type: 'kill_boss',
    title: 'Capital Threat Elimination',
    description: 'Engage and destroy 1 Sector Flagship Boss',
    target: 1,
    progress: 0,
    rewardCredits: 2200,
    isCompleted: false
  }
];

export interface GameState {
  // Game lifecycle
  isGameActive: boolean;
  startGame: () => void;
  exitToMenu: () => void;

  // Player stats
  position: [number, number, number];
  velocity: [number, number, number];
  rotation: [number, number, number]; // [pitch, yaw, roll]
  speed: number;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  lastDamageTime: number;
  fuel: number;
  maxFuel: number;
  credits: number;
  score: number;
  kills: number;
  careerKills: number;
  bestScore: number;
  stars: number;
  cameraMode: 'chase' | 'cockpit';
  quickTurnRemaining: number;
  quickTurn180: () => void;

  // Destruction State & Blast
  isPlayerDestroyed: boolean;
  causeOfDeath: string;
  playerExplosionTime: number;
  triggerPlayerDestruction: (cause: string) => void;

  // Quests & Directives System
  quests: Quest[];
  completedQuestsCount: number;
  totalQuestCreditsEarned: number;
  updateQuestProgress: (type: QuestType, amount?: number) => void;

  // Hull Selection & Unlocks
  hullClass: HullClass;
  unlockedHulls: HullClass[];

  // Combat
  currentWeapon: WeaponType;
  weaponHeat: number;
  isOverheated: boolean;
  lastPrimaryShot: number;
  lastSecondaryShot: number;
  secondaryAmmo: number;
  maxSecondaryAmmo: number;
  secondaryRechargeProgress: number;
  targetedEntityId: string | null;

  // Combat Feedback & Streaks
  lastHitTime: number;
  lastHitType: 'shield' | 'hull' | 'kill' | null;
  damageFlashTime: number;
  damageAngle: number;
  missileLockWarningUntil: number;
  comboCount: number;
  comboExpiresAt: number;

  // Ship Mods
  unlockedMods: ShipModId[];
  equippedMods: ShipModId[];
  unlockMod: (id: ShipModId) => boolean;
  toggleMod: (id: ShipModId) => void;

  // Upgrades
  upgrades: UpgradesState;

  // Cargo / Inventory
  cargo: Record<'iron' | 'titanium' | 'plasma' | 'nova', number>;
  maxCargoCapacity: number;

  // Chunk-based Infinite Space
  loadedChunkKeys: string[];
  lastChunkCheckTime: number;

  // Sector streaming, Landmarks & Warp
  currentSectorCoord: [number, number, number];
  currentSector: SectorData;
  discoveredSectors: string[];
  securedSectors: string[];
  nearbyStationId: string | null;
  activeLandmarkId: string | null;
  dockAtStation: () => void;
  isWarping: boolean;
  warpProgress: number;
  warpTargetCoord: [number, number, number] | null;

  // Entities
  asteroids: AsteroidEntity[];
  enemies: EnemyEntity[];
  collectibles: CollectibleEntity[];
  projectiles: ProjectileEntity[];
  particles: ParticleEntity[];

  // Combat Pacing
  sectorEnemiesDefeated: number;
  sectorBossSpawned: boolean;
  sectorBossDefeated: boolean;
  sectorExplorationTime: number;
  lastEnemySpawnTime: number;
  tacticalAlert: TacticalAlert | null;
  setTacticalAlert: (alert: TacticalAlert | null) => void;

  // UI & Controls
  activeModal: 'none' | 'hangar' | 'sectorMap' | 'settings' | 'gameOver' | 'pause' | 'quests' | 'leaderboard';
  previousModal: 'none' | 'hangar' | 'sectorMap' | 'settings' | 'gameOver' | 'pause' | 'quests' | 'leaderboard';
  modalStack: Array<'none' | 'hangar' | 'sectorMap' | 'settings' | 'gameOver' | 'pause' | 'quests' | 'leaderboard'>;
  controls: ControlsInput;
  audioInitialized: boolean;
  autoAimEnabled: boolean;
  mouseSensitivity: number;

  // Pilot & Leaderboard
  pilotName: string;
  setPilotName: (name: string) => void;
  leaderboard: LeaderboardEntry[];
  lastRecordedRunId: string | null;
  addLeaderboardEntry: (override?: Partial<LeaderboardEntry>) => LeaderboardEntry;
  clearLeaderboard: () => void;

  // Audio State & Mix
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  musicTheme: MusicTheme;
  isMuted: boolean;

  // Actions
  initAudio: () => void;
  setMasterVolume: (val: number) => void;
  setMusicVolume: (val: number) => void;
  setSfxVolume: (val: number) => void;
  setMusicTheme: (theme: MusicTheme) => void;
  toggleMute: () => void;
  setControls: (ctrls: Partial<ControlsInput>) => void;
  resetControls: () => void;
  setCameraMode: (mode: 'chase' | 'cockpit') => void;
  toggleCameraMode: () => void;
  selectHull: (hull: HullClass) => void;
  unlockHull: (hull: HullClass) => boolean;
  setTargetedEntity: (id: string | null) => void;
  cycleTarget: () => void;
  openModal: (modal: GameState['activeModal']) => void;
  closeModal: () => void;
  togglePause: () => void;
  saveGame: () => void;
  loadGame: () => void;
  resetGame: () => void;

  // Simulation
  updateSimulation: (delta: number) => void;
  startWarpToSector: (coord: [number, number, number]) => void;

  // Combat Weapons
  switchWeapon: (weapon: WeaponType) => void;
  cycleWeapon: () => void;

  // Economy & Upgrades
  buyUpgrade: (category: keyof UpgradesState) => boolean;
  sellCargo: (mineral: 'iron' | 'titanium' | 'plasma' | 'nova', amount?: number) => void;
  sellAllCargo: () => void;
  repairShip: () => void;
}

const DEFAULT_UPGRADES: UpgradesState = {
  weapon: 1,
  shield: 1,
  engine: 1,
  cargo: 1,
  magnet: 1,
  hull: 1
};

const EMPTY_CONTROLS: ControlsInput = {
  forward: false,
  backward: false,
  strafeLeft: false,
  strafeRight: false,
  ascend: false,
  descend: false,
  rollLeft: false,
  rollRight: false,
  boost: false,
  brake: false,
  firePrimary: false,
  fireSecondary: false,
  mouseX: 0,
  mouseY: 0,
  joystickX: 0,
  joystickY: 0
};

export const useGameStore = create<GameState>((set, get) => {
  const initialCoord: [number, number, number] = [0, 0, 0];
  const initialSector = generateSectorData(initialCoord);
  const initialAsteroids = generateInitialSectorAsteroids();

  return {
    // Game lifecycle starts inactive to prevent pre-game damage or enemy attacks
    isGameActive: false,

    position: [0, 0, 80],
    velocity: [0, 0, 0],
    rotation: [0, 0, 0],
    speed: 0,
    health: 200,
    maxHealth: 200,
    shield: 100,
    maxShield: 100,
    lastDamageTime: 0,
    fuel: 100,
    maxFuel: 100,
    credits: 200,
    score: 0,
    kills: 0,
    careerKills: 0,
    bestScore: 0,
    stars: 0,
    cameraMode: 'chase',
    quickTurnRemaining: 0,

    // Destruction state & blast
    isPlayerDestroyed: false,
    causeOfDeath: '',
    playerExplosionTime: 0,

    // Quests & Mission Directives
    quests: INITIAL_QUESTS,
    completedQuestsCount: 0,
    totalQuestCreditsEarned: 0,

    hullClass: 'viper',
    unlockedHulls: ['viper'],

    currentWeapon: 'pulse_cannon',
    weaponHeat: 0,
    isOverheated: false,
    lastPrimaryShot: 0,
    lastSecondaryShot: 0,
    secondaryAmmo: 3,
    maxSecondaryAmmo: 3,
    secondaryRechargeProgress: 0,
    targetedEntityId: null,

    lastHitTime: 0,
    lastHitType: null,
    damageFlashTime: 0,
    damageAngle: 0,
    missileLockWarningUntil: 0,
    comboCount: 0,
    comboExpiresAt: 0,

    unlockedMods: [],
    equippedMods: [],

    upgrades: { ...DEFAULT_UPGRADES },

    cargo: { iron: 4, titanium: 2, plasma: 0, nova: 0 },
    maxCargoCapacity: 30,

    loadedChunkKeys: getInitialChunkKeys(),
    lastChunkCheckTime: 0,

    currentSectorCoord: initialCoord,
    currentSector: initialSector,
    discoveredSectors: [initialSector.id],
    securedSectors: [],
    nearbyStationId: null,
    activeLandmarkId: null,
    isWarping: false,
    warpProgress: 0,
    warpTargetCoord: null,

    asteroids: initialAsteroids,
    enemies: [], // Starts with 0 enemies initially!
    collectibles: [],
    projectiles: [],
    particles: [],

    sectorEnemiesDefeated: 0,
    sectorBossSpawned: false,
    sectorBossDefeated: false,
    sectorExplorationTime: 0,
    lastEnemySpawnTime: 0,
    tacticalAlert: null,
    setTacticalAlert: (alert) => set({ tacticalAlert: alert }),

    pilotName: loadStoredPilotName(),
    leaderboard: loadStoredLeaderboard(),
    lastRecordedRunId: null,

    activeModal: 'none',
    previousModal: 'none',
    modalStack: [],
    controls: { ...EMPTY_CONTROLS },
    audioInitialized: false,
    autoAimEnabled: true,
    mouseSensitivity: 1.0,
    masterVolume: 1.0,
    musicVolume: 0.90,
    sfxVolume: 0.95,
    musicTheme: 'adaptive',
    isMuted: false,

    startGame: () => {
      const s = get();
      const targetCoord = s.currentSectorCoord || [0, 0, 0];
      const sector = generateSectorData(targetCoord);
      const asts = generateSectorAsteroids(sector);
      const hullInfo = HULL_CATALOG.find((h) => h.id === s.hullClass) || HULL_CATALOG[0];
      const maxHealth = hullInfo.baseHealth + s.upgrades.hull * 50;
      const maxShield = hullInfo.baseShield + s.upgrades.shield * 30;
      const maxCargoCapacity = 20 + s.upgrades.cargo * 15;
      const maxFuel = 80 + s.upgrades.engine * 20;

      set({
        isGameActive: true,
        activeModal: 'none',
        previousModal: 'none',
        modalStack: [],
        controls: { ...EMPTY_CONTROLS },
        position: [0, 0, 60],
        velocity: [0, 0, -30],
        rotation: [0, 0, 0],
        speed: 30,
        health: maxHealth,
        maxHealth,
        shield: maxShield,
        maxShield,
        lastDamageTime: 0,
        fuel: maxFuel,
        maxFuel,
        maxCargoCapacity,
        score: 0,
        kills: 0,
        weaponHeat: 0,
        isOverheated: false,
        lastPrimaryShot: 0,
        lastSecondaryShot: 0,
        secondaryAmmo: s.maxSecondaryAmmo,
        secondaryRechargeProgress: 0,
        targetedEntityId: null,
        lastHitTime: 0,
        lastHitType: null,
        damageFlashTime: 0,
        missileLockWarningUntil: 0,
        comboCount: 0,
        comboExpiresAt: 0,
        nearbyStationId: null,
        activeLandmarkId: null,
        enemies: [],
        asteroids: asts,
        loadedChunkKeys: getInitialChunkKeys(),
        lastChunkCheckTime: 0,
        currentSector: sector,
        currentSectorCoord: targetCoord,
        isWarping: false,
        warpProgress: 0,
        warpTargetCoord: null,
        projectiles: [],
        particles: [],
        collectibles: [],
        sectorEnemiesDefeated: 0,
        sectorBossSpawned: false,
        sectorBossDefeated: false,
        sectorExplorationTime: 0,
        lastEnemySpawnTime: Date.now() + 3000,
        tacticalAlert: null,
        isPlayerDestroyed: false,
        causeOfDeath: '',
        playerExplosionTime: 0,
        quickTurnRemaining: 0,
        lastRecordedRunId: null
      });
    },

    exitToMenu: () => {
      soundManager.silenceEngine();
      set({
        isGameActive: false,
        isPlayerDestroyed: false,
        isWarping: false,
        warpProgress: 0,
        warpTargetCoord: null,
        activeModal: 'none',
        previousModal: 'none',
        modalStack: [],
        controls: { ...EMPTY_CONTROLS },
        enemies: [],
        projectiles: [],
        particles: [],
        collectibles: [],
        tacticalAlert: null,
        targetedEntityId: null
      });
    },

    // -------------------------------------------------------------
    // PLAYER SHIP DESTRUCTION SEQUENCE & BLAST
    // -------------------------------------------------------------
    triggerPlayerDestruction: (cause: string) => {
      const s = get();
      if (s.isPlayerDestroyed) return;
      const now = Date.now();
      const [px, py, pz] = s.position;

      soundManager.playPlayerShipExplosion();
      soundManager.silenceEngine();

      // Create explosion blast particles
      const burstParticles: ParticleEntity[] = [...s.particles];
      for (let i = 0; i < 80; i++) {
        const pSpeed = 16 + Math.random() * 85;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        const vx = pSpeed * Math.sin(phi) * Math.cos(theta);
        const vy = pSpeed * Math.sin(phi) * Math.sin(theta);
        const vz = pSpeed * Math.cos(phi);

        burstParticles.push({
          id: `player-blast-${Math.random()}`,
          position: [px, py, pz],
          velocity: [vx, vy, vz],
          color: i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? '#f59e0b' : i % 4 === 2 ? '#ef4444' : '#fbbf24',
          size: 2.0 + Math.random() * 3.4,
          life: 0.9 + Math.random() * 0.9,
          maxLife: 1.8
        });
      }

      const newCareerKills = (s.careerKills || 0) + s.kills;
      const newBestScore = Math.max(s.bestScore || 0, s.score);

      set({
        health: 0,
        shield: 0,
        speed: 0,
        velocity: [0, 0, 0],
        controls: { ...EMPTY_CONTROLS },
        careerKills: newCareerKills,
        bestScore: newBestScore,
        isPlayerDestroyed: true,
        causeOfDeath: cause,
        playerExplosionTime: now,
        particles: burstParticles,
        tacticalAlert: {
          id: `fatal-player-${now}`,
          message: 'HULL DESTROYED',
          subtext: cause.toUpperCase(),
          type: 'hostile',
          expiresAt: now + 5000
        }
      });
      get().saveGame();

      // Allow the 3D blast to play out before showing debrief
      setTimeout(() => {
        const cur = get();
        if (cur.isPlayerDestroyed && cur.playerExplosionTime === now) {
          cur.addLeaderboardEntry();
          set({
            isGameActive: false,
            activeModal: 'gameOver',
            modalStack: []
          });
        }
      }, 1750);
    },

    // -------------------------------------------------------------
    // QUEST & DIRECTIVES SYSTEM
    // -------------------------------------------------------------
    updateQuestProgress: (type: QuestType, amount = 1) => {
      const s = get();
      let totalCreditsEarned = s.totalQuestCreditsEarned || 0;
      let completedCount = s.completedQuestsCount || 0;
      let currentCredits = s.credits;
      let anyChanged = false;

      const updatedQuests = s.quests.map((q) => {
        if (q.type === type && !q.isCompleted) {
          anyChanged = true;
          const newProgress = Math.min(q.target, q.progress + amount);
          if (newProgress >= q.target) {
            // Quest completed!
            currentCredits += q.rewardCredits;
            totalCreditsEarned += q.rewardCredits;
            completedCount += 1;

            soundManager.playQuestComplete();
            s.setTacticalAlert({
              id: `quest-complete-${Date.now()}`,
              message: 'TACTICAL DIRECTIVE COMPLETED!',
              subtext: `+${q.rewardCredits.toLocaleString()} CR CLAIMED // ${q.title.toUpperCase()}`,
              type: 'victory',
              expiresAt: Date.now() + 6500
            });

            return {
              ...q,
              progress: newProgress,
              isCompleted: true
            };
          }
          return { ...q, progress: newProgress };
        }
        return q;
      });

      if (!anyChanged) return;

      // Replace completed quests with fresh procedural directives so 3 are always active
      const finalQuests: Quest[] = [];
      for (const q of updatedQuests) {
        if (q.isCompleted) {
          finalQuests.push(generateNewQuest(finalQuests.map((x) => x.id)));
        } else {
          finalQuests.push(q);
        }
      }

      set({
        quests: finalQuests,
        credits: currentCredits,
        totalQuestCreditsEarned: totalCreditsEarned,
        completedQuestsCount: completedCount
      });
      if (debouncedSaveTimer) window.clearTimeout(debouncedSaveTimer);
      debouncedSaveTimer = window.setTimeout(() => {
        debouncedSaveTimer = null;
        get().saveGame();
      }, 1200);
    },

    initAudio: () => {
      soundManager.init();
      const s = get();
      soundManager.setVolume(s.masterVolume);
      soundManager.setMusicVolume(s.musicVolume);
      soundManager.setSfxVolume(s.sfxVolume);
      soundManager.setMusicTheme(s.musicTheme);
      soundManager.setMute(s.isMuted);
      soundManager.resumeAudio().catch(() => {});
      set({ audioInitialized: true });
    },

    setMasterVolume: (val: number) => {
      soundManager.setVolume(val);
      soundManager.resumeAudio().catch(() => {});
      set({ masterVolume: val });
      get().saveGame();
    },

    setMusicVolume: (val: number) => {
      soundManager.setMusicVolume(val);
      soundManager.resumeAudio().catch(() => {});
      set({ musicVolume: val });
      get().saveGame();
    },

    setSfxVolume: (val: number) => {
      soundManager.setSfxVolume(val);
      soundManager.resumeAudio().catch(() => {});
      set({ sfxVolume: val });
      get().saveGame();
    },

    setMusicTheme: (theme: MusicTheme) => {
      soundManager.setMusicTheme(theme);
      soundManager.resumeAudio().catch(() => {});
      set({ musicTheme: theme });
      get().saveGame();
    },

    toggleMute: () => {
      const next = !get().isMuted;
      soundManager.setMute(next);
      if (!next) {
        soundManager.resumeAudio().catch(() => {});
      }
      set({ isMuted: next });
      get().saveGame();
    },

    setControls: (ctrls) => {
      set((state) => ({
        controls: { ...state.controls, ...ctrls }
      }));
    },

    resetControls: () => {
      set({ controls: { ...EMPTY_CONTROLS } });
    },

    setCameraMode: (mode) => set({ cameraMode: mode }),
    toggleCameraMode: () => set((s) => ({ cameraMode: s.cameraMode === 'chase' ? 'cockpit' : 'chase' })),

    quickTurn180: () => {
      const s = get();
      if (!s.isGameActive || s.isPlayerDestroyed || s.quickTurnRemaining > 0) return;
      soundManager.playUI('click');
      set({ quickTurnRemaining: Math.PI });
    },

    selectHull: (hull) => {
      const s = get();
      if (!s.unlockedHulls.includes(hull)) {
        soundManager.playUI('error');
        return;
      }
      soundManager.playUI('purchase');
      const hullInfo = HULL_CATALOG.find((h) => h.id === hull) || HULL_CATALOG[0];
      const maxHealth = hullInfo.baseHealth + s.upgrades.hull * 50;
      const maxShield = hullInfo.baseShield + s.upgrades.shield * 30;

      set({
        hullClass: hull,
        maxHealth,
        health: Math.min(s.health, maxHealth),
        maxShield,
        shield: Math.min(s.shield, maxShield)
      });
      get().saveGame();
    },

    unlockHull: (hull) => {
      const s = get();
      if (s.unlockedHulls.includes(hull)) return true;
      const hullInfo = HULL_CATALOG.find((h) => h.id === hull);
      if (!hullInfo) return false;

      if (s.stars < hullInfo.requiredStars) {
        soundManager.playUI('error');
        return false;
      }

      soundManager.playUI('purchase');
      const newUnlocked = [...s.unlockedHulls, hull];
      const maxHealth = hullInfo.baseHealth + s.upgrades.hull * 50;
      const maxShield = hullInfo.baseShield + s.upgrades.shield * 30;

      set({
        unlockedHulls: newUnlocked,
        hullClass: hull,
        maxHealth,
        health: maxHealth,
        maxShield,
        shield: maxShield
      });
      get().saveGame();
      return true;
    },

    setTargetedEntity: (id) => set({ targetedEntityId: id }),

    cycleTarget: () => {
      const s = get();
      if (s.enemies.length === 0) {
        set({ targetedEntityId: null });
        return;
      }
      const [px, py, pz] = s.position;
      const sorted = [...s.enemies].sort((a, b) => {
        const da = (a.position[0] - px) ** 2 + (a.position[1] - py) ** 2 + (a.position[2] - pz) ** 2;
        const db = (b.position[0] - px) ** 2 + (b.position[1] - py) ** 2 + (b.position[2] - pz) ** 2;
        return da - db;
      });
      const curIdx = sorted.findIndex((e) => e.id === s.targetedEntityId);
      const next = sorted[(curIdx + 1) % sorted.length];
      soundManager.playUI('click');
      set({ targetedEntityId: next.id });
    },

    switchWeapon: (weapon) => {
      soundManager.playUI('click');
      set({ currentWeapon: weapon });
    },

    cycleWeapon: () => {
      const weapons: WeaponType[] = ['pulse_cannon', 'bullet', 'laser', 'missile', 'mini_missile'];
      const cur = get().currentWeapon;
      const nextIdx = (weapons.indexOf(cur) + 1) % weapons.length;
      soundManager.playUI('click');
      set({ currentWeapon: weapons[nextIdx] });
    },

    openModal: (modal) => {
      soundManager.playUI('click');
      set((s) => {
        if (s.activeModal === modal) return {};
        const nextStack =
          s.activeModal !== 'none'
            ? [...s.modalStack, s.activeModal]
            : s.modalStack;
        return {
          previousModal: s.activeModal,
          modalStack: nextStack,
          activeModal: modal,
          controls: { ...EMPTY_CONTROLS }
        };
      });
    },

    closeModal: () => {
      soundManager.playUI('click');
      set((s) => {
        if (s.modalStack.length > 0) {
          const stack = [...s.modalStack];
          const prev = stack.pop()!;
          return {
            activeModal: prev,
            previousModal: 'none',
            modalStack: stack,
            controls: { ...EMPTY_CONTROLS }
          };
        }
        return {
          activeModal: 'none',
          previousModal: 'none',
          modalStack: [],
          controls: { ...EMPTY_CONTROLS }
        };
      });
    },

    setPilotName: (name: string) => {
      const trimmed = name.trim() || 'PILOT-01';
      try {
        localStorage.setItem(PILOT_NAME_STORAGE_KEY, trimmed);
      } catch {}
      set({ pilotName: trimmed });
    },

    addLeaderboardEntry: (override?: Partial<LeaderboardEntry>) => {
      const s = get();
      const hullInfo = HULL_CATALOG.find((h) => h.id === s.hullClass) || HULL_CATALOG[0];
      const entry: LeaderboardEntry = {
        id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        pilotName: override?.pilotName || s.pilotName || 'PILOT-01',
        score: override?.score ?? s.score,
        kills: override?.kills ?? s.kills,
        sectorName: override?.sectorName || s.currentSector?.name || 'Sol Primus',
        hullName: override?.hullName || hullInfo.name,
        credits: override?.credits ?? s.credits,
        timestamp: override?.timestamp ?? Date.now()
      };

      const updated = [...s.leaderboard, entry].sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.kills - a.kills;
      });

      try {
        localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(updated));
      } catch {}

      set({ leaderboard: updated, lastRecordedRunId: entry.id });
      return entry;
    },

    clearLeaderboard: () => {
      try {
        localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify([]));
      } catch {}
      set({ leaderboard: [], lastRecordedRunId: null });
    },

    togglePause: () => {
      const s = get();
      if (!s.isGameActive || s.isPlayerDestroyed) return;
      soundManager.playUI('click');
      if (s.activeModal === 'pause') {
        s.closeModal();
      } else if (s.activeModal === 'none') {
        s.openModal('pause');
      }
    },

    saveGame: () => {
      const s = get();
      try {
        const data = {
          credits: s.credits,
          careerKills: s.careerKills,
          bestScore: s.bestScore,
          stars: s.stars,
          hullClass: s.hullClass,
          unlockedHulls: s.unlockedHulls,
          unlockedMods: s.unlockedMods,
          equippedMods: s.equippedMods,
          upgrades: s.upgrades,
          cargo: s.cargo,
          currentSectorCoord: s.currentSectorCoord,
          discoveredSectors: s.discoveredSectors,
          securedSectors: s.securedSectors,
          quests: s.quests,
          completedQuestsCount: s.completedQuestsCount,
          totalQuestCreditsEarned: s.totalQuestCreditsEarned,
          masterVolume: s.masterVolume,
          musicVolume: s.musicVolume,
          sfxVolume: s.sfxVolume,
          musicTheme: s.musicTheme,
          isMuted: s.isMuted
        };
        localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // ignore
      }
    },

    loadGame: () => {
      try {
        const raw = localStorage.getItem(SAVE_STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object') return;

        const hullInfo = HULL_CATALOG.find((h) => h.id === data.hullClass) || HULL_CATALOG[0];
        const upg = data.upgrades || DEFAULT_UPGRADES;
        const maxHealth = hullInfo.baseHealth + (upg.hull || 1) * 50;
        const maxShield = hullInfo.baseShield + (upg.shield || 1) * 30;
        const maxCargo = 20 + (upg.cargo || 1) * 15;
        const maxFuel = 80 + (upg.engine || 1) * 20;

        const clampVol = (v: unknown, def: number) =>
          typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : def;
        const masterVol = clampVol(data.masterVolume, 1.0);
        const musicVol = clampVol(data.musicVolume, 0.90);
        const sfxVol = clampVol(data.sfxVolume, 0.95);
        const validThemes: MusicTheme[] = ['adaptive', 'ambient', 'combat', 'off', 'math_trig'];
        const musicTheme = (validThemes.includes(data.musicTheme) ? data.musicTheme : 'adaptive') as MusicTheme;
        const isMuted = Boolean(data.isMuted);

        const sectorCoord: [number, number, number] =
          Array.isArray(data.currentSectorCoord) && data.currentSectorCoord.length === 3
            ? data.currentSectorCoord
            : [0, 0, 0];
        const sector = generateSectorData(sectorCoord);

        soundManager.setVolume(masterVol);
        soundManager.setMusicVolume(musicVol);
        soundManager.setSfxVolume(sfxVol);
        soundManager.setMusicTheme(musicTheme);
        soundManager.setMute(isMuted);

        set({
          credits: typeof data.credits === 'number' ? data.credits : 200,
          careerKills: typeof data.careerKills === 'number' ? data.careerKills : 0,
          bestScore: typeof data.bestScore === 'number' ? data.bestScore : 0,
          stars: typeof data.stars === 'number' ? data.stars : 0,
          hullClass: data.hullClass || 'viper',
          unlockedHulls: Array.isArray(data.unlockedHulls) ? data.unlockedHulls : ['viper'],
          unlockedMods: Array.isArray(data.unlockedMods) ? data.unlockedMods : [],
          equippedMods: Array.isArray(data.equippedMods) ? data.equippedMods : [],
          upgrades: upg,
          cargo: data.cargo || { iron: 4, titanium: 2, plasma: 0, nova: 0 },
          currentSectorCoord: sectorCoord,
          currentSector: sector,
          discoveredSectors: Array.isArray(data.discoveredSectors) ? data.discoveredSectors : ['sector-0-0-0'],
          securedSectors: Array.isArray(data.securedSectors) ? data.securedSectors : [],
          quests: Array.isArray(data.quests) && data.quests.length > 0 ? data.quests : INITIAL_QUESTS,
          completedQuestsCount: typeof data.completedQuestsCount === 'number' ? data.completedQuestsCount : 0,
          totalQuestCreditsEarned: typeof data.totalQuestCreditsEarned === 'number' ? data.totalQuestCreditsEarned : 0,
          masterVolume: masterVol,
          musicVolume: musicVol,
          sfxVolume: sfxVol,
          musicTheme,
          isMuted,
          maxHealth,
          health: maxHealth,
          maxShield,
          shield: maxShield,
          maxCargoCapacity: maxCargo,
          maxFuel,
          fuel: maxFuel
        });
      } catch {
        // ignore
      }
    },

    resetGame: () => {
      try {
        localStorage.removeItem(SAVE_STORAGE_KEY);
      } catch {
        // ignore
      }
      const initial = generateSectorData([0, 0, 0]);
      set({
        isGameActive: false,
        isPlayerDestroyed: false,
        position: [0, 0, 80],
        velocity: [0, 0, 0],
        rotation: [0, 0, 0],
        speed: 0,
        health: 200,
        maxHealth: 200,
        shield: 100,
        maxShield: 100,
        lastDamageTime: 0,
        fuel: 100,
        maxFuel: 100,
        credits: 200,
        score: 0,
        kills: 0,
        careerKills: 0,
        bestScore: 0,
        stars: 0,
        hullClass: 'viper',
        unlockedHulls: ['viper'],
        unlockedMods: [],
        equippedMods: [],
        upgrades: { ...DEFAULT_UPGRADES },
        cargo: { iron: 4, titanium: 2, plasma: 0, nova: 0 },
        maxCargoCapacity: 30,
        currentSectorCoord: [0, 0, 0],
        currentSector: initial,
        discoveredSectors: [initial.id],
        securedSectors: [],
        nearbyStationId: null,
        activeLandmarkId: null,
        asteroids: generateInitialSectorAsteroids(),
        enemies: [],
        sectorEnemiesDefeated: 0,
        sectorBossSpawned: false,
        sectorBossDefeated: false,
        sectorExplorationTime: 0,
        lastEnemySpawnTime: 0,
        tacticalAlert: null,
        collectibles: [],
        projectiles: [],
        particles: [],
        quests: INITIAL_QUESTS,
        completedQuestsCount: 0,
        totalQuestCreditsEarned: 0,
        activeModal: 'none',
        modalStack: [],
        controls: { ...EMPTY_CONTROLS }
      });
    },

    dockAtStation: () => {
      const s = get();
      if (!s.isGameActive || s.isPlayerDestroyed || !s.nearbyStationId) return;
      soundManager.playResourcePickup();
      set({
        health: s.maxHealth,
        shield: s.maxShield,
        fuel: s.maxFuel,
        secondaryAmmo: s.maxSecondaryAmmo,
        secondaryRechargeProgress: 0,
        tacticalAlert: {
          id: `dock-${Date.now()}`,
          message: 'DOCKED // SHIP RESUPPLIED',
          subtext: 'HULL, SHIELDS & ORDNANCE RESTORED',
          type: 'victory',
          expiresAt: Date.now() + 3500
        }
      });
      s.openModal('hangar');
      s.saveGame();
    },

    unlockMod: (id) => {
      const s = get();
      if (s.unlockedMods.includes(id)) return true;
      const mod = SHIP_MODS_CATALOG.find((m) => m.id === id);
      if (!mod || s.credits < mod.cost) {
        soundManager.playUI('error');
        return false;
      }
      soundManager.playUI('purchase');
      const nextUnlocked = [...s.unlockedMods, id];
      const nextEquipped = s.equippedMods.length < 3 ? [...s.equippedMods, id] : s.equippedMods;
      set({
        credits: s.credits - mod.cost,
        unlockedMods: nextUnlocked,
        equippedMods: nextEquipped
      });
      get().saveGame();
      return true;
    },

    toggleMod: (id) => {
      const s = get();
      if (!s.unlockedMods.includes(id)) {
        soundManager.playUI('error');
        return;
      }
      soundManager.playUI('click');
      if (s.equippedMods.includes(id)) {
        set({ equippedMods: s.equippedMods.filter((m) => m !== id) });
      } else {
        const next = s.equippedMods.length >= 3 ? [...s.equippedMods.slice(1), id] : [...s.equippedMods, id];
        set({ equippedMods: next });
      }
      get().saveGame();
    },

    buyUpgrade: (category) => {
      const s = get();
      const currentTier = s.upgrades[category];
      if (currentTier >= 5) {
        soundManager.playUI('error');
        return false;
      }
      const nextTier = currentTier + 1;
      const cost = UPGRADE_COSTS[category][nextTier - 1];

      if (s.credits < cost) {
        soundManager.playUI('error');
        return false;
      }

      soundManager.playUI('purchase');
      const newUpgrades = { ...s.upgrades, [category]: nextTier };

      const hullInfo = HULL_CATALOG.find((h) => h.id === s.hullClass) || HULL_CATALOG[0];
      const maxHealth = hullInfo.baseHealth + newUpgrades.hull * 50;
      const maxShield = hullInfo.baseShield + newUpgrades.shield * 30;
      const maxCargoCapacity = 20 + newUpgrades.cargo * 15;
      const maxFuel = 80 + newUpgrades.engine * 20;

      set({
        credits: s.credits - cost,
        upgrades: newUpgrades,
        maxHealth,
        health: Math.min(s.health + 50, maxHealth),
        maxShield,
        maxCargoCapacity,
        maxFuel
      });

      get().saveGame();
      return true;
    },

    sellCargo: (mineral, amount) => {
      const s = get();
      const available = s.cargo[mineral] || 0;
      const qty = amount !== undefined ? Math.min(amount, available) : available;
      if (qty <= 0) return;

      const price = MINERAL_PRICES[mineral];
      const earnings = qty * price;
      soundManager.playUI('purchase');

      set({
        credits: s.credits + earnings,
        cargo: {
          ...s.cargo,
          [mineral]: available - qty
        }
      });
      get().saveGame();
    },

    sellAllCargo: () => {
      const s = get();
      let earnings = 0;
      (Object.keys(s.cargo) as Array<keyof typeof s.cargo>).forEach((min) => {
        earnings += (s.cargo[min] || 0) * MINERAL_PRICES[min];
      });
      if (earnings <= 0) return;
      soundManager.playUI('purchase');
      set({
        credits: s.credits + earnings,
        cargo: { iron: 0, titanium: 0, plasma: 0, nova: 0 }
      });
      get().saveGame();
    },

    repairShip: () => {
      const s = get();
      const missingHealth = s.maxHealth - s.health;
      if (missingHealth <= 0) return;
      const cost = Math.ceil(missingHealth * 0.8);
      if (s.credits < cost) {
        soundManager.playUI('error');
        return;
      }
      soundManager.playUI('purchase');
      set({
        credits: s.credits - cost,
        health: s.maxHealth,
        shield: s.maxShield
      });
      get().saveGame();
    },

    startWarpToSector: (coord) => {
      const s = get();
      if (s.isWarping) return;
      soundManager.playWarpJump();

      // If on main menu (not yet in flight), set destination sector immediately
      if (!s.isGameActive) {
        const targetSector = generateSectorData(coord);
        const discovered = Array.from(new Set([...s.discoveredSectors, targetSector.id]));
        set({
          currentSectorCoord: coord,
          currentSector: targetSector,
          discoveredSectors: discovered,
          asteroids: generateSectorAsteroids(targetSector),
          activeModal: 'none',
          modalStack: []
        });
        get().saveGame();
        return;
      }

      set({
        isWarping: true,
        warpProgress: 0,
        warpTargetCoord: coord,
        activeModal: 'none',
        modalStack: [],
        controls: { ...EMPTY_CONTROLS },
        tacticalAlert: {
          id: `warp-init-${Date.now()}`,
          message: `WARPING TO SECTOR [${coord[0]}, ${coord[2]}]`,
          subtext: 'HYPERDRIVE ENGAGED',
          type: 'info',
          expiresAt: Date.now() + 3500
        }
      });
    },

    // Central physics, collision, chunk streaming, and combat loop
    updateSimulation: (delta) => {
      const s = get();
      if (!s.isGameActive || s.activeModal !== 'none') {
        soundManager.silenceEngine();
        return;
      }

      const dt = Math.min(delta, 0.1);
      const now = Date.now();

      // If player ship is destroyed and waiting for debrief screen, update explosion particles
      if (s.isPlayerDestroyed) {
        soundManager.silenceEngine();
        const updatedParticles: ParticleEntity[] = [];
        for (const pt of s.particles) {
          const ptLife = pt.life - dt;
          if (ptLife > 0) {
            updatedParticles.push({
              ...pt,
              position: [
                pt.position[0] + pt.velocity[0] * dt,
                pt.position[1] + pt.velocity[1] * dt,
                pt.position[2] + pt.velocity[2] * dt
              ],
              life: ptLife
            });
          }
        }
        set({ particles: updatedParticles });
        return;
      }

      // Handle Supersonic Warp Sequence
      if (s.isWarping && s.warpTargetCoord) {
        const newProgress = s.warpProgress + dt * 0.65;
        if (newProgress >= 1) {
          soundManager.playSonicBoom();
          const targetSector = generateSectorData(s.warpTargetCoord);
          const asteroids = generateSectorAsteroids(targetSector);
          const discovered = Array.from(new Set([...s.discoveredSectors, targetSector.id]));

          set({
            isWarping: false,
            warpProgress: 0,
            warpTargetCoord: null,
            currentSectorCoord: s.warpTargetCoord,
            currentSector: targetSector,
            discoveredSectors: discovered,
            nearbyStationId: null,
            activeLandmarkId: null,
            missileLockWarningUntil: 0,
            position: [0, 0, 80],
            velocity: [0, 0, -30],
            asteroids,
            loadedChunkKeys: getInitialChunkKeys(),
            lastChunkCheckTime: 0,
            enemies: [],
            targetedEntityId: null,
            sectorEnemiesDefeated: 0,
            sectorBossSpawned: false,
            sectorBossDefeated: false,
            sectorExplorationTime: 0,
            lastEnemySpawnTime: now + 3500,
            tacticalAlert: {
              id: `warp-in-${now}`,
              message: `ARRIVED: ${targetSector.name.toUpperCase()}`,
              subtext: `${targetSector.modifierLabel.toUpperCase()} // THREAT LEVEL ${targetSector.dangerLevel}/5`,
              type: 'info',
              expiresAt: now + 4500
            },
            collectibles: [],
            projectiles: []
          });
          get().updateQuestProgress('warp_sector', 1);
          get().saveGame();
          return;
        } else {
          set({ warpProgress: newProgress });
          return;
        }
      }

      const hullInfo = HULL_CATALOG.find((h) => h.id === s.hullClass) || HULL_CATALOG[0];
      const equippedMods = s.equippedMods;
      const hasMod = (id: ShipModId) => equippedMods.includes(id);
      const sectorMod = s.currentSector.modifier;
      const isDenseBelt = sectorMod === 'debris_belt';
      const isIonStorm = sectorMod === 'ion_storm';
      const isSolarFlare = sectorMod === 'solar_flare';
      const isHighPiracy = sectorMod === 'high_piracy';
      const speedMod = hasMod('afterburner_cap') ? 1.15 : 1.0;

      let tacticalAlert = s.tacticalAlert;
      if (tacticalAlert && now > tacticalAlert.expiresAt) {
        tacticalAlert = null;
      }

      const newExplorationTime = s.sectorExplorationTime + dt;
      let sectorEnemiesDefeated = s.sectorEnemiesDefeated;
      let sectorBossSpawned = s.sectorBossSpawned;
      let sectorBossDefeated = s.sectorBossDefeated;
      let lastEnemySpawnTime = s.lastEnemySpawnTime;
      let lastDamageTime = s.lastDamageTime || 0;
      let lastHitTime = s.lastHitTime;
      let lastHitType = s.lastHitType;
      let damageFlashTime = s.damageFlashTime;
      let damageAngle = s.damageAngle;
      let missileLockWarningUntil = s.missileLockWarningUntil;
      let comboCount = s.comboCount;
      let comboExpiresAt = s.comboExpiresAt;
      if (comboCount > 0 && now > comboExpiresAt) {
        comboCount = 0;
      }
      let securedSectors = s.securedSectors;
      let currentSector = s.currentSector;
      let landmarksCloned = false;
      const ensureLandmarksCloned = () => {
        if (!landmarksCloned) {
          currentSector = {
            ...currentSector,
            landmarks: (currentSector.landmarks || []).map((l) => ({ ...l }))
          };
          landmarksCloned = true;
        }
      };

      // -------------------------------------------------------------
      // FLIGHT DYNAMICS & CONTROLS (WASD + MOUSE DRAG)
      // -------------------------------------------------------------
      const { controls, upgrades } = s;
      const engineTier = upgrades.engine;
      // Controlled, grounded fighter flight speed
      const baseMaxSpeed = (48 + engineTier * 14) * hullInfo.speedMultiplier * speedMod;
      const boostMultiplier = 1.7;
      const maxSpd = controls.boost && s.fuel > 5 ? baseMaxSpeed * boostMultiplier : baseMaxSpeed;
      const accel = (45 + engineTier * 12) * hullInfo.speedMultiplier * speedMod;

      // Pitch, Yaw, Roll from mouse drag and joystick
      let [pitch, yaw, roll] = s.rotation;
      const turnSpeed = 2.0 * s.mouseSensitivity * hullInfo.agilityMultiplier;

      // Mouse is an impulse delta (perfect for laptop/desktop)
      const mouseRotY = controls.mouseX * 0.0018 * turnSpeed;
      const mouseRotX = -controls.mouseY * 0.0018 * turnSpeed;

      // Mobile joystick dual-zone steering:
      // Zone 1 (< 0.55 deflection): low sensitivity for fine crosshair aiming ("low joystick sensitivity is good")
      // Zone 2 (>= 0.55 deflection): exponential turn speed ramp (up to 2.40) so players can whip around 180° fast!
      const joyDeflection = Math.hypot(controls.joystickX, controls.joystickY);
      let joyYawSensitivity = 0.50; // Base precision sensitivity
      if (joyDeflection > 0.55) {
        const rimT = Math.min(1, (joyDeflection - 0.55) / 0.45);
        joyYawSensitivity = 0.50 + Math.pow(rimT, 1.8) * 1.90; // ramps up to 2.40 at full rim deflection
      }

      // Non-linear response curve: small thumb nudges are smooth & subtle, full deflection turns steadily
      const stickX = Math.sign(controls.joystickX) * Math.pow(Math.abs(controls.joystickX), 1.25);
      const stickY = Math.sign(controls.joystickY) * Math.pow(Math.abs(controls.joystickY), 1.25);

      const stickYawRate = 1.45 * turnSpeed * joyYawSensitivity * dt;
      const stickPitchRate = 1.35 * turnSpeed * 0.50 * dt; // Pitch sensitivity remains controlled so it doesn't slam into pitch limits

      const stickRotY = stickX * stickYawRate;
      // Moving joystick UP (controls.joystickY > 0) pitches UP (+rotX); moving DOWN (controls.joystickY < 0) pitches DOWN (-rotX)
      const stickRotX = stickY * stickPitchRate;

      // Handle Quick 180° Tactical Reverse Maneuver
      let quickTurnDelta = 0;
      let quickTurnRemaining = s.quickTurnRemaining;
      if (quickTurnRemaining > 0) {
        // Rotates 180° (Math.PI) rapidly over ~0.38 seconds
        const turnStep = Math.min(quickTurnRemaining, dt * 8.5);
        quickTurnDelta = turnStep;
        quickTurnRemaining -= turnStep;
      }

      const rotY = mouseRotY + stickRotY + quickTurnDelta;
      const rotX = mouseRotX + stickRotX;

      yaw -= rotY;
      pitch = Math.max(-1.38, Math.min(1.38, pitch + rotX));

      // Natural banking roll without wild oscillation, with evasive roll during quick turn
      let targetRoll = -rotY * 8;
      if (quickTurnDelta > 0) {
        targetRoll = -1.35; // tactical banking tilt while whipping around
      }
      if (controls.rollLeft) targetRoll += 0.8;
      if (controls.rollRight) targetRoll -= 0.8;
      roll += (targetRoll - roll) * Math.min(1, dt * 5.5);

      // Direction vectors
      const fwdX = -Math.sin(yaw) * Math.cos(pitch);
      const fwdY = Math.sin(pitch);
      const fwdZ = -Math.cos(yaw) * Math.cos(pitch);

      const rightX = Math.cos(yaw);
      const rightY = 0;
      const rightZ = -Math.sin(yaw);

      const upX = -fwdY * rightZ;
      const upY = fwdZ * rightX - fwdX * rightZ;
      const upZ = fwdX * rightY - fwdY * rightX;

      let [vx, vy, vz] = s.velocity;

      // WASD Thrust Input - Forward only (S key or dedicated brake button is strictly for braking)
      let thrustInput = 0;
      if (controls.forward) thrustInput += 1;
      if (controls.joystickY > 0.25) thrustInput += Math.min(1, controls.joystickY);

      // S key or dedicated Brake button acts strictly as active airbrake
      const isBraking = controls.backward || controls.brake;

      let fuel = s.fuel;
      const isBoosting = controls.boost && fuel > 5 && thrustInput > 0;
      const fuelRegenRate = hasMod('afterburner_cap') ? 21 : 15;
      if (isBoosting) {
        fuel = Math.max(0, fuel - dt * 24);
      } else {
        fuel = Math.min(s.maxFuel, fuel + dt * fuelRegenRate);
      }

      if (thrustInput > 0) {
        const force = thrustInput * accel * (isBoosting ? 2.3 : 1.0) * dt;
        vx += fwdX * force;
        vy += fwdY * force;
        vz += fwdZ * force;
      }

      // Strafe and Ascend
      if (controls.strafeLeft) {
        vx -= rightX * accel * 0.75 * dt;
        vz -= rightZ * accel * 0.75 * dt;
      }
      if (controls.strafeRight) {
        vx += rightX * accel * 0.75 * dt;
        vz += rightZ * accel * 0.75 * dt;
      }
      if (controls.ascend) {
        vx += upX * accel * 0.75 * dt;
        vy += upY * accel * 0.75 * dt;
        vz += upZ * accel * 0.75 * dt;
      }
      if (controls.descend) {
        vx -= upX * accel * 0.75 * dt;
        vy -= upY * accel * 0.75 * dt;
        vz -= upZ * accel * 0.75 * dt;
      }

      // Default cruising speed is 30 (displays as 108 KM/H: 30 * 3.6 = 108)
      const MIN_SPEED = 30;
      let curSpeed = Math.sqrt(vx * vx + vy * vy + vz * vz);
      if (curSpeed < 0.1) {
        vx = fwdX * MIN_SPEED;
        vy = fwdY * MIN_SPEED;
        vz = fwdZ * MIN_SPEED;
        curSpeed = MIN_SPEED;
      }

      // Smooth aerodynamic flight alignment: momentum aligns smoothly with ship nose
      const alignRate = Math.min(1, 4.5 * dt);
      const targetSpeed = Math.max(MIN_SPEED, Math.min(maxSpd, curSpeed));
      vx = vx * (1 - alignRate) + fwdX * targetSpeed * alignRate;
      vy = vy * (1 - alignRate) + fwdY * targetSpeed * alignRate;
      vz = vz * (1 - alignRate) + fwdZ * targetSpeed * alignRate;
      curSpeed = Math.sqrt(vx * vx + vy * vy + vz * vz);

      // Smooth Airbrake / Speed Damping (Never abruptly snaps or chatters)
      if (isBraking && curSpeed > MIN_SPEED) {
        const brakeRate = Math.min(1, 2.5 * dt);
        const newSpeed = Math.max(MIN_SPEED, curSpeed + (MIN_SPEED - curSpeed) * brakeRate);
        const factor = newSpeed / curSpeed;
        vx *= factor;
        vy *= factor;
        vz *= factor;
        curSpeed = newSpeed;
      } else if (curSpeed < MIN_SPEED) {
        const recoverRate = Math.min(1, 4.0 * dt);
        const newSpeed = curSpeed + (MIN_SPEED - curSpeed) * recoverRate;
        const factor = newSpeed / curSpeed;
        vx *= factor;
        vy *= factor;
        vz *= factor;
        curSpeed = newSpeed;
      } else if (curSpeed > maxSpd) {
        const scale = maxSpd / curSpeed;
        vx *= scale;
        vy *= scale;
        vz *= scale;
        curSpeed = maxSpd;
      }

      let px = s.position[0] + vx * dt;
      let py = s.position[1] + vy * dt;
      let pz = s.position[2] + vz * dt;

      soundManager.updateEngine(curSpeed / maxSpd, isBoosting);

      // Tactical shield regeneration after 4.5s out of damage, scaled by shield upgrade tier
      let playerShield = s.shield;
      let playerHealth = s.health;
      if (playerShield < s.maxShield && now - lastDamageTime > 4500) {
        const rechargeRate = 4 + upgrades.shield * 2.5;
        playerShield = Math.min(s.maxShield, playerShield + rechargeRate * dt);
      }

      // Weapon heat & cooling
      let heat = s.weaponHeat;
      let overheated = s.isOverheated;
      if (heat > 0) {
        const coolMult = (hasMod('overclock_cooling') ? 1.4 : 1.0) * (isIonStorm ? 1.25 : 1.0);
        heat = Math.max(0, heat - dt * 28 * coolMult);
        if (heat <= 15 && overheated) {
          overheated = false;
        }
      }

      // Secondary missile salvo ammo recharge (1 charge every 8s)
      let secondaryAmmo = s.secondaryAmmo;
      let secondaryRechargeProgress = s.secondaryRechargeProgress;
      if (secondaryAmmo < s.maxSecondaryAmmo) {
        secondaryRechargeProgress += dt / 8.0;
        if (secondaryRechargeProgress >= 1) {
          secondaryAmmo = Math.min(s.maxSecondaryAmmo, secondaryAmmo + 1);
          secondaryRechargeProgress = secondaryAmmo < s.maxSecondaryAmmo ? secondaryRechargeProgress - 1 : 0;
        }
      } else {
        secondaryRechargeProgress = 0;
      }

      // Clone asteroids lazily only when chunks change or an asteroid takes damage
      const newParticles: ParticleEntity[] = [...s.particles];
      const newCollectibles: CollectibleEntity[] =
        s.collectibles.length > 0 ? s.collectibles.map((c) => ({ ...c })) : [];
      let asteroids: AsteroidEntity[] = s.asteroids;
      let asteroidsCloned = false;
      const cloneAsteroidsOnce = () => {
        if (!asteroidsCloned) {
          asteroids = asteroids.map((a) => ({ ...a }));
          asteroidsCloned = true;
        }
      };
      let enemies: EnemyEntity[] = s.enemies.length > 0 ? s.enemies.map((e) => ({ ...e })) : [];

      // Auto-acquire / validate target lock (closest enemy inside forward cone or within 900m)
      let targetedEntityId = s.targetedEntityId;
      const lockedEnemyValid = targetedEntityId && enemies.some((e) => e.id === targetedEntityId);
      const lockedAstValid = targetedEntityId && asteroids.some((a) => a.id === targetedEntityId);
      const lockedPlanetValid =
        targetedEntityId && (currentSector.planets || []).some((p) => p.id === targetedEntityId);
      const lockedLandmarkValid =
        targetedEntityId && (currentSector.landmarks || []).some((l) => l.id === targetedEntityId && !l.isCompleted);

      if (!lockedEnemyValid && !lockedAstValid && !lockedPlanetValid && !lockedLandmarkValid) {
        targetedEntityId = null;
      }
      if (!lockedEnemyValid && enemies.length > 0) {
        let bestScore = Infinity;
        for (const e of enemies) {
          const edx = e.position[0] - px;
          const edy = e.position[1] - py;
          const edz = e.position[2] - pz;
          const d = Math.sqrt(edx * edx + edy * edy + edz * edz);
          if (d > 1600) continue;
          const dot = (edx * fwdX + edy * fwdY + edz * fwdZ) / Math.max(1, d);
          if (dot > 0.45 || d < 650) {
            const rankScore = d * (1.35 - Math.max(0, dot));
            if (rankScore < bestScore) {
              bestScore = rankScore;
              targetedEntityId = e.id;
            }
          }
        }
      }

      // Compute subtle gimbal aim vector toward locked target if within narrow crosshair cone
      let aimX = fwdX;
      let aimY = fwdY;
      let aimZ = fwdZ;
      if (s.autoAimEnabled && targetedEntityId) {
        const lockedEnm = enemies.find((e) => e.id === targetedEntityId);
        if (lockedEnm) {
          const tdx = lockedEnm.position[0] - px;
          const tdy = lockedEnm.position[1] - py;
          const tdz = lockedEnm.position[2] - pz;
          const tDist = Math.sqrt(tdx * tdx + tdy * tdy + tdz * tdz);
          if (tDist > 1 && tDist < 1200) {
            const nx = tdx / tDist;
            const ny = tdy / tDist;
            const nz = tdz / tDist;
            const dot = nx * fwdX + ny * fwdY + nz * fwdZ;
            if (dot > 0.965) {
              aimX = nx;
              aimY = ny;
              aimZ = nz;
            }
          }
        }
      }

      // -------------------------------------------------------------
      // FIRING WEAPONS (PRIMARY & SECONDARY ATTACK ARSENAL)
      // -------------------------------------------------------------
      const newProjectiles: ProjectileEntity[] = [...s.projectiles];
      let lastPShot = s.lastPrimaryShot;
      let lastSShot = s.lastSecondaryShot;
      const weaponTier = upgrades.weapon;
      const dmgMult = 1 + (weaponTier - 1) * 0.35;
      const curWeapon = s.currentWeapon || 'pulse_cannon';

      // 1. PRIMARY WEAPON FIRE (SPACE / LEFT CLICK)
      if (controls.firePrimary && !overheated) {
        if (curWeapon === 'pulse_cannon' && now - lastPShot > 130) {
          lastPShot = now;
          heat = Math.min(100, heat + 3.8);
          if (heat >= 100) overheated = true;
          soundManager.playKineticFire();

          const offset = 1.7;
          [-offset, offset].forEach((off) => {
            newProjectiles.push({
              id: `proj-pulse-${Math.random()}`,
              type: 'pulse_cannon',
              position: [
                px + rightX * off - upX * 0.2,
                py + rightY * off - upY * 0.2,
                pz + rightZ * off - upZ * 0.2
              ],
              velocity: [aimX * 380 + vx * 0.3, aimY * 380 + vy * 0.3, aimZ * 380 + vz * 0.3],
              damage: 26 * dmgMult,
              isPlayer: true,
              life: 1.6,
              maxLife: 1.6,
              color: '#38bdf8',
              size: 0.95
            });
          });

          if (weaponTier >= 3) {
            newProjectiles.push({
              id: `proj-center-${Math.random()}`,
              type: 'pulse_cannon',
              position: [px + fwdX * 1.2 + upX * 0.1, py + fwdY * 1.2 + upY * 0.1, pz + fwdZ * 1.2 + upZ * 0.1],
              velocity: [aimX * 440 + vx * 0.3, aimY * 440 + vy * 0.3, aimZ * 440 + vz * 0.3],
              damage: 34 * dmgMult,
              isPlayer: true,
              life: 1.6,
              maxLife: 1.6,
              color: '#fef08a',
              size: 1.2
            });
          }
        } else if (curWeapon === 'bullet' && now - lastPShot > 70) {
          lastPShot = now;
          heat = Math.min(100, heat + 1.6);
          if (heat >= 100) overheated = true;
          soundManager.playBulletFire();

          const isLeft = Math.floor(now / 70) % 2 === 0;
          const off = isLeft ? -1.6 : 1.6;
          const spreadX = (Math.random() - 0.5) * 6;
          const spreadY = (Math.random() - 0.5) * 6;
          newProjectiles.push({
            id: `proj-bullet-${Math.random()}`,
            type: 'bullet',
            position: [
              px + rightX * off - upX * 0.2,
              py + rightY * off - upY * 0.2,
              pz + rightZ * off - upZ * 0.2
            ],
            velocity: [
              aimX * 480 + vx * 0.3 + spreadX,
              aimY * 480 + vy * 0.3 + spreadY,
              aimZ * 480 + vz * 0.3
            ],
            damage: 13 * dmgMult,
            isPlayer: true,
            life: 1.4,
            maxLife: 1.4,
            color: '#38bdf8',
            size: 0.95
          });
        } else if (curWeapon === 'laser' && now - lastPShot > 250) {
          lastPShot = now;
          heat = Math.min(100, heat + 6.5);
          if (heat >= 100) overheated = true;
          soundManager.playLaserFire();

          newProjectiles.push({
            id: `proj-laser-${Math.random()}`,
            type: 'laser',
            position: [px + fwdX * 1.5 - upX * 0.1, py + fwdY * 1.5 - upY * 0.1, pz + fwdZ * 1.5 - upZ * 0.1],
            velocity: [aimX * 640 + vx * 0.3, aimY * 640 + vy * 0.3, aimZ * 640 + vz * 0.3],
            damage: 46 * dmgMult,
            isPlayer: true,
            life: 1.8,
            maxLife: 1.8,
            color: '#00f0ff',
            size: 1.3
          });
        } else if (curWeapon === 'missile' && now - lastPShot > 750) {
          lastPShot = now;
          heat = Math.min(100, heat + 12.0);
          if (heat >= 100) overheated = true;
          soundManager.playMissileLaunch();

          const mSpawnX = px + fwdX * 4.2 - upX * 0.3;
          const mSpawnY = py + fwdY * 4.2 - upY * 0.3;
          const mSpawnZ = pz + fwdZ * 4.2 - upZ * 0.3;

          newProjectiles.push({
            id: `proj-missile-${Math.random()}`,
            type: 'missile',
            position: [mSpawnX, mSpawnY, mSpawnZ],
            velocity: [fwdX * 340 + vx * 0.4, fwdY * 340 + vy * 0.4, fwdZ * 340 + vz * 0.4],
            damage: 160 * dmgMult,
            isPlayer: true,
            life: 5.5,
            maxLife: 5.5,
            color: '#38bdf8',
            size: 1.6,
            homingTurnRate: 3.4,
            targetId: targetedEntityId || undefined
          });
        } else if (curWeapon === 'mini_missile' && now - lastPShot > 550) {
          lastPShot = now;
          heat = Math.min(100, heat + 9.0);
          if (heat >= 100) overheated = true;
          soundManager.playMiniMissileLaunch();

          [-1.5, -0.5, 0.5, 1.5].forEach((fanIdx) => {
            const mmSpawnX = px + fwdX * 3.6 + rightX * (fanIdx * 1.5) - upX * 0.2;
            const mmSpawnY = py + fwdY * 3.6 + rightY * (fanIdx * 1.5) - upY * 0.2;
            const mmSpawnZ = pz + fwdZ * 3.6 + rightZ * (fanIdx * 1.5) - upZ * 0.2;

            newProjectiles.push({
              id: `proj-mini-${Math.random()}`,
              type: 'mini_missile',
              position: [mmSpawnX, mmSpawnY, mmSpawnZ],
              velocity: [
                fwdX * 300 + rightX * (fanIdx * 25) + vx * 0.3,
                fwdY * 300 + vy * 0.3,
                fwdZ * 300 + rightZ * (fanIdx * 25) + vz * 0.3
              ],
              damage: 32 * dmgMult,
              isPlayer: true,
              life: 4.5,
              maxLife: 4.5,
              color: '#a855f7',
              size: 1.1,
              homingTurnRate: 3.8,
              targetId: targetedEntityId || undefined
            });
          });
        }
      }

      // 2. SECONDARY WEAPON FIRE (RIGHT CLICK / ALT) - TACTICAL SWARM SALVO (USES AMMO)
      if (controls.fireSecondary && secondaryAmmo > 0 && now - lastSShot > 700) {
        lastSShot = now;
        secondaryAmmo -= 1;
        soundManager.playMiniMissileLaunch();

        [-1, 1].forEach((sign) => {
          const sSpawnX = px + fwdX * 3.6 + rightX * (sign * 2.5) - upX * 0.2;
          const sSpawnY = py + fwdY * 3.6 + rightY * (sign * 2.5) - upY * 0.2;
          const sSpawnZ = pz + fwdZ * 3.6 + rightZ * (sign * 2.5) - upZ * 0.2;

          newProjectiles.push({
            id: `proj-sec-${Math.random()}`,
            type: 'mini_missile',
            position: [sSpawnX, sSpawnY, sSpawnZ],
            velocity: [
              fwdX * 310 + rightX * (sign * 35) + vx * 0.3,
              fwdY * 310 + upY * 10,
              fwdZ * 310 + rightZ * (sign * 35) + vz * 0.3
            ],
            damage: 44 * dmgMult,
            isPlayer: true,
            life: 4.8,
            maxLife: 4.8,
            color: '#a855f7',
            size: 1.2,
            homingTurnRate: 4.1,
            targetId: targetedEntityId || undefined
          });
        });
      }

      let creditsEarned = 0;
      let scoreEarned = 0;
      let killsEarned = 0;
      let starsEarned = 0;

      // -------------------------------------------------------------
      // SECTOR LANDMARKS: STATIONS, DERELICTS & CONTESTED NAV ZONES
      // -------------------------------------------------------------
      let nearbyStationId: string | null = null;
      let activeLandmarkId: string | null = null;
      const salvageModMult = hasMod('salvage_drone') ? 1.5 : 1.0;
      const flareModMult = isSolarFlare ? 1.35 : 1.0;

      const rawLandmarks = currentSector.landmarks || [];
      for (let li = 0; li < rawLandmarks.length; li++) {
        const lm = rawLandmarks[li];
        const ldx = px - lm.position[0];
        const ldy = py - lm.position[1];
        const ldz = pz - lm.position[2];
        const lDist = Math.sqrt(ldx * ldx + ldy * ldy + ldz * ldz);

        if (lm.type === 'station' && lDist < lm.radius + 95) {
          nearbyStationId = lm.id;
        } else if (lm.type === 'derelict' && !lm.isCompleted && lDist < lm.radius + 55) {
          ensureLandmarksCloned();
          const curLm = currentSector.landmarks[li];
          curLm.isCompleted = true;
          curLm.captureProgress = 100;
          const crBonus = Math.round(400 * salvageModMult * flareModMult);
          const scBonus = Math.round(1500 * flareModMult);
          creditsEarned += crBonus;
          scoreEarned += scBonus;
          soundManager.playResourcePickup();
          soundManager.playHostilePing();
          newCollectibles.push(
            {
              id: `derelict-core-${now}`,
              position: [lm.position[0] + 6, lm.position[1], lm.position[2]],
              velocity: [0, 0, 0],
              mineralType: 'health_core',
              amount: 1,
              createdAt: now
            },
            {
              id: `derelict-nova-${now}`,
              position: [lm.position[0] - 6, lm.position[1], lm.position[2]],
              velocity: [(Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6],
              mineralType: 'nova',
              amount: 4,
              createdAt: now
            }
          );
          enemies.push(
            createContinuousSpawnEnemy('interceptor', [px, py, pz], yaw, currentSector.dangerLevel),
            createContinuousSpawnEnemy('interceptor', [px, py, pz], yaw + 0.6, currentSector.dangerLevel)
          );
          tacticalAlert = {
            id: `derelict-${now}`,
            message: 'DERELICT SALVAGED // AMBUSH!',
            subtext: `+${crBonus} CR & NOVA RECOVERED // INTERCEPTORS INBOUND`,
            type: 'hostile',
            expiresAt: now + 5500
          };
        } else if (lm.type === 'contested_zone' && !lm.isCompleted && lDist < lm.radius) {
          ensureLandmarksCloned();
          const curLm = currentSector.landmarks[li];
          activeLandmarkId = curLm.id;
          curLm.captureProgress = Math.min(100, curLm.captureProgress + dt * 11);
          if (curLm.captureProgress >= 100) {
            curLm.isCompleted = true;
            const crBonus = Math.round(600 * salvageModMult * flareModMult);
            const scBonus = Math.round(2000 * flareModMult);
            creditsEarned += crBonus;
            scoreEarned += scBonus;
            starsEarned += 2;
            soundManager.playQuestComplete();
            tacticalAlert = {
              id: `zone-${now}`,
              message: `${curLm.name.toUpperCase()} SECURED!`,
              subtext: `+${crBonus} CR // +2 STARS // +${scBonus} SCORE`,
              type: 'victory',
              expiresAt: now + 5500
            };
          }
        }
      }

      // -------------------------------------------------------------
      // INFINITE SPACE CHUNK STREAMING (Keep asteroid belts populated)
      // -------------------------------------------------------------
      let loadedChunkKeys = s.loadedChunkKeys;
      let lastChunkCheckTime = s.lastChunkCheckTime;
      if (now - lastChunkCheckTime > 900) {
        lastChunkCheckTime = now;
        const [pcx, pcy, pcz] = posToChunkCoord([px, py, pz]);
        const loadedSet = new Set(loadedChunkKeys);

        // Unload asteroids in distant chunks (> 3 chunks away)
        const nextLoadedKeys: string[] = [];
        const keepKeys = new Set<string>();
        for (const key of loadedChunkKeys) {
          const [kx, ky, kz] = keyToChunkCoord(key);
          if (Math.abs(kx - pcx) <= 3 && Math.abs(ky - pcy) <= 2 && Math.abs(kz - pcz) <= 3) {
            nextLoadedKeys.push(key);
            keepKeys.add(key);
          }
        }
        if (nextLoadedKeys.length !== loadedChunkKeys.length) {
          cloneAsteroidsOnce();
          asteroids = asteroids.filter((a) => {
            const [acx, acy, acz] = posToChunkCoord(a.position);
            return keepKeys.has(chunkCoordToKey(acx, acy, acz));
          });
        }

        // Load missing nearby chunks within radius 1 (3x3x3 around player)
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
              const cx = pcx + dx;
              const cy = pcy + dy;
              const cz = pcz + dz;
              const key = chunkCoordToKey(cx, cy, cz);
              if (!loadedSet.has(key)) {
                nextLoadedKeys.push(key);
                loadedSet.add(key);
                const chunkAsts = generateChunkAsteroids(cx, cy, cz, currentSector.dangerLevel, isDenseBelt);
                if (chunkAsts.length > 0) {
                  cloneAsteroidsOnce();
                  for (const ast of chunkAsts) {
                    asteroids.push(ast);
                  }
                }
              }
            }
          }
        }
        loadedChunkKeys = nextLoadedKeys;
      }

      // -------------------------------------------------------------
      // PHYSICS-BASED COLLISIONS: ASTEROIDS & PLANETS (Damage + Deflection)
      // -------------------------------------------------------------
      const shipCollisionRadius = 3.0;

      // 1. Asteroid Collision: Kinetic impact damage (reduced by hull collisionResistance) + bounce
      for (let i = 0; i < asteroids.length; i++) {
        const ast = asteroids[i];
        const dx = px - ast.position[0];
        const dy = py - ast.position[1];
        const dz = pz - ast.position[2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const minDist = ast.scale + shipCollisionRadius;

        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 0;
          const ny = dist > 0.001 ? dy / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;

          // Push player cleanly outside asteroid surface
          px = ast.position[0] + nx * (minDist + 1.5);
          py = ast.position[1] + ny * (minDist + 1.5);
          pz = ast.position[2] + nz * (minDist + 1.5);

          // Elastic deflection bounce
          const bounceSpeed = Math.max(35, curSpeed * 0.65);
          vx = nx * bounceSpeed;
          vy = ny * bounceSpeed;
          vz = nz * bounceSpeed;

          soundManager.playCollisionImpact();
          lastDamageTime = now;

          const rawImpactDmg = (22 + curSpeed * 0.45) / hullInfo.collisionResistance;
          if (playerShield > 0) {
            playerShield -= rawImpactDmg;
            if (playerShield < 0) {
              playerHealth += playerShield;
              playerShield = 0;
            }
          } else {
            playerHealth -= rawImpactDmg;
          }

          for (let p = 0; p < 10; p++) {
            newParticles.push({
              id: `impact-spark-${Math.random()}`,
              position: [px, py, pz],
              velocity: [(Math.random() - 0.5) * 55, (Math.random() - 0.5) * 55, (Math.random() - 0.5) * 55],
              color: '#f59e0b',
              size: 1.1 + Math.random() * 1.0,
              life: 0.45,
              maxLife: 0.45
            });
          }

          if (playerHealth <= 0) {
            get().triggerPlayerDestruction('ASTEROID IMPACT');
            return;
          } else {
            tacticalAlert = {
              id: `ast-hit-${now}`,
              message: 'HULL IMPACT WARNING',
              subtext: `COLLISION DAMAGE: -${Math.round(rawImpactDmg)}`,
              type: 'hostile',
              expiresAt: now + 2200
            };
          }
        }
      }

      // 2. Planet Collision: Severe crust/atmospheric crush damage + repulsion
      const planets = s.currentSector.planets || [];
      for (let i = 0; i < planets.length; i++) {
        const pl = planets[i];
        const pdx = px - pl.position[0];
        const pdy = py - pl.position[1];
        const pdz = pz - pl.position[2];
        const pdist = Math.sqrt(pdx * pdx + pdy * pdy + pdz * pdz);
        const minPlanetDist = pl.radius + shipCollisionRadius + 5;

        if (pdist < minPlanetDist) {
          const nx = pdist > 0.001 ? pdx / pdist : 0;
          const ny = pdist > 0.001 ? pdy / pdist : 1;
          const nz = pdist > 0.001 ? pdz / pdist : 0;

          px = pl.position[0] + nx * (minPlanetDist + 4);
          py = pl.position[1] + ny * (minPlanetDist + 4);
          pz = pl.position[2] + nz * (minPlanetDist + 4);

          const repelSpeed = Math.max(45, curSpeed * 0.75);
          vx = nx * repelSpeed;
          vy = ny * repelSpeed;
          vz = nz * repelSpeed;

          soundManager.playCollisionImpact();
          lastDamageTime = now;

          const crustDmg = (60 + curSpeed * 0.85) / hullInfo.collisionResistance;
          if (playerShield > 0) {
            playerShield -= crustDmg;
            if (playerShield < 0) {
              playerHealth += playerShield;
              playerShield = 0;
            }
          } else {
            playerHealth -= crustDmg;
          }

          if (playerHealth <= 0) {
            get().triggerPlayerDestruction(`PLANETARY IMPACT (${pl.name.toUpperCase()})`);
            return;
          } else {
            tacticalAlert = {
              id: `planet-hit-${now}`,
              message: `ATMOSPHERIC COLLISION: ${pl.name.toUpperCase()}`,
              subtext: 'PULL UP — CRITICAL CRUST PROXIMITY',
              type: 'hostile',
              expiresAt: now + 2500
            };
          }
        }
      }

      // -------------------------------------------------------------
      // PROJECTILES & COMBAT
      // -------------------------------------------------------------
      const updatedProjectiles: ProjectileEntity[] = [];

      for (const proj of newProjectiles) {
        const pLife = proj.life - dt;
        if (pLife <= 0) continue;

        let [prx, pry, prz] = proj.position;
        let [pvx, pvy, pvz] = proj.velocity;

        // -----------------------------------------------------------
        // DYNAMIC HOMING GUIDANCE (MISSILES & MINI-MISSILES)
        // -----------------------------------------------------------
        if (proj.type === 'missile' || proj.type === 'mini_missile') {
          // Accelerate rocket forward
          let curSpd = Math.sqrt(pvx * pvx + pvy * pvy + pvz * pvz);
          const cruiseSpeed = proj.type === 'missile' ? 520 : 440;
          curSpd = Math.min(cruiseSpeed, Math.max(260, curSpd + 240 * dt));

          let targetEnm: EnemyEntity | undefined = undefined;

          if (proj.isPlayer) {
            // Seek enemy ONLY IF enemies exist and are within target cone/distance
            if (proj.targetId) {
              targetEnm = enemies.find((e) => e.id === proj.targetId);
            }
            if (!targetEnm && enemies.length > 0) {
              // Target closest enemy in front of missile (distance < 2400)
              let closestDist = 2400;
              for (const e of enemies) {
                const edx = e.position[0] - prx;
                const edy = e.position[1] - pry;
                const edz = e.position[2] - prz;
                const d = Math.sqrt(edx * edx + edy * edy + edz * edz);
                const dot = (edx * pvx + edy * pvy + edz * pvz) / (d * Math.max(1, curSpd));
                if (dot > -0.2 && d < closestDist) {
                  closestDist = d;
                  targetEnm = e;
                }
              }
            }
          } else {
            // Enemy missile tracking player
            const edx = px - prx;
            const edy = py - pry;
            const edz = pz - prz;
            const d = Math.sqrt(edx * edx + edy * edy + edz * edz);
            if (d < 1800) {
              const desiredVx = (edx / d) * curSpd;
              const desiredVy = (edy / d) * curSpd;
              const desiredVz = (edz / d) * curSpd;
              const turnFactor = Math.min(1, dt * (proj.homingTurnRate || 1.8));
              pvx += (desiredVx - pvx) * turnFactor;
              pvy += (desiredVy - pvy) * turnFactor;
              pvz += (desiredVz - pvz) * turnFactor;
            }
          }

          // If target exists and homing is active, steer toward it
          if (targetEnm && proj.homingTurnRate) {
            const tdx = targetEnm.position[0] - prx;
            const tdy = targetEnm.position[1] - pry;
            const tdz = targetEnm.position[2] - prz;
            const tDist = Math.sqrt(tdx * tdx + tdy * tdy + tdz * tdz);

            if (tDist > 1.0) {
              const desiredVx = (tdx / tDist) * curSpd;
              const desiredVy = (tdy / tDist) * curSpd;
              const desiredVz = (tdz / tDist) * curSpd;

              const turnFactor = Math.min(1, dt * proj.homingTurnRate);
              pvx += (desiredVx - pvx) * turnFactor;
              pvy += (desiredVy - pvy) * turnFactor;
              pvz += (desiredVz - pvz) * turnFactor;
            }
          }

          // Crucial: Always normalize velocity vector to curSpd so the missile NEVER stalls or drops speed!
          const newSpd = Math.sqrt(pvx * pvx + pvy * pvy + pvz * pvz);
          if (newSpd > 0.001) {
            pvx = (pvx / newSpd) * curSpd;
            pvy = (pvy / newSpd) * curSpd;
            pvz = (pvz / newSpd) * curSpd;
          }

          // Rocket engine smoke & spark trail particles
          newParticles.push({
            id: `m-trail-${Math.random()}`,
            position: [prx - (pvx / curSpd) * 2.2, pry - (pvy / curSpd) * 2.2, prz - (pvz / curSpd) * 2.2],
            velocity: [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6],
            color: proj.isPlayer ? (proj.type === 'missile' ? '#38bdf8' : '#c084fc') : '#f97316',
            size: proj.type === 'missile' ? 0.9 : 0.55,
            life: 0.28,
            maxLife: 0.28
          });
        }

        prx += pvx * dt;
        pry += pvy * dt;
        prz += pvz * dt;

        let hit = false;

        if (proj.isPlayer) {
          // Hits against Asteroids: ASTEROIDS ARE INDESTRUCTIBLE!
          for (let i = 0; i < asteroids.length; i++) {
            const ast = asteroids[i];
            const dx = ast.position[0] - prx;
            const dy = ast.position[1] - pry;
            const dz = ast.position[2] - prz;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

            if (dist < ast.scale + 2.5) {
              hit = true;
              soundManager.playCollisionImpact();
              cloneAsteroidsOnce();
              const hitAst = asteroids[i];
              hitAst.health -= proj.damage;

              // Ricochet sparks
              for (let p = 0; p < 4; p++) {
                newParticles.push({
                  id: `ricochet-${Math.random()}`,
                  position: [prx, pry, prz],
                  velocity: [
                    (Math.random() - 0.5) * 40,
                    (Math.random() - 0.5) * 40,
                    (Math.random() - 0.5) * 40
                  ],
                  color: ast.mineralType === 'nova' ? '#ed8936' : ast.mineralType === 'plasma' ? '#c084fc' : '#38bdf8',
                  size: 0.8 + Math.random() * 0.8,
                  life: 0.35 + Math.random() * 0.3,
                  maxLife: 0.7
                });
              }

              if (hitAst.health <= 0) {
                // Shatter asteroid and release minerals!
                soundManager.playExplosion('small');
                for (let p = 0; p < 14; p++) {
                  newParticles.push({
                    id: `ast-break-${Math.random()}`,
                    position: [...hitAst.position],
                    velocity: [(Math.random() - 0.5) * 35, (Math.random() - 0.5) * 35, (Math.random() - 0.5) * 35],
                    color: hitAst.mineralType === 'nova' ? '#ed8936' : hitAst.mineralType === 'plasma' ? '#c084fc' : '#38bdf8',
                    size: 1.5 + Math.random() * 1.5,
                    life: 0.7,
                    maxLife: 0.7
                  });
                }
                newCollectibles.push({
                  id: `ore-${Math.random()}`,
                  position: [...hitAst.position],
                  velocity: [(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8],
                  mineralType: hitAst.mineralType,
                  amount: 3,
                  createdAt: now
                });
                asteroids.splice(i, 1);
                get().updateQuestProgress('mine_asteroids', 1);
                scoreEarned += 150;
                get().updateQuestProgress('reach_score', 150);
              }
              break;
            }
          }

          // Hits against Hostile Pirate Relays
          const lms = currentSector.landmarks || [];
          for (let li = 0; li < lms.length; li++) {
            const lm = lms[li];
            if (lm.type !== 'relay' || lm.isCompleted) continue;
            const rdx = lm.position[0] - prx;
            const rdy = lm.position[1] - pry;
            const rdz = lm.position[2] - prz;
            const rDist = Math.sqrt(rdx * rdx + rdy * rdy + rdz * rdz);
            const relayTolerance = proj.type === 'missile' ? 7 : 3;
            if (rDist < lm.radius + relayTolerance) {
              hit = true;
              ensureLandmarksCloned();
              const curRelay = currentSector.landmarks[li];
              const relayMult = proj.type === 'missile' ? 1.4 : 1.0;
              curRelay.health -= proj.damage * relayMult;
              soundManager.playHitHull();
              lastHitTime = now;
              lastHitType = curRelay.health <= 0 ? 'kill' : 'hull';

              for (let p = 0; p < 8; p++) {
                newParticles.push({
                  id: `relay-spark-${Math.random()}`,
                  position: [prx, pry, prz],
                  velocity: [(Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45],
                  color: '#f97316',
                  size: 1.2,
                  life: 0.45,
                  maxLife: 0.45
                });
              }

              if (curRelay.health <= 0) {
                curRelay.health = 0;
                curRelay.isCompleted = true;
                curRelay.captureProgress = 100;
                const crBonus = Math.round(450 * salvageModMult * flareModMult);
                const scBonus = Math.round(1800 * flareModMult);
                creditsEarned += crBonus;
                scoreEarned += scBonus;
                starsEarned += 2;
                soundManager.playExplosion('medium');
                for (let ep = 0; ep < 30; ep++) {
                  newParticles.push({
                    id: `relay-boom-${Math.random()}`,
                    position: [...curRelay.position],
                    velocity: [(Math.random() - 0.5) * 65, (Math.random() - 0.5) * 65, (Math.random() - 0.5) * 65],
                    color: ep % 2 === 0 ? '#ef4444' : '#f97316',
                    size: 2.0,
                    life: 0.9,
                    maxLife: 0.9
                  });
                }
                tacticalAlert = {
                  id: `relay-kill-${now}`,
                  message: 'PIRATE RELAY DESTROYED!',
                  subtext: `+${crBonus} CR // +2 STARS // HOSTILE COMMS SEVERED`,
                  type: 'victory',
                  expiresAt: now + 5500
                };
              }
              break;
            }
          }

          // Hits against Enemies (Weapon Synergies + Mods + Combo)
          if (!hit) {
            const applySynergyDamage = (target: EnemyEntity, rawDmg: number, wType: WeaponType) => {
              const vsCapMult = wType === 'missile' && (target.type === 'cruiser' || target.type === 'boss') ? 1.4 : 1.0;
              const stormMult = wType === 'laser' && isIonStorm ? 1.25 : 1.0;
              const shieldMult = wType === 'laser' ? 2.0 : wType === 'bullet' ? 0.7 : 1.0;
              const hullMult = wType === 'bullet' ? 1.85 : wType === 'laser' ? 0.75 : 1.0;
              const effDmg = rawDmg * vsCapMult * stormMult;

              if (target.shield > 0) {
                const sDmg = effDmg * shieldMult;
                if (sDmg >= target.shield) {
                  const overflowRatio = (sDmg - target.shield) / Math.max(0.01, sDmg);
                  target.shield = 0;
                  target.health -= effDmg * overflowRatio * hullMult;
                } else {
                  target.shield -= sDmg;
                }
              } else {
                target.health -= effDmg * hullMult;
              }
            };

            const processEnemyKill = (killedEnm: EnemyEntity, killIdx: number) => {
              soundManager.playExplosion(killedEnm.type === 'boss' ? 'large' : 'medium');
              comboCount = now <= comboExpiresAt ? Math.min(5, comboCount + 1) : 1;
              comboExpiresAt = now + 7000;
              const comboMult = 1 + (comboCount - 1) * 0.25;
              const crEarned = Math.round(killedEnm.creditsReward * salvageModMult * flareModMult);
              const scEarned = Math.round(killedEnm.scoreReward * flareModMult * comboMult);

              creditsEarned += crEarned;
              scoreEarned += scEarned;
              killsEarned += 1;
              starsEarned += killedEnm.starsReward || 1;
              sectorEnemiesDefeated += 1;

              if (hasMod('vampiric_shield')) {
                playerShield = Math.min(s.maxShield, playerShield + s.maxShield * 0.18);
              }

              get().updateQuestProgress('kill_enemies', 1);
              get().updateQuestProgress('reach_score', scEarned);

              const boomParticles = killedEnm.type === 'boss' ? 55 : killedEnm.type === 'cruiser' ? 32 : 18;
              for (let ep = 0; ep < boomParticles; ep++) {
                newParticles.push({
                  id: `boom-${Math.random()}`,
                  position: [...killedEnm.position],
                  velocity: [(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60],
                  color: ep % 3 === 0 ? '#ef4444' : ep % 3 === 1 ? '#c026d3' : '#f97316',
                  size: 1.8 + Math.random() * 2.0,
                  life: 0.8 + Math.random() * 0.6,
                  maxLife: 1.4
                });
              }

              if (killedEnm.type === 'boss') {
                sectorBossDefeated = true;
                secondaryAmmo = Math.min(s.maxSecondaryAmmo, secondaryAmmo + 1);
                if (isHighPiracy) starsEarned += 1;
                get().updateQuestProgress('kill_boss', 1);

                const newlySecured = !securedSectors.includes(currentSector.id);
                if (newlySecured) {
                  securedSectors = [...securedSectors, currentSector.id];
                  creditsEarned += 1000;
                  starsEarned += 3;
                }

                const isHealthDrop = Math.random() < 0.5;
                newCollectibles.push({
                  id: `${isHealthDrop ? 'health' : 'shield'}-core-${Math.random()}`,
                  position: [...killedEnm.position],
                  velocity: [0, 0, 0],
                  mineralType: isHealthDrop ? 'health_core' : 'shield_core',
                  amount: 1,
                  createdAt: now
                });
                tacticalAlert = {
                  id: `boss-kill-${now}`,
                  message: newlySecured ? `${currentSector.name.toUpperCase()} LIBERATED!` : `${killedEnm.name.toUpperCase()} SLAIN!`,
                  subtext: newlySecured
                    ? '+1000 CR // +3 STARS // SECTOR SECURED ON STAR MAP'
                    : isHealthDrop
                      ? 'NANITE HEALTH CORE & +1 SALVO REFILL'
                      : 'SHIELD CORE & +1 SALVO REFILL',
                  type: 'victory',
                  expiresAt: now + 6800
                };

                newCollectibles.push({
                  id: `loot-${Math.random()}`,
                  position: [killedEnm.position[0] + 5, killedEnm.position[1] + 2, killedEnm.position[2] + 5],
                  velocity: [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6],
                  mineralType: 'nova',
                  amount: 5,
                  createdAt: now
                });
              } else {
                tacticalAlert = {
                  id: `kill-${now}`,
                  message: `${killedEnm.name.toUpperCase()} DESTROYED`,
                  subtext: `+${crEarned} CREDITS${comboCount > 1 ? ` // ${comboCount}X STREAK` : ''}`,
                  type: 'info',
                  expiresAt: now + 3500
                };

                newCollectibles.push({
                  id: `loot-${Math.random()}`,
                  position: [...killedEnm.position],
                  velocity: [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10],
                  mineralType: killedEnm.type === 'cruiser' ? 'nova' : 'plasma',
                  amount: 2,
                  createdAt: now
                });

                if (killedEnm.type === 'cruiser' && Math.random() < 0.35) {
                  secondaryAmmo = Math.min(s.maxSecondaryAmmo, secondaryAmmo + 1);
                  newCollectibles.push({
                    id: `cruiser-core-${Math.random()}`,
                    position: [killedEnm.position[0] + 4, killedEnm.position[1], killedEnm.position[2] + 4],
                    velocity: [0, 0, 0],
                    mineralType: Math.random() < 0.5 ? 'shield_core' : 'health_core',
                    amount: 1,
                    createdAt: now
                  });
                }
              }

              // Volatile Reactors Mod: blast damage to nearby enemies
              if (hasMod('volatile_core')) {
                for (let j = 0; j < enemies.length; j++) {
                  if (j === killIdx) continue;
                  const oe = enemies[j];
                  const bx = oe.position[0] - killedEnm.position[0];
                  const by = oe.position[1] - killedEnm.position[1];
                  const bz = oe.position[2] - killedEnm.position[2];
                  if (bx * bx + by * by + bz * bz < 110 * 110) {
                    applySynergyDamage(oe, 55, 'missile');
                  }
                }
              }

              enemies.splice(killIdx, 1);

              // Trigger boss spawn after 12 ships defeated if no boss is currently alive
              if (
                sectorEnemiesDefeated > 0 &&
                sectorEnemiesDefeated % 12 === 0 &&
                !enemies.some((e) => e.type === 'boss')
              ) {
                const bossEnemy = createContinuousSpawnEnemy('boss', [px, py, pz], yaw, currentSector.dangerLevel);
                enemies.push(bossEnemy);
                sectorBossSpawned = true;
                soundManager.playBossWarning();
                tacticalAlert = {
                  id: `boss-milestone-${now}`,
                  message: 'CAPITAL THREAT DETECTED',
                  subtext: `${bossEnemy.name.toUpperCase()} INBOUND`,
                  type: 'boss',
                  expiresAt: now + 7500
                };
              }
            };

            for (let i = 0; i < enemies.length; i++) {
              const enm = enemies[i];
              const dx = enm.position[0] - prx;
              const dy = enm.position[1] - pry;
              const dz = enm.position[2] - prz;
              const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
              const hitTolerance = proj.type === 'missile' ? 6 : proj.type === 'mini_missile' ? 3.5 : 2;
              const hitRadius =
                enm.type === 'boss' ? 32 : enm.type === 'cruiser' ? 24 : enm.type === 'bomber' ? 15 : enm.type === 'turret' ? 14 : enm.type === 'interceptor' ? 10 : 11.5;

              if (dist < hitRadius + hitTolerance) {
                hit = true;
                const hadShield = enm.shield > 0;
                soundManager[hadShield ? 'playHitShield' : 'playHitHull']();
                applySynergyDamage(enm, proj.damage, proj.type);

                lastHitTime = now;
                lastHitType = enm.health <= 0 ? 'kill' : hadShield ? 'shield' : 'hull';

                // Arc Capacitor Mod: Photon Lance chains 50% damage to closest enemy within 160m
                if (proj.type === 'laser' && hasMod('chain_arc')) {
                  let bestChainIdx = -1;
                  let bestChainDistSq = 160 * 160;
                  for (let j = 0; j < enemies.length; j++) {
                    if (j === i) continue;
                    const ce = enemies[j];
                    const cx = ce.position[0] - enm.position[0];
                    const cy = ce.position[1] - enm.position[1];
                    const cz = ce.position[2] - enm.position[2];
                    const dSq = cx * cx + cy * cy + cz * cz;
                    if (dSq < bestChainDistSq) {
                      bestChainDistSq = dSq;
                      bestChainIdx = j;
                    }
                  }
                  if (bestChainIdx >= 0) {
                    const arcTarget = enemies[bestChainIdx];
                    applySynergyDamage(arcTarget, proj.damage * 0.5, 'laser');
                    for (let ap = 1; ap <= 4; ap++) {
                      const t = ap / 5;
                      newParticles.push({
                        id: `arc-${Math.random()}`,
                        position: [
                          enm.position[0] + (arcTarget.position[0] - enm.position[0]) * t,
                          enm.position[1] + (arcTarget.position[1] - enm.position[1]) * t,
                          enm.position[2] + (arcTarget.position[2] - enm.position[2]) * t
                        ],
                        velocity: [(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14],
                        color: '#22d3ee',
                        size: 1.5,
                        life: 0.25,
                        maxLife: 0.25
                      });
                    }
                  }
                }

                // Heavy missile splash damage
                if (proj.type === 'missile') {
                  soundManager.playExplosion('medium');
                  const splashRadius = 55;
                  for (let j = 0; j < enemies.length; j++) {
                    if (j === i) continue;
                    const otherEnm = enemies[j];
                    const sx = otherEnm.position[0] - prx;
                    const sy = otherEnm.position[1] - pry;
                    const sz = otherEnm.position[2] - prz;
                    const sDist = Math.sqrt(sx * sx + sy * sy + sz * sz);
                    if (sDist < splashRadius) {
                      applySynergyDamage(otherEnm, proj.damage * (1 - sDist / splashRadius) * 0.6, 'missile');
                    }
                  }
                }

                // Impact sparks
                const sparkCount = proj.type === 'missile' ? 24 : proj.type === 'laser' ? 8 : 5;
                for (let p = 0; p < sparkCount; p++) {
                  newParticles.push({
                    id: `hit-spark-${Math.random()}`,
                    position: [prx, pry, prz],
                    velocity: [(Math.random() - 0.5) * (proj.type === 'missile' ? 65 : 45), (Math.random() - 0.5) * (proj.type === 'missile' ? 65 : 45), (Math.random() - 0.5) * (proj.type === 'missile' ? 65 : 45)],
                    color: proj.type === 'missile' ? (p % 2 === 0 ? '#38bdf8' : '#f97316') : proj.type === 'laser' ? '#00f0ff' : '#ff0055',
                    size: proj.type === 'missile' ? 1.4 + Math.random() * 1.2 : 0.9 + Math.random() * 0.9,
                    life: 0.45 + Math.random() * 0.3,
                    maxLife: 0.8
                  });
                }

                // Clean up primary killed target (and any enemies killed by chain/splash)
                if (enm.health <= 0) {
                  processEnemyKill(enm, i);
                }
                for (let ki = enemies.length - 1; ki >= 0; ki--) {
                  if (enemies[ki].health <= 0) {
                    processEnemyKill(enemies[ki], ki);
                  }
                }
                break;
              }
            }
          }
        } else {
          // Enemy projectile hitting player
          const dx = px - prx;
          const dy = py - pry;
          const dz = pz - prz;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const hitThreshold = proj.type === 'missile' ? 6.5 : 4.2;

          if (dist < hitThreshold) {
            hit = true;
            lastDamageTime = now;
            damageFlashTime = now;
            const inX = prx - px;
            const inZ = prz - pz;
            const fwdProj = inX * -Math.sin(yaw) + inZ * -Math.cos(yaw);
            const rightProj = inX * Math.cos(yaw) + inZ * -Math.sin(yaw);
            damageAngle = Math.atan2(rightProj, fwdProj);

            if (playerShield > 0) {
              soundManager.playHitShield();
              playerShield -= proj.damage;
              if (playerShield < 0) {
                playerHealth += playerShield;
                playerShield = 0;
              }
            } else {
              soundManager.playHitHull();
              playerHealth -= proj.damage;
            }

            if (playerHealth <= 0) {
              get().triggerPlayerDestruction('HOSTILE WEAPON FIRE');
              return;
            } else if (playerHealth < s.maxHealth * 0.3) {
              soundManager.playWarningAlarm();
            }
          }
        }

        if (!hit) {
          updatedProjectiles.push({
            ...proj,
            position: [prx, pry, prz],
            velocity: [pvx, pvy, pvz],
            life: pLife
          });
        }
      }

      // -------------------------------------------------------------
      // CONTINUOUS ENEMY SPAWNING (Spawns again and again!)
      // -------------------------------------------------------------
      // Despawn enemies that drifted too far (> 2800 units)
      enemies = enemies.filter((enm) => {
        const edx = enm.position[0] - px;
        const edy = enm.position[1] - py;
        const edz = enm.position[2] - pz;
        const dist = Math.sqrt(edx * edx + edy * edy + edz * edz);
        return dist < 2800;
      });

      const isSectorSecured = securedSectors.includes(currentSector.id);
      const maxActiveEnemies = isHighPiracy ? 7 : isSectorSecured ? 4 : 6;
      const waveCooldown = isHighPiracy ? 4800 : isSectorSecured ? 10000 : 6500;

      // Initial encounter: first enemy arrives quickly (after ~3s)
      if (enemies.length === 0 && newExplorationTime > 3 && now - lastEnemySpawnTime > 4000) {
        lastEnemySpawnTime = now;
        const firstType: EnemyType = Math.random() < 0.45 ? 'interceptor' : 'fighter';
        const firstEnemy = createContinuousSpawnEnemy(firstType, [px, py, pz], yaw, currentSector.dangerLevel);
        enemies.push(firstEnemy);
        soundManager.playHostilePing();
        tacticalAlert = {
          id: `scout-${now}`,
          message: 'HOSTILE SQUADRON DETECTED',
          subtext: 'PATROL ENGAGING // PREPARE WEAPONS',
          type: 'hostile',
          expiresAt: now + 5000
        };
      } else if (enemies.length < maxActiveEnemies && now - lastEnemySpawnTime > waveCooldown) {
        // Continuous combat waves: varied enemy roles + bosses
        lastEnemySpawnTime = now;
        const hasBoss = enemies.some((e) => e.type === 'boss');
        const is12Milestone = sectorEnemiesDefeated > 0 && sectorEnemiesDefeated % 12 === 0;
        const isRandomBoss = Math.random() < (isHighPiracy ? 0.18 : 0.12) && newExplorationTime > 25;
        const shouldSpawnBoss = !hasBoss && (is12Milestone || isRandomBoss);

        let enemyType: EnemyType = 'fighter';
        if (shouldSpawnBoss) {
          enemyType = 'boss';
        } else {
          const r = Math.random();
          if (isHighPiracy) {
            enemyType = r < 0.32 ? 'cruiser' : r < 0.52 ? 'bomber' : r < 0.77 ? 'interceptor' : r < 0.87 ? 'support' : 'fighter';
          } else {
            enemyType = r < 0.22 ? 'cruiser' : r < 0.38 ? 'bomber' : r < 0.50 ? 'support' : r < 0.74 ? 'interceptor' : 'fighter';
          }
        }

        const newEnemy = createContinuousSpawnEnemy(enemyType, [px, py, pz], yaw, currentSector.dangerLevel);
        enemies.push(newEnemy);

        if (shouldSpawnBoss) {
          sectorBossSpawned = true;
          soundManager.playBossWarning();
          tacticalAlert = {
            id: `boss-${now}`,
            message: 'CAPITAL THREAT DETECTED',
            subtext: `${newEnemy.name.toUpperCase()} ENTERED SECTOR`,
            type: 'boss',
            expiresAt: now + 7000
          };
        } else {
          soundManager.playHostilePing();
          tacticalAlert = {
            id: `enemy-${now}`,
            message: `${newEnemy.name.toUpperCase()} ON RADAR`,
            subtext: `${enemies.length} HOSTILES IN SECTOR`,
            type: 'hostile',
            expiresAt: now + 3500
          };
        }
      }

      // -------------------------------------------------------------
      // ENEMY AI SIMULATION & MULTI-WEAPON ARSENAL + EVASIVE DODGING BOT
      // (Orientation strictly matches forward gun barrels)
      // -------------------------------------------------------------
      const hasBoss = enemies.some((e) => e.type === 'boss');
      let threatCount = 0;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.type === 'boss') {
          threatCount += 3;
        } else {
          const tdx = px - e.position[0];
          const tdy = py - e.position[1];
          const tdz = pz - e.position[2];
          if ((tdx * tdx + tdy * tdy + tdz * tdz) < 950 * 950) {
            threatCount++;
          }
        }
      }
      const hasThreat = hasBoss || threatCount > 0;
      soundManager.updateCombatState(hasThreat, hasBoss, threatCount);

      for (const enm of enemies) {
        const edx = px - enm.position[0];
        const edy = py - enm.position[1];
        const edz = pz - enm.position[2];
        const eDist = Math.sqrt(edx * edx + edy * edy + edz * edz);
        const horizDist = Math.sqrt(edx * edx + edz * edz);

        // Smoothly rotate enemy towards target
        let [curPitch, curYaw, curRoll] = enm.rotation;

        // Calculate aim angles towards player (-Z is forward)
        // Close-range deadzone (< 65 units) preserves heading to prevent wild 180-deg snapping
        let targetYaw = curYaw;
        let targetPitch = curPitch;
        if (eDist >= 65) {
          targetYaw = Math.atan2(-edx, -edz);
          targetPitch = Math.atan2(edy, Math.max(1, horizDist));
        }

        let yawDiff = targetYaw - curYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

        const isBreakingAway = (enm.breakawayDuration || 0) > 0;
        const turnRate =
          enm.type === 'interceptor' ? 4.4 : enm.type === 'fighter' ? 3.6 : enm.type === 'support' ? 3.2 : enm.type === 'bomber' ? 2.1 : enm.type === 'cruiser' ? 1.6 : enm.type === 'turret' ? 2.4 : 1.45;
        const effectiveTurnRate = isBreakingAway ? 0.9 : turnRate;

        curYaw += yawDiff * Math.min(1, dt * effectiveTurnRate);
        curPitch += (targetPitch - curPitch) * Math.min(1, dt * effectiveTurnRate);

        // Smoothly clamp banking roll to [-0.65, 0.65] radians (~37 deg) so ship NEVER flips upside down or spins!
        const targetRoll = Math.max(-0.65, Math.min(0.65, -yawDiff * 0.75));
        curRoll += (targetRoll - curRoll) * Math.min(1, dt * 4.0);

        // Precise forward & right unit vectors matching visual 3D model
        const eFwdX = -Math.sin(curYaw) * Math.cos(curPitch);
        const eFwdY = Math.sin(curPitch);
        const eFwdZ = -Math.cos(curYaw) * Math.cos(curPitch);

        const eRightX = Math.cos(curYaw);
        const eRightZ = -Math.sin(curYaw);

        const aimAlignment = (eFwdX * edx + eFwdY * edy + eFwdZ * edz) / Math.max(1, eDist);

        // -----------------------------------------------------------
        // EVASIVE DODGING BOT LOGIC: Enemy hulls detect incoming fire
        // -----------------------------------------------------------
        if (!enm.lastDodgeTime) enm.lastDodgeTime = 0;
        if (!enm.dodgeDuration) enm.dodgeDuration = 0;
        if (!enm.dodgeDir) enm.dodgeDir = [0, 0, 0];

        const isDodging = enm.dodgeDuration > 0;
        if (isDodging) {
          enm.dodgeDuration = Math.max(0, enm.dodgeDuration - dt);
          // Controlled banking roll during dodge maneuver
          curRoll = Math.max(-0.7, Math.min(0.7, curRoll + (enm.dodgeDir[0] > 0 ? 0.3 : -0.3)));
        } else if (now - enm.lastDodgeTime > (enm.type === 'interceptor' ? 1800 : enm.type === 'fighter' ? 2600 : 4200)) {
          // Check if any incoming player projectile is threatening this enemy hull
          for (let pi = 0; pi < updatedProjectiles.length; pi++) {
            const pr = updatedProjectiles[pi];
            if (!pr.isPlayer) continue;
            const pdx = pr.position[0] - enm.position[0];
            const pdy = pr.position[1] - enm.position[1];
            const pdz = pr.position[2] - enm.position[2];
            const pDistSq = pdx * pdx + pdy * pdy + pdz * pdz;

            // Danger bubble around enemy
            if (pDistSq < 170 * 170) {
              // Agile evasive lateral thruster dodge
              if (Math.random() < (enm.type === 'interceptor' ? 0.82 : 0.68)) {
                enm.lastDodgeTime = now;
                enm.dodgeDuration = enm.type === 'interceptor' ? 0.85 : enm.type === 'fighter' ? 0.75 : 1.0;
                const side = Math.random() > 0.5 ? 1 : -1;
                const vert = (Math.random() - 0.4) * 0.7;
                const dodgeSpd = enm.type === 'interceptor' ? 82 : enm.type === 'fighter' ? 65 : 35;
                enm.dodgeDir = [
                  eRightX * side * dodgeSpd,
                  vert * dodgeSpd,
                  eRightZ * side * dodgeSpd
                ];

                // Thruster dodge burst particles
                for (let dp = 0; dp < 5; dp++) {
                  newParticles.push({
                    id: `dodge-${Math.random()}`,
                    position: [enm.position[0], enm.position[1], enm.position[2]],
                    velocity: [(Math.random() - 0.5) * 25, (Math.random() - 0.5) * 25, (Math.random() - 0.5) * 25],
                    color: '#38bdf8',
                    size: 1.2,
                    life: 0.3,
                    maxLife: 0.3
                  });
                }
              }
              break;
            }
          }
        }

        enm.rotation = [curPitch, curYaw, curRoll];

        if (enm.type === 'fighter' || enm.type === 'interceptor') {
          const isInterceptor = enm.type === 'interceptor';
          // ---------------------------------------------------------
          // DOGFIGHT BREAKAWAY: Clean strafing passes without crowding
          // ---------------------------------------------------------
          if (!enm.breakawayDuration) enm.breakawayDuration = 0;

          if (eDist < (isInterceptor ? 110 : 130) && enm.breakawayDuration <= 0) {
            enm.breakawayDuration = isInterceptor ? 1.4 : 1.8;
            const side = Math.random() > 0.5 ? 1 : -1;
            const breakSpd = isInterceptor ? 115 : 90;
            enm.breakawayDir = [
              eFwdX * breakSpd + eRightX * (side * (isInterceptor ? 55 : 40)),
              (Math.random() - 0.3) * 35,
              eFwdZ * breakSpd + eRightZ * (side * (isInterceptor ? 55 : 40))
            ];
          }

          if (enm.breakawayDuration > 0) {
            enm.breakawayDuration -= dt;
            enm.state = 'flee';
            enm.velocity = [
              enm.breakawayDir![0],
              enm.breakawayDir![1],
              enm.breakawayDir![2]
            ];
          } else if (eDist < 820) {
            enm.state = 'attack';
            const approachSpd = eDist > 210 ? enm.speed : enm.speed * 0.45;
            const flankFreq = isInterceptor ? 0.0045 : 0.003;
            const flankAmp = isInterceptor ? 18 : 8;
            let vxMove = eFwdX * approachSpd + eRightX * Math.sin(now * flankFreq) * flankAmp;
            let vyMove = eFwdY * approachSpd + Math.cos(now * flankFreq) * 5;
            let vzMove = eFwdZ * approachSpd + eRightZ * Math.sin(now * flankFreq) * flankAmp;

            if (enm.dodgeDuration > 0 && enm.dodgeDir) {
              vxMove += enm.dodgeDir[0];
              vyMove += enm.dodgeDir[1];
              vzMove += enm.dodgeDir[2];
            }

            enm.velocity = [vxMove, vyMove, vzMove];

            // PRIMARY ATTACK: RAPID KINETIC BULLETS
            const fireCd = isInterceptor ? 520 : 750;
            if (aimAlignment > 0.4 && now - enm.lastShotTime > fireCd) {
              enm.lastShotTime = now;
              soundManager.playBulletFire(false);

              const isLeft = Math.random() > 0.5;
              const bOffset = isLeft ? -4.5 : 4.5;
              updatedProjectiles.push({
                id: `eproj-bullet-${Math.random()}`,
                type: 'bullet',
                position: [
                  enm.position[0] + eFwdX * 5.5 + eRightX * bOffset,
                  enm.position[1] + eFwdY * 5.5 - 0.4,
                  enm.position[2] + eFwdZ * 5.5 + eRightZ * bOffset
                ],
                velocity: [eFwdX * (isInterceptor ? 430 : 380), eFwdY * (isInterceptor ? 430 : 380), eFwdZ * (isInterceptor ? 430 : 380)],
                damage: isInterceptor ? 8 : 10,
                isPlayer: false,
                life: 2.0,
                maxLife: 2.0,
                color: isInterceptor ? '#38bdf8' : '#ff1744',
                size: 1.05
              });
            }

            // SECONDARY ATTACK (Fighter only): SWARM MINI-MISSILES
            if (!isInterceptor && eDist < 420 && now - (enm.lastMiniSalvoTime || 0) > 4200) {
              enm.lastMiniSalvoTime = now;
              soundManager.playMiniMissileLaunch(false);

              [-1.5, -0.5, 0.5, 1.5].forEach((fan) => {
                updatedProjectiles.push({
                  id: `eproj-mini-${Math.random()}`,
                  type: 'mini_missile',
                  position: [
                    enm.position[0] + eRightX * (fan * 3.8),
                    enm.position[1] + 0.4,
                    enm.position[2] + eRightZ * (fan * 3.8)
                  ],
                  velocity: [
                    eFwdX * 180 + eRightX * (fan * 25),
                    eFwdY * 180 + 10,
                    eFwdZ * 180 + eRightZ * (fan * 25)
                  ],
                  damage: 13,
                  isPlayer: false,
                  life: 3.8,
                  maxLife: 3.8,
                  color: '#c084fc',
                  size: 1.1,
                  homingTurnRate: 2.8
                });
              });
            }
          } else {
            enm.velocity = [Math.sin(now * 0.001) * 8, 0, Math.cos(now * 0.001) * 8];
          }

          enm.position = [
            enm.position[0] + enm.velocity[0] * dt,
            enm.position[1] + enm.velocity[1] * dt,
            enm.position[2] + enm.velocity[2] * dt
          ];
        } else if (enm.type === 'bomber') {
          if (eDist < 950) {
            enm.state = 'attack';
            const spd = eDist > 420 ? enm.speed : eDist < 260 ? -enm.speed * 0.6 : 6;
            enm.velocity = [
              eFwdX * spd + eRightX * Math.sin(now * 0.0015) * 14,
              eFwdY * spd + Math.cos(now * 0.0015) * 6,
              eFwdZ * spd + eRightZ * Math.sin(now * 0.0015) * 14
            ];

            // Telegraphed Siege Torpedo Strike (warns player 1.5s before launch)
            if (eDist < 680 && now - (enm.lastMissileTime || 0) > 5600) {
              if (!enm.chargeStartTime) {
                enm.chargeStartTime = now;
                missileLockWarningUntil = Math.max(missileLockWarningUntil, now + 1700);
                soundManager.playWarningAlarm();
              } else if (now - enm.chargeStartTime >= 1500) {
                enm.chargeStartTime = 0;
                enm.lastMissileTime = now;
                soundManager.playMissileLaunch(false);
                updatedProjectiles.push({
                  id: `eproj-bomber-torp-${Math.random()}`,
                  type: 'missile',
                  position: [enm.position[0] + eFwdX * 8, enm.position[1] + 2.0, enm.position[2] + eFwdZ * 8],
                  velocity: [eFwdX * 225, eFwdY * 225 + 15, eFwdZ * 225],
                  damage: 52,
                  isPlayer: false,
                  life: 5.2,
                  maxLife: 5.2,
                  color: '#f97316',
                  size: 1.75,
                  homingTurnRate: 2.35
                });
              }
            }

            // Defensive Twin Lasers
            if (aimAlignment > 0.35 && now - enm.lastShotTime > 1900) {
              enm.lastShotTime = now;
              soundManager.playLaserFire(false);
              [-5.5, 5.5].forEach((side) => {
                updatedProjectiles.push({
                  id: `eproj-bomber-laser-${Math.random()}`,
                  type: 'laser',
                  position: [enm.position[0] + eRightX * side, enm.position[1], enm.position[2] + eRightZ * side],
                  velocity: [eFwdX * 480, eFwdY * 480, eFwdZ * 480],
                  damage: 20,
                  isPlayer: false,
                  life: 2.1,
                  maxLife: 2.1,
                  color: '#f97316',
                  size: 1.35
                });
              });
            }
          }
          enm.position = [
            enm.position[0] + enm.velocity[0] * dt,
            enm.position[1] + enm.velocity[1] * dt,
            enm.position[2] + enm.velocity[2] * dt
          ];
        } else if (enm.type === 'support') {
          // Repair Drone: Escorts wounded allies & repairs their shields/hull
          let anchor: EnemyEntity | null = null;
          let lowestRatio = 2;
          for (const candidate of enemies) {
            if (candidate.id === enm.id || candidate.type === 'support') continue;
            const ratio = (candidate.health + candidate.shield) / Math.max(1, candidate.maxHealth + candidate.maxShield);
            if (candidate.type === 'boss' || candidate.type === 'cruiser' || ratio < lowestRatio) {
              lowestRatio = ratio;
              anchor = candidate;
              if (candidate.type === 'boss') break;
            }
          }

          if (anchor) {
            const adx = anchor.position[0] + Math.cos(now * 0.0012) * 55 - enm.position[0];
            const ady = anchor.position[1] + 18 - enm.position[1];
            const adz = anchor.position[2] + Math.sin(now * 0.0012) * 55 - enm.position[2];
            const aDist = Math.max(1, Math.sqrt(adx * adx + ady * ady + adz * adz));
            const moveSpd = aDist > 24 ? enm.speed : enm.speed * 0.3;
            enm.velocity = [(adx / aDist) * moveSpd, (ady / aDist) * moveSpd, (adz / aDist) * moveSpd];

            if (now - (enm.lastHealTime || 0) > 2200 && aDist < 280) {
              enm.lastHealTime = now;
              if (anchor.shield < anchor.maxShield) {
                anchor.shield = Math.min(anchor.maxShield, anchor.shield + 20);
              } else {
                anchor.health = Math.min(anchor.maxHealth, anchor.health + 16);
              }
              for (let hp = 1; hp <= 4; hp++) {
                const t = hp / 5;
                newParticles.push({
                  id: `heal-beam-${Math.random()}`,
                  position: [
                    enm.position[0] + (anchor.position[0] - enm.position[0]) * t,
                    enm.position[1] + (anchor.position[1] - enm.position[1]) * t,
                    enm.position[2] + (anchor.position[2] - enm.position[2]) * t
                  ],
                  velocity: [0, 6, 0],
                  color: '#10b981',
                  size: 1.6,
                  life: 0.45,
                  maxLife: 0.45
                });
              }
            }
          } else {
            enm.velocity = [
              eFwdX * (eDist > 260 ? enm.speed : 8) + eRightX * 16,
              Math.sin(now * 0.002) * 10,
              eFwdZ * (eDist > 260 ? enm.speed : 8) + eRightZ * 16
            ];
          }

          if (eDist < 420 && aimAlignment > 0.35 && now - enm.lastShotTime > 1600) {
            enm.lastShotTime = now;
            soundManager.playBulletFire(false);
            updatedProjectiles.push({
              id: `eproj-supp-${Math.random()}`,
              type: 'bullet',
              position: [enm.position[0] + eFwdX * 4, enm.position[1], enm.position[2] + eFwdZ * 4],
              velocity: [eFwdX * 360, eFwdY * 360, eFwdZ * 360],
              damage: 9,
              isPlayer: false,
              life: 1.8,
              maxLife: 1.8,
              color: '#10b981',
              size: 1.0
            });
          }

          enm.position = [
            enm.position[0] + enm.velocity[0] * dt,
            enm.position[1] + enm.velocity[1] * dt,
            enm.position[2] + enm.velocity[2] * dt
          ];
        } else if (enm.type === 'cruiser') {
          if (eDist < 950) {
            const spd = eDist > 260 ? 22 : eDist < 160 ? -12 : 6;
            let cvx = eFwdX * spd;
            let cvy = eFwdY * spd;
            let cvz = eFwdZ * spd;

            if (enm.dodgeDuration > 0 && enm.dodgeDir) {
              cvx += enm.dodgeDir[0] * 0.6;
              cvy += enm.dodgeDir[1] * 0.6;
              cvz += enm.dodgeDir[2] * 0.6;
            }

            enm.velocity = [cvx, cvy, cvz];

            // 1. PRIMARY ATTACK: PIERCING HEAVY LASER LANCE
            if (aimAlignment > 0.35 && now - enm.lastShotTime > 2200) {
              enm.lastShotTime = now;
              soundManager.playLaserFire(false);

              // Twin forward battery prow beams
              [-7.5, 7.5].forEach((side) => {
                updatedProjectiles.push({
                  id: `eproj-laser-${Math.random()}`,
                  type: 'laser',
                  position: [
                    enm.position[0] + eFwdX * 22 + eRightX * side,
                    enm.position[1] + eFwdY * 22 + 4.2,
                    enm.position[2] + eFwdZ * 22 + eRightZ * side
                  ],
                  velocity: [eFwdX * 580, eFwdY * 580, eFwdZ * 580],
                  damage: 32,
                  isPlayer: false,
                  life: 2.4,
                  maxLife: 2.4,
                  color: '#ff0055',
                  size: 1.5
                });
              });
            }

            // 2. SECONDARY ATTACK: HEAVY GUIDED MISSILE TORPEDO
            if (now - (enm.lastMissileTime || 0) > 4600 && eDist < 600) {
              enm.lastMissileTime = now;
              soundManager.playMissileLaunch(false);

              updatedProjectiles.push({
                id: `eproj-torp-${Math.random()}`,
                type: 'missile',
                position: [
                  enm.position[0] + eFwdX * 6,
                  enm.position[1] + 5.0,
                  enm.position[2] + eFwdZ * 6
                ],
                velocity: [eFwdX * 210, eFwdY * 210 + 25, eFwdZ * 210],
                damage: 48,
                isPlayer: false,
                life: 4.8,
                maxLife: 4.8,
                color: '#f97316',
                size: 1.6,
                homingTurnRate: 1.9
              });
            }
          }

          enm.position = [
            enm.position[0] + enm.velocity[0] * dt,
            enm.position[1] + enm.velocity[1] * dt,
            enm.position[2] + enm.velocity[2] * dt
          ];
        } else if (enm.type === 'boss') {
          // 2-Phase Dreadnought Boss: Enters Phase 2 at <= 50% HP and deploys escort interceptors
          if ((enm.phase || 1) === 1 && enm.health <= enm.maxHealth * 0.5) {
            enm.phase = 2;
            if (!enm.escortsSpawned) {
              enm.escortsSpawned = true;
              enemies.push(
                createContinuousSpawnEnemy('interceptor', enm.position, curYaw - 0.5, currentSector.dangerLevel),
                createContinuousSpawnEnemy('interceptor', enm.position, curYaw + 0.5, currentSector.dangerLevel)
              );
            }
            soundManager.playBossWarning();
            tacticalAlert = {
              id: `boss-p2-${now}`,
              message: `${enm.name.toUpperCase()} // PHASE 2 OVERDRIVE`,
              subtext: 'INTERCEPTOR ESCORTS DEPLOYED // SPINAL BEAM CHARGING',
              type: 'boss',
              expiresAt: now + 6000
            };
          }

          const isPhase2 = (enm.phase || 1) === 2;
          if (eDist < 1400) {
            const p2SpeedMult = isPhase2 ? 1.25 : 1.0;
            const fwdSpd = (eDist > 360 ? 34 : eDist < 190 ? -26 : Math.sin(now * 0.001) * 14) * p2SpeedMult;
            const strafeSpd = Math.sin(now * 0.0012 + (enm.id.charCodeAt(0) || 0)) * 28 * p2SpeedMult;
            const vertSpd = Math.cos(now * 0.0015 + (enm.id.charCodeAt(1) || 0)) * 16;

            enm.velocity = [
              eFwdX * fwdSpd + eRightX * strafeSpd,
              eFwdY * fwdSpd + vertSpd,
              eFwdZ * fwdSpd + eRightZ * strafeSpd
            ];

            // Phase 2 Telegraphed Spinal Mega-Beam
            if (isPhase2 && enm.chargeStartTime && now - enm.chargeStartTime >= 1200) {
              enm.chargeStartTime = 0;
              enm.lastShotTime = now;
              soundManager.playLaserFire(false);
              updatedProjectiles.push({
                id: `eproj-boss-spinal-${Math.random()}`,
                type: 'laser',
                position: [enm.position[0] + eFwdX * 64, enm.position[1] + 10.0, enm.position[2] + eFwdZ * 64],
                velocity: [eFwdX * 720, eFwdY * 720, eFwdZ * 720],
                damage: 72,
                isPlayer: false,
                life: 2.6,
                maxLife: 2.6,
                color: '#f43f5e',
                size: 2.8
              });
            }

            // TACTICAL MULTI-ATTACK ROTATION FOR DREADNOUGHT FLAGSHIP
            const bossCooldown = isPhase2 ? 1150 : 1500;
            if (!enm.chargeStartTime && aimAlignment > 0.3 && now - enm.lastShotTime > bossCooldown) {
              enm.lastShotTime = now;
              const mode = Math.floor(now / bossCooldown) % 4;

              if (mode === 0 && isPhase2) {
                enm.chargeStartTime = now;
                missileLockWarningUntil = Math.max(missileLockWarningUntil, now + 1350);
                soundManager.playWarningAlarm();
              } else if (mode === 0) {
                // Spinal Heavy Laser Beam
                soundManager.playLaserFire(false);
                updatedProjectiles.push({
                  id: `eproj-boss-beam-${Math.random()}`,
                  type: 'laser',
                  position: [enm.position[0] + eFwdX * 62, enm.position[1] + 10.0, enm.position[2] + eFwdZ * 62],
                  velocity: [eFwdX * 660, eFwdY * 660, eFwdZ * 660],
                  damage: 55,
                  isPlayer: false,
                  life: 2.6,
                  maxLife: 2.6,
                  color: '#c026d3',
                  size: 2.2
                });
              } else if (mode === 1) {
                // Twin Heavy Guided Torpedoes
                missileLockWarningUntil = Math.max(missileLockWarningUntil, now + 1500);
                soundManager.playMissileLaunch(false);
                [-14, 14].forEach((side) => {
                  updatedProjectiles.push({
                    id: `eproj-boss-missile-${Math.random()}`,
                    type: 'missile',
                    position: [
                      enm.position[0] + eRightX * side,
                      enm.position[1] + 6.0,
                      enm.position[2] + eRightZ * side
                    ],
                    velocity: [eFwdX * 220 + eRightX * (side > 0 ? 30 : -30), eFwdY * 220 + 20, eFwdZ * 220],
                    damage: 50,
                    isPlayer: false,
                    life: 5.0,
                    maxLife: 5.0,
                    color: '#f97316',
                    size: 1.7,
                    homingTurnRate: 2.1
                  });
                });
              } else if (mode === 2) {
                // Swarm of 6 Mini-Missiles
                soundManager.playMiniMissileLaunch(false);
                [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].forEach((fan) => {
                  updatedProjectiles.push({
                    id: `eproj-boss-mini-${Math.random()}`,
                    type: 'mini_missile',
                    position: [
                      enm.position[0] + eRightX * (fan * 5.0),
                      enm.position[1] + 8.0,
                      enm.position[2] + eRightZ * (fan * 5.0)
                    ],
                    velocity: [
                      eFwdX * 200 + eRightX * (fan * 25),
                      eFwdY * 200 + 15,
                      eFwdZ * 200 + eRightZ * (fan * 25)
                    ],
                    damage: 16,
                    isPlayer: false,
                    life: 4.2,
                    maxLife: 4.2,
                    color: '#e879f9',
                    size: 1.2,
                    homingTurnRate: 3.0
                  });
                });
              } else {
                // Flak Battery Suppression Bullets
                soundManager.playBulletFire(false);
                [-18, 18].forEach((side) => {
                  updatedProjectiles.push({
                    id: `eproj-boss-bullet-${Math.random()}`,
                    type: 'bullet',
                    position: [
                      enm.position[0] + eFwdX * 20 + eRightX * side,
                      enm.position[1] + 4.0,
                      enm.position[2] + eFwdZ * 20 + eRightZ * side
                    ],
                    velocity: [eFwdX * 420, eFwdY * 420, eFwdZ * 420],
                    damage: 12,
                    isPlayer: false,
                    life: 2.0,
                    maxLife: 2.0,
                    color: '#ff1744',
                    size: 1.2
                  });
                });
              }
            }
          }

          enm.position = [
            enm.position[0] + enm.velocity[0] * dt,
            enm.position[1] + enm.velocity[1] * dt,
            enm.position[2] + enm.velocity[2] * dt
          ];
        } else if (enm.type === 'turret') {
          if (aimAlignment > 0.3 && now - enm.lastShotTime > 800) {
            enm.lastShotTime = now;
            soundManager.playBulletFire(false);
            [-2.0, 2.0].forEach((side) => {
              updatedProjectiles.push({
                id: `eproj-turret-${Math.random()}`,
                type: 'bullet',
                position: [
                  enm.position[0] + eFwdX * 6 + eRightX * side,
                  enm.position[1] + 3.5,
                  enm.position[2] + eFwdZ * 6 + eRightZ * side
                ],
                velocity: [eFwdX * 360, eFwdY * 360, eFwdZ * 360],
                damage: 12,
                isPlayer: false,
                life: 2.2,
                maxLife: 2.2,
                color: '#c026d3',
                size: 1.1
              });
            });
          }
        }
      }

      // Collectibles & Magnetism
      const updatedCollectibles: CollectibleEntity[] = [];
      const cargo = { ...s.cargo };
      const currentCargoTotal = Object.values(cargo).reduce((a, b) => a + b, 0);
      const magnetRadius = 35 + upgrades.magnet * 30 + (hasMod('salvage_drone') ? 40 : 0);
      const scoopRadius = 6.0;

      for (const col of newCollectibles) {
        const cdx = px - col.position[0];
        const cdy = py - col.position[1];
        const cdz = pz - col.position[2];
        const cDist = Math.sqrt(cdx * cdx + cdy * cdy + cdz * cdz);

        const isShieldCore = col.mineralType === 'shield_core';
        const isHealthCore = col.mineralType === 'health_core';
        const isSpecialCore = isShieldCore || isHealthCore;
        const effScoopRadius = isSpecialCore ? 16.0 : scoopRadius;
        const effMagnetRadius = isSpecialCore ? 95 + upgrades.magnet * 35 : magnetRadius;

        if (cDist < effScoopRadius) {
          if (isShieldCore) {
            soundManager.playResourcePickup();
            playerShield = s.maxShield; // Only this item repairs shield!
            get().updateQuestProgress('collect_cores', 1);
            tacticalAlert = {
              id: `shield-repaired-${now}`,
              message: 'SHIELD CORE ACQUIRED!',
              subtext: `SHIELD INTEGRITY FULLY RESTORED TO ${s.maxShield} MW`,
              type: 'victory',
              expiresAt: now + 5000
            };
            // Protective radiant blue energy burst
            for (let sp = 0; sp < 30; sp++) {
              newParticles.push({
                id: `shield-burst-${Math.random()}`,
                position: [px, py, pz],
                velocity: [(Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45],
                color: '#38bdf8',
                size: 2.2,
                life: 1.0,
                maxLife: 1.0
              });
            }
          } else if (isHealthCore) {
            soundManager.playResourcePickup();
            // Fills 50 health, capped at maxHealth
            const healAmount = 50;
            const previousHealth = playerHealth;
            playerHealth = Math.min(s.maxHealth, playerHealth + healAmount);
            const actualHealed = Math.round(playerHealth - previousHealth);
            get().updateQuestProgress('collect_cores', 1);
            tacticalAlert = {
              id: `health-repaired-${now}`,
              message: 'NANITE HEALTH CORE ACQUIRED!',
              subtext: `+${actualHealed} HULL REPAIRED // HEALTH: ${Math.round(playerHealth)}/${s.maxHealth}`,
              type: 'victory',
              expiresAt: now + 5000
            };
            // Radiant emerald bio-nanite healing burst
            for (let sp = 0; sp < 30; sp++) {
              newParticles.push({
                id: `heal-burst-${Math.random()}`,
                position: [px, py, pz],
                velocity: [(Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45, (Math.random() - 0.5) * 45],
                color: '#22c55e',
                size: 2.2,
                life: 1.0,
                maxLife: 1.0
              });
            }
          } else if (currentCargoTotal < s.maxCargoCapacity) {
            soundManager.playResourcePickup();
            const mType = col.mineralType as 'iron' | 'titanium' | 'plasma' | 'nova';
            cargo[mType] = (cargo[mType] || 0) + col.amount;
          }
        } else {
          if (cDist < effMagnetRadius) {
            const pullSpeed = (isSpecialCore ? 35 : 45) + (1 - cDist / effMagnetRadius) * (isSpecialCore ? 65 : 85);
            col.position = [
              col.position[0] + (cdx / cDist) * pullSpeed * dt,
              col.position[1] + (cdy / cDist) * pullSpeed * dt,
              col.position[2] + (cdz / cDist) * pullSpeed * dt
            ];
          } else {
            col.position = [
              col.position[0] + col.velocity[0] * dt,
              col.position[1] + col.velocity[1] * dt,
              col.position[2] + col.velocity[2] * dt
            ];
          }
          updatedCollectibles.push({ ...col });
        }
      }

      // Particles (capped to keep explosion bursts smooth)
      const updatedParticles: ParticleEntity[] = [];
      for (let i = 0; i < newParticles.length; i++) {
        const pt = newParticles[i];
        const ptLife = pt.life - dt;
        if (ptLife > 0) {
          updatedParticles.push({
            ...pt,
            position: [
              pt.position[0] + pt.velocity[0] * dt,
              pt.position[1] + pt.velocity[1] * dt,
              pt.position[2] + pt.velocity[2] * dt
            ],
            life: ptLife
          });
        }
      }
      if (updatedParticles.length > 350) {
        updatedParticles.splice(0, updatedParticles.length - 350);
      }

      // Update state
      set({
        position: [px, py, pz],
        velocity: [vx, vy, vz],
        rotation: [pitch, yaw, roll],
        speed: curSpeed,
        health: playerHealth,
        shield: playerShield,
        lastDamageTime,
        fuel,
        weaponHeat: heat,
        isOverheated: overheated,
        lastPrimaryShot: lastPShot,
        lastSecondaryShot: lastSShot,
        secondaryAmmo,
        secondaryRechargeProgress,
        lastHitTime,
        lastHitType,
        damageFlashTime,
        damageAngle,
        missileLockWarningUntil,
        comboCount,
        comboExpiresAt,
        currentSector,
        securedSectors,
        nearbyStationId,
        activeLandmarkId,
        targetedEntityId,
        asteroids,
        enemies,
        collectibles: updatedCollectibles,
        projectiles: updatedProjectiles,
        particles: updatedParticles,
        cargo,
        credits: s.credits + creditsEarned,
        score: s.score + scoreEarned,
        kills: s.kills + killsEarned,
        stars: s.stars + starsEarned,
        sectorEnemiesDefeated,
        sectorBossSpawned,
        sectorBossDefeated,
        sectorExplorationTime: newExplorationTime,
        lastEnemySpawnTime,
        tacticalAlert,
        quickTurnRemaining,
        loadedChunkKeys,
        lastChunkCheckTime
      });
    }
  };
});
