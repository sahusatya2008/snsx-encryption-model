'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRouter } from 'next/navigation';
import * as THREE from 'three';

export default function LoginPortal({
  position,
  cursorRef,
}: {
  position: [number, number, number];
  cursorRef: React.MutableRefObject<THREE.Vector3>;
}) {
  const router = useRouter();
  const groupRef = useRef<THREE.Group>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);
  const hoverAmount = useRef(0);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uDistortion: { value: 0 },
    uHover: { value: 0 },
  }), []);

  const cursorTarget = useRef(new THREE.Vector3());

  useFrame((state, dt) => {
    uniforms.uTime.value += dt;
    cursorTarget.current.lerp(cursorRef.current, dt * 4);

    const dist = cursorTarget.current.distanceTo(
      new THREE.Vector3(position[0], position[1], position[2])
    );
    const isNear = dist < 8;
    hoverAmount.current += (isNear ? dt * 2 : -dt * 2);
    hoverAmount.current = Math.max(0, Math.min(1, hoverAmount.current));
    uniforms.uDistortion.value = hoverAmount.current;
    uniforms.uHover.value = hoverAmount.current;

    if (ringRef.current) {
      ringRef.current.rotation.z += dt * (0.05 + hoverAmount.current * 0.1);
      const s = 1 + hoverAmount.current * 0.1;
      ringRef.current.scale.setScalar(s);
    }
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.3) * 0.05;
    }
  });

  const handleClick = () => router.push('/auth/login');

  return (
    <group ref={groupRef} position={position}>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} onClick={handleClick}>
        <torusGeometry args={[1.2, 0.04, 32, 64]} />
        <shaderMaterial
          uniforms={uniforms}
          transparent depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            uniform float uTime; uniform float uDistortion;
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec3 pos = position;
              float wave = sin(uTime * 2.0 + pos.x * 8.0) * 0.02 * (1.0 + uDistortion * 4.0);
              pos.z += wave;
              pos.y += sin(uTime * 1.5 + pos.x * 6.0) * 0.01 * (1.0 + uDistortion * 2.0);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime; uniform float uHover;
            varying vec2 vUv;
            void main() {
              float pulse = sin(uTime * 2.0) * 0.3 + 0.7;
              float glow = pulse * (0.8 + uHover * 0.4);
              vec3 color = mix(vec3(0.3,0.4,0.9), vec3(0.6,0.5,1.0), uHover);
              color *= glow;
              gl_FragColor = vec4(color, 0.6 + uHover * 0.4);
            }
          `}
        />
      </mesh>

      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={handleClick}>
        <circleGeometry args={[0.9, 32]} />
        <shaderMaterial
          uniforms={uniforms}
          transparent depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            uniform float uTime; uniform float uDistortion;
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec3 pos = vec3(position.x, position.y, 0.0);
              float d = length(pos);
              float wave = sin(d * 15.0 - uTime * 2.0) * 0.05 * uDistortion;
              pos.z += wave;
              pos *= 1.0 + sin(d * 10.0 - uTime * 3.0) * 0.02 * uDistortion;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime; uniform float uHover;
            varying vec2 vUv;
            void main() {
              float d = length(vUv - 0.5) * 2.0;
              if (d > 1.0) discard;
              float ring = 1.0 - smoothstep(0.0, 1.0, d);
              float pulse = sin(uTime * 1.5 + d * 10.0) * 0.2 + 0.8;
              vec3 color = mix(vec3(0.2,0.3,0.8), vec3(0.5,0.4,1.0), uHover);
              color *= pulse * 0.4;
              gl_FragColor = vec4(color, ring * 0.3 * (0.5 + uHover * 0.5));
            }
          `}
        />
      </mesh>
    </group>
  );
}
