"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { paint, type Design } from "./pattern";
import { someState } from "./state";

// 手ぬぐい（約34×90cm）を、点と点をつなぐばねの格子として計算する（ベルレ積分）
const COLS = 26;
const ROWS = 62;
const W = 1.3;
const H = 3.3;
const TOP = 1.55;
const N = COLS * ROWS;

type Link = [number, number, number];

function useCloth() {
  return useMemo(() => {
    const pos = new Float32Array(N * 3);
    const prev = new Float32Array(N * 3);
    const pinned = new Uint8Array(N);
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const k = j * COLS + i;
        pos[k * 3] = -W / 2 + (i / (COLS - 1)) * W;
        pos[k * 3 + 1] = TOP - (j / (ROWS - 1)) * H;
        pos[k * 3 + 2] = (Math.random() - 0.5) * 0.002;
        if (j === 0) pinned[k] = 1;
      }
    prev.set(pos);
    const links: Link[] = [];
    const rest = (a: number, b: number) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
    const add = (a: number, b: number) => links.push([a, b, rest(a, b)]);
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const k = j * COLS + i;
        if (i < COLS - 1) add(k, k + 1);
        if (j < ROWS - 1) add(k, k + COLS);
        // 斜めのばね（形が崩れすぎないように）と、1つ飛ばしのばね（折れ曲がりにくさ）
        if (i < COLS - 1 && j < ROWS - 1) (add(k, k + COLS + 1), add(k + 1, k + COLS));
        if (i < COLS - 2) add(k, k + 2);
        if (j < ROWS - 2) add(k, k + COLS * 2);
      }
    return { pos, prev, pinned, links };
  }, []);
}

const grab = { index: -1, plane: new THREE.Plane(), hit: new THREE.Vector3() };

function Cloth({ design }: { design: Design }) {
  const mesh = useRef<THREE.Mesh>(null!);
  const cloth = useCloth();
  const gust = useRef(new THREE.Vector3());
  const lastPointer = useRef(new THREE.Vector2());
  const camera = useThree((s) => s.camera);

  const geo = useMemo(() => new THREE.PlaneGeometry(W, H, COLS - 1, ROWS - 1), []);
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 1950;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [canvas]);

  useEffect(() => {
    paint(canvas, design, 0.75);
    tex.needsUpdate = true;
  }, [canvas, design, tex]);

  useEffect(() => {
    const up = () => {
      grab.index = -1;
      document.body.style.cursor = "";
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if ((e.nativeEvent.target as HTMLElement).closest?.("[data-ui]")) return;
    if (!e.face) return;
    e.stopPropagation();
    // 当たった三角形の3頂点のうち、いちばん近い点をつまむ
    const { pos } = cloth;
    const local = mesh.current.worldToLocal(e.point.clone());
    let best = -1;
    let bd = Infinity;
    [e.face.a, e.face.b, e.face.c].forEach((k) => {
      const d = (pos[k * 3] - local.x) ** 2 + (pos[k * 3 + 1] - local.y) ** 2 + (pos[k * 3 + 2] - local.z) ** 2;
      if (d < bd) ((bd = d), (best = k));
    });
    grab.index = best;
    grab.plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), e.point);
    document.body.style.cursor = "grabbing";
  };

  const wind = useMemo(() => new THREE.Vector3(), []);
  const f = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const { pos, prev, pinned, links } = cloth;
    const t = state.clock.elapsedTime;

    // マウスを動かした分だけ、突風が吹く
    const p = state.pointer;
    const dx = p.x - lastPointer.current.x;
    const dy = p.y - lastPointer.current.y;
    lastPointer.current.copy(p);
    gust.current.x += dx * 18;
    gust.current.z += Math.hypot(dx, dy) * 26;
    gust.current.multiplyScalar(Math.exp(-delta * 1.6));

    const breeze = 0.9 + Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.9) * 0.25;
    wind.set(0.2 * breeze + someState.tilt.x * 4, someState.tilt.y * 1.5, 0.55 * breeze + Math.abs(someState.tilt.x) * 2).add(gust.current);
    someState.wind = wind.length();

    const normal = geo.attributes.normal.array as Float32Array;
    const dt = 1 / 60;
    const steps = delta > 1 / 45 ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      for (let k = 0; k < N; k++) {
        if (pinned[k]) continue;
        const o = k * 3;
        // 風は、布の面に当たる向きの分だけ押す
        f.set(normal[o], normal[o + 1], normal[o + 2]);
        const flutter = 0.75 + 0.25 * Math.sin(t * 4 + k * 0.37);
        f.multiplyScalar(f.dot(wind) * 0.9 * flutter);
        const ax = f.x;
        const ay = f.y - 3.2;
        const az = f.z;
        const x = pos[o];
        const y = pos[o + 1];
        const z = pos[o + 2];
        pos[o] += (x - prev[o]) * 0.985 + ax * dt * dt;
        pos[o + 1] += (y - prev[o + 1]) * 0.985 + ay * dt * dt;
        pos[o + 2] += (z - prev[o + 2]) * 0.985 + az * dt * dt;
        prev[o] = x;
        prev[o + 1] = y;
        prev[o + 2] = z;
      }
      // つまんでいる点は、マウスの位置へ
      if (grab.index >= 0) {
        state.raycaster.setFromCamera(state.pointer, state.camera);
        if (state.raycaster.ray.intersectPlane(grab.plane, grab.hit)) {
          const local = mesh.current.worldToLocal(grab.hit.clone());
          const o = grab.index * 3;
          pos[o] = local.x;
          pos[o + 1] = local.y;
          pos[o + 2] = local.z;
        }
      }
      for (let it = 0; it < 12; it++) {
        for (let l = 0; l < links.length; l++) {
          const [a, b, r] = links[l];
          const ao = a * 3;
          const bo = b * 3;
          const ddx = pos[bo] - pos[ao];
          const ddy = pos[bo + 1] - pos[ao + 1];
          const ddz = pos[bo + 2] - pos[ao + 2];
          const d = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) || 1e-6;
          const diff = (d - r) / d;
          const pa = pinned[a] || a === grab.index;
          const pb = pinned[b] || b === grab.index;
          if (pa && pb) continue;
          const wa = pa ? 0 : pb ? 1 : 0.5;
          const wb = pb ? 0 : pa ? 1 : 0.5;
          pos[ao] += ddx * diff * wa;
          pos[ao + 1] += ddy * diff * wa;
          pos[ao + 2] += ddz * diff * wa;
          pos[bo] -= ddx * diff * wb;
          pos[bo + 1] -= ddy * diff * wb;
          pos[bo + 2] -= ddz * diff * wb;
        }
      }
      // 後ろの壁を突き抜けないように
      for (let k = 0; k < N; k++) if (pos[k * 3 + 2] < -0.75) pos[k * 3 + 2] = -0.75;
    }
    (geo.attributes.position.array as Float32Array).set(pos);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return (
    <mesh
      ref={mesh}
      geometry={geo}
      castShadow
      receiveShadow
      onPointerDown={onDown}
      onPointerOver={() => (document.body.style.cursor = "grab")}
      onPointerOut={() => grab.index < 0 && (document.body.style.cursor = "")}
    >
      <meshPhysicalMaterial map={tex} side={THREE.DoubleSide} roughness={0.88} sheen={0.7} sheenRoughness={0.7} sheenColor="#ffffff" />
    </mesh>
  );
}

/** 竹の竿。節を少し太くする */
function Pole() {
  return (
    <group position={[0, TOP + 0.03, 0]}>
      <mesh rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.035, 0.035, W + 0.9, 20]} />
        <meshStandardMaterial color="#b89a5a" roughness={0.45} />
      </mesh>
      {[-0.55, -0.1, 0.35, 0.8].map((x) => (
        <mesh key={x} position-x={x} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.04, 0.04, 0.025, 20]} />
          <meshStandardMaterial color="#a0824a" roughness={0.5} />
        </mesh>
      ))}
      {/* 吊るし紐 */}
      {[-(W + 0.7) / 2, (W + 0.7) / 2].map((x) => (
        <mesh key={x} position={[x, 0.6, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 1.2, 6]} />
          <meshStandardMaterial color="#4a3a28" />
        </mesh>
      ))}
    </group>
  );
}

export default function Scene({ design, offset }: { design: Design; offset: number }) {
  return (
    <FixedCanvas shadows="percentage" camera={{ position: [0, 0, 4.9], fov: 42 }} gl={{ antialias: true }}>
      <color attach="background" args={["#e9e1d3"]} />
      <hemisphereLight args={["#fff7ea", "#d8cbb4", 1.2]} />
      <directionalLight
        position={[2.2, 3, 4]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-radius={6}
        shadow-bias={-0.0005}
      />
      <group position-x={offset}>
        <Cloth design={design} />
        <Pole />
        {/* 後ろの漆喰の壁。布の影が落ちる */}
        <mesh position-z={-0.8} receiveShadow>
          <planeGeometry args={[14, 9]} />
          <meshStandardMaterial color="#e9e1d3" roughness={1} />
        </mesh>
      </group>
    </FixedCanvas>
  );
}
