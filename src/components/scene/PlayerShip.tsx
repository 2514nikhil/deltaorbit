import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { HullClass } from '../../types';

// Per-hull hardpoint layout so barrels and thruster nozzles always sit flush on the airframe
const HULL_MOUNTS: Record<
  HullClass,
  {
    guns: Array<[number, number, number]>;
    thrusters: Array<[number, number, number]>;
    thrusterRadius: number;
  }
> = {
  viper: {
    guns: [[-1.75, -0.12, -0.7], [1.75, -0.12, -0.7]],
    thrusters: [[-0.45, 0, 2.05], [0.45, 0, 2.05]],
    thrusterRadius: 0.36
  },
  phantom: {
    guns: [[-1.95, -0.05, -1.0], [1.95, -0.05, -1.0]],
    thrusters: [[-0.55, 0.02, 2.15], [0.55, 0.02, 2.15]],
    thrusterRadius: 0.34
  },
  sentinel: {
    guns: [[-0.95, -0.15, -2.1], [0.95, -0.15, -2.1]],
    thrusters: [[-0.95, 0, 2.35], [0.95, 0, 2.35]],
    thrusterRadius: 0.42
  },
  titan: {
    guns: [[-1.55, -0.15, -1.5], [1.55, -0.15, -1.5]],
    thrusters: [[-0.75, 0.18, 2.25], [0.75, 0.18, 2.25], [-0.75, -0.25, 2.25], [0.75, -0.25, 2.25]],
    thrusterRadius: 0.34
  },
  archon: {
    guns: [[-1.85, 0.0, -1.1], [1.85, 0.0, -1.1]],
    thrusters: [[-0.55, 0, 2.35], [0.55, 0, 2.35]],
    thrusterRadius: 0.4
  }
};

export function PlayerShip() {
  const shipGroupRef = useRef<THREE.Group>(null);
  const thrusterRefs = useRef<Array<THREE.Mesh | null>>([]);
  const thrusterLightRef = useRef<THREE.PointLight>(null);
  const smoothChaseDistRef = useRef<number>(10.2);

  // Destruction blast refs
  const blastCoreRef = useRef<THREE.Mesh>(null);
  const blastInnerCoreRef = useRef<THREE.Mesh>(null);
  const blastRingRef = useRef<THREE.Mesh>(null);
  const blastRing2Ref = useRef<THREE.Mesh>(null);
  const blastLightRef = useRef<THREE.PointLight>(null);

  const isGameActive = useGameStore((s) => s.isGameActive);
  const engineTier = useGameStore((s) => s.upgrades.engine);
  const weaponTier = useGameStore((s) => s.upgrades.weapon);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const hullClass = useGameStore((s) => s.hullClass);
  const isPlayerDestroyed = useGameStore((s) => s.isPlayerDestroyed);

  const mounts = HULL_MOUNTS[hullClass] || HULL_MOUNTS.viper;
  const engineColors = ['#38bdf8', '#60a5fa', '#818cf8', '#a855f7', '#f59e0b'];
  const engineColor = engineColors[Math.min(4, Math.max(0, engineTier - 1))];

  useFrame((state, delta) => {
    if (!shipGroupRef.current) return;

    const camera = state.camera;
    const gs = useGameStore.getState();

    // Showcase orbital camera behind main menu before flight starts
    if (!gs.isGameActive && !gs.isPlayerDestroyed) {
      const t = state.clock.elapsedTime;
      shipGroupRef.current.position.set(0, Math.sin(t * 0.6) * 0.35, 80);
      shipGroupRef.current.rotation.set(0.04, Math.sin(t * 0.25) * 0.12, Math.cos(t * 0.4) * 0.08, 'YXZ');

      const orbitAngle = t * 0.14;
      const camX = Math.sin(orbitAngle) * 11;
      const camY = 3.2 + Math.sin(t * 0.3) * 0.8;
      const camZ = 80 + Math.cos(orbitAngle) * 11;
      camera.position.set(camX, camY, camZ);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 77);

      for (const mesh of thrusterRefs.current) {
        if (mesh) mesh.scale.set(1, 1, 1.15 + Math.sin(t * 14) * 0.08);
      }
      if (thrusterLightRef.current) thrusterLightRef.current.intensity = 2.0;
      if (blastLightRef.current) blastLightRef.current.intensity = 0;
      return;
    }

    const [px, py, pz] = gs.position;
    const [pitch, yaw, roll] = gs.rotation;

    shipGroupRef.current.position.set(px, py, pz);
    shipGroupRef.current.rotation.set(pitch, yaw, roll, 'YXZ');

    const isBoosting = gs.controls.boost || gs.isWarping;
    const throttle = gs.controls.forward || gs.isWarping ? 1 : 0.35;
    const targetScaleZ = gs.isWarping ? 4.8 : isBoosting ? 3.1 : 1.0 + throttle * 1.15;
    const flicker = 1 + (Math.random() - 0.5) * 0.12;

    for (const mesh of thrusterRefs.current) {
      if (mesh) {
        mesh.scale.set(1, 1, targetScaleZ * flicker);
      }
    }

    if (thrusterLightRef.current) {
      thrusterLightRef.current.intensity =
        gs.isPlayerDestroyed || gs.cameraMode === 'cockpit'
          ? 0
          : (isBoosting ? 4.8 : 2.2) + Math.random() * 0.3;
    }

    if (gs.isPlayerDestroyed) {
      const elapsed = Math.max(0, (Date.now() - (gs.playerExplosionTime || Date.now())) / 1000);
      const blastProgress = Math.min(1, elapsed / 1.7);
      const easeOut = 1 - Math.pow(1 - blastProgress, 3);

      if (blastCoreRef.current) {
        const coreScale = 0.5 + easeOut * 15;
        blastCoreRef.current.scale.set(coreScale, coreScale, coreScale);
        const mat = blastCoreRef.current.material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = Math.max(0, 1 - blastProgress * 1.15);
      }
      if (blastInnerCoreRef.current) {
        const innerScale = 0.3 + easeOut * 9;
        blastInnerCoreRef.current.scale.set(innerScale, innerScale, innerScale);
        const mat = blastInnerCoreRef.current.material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = Math.max(0, 1 - blastProgress * 1.3);
      }
      if (blastRingRef.current) {
        const ringScale = 0.8 + easeOut * 24;
        blastRingRef.current.scale.set(ringScale, ringScale, ringScale);
        blastRingRef.current.rotation.z += delta * 2;
        const mat = blastRingRef.current.material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = Math.max(0, (1 - blastProgress) * 0.9);
      }
      if (blastRing2Ref.current) {
        const ring2Scale = 0.5 + easeOut * 32;
        blastRing2Ref.current.scale.set(ring2Scale, ring2Scale, ring2Scale);
        blastRing2Ref.current.rotation.x += delta * 1.5;
        const mat = blastRing2Ref.current.material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = Math.max(0, (1 - blastProgress) * 0.7);
      }
      if (blastLightRef.current) {
        blastLightRef.current.intensity = Math.max(0, (1 - blastProgress) * 30);
      }

      const shakeAmount = Math.max(0, (1 - blastProgress) * 1.4);
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(shipGroupRef.current.rotation);
      const up = new THREE.Vector3(0, 1, 0).applyEuler(shipGroupRef.current.rotation);
      const destructionCamPos = shipGroupRef.current.position
        .clone()
        .sub(fwd.clone().multiplyScalar(16))
        .add(up.clone().multiplyScalar(6))
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * shakeAmount,
            (Math.random() - 0.5) * shakeAmount,
            (Math.random() - 0.5) * shakeAmount
          )
        );

      camera.position.lerp(destructionCamPos, delta * 5);
      camera.lookAt(shipGroupRef.current.position);
      return;
    }

    if (blastLightRef.current) {
      blastLightRef.current.intensity = 0;
    }

    if (gs.cameraMode === 'cockpit') {
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(shipGroupRef.current.rotation);
      const up = new THREE.Vector3(0, 1, 0).applyEuler(shipGroupRef.current.rotation);
      const cockpitOffset = new THREE.Vector3(0, 0.38, -1.25).applyEuler(shipGroupRef.current.rotation);

      camera.position.copy(shipGroupRef.current.position).add(cockpitOffset);
      const lookTarget = camera.position.clone().add(fwd.clone().multiplyScalar(80));
      camera.lookAt(lookTarget);
      camera.up.copy(up);
    } else {
      const warpOffset = gs.isWarping ? 4.5 : 0;
      const targetChaseDistance = 9.8 + (gs.controls.boost ? 2.0 : 0) + Math.min(gs.speed * 0.015, 2.5) + warpOffset;
      smoothChaseDistRef.current += (targetChaseDistance - smoothChaseDistRef.current) * Math.min(1, delta * 3.5);
      const chaseHeight = 2.4;

      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(shipGroupRef.current.rotation);
      const up = new THREE.Vector3(0, 1, 0).applyEuler(shipGroupRef.current.rotation);

      const targetCamPos = shipGroupRef.current.position
        .clone()
        .sub(fwd.clone().multiplyScalar(smoothChaseDistRef.current))
        .add(up.clone().multiplyScalar(chaseHeight));

      const camLerp = Math.min(1, delta * 7.5);
      camera.position.lerp(targetCamPos, camLerp);

      const lookAheadDistance = 24;
      const targetLookAt = shipGroupRef.current.position
        .clone()
        .add(fwd.clone().multiplyScalar(lookAheadDistance))
        .add(up.clone().multiplyScalar(0.7));

      camera.lookAt(targetLookAt);
      camera.up.lerp(up, Math.min(1, delta * 5.0));
    }
  });

  return (
    <group ref={shipGroupRef}>
      {/* Permanently mounted lights (intensity 0 when inactive) to avoid WebGL shader recompilation */}
      <pointLight ref={thrusterLightRef} position={[0, 0, 2.6]} color={engineColor} intensity={2.2} distance={20} />
      <pointLight ref={blastLightRef} color="#ff7700" intensity={0} distance={200} decay={1.5} />

      {/* Player Destruction Blast */}
      {isPlayerDestroyed && (
        <group>
          <mesh ref={blastCoreRef}>
            <sphereGeometry args={[1, 32, 32]} />
            <meshBasicMaterial color="#f97316" transparent opacity={1} />
          </mesh>
          <mesh ref={blastInnerCoreRef}>
            <sphereGeometry args={[1, 24, 24]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={1} />
          </mesh>
          <mesh ref={blastRingRef} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1, 0.18, 16, 48]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.9} />
          </mesh>
          <mesh ref={blastRing2Ref} rotation={[0.4, 0.6, 0.8]}>
            <torusGeometry args={[1, 0.12, 16, 48]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.7} />
          </mesh>
        </group>
      )}

      {/* Third-person fighter hull */}
      {!isPlayerDestroyed && (cameraMode !== 'cockpit' || !isGameActive) && (
        <>
          {renderBrightHullModel(hullClass)}

          {/* Per-hull Mounted Railgun & Accelerator Hardpoints */}
          {mounts.guns.map((pos, idx) => (
            <group key={`gun-${idx}`} position={pos}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.065, 0.095, 1.55, 8]} />
                <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.04, 0.05]}>
                <boxGeometry args={[0.16, 0.1, 1.05]} />
                <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0, -0.45]}>
                <torusGeometry args={[0.1, 0.022, 8, 16]} />
                <meshBasicMaterial color="#38bdf8" />
              </mesh>
              <mesh position={[0, 0, -0.82]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.04, 0.06, 0.28, 8]} />
                <meshBasicMaterial color="#38bdf8" />
              </mesh>
            </group>
          ))}

          {weaponTier >= 3 && (
            <group position={[0, 0.14, -1.65]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.065, 0.09, 1.25, 8]} />
                <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.55} metalness={0.85} />
              </mesh>
              <mesh position={[0, 0, -0.35]}>
                <torusGeometry args={[0.11, 0.02, 8, 16]} />
                <meshBasicMaterial color="#fde047" />
              </mesh>
            </group>
          )}

          {/* Per-hull Vectored Thruster Cowlings & Ion Plumes */}
          {mounts.thrusters.map((pos, idx) => (
            <group key={`thruster-${idx}`} position={pos}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[mounts.thrusterRadius * 0.78, mounts.thrusterRadius * 1.08, 0.56, 12]} />
                <meshStandardMaterial color="#1e293b" metalness={0.92} roughness={0.18} />
              </mesh>
              <mesh position={[0, 0, 0.24]}>
                <torusGeometry args={[mounts.thrusterRadius * 0.88, 0.04, 8, 16]} />
                <meshBasicMaterial color={engineColor} />
              </mesh>
              <mesh
                ref={(el) => {
                  thrusterRefs.current[idx] = el;
                }}
                position={[0, 0, 0.68]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <coneGeometry args={[mounts.thrusterRadius * 0.88, 2.15, 12]} />
                <meshBasicMaterial color={engineColor} transparent opacity={0.88} />
              </mesh>
              <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[mounts.thrusterRadius * 0.45, 1.25, 8]} />
                <meshBasicMaterial color="#f0f9ff" />
              </mesh>
            </group>
          ))}
        </>
      )}

      {/* Cockpit nose probe */}
      {!isPlayerDestroyed && isGameActive && cameraMode === 'cockpit' && (
        <group position={[0, -0.25, -2.4]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.03, 1.2, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0, -0.65]}>
            <sphereGeometry args={[0.025, 6, 6]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
      )}
    </group>
  );
}

// -------------------------------------------------------------
// ADVANCED HIGH-TECH AEROSPACE HULL ARCHITECTURE
// -------------------------------------------------------------
function PlasmaConduit({
  position,
  size,
  color = '#38bdf8',
  rotation = [0, 0, 0]
}: {
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
  rotation?: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

function AcceleratorCollar({
  position,
  radius,
  tube = 0.025,
  color = '#38bdf8'
}: {
  position: [number, number, number];
  radius: number;
  tube?: number;
  color?: string;
}) {
  return (
    <mesh position={position}>
      <torusGeometry args={[radius, tube, 8, 18]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

export function renderBrightHullModel(hull: HullClass) {
  switch (hull) {
    case 'viper':
      return (
        <group>
          {/* Main Brushed-Titanium Stealth Fuselage */}
          <mesh position={[0, 0, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.88, 4.75, 6]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.26} metalness={0.78} />
          </mesh>
          {/* Lower Dark Composite Sub-Frame */}
          <mesh position={[0, -0.14, 0.45]}>
            <boxGeometry args={[1.15, 0.24, 2.9]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.88} />
          </mesh>

          {/* Split Forward Sensor Forks & Pitot Array */}
          {[-0.22, 0.22].map((fx) => (
            <group key={`fork-${fx}`} position={[fx, -0.02, -2.55]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.02, 0.055, 1.15, 6]} />
                <meshStandardMaterial color="#64748b" metalness={0.92} roughness={0.18} />
              </mesh>
              <PlasmaConduit position={[0, 0.03, -0.15]} size={[0.025, 0.02, 0.65]} color="#38bdf8" />
            </group>
          ))}

          {/* Dorsal Reactor Spine & Cooling Louvers */}
          <mesh position={[0, 0.29, 0.28]}>
            <boxGeometry args={[0.38, 0.2, 3.1]} />
            <meshStandardMaterial color="#1e293b" roughness={0.28} metalness={0.85} />
          </mesh>
          <PlasmaConduit position={[0, 0.4, 0.55]} size={[0.1, 0.04, 2.25]} color="#38bdf8" />
          {[0.3, 0.75, 1.2].map((rz) => (
            <mesh key={`louver-${rz}`} position={[0, 0.4, rz]}>
              <boxGeometry args={[0.44, 0.04, 0.12]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.7} roughness={0.25} />
            </mesh>
          ))}

          {/* Holographic Quantum Cockpit Canopy */}
          <mesh position={[0, 0.42, -0.82]}>
            <boxGeometry args={[0.42, 0.28, 1.4]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.05} metalness={0.92} emissive="#0284c7" emissiveIntensity={0.65} />
          </mesh>
          <mesh position={[0, 0.35, -0.82]}>
            <boxGeometry args={[0.52, 0.09, 1.56]} />
            <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
          </mesh>

          {/* Forward Canards & Articulated Swept Wings with Energy Trims */}
          {[-1, 1].map((side) => (
            <group key={`viper-wing-${side}`}>
              <mesh position={[side * 0.9, 0.05, -1.25]} rotation={[0, side * 0.42, side * 0.06]}>
                <boxGeometry args={[0.85, 0.04, 0.42]} />
                <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh position={[side * 1.65, -0.06, 0.32]} rotation={[0, side * 0.38, side * 0.05]}>
                <boxGeometry args={[2.35, 0.07, 1.9]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.78} />
              </mesh>
              <mesh position={[side * 1.68, -0.03, 0.05]} rotation={[0, side * 0.38, side * 0.05]}>
                <boxGeometry args={[2.3, 0.09, 0.44]} />
                <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.88} />
              </mesh>
              <PlasmaConduit
                position={[side * 1.7, 0.02, 0.06]}
                size={[2.1, 0.02, 0.05]}
                rotation={[0, side * 0.38, side * 0.05]}
                color="#38bdf8"
              />
              {/* Twin Canted Stabilizers & Wingtip Sensor Pods */}
              <mesh position={[side * 0.72, 0.62, 1.35]} rotation={[0, 0, side * 0.35]}>
                <boxGeometry args={[0.07, 1.08, 1.15]} />
                <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.85} />
              </mesh>
              <PlasmaConduit
                position={[side * 0.88, 1.04, 1.35]}
                size={[0.08, 0.12, 0.85]}
                rotation={[0, 0, side * 0.35]}
                color="#f59e0b"
              />
              <mesh position={[side * 2.75, -0.08, 0.45]}>
                <boxGeometry args={[0.12, 0.14, 1.25]} />
                <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[side * 2.75, -0.08, 1.1]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshBasicMaterial color={side < 0 ? '#ef4444' : '#22c55e'} />
              </mesh>
            </group>
          ))}

          {/* Twin Vectoring Intake Nacelles */}
          {[-0.45, 0.45].map((ix) => (
            <group key={`intake-${ix}`} position={[ix, -0.24, 0.15]}>
              <mesh>
                <boxGeometry args={[0.36, 0.26, 1.85]} />
                <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
              </mesh>
              <PlasmaConduit position={[0, 0, -0.94]} size={[0.26, 0.14, 0.03]} color="#38bdf8" />
            </group>
          ))}
        </group>
      );

    case 'phantom':
      return (
        <group>
          {/* Obsidian Stealth Diamond-Faceted Fuselage */}
          <mesh position={[0, 0, -0.35]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
            <coneGeometry args={[0.92, 4.95, 4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh position={[0, -0.04, 0.55]}>
            <boxGeometry args={[1.42, 0.34, 2.85]} />
            <meshStandardMaterial color="#0f172a" roughness={0.22} metalness={0.92} />
          </mesh>

          {/* Forward-Swept Stealth Blades + Glowing Cyan Phase Conductors */}
          {[-1, 1].map((side) => (
            <group key={`phantom-wing-${side}`}>
              <mesh position={[side * 1.65, 0.0, -0.32]} rotation={[0, side * -0.4, side * 0.08]}>
                <boxGeometry args={[2.45, 0.065, 1.35]} />
                <meshStandardMaterial color="#334155" roughness={0.22} metalness={0.86} />
              </mesh>
              <PlasmaConduit
                position={[side * 1.72, 0.045, -0.62]}
                size={[2.3, 0.025, 0.06]}
                rotation={[0, side * -0.4, side * 0.08]}
                color="#22d3ee"
              />
              {/* Wingtip Phase Emitter Pods */}
              <mesh position={[side * 2.75, -0.08, -0.82]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.07, 0.11, 1.3, 8]} />
                <meshStandardMaterial color="#0f172a" metalness={0.92} roughness={0.18} />
              </mesh>
              <mesh position={[side * 2.75, -0.08, -1.5]}>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshBasicMaterial color="#22d3ee" />
              </mesh>
              {/* Outward Stealth Fins */}
              <mesh position={[side * 0.68, 0.45, 1.4]} rotation={[0, 0, side * -0.45]}>
                <boxGeometry args={[0.06, 0.9, 1.25]} />
                <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>
          ))}

          {/* Quantum Containment Halo & Sensor Spine */}
          <AcceleratorCollar position={[0, 0.04, 1.2]} radius={0.82} tube={0.04} color="#22d3ee" />
          <PlasmaConduit position={[0, 0.22, 0.25]} size={[0.12, 0.05, 2.35]} color="#38bdf8" />
          <mesh position={[0, 0.34, -0.75]}>
            <boxGeometry args={[0.38, 0.22, 1.2]} />
            <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.65} metalness={0.95} roughness={0.06} />
          </mesh>
        </group>
      );

    case 'sentinel':
      return (
        <group>
          {/* Twin Armored Magnetic Rail Nacelles with Accelerator Coils */}
          {[-0.95, 0.95].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.42, 0.54, 4.5, 8]} />
                <meshStandardMaterial color="#2563eb" roughness={0.26} metalness={0.82} />
              </mesh>
              <mesh position={[0, 0, -2.55]} rotation={[-Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.42, 1.0, 8]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.2} metalness={0.88} />
              </mesh>
              {[-1.5, -0.7, 0.1].map((cz) => (
                <AcceleratorCollar key={cz} position={[0, 0, cz]} radius={0.5} tube={0.032} color="#38bdf8" />
              ))}
              {/* Outrigger Shield Vanes */}
              <mesh position={[Math.sign(x) * 0.65, 0, 0.3]} rotation={[0, 0, Math.sign(x) * -0.25]}>
                <boxGeometry args={[0.75, 0.08, 2.2]} />
                <meshStandardMaterial color="#1e293b" metalness={0.88} roughness={0.25} />
              </mesh>
            </group>
          ))}
          {/* Center Aegis Core Bridge & Holographic Projector Ring */}
          <mesh position={[0, 0.06, 0.2]}>
            <boxGeometry args={[1.72, 0.45, 2.55]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.28} metalness={0.78} />
          </mesh>
          <mesh position={[0, 0.42, 0.45]}>
            <cylinderGeometry args={[0.46, 0.56, 0.24, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.58, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.52, 0.035, 8, 24]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh position={[0, 0.38, -0.35]}>
            <boxGeometry args={[0.52, 0.26, 1.15]} />
            <meshStandardMaterial color="#0284c7" emissive="#0ea5e9" emissiveIntensity={0.6} metalness={0.9} roughness={0.08} />
          </mesh>
        </group>
      );

    case 'titan':
      return (
        <group>
          {/* Heavy Layered Composite Gunship Chassis */}
          <mesh position={[0, 0, 0.1]}>
            <boxGeometry args={[2.15, 0.95, 4.15]} />
            <meshStandardMaterial color="#334155" roughness={0.34} metalness={0.84} />
          </mesh>
          {/* Sloped Armored Siege Prow + Split Nose Guard */}
          <mesh position={[0, -0.05, -2.4]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
            <coneGeometry args={[1.28, 1.55, 4]} />
            <meshStandardMaterial color="#64748b" roughness={0.3} metalness={0.86} />
          </mesh>
          <PlasmaConduit position={[0, 0.15, -2.2]} size={[0.14, 0.06, 1.3]} color="#f97316" />

          {/* Heavy Missile Pod Wing Sponsons */}
          {[-1.5, 1.5].map((sx) => (
            <group key={`sponson-${sx}`} position={[sx, -0.08, 0.25]}>
              <mesh>
                <boxGeometry args={[1.08, 0.36, 2.6]} />
                <meshStandardMaterial color="#1e293b" roughness={0.32} metalness={0.86} />
              </mesh>
              <PlasmaConduit position={[Math.sign(sx) * 0.55, 0, 0]} size={[0.04, 0.08, 2.2]} color="#f59e0b" />
              <mesh position={[0, 0.22, -0.4]}>
                <boxGeometry args={[0.68, 0.14, 1.4]} />
                <meshStandardMaterial color="#475569" metalness={0.88} />
              </mesh>
            </group>
          ))}

          {/* Triple Dorsal Radiator Arrays & Molten Core */}
          {[-0.45, 0.15, 0.75].map((rz) => (
            <mesh key={`rad-${rz}`} position={[0, 0.52, rz]}>
              <boxGeometry args={[1.65, 0.08, 0.22]} />
              <meshBasicMaterial color="#f59e0b" />
            </mesh>
          ))}
          <mesh position={[0, 0.64, -0.68]}>
            <boxGeometry args={[0.88, 0.34, 1.15]} />
            <meshStandardMaterial color="#0284c7" emissive="#0ea5e9" emissiveIntensity={0.55} metalness={0.9} roughness={0.08} />
          </mesh>
        </group>
      );

    case 'archon':
      return (
        <group>
          {/* Obsidian-Gold Quantum Prototype Hull */}
          <mesh position={[0, 0, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[1.05, 5.2, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.18} metalness={0.92} />
          </mesh>
          {/* Triple Neural Targeting Prongs */}
          {[-0.4, 0, 0.4].map((px) => (
            <mesh key={`prong-${px}`} position={[px, -0.04, -2.95]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.02, 0.05, 1.2, 6]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.14} />
            </mesh>
          ))}

          {/* Floating Gold-Trimmed Quantum Wing Blades */}
          {[-1, 1].map((side) => (
            <group key={`archon-wing-${side}`}>
              <mesh position={[side * 1.85, 0.05, 0.35]} rotation={[0.06, side * 0.34, side * -0.14]}>
                <boxGeometry args={[2.55, 0.06, 2.4]} />
                <meshStandardMaterial color="#1e293b" roughness={0.2} metalness={0.9} />
              </mesh>
              <mesh position={[side * 1.92, 0.08, 0.08]} rotation={[0.06, side * 0.34, side * -0.14]}>
                <boxGeometry args={[2.5, 0.075, 0.32]} />
                <meshStandardMaterial color="#fbbf24" roughness={0.15} metalness={0.95} />
              </mesh>
              <PlasmaConduit
                position={[side * 1.85, 0.12, 0.45]}
                size={[2.3, 0.025, 0.06]}
                rotation={[0.06, side * 0.34, side * -0.14]}
                color="#38bdf8"
              />
            </group>
          ))}

          {/* Dual Interlocking Quantum Containment Rings */}
          <AcceleratorCollar position={[0, 0, 1.35]} radius={1.28} tube={0.055} color="#fbbf24" />
          <mesh position={[0, 0, 1.35]} rotation={[0.35, 0.25, 0]}>
            <torusGeometry args={[1.05, 0.032, 10, 32]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>

          <mesh position={[0, 0.42, -0.7]}>
            <boxGeometry args={[0.45, 0.22, 1.65]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} metalness={0.95} roughness={0.05} />
          </mesh>
        </group>
      );

    default:
      return null;
  }
}
