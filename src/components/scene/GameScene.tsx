import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { hudProjectionState } from '../../systems/hudProjection';
import { SpaceBackground } from './SpaceBackground';
import { SunStar } from './SunStar';
import { PlayerShip } from './PlayerShip';
import { Asteroids } from './Asteroids';
import { Enemies } from './Enemies';
import { ProjectilesAndParticles } from './ProjectilesAndParticles';
import { Planets } from './Planets';
import { Landmarks } from './Landmarks';

const _targetVec = new THREE.Vector3();
const _leadVec = new THREE.Vector3();

const WEAPON_SPEEDS: Record<string, number> = {
  pulse_cannon: 380,
  bullet: 480,
  laser: 640,
  missile: 450,
  mini_missile: 380
};

export function GameScene() {
  const updateSimulation = useGameStore((s) => s.updateSimulation);

  useFrame(({ camera }, delta) => {
    updateSimulation(delta);

    const s = useGameStore.getState();
    if (!s.isGameActive || s.isPlayerDestroyed || !s.targetedEntityId) {
      hudProjectionState.active = false;
      return;
    }

    let pos: [number, number, number] | null = null;
    let vel: [number, number, number] = [0, 0, 0];
    let isHostile = false;
    let name = '';

    const enemy = s.enemies.find((e) => e.id === s.targetedEntityId);
    if (enemy) {
      pos = enemy.position;
      vel = enemy.velocity;
      isHostile = true;
      name = enemy.name;
    } else {
      const lm = (s.currentSector.landmarks || []).find((l) => l.id === s.targetedEntityId);
      if (lm) {
        pos = lm.position;
        isHostile = lm.faction === 'hostile';
        name = lm.name;
      } else {
        const ast = s.asteroids.find((a) => a.id === s.targetedEntityId);
        if (ast) {
          pos = ast.position;
          name = `${ast.mineralType.toUpperCase()} ORE`;
        }
      }
    }

    if (!pos) {
      hudProjectionState.active = false;
      return;
    }

    const dx = pos[0] - s.position[0];
    const dy = pos[1] - s.position[1];
    const dz = pos[2] - s.position[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    _targetVec.set(pos[0], pos[1], pos[2]);
    _targetVec.project(camera);

    const inFront = _targetVec.z < 1;
    const sx = (_targetVec.x * 0.5 + 0.5) * 100;
    const sy = (-_targetVec.y * 0.5 + 0.5) * 100;
    const onScreen = inFront && sx >= 4 && sx <= 96 && sy >= 4 && sy <= 96;

    // Direction angle from screen center for off-screen indicator
    const vx = inFront ? _targetVec.x : -_targetVec.x;
    const vy = inFront ? _targetVec.y : -_targetVec.y;
    const angleRad = Math.atan2(vx, vy);
    const angleDeg = (angleRad * 180) / Math.PI;

    // Predictive lead PIP calculation
    const projSpd = WEAPON_SPEEDS[s.currentWeapon] || 380;
    const travelTime = Math.min(2.2, dist / projSpd);
    _leadVec.set(
      pos[0] + vel[0] * travelTime,
      pos[1] + vel[1] * travelTime,
      pos[2] + vel[2] * travelTime
    );
    _leadVec.project(camera);
    const lx = (_leadVec.x * 0.5 + 0.5) * 100;
    const ly = (-_leadVec.y * 0.5 + 0.5) * 100;
    const leadOnScreen = _leadVec.z < 1 && lx >= 4 && lx <= 96 && ly >= 4 && ly <= 96;

    hudProjectionState.active = true;
    hudProjectionState.isHostile = isHostile;
    hudProjectionState.onScreen = onScreen;
    hudProjectionState.screenX = sx;
    hudProjectionState.screenY = sy;
    hudProjectionState.leadOnScreen = leadOnScreen && isHostile;
    hudProjectionState.leadX = lx;
    hudProjectionState.leadY = ly;
    hudProjectionState.offscreenAngleDeg = angleDeg;
    hudProjectionState.distance = Math.round(dist);
    hudProjectionState.name = name;
  });

  return (
    <>
      <ambientLight intensity={0.28} color="#94a3b8" />
      <directionalLight position={[-1200, -800, 1000]} intensity={0.28} color="#38bdf8" />
      <hemisphereLight args={['#60a5fa', '#020617', 0.24]} />

      <SpaceBackground />
      <SunStar />
      <Planets />
      <Landmarks />
      <Asteroids />
      <Enemies />
      <ProjectilesAndParticles />
      <PlayerShip />
    </>
  );
}
