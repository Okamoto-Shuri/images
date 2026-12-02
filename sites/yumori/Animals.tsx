"use client";

import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { yumoriState } from "./state";

// 時間が進むと、湯に動物が一匹ずつ入ってくる。形はすべて球と簡単な図形の組み合わせ

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string) {
  let m = mats.get(color);
  if (!m) mats.set(color, (m = new THREE.MeshStandardMaterial({ color, emissive: color, roughness: 0.75 })));
  return m;
}

type V3 = [number, number, number];

function Ball({ p, s, c, r }: { p: V3; s: number | V3; c: string; r?: V3 }) {
  return (
    <mesh position={p} scale={s} rotation={r} material={mat(c)}>
      <sphereGeometry args={[1, 24, 16]} />
    </mesh>
  );
}

function Eyes({ x, y, z, r = 0.035, blink }: { x: number; y: number; z: number; r?: number; blink: React.RefObject<THREE.Group | null> }) {
  return (
    <group ref={blink} position={[0, y, z]}>
      {[-x, x].map((ex) => (
        <group key={ex} position-x={ex}>
          <Ball p={[0, 0, 0]} s={r} c="#1a1512" />
          <Ball p={[r * 0.35, r * 0.35, r * 0.7]} s={r * 0.32} c="#ffffff" />
        </group>
      ))}
    </group>
  );
}

function Cheeks({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <>
      {[-x, x].map((cx) => (
        <Ball key={cx} p={[cx, y, z]} s={[0.055, 0.035, 0.02]} c="#f59a9a" />
      ))}
    </>
  );
}

// 湯面から出てくる動き・ゆらゆら・まばたき・入ったときの波紋をまとめて持つ
function Bather({ at, pos, rotY = 0, scale = 1, seed, children }: { at: number; pos: [number, number]; rotY?: number; scale?: number; seed: number; children: (blink: React.RefObject<THREE.Group | null>) => ReactNode }) {
  const group = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const blink = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null!);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, opacity: 0 }), []);
  const p = useRef(0);

  useFrame((state, dt) => {
    const target = yumoriState.time >= at ? 1 : 0;
    p.current = THREE.MathUtils.clamp(p.current + (target ? dt * 0.9 : -dt * 1.6), 0, 1);
    const k = p.current;
    group.current.visible = k > 0;
    if (k === 0) return;
    const t = state.clock.elapsedTime + seed * 10;
    // easeOutBack で、ちゃぷんと少し跳ねてから落ち着く
    const c = 1.9;
    const e = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
    body.current.position.y = -0.9 * (1 - e) + Math.sin(t * 1.3) * 0.018;
    body.current.rotation.z = Math.sin(t * 0.8) * 0.05;
    body.current.rotation.x = Math.sin(t * 0.6 + 1) * 0.03;
    if (blink.current) blink.current.scale.y = (t + seed * 3) % 4.2 < 0.13 ? 0.12 : 1;
    ring.current.scale.setScalar(0.4 + k * 1.3);
    ringMat.opacity = target ? Math.sin(Math.min(k * 1.4, 1) * Math.PI) * 0.35 : 0;
  });

  return (
    <group ref={group} position={[pos[0], 0, pos[1]]} scale={scale} visible={false}>
      <group ref={body} rotation-y={rotY}>
        {children(blink)}
      </group>
      <mesh ref={ring} material={ringMat} rotation-x={-Math.PI / 2} position-y={0.015}>
        <ringGeometry args={[0.42, 0.48, 48]} />
      </mesh>
    </group>
  );
}

function Towel({ y, tilt = 0 }: { y: number; tilt?: number }) {
  return (
    <mesh position={[0, y, -0.02]} rotation={[0.1, 0.3, tilt]} material={mat("#fbf8f1")}>
      <boxGeometry args={[0.34, 0.07, 0.22]} />
    </mesh>
  );
}

function Monkey({ blink }: { blink: React.RefObject<THREE.Group | null> }) {
  const fur = "#9c8a76";
  const face = "#f0a29a";
  return (
    <>
      <Ball p={[0, 0, -0.05]} s={[0.46, 0.3, 0.38]} c={fur} />
      <Ball p={[0, 0.34, 0]} s={0.3} c={fur} />
      <Ball p={[0, 0.32, 0.17]} s={[0.21, 0.2, 0.15]} c={face} />
      <Ball p={[0, 0.25, 0.3]} s={[0.08, 0.05, 0.04]} c="#e08c84" />
      {[-0.29, 0.29].map((x) => (
        <Ball key={x} p={[x, 0.34, 0.02]} s={[0.05, 0.075, 0.05]} c={face} />
      ))}
      <Eyes x={0.075} y={0.37} z={0.3} blink={blink} />
      <Cheeks x={0.12} y={0.29} z={0.3} />
      <Towel y={0.63} tilt={0.12} />
    </>
  );
}

function Capybara({ blink }: { blink: React.RefObject<THREE.Group | null> }) {
  const fur = "#a0714a";
  return (
    <>
      <Ball p={[0, 0, -0.3]} s={[0.42, 0.26, 0.55]} c={fur} />
      <Ball p={[0, 0.26, 0.04]} s={[0.27, 0.25, 0.4]} c={fur} />
      <Ball p={[0, 0.2, 0.36]} s={[0.19, 0.15, 0.1]} c="#6e4a2d" />
      {[-0.05, 0.05].map((x) => (
        <Ball key={x} p={[x, 0.26, 0.45]} s={[0.018, 0.012, 0.01]} c="#1a1512" />
      ))}
      {[-0.17, 0.17].map((x) => (
        <Ball key={x} p={[x, 0.47, -0.14]} s={[0.05, 0.05, 0.03]} c="#6e4a2d" />
      ))}
      <Eyes x={0.19} y={0.37} z={0.27} r={0.032} blink={blink} />
      <Cheeks x={0.17} y={0.24} z={0.3} />
      {/* 頭に柚子、まわりにも柚子を浮かべる */}
      <Ball p={[0, 0.58, -0.04]} s={0.1} c="#f3c419" />
      <mesh position={[0.03, 0.69, -0.04]} rotation-z={-0.6} scale={[0.07, 0.015, 0.035]} material={mat("#4f8a3a")}>
        <sphereGeometry args={[1, 12, 8]} />
      </mesh>
      {(
        [
          [-0.55, 0.3],
          [0.5, 0.45],
          [0.62, -0.2],
          [-0.4, -0.55],
        ] as const
      ).map(([x, z], i) => (
        <Ball key={i} p={[x, 0.02 - Math.sin(i) * 0.02, z]} s={0.09} c="#f3c419" />
      ))}
    </>
  );
}

function Rabbit({ blink }: { blink: React.RefObject<THREE.Group | null> }) {
  const fur = "#f5f1ea";
  return (
    <>
      <Ball p={[0, 0, -0.04]} s={[0.36, 0.24, 0.32]} c={fur} />
      <Ball p={[0, 0.29, 0]} s={[0.27, 0.25, 0.25]} c={fur} />
      {[-1, 1].map((d) => (
        <group key={d} position={[d * 0.1, 0.5, -0.04]} rotation-z={-d * 0.22}>
          <Ball p={[0, 0.2, 0]} s={[0.075, 0.24, 0.05]} c={fur} />
          <Ball p={[0, 0.2, 0.03]} s={[0.04, 0.18, 0.025]} c="#f6b8bd" />
        </group>
      ))}
      <Ball p={[0, 0.26, 0.24]} s={[0.035, 0.025, 0.02]} c="#f08c98" />
      <Eyes x={0.1} y={0.32} z={0.21} r={0.038} blink={blink} />
      <Cheeks x={0.14} y={0.24} z={0.2} />
    </>
  );
}

function Tanuki({ blink }: { blink: React.RefObject<THREE.Group | null> }) {
  const fur = "#8d6b4b";
  const dark = "#3a2b21";
  return (
    <>
      <Ball p={[0, 0, -0.05]} s={[0.46, 0.3, 0.4]} c={fur} />
      <Ball p={[0, 0.33, 0]} s={[0.32, 0.28, 0.28]} c={fur} />
      {[-1, 1].map((d) => (
        <Ball key={d} p={[d * 0.12, 0.35, 0.21]} s={[0.1, 0.075, 0.06]} r={[0, 0, d * 0.4]} c={dark} />
      ))}
      <Ball p={[0, 0.25, 0.22]} s={[0.15, 0.1, 0.1]} c="#eadfcb" />
      <Ball p={[0, 0.28, 0.31]} s={[0.04, 0.03, 0.025]} c="#1a1512" />
      {[-0.2, 0.2].map((x) => (
        <Ball key={x} p={[x, 0.55, -0.02]} s={[0.07, 0.07, 0.04]} c={dark} />
      ))}
      <Eyes x={0.12} y={0.36} z={0.26} r={0.028} blink={blink} />
      <Towel y={0.63} tilt={-0.15} />
      {/* お盆にとっくりとおちょこ */}
      <group position={[0.62, 0.02, 0.25]} rotation-y={-0.4}>
        <mesh material={mat("#6b4526")}>
          <boxGeometry args={[0.42, 0.04, 0.3]} />
        </mesh>
        <mesh position={[-0.07, 0.12, 0]} material={mat("#f2ede2")}>
          <cylinderGeometry args={[0.035, 0.07, 0.22, 16]} />
        </mesh>
        <mesh position={[0.1, 0.045, 0.05]} material={mat("#f2ede2")}>
          <cylinderGeometry args={[0.04, 0.03, 0.05, 16]} />
        </mesh>
      </group>
    </>
  );
}

export default function Animals() {
  // 光は奥（太陽側）から当たって顔が影になるので、自分の色で少し光らせる。夜は灯籠の明かりに任せて控えめに
  useFrame(() => {
    const k = THREE.MathUtils.lerp(0.42, 0.16, THREE.MathUtils.clamp(yumoriState.time - 2, 0, 1));
    mats.forEach((m) => (m.emissiveIntensity = k));
  });
  return (
    <>
      <Bather at={0.25} pos={[-1.5, -1.0]} rotY={0.3} scale={1.35} seed={0.1}>
        {(b) => <Monkey blink={b} />}
      </Bather>
      <Bather at={1.0} pos={[1.2, 0.1]} rotY={-0.35} scale={1.3} seed={0.4}>
        {(b) => <Capybara blink={b} />}
      </Bather>
      <Bather at={1.85} pos={[-0.1, -2.0]} rotY={0.05} scale={1.3} seed={0.7}>
        {(b) => <Rabbit blink={b} />}
      </Bather>
      <Bather at={2.65} pos={[2.5, -1.8]} rotY={-0.3} scale={1.35} seed={0.9}>
        {(b) => <Tanuki blink={b} />}
      </Bather>
    </>
  );
}
