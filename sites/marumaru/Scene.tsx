"use client";

import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";
import { P, clayState, type Member } from "./data";

// 粘土のジオラマ。表面の細かなでこぼこは、ノイズから作った法線マップ1枚を全部の素材で使いまわす

function useClayNormal() {
  return useMemo(() => {
    const N = 256;
    const h = new Float32Array(N * N);
    // 大小のでこぼこを重ねる（指で押したようなくぼみも少し）
    for (let o = 0; o < 3; o++) {
      const cells = 6 * 2 ** o;
      const g = Array.from({ length: (cells + 1) ** 2 }, () => Math.random());
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const fx = (x / N) * cells;
          const fy = (y / N) * cells;
          const ix = Math.floor(fx);
          const iy = Math.floor(fy);
          const tx = fx - ix;
          const ty = fy - iy;
          const s = (i: number, j: number) => g[((j % cells) * (cells + 1) + (i % cells)) % g.length];
          const a = s(ix, iy) * (1 - tx) + s(ix + 1, iy) * tx;
          const b = s(ix, iy + 1) * (1 - tx) + s(ix + 1, iy + 1) * tx;
          h[y * N + x] += (a * (1 - ty) + b * ty) / 2 ** o;
        }
    }
    const data = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)];
        const dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
        const v = new THREE.Vector3(-dx * 4, -dy * 4, 1).normalize();
        const i = (y * N + x) * 4;
        data[i] = (v.x * 0.5 + 0.5) * 255;
        data[i + 1] = (v.y * 0.5 + 0.5) * 255;
        data[i + 2] = (v.z * 0.5 + 0.5) * 255;
        data[i + 3] = 255;
      }
    const t = new THREE.DataTexture(data, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.needsUpdate = true;
    return t;
  }, []);
}

function useClay() {
  const normal = useClayNormal();
  return useMemo(() => {
    const cache = new Map<string, THREE.MeshStandardMaterial>();
    return (c: string) => {
      if (!cache.has(c)) cache.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0, normalMap: normal, normalScale: new THREE.Vector2(0.45, 0.45) }));
      return cache.get(c)!;
    };
  }, [normal]);
}

/**
 * 出たり消えたりする粘土の部品。出るときはぽよんと膨らみ、押すとつぶれて戻る。
 * show は毎フレーム呼ばれ、いまの段階（clayState.stage）で見えるかを返す
 */
function Squishy({ show, children, position, rotation, scale = 1 }: { show: (s: number) => boolean; children: ReactNode; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const g = useRef<THREE.Group>(null!);
  const st = useRef({ s: 0, v: 0, q: 0, qv: 0 });
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30);
    const k = st.current;
    const target = show(clayState.stage) ? 1 : 0;
    // ばね（少し行きすぎてから戻る）
    k.v += ((target - k.s) * 120 - k.v * 11) * dt;
    k.s += k.v * dt;
    k.qv += (-k.q * 260 - k.qv * 9) * dt;
    k.q += k.qv * dt;
    const s = Math.max(0.0001, k.s) * scale;
    g.current.scale.set(s * (1 + k.q * 0.45), s * (1 - k.q), s * (1 + k.q * 0.45));
    g.current.visible = k.s > 0.01;
  });
  const squish = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    st.current.qv += 7;
  };
  return (
    <group ref={g} position={position} rotation={rotation} onPointerDown={squish} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
      {children}
    </group>
  );
}

type M = (c: string) => THREE.Material;

function Person({ m, c, hair = P.brown, h = 1, gray }: { m: M; c: string; hair?: string; h?: number; gray?: () => boolean }) {
  const hr = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    if (gray) hr.current.material = m(gray() ? "#dcd6cf" : hair);
  });
  return (
    <group scale={h}>
      <mesh position={[0, 0.42, 0]} material={m(c)} castShadow receiveShadow>
        <capsuleGeometry args={[0.22, 0.4, 8, 16]} />
      </mesh>
      <mesh position={[0, 1.02, 0]} material={m(P.peach)} castShadow>
        <sphereGeometry args={[0.24, 24, 18]} />
      </mesh>
      <mesh ref={hr} position={[0, 1.12, -0.04]} material={m(hair)} castShadow>
        <sphereGeometry args={[0.235, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {[-0.08, 0.08].map((x) => (
        <mesh key={x} position={[x, 1.03, 0.22]} material={m(P.ink)}>
          <sphereGeometry args={[0.028, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function Tree({ m, c = P.mint, size = 1 }: { m: M; c?: string; size?: number }) {
  return (
    <group scale={size}>
      <mesh position={[0, 0.4, 0]} material={m(P.brown)} castShadow>
        <cylinderGeometry args={[0.12, 0.16, 0.8, 12]} />
      </mesh>
      <mesh position={[0, 1.15, 0]} material={m(c)} castShadow receiveShadow>
        <sphereGeometry args={[0.6, 24, 18]} />
      </mesh>
      <mesh position={[0.3, 1.45, 0.1]} material={m(c)} castShadow>
        <sphereGeometry args={[0.36, 20, 14]} />
      </mesh>
    </group>
  );
}

function House({ m }: { m: M }) {
  const roof = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.2, 0);
    s.lineTo(0, 0.9);
    s.lineTo(1.2, 0);
    s.lineTo(-1.2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 6 });
    g.translate(0, 0, -0.8);
    return g;
  }, []);
  return (
    <group>
      <RoundedBox args={[2, 1.4, 1.5]} radius={0.22} smoothness={6} position={[0, 0.7, 0]} material={m(P.white)} castShadow receiveShadow />
      <mesh geometry={roof} position={[0, 1.4, 0]} material={m(P.coral)} castShadow />
      <RoundedBox args={[0.46, 0.8, 0.12]} radius={0.08} position={[0.4, 0.42, 0.76]} material={m(P.brown)} />
      <RoundedBox args={[0.46, 0.4, 0.1]} radius={0.08} position={[-0.45, 0.8, 0.76]} material={m(P.sky)} />
      <mesh position={[0.8, 2, -0.3]} material={m(P.brown)} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 0.6, 12]} />
      </mesh>
    </group>
  );
}

function Scene3D({ family }: { family: Member[] }) {
  const m = useClay();
  const island = useRef<THREE.Group>(null!);
  const heart = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.3);
    s.bezierCurveTo(-0.6, 0.1, -0.35, 0.55, 0, 0.3);
    s.bezierCurveTo(0.35, 0.55, 0.6, 0.1, 0, -0.3);
    return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 5 });
  }, []);
  const at = (a: number, b = 99) => (s: number) => s >= a - 0.5 && s < b - 0.5;
  const old = () => clayState.stage >= 4.5;

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    island.current.position.y = Math.sin(t * 0.8) * 0.08;
    island.current.rotation.y = THREE.MathUtils.damp(island.current.rotation.y, -0.35 + clayState.stage * 0.14 + s.pointer.x * 0.12 + (clayState.family > 0.5 ? 0.5 : 0), 2, dt);
    const cam = s.camera;
    const fam = clayState.family;
    cam.position.lerp(new THREE.Vector3(fam * 1.2, 9.5 - fam * 3.6, 14.5 - fam * 4.2), 1 - Math.exp(-dt * 2));
    cam.lookAt(fam * 1.6, 0.3, fam * 3);
  });

  return (
    <group ref={island} position={[1.4, 0, 0]}>
      {/* 島 */}
      <mesh position={[0, -0.35, 0]} material={m(P.grass)} receiveShadow castShadow>
        <cylinderGeometry args={[5.4, 5.2, 0.6, 64]} />
      </mesh>
      <mesh position={[0, -1.2, 0]} material={m(P.soil)} castShadow>
        <cylinderGeometry args={[5.1, 2.4, 1.4, 48]} />
      </mesh>
      <mesh position={[0, -2.1, 0]} material={m(P.soil)}>
        <sphereGeometry args={[2.3, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      </mesh>
      {/* 小道と池 */}
      <mesh position={[0.6, 0.02, 1.6]} rotation-x={-Math.PI / 2} material={m(P.cream)} receiveShadow>
        <circleGeometry args={[1.5, 40]} />
      </mesh>
      <mesh position={[-3.2, 0.03, 2]} rotation-x={-Math.PI / 2} scale={[1.3, 0.8, 1]} material={m(P.sky)}>
        <circleGeometry args={[0.8, 32]} />
      </mesh>

      {/* ずっとある木 */}
      <Squishy show={() => true} position={[-3.6, 0, -2.4]}>
        <Tree m={m} size={1.1} />
      </Squishy>
      <Squishy show={() => true} position={[3.6, 0, 1.8]}>
        <Tree m={m} c={P.grass} size={0.8} />
      </Squishy>
      <Squishy show={at(5)} position={[0.2, 0, -3.4]}>
        <Tree m={m} c={P.pink} size={1.6} />
      </Squishy>

      {/* 住まい：アパート → 家 */}
      <Squishy show={at(0, 3)} position={[-1.4, 0, -1]}>
        <RoundedBox args={[1.4, 2.4, 1.3]} radius={0.2} smoothness={6} position={[0, 1.2, 0]} material={m(P.lavender)} castShadow receiveShadow />
        {[0.5, 1.3, 2].map((y) =>
          [-0.32, 0.32].map((x) => <RoundedBox key={`${x}${y}`} args={[0.34, 0.34, 0.1]} radius={0.06} position={[x, y, 0.66]} material={m(P.butter)} />),
        )}
      </Squishy>
      <Squishy show={at(3)} position={[-1.4, 0, -1]}>
        <House m={m} />
      </Squishy>

      {/* 人 */}
      <Squishy show={() => true} position={[0.1, 0, 1.1]}>
        <Person m={m} c={P.sky} gray={old} />
      </Squishy>
      <Squishy show={at(1)} position={[0.85, 0, 1.2]}>
        <Person m={m} c={P.pink} hair={P.ink} gray={old} />
      </Squishy>
      <Squishy show={at(1, 2)} position={[0.5, 2, 1.2]}>
        <mesh geometry={heart} material={m(P.coral)} castShadow />
      </Squishy>
      <Squishy show={at(2, 5)} position={[0.5, 0, 1.9]}>
        <Person m={m} c={P.butter} h={0.55} />
      </Squishy>
      <Squishy show={at(2, 4)} position={[1.7, 0, 1.9]}>
        <RoundedBox args={[0.6, 0.4, 0.4]} radius={0.12} position={[0, 0.5, 0]} material={m(P.mint)} castShadow />
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.16, 0.2]} rotation-z={Math.PI / 2} material={m(P.ink)}>
            <torusGeometry args={[0.12, 0.05, 10, 20]} />
          </mesh>
        ))}
      </Squishy>
      <Squishy show={at(3)} position={[-3.4, 0, 0.6]} rotation={[0, 0.6, 0]}>
        <RoundedBox args={[1.5, 0.5, 0.8]} radius={0.2} position={[0, 0.45, 0]} material={m(P.butter)} castShadow receiveShadow />
        <RoundedBox args={[0.9, 0.4, 0.7]} radius={0.18} position={[-0.1, 0.85, 0]} material={m(P.sky)} castShadow />
        {[-0.5, 0.5].map((x) => (
          <mesh key={x} position={[x, 0.2, 0.41]} material={m(P.ink)}>
            <cylinderGeometry args={[0.18, 0.18, 0.1, 16]} />
          </mesh>
        ))}
      </Squishy>

      {/* 病院 */}
      <Squishy show={at(4, 5)} position={[2.8, 0, -1.8]}>
        <RoundedBox args={[1.8, 1.8, 1.4]} radius={0.22} smoothness={6} position={[0, 0.9, 0]} material={m(P.white)} castShadow receiveShadow />
        <RoundedBox args={[0.5, 0.16, 0.1]} radius={0.05} position={[0, 1.4, 0.72]} material={m(P.mint)} />
        <RoundedBox args={[0.16, 0.5, 0.1]} radius={0.05} position={[0, 1.4, 0.72]} material={m(P.mint)} />
        <RoundedBox args={[0.6, 0.7, 0.1]} radius={0.08} position={[0, 0.36, 0.72]} material={m(P.sky)} />
      </Squishy>

      {/* 老後のベンチ */}
      <Squishy show={at(5)} position={[0.5, 0, 0.5]}>
        <RoundedBox args={[1.8, 0.14, 0.5]} radius={0.06} position={[0, 0.45, 0]} material={m(P.brown)} castShadow />
        <RoundedBox args={[1.8, 0.4, 0.1]} radius={0.05} position={[0, 0.75, -0.22]} material={m(P.brown)} castShadow />
      </Squishy>

      {/* 家族をつくる：広場に並ぶ */}
      {family.map((f, i) => (
        <Squishy key={i} show={() => clayState.family > 0.5} position={[-0.9 + (i % 4) * 0.75, 0, 3.1 + Math.floor(i / 4) * 0.75]}>
          {f === "pet" ? (
            <group>
              <RoundedBox args={[0.5, 0.3, 0.3]} radius={0.12} position={[0, 0.25, 0]} material={m(P.peach)} castShadow />
              <mesh position={[0.26, 0.42, 0]} material={m(P.peach)} castShadow>
                <sphereGeometry args={[0.16, 16, 12]} />
              </mesh>
              {[0.08, -0.08].map((z) => (
                <mesh key={z} position={[0.3, 0.58, z]} material={m(P.brown)}>
                  <coneGeometry args={[0.05, 0.12, 8]} />
                </mesh>
              ))}
            </group>
          ) : (
            <Person m={m} c={[P.sky, P.pink, P.butter, P.lavender, P.mint][i % 5]} h={f === "kid" ? 0.55 : 0.85} hair={i % 2 ? P.ink : P.brown} />
          )}
        </Squishy>
      ))}

      {/* 雲 */}
      {[
        [-5, 3.5, -3, 1],
        [4.5, 4.2, -2, 0.8],
        [-2.5, 4.6, 3, 0.7],
      ].map(([x, y, z, s], i) => (
        <Squishy key={i} show={() => true} position={[x, y, z]} scale={s}>
          {[
            [0, 0, 0, 0.6],
            [0.55, -0.1, 0.1, 0.45],
            [-0.55, -0.12, 0, 0.42],
          ].map(([a, b, c, r], j) => (
            <mesh key={j} position={[a, b, c]} material={m(P.white)}>
              <sphereGeometry args={[r, 20, 16]} />
            </mesh>
          ))}
        </Squishy>
      ))}
    </group>
  );
}

export default function Scene({ family, compact }: { family: Member[]; compact: boolean }) {
  return (
    <FixedCanvas shadows="variance" camera={{ position: [0, 9.5, 14.5], fov: compact ? 46 : 34 }}>
      <color attach="background" args={[P.cream]} />
      <hemisphereLight args={["#fff6ea", "#d9c4b0", 1.1]} />
      <directionalLight position={[-6, 10, 6]} intensity={2.2} color="#fff2e0" castShadow shadow-mapSize={[2048, 2048]} shadow-radius={10} shadow-blurSamples={16} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-bias={-0.0005} />
      <group position={compact ? [-1.4, -0.8, 0] : [0, 0, 0]}>
        <Scene3D family={family} />
      </group>
    </FixedCanvas>
  );
}
