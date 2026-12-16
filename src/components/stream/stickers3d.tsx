"use client";
import { RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import type * as THREE from "three";

/** Rickshaw-palette 3D stickers that drift and turn with scroll progress (0..1). */
const COLORS = ["#ffc21a", "#e5007e", "#2bb24c", "#3aa7ff", "#ff3d57"];

function Shapes({ p }: { p: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const items = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const r = (k: number) => {
          const x = Math.sin(i * 91.7 + k * 37.3) * 43758.5453;
          return x - Math.floor(x);
        };
        return { pos: [(r(1) * 2 - 1) * 9, (r(2) * 2 - 1) * 5, -2 - r(3) * 6] as [number, number, number], kind: i % 4, color: COLORS[i % COLORS.length], s: 0.5 + r(4) * 0.7, spin: 0.5 + r(5) };
      }),
    [],
  );
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      const it = items[i];
      c.rotation.x = p.current * 6 * it.spin + clock.elapsedTime * 0.15;
      c.rotation.y = p.current * 4 * it.spin;
      c.position.y = it.pos[1] + Math.sin(clock.elapsedTime * 0.6 + i) * 0.25 - p.current * 2 * it.spin;
    });
  });
  return (
    <group ref={group}>
      {items.map((it, i) => (
        <group key={i} position={it.pos} scale={it.s}>
          {it.kind === 0 ? (
            <mesh>
              <torusGeometry args={[0.7, 0.28, 20, 48]} />
              <meshToonMaterial color={it.color} />
            </mesh>
          ) : it.kind === 1 ? (
            <RoundedBox args={[1.1, 1.1, 1.1]} radius={0.25} smoothness={4}>
              <meshToonMaterial color={it.color} />
            </RoundedBox>
          ) : it.kind === 2 ? (
            <mesh>
              <coneGeometry args={[0.7, 1.3, 32]} />
              <meshToonMaterial color={it.color} />
            </mesh>
          ) : (
            <mesh>
              <sphereGeometry args={[0.7, 32, 32]} />
              <meshToonMaterial color={it.color} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

export default function Stickers3D({ progress }: { progress: MutableRefObject<number> }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 12], fov: 45 }} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} />
      <Shapes p={progress} />
    </Canvas>
  );
}
