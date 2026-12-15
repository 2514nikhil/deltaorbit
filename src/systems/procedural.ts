import {
  SectorData,
  PlanetEntity,
  AsteroidEntity,
  EnemyEntity,
  SectorLandmark,
  SectorModifier
} from '../types';

// Simple fast deterministic pseudo-random number generator (Mulberry32)
export function createRng(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function coordToSeed(x: number, y: number, z: number): number {
  return (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
}

// -------------------------------------------------------------
// CHUNK-BASED INFINITE SPACE CONFIGURATION (Minecraft-style)
// -------------------------------------------------------------
export const CHUNK_SIZE = 1200; // Expanded space units for vast epic battleground
export const CHUNK_ACTIVE_RADIUS = 2; // Radius in chunks around player to load (5x5x5 grid)
export const CHUNK_UNLOAD_RADIUS = 3; // Radius beyond which chunks unload

export function posToChunkCoord(pos: [number, number, number]): [number, number, number] {
  return [
    Math.floor(pos[0] / CHUNK_SIZE),
    Math.floor(pos[1] / CHUNK_SIZE),
    Math.floor(pos[2] / CHUNK_SIZE)
  ];
}

export function chunkCoordToKey(cx: number, cy: number, cz: number): string {
  return `${cx}:${cy}:${cz}`;
}

export function keyToChunkCoord(key: string): [number, number, number] {
  const parts = key.split(':').map(Number);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

// Deterministically generate asteroids within a specific 3D chunk
export function generateChunkAsteroids(
  cx: number,
  cy: number,
  cz: number,
  dangerLevel: number = 2,
  denseBelt: boolean = false
): AsteroidEntity[] {
  const seed = coordToSeed(cx * 17 + 103, cy * 31 + 409, cz * 47 + 719);
  const rand = createRng(seed);

  if (rand() < (denseBelt ? 0.25 : 0.55)) {
    return [];
  }

  const count = (denseBelt ? 2 : 1) + Math.floor(rand() * (denseBelt ? 4 : 3));
  const asteroids: AsteroidEntity[] = [];

  const minX = cx * CHUNK_SIZE;
  const minY = cy * CHUNK_SIZE;
  const minZ = cz * CHUNK_SIZE;

  for (let i = 0; i < count; i++) {
    const posX = minX + 120 + rand() * (CHUNK_SIZE - 240);
    const posY = minY + 120 + rand() * (CHUNK_SIZE - 240);
    const posZ = minZ + 120 + rand() * (CHUNK_SIZE - 240);

    // Keep immediate spawn corridor around [0, 0, 60] clear in origin chunk
    if (cx === 0 && cy === 0 && cz === 0) {
      const distFromSpawn = Math.hypot(posX, posY, posZ - 60);
      if (distFromSpawn < 180) continue;
    }

    const scale = 14 + rand() * 22; // Massive, solid celestial rock

    const mRoll = rand();
    let mType: AsteroidEntity['mineralType'] = 'iron';
    let mineralBonus = 30;
    if (mRoll > 0.82 - dangerLevel * 0.03) {
      mType = 'nova';
      mineralBonus = 110;
    } else if (mRoll > 0.58) {
      mType = 'plasma';
      mineralBonus = 75;
    } else if (mRoll > 0.3) {
      mType = 'titanium';
      mineralBonus = 50;
    }

    // Destructible mineral asteroids: mineable with weapons, hazardous on collision
    const astHp = Math.round(scale * 4.5 + mineralBonus);

    asteroids.push({
      id: `ast-${cx}-${cy}-${cz}-${i}`,
      position: [posX, posY, posZ],
      rotation: [rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2],
      rotSpeed: [(rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2],
      scale,
      health: astHp,
      maxHealth: astHp,
      mineralType: mType
    });
  }

  return asteroids;
}

// Deterministically generate planets in specific planetary sector chunks
export function generateChunkPlanets(cx: number, cy: number, cz: number): PlanetEntity[] {
  // Major solar system planets at landmark chunk coordinates
  const isLandmark = (cx % 6 === 0 && cz % 6 === 0 && Math.abs(cy) <= 1) || (cx === 0 && cz === 2 && cy === 0);
  if (!isLandmark) return [];

  const seed = coordToSeed(cx * 91 + 5, cy * 53 + 7, cz * 73 + 11);
  const rand = createRng(seed);

  const biomes: Array<PlanetEntity['type']> = ['terrestrial', 'volcanic', 'ice', 'gas_giant', 'desert'];
  const pBiome = biomes[Math.floor(rand() * biomes.length)];
  const isRingedArchetype = pBiome === 'gas_giant' && rand() > 0.72;
  const pRadius = pBiome === 'gas_giant' ? 260 + rand() * 80 : 130 + rand() * 60;

  const posX = cx * CHUNK_SIZE + CHUNK_SIZE * 0.5;
  const posY = cy * CHUNK_SIZE + CHUNK_SIZE * 0.5;
  const posZ = cz * CHUNK_SIZE + CHUNK_SIZE * 0.5;

  const colorsByType: Record<PlanetEntity['type'], { color: string; atmo: string }> = {
    terrestrial: { color: '#2563eb', atmo: '#60a5fa' },
    volcanic: { color: '#dc2626', atmo: '#f97316' },
    ice: { color: '#38bdf8', atmo: '#e0f2fe' },
    gas_giant: { color: '#ea580c', atmo: '#fed7aa' },
    desert: { color: '#d97706', atmo: '#fef3c7' },
    moon: { color: '#94a3b8', atmo: '#cbd5e1' }
  };

  const PLANET_NAMES = [
    'Aethelgard', 'Borealis', 'Chronos', 'Drakon', 'Eos', 'Forus', 'Gorgon',
    'Hyperia', 'Ignis Prime', 'Jovian Minor', 'Kryos', 'Luxor', 'Mimas IV',
    'Nereus', 'Onyx', 'Pandora', 'Quasar IX', 'Rhea', 'Styx', 'Tartarus'
  ];
  const pName = `${PLANET_NAMES[Math.floor(rand() * PLANET_NAMES.length)]} [${cx},${cz}]`;

  return [
    {
      id: `planet-${cx}-${cy}-${cz}`,
      name: pName,
      type: pBiome,
      position: [posX, posY, posZ],
      radius: pRadius,
      color: colorsByType[pBiome].color,
      atmosphereColor: colorsByType[pBiome].atmo,
      hasRings: isRingedArchetype,
      description: 'Massive solar system body with gravitational pull and dense core.',
      resources: ['Titanium Ore', 'Quantum Plasma', 'Nova Crystals']
    }
  ];
}

const SECTOR_PREFIXES = [
  'Alpha', 'Nova', 'Proxima', 'Kepler', 'Vega', 'Sirius', 'Orion', 'Cygnus',
  'Helios', 'Antares', 'Centauri', 'Polaris', 'Titan', 'Apex', 'Vanguard',
  'Omega', 'Nebula', 'Epsilon', 'Zenith', 'Hyperion'
];

const SECTOR_SUFFIXES = [
  'Prime', 'Outpost', 'Rift', 'Expanse', 'Station', 'Belt', 'Void', 'Gateway',
  'Crucible', 'Sector', 'Dominion', 'Cluster', 'Reach', 'Sanctuary', 'Depths'
];

export function generateSectorData(coord: [number, number, number]): SectorData {
  const [x, y, z] = coord;
  const seed = coordToSeed(x, y, z);
  const rand = createRng(seed);

  const isOrigin = x === 0 && y === 0 && z === 0;
  const distFromCenter = Math.sqrt(x * x + y * y + z * z);
  const dangerLevel = isOrigin ? 1 : Math.min(5, Math.max(1, Math.round(distFromCenter * 0.85 + rand() * 1.6)));

  const prefix = SECTOR_PREFIXES[Math.floor(rand() * SECTOR_PREFIXES.length)];
  const suffix = SECTOR_SUFFIXES[Math.floor(rand() * SECTOR_SUFFIXES.length)];
  const name = isOrigin ? 'Sol System' : `${prefix} ${suffix}`;

  const starColorByDanger: Record<number, string> = {
    1: '#93c5fd', // Blue Subgiant
    2: '#e0f2fe', // Yellow-White
    3: '#fff3c4', // Sol-Type Yellow
    4: '#fdba74', // Orange Giant
    5: '#fca5a5'  // Red Supergiant
  };
  const starColor = isOrigin ? '#fffdf0' : (starColorByDanger[dangerLevel] || '#fffdf0');

  let planets: PlanetEntity[];

  if (isOrigin) {
    planets = [
      {
        id: 'planet-earth-0',
        name: 'Earth',
        type: 'terrestrial',
        position: [1400, -180, 2400],
        radius: 180,
        color: '#2563eb',
        atmosphereColor: '#60a5fa',
        hasRings: false,
        description: 'Orbital defense hub and carrier resupply corridor.',
        resources: ['Ferrous Ore', 'Refined Titanium']
      },
      {
        id: 'planet-moon-6',
        name: 'Luna',
        type: 'moon',
        position: [1820, -40, 2680],
        radius: 95,
        color: '#94a3b8',
        atmosphereColor: '#cbd5e1',
        hasRings: false,
        description: 'Cratered natural satellite with orbital relay beacons.',
        resources: ['Titanium Ore', 'Helium-3']
      },
      {
        id: 'planet-jupiter-1',
        name: 'Jupiter',
        type: 'gas_giant',
        position: [-3200, 480, -3600],
        radius: 360,
        color: '#ea580c',
        atmosphereColor: '#fed7aa',
        hasRings: false,
        description: 'High-gravity gas giant with dense metallic hydrogen storms.',
        resources: ['Quantum Plasma', 'Nova Crystals']
      },
      {
        id: 'planet-saturn-2',
        name: 'Saturn',
        type: 'gas_giant',
        position: [-1100, -750, -5400],
        radius: 310,
        color: '#eab308',
        atmosphereColor: '#fef08a',
        hasRings: true,
        description: 'Ringed gas giant bordered by dense icy debris belts.',
        resources: ['Antimatter Motes', 'Zero-Point Crystals']
      },
      {
        id: 'planet-mars-3',
        name: 'Mars',
        type: 'volcanic',
        position: [3800, -320, -2200],
        radius: 190,
        color: '#dc2626',
        atmosphereColor: '#f97316',
        hasRings: false,
        description: 'Iron-oxide frontier world with deep canyon networks.',
        resources: ['Nova Crystals', 'Dense Obsidian']
      },
      {
        id: 'planet-neptune-4',
        name: 'Neptune',
        type: 'ice',
        position: [-2400, -420, 3200],
        radius: 200,
        color: '#38bdf8',
        atmosphereColor: '#e0f2fe',
        hasRings: false,
        description: 'Outer ice giant swept by supersonic methane storms.',
        resources: ['Pure Deuterium', 'Cryo Diamonds']
      },
      {
        id: 'planet-venus-5',
        name: 'Venus',
        type: 'desert',
        position: [4200, 680, 2600],
        radius: 180,
        color: '#d97706',
        atmosphereColor: '#fde68a',
        hasRings: false,
        description: 'Super-dense greenhouse atmosphere and volcanic crust.',
        resources: ['Solarite', 'Titanium Shards']
      }
    ];
  } else {
    const biomes: Array<PlanetEntity['type']> = ['terrestrial', 'volcanic', 'ice', 'gas_giant', 'desert', 'moon'];
    const procNames = [
      'Aethel', 'Borealis', 'Chronos', 'Drakon', 'Eos', 'Forus', 'Gorgon',
      'Hyperia', 'Ignis', 'Jovian', 'Kryos', 'Luxor', 'Mimas', 'Nereus',
      'Onyx', 'Pandora', 'Rhea', 'Styx', 'Tartarus', 'Vesper'
    ];
    const planetCount = 3 + Math.floor(rand() * 4); // 3 to 6 planets
    planets = [];
    for (let i = 0; i < planetCount; i++) {
      const biome = biomes[Math.floor(rand() * biomes.length)];
      const angle = (i / planetCount) * Math.PI * 2 + rand() * 0.7;
      const dist = 1600 + rand() * 3400;
      const py = (rand() - 0.5) * 1100;
      const pRadius = biome === 'gas_giant' ? 260 + rand() * 110 : biome === 'moon' ? 85 + rand() * 35 : 140 + rand() * 75;
      const pName = `${procNames[Math.floor(rand() * procNames.length)]}-${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}`;
      planets.push({
        id: `planet-${x}-${y}-${z}-${i}`,
        name: pName,
        type: biome,
        position: [Math.cos(angle) * dist, py, Math.sin(angle) * dist],
        radius: pRadius,
        color: biome === 'volcanic' ? '#dc2626' : biome === 'ice' ? '#38bdf8' : biome === 'gas_giant' ? '#ea580c' : biome === 'moon' ? '#94a3b8' : '#2563eb',
        atmosphereColor: biome === 'volcanic' ? '#f97316' : biome === 'ice' ? '#e0f2fe' : biome === 'gas_giant' ? '#fed7aa' : '#60a5fa',
        hasRings: biome === 'gas_giant' && rand() > 0.55,
        description: `Surveyed ${biome.replace('_', ' ')} world in sector [${x}, ${z}].`,
        resources: ['Titanium Ore', 'Quantum Plasma', 'Nova Crystals']
      });
    }
  }

  const MODIFIER_META: Record<SectorModifier, { label: string; desc: string }> = {
    clear: { label: 'STANDARD ORBIT', desc: 'Nominal flight & sensor telemetry.' },
    debris_belt: { label: 'DENSE DEBRIS BELT', desc: '2x asteroid density with rich mineral yields.' },
    ion_storm: { label: 'ION STORM', desc: '+25% Laser damage and +25% faster cooling.' },
    solar_flare: { label: 'SOLAR FLARE ZONE', desc: '+35% Credits and Score from all hostiles.' },
    high_piracy: { label: 'HIGH-PIRACY FRONTIER', desc: 'Heavy cruiser patrols and +1 bonus Star per boss.' }
  };

  let modifier: SectorModifier = 'clear';
  if (!isOrigin) {
    const mods: SectorModifier[] = ['clear', 'debris_belt', 'ion_storm', 'solar_flare', 'high_piracy'];
    modifier = mods[Math.floor(rand() * mods.length)];
  }
  const modMeta = MODIFIER_META[modifier];

  const landmarks: SectorLandmark[] = [];
  if (isOrigin) {
    landmarks.push(
      {
        id: 'lm-sol-station',
        type: 'station',
        name: 'Vanguard Dock Alpha',
        position: [280, 20, -360],
        radius: 130,
        health: 9999,
        maxHealth: 9999,
        captureProgress: 100,
        isCompleted: false,
        faction: 'friendly'
      },
      {
        id: 'lm-sol-relay',
        type: 'relay',
        name: 'Corsair Comm Relay',
        position: [-540, 40, -760],
        radius: 55,
        health: 480,
        maxHealth: 480,
        captureProgress: 0,
        isCompleted: false,
        faction: 'hostile'
      },
      {
        id: 'lm-sol-derelict',
        type: 'derelict',
        name: 'Wrecked Freighter Icarus',
        position: [640, -35, -720],
        radius: 95,
        health: 500,
        maxHealth: 500,
        captureProgress: 0,
        isCompleted: false,
        faction: 'neutral'
      },
      {
        id: 'lm-sol-zone',
        type: 'contested_zone',
        name: 'Nav Beacon Delta-4',
        position: [-360, -25, 480],
        radius: 155,
        health: 1000,
        maxHealth: 1000,
        captureProgress: 0,
        isCompleted: false,
        faction: 'neutral'
      }
    );
  } else {
    const stAngle = rand() * Math.PI * 2;
    landmarks.push({
      id: `lm-${x}-${y}-${z}-station`,
      type: 'station',
      name: `${prefix} Outpost`,
      position: [Math.cos(stAngle) * 420, (rand() - 0.5) * 90, Math.sin(stAngle) * 420],
      radius: 130,
      health: 9999,
      maxHealth: 9999,
      captureProgress: 100,
      isCompleted: false,
      faction: 'friendly'
    });

    const objTypes: Array<'relay' | 'derelict' | 'contested_zone'> = ['relay', 'derelict', 'contested_zone'];
    for (let li = 0; li < 2; li++) {
      const lType = objTypes[Math.floor(rand() * objTypes.length)];
      const ang = stAngle + (li + 1) * 2.1 + rand() * 0.5;
      const dist = 620 + rand() * 480;
      const hp = 450 + dangerLevel * 120;
      landmarks.push({
        id: `lm-${x}-${y}-${z}-${li}`,
        type: lType,
        name:
          lType === 'relay'
            ? `${prefix} Pirate Relay`
            : lType === 'derelict'
            ? `${prefix} Salvage Hulk`
            : `${prefix} Orbital Sector Zone`,
        position: [Math.cos(ang) * dist, (rand() - 0.5) * 140, Math.sin(ang) * dist],
        radius: lType === 'contested_zone' ? 155 : lType === 'derelict' ? 95 : 55,
        health: hp,
        maxHealth: hp,
        captureProgress: 0,
        isCompleted: false,
        faction: lType === 'relay' ? 'hostile' : 'neutral'
      });
    }
  }

  return {
    coord,
    id: `sector-${x}-${y}-${z}`,
    name,
    dangerLevel,
    description: isOrigin
      ? 'Core patrol corridor spanning Earth, Luna, Mars, and the outer giants.'
      : `Frontier sector [${x}, ${z}] • Threat Level ${dangerLevel}/5.`,
    planets,
    landmarks,
    modifier,
    modifierLabel: modMeta.label,
    modifierDesc: modMeta.desc,
    starColor,
    asteroidDensity: modifier === 'debris_belt' ? 48 : 24,
    enemyCount: 0,
    hasBoss: dangerLevel >= 2 || isOrigin
  };
}

export function getInitialChunkKeys(): string[] {
  const keys: string[] = [];
  for (let cx = -1; cx <= 1; cx++) {
    for (let cy = -1; cy <= 1; cy++) {
      for (let cz = -1; cz <= 1; cz++) {
        keys.push(`${cx}:${cy}:${cz}`);
      }
    }
  }
  return keys;
}

export function generatePreRenderedSectorAsteroids(
  dangerLevel: number = 1,
  denseBelt: boolean = false
): AsteroidEntity[] {
  const asteroids: AsteroidEntity[] = [];
  const seen = new Set<string>();
  for (let cx = -2; cx <= 2; cx++) {
    for (let cy = -1; cy <= 1; cy++) {
      for (let cz = -2; cz <= 2; cz++) {
        const chunkAsts = generateChunkAsteroids(cx, cy, cz, dangerLevel, denseBelt);
        for (let i = 0; i < chunkAsts.length; i++) {
          const ast = chunkAsts[i];
          if (!seen.has(ast.id)) {
            seen.add(ast.id);
            asteroids.push(ast);
          }
        }
      }
    }
  }
  return asteroids;
}

export function generateInitialSectorAsteroids(): AsteroidEntity[] {
  return generatePreRenderedSectorAsteroids(1, false);
}

export function generateSectorAsteroids(sector: SectorData): AsteroidEntity[] {
  return generatePreRenderedSectorAsteroids(sector.dangerLevel || 1, sector.modifier === 'debris_belt');
}

export function generateSectorEnemies(_sector: SectorData): EnemyEntity[] {
  return [];
}

// -------------------------------------------------------------
// CONTINUOUS ENEMY SPAWNING WITH ROLE DIVERSITY
// -------------------------------------------------------------
export function createContinuousSpawnEnemy(
  type: 'fighter' | 'interceptor' | 'bomber' | 'support' | 'cruiser' | 'boss',
  playerPos: [number, number, number],
  playerYaw: number,
  difficulty: number = 1
): EnemyEntity {
  const [px, py, pz] = playerPos;
  const spawnAngle = playerYaw + (Math.random() - 0.5) * 1.4;
  const spawnDist = type === 'boss' ? 680 + Math.random() * 120 : 320 + Math.random() * 160;
  const spawnY = py + (Math.random() - 0.5) * 80;

  const ex = px - Math.sin(spawnAngle) * spawnDist;
  const ey = spawnY;
  const ez = pz - Math.cos(spawnAngle) * spawnDist;

  const id = `hostile-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const initialYaw = Math.atan2(-(px - ex), -(pz - ez));

  if (type === 'boss') {
    const bossNames = [
      'Leviathan Dreadnought',
      'Valkyrie Siege Carrier',
      'Gorgon Heavy Flagship',
      'Acheron Command Hulk'
    ];
    const name = bossNames[Math.floor(Math.random() * bossNames.length)];

    return {
      id,
      type: 'boss',
      name,
      position: [ex, ey, ez],
      velocity: [0, 0, 0],
      rotation: [0, initialYaw, 0],
      health: 850 + difficulty * 160,
      maxHealth: 850 + difficulty * 160,
      shield: 420 + difficulty * 100,
      maxShield: 420 + difficulty * 100,
      speed: 20,
      state: 'patrol',
      lastShotTime: 0,
      phase: 1,
      escortsSpawned: false,
      creditsReward: 1500,
      scoreReward: 4000,
      starsReward: 6
    };
  }

  if (type === 'cruiser') {
    return {
      id,
      type: 'cruiser',
      name: 'Corsair Assault Cruiser',
      position: [ex, ey, ez],
      velocity: [0, 0, 0],
      rotation: [0, initialYaw, 0],
      health: 240 + difficulty * 40,
      maxHealth: 240 + difficulty * 40,
      shield: 120 + difficulty * 30,
      maxShield: 120 + difficulty * 30,
      speed: 24,
      state: 'patrol',
      lastShotTime: 0,
      creditsReward: 250,
      scoreReward: 600,
      starsReward: 2
    };
  }

  if (type === 'bomber') {
    return {
      id,
      type: 'bomber',
      name: 'Siege Torpedo Bomber',
      position: [ex, ey, ez],
      velocity: [0, 0, 0],
      rotation: [0, initialYaw, 0],
      health: 150 + difficulty * 25,
      maxHealth: 150 + difficulty * 25,
      shield: 80 + difficulty * 20,
      maxShield: 80 + difficulty * 20,
      speed: 26,
      state: 'patrol',
      lastShotTime: 0,
      creditsReward: 160,
      scoreReward: 380,
      starsReward: 1
    };
  }

  if (type === 'support') {
    return {
      id,
      type: 'support',
      name: 'Aegis Repair Drone',
      position: [ex, ey, ez],
      velocity: [0, 0, 0],
      rotation: [0, initialYaw, 0],
      health: 95 + difficulty * 15,
      maxHealth: 95 + difficulty * 15,
      shield: 90 + difficulty * 20,
      maxShield: 90 + difficulty * 20,
      speed: 34,
      state: 'patrol',
      lastShotTime: 0,
      lastHealTime: 0,
      creditsReward: 140,
      scoreReward: 320,
      starsReward: 1
    };
  }

  if (type === 'interceptor') {
    return {
      id,
      type: 'interceptor',
      name: 'Raider Interceptor',
      position: [ex, ey, ez],
      velocity: [0, 0, 0],
      rotation: [0, initialYaw, 0],
      health: 60 + difficulty * 10,
      maxHealth: 60 + difficulty * 10,
      shield: 25 + difficulty * 8,
      maxShield: 25 + difficulty * 8,
      speed: 56 + Math.random() * 8,
      state: 'patrol',
      lastShotTime: 0,
      creditsReward: 95,
      scoreReward: 240,
      starsReward: 1
    };
  }

  // Fighter (default)
  return {
    id,
    type: 'fighter',
    name: 'Pirate Strike Fighter',
    position: [ex, ey, ez],
    velocity: [0, 0, 0],
    rotation: [0, initialYaw, 0],
    health: 75 + difficulty * 15,
    maxHealth: 75 + difficulty * 15,
    shield: 35 + difficulty * 10,
    maxShield: 35 + difficulty * 10,
    speed: 40 + Math.random() * 8,
    state: 'patrol',
    lastShotTime: 0,
    creditsReward: 80,
    scoreReward: 200,
    starsReward: 1
  };
}
