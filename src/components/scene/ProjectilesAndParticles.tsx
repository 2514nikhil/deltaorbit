import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { ProjectileEntity } from '../../types';

const MAX_PARTICLES = 400;

// Shared static geometries (allocated once, reused forever)
const PARTICLE_GEO = new THREE.OctahedronGeometry(1, 0);
const PARTICLE_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });

const BULLET_TIP_GEO = new THREE.SphereGeometry(0.22, 6, 6);
const BULLET_SHAFT_GEO = new THREE.CylinderGeometry(0.08, 0.16, 2.4, 6);
const BULLET_AURA_GEO = new THREE.CylinderGeometry(0.2, 0.32, 2.8, 6);

const LASER_CORE_GEO = new THREE.CylinderGeometry(0.12, 0.12, 16.0, 8);
const LASER_OUTER_GEO = new THREE.CylinderGeometry(0.36, 0.36, 16.2, 8);
const LASER_HEAD_GEO = new THREE.SphereGeometry(0.55, 8, 8);

const MISSILE_BODY_GEO = new THREE.CylinderGeometry(0.26, 0.28, 2.8, 8);
const MISSILE_NOSE_GEO = new THREE.ConeGeometry(0.28, 1.0, 8);
const MISSILE_FIN_GEO = new THREE.BoxGeometry(1.2, 0.05, 0.7);
const MISSILE_FLAME_GEO = new THREE.ConeGeometry(0.32, 1.6, 8);
const MISSILE_CORE_GEO = new THREE.ConeGeometry(0.18, 1.0, 8);

const MINI_BODY_GEO = new THREE.CylinderGeometry(0.15, 0.16, 1.5, 6);
const MINI_NOSE_GEO = new THREE.ConeGeometry(0.16, 0.55, 6);
const MINI_FIN_GEO = new THREE.BoxGeometry(0.65, 0.04, 0.45);
const MINI_FLAME_GEO = new THREE.ConeGeometry(0.22, 1.0, 6);

const PULSE_OUTER_GEO = new THREE.CylinderGeometry(0.26, 0.26, 3.6, 6);
const PULSE_CORE_GEO = new THREE.CylinderGeometry(0.12, 0.12, 3.8, 6);

const WHITE_BASIC_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const DARK_FIN_MAT = new THREE.MeshBasicMaterial({ color: '#1e293b' });
const MISSILE_HULL_MAT = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.75, roughness: 0.3 });

const FWD = new THREE.Vector3(0, 0, -1);

export function ProjectilesAndParticles() {
  const projectiles = useGameStore((s) => s.projectiles);
  const instancedParticlesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  // Update ALL particles in 1 instanced draw call directly inside useFrame (zero React re-renders)
  useFrame(() => {
    const mesh = instancedParticlesRef.current;
    if (!mesh) return;

    const particles = useGameStore.getState().particles;
    const count = Math.min(particles.length, MAX_PARTICLES);
    mesh.count = count;

    for (let i = 0; i < count; i++) {
      const pt = particles[i];
      const lifeRatio = Math.max(0.02, pt.life / Math.max(0.01, pt.maxLife));
      dummy.position.set(pt.position[0], pt.position[1], pt.position[2]);
      const s = pt.size * lifeRatio;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      tmpColor.set(pt.color).multiplyScalar(0.5 + 0.5 * lifeRatio);
      mesh.setColorAt(i, tmpColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const uniqueProjectiles = useMemo(() => {
    const seen = new Set<string>();
    const list: ProjectileEntity[] = [];
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!seen.has(p.id)) {
        seen.add(p.id);
        list.push(p);
      }
    }
    return list;
  }, [projectiles]);

  return (
    <group>
      {uniqueProjectiles.map((p) => (
        <SingleProjectile key={p.id} projectile={p} />
      ))}

      <instancedMesh
        ref={instancedParticlesRef}
        args={[PARTICLE_GEO, PARTICLE_MAT, MAX_PARTICLES]}
        frustumCulled={false}
      />
    </group>
  );
}

const _tmpVec = new THREE.Vector3();

function SingleProjectile({ projectile }: { projectile: ProjectileEntity }) {
  const quat = useMemo(() => {
    _tmpVec.set(projectile.velocity[0], projectile.velocity[1], projectile.velocity[2]);
    if (_tmpVec.lengthSq() < 0.001) return new THREE.Quaternion();
    _tmpVec.normalize();
    return new THREE.Quaternion().setFromUnitVectors(FWD, _tmpVec);
  }, [projectile.velocity[0], projectile.velocity[1], projectile.velocity[2]]);

  const sz = projectile.size;

  return (
    <group position={projectile.position} quaternion={quat}>
      {projectile.type === 'bullet' && (
        <group scale={sz}>
          <mesh position={[0, 0, -1.2]} geometry={BULLET_TIP_GEO} material={WHITE_BASIC_MAT} />
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={BULLET_SHAFT_GEO}>
            <meshBasicMaterial color={projectile.color} />
          </mesh>
          <mesh position={[0, 0, 0.4]} rotation={[Math.PI / 2, 0, 0]} geometry={BULLET_AURA_GEO}>
            <meshBasicMaterial color={projectile.color} transparent opacity={0.4} />
          </mesh>
        </group>
      )}

      {projectile.type === 'laser' && (
        <group scale={sz}>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={LASER_CORE_GEO} material={WHITE_BASIC_MAT} />
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={LASER_OUTER_GEO}>
            <meshBasicMaterial color={projectile.color} transparent opacity={0.7} />
          </mesh>
          <mesh position={[0, 0, -8.1]} geometry={LASER_HEAD_GEO} material={WHITE_BASIC_MAT} />
        </group>
      )}

      {projectile.type === 'missile' && (
        <group scale={sz * 1.5}>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={MISSILE_BODY_GEO} material={MISSILE_HULL_MAT} />
          <mesh position={[0, 0, -1.8]} rotation={[-Math.PI / 2, 0, 0]} geometry={MISSILE_NOSE_GEO}>
            <meshBasicMaterial color={projectile.color} />
          </mesh>
          <mesh position={[0, 0, 1.0]} geometry={MISSILE_FIN_GEO} material={DARK_FIN_MAT} />
          <mesh position={[0, 0, 1.0]} rotation={[0, 0, Math.PI / 2]} geometry={MISSILE_FIN_GEO} material={DARK_FIN_MAT} />
          <mesh position={[0, 0, 1.9]} rotation={[Math.PI / 2, 0, 0]} geometry={MISSILE_FLAME_GEO}>
            <meshBasicMaterial color={projectile.isPlayer ? '#38bdf8' : '#f97316'} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 0, 2.4]} rotation={[Math.PI / 2, 0, 0]} geometry={MISSILE_CORE_GEO} material={WHITE_BASIC_MAT} />
        </group>
      )}

      {projectile.type === 'mini_missile' && (
        <group scale={sz * 1.1}>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={MINI_BODY_GEO} material={MISSILE_HULL_MAT} />
          <mesh position={[0, 0, -0.95]} rotation={[-Math.PI / 2, 0, 0]} geometry={MINI_NOSE_GEO}>
            <meshBasicMaterial color={projectile.color} />
          </mesh>
          <mesh position={[0, 0, 0.5]} geometry={MINI_FIN_GEO} material={DARK_FIN_MAT} />
          <mesh position={[0, 0, 1.1]} rotation={[Math.PI / 2, 0, 0]} geometry={MINI_FLAME_GEO}>
            <meshBasicMaterial color={projectile.isPlayer ? '#a855f7' : '#ff0055'} transparent opacity={0.9} />
          </mesh>
        </group>
      )}

      {projectile.type === 'pulse_cannon' && (
        <group scale={sz}>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={PULSE_OUTER_GEO}>
            <meshBasicMaterial color={projectile.color} transparent opacity={0.65} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={PULSE_CORE_GEO} material={WHITE_BASIC_MAT} />
        </group>
      )}
    </group>
  );
}
