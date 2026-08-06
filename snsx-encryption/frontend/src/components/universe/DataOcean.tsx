'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const COUNT = 80000;
const SPREAD = 120;

export default function DataOcean({ cursorRef }: { cursorRef: React.MutableRefObject<THREE.Vector3> }) {
  const meshRef = useRef<THREE.Points>(null!);

  const { positions, sizes } = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const sz = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 5 + Math.pow(Math.random(), 1.5) * SPREAD;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * r * 0.7;
      pos[i * 3 + 2] = Math.cos(phi) * r;
      sz[i] = 0.005 + Math.random() * 0.025;
    }
    return { positions: pos, sizes: sz };
  }, []);

  const cursorTarget = useRef(new THREE.Vector3());
  const velocities = useMemo(() => {
    const vel = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      vel[i * 3] = (Math.random() - 0.5) * 0.008;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.008;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.008;
    }
    return vel;
  }, []);

  useFrame((state, dt) => {
    if (!meshRef.current) return;
    const p = meshRef.current.geometry.attributes.position.array as Float32Array;
    const v = velocities;
    cursorTarget.current.lerp(cursorRef.current, dt * 3);
    const cp = cursorTarget.current;

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;

      p[i3] += v[i3] * dt;
      p[i3 + 1] += v[i3 + 1] * dt;
      p[i3 + 2] += v[i3 + 2] * dt;

      const dx = p[i3] - cp.x;
      const dy = p[i3 + 1] - cp.y;
      const dz = p[i3 + 2] - cp.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < 25 && dist > 0.5) {
        const force = (25 - dist) / 25 * dt * 0.25;
        p[i3] -= dx / dist * force;
        p[i3 + 1] -= dy / dist * force;
        p[i3 + 2] -= dz / dist * force;
      }

      if (Math.abs(p[i3]) > SPREAD) p[i3] = (Math.random() - 0.5) * SPREAD;
      if (Math.abs(p[i3 + 1]) > SPREAD * 0.6) p[i3 + 1] = (Math.random() - 0.5) * SPREAD * 0.6;
      if (Math.abs(p[i3 + 2]) > SPREAD) p[i3 + 2] = (Math.random() - 0.5) * SPREAD;
    }
    meshRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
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
        vertexShader={`
          attribute float size;
          varying float vAlpha;
          varying float vDist;

          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = size * (200.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
            vDist = length(position);
            vAlpha = 0.05 + 0.2 * (1.0 - vDist / 120.0);
          }
        `}
        fragmentShader={`
          varying float vAlpha;
          varying float vDist;

          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float glow = 1.0 - smoothstep(0.0, 0.5, d);
            float core = 1.0 - smoothstep(0.0, 0.1, d);

            vec3 nearColor = vec3(0.5, 0.6, 1.0);
            vec3 farColor = vec3(0.05, 0.05, 0.15);

            float t = smoothstep(0.0, 50.0, vDist);
            vec3 color = mix(nearColor, farColor, t);
            color += vec3(0.3, 0.2, 0.5) * core;
            color *= 0.6;

            gl_FragColor = vec4(color, glow * vAlpha * 0.6);
          }
        `}
      />
    </points>
  );
}
