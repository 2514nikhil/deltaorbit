import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HullClass } from '../../types';
import { renderBrightHullModel } from '../scene/PlayerShip';

function RotatingHull({
  hullId,
  dragRotation
}: {
  hullId: HullClass;
  dragRotation: number;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      // Base turntable auto-rotation plus manual drag rotation
      groupRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <group position={[0, -0.2, 0]}>
      <group
        ref={groupRef}
        rotation={[0.2, dragRotation, 0]}
      >
        {renderBrightHullModel(hullId)}

        {/* Holographic Ion Plume Preview */}
        <mesh position={[-0.45, 0, 2.55]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.28, 1.35, 10]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} />
        </mesh>
        <mesh position={[0.45, 0, 2.55]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.28, 1.35, 10]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} />
        </mesh>
      </group>

      {/* Hologram Display Pedestal */}
      <group position={[0, -1.2, 0]}>
        {/* Outer Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.2, 0.05, 16, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.6} />
        </mesh>
        {/* Inner Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.0, 0.03, 16, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.4} />
        </mesh>
        {/* Hologram Base Plate */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
          <circleGeometry args={[3.2, 32]} />
          <meshBasicMaterial color="#0284c7" transparent opacity={0.08} />
        </mesh>
      </group>
    </group>
  );
}

export function HullPreviewCanvas({ hullId }: { hullId: HullClass }) {
  const [isDragging, setIsDragging] = useState(false);
  const [dragRotation, setDragRotation] = useState(0);
  const lastXRef = useRef(0);

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    lastXRef.current = e.clientX;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaX = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    setDragRotation((prev) => prev + deltaX * 0.015);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignored if capture wasn't held
    }
  };

  return (
    <div
      className="relative w-full h-full min-h-[160px] sm:min-h-[220px] rounded-lg overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 border border-slate-700/80 cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Corner UI Brackets */}
      <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-sky-400 pointer-events-none z-10" />
      <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-sky-400 pointer-events-none z-10" />
      <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-sky-400 pointer-events-none z-10" />
      <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-sky-400 pointer-events-none z-10" />

      {/* Preview Label */}
      <div className="absolute top-2.5 left-4 z-10 pointer-events-none text-[10px] text-slate-400 font-bold tracking-wider">
        DRAG TO ROTATE
      </div>

      <Canvas
        camera={{ position: [0, 1.8, 6.8], fov: 42 }}
        className="w-full h-full"
      >
        <ambientLight intensity={1.4} />
        <directionalLight position={[5, 8, 5]} intensity={2.2} />
        <directionalLight position={[-5, -2, -5]} intensity={0.8} color="#38bdf8" />
        <pointLight position={[0, -1, 0]} intensity={1.5} color="#38bdf8" />

        <RotatingHull hullId={hullId} dragRotation={dragRotation} />
      </Canvas>
    </div>
  );
}
