import { useMemo } from 'react';
import * as THREE from 'three';

interface AtmosphereGlowProps {
  radius: number;
  color: string;
  glowScale?: number;
  power?: number;
  coefficient?: number;
}

export function AtmosphereGlow({
  radius,
  color,
  glowScale = 1.12,
  power = 3.5,
  coefficient = 0.72
}: AtmosphereGlowProps) {
  const uniforms = useMemo(() => {
    return {
      color: { value: new THREE.Color(color) },
      coefficient: { value: coefficient },
      power: { value: power }
    };
  }, [color, coefficient, power]);

  const vertexShader = `
    varying vec3 vNormal;
    varying vec3 vPosition;

    void main() {
      vNormal = normalize(normalMatrix * normal);
      vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = `
    uniform vec3 color;
    uniform float coefficient;
    uniform float power;

    varying vec3 vNormal;
    varying vec3 vPosition;

    void main() {
      vec3 viewDir = normalize(-vPosition);
      float normalDotView = dot(vNormal, viewDir);
      
      // Smooth cinematic rim atmosphere haze
      float intensity = clamp(coefficient - normalDotView, 0.0, 1.0);
      intensity = pow(intensity, power);

      gl_FragColor = vec4(color, intensity * 0.85);
    }
  `;

  return (
    <mesh scale={[glowScale, glowScale, glowScale]}>
      <sphereGeometry args={[radius, 48, 48]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        blending={THREE.AdditiveBlending}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
