'use client';

import { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const COUNT = 12000;
const LOGO_DEPTH = 80;

function shieldTarget(i: number, total: number): THREE.Vector3 {
  const t = i / total;
  const angle = t * Math.PI * 2;
  const r = 5 + Math.sin(angle * 3) * 1.5 + Math.cos(angle * 2) * 0.8;
  const x = Math.cos(angle) * r;
  const y = Math.sin(angle) * r * 1.1 + 1;
  const z = (Math.random() - 0.5) * LOGO_DEPTH * 0.03;
  return new THREE.Vector3(x * 3, y * 3, z * 3);
}

function Particles({ reveal }: { reveal: number }) {
  const ref = useRef<THREE.Points>(null!);
  const { positions, targets, sizes } = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const tgt = new Float32Array(COUNT * 3);
    const sz = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 0.5 + Math.random() * 2;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * r;
      pos[i * 3 + 2] = Math.cos(phi) * r;
      const t = shieldTarget(i, COUNT);
      tgt[i * 3] = t.x;
      tgt[i * 3 + 1] = t.y;
      tgt[i * 3 + 2] = t.z;
      sz[i] = 0.02 + Math.random() * 0.06;
    }
    return { positions: pos, targets: tgt, sizes: sz };
  }, []);

  const geomRef = useRef<THREE.BufferGeometry>(null!);

  useFrame((_, dt) => {
    if (!geomRef.current) return;
    const p = geomRef.current.attributes.position.array as Float32Array;
    const speed = Math.min(reveal * 0.5, 1);
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      p[i3] += (targets[i3] - p[i3]) * dt * speed * 1.2;
      p[i3 + 1] += (targets[i3 + 1] - p[i3 + 1]) * dt * speed * 1.2;
      p[i3 + 2] += (targets[i3 + 2] - p[i3 + 2]) * dt * speed * 1.2;
    }
    geomRef.current.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute
          attach="attributes-position"
          count={COUNT}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-size"
          count={COUNT}
          array={sizes}
          itemSize={1}
        />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 } }}
        vertexShader={`
          attribute float size;
          varying float vAlpha;
          uniform float uTime;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = size * (200.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
            float dist = length(position);
            vAlpha = 0.3 + 0.7 * (1.0 - dist / 10.0);
          }
        `}
        fragmentShader={`
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float glow = 1.0 - smoothstep(0.0, 0.5, d);
            float core = 1.0 - smoothstep(0.0, 0.15, d);
            gl_FragColor = vec4(
              0.6 + 0.4 * core,
              0.7 + 0.3 * core,
              1.0,
              glow * vAlpha * 0.6
            );
          }
        `}
      />
    </points>
  );
}

export default function Scene({ visible = true, reveal }: { visible?: boolean; reveal?: number }) {
  const groupRef = useRef<THREE.Group>(null!);

  useFrame((_, dt) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += dt * 0.03;
  });

  return (
    <group ref={groupRef} visible={visible}>
      <Particles reveal={reveal || 0} />
    </group>
  );
}
