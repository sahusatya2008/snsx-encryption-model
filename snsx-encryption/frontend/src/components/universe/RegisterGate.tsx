'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRouter } from 'next/navigation';
import * as THREE from 'three';

export default function RegisterGate({
  position,
  cursorRef,
}: {
  position: [number, number, number];
  cursorRef: React.MutableRefObject<THREE.Vector3>;
}) {
  const router = useRouter();
  const groupRef = useRef<THREE.Group>(null!);
  const outerRingRef = useRef<THREE.Mesh>(null!);
  const innerRingRef = useRef<THREE.Mesh>(null!);
  const hoverAmount = useRef(0);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uActivation: { value: 0 },
  }), []);

  const cursorTarget = useRef(new THREE.Vector3());

  useFrame((state, dt) => {
    uniforms.uTime.value += dt;
    cursorTarget.current.lerp(cursorRef.current, dt * 4);

    const dist = cursorTarget.current.distanceTo(
      new THREE.Vector3(position[0], position[1], position[2])
    );
    const isNear = dist < 10;
    hoverAmount.current += (isNear ? dt * 1.5 : -dt * 2);
    hoverAmount.current = Math.max(0, Math.min(1, hoverAmount.current));
    uniforms.uActivation.value = hoverAmount.current;

    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += dt * (0.02 + hoverAmount.current * 0.08);
      outerRingRef.current.rotation.x += dt * 0.01;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= dt * (0.03 + hoverAmount.current * 0.06);
    }
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.2) * 0.08;
    }
  });

  const handleClick = () => router.push('/auth/register');

  return (
    <group ref={groupRef} position={position}>
      <mesh ref={outerRingRef} rotation={[Math.PI / 3, 0.2, 0]} onClick={handleClick}>
        <torusGeometry args={[2, 0.025, 24, 80]} />
        <shaderMaterial
          uniforms={uniforms}
          transparent depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            uniform float uTime; uniform float uActivation;
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec3 pos = position;
              float wave = sin(uTime * 1.5 + pos.x * 6.0) * 0.03 * (1.0 + uActivation * 5.0);
              pos.z += wave;
              pos.y += sin(uTime + pos.x * 5.0) * 0.02 * (1.0 + uActivation * 3.0);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime; uniform float uActivation;
            varying vec2 vUv;
            void main() {
              float pulse = sin(uTime * 1.5) * 0.2 + 0.8;
              float act = uActivation;
              vec3 color = mix(vec3(0.4,0.3,0.7), vec3(0.6,0.4,0.9), act);
              color *= pulse * (0.6 + act * 0.4);
              gl_FragColor = vec4(color, 0.4 + act * 0.5);
            }
          `}
        />
      </mesh>

      <mesh ref={innerRingRef} rotation={[-Math.PI / 4, 0.4, 0]} onClick={handleClick}>
        <torusGeometry args={[1.5, 0.02, 20, 64]} />
        <shaderMaterial
          uniforms={uniforms}
          transparent depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            uniform float uTime; uniform float uActivation;
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec3 pos = position;
              float wave = sin(uTime * 2.0 + pos.x * 8.0) * 0.02 * (1.0 + uActivation * 6.0);
              pos.z += wave;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime; uniform float uActivation;
            varying vec2 vUv;
            void main() {
              float pulse = sin(uTime * 2.0) * 0.2 + 0.8;
              float act = uActivation;
              vec3 color = mix(vec3(0.5,0.4,0.8), vec3(0.7,0.5,1.0), act);
              color *= pulse * (0.5 + act * 0.5);
              gl_FragColor = vec4(color, 0.3 + act * 0.6);
            }
          `}
        />
      </mesh>

      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={handleClick}>
        <circleGeometry args={[1.2, 32]} />
        <meshBasicMaterial color="#7c5cfc" transparent opacity={0.08} />
      </mesh>
    </group>
  );
}
