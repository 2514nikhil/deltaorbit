import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/useGameStore';
import { getPlanetTexture, PLANET_ASSETS } from '../../systems/planetTextures';

function createSoftNebulaTexture(innerColor: string, midColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.42, midColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

export function SpaceBackground() {
  const skyDomeRef = useRef<THREE.Mesh>(null);
  const starFieldRef = useRef<THREE.Points>(null);
  const nebulaGroupRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.Points>(null);
  const dustMatRef = useRef<THREE.PointsMaterial>(null);

  const starfieldTexture = useMemo(() => getPlanetTexture(PLANET_ASSETS.starfield.map), []);
  const nebulaTexA = useMemo(() => createSoftNebulaTexture('rgba(56, 189, 248, 0.10)', 'rgba(30, 58, 138, 0.04)'), []);
  const nebulaTexB = useMemo(() => createSoftNebulaTexture('rgba(245, 158, 11, 0.07)', 'rgba(120, 53, 15, 0.025)'), []);

  const starGeometry = useMemo(() => {
    const count = 1400;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);

    const spectralPalettes = [
      new THREE.Color('#f8fafc'),
      new THREE.Color('#bfdbfe'),
      new THREE.Color('#93c5fd'),
      new THREE.Color('#fef3c7'),
      new THREE.Color('#fed7aa'),
      new THREE.Color('#fca5a5')
    ];

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 5600 + Math.random() * 900;

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);

      const brightness = 0.45 + Math.random() * 0.45;
      const colorPick = spectralPalettes[Math.floor(Math.random() * spectralPalettes.length)];
      col[i * 3] = colorPick.r * brightness;
      col[i * 3 + 1] = colorPick.g * brightness;
      col[i * 3 + 2] = colorPick.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  }, []);

  const DUST_BOX = 360;
  const DUST_HALF = DUST_BOX * 0.5;
  const dustCount = 160;
  const { dustGeo, dustSeeds } = useMemo(() => {
    const pos = new Float32Array(dustCount * 3);
    const seeds = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      seeds[i * 3] = (Math.random() - 0.5) * DUST_BOX;
      seeds[i * 3 + 1] = (Math.random() - 0.5) * DUST_BOX;
      seeds[i * 3 + 2] = (Math.random() - 0.5) * DUST_BOX;
      pos[i * 3] = seeds[i * 3];
      pos[i * 3 + 1] = seeds[i * 3 + 1];
      pos[i * 3 + 2] = seeds[i * 3 + 2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { dustGeo: geo, dustSeeds: seeds };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const gs = useGameStore.getState();
    const [px, py, pz] = gs.position;

    if (skyDomeRef.current) {
      skyDomeRef.current.position.set(px, py, pz);
      skyDomeRef.current.rotation.y = t * 0.0005;
    }

    if (starFieldRef.current) {
      starFieldRef.current.position.set(px, py, pz);
    }

    if (nebulaGroupRef.current) {
      nebulaGroupRef.current.position.set(px, py, pz);
    }

    if (dustMatRef.current) {
      dustMatRef.current.size = gs.isWarping ? 3.2 : gs.speed > 90 ? 1.9 : 1.3;
    }

    if (dustRef.current) {
      const attr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < dustCount; i++) {
        const ix = i * 3;
        let dx = (dustSeeds[ix] - px) % DUST_BOX;
        let dy = (dustSeeds[ix + 1] - py) % DUST_BOX;
        let dz = (dustSeeds[ix + 2] - pz) % DUST_BOX;
        if (dx < -DUST_HALF) dx += DUST_BOX;
        if (dx > DUST_HALF) dx -= DUST_BOX;
        if (dy < -DUST_HALF) dy += DUST_BOX;
        if (dy > DUST_HALF) dy -= DUST_BOX;
        if (dz < -DUST_HALF) dz += DUST_BOX;
        if (dz > DUST_HALF) dz -= DUST_BOX;
        arr[ix] = px + dx;
        arr[ix + 1] = py + dy;
        arr[ix + 2] = pz + dz;
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group>
      <mesh ref={skyDomeRef}>
        <sphereGeometry args={[7200, 32, 24]} />
        <meshBasicMaterial map={starfieldTexture} side={THREE.BackSide} depthWrite={false} color="#2a3444" />
      </mesh>

      <points ref={starFieldRef} geometry={starGeometry}>
        <pointsMaterial size={1.4} vertexColors transparent opacity={0.65} sizeAttenuation={false} />
      </points>

      <group ref={nebulaGroupRef}>
        <sprite position={[-3200, 900, -4400]} scale={[5200, 3600, 1]}>
          <spriteMaterial map={nebulaTexA} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <sprite position={[3400, -1400, -3900]} scale={[4600, 3400, 1]}>
          <spriteMaterial map={nebulaTexB} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>

      <points ref={dustRef} geometry={dustGeo} frustumCulled={false}>
        <pointsMaterial ref={dustMatRef} size={1.3} color="#cbd5e1" transparent opacity={0.55} sizeAttenuation />
      </points>
    </group>
  );
}
