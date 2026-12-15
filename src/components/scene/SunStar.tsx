import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getPlanetTexture, PLANET_ASSETS } from '../../systems/planetTextures';
import { useGameStore } from '../../stores/useGameStore';

interface SunStarProps {
  position?: [number, number, number];
  radius?: number;
}

export function SunStar({
  position = [4200, 2600, -3600],
  radius = 360
}: SunStarProps) {
  const starColor = useGameStore((s) => s.currentSector.starColor || '#fffdf0');
  const sunMeshRef = useRef<THREE.Mesh>(null);
  const coronaRef = useRef<THREE.Mesh>(null);
  const flareStreakRef = useRef<THREE.Mesh>(null);
  const diffractionRef = useRef<THREE.Mesh>(null);
  const sunTexture = useMemo(() => getPlanetTexture(PLANET_ASSETS.sun.map), []);

  const streakTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(256, 32, 0, 256, 32, 256);
      grad.addColorStop(0, 'rgba(255, 250, 235, 0.85)');
      grad.addColorStop(0.18, 'rgba(254, 215, 170, 0.4)');
      grad.addColorStop(0.5, 'rgba(147, 197, 253, 0.1)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 64);
    }
    return new THREE.CanvasTexture(canvas);
  }, []);

  const diffractionTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      grad.addColorStop(0.25, 'rgba(254, 240, 138, 0.4)');
      grad.addColorStop(0.6, 'rgba(249, 115, 22, 0.12)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    return new THREE.CanvasTexture(canvas);
  }, []);

  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime();

    if (sunMeshRef.current) {
      sunMeshRef.current.rotation.y = t * 0.012;
    }

    if (coronaRef.current) {
      coronaRef.current.rotation.z = -t * 0.015;
      const pulse = 1 + Math.sin(t * 1.4) * 0.025;
      coronaRef.current.scale.set(pulse, pulse, pulse);
    }

    // Billboard optical flares cleanly toward the active camera
    if (flareStreakRef.current) {
      flareStreakRef.current.quaternion.copy(camera.quaternion);
    }
    if (diffractionRef.current) {
      diffractionRef.current.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group position={position}>
      <directionalLight
        position={[0, 0, 0]}
        target-position={[-position[0], -position[1], -position[2]]}
        intensity={1.65}
        color={starColor}
      />

      <pointLight intensity={1.8} distance={15000} decay={1.2} color={starColor} />

      {/* Star Core Photosphere */}
      <mesh ref={sunMeshRef}>
        <sphereGeometry args={[radius, 48, 48]} />
        <meshBasicMaterial map={sunTexture} color={starColor} />
      </mesh>

      {/* Inner Corona */}
      <mesh ref={coronaRef} scale={[1.08, 1.08, 1.08]}>
        <sphereGeometry args={[radius, 36, 36]} />
        <meshBasicMaterial
          color={starColor}
          transparent
          opacity={0.4}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Outer Corona Haze */}
      <mesh scale={[1.28, 1.28, 1.28]}>
        <sphereGeometry args={[radius, 32, 32]} />
        <meshBasicMaterial
          color={starColor}
          transparent
          opacity={0.18}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Billboarded Optical Lens Flare Streak */}
      <mesh ref={flareStreakRef} scale={[radius * 6.5, radius * 0.75, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={streakTexture}
          color={starColor}
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Billboarded Optical Halo */}
      <mesh ref={diffractionRef} scale={[radius * 3.0, radius * 3.0, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={diffractionTexture}
          color={starColor}
          transparent
          opacity={0.5}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
