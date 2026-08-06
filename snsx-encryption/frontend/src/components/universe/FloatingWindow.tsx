'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RenderTexture, Text } from '@react-three/drei';
import * as THREE from 'three';

const W = 3.6;
const H = 2.7;

function WindowContent({ title, lines, accent }: { title: string; lines: string[]; accent: string }) {
  const c = accent || '#4f6cf7';
  return (
    <group>
      {/* Background */}
      <mesh>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial color="#0d0f14" />
      </mesh>

      {/* Subtle grid lines */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[1.95, 1.95]} />
        <meshBasicMaterial color="#11131a" />
      </mesh>

      {/* Title bar */}
      <mesh position={[0, 0.875, 0.002]}>
        <planeGeometry args={[1.98, 0.18]} />
        <meshBasicMaterial color="#16181f" />
      </mesh>

      {/* Traffic lights */}
      <mesh position={[-0.9, 0.875, 0.004]}>
        <circleGeometry args={[0.035, 12]} />
        <meshBasicMaterial color="#ff5f57" />
      </mesh>
      <mesh position={[-0.82, 0.875, 0.004]}>
        <circleGeometry args={[0.035, 12]} />
        <meshBasicMaterial color="#febc2e" />
      </mesh>
      <mesh position={[-0.74, 0.875, 0.004]}>
        <circleGeometry args={[0.035, 12]} />
        <meshBasicMaterial color="#28c840" />
      </mesh>

      {/* Title text */}
      <Text
        position={[0, 0.875, 0.004]}
        fontSize={0.055}
        color="#888"
        anchorX="center"
        anchorY="middle"
      >
        {title}
      </Text>

      {/* Content lines */}
      {lines.map((line, i) => {
        const isHeader = line.startsWith('//');
        const isCommand = line.startsWith('>');
        const yPos = 0.68 - i * 0.095;
        return (
          <Text
            key={i}
            position={[-0.82, yPos, 0.004]}
            fontSize={isHeader ? 0.04 : 0.035}
            color={isHeader ? c : isCommand ? '#4f6cf7' : '#666'}
            anchorX="left"
            anchorY="middle"
          >
            {line}
          </Text>
        );
      })}

      {/* Bottom border accent */}
      <mesh position={[0, -0.98, 0.003]}>
        <planeGeometry args={[1.96, 0.002]} />
        <meshBasicMaterial color={c} transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

export default function FloatingWindow({
  position,
  rotation = [0, 0, 0],
  title,
  lines,
  index = 0,
  accent = '#4f6cf7',
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  title: string;
  lines: string[];
  index?: number;
  accent?: string;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const targetPos = useMemo(() => new THREE.Vector3(...position), [position]);
  const currentPos = useRef(new THREE.Vector3(position[0], position[1] - 10, position[2] + 20));

  useFrame((state, dt) => {
    if (!groupRef.current) return;
    currentPos.current.lerp(targetPos, dt * 0.25);
    groupRef.current.position.copy(currentPos.current);
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.08 + index) * 0.03;
    groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.06 + index * 1.3) * 0.015;
  });

  const [rx, ry, rz] = rotation;

  return (
    <group ref={groupRef} position={position} rotation={[rx, ry, rz]}>
      {/* Main window with RenderTexture */}
      <mesh>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial transparent opacity={0.92}>
          <RenderTexture width={512} height={384} frames={Infinity}>
            <WindowContent title={title} lines={lines} accent={accent} />
          </RenderTexture>
        </meshBasicMaterial>
      </mesh>

      {/* Glass reflection overlay */}
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={[W - 0.02, H - 0.02]} />
        <meshBasicMaterial
          color="#4f6cf7"
          transparent
          opacity={0.02}
        />
      </mesh>

      {/* Edge glow */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[W + 0.04, H + 0.04]} />
        <meshBasicMaterial color={accent} transparent opacity={0.04} />
      </mesh>

      {/* Volumetric shadow beneath */}
      <mesh position={[0, -H / 2 - 0.2, -0.3]}>
        <planeGeometry args={[W * 1.1, 0.4]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}
