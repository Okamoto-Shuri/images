"use client";

import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Line, Stars } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { DESTINATIONS, EARTH, nebulaState } from "./state";

const COUNT = 40000;
const BRANCHES = 4;
const RADIUS = 5;

// 銀河と、その上の星（行き先）と航路は同じグループに入れて一緒に回す。ワープ中のカメラはこのグループの座標から航路を読む
const galaxyRef: { current: THREE.Group | null } = { current: null };

function makeSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.5)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function Galaxy({ sprite }: { sprite: THREE.Texture }) {
  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const col = new Float32Array(COUNT * 3);
    const inside = new THREE.Color("#ffb3e6");
    const outside = new THREE.Color("#5b3dff");
    const c = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      const r = Math.pow(Math.random(), 1.6) * RADIUS;
      const branch = ((i % BRANCHES) / BRANCHES) * Math.PI * 2;
      const spin = r * 1.1;
      const rand = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.35 * (r + 0.3);
      pos[i * 3] = Math.cos(branch + spin) * r + rand();
      pos[i * 3 + 1] = rand() * 0.5;
      pos[i * 3 + 2] = Math.sin(branch + spin) * r + rand();
      c.copy(inside).lerp(outside, r / RADIUS);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    return [pos, col];
  }, []);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial map={sprite} transparent size={0.05} sizeAttenuation vertexColors depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

// 3D に刷る文字は 2D Canvas で描いて貼る（日本語も出せる）
function makeLabel(jp: string, en: string, hue: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "bold 44px 'Noto Sans JP', sans-serif";
  g.fillStyle = "#ffffff";
  g.shadowColor = hue;
  g.shadowBlur = 18;
  g.fillText(jp, 8, 56);
  g.shadowBlur = 0;
  g.font = "500 24px monospace";
  g.fillStyle = hue;
  g.fillText(en, 10, 98);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Marker({ index, sprite, selected, onToggle }: { index: number; sprite: THREE.Texture; selected: number; onToggle: (i: number) => void }) {
  const d = DESTINATIONS[index];
  const glow = useRef<THREE.Sprite>(null!);
  const label = useRef<THREE.Sprite>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const tex = useMemo(() => makeLabel(d.jp, d.en, d.hue), [d]);
  const hovered = useRef(false);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const chart = nebulaState.chart;
    const on = selected >= 0;
    const s = 0.35 + Math.sin(t * 2 + index) * 0.05 + (hovered.current ? 0.2 : 0) + (on ? 0.15 : 0);
    glow.current.scale.setScalar(THREE.MathUtils.damp(glow.current.scale.x, s * (0.5 + chart), 8, dt));
    const lm = label.current.material as THREE.SpriteMaterial;
    lm.opacity = THREE.MathUtils.damp(lm.opacity, chart > 0.5 || hovered.current ? 1 : 0, 6, dt);
    ring.current.rotation.z += dt * 1.5;
    ring.current.scale.setScalar(THREE.MathUtils.damp(ring.current.scale.x, on ? 1 : 0.001, 10, dt));
    // ラベルと輪はいつもカメラへ向ける
    ring.current.quaternion.copy(state.camera.quaternion);
  });

  return (
    <group position={d.pos}>
      <sprite ref={glow} scale={0.4}>
        <spriteMaterial map={sprite} color={d.hue} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh ref={ring} scale={0.001}>
        <ringGeometry args={[0.24, 0.27, 48]} />
        <meshBasicMaterial color={d.hue} toneMapped={false} transparent />
      </mesh>
      <sprite ref={label} position={[1.45, 0.05, 0]} scale={[2.6, 0.65, 1]}>
        <spriteMaterial map={tex} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </sprite>
      {/* 当たり判定用の見えない球。点が小さくてもクリックしやすいよう大きめにとる */}
      <mesh
        visible={false}
        onPointerOver={(e) => {
          if (nebulaState.chart < 0.5) return;
          e.stopPropagation();
          hovered.current = true;
          nebulaState.hover = index;
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          hovered.current = false;
          if (nebulaState.hover === index) nebulaState.hover = -1;
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          if (nebulaState.chart < 0.5 || nebulaState.warp > 0) return;
          e.stopPropagation();
          onToggle(index);
        }}
      >
        <sphereGeometry args={[0.45, 12, 12]} />
      </mesh>
    </group>
  );
}

function Earth({ sprite }: { sprite: THREE.Texture }) {
  const ref = useRef<THREE.Sprite>(null!);
  useFrame((state) => ref.current.scale.setScalar(0.28 + Math.sin(state.clock.elapsedTime * 3) * 0.04 + nebulaState.chart * 0.15));
  return (
    <sprite ref={ref} position={EARTH}>
      <spriteMaterial map={sprite} color="#9fe3ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** 地球から選んだ順に星をたどる曲線。区間ごとに中点を持ち上げて弧にする */
export function routeCurve(route: number[]) {
  const pts: THREE.Vector3[] = [new THREE.Vector3(...EARTH)];
  route.forEach((i) => {
    const a = pts[pts.length - 1];
    const b = new THREE.Vector3(...DESTINATIONS[i].pos);
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 0.4 + a.distanceTo(b) * 0.12;
    pts.push(mid, b);
  });
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
}

function Route({ route }: { route: number[] }) {
  const line = useRef<ComponentRef<typeof Line>>(null);
  const points = useMemo(() => (route.length ? routeCurve(route).getPoints(route.length * 60) : null), [route]);
  useFrame((_, dt) => {
    if (line.current) line.current.material.dashOffset -= dt * 0.8;
  });
  if (!points) return null;
  return <Line ref={line} points={points} color="#ffe6ff" lineWidth={2.2} dashed dashSize={0.18} gapSize={0.1} transparent opacity={0.95} toneMapped={false} />;
}

function Spinner({ route, onToggle, sprite }: { route: number[]; onToggle: (i: number) => void; sprite: THREE.Texture }) {
  const group = useRef<THREE.Group>(null!);
  useEffect(() => {
    galaxyRef.current = group.current;
    return () => {
      galaxyRef.current = null;
    };
  }, []);
  useFrame((_, dt) => {
    // 星図を見ているあいだとワープ中はほぼ止め、クリックしやすくする
    const calm = Math.max(nebulaState.chart, nebulaState.warp > 0 ? 1 : 0);
    group.current.rotation.y += dt * (0.05 + Math.abs(scrollState.velocity) * 0.004) * (1 - calm * 0.94);
  });
  return (
    <group ref={group}>
      <Galaxy sprite={sprite} />
      <Earth sprite={sprite} />
      {DESTINATIONS.map((d, i) => (
        <Marker key={d.en} index={i} sprite={sprite} selected={route.indexOf(i)} onToggle={onToggle} />
      ))}
      <Route route={route} />
    </group>
  );
}

// ワープ中にカメラのまわりを後ろへ流れる光の筋
function Streaks() {
  const ref = useRef<THREE.LineSegments>(null!);
  const N = 500;
  const pos = useMemo(() => {
    const a = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 3;
      const z = -Math.random() * 30;
      a.set([Math.cos(ang) * r, Math.sin(ang) * r, z, Math.cos(ang) * r, Math.sin(ang) * r, z - 1.5], i * 6);
    }
    return a;
  }, []);
  useFrame((state, dt) => {
    const w = nebulaState.warp;
    const on = w > 0 && w < 1;
    const mat = ref.current.material as THREE.LineBasicMaterial;
    mat.opacity = THREE.MathUtils.damp(mat.opacity, on ? Math.sin(w * Math.PI) : 0, 6, dt);
    ref.current.visible = mat.opacity > 0.01;
    ref.current.position.copy(state.camera.position);
    ref.current.quaternion.copy(state.camera.quaternion);
    const arr = ref.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < N; i++) {
      let z = arr[i * 6 + 2] + dt * 40;
      if (z > 1) z -= 30;
      arr[i * 6 + 2] = z;
      arr[i * 6 + 5] = z - 1.5;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <lineSegments ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#d9c8ff" transparent opacity={0} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
}

function CameraRig({ route }: { route: number[] }) {
  const v = useMemo(
    () => ({
      look: new THREE.Vector3(),
      lookTarget: new THREE.Vector3(),
      from: new THREE.Vector3(0, 5.5, 8),
      mid: new THREE.Vector3(6, 1.2, 3),
      to: new THREE.Vector3(0.6, 0.9, 2.6),
      chartPos: new THREE.Vector3(-1.6, 11, 6.8),
      chartLook: new THREE.Vector3(-2.4, 0, -0.9),
      target: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
    }),
    []
  );
  const curve = useMemo(() => (route.length ? routeCurve(route) : null), [route]);

  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const w = nebulaState.warp;

    if (w > 0 && curve && galaxyRef.current) {
      // ワープ：航路の上を少し先を見ながら進む
      const m = galaxyRef.current.matrixWorld;
      curve.getPointAt(Math.min(w, 0.995), v.a).applyMatrix4(m);
      curve.getPointAt(Math.min(w + 0.02, 1), v.b).applyMatrix4(m);
      v.a.y += 0.12;
      const k = w < 0.06 ? 1 - Math.pow(0.0001, dt) : 1;
      cam.position.lerp(v.a, k);
      v.look.lerp(v.b, k);
      cam.lookAt(v.look);
      cam.fov = THREE.MathUtils.damp(cam.fov, 55 + Math.sin(w * Math.PI) * 45, 6, dt);
      cam.updateProjectionMatrix();
      return;
    }

    const p = scrollState.progress;
    // 上空 → 腕の脇 → 中心核 の順に2区間で補間する。星図の節では真上からの視点に寄せる
    if (p < 0.5) v.target.lerpVectors(v.from, v.mid, THREE.MathUtils.smoothstep(p, 0, 0.5));
    else v.target.lerpVectors(v.mid, v.to, THREE.MathUtils.smoothstep(p, 0.5, 1));
    const chart = THREE.MathUtils.smootherstep(nebulaState.chart, 0, 1);
    v.target.lerp(v.chartPos, chart);
    v.lookTarget.set(0, 0, 0).lerp(v.chartLook, chart);
    v.target.x += state.pointer.x * 0.4 * (1 - chart * 0.7);
    v.target.y += state.pointer.y * 0.3 * (1 - chart * 0.7);
    cam.position.lerp(v.target, 1 - Math.pow(0.01, dt));
    v.look.lerp(v.lookTarget, 1 - Math.pow(0.01, dt));
    cam.lookAt(v.look);
    cam.fov = THREE.MathUtils.damp(cam.fov, 55, 4, dt);
    cam.updateProjectionMatrix();
  });
  return null;
}

export default function Scene({ route, onToggle }: { route: number[]; onToggle: (i: number) => void }) {
  const [sprite] = useState(makeSprite);
  return (
    <FixedCanvas camera={{ position: [0, 5.5, 8], fov: 55 }}>
      <color attach="background" args={["#05020f"]} />
      <Spinner route={route} onToggle={onToggle} sprite={sprite} />
      <Stars radius={60} depth={40} count={4000} factor={3} fade speed={0.6} />
      <Streaks />
      <CameraRig route={route} />
      <EffectComposer>
        <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.6} />
        <Vignette darkness={0.8} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
