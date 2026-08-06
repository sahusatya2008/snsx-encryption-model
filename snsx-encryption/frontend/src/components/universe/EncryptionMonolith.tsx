'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const monolithVert = `
uniform float uTime;
varying vec2 vUv;
varying float vElevation;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(pos.y * 2.0 + uTime * 0.3) * 0.02;
  float wave2 = sin(pos.x * 3.0 + uTime * 0.2) * 0.015;
  pos.x += wave;
  pos.z += wave2;
  vElevation = wave + wave2;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const monolithFrag = `
uniform float uTime;
uniform vec3 uColor1;
uniform vec3 uColor2;
varying vec2 vUv;
varying float vElevation;

void main() {
  float stream = sin(vUv.y * 80.0 + uTime * 0.5) * 0.5 + 0.5;
  stream = pow(stream, 4.0);

  float stream2 = sin(vUv.y * 120.0 + uTime * 0.3 + vUv.x * 20.0) * 0.5 + 0.5;
  stream2 = pow(stream2, 6.0);

  float block = step(0.5, sin(vUv.y * 30.0 + uTime * 0.1));
  float blockLine = step(0.95, sin(vUv.y * 60.0 + uTime * 0.2));

  vec3 color = mix(uColor1, uColor2, vUv.y) * 0.15;
  color += vec3(0.4, 0.5, 0.8) * stream * 0.3;
  color += vec3(0.6, 0.4, 0.9) * stream2 * 0.2;
  color += vec3(0.3, 0.4, 0.7) * block * 0.05;
  color += vec3(0.5, 0.6, 1.0) * blockLine * 0.15;
  color += vec3(0.2, 0.3, 0.6) * vElevation * 5.0;

  float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
  edge = pow(edge, 3.0);
  color += vec3(0.3, 0.4, 0.8) * edge * 0.05;

  gl_FragColor = vec4(color, 0.6);
}
`;

export default function EncryptionMonolith({
  position,
  scale = 1,
  rotationY = 0,
}: {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null!);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uColor1: { value: new THREE.Color('#4f6cf7') },
    uColor2: { value: new THREE.Color('#7c5cfc') },
  }), []);

  useFrame((state, dt) => {
    uniforms.uTime.value += dt;
    if (meshRef.current) {
      meshRef.current.rotation.y += dt * 0.02;
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      scale={[scale, scale, scale]}
      rotation={[0, rotationY, 0]}
    >
      <boxGeometry args={[0.8, 3.5, 0.8, 20, 40, 20]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={monolithVert}
        fragmentShader={monolithFrag}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
      />

      {/* Inner glow core */}
      <mesh position={[0, 0, 0]} scale={[0.3, 2.5, 0.3]}>
        <boxGeometry args={[0.8, 3.5, 0.8]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.1} />
      </mesh>
    </mesh>
  );
}
