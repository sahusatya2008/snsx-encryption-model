'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RenderTexture, Text } from '@react-three/drei';
import * as THREE from 'three';

const W = 4;
const H = 3;

function hexByte() {
  return Math.random().toString(16).padStart(2, '0').slice(0, 2);
}

function hexRow(len = 8) {
  return Array.from({ length: len }, () => hexByte()).join(' ');
}

function DemoContent() {
  const timeRef = useRef(0);
  const dataRef = useRef({
    input1: hexRow(),
    input2: hexRow(),
    output1: hexRow(),
    output2: hexRow(),
    key: hexRow(4),
    speed: '2.4',
    progress: 0,
  });

  useFrame((state, dt) => {
    timeRef.current += dt;
    if (timeRef.current > 0.5) {
      timeRef.current = 0;
      const d = dataRef.current;
      d.input1 = hexRow();
      d.input2 = hexRow();
      d.output1 = hexRow();
      d.output2 = hexRow();
      d.progress = Math.min(1, d.progress + 0.05);
      if (d.progress >= 1) d.progress = 0;
      const speeds = ['1.2', '2.4', '4.8', '9.6', '12.0'];
      d.speed = speeds[Math.floor(Math.random() * speeds.length)];
    }
  });

  const d = dataRef.current;
  const progress = d.progress;

  return (
    <group>
      {/* Background */}
      <mesh>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial color="#0a0c12" />
      </mesh>

      {/* Grid overlay */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[1.96, 1.96]} />
        <meshBasicMaterial color="#0e1018" />
      </mesh>

      {/* Title bar */}
      <mesh position={[0, 0.88, 0.002]}>
        <planeGeometry args={[1.98, 0.16]} />
        <meshBasicMaterial color="#14161e" />
      </mesh>

      {/* Traffic lights */}
      <mesh position={[-0.9, 0.88, 0.004]}><circleGeometry args={[0.03, 12]} /><meshBasicMaterial color="#ff5f57" /></mesh>
      <mesh position={[-0.83, 0.88, 0.004]}><circleGeometry args={[0.03, 12]} /><meshBasicMaterial color="#febc2e" /></mesh>
      <mesh position={[-0.76, 0.88, 0.004]}><circleGeometry args={[0.03, 12]} /><meshBasicMaterial color="#28c840" /></mesh>

      <Text position={[0, 0.88, 0.004]} fontSize={0.05} color="#666" anchorX="center" anchorY="middle">
        encryption engine — live
      </Text>

      {/* Input label */}
      <Text position={[-0.85, 0.72, 0.004]} fontSize={0.035} color="#4f6cf7" anchorX="left" anchorY="middle">
        $ INPUT
      </Text>
      <Text position={[-0.85, 0.62, 0.004]} fontSize={0.028} color="#555" anchorX="left" anchorY="middle">
        0x{d.input1}
      </Text>
      <Text position={[-0.85, 0.54, 0.004]} fontSize={0.028} color="#555" anchorX="left" anchorY="middle">
        0x{d.input2}
      </Text>

      {/* Encryption arrow */}
      <Text position={[0.8, 0.63, 0.004]} fontSize={0.04} color="#4f6cf7" anchorX="center" anchorY="middle">
        →
      </Text>

      {/* Encryption layer indicator */}
      <mesh position={[0, 0.42, 0.003]}>
        <planeGeometry args={[1.8, 0.002]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.15} />
      </mesh>

      {/* Algorithm info */}
      <Text position={[-0.85, 0.33, 0.004]} fontSize={0.03} color="#666" anchorX="left" anchorY="middle">
        AES-256-GCM  |  Key: 0x{d.key}...
      </Text>

      {/* Progress bar */}
      <mesh position={[-0.85, 0.25, 0.004]}>
        <planeGeometry args={[1.7, 0.025]} />
        <meshBasicMaterial color="#1a1c24" />
      </mesh>
      <mesh position={[-0.85 + progress * 0.85, 0.25, 0.005]}>
        <planeGeometry args={[progress * 1.7, 0.025]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.5} />
      </mesh>
      <Text position={[0.9, 0.25, 0.006]} fontSize={0.025} color="#4f6cf7" anchorX="right" anchorY="middle">
        {(progress * 100).toFixed(0)}%
      </Text>

      {/* Output label */}
      <Text position={[-0.85, 0.14, 0.004]} fontSize={0.035} color="#28c840" anchorX="left" anchorY="middle">
        $ ENCRYPTED
      </Text>
      <Text position={[-0.85, 0.04, 0.004]} fontSize={0.028} color="#28c840" anchorX="left" anchorY="middle">
        0x{d.output1}
      </Text>
      <Text position={[-0.85, -0.04, 0.004]} fontSize={0.028} color="#28c840" anchorX="left" anchorY="middle">
        0x{d.output2}
      </Text>

      {/* Stats bar */}
      <mesh position={[0, -0.2, 0.003]}>
        <planeGeometry args={[1.8, 0.002]} />
        <meshBasicMaterial color="#fff" transparent opacity={0.05} />
      </mesh>
      <Text position={[-0.85, -0.27, 0.004]} fontSize={0.025} color="#444" anchorX="left" anchorY="middle">
        speed: {d.speed} GB/s  |  rounds: 14  |  state: encrypting
      </Text>

      {/* Status dot */}
      <mesh position={[0.85, -0.27, 0.005]}>
        <circleGeometry args={[0.015, 8]} />
        <meshBasicMaterial color="#28c840" />
      </mesh>
      <mesh position={[0.85, -0.27, 0.004]}>
        <circleGeometry args={[0.03, 8]} />
        <meshBasicMaterial color="#28c840" transparent opacity={0.2} />
      </mesh>

      {/* Bottom accent */}
      <mesh position={[0, -0.98, 0.003]}>
        <planeGeometry args={[1.96, 0.002]} />
        <meshBasicMaterial color="#28c840" transparent opacity={0.2} />
      </mesh>
    </group>
  );
}

export default function EncryptionDemo({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null!);
  const targetPos = useMemo(() => new THREE.Vector3(...position), [position]);
  const currentPos = useRef(new THREE.Vector3(position[0], position[1] - 12, position[2] + 25));

  useFrame((state, dt) => {
    if (!groupRef.current) return;
    currentPos.current.lerp(targetPos, dt * 0.2);
    groupRef.current.position.copy(currentPos.current);
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.06) * 0.02;
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial transparent opacity={0.92}>
          <RenderTexture width={512} height={384} frames={Infinity}>
            <DemoContent />
          </RenderTexture>
        </meshBasicMaterial>
      </mesh>

      {/* Glass reflection */}
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={[W - 0.02, H - 0.02]} />
        <meshBasicMaterial color="#28c840" transparent opacity={0.015} />
      </mesh>

      {/* Edge glow */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[W + 0.04, H + 0.04]} />
        <meshBasicMaterial color="#28c840" transparent opacity={0.04} />
      </mesh>

      {/* Shadow */}
      <mesh position={[0, -H / 2 - 0.25, -0.3]}>
        <planeGeometry args={[W * 1.1, 0.4]} />
        <meshBasicMaterial color="#000" transparent opacity={0.35} />
      </mesh>
    </group>
  );
}
