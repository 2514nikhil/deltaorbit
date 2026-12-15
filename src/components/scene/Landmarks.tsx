import { useRef, memo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { SectorLandmark } from '../../types';

export function Landmarks() {
  const landmarks = useGameStore((s) => s.currentSector.landmarks || []);
  const targetedEntityId = useGameStore((s) => s.targetedEntityId);
  const setTargetedEntity = useGameStore((s) => s.setTargetedEntity);

  return (
    <group>
      {landmarks.map((lm) => (
        <SingleLandmark
          key={lm.id}
          landmark={lm}
          isTargeted={targetedEntityId === lm.id}
          onSelect={() => setTargetedEntity(lm.id)}
        />
      ))}
    </group>
  );
}

const SingleLandmark = memo(function SingleLandmark({
  landmark,
  isTargeted,
  onSelect
}: {
  landmark: SectorLandmark;
  isTargeted: boolean;
  onSelect: () => void;
}) {
  const spinRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const targetRef = useRef<THREE.Mesh>(null);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1);
    if (spinRef.current) {
      spinRef.current.rotation.y += dt * (landmark.type === 'station' ? 0.18 : 0.45);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.35;
    }
    if (targetRef.current) {
      targetRef.current.quaternion.copy(camera.quaternion);
    }
  });

  if (landmark.isCompleted && landmark.type === 'relay') {
    return null;
  }

  return (
    <group
      position={landmark.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* 1. FRIENDLY ORBITAL DOCKING STATION */}
      {landmark.type === 'station' && (
        <group>
          <mesh>
            <cylinderGeometry args={[7, 7, 36, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 18, 0]}>
            <coneGeometry args={[7, 10, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, -18, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[7, 10, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
          </mesh>

          <group ref={spinRef}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[28, 2.2, 12, 36]} />
              <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.28} />
            </mesh>
            {[-1, 1].map((dir) => (
              <mesh key={dir} position={[dir * 38, 0, 0]}>
                <boxGeometry args={[20, 1.2, 12]} />
                <meshStandardMaterial color="#0284c7" metalness={0.9} roughness={0.18} />
              </mesh>
            ))}
          </group>

          {/* Docking Approach Ring */}
          <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[48, 0.45, 8, 48]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.55} />
          </mesh>
        </group>
      )}

      {/* 2. HOSTILE PIRATE COMM RELAY (Destructible objective) */}
      {landmark.type === 'relay' && !landmark.isCompleted && (
        <group>
          <mesh>
            <cylinderGeometry args={[4, 6, 44, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.3} />
          </mesh>
          <group ref={spinRef}>
            {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
              <mesh key={i} position={[Math.cos(ang) * 16, 4, Math.sin(ang) * 16]}>
                <boxGeometry args={[3, 18, 3]} />
                <meshStandardMaterial color="#7f1d1d" metalness={0.75} roughness={0.3} />
              </mesh>
            ))}
          </group>
          <mesh position={[0, 14, 0]}>
            <octahedronGeometry args={[6, 0]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.4} />
          </mesh>
        </group>
      )}

      {/* 3. SALVAGE DERELICT FREIGHTER */}
      {landmark.type === 'derelict' && (
        <group rotation={[0.3, 0.7, 0.25]}>
          <mesh>
            <boxGeometry args={[14, 10, 42]} />
            <meshStandardMaterial
              color={landmark.isCompleted ? '#334155' : '#475569'}
              metalness={0.7}
              roughness={0.65}
            />
          </mesh>
          <mesh position={[-10, 2, -6]} rotation={[0.2, 0.1, 0.4]}>
            <boxGeometry args={[8, 6, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.6} />
          </mesh>
          {!landmark.isCompleted && (
            <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[34, 0.45, 8, 36]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.65} />
            </mesh>
          )}
        </group>
      )}

      {/* 4. CONTESTED NAV BEACON / CAPTURE ZONE */}
      {landmark.type === 'contested_zone' && (
        <group>
          <mesh>
            <octahedronGeometry args={[5.5, 0]} />
            <meshStandardMaterial
              color={landmark.isCompleted ? '#10b981' : '#38bdf8'}
              emissive={landmark.isCompleted ? '#059669' : '#0284c7'}
              emissiveIntensity={1.1}
              metalness={0.8}
            />
          </mesh>
          <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[62, 0.65, 8, 48]} />
            <meshBasicMaterial
              color={landmark.isCompleted ? '#10b981' : '#38bdf8'}
              transparent
              opacity={landmark.isCompleted ? 0.45 : 0.65}
            />
          </mesh>
        </group>
      )}

      {/* Target Lock Ring */}
      {isTargeted && (
        <mesh ref={targetRef}>
          <ringGeometry args={[landmark.radius * 0.55, landmark.radius * 0.62, 32]} />
          <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
});
