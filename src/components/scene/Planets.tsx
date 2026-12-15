import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { PlanetEntity } from '../../types';
import { getPlanetTexture, PLANET_ASSETS } from '../../systems/planetTextures';
import { AtmosphereGlow } from './AtmosphereGlow';

export function Planets() {
  const currentSector = useGameStore((s) => s.currentSector);
  const setTargetedEntity = useGameStore((s) => s.setTargetedEntity);
  const targetedEntityId = useGameStore((s) => s.targetedEntityId);

  const uniquePlanets = useMemo(() => {
    const seen = new Set<string>();
    const list: PlanetEntity[] = [];
    for (const planet of currentSector.planets || []) {
      if (!seen.has(planet.id)) {
        seen.add(planet.id);
        list.push(planet);
      }
    }
    return list;
  }, [currentSector.planets]);

  return (
    <group>
      {uniquePlanets.map((planet) => (
        <RealisticPlanet
          key={planet.id}
          planet={planet}
          isTargeted={targetedEntityId === planet.id}
          onSelect={() => setTargetedEntity(planet.id)}
        />
      ))}
    </group>
  );
}

function RealisticPlanet({
  planet,
  isTargeted,
  onSelect
}: {
  planet: PlanetEntity;
  isTargeted: boolean;
  onSelect: () => void;
}) {
  const planetMeshRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const stationRef = useRef<THREE.Group>(null);
  const targetRingRef = useRef<THREE.Mesh>(null);

  // Retrieve appropriate texture assets based on planet biome
  const textures = useMemo(() => {
    switch (planet.type) {
      case 'terrestrial':
        return {
          map: getPlanetTexture(PLANET_ASSETS.earth.map),
          bump: getPlanetTexture(PLANET_ASSETS.earth.bump),
          specular: getPlanetTexture(PLANET_ASSETS.earth.specular),
          clouds: getPlanetTexture(PLANET_ASSETS.earth.clouds),
          atmoColor: '#38bdf8',
          roughness: 0.45,
          metalness: 0.1,
          bumpScale: 0.07
        };
      case 'gas_giant': {
        const isSaturn = planet.name.toLowerCase().includes('saturn') || planet.name.toLowerCase().includes('chronos');
        return {
          map: getPlanetTexture(
            isSaturn ? PLANET_ASSETS.saturn.map : PLANET_ASSETS.jupiter.map
          ),
          bump: undefined,
          specular: undefined,
          clouds: undefined,
          atmoColor: isSaturn ? '#fef08a' : '#fed7aa',
          roughness: 0.8,
          metalness: 0.05,
          bumpScale: 0
        };
      }
      case 'volcanic':
        return {
          map: getPlanetTexture(PLANET_ASSETS.mars.map),
          bump: getPlanetTexture(PLANET_ASSETS.mars.bump),
          specular: undefined,
          clouds: undefined,
          atmoColor: '#f97316',
          roughness: 0.85,
          metalness: 0.15,
          bumpScale: 0.12
        };
      case 'ice':
        return {
          map: getPlanetTexture(PLANET_ASSETS.neptune.map),
          bump: undefined,
          specular: undefined,
          clouds: undefined,
          atmoColor: '#a5f3fc',
          roughness: 0.25,
          metalness: 0.2,
          bumpScale: 0.05
        };
      case 'moon':
        return {
          map: getPlanetTexture(PLANET_ASSETS.moon.map),
          bump: undefined,
          specular: undefined,
          clouds: undefined,
          atmoColor: '#94a3b8',
          roughness: 0.9,
          metalness: 0.05,
          bumpScale: 0
        };
      case 'desert':
      default:
        return {
          map: getPlanetTexture(PLANET_ASSETS.venus.map),
          bump: getPlanetTexture(PLANET_ASSETS.mars.bump),
          specular: undefined,
          clouds: undefined,
          atmoColor: '#fde68a',
          roughness: 0.75,
          metalness: 0.1,
          bumpScale: 0.05
        };
    }
  }, [planet.type, planet.name]);

  // Enforce scientific realism: Jupiter NEVER has visible planetary rings in the Solar System!
  // Only Saturn (and explicitly ringed giants) render concentric planetary rings.
  const isJupiter = planet.name.toLowerCase().includes('jupiter');
  const shouldRenderRings = !isJupiter && planet.hasRings;

  // Generate radial UV-mapped ring geometry for authentic concentric planetary rings
  const { ringGeo, ringTexture } = useMemo(() => {
    if (!shouldRenderRings) return { ringGeo: null, ringTexture: null };

    const innerRadius = planet.radius * 1.35;
    const outerRadius = planet.radius * 2.45;
    const geo = new THREE.RingGeometry(innerRadius, outerRadius, 64, 2);

    // Compute radial UV coordinates so 1D ring texture wraps concentrically around the planet
    const pos = geo.attributes.position;
    const uvs = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dist = Math.sqrt(x * x + y * y);
      const u = (dist - innerRadius) / (outerRadius - innerRadius);
      uvs.setXY(i, u, 0.5);
    }
    uvs.needsUpdate = true;

    const ringTex = getPlanetTexture(PLANET_ASSETS.saturn.ring);
    return { ringGeo: geo, ringTexture: ringTex };
  }, [shouldRenderRings, planet.radius]);

  useFrame(({ camera }, delta) => {
    if (planetMeshRef.current) {
      planetMeshRef.current.rotation.y += delta * 0.015;
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += delta * 0.024;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.005;
    }
    if (stationRef.current) {
      stationRef.current.rotation.y += delta * 0.12;
    }
    if (targetRingRef.current) {
      targetRingRef.current.quaternion.copy(camera.quaternion);
    }
  });

  // Orbital outpost location
  const stationOffset: [number, number, number] = [0, planet.radius * 0.35, planet.radius * 1.4];

  return (
    <group position={planet.position}>
      {/* 1. High-Resolution Textured Planetary Crust (36x36 for high mobile FPS) */}
      <mesh
        ref={planetMeshRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[planet.radius, 36, 36]} />
        <meshStandardMaterial
          map={textures.map}
          bumpMap={textures.bump}
          bumpScale={textures.bumpScale}
          roughness={textures.roughness}
          metalness={textures.metalness}
          roughnessMap={textures.specular}
          color={planet.type === 'volcanic' ? '#ffedd5' : '#ffffff'}
        />
      </mesh>

      {/* 2. Independent Rotating Atmospheric Cloud Shell (Terrestrial Worlds) */}
      {textures.clouds && (
        <mesh ref={cloudsRef}>
          <sphereGeometry args={[planet.radius * 1.018, 36, 36]} />
          <meshStandardMaterial
            map={textures.clouds}
            transparent
            opacity={0.82}
            blending={THREE.NormalBlending}
            depthWrite={false}
            roughness={0.9}
          />
        </mesh>
      )}

      {/* 3. Rayleigh Atmosphere Rim Glow (skip airless moons) */}
      {planet.type !== 'moon' && (
        <AtmosphereGlow
          radius={planet.radius}
          color={textures.atmoColor}
          glowScale={planet.type === 'gas_giant' ? 1.15 : 1.1}
          power={planet.type === 'gas_giant' ? 3.0 : 3.8}
          coefficient={0.75}
        />
      )}

      {/* 4. Concentric Planetary Rings (Saturn) - Strictly NEVER for Jupiter */}
      {shouldRenderRings && ringGeo && ringTexture && (
        <mesh
          ref={ringRef}
          geometry={ringGeo}
          rotation={[Math.PI / 2.8, 0.25, 0]}
        >
          <meshStandardMaterial
            map={ringTexture}
            side={THREE.DoubleSide}
            transparent
            opacity={0.88}
            roughness={0.5}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* 5. Orbital Space Station (Civilized & Landmark Outposts) */}
      {planet.type === 'terrestrial' && (
        <group ref={stationRef} position={stationOffset}>
          {/* Main Central Core Hub */}
          <mesh>
            <cylinderGeometry args={[5, 5, 12, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.2} />
          </mesh>

          {/* Rotating Habitation Torus Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[14, 1.2, 12, 32]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} />
          </mesh>

          {/* Solar Array Wings */}
          {[-1, 1].map((dir) => (
            <mesh key={dir} position={[dir * 18, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[1.5, 12, 0.4]} />
              <meshStandardMaterial color="#0284c7" metalness={0.95} roughness={0.1} />
            </mesh>
          ))}

          {/* Navigation Warning Beacons (Blinking Strobe) */}
          {[-14, 14].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <sphereGeometry args={[0.8, 8, 8]} />
              <meshBasicMaterial color={x < 0 ? '#ef4444' : '#10b981'} />
            </mesh>
          ))}
        </group>
      )}

      {/* 6. Tactical Pilot Targeting Reticle Ring */}
      {isTargeted && (
        <mesh ref={targetRingRef}>
          <ringGeometry args={[planet.radius * 1.18, planet.radius * 1.24, 64]} />
          <meshBasicMaterial
            color="#38bdf8"
            side={THREE.DoubleSide}
            transparent
            opacity={0.7}
          />
        </mesh>
      )}
    </group>
  );
}
