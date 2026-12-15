import { useRef, memo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { EnemyEntity } from '../../types';

export function Enemies() {
  const enemies = useGameStore((s) => s.enemies);
  const targetedEntityId = useGameStore((s) => s.targetedEntityId);
  const setTargetedEntity = useGameStore((s) => s.setTargetedEntity);

  return (
    <group>
      {enemies.map((enemy) => (
        <SingleEnemy
          key={enemy.id}
          enemy={enemy}
          isTargeted={targetedEntityId === enemy.id}
          onSelect={() => setTargetedEntity(enemy.id)}
        />
      ))}
    </group>
  );
}

const SingleEnemy = memo(function SingleEnemy({
  enemy,
  isTargeted,
  onSelect
}: {
  enemy: EnemyEntity;
  isTargeted: boolean;
  onSelect: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const hudBillboardRef = useRef<THREE.Group>(null);
  const reticleBillboardRef = useRef<THREE.Mesh>(null);
  const shieldGroupRef = useRef<THREE.Group>(null);
  const shieldFillRef = useRef<THREE.Mesh>(null);
  const hpFillRef = useRef<THREE.Mesh>(null);

  const barWidth = enemy.type === 'boss' ? 24 : enemy.type === 'cruiser' ? 15 : 8;
  const barHeightOffset = enemy.type === 'boss' ? 26 : enemy.type === 'cruiser' ? 16 : 7.5;

  useFrame(({ camera }, delta) => {
    const live = useGameStore.getState().enemies.find((e) => e.id === enemy.id);
    if (!live) return;

    if (groupRef.current) {
      groupRef.current.position.set(live.position[0], live.position[1], live.position[2]);
      groupRef.current.rotation.set(live.rotation[0], live.rotation[1], live.rotation[2], 'YXZ');
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 2.5;
    }

    // Update shield & health bar scale/offset directly without React re-render
    const hpRatio = Math.max(0.001, live.health / Math.max(1, live.maxHealth));
    const shieldRatio = Math.max(0, live.shield / Math.max(1, live.maxShield));

    if (hpFillRef.current) {
      hpFillRef.current.scale.x = hpRatio;
      hpFillRef.current.position.x = (-barWidth * (1 - hpRatio)) / 2;
    }
    if (shieldGroupRef.current && shieldFillRef.current) {
      shieldGroupRef.current.visible = live.shield > 0;
      if (live.shield > 0) {
        shieldFillRef.current.scale.x = shieldRatio;
        shieldFillRef.current.position.x = (-barWidth * (1 - shieldRatio)) / 2;
      }
    }

    if (hudBillboardRef.current && groupRef.current) {
      hudBillboardRef.current.quaternion
        .copy(groupRef.current.quaternion)
        .invert()
        .multiply(camera.quaternion);
    }
    if (reticleBillboardRef.current && groupRef.current) {
      reticleBillboardRef.current.quaternion
        .copy(groupRef.current.quaternion)
        .invert()
        .multiply(camera.quaternion);
    }
  });

  return (
    <group
      ref={groupRef}
      position={enemy.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* 1. HOSTILE STRIKE FIGHTER (Advanced Delta Predator) */}
      {enemy.type === 'fighter' && (
        <group scale={3.6}>
          <mesh position={[0, 0, -0.5]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.92, 5.2, 6]} />
            <meshStandardMaterial color="#1e293b" roughness={0.26} metalness={0.86} />
          </mesh>
          {/* Split Forward Sensor Mandibles */}
          {[-0.3, 0.3].map((mx) => (
            <mesh key={`f-prong-${mx}`} position={[mx, -0.02, -2.5]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.08, 1.35, 6]} />
              <meshStandardMaterial color="#991b1b" metalness={0.88} roughness={0.22} />
            </mesh>
          ))}
          <mesh position={[0, 0.36, 0.25]}>
            <boxGeometry args={[0.14, 0.05, 2.3]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
          <mesh position={[0, 0.42, -0.85]}>
            <boxGeometry args={[0.48, 0.3, 1.32]} />
            <meshStandardMaterial color="#dc2626" roughness={0.12} metalness={0.75} emissive="#ef4444" emissiveIntensity={0.8} />
          </mesh>
          {/* Articulated Swept Wings + Plasma Conduits + Shrouded Cannons */}
          {[-1, 1].map((side) => (
            <group key={`f-wing-${side}`}>
              <mesh position={[side * 1.72, 0, 0.45]} rotation={[0, side * 0.36, 0]}>
                <boxGeometry args={[2.65, 0.12, 1.85]} />
                <meshStandardMaterial color="#0f172a" roughness={0.28} metalness={0.85} />
              </mesh>
              <mesh position={[side * 1.76, 0.03, 0.16]} rotation={[0, side * 0.36, 0]}>
                <boxGeometry args={[2.55, 0.14, 0.32]} />
                <meshStandardMaterial color="#b91c1c" metalness={0.78} roughness={0.25} />
              </mesh>
              <mesh position={[side * 1.78, 0.09, 0.16]} rotation={[0, side * 0.36, 0]}>
                <boxGeometry args={[2.35, 0.03, 0.06]} />
                <meshBasicMaterial color="#f87171" />
              </mesh>
              {/* Twin Accelerator Barrels */}
              <group position={[side * 1.55, -0.14, -0.5]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.09, 0.12, 2.3, 8]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.92} roughness={0.18} />
                </mesh>
                <mesh position={[0, 0, -0.7]}>
                  <torusGeometry args={[0.14, 0.025, 8, 16]} />
                  <meshBasicMaterial color="#ef4444" />
                </mesh>
                <mesh position={[0, 0, -1.18]}>
                  <sphereGeometry args={[0.11, 6, 6]} />
                  <meshBasicMaterial color="#fca5a5" />
                </mesh>
              </group>
              {/* Angled Stabilizers */}
              <mesh position={[side * 0.85, 0.72, 1.35]} rotation={[0, 0, side * 0.3]}>
                <boxGeometry args={[0.09, 1.28, 1.15]} />
                <meshStandardMaterial color="#7f1d1d" metalness={0.8} roughness={0.25} />
              </mesh>
              {/* Vectoring Thruster Cowlings & Plumes */}
              <group position={[side * 0.5, 0, 1.85]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.32, 0.42, 0.55, 10]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
                </mesh>
                <mesh position={[0, 0, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
                  <coneGeometry args={[0.36, 2.1, 10]} />
                  <meshBasicMaterial color="#f97316" transparent opacity={0.85} />
                </mesh>
                <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                  <coneGeometry args={[0.18, 1.1, 8]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      )}

      {/* 1B. RAIDER INTERCEPTOR (Switchblade Hyper-Dart) */}
      {enemy.type === 'interceptor' && (
        <group scale={3.1}>
          <mesh position={[0, 0, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.72, 5.6, 4]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.22, -0.1]}>
            <boxGeometry args={[0.12, 0.06, 2.8]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={`int-wing-${side}`}>
              <mesh position={[side * 1.48, 0, 0.15]} rotation={[0, side * -0.48, side * 0.08]}>
                <boxGeometry args={[2.5, 0.09, 1.05]} />
                <meshStandardMaterial color="#991b1b" metalness={0.82} roughness={0.22} />
              </mesh>
              <mesh position={[side * 1.55, 0.05, -0.1]} rotation={[0, side * -0.48, side * 0.08]}>
                <boxGeometry args={[2.3, 0.025, 0.06]} />
                <meshBasicMaterial color="#fb923c" />
              </mesh>
              <mesh position={[side * 2.5, -0.05, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.1, 1.4, 8]} />
                <meshStandardMaterial color="#1e293b" metalness={0.92} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.3, -0.82]}>
            <boxGeometry args={[0.35, 0.22, 1.15]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.9} metalness={0.9} />
          </mesh>
          <mesh position={[0, 0, 1.9]}>
            <torusGeometry args={[0.38, 0.05, 8, 16]} />
            <meshBasicMaterial color="#fb923c" />
          </mesh>
          <mesh position={[0, 0, 2.45]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.36, 2.2, 8]} />
            <meshBasicMaterial color="#fb923c" transparent opacity={0.9} />
          </mesh>
        </group>
      )}

      {/* 1C. SIEGE TORPEDO BOMBER (Armored Twin-Boom Flying Wing) */}
      {enemy.type === 'bomber' && (
        <group scale={4.6}>
          <mesh>
            <boxGeometry args={[2.3, 1.0, 4.4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.32} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0, -2.65]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
            <coneGeometry args={[1.25, 1.6, 4]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.26} metalness={0.82} />
          </mesh>
          {/* Swept Stealth Wing Span + Heavy Torpedo Silo Pods */}
          {[-1, 1].map((side) => (
            <group key={`bmb-${side}`}>
              <mesh position={[side * 1.9, 0.05, 0.3]} rotation={[0, side * 0.22, 0]}>
                <boxGeometry args={[2.2, 0.18, 2.2]} />
                <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.25} />
              </mesh>
              <group position={[side * 1.55, -0.15, -0.1]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.45, 0.48, 3.6, 8]} />
                  <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.22} />
                </mesh>
                <mesh position={[0, 0, -1.82]}>
                  <torusGeometry args={[0.34, 0.06, 8, 16]} />
                  <meshBasicMaterial color="#f97316" />
                </mesh>
                <mesh position={[0, 0, -1.85]}>
                  <sphereGeometry args={[0.24, 8, 8]} />
                  <meshBasicMaterial color="#fed7aa" />
                </mesh>
              </group>
            </group>
          ))}
          <mesh position={[0, 0.62, -0.65]}>
            <boxGeometry args={[0.92, 0.34, 1.25]} />
            <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.95} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0, 2.65]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.58, 2.3, 8]} />
            <meshBasicMaterial color="#f97316" transparent opacity={0.88} />
          </mesh>
        </group>
      )}

      {/* 1D. AEGIS REPAIR DRONE (Gyroscopic Nano-Construct) */}
      {enemy.type === 'support' && (
        <group scale={3.8}>
          <mesh ref={coreRef}>
            <octahedronGeometry args={[1.15, 0]} />
            <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.62, 12, 12]} />
            <meshBasicMaterial color="#10b981" />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.05, 0.14, 10, 28]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={1.1} metalness={0.85} />
          </mesh>
          <mesh rotation={[0.55, 0.4, 0]}>
            <torusGeometry args={[1.65, 0.08, 8, 24]} />
            <meshBasicMaterial color="#6ee7b7" />
          </mesh>
          {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((ang, idx) => (
            <group key={`arm-${idx}`} position={[Math.cos(ang) * 1.9, 0, Math.sin(ang) * 1.9]}>
              <mesh>
                <boxGeometry args={[0.35, 0.35, 0.35]} />
                <meshStandardMaterial color="#1e293b" metalness={0.9} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshBasicMaterial color="#34d399" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 2. CORSAIR HEAVY CRUISER (Twin-Prow Accelerator Frigate) */}
      {enemy.type === 'cruiser' && (
        <group scale={7.2}>
          {[-1.35, 1.35].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh>
                <boxGeometry args={[1.42, 1.18, 6.7]} />
                <meshStandardMaterial color="#0f172a" roughness={0.28} metalness={0.86} />
              </mesh>
              <mesh position={[Math.sign(x) * 0.74, 0.1, -0.3]}>
                <boxGeometry args={[0.06, 0.14, 5.2]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
              <mesh position={[0, 0, -3.85]} rotation={[-Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.84, 1.8, 4]} />
                <meshStandardMaterial color="#7f1d1d" metalness={0.82} roughness={0.22} />
              </mesh>
              {/* Twin Accelerator Lance Barrels with Glowing Magnetic Rings */}
              <group position={[0, 0.72, -2.4]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.16, 0.22, 3.1, 8]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.94} roughness={0.16} />
                </mesh>
                {[-0.4, -0.95].map((rz) => (
                  <mesh key={rz} position={[0, 0, rz]}>
                    <torusGeometry args={[0.26, 0.035, 8, 16]} />
                    <meshBasicMaterial color="#ef4444" />
                  </mesh>
                ))}
                <mesh position={[0, 0, -1.6]}>
                  <sphereGeometry args={[0.22, 8, 8]} />
                  <meshBasicMaterial color="#fca5a5" />
                </mesh>
              </group>
              <mesh position={[0, 0, 3.7]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.56, 0.72, 0.95, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.88} />
              </mesh>
              <mesh position={[0, 0, 4.18]}>
                <torusGeometry args={[0.62, 0.06, 8, 16]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
              <mesh position={[0, 0, 4.75]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.62, 2.5, 8]} />
                <meshBasicMaterial color="#f97316" transparent opacity={0.88} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[2.7, 0.65, 3.8]} />
            <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.98, 0.8]}>
            <boxGeometry args={[1.05, 0.82, 1.55]} />
            <meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={0.75} metalness={0.7} />
          </mesh>
          <mesh position={[0, 1.45, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.85, 0.05, 8, 24]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
        </group>
      )}

      {/* 3. DEFENSE TURRET (Automated Rail Sentry) */}
      {enemy.type === 'turret' && (
        <group scale={4.8}>
          <mesh>
            <cylinderGeometry args={[2.25, 2.6, 0.9, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.88} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.0, 0.08, 8, 24]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
          <mesh ref={coreRef} position={[0, 0.88, 0]}>
            <octahedronGeometry args={[1.15, 1]} />
            <meshStandardMaterial color="#991b1b" emissive="#dc2626" emissiveIntensity={0.65} metalness={0.8} />
          </mesh>
          {[-0.55, 0.55].map((tx) => (
            <group key={`t-bar-${tx}`} position={[tx, 0.88, -1.5]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.16, 0.2, 2.6, 8]} />
                <meshStandardMaterial color="#0f172a" metalness={0.94} />
              </mesh>
              <mesh position={[0, 0, -0.9]}>
                <torusGeometry args={[0.24, 0.035, 8, 16]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 4. DREADNOUGHT FLAGSHIP BOSS (Multi-Deck Quantum Capital Warship) */}
      {enemy.type === 'boss' && (
        <group scale={10.8}>
          {/* Main Armored Dreadnought Core */}
          <mesh>
            <boxGeometry args={[3.1, 2.05, 9.6]} />
            <meshStandardMaterial color="#0f172a" roughness={0.24} metalness={0.88} />
          </mesh>
          {/* Split Siege Prow Mandibles Framing Spinal Singularity Core */}
          {[-1.15, 1.15].map((px) => (
            <mesh key={`boss-prow-${px}`} position={[px, 0, -5.65]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
              <coneGeometry args={[1.15, 3.3, 4]} />
              <meshStandardMaterial color="#7f1d1d" roughness={0.24} metalness={0.86} />
            </mesh>
          ))}
          {/* Exposed Spinal Fusion Core & Triple Magnetic Containment Halos */}
          <mesh position={[0, 0.05, -5.55]}>
            <sphereGeometry args={[0.85, 16, 16]} />
            <meshBasicMaterial color="#f43f5e" />
          </mesh>
          <mesh ref={coreRef} position={[0, 0.05, -5.55]} rotation={[0.4, 0.2, 0]}>
            <torusGeometry args={[1.5, 0.08, 10, 32]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          <mesh position={[0, 0.05, -4.6]}>
            <torusGeometry args={[1.9, 0.07, 10, 32]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>

          {/* Stepped Citadel Superstructure & Command Bridge */}
          <mesh position={[0, 1.45, 1.1]}>
            <boxGeometry args={[1.7, 1.15, 3.4]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 2.2, 1.5]}>
            <boxGeometry args={[0.9, 0.55, 1.6]} />
            <meshStandardMaterial color="#334155" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 1.75, -0.58]}>
            <boxGeometry args={[1.5, 0.26, 0.2]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
          {/* Dorsal Reactor Radiator Fins */}
          {[-2.2, -1.4, -0.6].map((rz) => (
            <mesh key={`boss-rad-${rz}`} position={[0, 1.15, rz]}>
              <boxGeometry args={[2.1, 0.16, 0.28]} />
              <meshBasicMaterial color="#f97316" />
            </mesh>
          ))}

          {/* Flanking Broadside Hangar Bays & Heavy Swept Battle Wings */}
          {[-1, 1].map((side) => (
            <group key={`wing-${side}`} position={[side * 2.35, 0, -0.2]}>
              <mesh>
                <boxGeometry args={[1.55, 1.42, 7.4]} />
                <meshStandardMaterial color="#0f172a" roughness={0.28} metalness={0.88} />
              </mesh>
              <mesh position={[side * 0.82, 0.15, 0]}>
                <boxGeometry args={[0.08, 0.2, 6.2]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
              <mesh position={[side * 2.55, 0, 0.4]} rotation={[0, side * -0.28, 0]}>
                <boxGeometry args={[4.5, 0.24, 3.25]} />
                <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.86} />
              </mesh>
              <mesh position={[side * 2.65, 0.06, -0.9]} rotation={[0, side * -0.28, 0]}>
                <boxGeometry args={[4.3, 0.26, 0.42]} />
                <meshStandardMaterial color="#b91c1c" emissive="#dc2626" emissiveIntensity={0.65} metalness={0.75} />
              </mesh>
              <mesh position={[side * 4.75, 0, 0.9]}>
                <sphereGeometry args={[0.32, 8, 8]} />
                <meshBasicMaterial color="#fbbf24" />
              </mesh>
            </group>
          ))}
          {/* Triple Capital Ion Thrusters */}
          {[-1.25, 0, 1.25].map((tx) => (
            <group key={`eng-${tx}`} position={[tx, 0, 5.25]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.52, 0.68, 1.25, 10]} />
                <meshStandardMaterial color="#1e293b" metalness={0.92} />
              </mesh>
              <mesh position={[0, 0, 0.62]}>
                <torusGeometry args={[0.64, 0.07, 8, 20]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
              <mesh position={[0, 0, 1.55]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.62, 3.1, 10]} />
                <meshBasicMaterial color="#f97316" transparent opacity={0.88} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Billboarded Shield & Health Bars (Always faces camera cleanly) */}
      <group ref={hudBillboardRef} position={[0, barHeightOffset, 0]}>
        <group ref={shieldGroupRef} position={[0, 0.75, 0]} visible={enemy.shield > 0}>
          <mesh>
            <planeGeometry args={[barWidth, 0.42]} />
            <meshBasicMaterial color="#090d16" side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={shieldFillRef} position={[0, 0, 0.05]}>
            <planeGeometry args={[barWidth, 0.36]} />
            <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} />
          </mesh>
        </group>

        <group>
          <mesh>
            <planeGeometry args={[barWidth, 0.55]} />
            <meshBasicMaterial color="#090d16" side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={hpFillRef} position={[0, 0, 0.05]}>
            <planeGeometry args={[barWidth, 0.48]} />
            <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>

      {/* Billboarded Target Lock Reticle */}
      {isTargeted && (
        <mesh ref={reticleBillboardRef}>
          <ringGeometry
            args={[
              enemy.type === 'boss' ? 27 : enemy.type === 'cruiser' ? 18 : 9.0,
              enemy.type === 'boss' ? 29.2 : enemy.type === 'cruiser' ? 19.6 : 9.9,
              32
            ]}
          />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} transparent opacity={0.88} />
        </mesh>
      )}
    </group>
  );
}, (prev, next) => prev.enemy.id === next.enemy.id && prev.isTargeted === next.isTargeted);
