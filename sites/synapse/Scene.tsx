"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { synapseState } from "./state";
import { N } from "./Scene.constants";

const TILT_X = [0, 0.5, 0, 0, 0.7];
const TILT_Z = [0, 0, 0, 0.35, 0];
// 線は球の上の近傍でつないでいるので、銀河では遠くの点同士を結んで散らかる。薄くする
const LINE_OPACITY = [0.35, 0.35, 0.35, 0.3, 0.1];

function buildShapes() {
  const sphere = new Float32Array(N * 3);
  const knot = new Float32Array(N * 3);
  const wave = new Float32Array(N * 3);
  const helix = new Float32Array(N * 3);
  const galaxy = new Float32Array(N * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    // 球：フィボナッチ格子で均等に配置
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    sphere.set([Math.cos(th) * r * 2.2, y * 2.2, Math.sin(th) * r * 2.2], i * 3);

    // トーラスノット (p=2, q=3)
    const t = (i / N) * Math.PI * 2;
    const tube = ((i * 7) % 12) / 12 * Math.PI * 2;
    const R = 1.6 + 0.6 * Math.cos(3 * t);
    const cx = R * Math.cos(2 * t);
    const cy = R * Math.sin(2 * t);
    const cz = 0.6 * Math.sin(3 * t);
    knot.set([cx + Math.cos(tube) * 0.25, cy + Math.sin(tube) * 0.25, cz + Math.sin(tube) * 0.25], i * 3);

    // 波打つ平面
    const gx = (i % 55) / 54 - 0.5;
    const gz = Math.floor(i / 55) / (N / 55) - 0.5;
    wave.set([gx * 7, Math.sin(gx * 9) * Math.cos(gz * 7) * 0.6, gz * 5], i * 3);

    // 縦に伸びる二重らせん：7割を2本の鎖に、残りを鎖をつなぐ横木に置く
    const u = (i * 0.618034) % 1;
    if (i % 10 < 7) {
      const ang = u * Math.PI * 6 + (i % 2 ? Math.PI : 0);
      helix.set([Math.cos(ang) * 1.1, (u - 0.5) * 6.5, Math.sin(ang) * 1.1], i * 3);
    } else {
      const ru = Math.round(u * 36) / 36;
      const ang = ru * Math.PI * 6;
      const w = (((i * 13) % 17) / 16) * 2 - 1;
      helix.set([Math.cos(ang) * 1.1 * w, (ru - 0.5) * 6.5, Math.sin(ang) * 1.1 * w], i * 3);
    }

    // 渦巻銀河：3本の腕。中心ほど密に、外側ほど腕がばらける
    const rr = Math.pow((i * 0.381966) % 1, 0.7) * 3.2 + 0.08;
    const spread = ((((i * 29) % 31) / 30) - 0.5) * (0.15 + rr * 0.12);
    const ga = (i % 3) * ((Math.PI * 2) / 3) + rr * 1.5 + spread;
    const gy = ((((i * 17) % 23) / 22) - 0.5) * 0.35 * Math.exp(-rr * 0.6);
    galaxy.set([Math.cos(ga) * rr, gy, Math.sin(ga) * rr], i * 3);
  }
  return [sphere, knot, wave, helix, galaxy];
}

function Network() {
  const group = useRef<THREE.Group>(null!);
  const pointsGeo = useRef<THREE.BufferGeometry>(null!);
  const linesGeo = useRef<THREE.BufferGeometry>(null!);
  const linesMat = useRef<THREE.LineBasicMaterial>(null!);
  const smooth = useRef(0);
  const morph = useRef(0);
  const textMix = useRef(0);

  const { shapes, positions, colors, pairs, linePositions } = useMemo(() => {
    const shapes = buildShapes();
    const positions = new Float32Array(shapes[0]);
    const colors = new Float32Array(N * 3);
    const a = new THREE.Color("#3b82f6");
    const b = new THREE.Color("#c084fc");
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      c.copy(a).lerp(b, i / N);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    // 球の上で近い点同士をつなぐ。変形しても同じ組み合わせのまま線が伸び縮みする
    const pairs: number[] = [];
    const s = shapes[0];
    for (let i = 0; i < N; i += 2) {
      let best = -1;
      let bestD = Infinity;
      for (let j = 0; j < N; j++) {
        if (j === i) continue;
        const d = (s[i * 3] - s[j * 3]) ** 2 + (s[i * 3 + 1] - s[j * 3 + 1]) ** 2 + (s[i * 3 + 2] - s[j * 3 + 2]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      pairs.push(i, best);
    }
    return { shapes, positions, colors, pairs, linePositions: new Float32Array(pairs.length * 3) };
  }, []);

  useFrame((state, dt) => {
    smooth.current = THREE.MathUtils.damp(smooth.current, scrollState.progress, 3, dt);
    morph.current = THREE.MathUtils.damp(morph.current, synapseState.morph, 3, dt);
    // 5つの形（球→ノット→波→らせん→銀河）は、Site 側が各セクションの位置から計算した 0〜4 の値で切り替える
    const last = shapes.length - 1;
    const f = THREE.MathUtils.clamp(morph.current, 0, last);
    const k = Math.min(Math.floor(f), last - 1);
    const t = THREE.MathUtils.smootherstep(f - k, 0, 1);
    const A = shapes[k];
    const B = shapes[k + 1];
    const time = state.clock.elapsedTime;
    // 言葉が入力されていれば、その形へ寄せる。点ごとに少し遅らせて、ほどけながら集まるように見せる
    textMix.current = THREE.MathUtils.damp(textMix.current, synapseState.text ? synapseState.textOn : 0, 2.2, dt);
    const T = synapseState.text;
    const tm = textMix.current;
    for (let i = 0; i < N * 3; i++) {
      let v = A[i] + (B[i] - A[i]) * t + Math.sin(time * 1.5 + i) * 0.01;
      if (T && tm > 0.001) {
        const lag = THREE.MathUtils.clamp(tm * 1.6 - ((i * 0.37) % 1) * 0.6, 0, 1);
        v += (T[i] - v) * THREE.MathUtils.smootherstep(lag, 0, 1);
      }
      positions[i] = v;
    }
    for (let p = 0; p < pairs.length; p++) {
      const idx = pairs[p] * 3;
      linePositions[p * 3] = positions[idx];
      linePositions[p * 3 + 1] = positions[idx + 1];
      linePositions[p * 3 + 2] = positions[idx + 2];
    }
    pointsGeo.current.attributes.position.needsUpdate = true;
    linesGeo.current.attributes.position.needsUpdate = true;
    // 言葉を見せているあいだは回転を正面で止め、読めるようにする
    if (tm > 0.3) {
      const face = Math.round(group.current.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, face, 3, dt);
    } else group.current.rotation.y += dt * 0.12;
    // 形ごとの傾きと線の濃さ（ノットは少し起こし、らせんは斜めに、銀河は斜め上から見下ろす）
    const byShape = (arr: number[]) => arr[k] + (arr[k + 1] - arr[k]) * t;
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, (state.pointer.y * 0.4 + byShape(TILT_X)) * (1 - tm * 0.85), 2, dt);
    group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, byShape(TILT_Z) * (1 - tm), 2, dt);
    linesMat.current.opacity = byShape(LINE_OPACITY) * (1 - tm * 0.96);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 1.6 - smooth.current * 1.6, 2, dt);
  });

  return (
    <group ref={group}>
      <points>
        <bufferGeometry ref={pointsGeo}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.035} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <lineSegments>
        <bufferGeometry ref={linesGeo}>
          <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial ref={linesMat} color="#6d8cff" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 7], fov: 45 }}>
      <color attach="background" args={["#030712"]} />
      <Network />
      <EffectComposer>
        <Bloom mipmapBlur intensity={1.5} luminanceThreshold={0.05} />
        <Vignette darkness={0.8} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
