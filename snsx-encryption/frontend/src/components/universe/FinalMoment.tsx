'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function FinalMoment({
  position,
  visible,
}: {
  position: [number, number, number];
  visible: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const textOpacity = useRef(0);

  useFrame((state, dt) => {
    if (!groupRef.current) return;
    if (visible) {
      textOpacity.current = Math.min(1, textOpacity.current + dt * 0.5);
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.15) * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={position} visible={visible}>
      {/* Trust line 1 */}
      <mesh position={[0, 1.5, 0]}>
        <planeGeometry args={[6, 0.5]} />
        <meshBasicMaterial color="white" transparent opacity={0} />
      </mesh>

      {/* Trust line 2 */}
      <mesh position={[0, 0.8, 0]}>
        <planeGeometry args={[5, 0.5]} />
        <meshBasicMaterial color="white" transparent opacity={0} />
      </mesh>

      {/* Divider glow */}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[3, 0.005]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.4} />
      </mesh>

      {/* Enter Platform button area */}
      <mesh position={[0, -1, 0]}>
        <planeGeometry args={[3, 0.5]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.15} />
      </mesh>
      <mesh position={[0, -1, 0.01]}>
        <planeGeometry args={[2.8, 0.35]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.2} />
      </mesh>

      {/* Create Identity button area */}
      <mesh position={[0, -1.8, 0]}>
        <planeGeometry args={[3, 0.5]} />
        <meshBasicMaterial color="white" transparent opacity={0.03} />
      </mesh>
      <mesh position={[0, -1.8, 0.01]}>
        <planeGeometry args={[2.8, 0.35]} />
        <meshBasicMaterial color="white" transparent opacity={0.05} />
      </mesh>

      {/* Ambient glow */}
      <mesh position={[0, 0, -0.5]}>
        <planeGeometry args={[10, 6]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.02} />
      </mesh>
    </group>
  );
}
