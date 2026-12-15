import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { AsteroidEntity, CollectibleEntity } from '../../types';

// Pre-build 4 distinct irregular rocky asteroid geometries once
function createRockGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed * 0.5) * Math.sin(v.z * 3.5 + seed * 1.3);
    const n2 = Math.cos(v.x * 6.4 - seed * 1.7) * Math.sin(v.y * 5.2 + seed * 0.9);
    const squash = 1 + 0.18 * Math.sin(seed * 2.1);
    const disp = 0.84 + n1 * 0.24 + n2 * 0.08;
    v.set(v.x * disp * squash, v.y * disp * (1 / squash), v.z * disp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const ROCK_GEOMETRIES = [
  createRockGeometry(1.37),
  createRockGeometry(4.91),
  createRockGeometry(8.23),
  createRockGeometry(12.64)
];

// Shared geometries & materials for collectibles (zero allocations, zero dynamic pointLights!)
const CORE_OCTA_GEO = new THREE.OctahedronGeometry(2.6, 0);
const ORE_OCTA_GEO = new THREE.OctahedronGeometry(1.15, 0);
const RING_GEO_1 = new THREE.TorusGeometry(4.4, 0.14, 8, 28);
const RING_GEO_2 = new THREE.TorusGeometry(5.2, 0.1, 8, 28);
const TARGET_RING_GEO = new THREE.RingGeometry(1.32, 1.44, 24);

export function Asteroids() {
  const asteroids = useGameStore((s) => s.asteroids);
  const collectibles = useGameStore((s) => s.collectibles);
  const targetedEntityId = useGameStore((s) => s.targetedEntityId);
  const setTargetedEntity = useGameStore((s) => s.setTargetedEntity);

  const asteroidMeshesRef = useRef<Map<string, { mesh: THREE.Mesh; rotSpeed: [number, number, number] }>>(new Map());
  const asteroidRingsRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const collectibleRefs = useRef<Map<string, { group: THREE.Group; mesh: THREE.Mesh; r1?: THREE.Mesh | null; r2?: THREE.Mesh | null }>>(new Map());

  const uniqueAsteroids = useMemo(() => {
    const seen = new Set<string>();
    const list: AsteroidEntity[] = [];
    for (const ast of asteroids) {
      if (!seen.has(ast.id)) {
        seen.add(ast.id);
        list.push(ast);
      }
    }
    return list;
  }, [asteroids]);

  const uniqueCollectibles = useMemo(() => {
    const seen = new Set<string>();
    const list: CollectibleEntity[] = [];
    for (const col of collectibles) {
      if (!seen.has(col.id)) {
        seen.add(col.id);
        list.push(col);
      }
    }
    return list;
  }, [collectibles]);

  // Single unified per-frame loop for all asteroids & collectibles
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1);
    asteroidMeshesRef.current.forEach(({ mesh, rotSpeed }) => {
      mesh.rotation.x += rotSpeed[0] * dt;
      mesh.rotation.y += rotSpeed[1] * dt;
      mesh.rotation.z += rotSpeed[2] * dt;
    });

    asteroidRingsRef.current.forEach((ring) => {
      ring.quaternion.copy(camera.quaternion);
    });

    const liveCols = useGameStore.getState().collectibles;
    for (let i = 0; i < liveCols.length; i++) {
      const c = liveCols[i];
      const refs = collectibleRefs.current.get(c.id);
      if (!refs) continue;
      refs.group.position.set(c.position[0], c.position[1], c.position[2]);
      const isSpecial = c.mineralType === 'shield_core' || c.mineralType === 'health_core';
      refs.mesh.rotation.x += dt * (isSpecial ? 1.2 : 2.0);
      refs.mesh.rotation.y += dt * (isSpecial ? 1.5 : 2.5);
      if (refs.r1) {
        refs.r1.rotation.x += dt * 2.0;
        refs.r1.rotation.y += dt * 1.4;
      }
      if (refs.r2) {
        refs.r2.rotation.y -= dt * 1.6;
        refs.r2.rotation.z += dt * 1.8;
      }
    }
  });

  useEffect(() => {
    const astIds = new Set(uniqueAsteroids.map((a) => a.id));
    asteroidMeshesRef.current.forEach((_, key) => {
      if (!astIds.has(key)) asteroidMeshesRef.current.delete(key);
    });
    asteroidRingsRef.current.forEach((_, key) => {
      if (!astIds.has(key)) asteroidRingsRef.current.delete(key);
    });
  }, [uniqueAsteroids]);

  useEffect(() => {
    const colIds = new Set(uniqueCollectibles.map((c) => c.id));
    collectibleRefs.current.forEach((_, key) => {
      if (!colIds.has(key)) collectibleRefs.current.delete(key);
    });
  }, [uniqueCollectibles]);

  return (
    <group>
      {uniqueAsteroids.map((ast) => (
        <SingleAsteroid
          key={ast.id}
          asteroid={ast}
          isTargeted={targetedEntityId === ast.id}
          onSelect={() => setTargetedEntity(ast.id)}
          registerMesh={(mesh) => {
            if (mesh) asteroidMeshesRef.current.set(ast.id, { mesh, rotSpeed: ast.rotSpeed });
            else asteroidMeshesRef.current.delete(ast.id);
          }}
          registerRing={(ring) => {
            if (ring) asteroidRingsRef.current.set(ast.id, ring);
            else asteroidRingsRef.current.delete(ast.id);
          }}
        />
      ))}

      {uniqueCollectibles.map((col) => (
        <SingleCollectible
          key={col.id}
          collectible={col}
          register={(entry) => {
            if (entry) collectibleRefs.current.set(col.id, entry);
            else collectibleRefs.current.delete(col.id);
          }}
        />
      ))}
    </group>
  );
}

function SingleAsteroid({
  asteroid,
  isTargeted,
  onSelect,
  registerMesh,
  registerRing
}: {
  asteroid: AsteroidEntity;
  isTargeted: boolean;
  onSelect: () => void;
  registerMesh: (mesh: THREE.Mesh | null) => void;
  registerRing: (ring: THREE.Mesh | null) => void;
}) {
  const rockGeo = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < asteroid.id.length; i++) {
      hash = (hash * 31 + asteroid.id.charCodeAt(i)) | 0;
    }
    return ROCK_GEOMETRIES[Math.abs(hash) % ROCK_GEOMETRIES.length];
  }, [asteroid.id]);

  const palette = {
    iron: { base: '#52525b', emissive: '#000000', emissiveInt: 0, rough: 0.92, metal: 0.15 },
    titanium: { base: '#71717a', emissive: '#1e293b', emissiveInt: 0.1, rough: 0.65, metal: 0.55 },
    plasma: { base: '#4c1d95', emissive: '#6d28d9', emissiveInt: 0.22, rough: 0.78, metal: 0.25 },
    nova: { base: '#7c2d12', emissive: '#c2410c', emissiveInt: 0.3, rough: 0.82, metal: 0.2 }
  }[asteroid.mineralType];

  const damageRatio = 1 - Math.max(0, Math.min(1, asteroid.health / Math.max(1, asteroid.maxHealth)));

  return (
    <group position={asteroid.position}>
      <mesh
        ref={registerMesh}
        geometry={rockGeo}
        scale={asteroid.scale}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <meshStandardMaterial
          color={palette.base}
          roughness={palette.rough}
          metalness={palette.metal}
          emissive={damageRatio > 0.15 ? '#ea580c' : palette.emissive}
          emissiveIntensity={palette.emissiveInt + damageRatio * 0.45}
          flatShading
        />
      </mesh>

      {isTargeted && (
        <mesh ref={registerRing} geometry={TARGET_RING_GEO} scale={asteroid.scale}>
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} transparent opacity={0.75} />
        </mesh>
      )}
    </group>
  );
}

function SingleCollectible({
  collectible,
  register
}: {
  collectible: CollectibleEntity;
  register: (entry: { group: THREE.Group; mesh: THREE.Mesh; r1?: THREE.Mesh | null; r2?: THREE.Mesh | null } | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef1 = useRef<THREE.Mesh>(null);
  const ringRef2 = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (groupRef.current && meshRef.current) {
      register({
        group: groupRef.current,
        mesh: meshRef.current,
        r1: ringRef1.current,
        r2: ringRef2.current
      });
    }
    return () => register(null);
  }, [register]);

  const isShield = collectible.mineralType === 'shield_core';
  const isHealth = collectible.mineralType === 'health_core';

  const color = {
    iron: '#94a3b8',
    titanium: '#cbd5e1',
    plasma: '#a855f7',
    nova: '#f97316',
    shield_core: '#38bdf8',
    health_core: '#22c55e'
  }[collectible.mineralType];

  if (isHealth || isShield) {
    const coreColor = isHealth ? '#22c55e' : '#38bdf8';
    const ring1Color = isHealth ? '#4ade80' : '#7dd3fc';
    const emissive = isHealth ? '#16a34a' : '#0284c7';
    return (
      <group ref={groupRef} position={collectible.position}>
        <mesh ref={meshRef} geometry={CORE_OCTA_GEO}>
          <meshStandardMaterial
            color={coreColor}
            emissive={emissive}
            emissiveIntensity={1.2}
            roughness={0.15}
            metalness={0.55}
          />
        </mesh>
        <mesh ref={ringRef1} geometry={RING_GEO_1} rotation={[0.45, 0, 0]}>
          <meshBasicMaterial color={ring1Color} transparent opacity={0.85} />
        </mesh>
        <mesh ref={ringRef2} geometry={RING_GEO_2} rotation={[-0.45, 0.8, 0]}>
          <meshBasicMaterial color={coreColor} transparent opacity={0.65} />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={groupRef} position={collectible.position}>
      <mesh ref={meshRef} geometry={ORE_OCTA_GEO}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.75}
          roughness={0.2}
          metalness={0.85}
        />
      </mesh>
    </group>
  );
}
