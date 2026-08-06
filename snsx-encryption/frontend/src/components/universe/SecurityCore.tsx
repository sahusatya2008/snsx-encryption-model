'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const coreVert = `
uniform float uTime;
uniform float uMorph;
uniform float uMorphTarget;

varying vec3 vNormal;
varying vec3 vPosition;
varying float vDisplacement;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec3(1,0,0));
  float c = hash(i + vec3(0,1,0));
  float d = hash(i + vec3(1,1,0));
  float e = hash(i + vec3(0,0,1));
  float f_ = hash(i + vec3(1,0,1));
  float g = hash(i + vec3(0,1,1));
  float h = hash(i + vec3(1,1,1));
  float ux = f.x, uy = f.y, uz = f.z;
  return mix(mix(mix(a,b,ux), mix(c,d,ux), uy), mix(mix(e,f_,ux), mix(g,h,ux), uy), uz);
}

float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 pos = position;
  float n = fbm(pos * 1.5 + uTime * 0.08);
  float n2 = fbm(pos * 2.0 - uTime * 0.06 + 100.0);
  float morph = mix(n, n2, smoothstep(-1.0, 1.0, sin(uTime * 0.15 + uMorph) * 0.8));

  float displacement = morph * 0.5;
  vDisplacement = displacement;

  vec3 newPos = pos + normal * displacement;
  vPosition = newPos;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
}
`;

const coreFrag = `
uniform float uTime;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

varying vec3 vNormal;
varying vec3 vPosition;
varying float vDisplacement;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec3 viewDir = normalize(cameraPosition - vPosition);
  float fresnel = 1.0 - max(dot(viewDir, vNormal), 0.0);
  fresnel = pow(fresnel, 2.5);

  vec3 color = mix(uColor1, uColor2, vDisplacement * 0.8 + 0.5);
  color = mix(color, uColor3, fresnel * 0.6);

  float energy = sin(vPosition.x * 5.0 + vPosition.y * 7.0 + uTime * 2.0) * 0.5 + 0.5;
  energy *= sin(vPosition.z * 6.0 + uTime * 1.7) * 0.5 + 0.5;
  color += vec3(0.3, 0.2, 0.5) * energy * 0.15;

  float rim = pow(fresnel, 1.5) * 0.8;
  color += vec3(0.6, 0.5, 1.0) * rim * 0.3;

  float coreGlow = exp(-length(vPosition) * 1.5) * 0.5;
  color += vec3(0.8, 0.7, 1.0) * coreGlow;

  float pulse = sin(uTime * 0.5) * 0.1 + 0.9;
  color *= pulse;

  float alpha = 0.85 + fresnel * 0.15;
  gl_FragColor = vec4(color, alpha);
}
`;

export default function SecurityCore() {
  const meshRef = useRef<THREE.Mesh>(null!);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uMorph: { value: Math.random() * 100 },
    uMorphTarget: { value: Math.random() * 100 },
    uColor1: { value: new THREE.Color('#4f6cf7') },
    uColor2: { value: new THREE.Color('#7c5cfc') },
    uColor3: { value: new THREE.Color('#a78bfa') },
  }), []);

  useFrame((state, dt) => {
    uniforms.uTime.value += dt;
    if (meshRef.current) {
      meshRef.current.rotation.y += dt * 0.06;
      meshRef.current.rotation.x = Math.sin(uniforms.uTime.value * 0.02) * 0.1;
    }
  });

  return (
    <mesh ref={meshRef} position={[0, 0, 0]}>
      <icosahedronGeometry args={[2.5, 32]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={coreVert}
        fragmentShader={coreFrag}
        transparent
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />

      {/* Inner glow sphere */}
      <mesh>
        <sphereGeometry args={[0.8, 32, 32]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.15} />
      </mesh>

      {/* Orbital ring */}
      <mesh rotation={[Math.PI * 0.3, 0, 0]}>
        <torusGeometry args={[3.8, 0.008, 16, 64]} />
        <meshBasicMaterial color="#4f6cf7" transparent opacity={0.2} />
      </mesh>
      <mesh rotation={[Math.PI * 0.7, 0, Math.PI * 0.3]}>
        <torusGeometry args={[4.2, 0.008, 16, 64]} />
        <meshBasicMaterial color="#7c5cfc" transparent opacity={0.15} />
      </mesh>
    </mesh>
  );
}
