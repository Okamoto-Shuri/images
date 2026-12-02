"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Mask } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";
import { SPOTS, sukashiState, type Lens } from "./state";

// レンズの円をステンシルに書き、外観はレンズの外だけ（inverse）、中身はレンズの中だけに描く。
// 家は間口8m × 奥行6m の2階建て。1階は板張り、2階は漆喰、屋根は切妻

// drei の useMask(1) / useMask(1, true) と同じ設定。材質を一度だけ作れるよう、定数にしておく
const stencil = (inverse: boolean) => ({
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: inverse ? THREE.NotEqualStencilFunc : THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp,
  stencilZFail: THREE.KeepStencilOp,
  stencilZPass: THREE.KeepStencilOp,
});
const INSIDE = stencil(false);
const OUTSIDE = stencil(true);
type Stencil = typeof INSIDE;

function useMats(outside: Stencil, inside: Stencil) {
  return useMemo(() => {
    const plank = document.createElement("canvas");
    plank.width = 256;
    plank.height = 256;
    const g = plank.getContext("2d")!;
    g.fillStyle = "#6a4a35";
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 21) {
      g.fillStyle = `rgba(0,0,0,${0.25 + Math.random() * 0.15})`;
      g.fillRect(x, 0, 2, 256);
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
      g.fillRect(x + 3, 0, 16, 256);
    }
    const tex = new THREE.CanvasTexture(plank);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    const o = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ ...p, ...outside });
    const i = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ ...p, ...inside });
    return {
      board: o({ map: tex, roughness: 0.85 }),
      plaster: o({ color: "#ece6da", roughness: 0.95 }),
      roof: o({ color: "#3a3f47", roughness: 0.6, metalness: 0.2 }),
      concrete: o({ color: "#a9a7a1", roughness: 1 }),
      glass: o({ color: "#1c2733", roughness: 0.1, metalness: 0.6 }),
      frame: o({ color: "#2b2520", roughness: 0.7 }),
      wood: i({ color: "#e0b77e", roughness: 0.7, emissive: "#6b4a1e", emissiveIntensity: 0.35 }),
      brace: i({ color: "#f0d19a", roughness: 0.7, emissive: "#6b4a1e", emissiveIntensity: 0.35 }),
      rot: i({ color: "#3b2a1c", roughness: 1, emissive: "#ff4a2a", emissiveIntensity: 0.35 }),
      metal: i({ color: "#c8d0d8", metalness: 0.9, roughness: 0.3, emissive: "#8fb4ff", emissiveIntensity: 0.3 }),
      supply: i({ color: "#3fa3ff", roughness: 0.3, emissive: "#1f6fff", emissiveIntensity: 0.6 }),
      hot: i({ color: "#ff6a4a", roughness: 0.3, emissive: "#ff3a1a", emissiveIntensity: 0.5 }),
      drain: i({ color: "#9aa3ad", roughness: 0.5, emissive: "#3a4450", emissiveIntensity: 0.4 }),
      rust: i({ color: "#8a4a22", roughness: 1, emissive: "#ff7a2a", emissiveIntensity: 0.5 }),
    };
  }, [outside, inside]);
}
type Mats = ReturnType<typeof useMats>;

/** 幅 w・高さ h の四角い材を、2点 a→b を結ぶように置く */
function Stick({ a, b, s = 0.12, m }: { a: [number, number, number]; b: [number, number, number]; s?: number; m: THREE.Material }) {
  const [pos, quat, len] = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return [va.add(vb).multiplyScalar(0.5), q, dir.length()];
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat} material={m}>
      <boxGeometry args={[s, len, s]} />
    </mesh>
  );
}

/* ---------- 外観 ---------- */

function Exterior({ m }: { m: Mats }) {
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-3.07, 0);
    s.lineTo(3.07, 0);
    s.lineTo(0, 1.8);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false });
  }, []);
  const slope = Math.atan(1.8 / 3.3);
  const len = Math.hypot(3.3, 1.8) + 0.2;
  const windows: [number, number, number, number, number, number][] = [
    // x, y, z, 幅, 高さ, 向き（0: 南, π: 北, ±π/2: 東西）
    [-2, 1.55, 3.08, 1.6, 1.2, 0],
    [2.2, 1.55, 3.08, 1.3, 1.2, 0],
    [-2.5, 4.2, 3.08, 1.2, 1, 0],
    [0, 4.2, 3.08, 1.2, 1, 0],
    [2.5, 4.2, 3.08, 1.2, 1, 0],
    [-2, 1.6, -3.08, 1.2, 1, Math.PI],
    [1.8, 4.2, -3.08, 1.2, 1, Math.PI],
    [4.08, 4.2, 0, 1, 1, Math.PI / 2],
    [-4.08, 1.6, 0, 1, 1, -Math.PI / 2],
  ];
  return (
    <group>
      <mesh position={[0, 0.175, 0]} material={m.concrete}>
        <boxGeometry args={[8.2, 0.35, 6.2]} />
      </mesh>
      {/* 1階（板張り）と2階（漆喰） */}
      {(
        [
          [0.35, 2.8, m.board],
          [2.8, 5.6, m.plaster],
        ] as const
      ).map(([y0, y1, mat]) => {
        const h = y1 - y0;
        const y = (y0 + y1) / 2;
        return (
          <group key={y0}>
            <mesh position={[0, y, 3]} material={mat}>
              <boxGeometry args={[8.14, h, 0.14]} />
            </mesh>
            <mesh position={[0, y, -3]} material={mat}>
              <boxGeometry args={[8.14, h, 0.14]} />
            </mesh>
            <mesh position={[4, y, 0]} material={mat}>
              <boxGeometry args={[0.14, h, 6]} />
            </mesh>
            <mesh position={[-4, y, 0]} material={mat}>
              <boxGeometry args={[0.14, h, 6]} />
            </mesh>
          </group>
        );
      })}
      {[-4.07, 3.93].map((x) => (
        <mesh key={x} geometry={gable} material={m.plaster} position={[x, 5.6, 0]} rotation-y={Math.PI / 2} />
      ))}
      {windows.map(([x, y, z, w, h, r], i) => (
        <group key={i} position={[x, y, z]} rotation-y={r}>
          <mesh material={m.frame}>
            <boxGeometry args={[w + 0.14, h + 0.14, 0.06]} />
          </mesh>
          <mesh material={m.glass} position-z={0.02}>
            <boxGeometry args={[w, h, 0.04]} />
          </mesh>
          <mesh material={m.frame} position-z={0.05}>
            <boxGeometry args={[0.05, h, 0.02]} />
          </mesh>
        </group>
      ))}
      {/* 玄関と、1階の庇 */}
      <mesh position={[0.1, 1.35, 3.08]} material={m.frame}>
        <boxGeometry args={[1.1, 2, 0.06]} />
      </mesh>
      <mesh position={[0, 2.9, 3.35]} material={m.roof} rotation-x={0.2}>
        <boxGeometry args={[8.6, 0.08, 0.8]} />
      </mesh>
      {/* 屋根 */}
      {[1, -1].map((s) => (
        <mesh key={s} material={m.roof} position={[0, 6.5, s * 1.65]} rotation-x={s * slope}>
          <boxGeometry args={[9, 0.18, len]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- 構造 ---------- */

function Structure({ m }: { m: Record<"wood" | "brace" | "rot" | "metal", THREE.Material> }) {
  const posts: [number, number][] = [];
  [-4, -2, 0, 2, 4].forEach((x) => [-3, 3].forEach((z) => posts.push([x, z])));
  [-1, 1].forEach((z) => [-4, 4].forEach((x) => posts.push([x, z])));
  posts.push([0, 0], [-2, 0], [2, 0]);
  const Y1 = 0.47;
  const beams: [[number, number, number], [number, number, number]][] = [];
  [2.8, 5.6].forEach((y) => {
    beams.push(
      [
        [-4, y, -3],
        [4, y, -3],
      ],
      [
        [-4, y, 3],
        [4, y, 3],
      ],
      [
        [-4, y, 0],
        [4, y, 0],
      ],
      [
        [-4, y, -3],
        [-4, y, 3],
      ],
      [
        [4, y, -3],
        [4, y, 3],
      ],
      [
        [0, y, -3],
        [0, y, 3],
      ],
    );
  });
  // 筋交い：壁の区画ごとに1本ずつ。1階東の壁（x=4, z=-1〜3）だけ入っていない
  const braces: [[number, number, number], [number, number, number]][] = [];
  [
    [Y1, 2.8],
    [2.8, 5.6],
  ].forEach(([y0, y1], floor) => {
    [-4, 2].forEach((x) =>
      [-3, 3].forEach((z) =>
        braces.push([
          [x, y0, z],
          [x + 2, y1, z],
        ]),
      ),
    );
    [-3, 1].forEach((z) =>
      braces.push([
        [-4, y0, z],
        [-4, y1, z + 2],
      ]),
    );
    [-3, 1].forEach(
      (z) =>
        (floor === 1 || z === -3) &&
        braces.push([
          [4, y0, z],
          [4, y1, z + 2],
        ]),
    );
  });
  return (
    <group>
      {/* 土台。北側の一部が腐っている */}
      <Stick a={[-4, 0.41, 3]} b={[4, 0.41, 3]} m={m.wood} s={0.13} />
      <Stick a={[-4, 0.41, -3]} b={[-2.8, 0.41, -3]} m={m.wood} s={0.13} />
      <Stick a={[-2.8, 0.41, -3]} b={[-0.2, 0.41, -3]} m={m.rot} s={0.11} />
      <Stick a={[-0.2, 0.41, -3]} b={[4, 0.41, -3]} m={m.wood} s={0.13} />
      <Stick a={[-4, 0.41, -3]} b={[-4, 0.41, 3]} m={m.wood} s={0.13} />
      <Stick a={[4, 0.41, -3]} b={[4, 0.41, 3]} m={m.wood} s={0.13} />
      {posts.map(([x, z]) => (
        <Stick key={`${x},${z}`} a={[x, Y1, z]} b={[x, 5.6, z]} m={m.wood} />
      ))}
      {beams.map(([a, b], i) => (
        <Stick key={i} a={a} b={b} m={m.wood} s={0.16} />
      ))}
      {braces.map(([a, b], i) => (
        <Stick key={i} a={a} b={b} m={m.brace} s={0.07} />
      ))}
      {/* 柱と梁のつなぎ金物（南西の角だけ付いていない） */}
      {posts
        .filter(([x, z]) => !(x === -4 && z === 3))
        .map(([x, z]) => (
          <mesh key={`m${x},${z}`} position={[x, 2.7, z]} material={m.metal}>
            <boxGeometry args={[0.2, 0.26, 0.2]} />
          </mesh>
        ))}
      {/* 垂木 */}
      {[-4, -2, 0, 2, 4].map((x) => [1, -1].map((s) => <Stick key={`r${x}${s}`} a={[x, 5.6, s * 3.2]} b={[x, 7.35, 0]} m={m.wood} s={0.09} />))}
    </group>
  );
}

/* ---------- 断熱（壁の表面温度） ---------- */

const HEAT_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAT_FRAG = /* glsl */ `
uniform float uTime;
uniform vec4 uCold[6];
varying vec3 vW;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec3 ramp(float t) {
  vec3 a = vec3(0.1, 0.25, 1.0);
  vec3 b = vec3(0.1, 0.9, 0.8);
  vec3 c = vec3(1.0, 0.85, 0.2);
  vec3 d = vec3(1.0, 0.3, 0.12);
  return t < 0.33 ? mix(a, b, t / 0.33) : t < 0.66 ? mix(b, c, (t - 0.33) / 0.33) : mix(c, d, (t - 0.66) / 0.34);
}
void main() {
  // 部屋の中心ほど暖かく、角と床際は少し冷える。冷えている場所（uCold）で大きく下がる
  float t = 0.78 - smoothstep(4.0, 6.5, length(vW.xz)) * 0.15 - smoothstep(1.2, 0.35, vW.y) * 0.12;
  for (int i = 0; i < 6; i++) t -= uCold[i].w * exp(-pow(distance(vW, uCold[i].xyz), 2.0) * 1.4);
  t += (hash(floor(vW * 14.0)) - 0.5) * 0.025 + sin(uTime * 1.5 + vW.y * 3.0) * 0.015;
  vec3 col = ramp(clamp(t, 0.0, 1.0));
  // 等温線
  col *= 0.85 + 0.15 * step(0.5, fract(t * 12.0));
  gl_FragColor = vec4(col, 1.0);
}`;

function Thermal({ inside }: { inside: Stencil }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: HEAT_VERT,
        fragmentShader: HEAT_FRAG,
        ...inside,
        uniforms: {
          uTime: { value: 0 },
          uCold: {
            value: [
              new THREE.Vector4(1.8, 4.6, -3, 0.75),
              new THREE.Vector4(-2, 1.55, 3, 0.55),
              new THREE.Vector4(2.2, 1.55, 3, 0.35),
              new THREE.Vector4(-2, 1.6, -3, 0.3),
              new THREE.Vector4(-2.5, 4.2, 3, 0.25),
              new THREE.Vector4(4, 4.2, 0, 0.25),
            ],
          },
        },
      }),
    [inside],
  );
  useFrame((s) => (mat.uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <group>
      {[
        // 面は家の内側を向ける。手前の壁は裏向きになって描かれず、奥の壁の内側が見える
        [0, 3, 8, Math.PI],
        [0, -3, 8, 0],
        [4, 0, 6, -Math.PI / 2],
        [-4, 0, 6, Math.PI / 2],
      ].map(([x, z, w, r], i) => (
        <mesh key={i} material={mat} position={[x * 0.98, 2.98, z * 0.98]} rotation-y={r}>
          <planeGeometry args={[w, 5.2, 1, 1]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- 配管 ---------- */

function Tube({ pts, r, m }: { pts: [number, number, number][]; r: number; m: THREE.Material }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(...p)),
      false,
      "catmullrom",
      0.05,
    );
    return new THREE.TubeGeometry(curve, pts.length * 16, r, 10, false);
  }, [pts, r]);
  return <mesh geometry={geo} material={m} />;
}

function Pipes({ m, inside }: { m: Mats; inside: Stencil }) {
  const drops = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
    return g;
  }, []);
  const dropMat = useMemo(() => new THREE.PointsMaterial({ color: "#8fd0ff", size: 0.09, ...inside }), [inside]);
  useFrame((s) => {
    // 継ぎ目から落ちる水滴
    const a = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < 24; i++) {
      const t = (s.clock.elapsedTime * 0.6 + i / 24) % 1;
      a[i * 3] = 2.6 + Math.sin(i * 7) * 0.04;
      a[i * 3 + 1] = 3.15 - t * t * 2.6;
      a[i * 3 + 2] = -1.2 + Math.cos(i * 5) * 0.04;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <group>
      <Tube
        pts={[
          [-3.8, 0.1, -2.8],
          [-3.2, 0.2, -2.2],
          [-2.4, 0.2, -1.2],
        ]}
        r={0.07}
        m={m.rust}
      />
      <Tube
        pts={[
          [-2.4, 0.2, -1.2],
          [0, 0.2, -1.2],
          [2.6, 0.2, -1.2],
          [2.6, 1.5, -1.2],
          [2.6, 3.25, -1.2],
          [2.0, 3.25, -1.2],
        ]}
        r={0.06}
        m={m.supply}
      />
      <Tube
        pts={[
          [0, 0.2, -1.2],
          [0.8, 0.2, -2.2],
          [1, 1.0, -2.7],
        ]}
        r={0.05}
        m={m.supply}
      />
      <Tube
        pts={[
          [3.6, 0.9, -2.6],
          [3.3, 0.3, -2.2],
          [2.8, 0.3, -1.5],
          [2.8, 3.1, -1.5],
          [2.2, 3.1, -1.6],
        ]}
        r={0.05}
        m={m.hot}
      />
      <Tube
        pts={[
          [2.2, 2.95, -1.9],
          [3.1, 2.9, -2.4],
          [3.3, 1.5, -2.7],
          [3.3, 0.1, -2.9],
        ]}
        r={0.1}
        m={m.drain}
      />
      <mesh position={[3.6, 1.1, -2.6]} material={m.drain}>
        <boxGeometry args={[0.5, 0.9, 0.4]} />
      </mesh>
      <points ref={drops} geometry={geo} material={dropMat} />
    </group>
  );
}

/* ---------- レンズ ---------- */

const BLUE_FRAG = /* glsl */ `
varying vec2 vUv;
void main() {
  vec2 g = abs(fract(vUv * vec2(80.0, 50.0)) - 0.5);
  float line = smoothstep(0.46, 0.5, max(g.x, g.y));
  vec2 g2 = abs(fract(vUv * vec2(16.0, 10.0)) - 0.5);
  float major = smoothstep(0.47, 0.5, max(g2.x, g2.y));
  vec3 c = vec3(0.03, 0.07, 0.16) + vec3(0.1, 0.25, 0.5) * (line * 0.35 + major * 0.6);
  gl_FragColor = vec4(c, 1.0);
}`;

const lensNdc = new THREE.Vector2(0.2, 0);
const tmp = new THREE.Vector3();

function LensRig({ lens, azimuth }: { lens: Lens; azimuth: number }) {
  const mask = useRef<THREE.Mesh>(null!);
  const back = useRef<THREE.Mesh>(null!);
  const inside = INSIDE;
  const blueprint = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: BLUE_FRAG,
        depthWrite: false,
        ...inside,
      }),
    [inside],
  );
  const az = useRef(azimuth);

  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    // カメラ：ボタンで90°ずつ回り、ふだんは少しだけ揺れる
    az.current = THREE.MathUtils.damp(az.current, azimuth, 3, dt);
    const a = az.current + Math.sin(state.clock.elapsedTime * 0.2) * 0.08;
    cam.position.set(Math.sin(a) * 21, 6.4, Math.cos(a) * 21);
    cam.lookAt(0, 2.9, 0);
    cam.updateMatrixWorld();

    // レンズはマウスを少し遅れて追いかける
    lensNdc.x = THREE.MathUtils.damp(lensNdc.x, state.pointer.x, 12, dt);
    lensNdc.y = THREE.MathUtils.damp(lensNdc.y, state.pointer.y, 12, dt);
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const place = (obj: THREE.Object3D, depth: number) => {
      obj.position.set(lensNdc.x * tanH * cam.aspect * depth, lensNdc.y * tanH * depth, -depth).applyMatrix4(cam.matrixWorld);
      obj.quaternion.copy(cam.quaternion);
    };
    place(mask.current, 1);
    mask.current.scale.setScalar((sukashiState.radius / (state.size.height / 2)) * tanH);
    // 設計図の背景は、画面いっぱいに遠くへ置く
    back.current.position.set(0, 0, -60).applyMatrix4(cam.matrixWorld);
    back.current.quaternion.copy(cam.quaternion);
    back.current.scale.set(tanH * 60 * cam.aspect * 2.2, tanH * 60 * 2.2, 1);

    // HTML のレンズの縁を、同じ位置へ
    const px = (lensNdc.x * 0.5 + 0.5) * state.size.width;
    const py = (-lensNdc.y * 0.5 + 0.5) * state.size.height;
    if (sukashiState.ring) sukashiState.ring.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
    // 不具合の場所が、レンズの中に入っているか
    SPOTS.forEach((s, i) => {
      tmp.set(...s.at).project(cam);
      const sx = (tmp.x * 0.5 + 0.5) * state.size.width;
      const sy = (-tmp.y * 0.5 + 0.5) * state.size.height;
      const o = sukashiState.spots[i];
      o.x = sx;
      o.y = sy;
      o.inLens = s.lens === lens && Math.hypot(sx - px, sy - py) < sukashiState.radius - 10;
    });
  });

  return (
    <>
      <Mask id={1} ref={mask}>
        <circleGeometry args={[1, 64]} />
      </Mask>
      <mesh ref={back} material={blueprint} renderOrder={-0.5}>
        <planeGeometry />
      </mesh>
    </>
  );
}

export default function Scene({ lens, azimuth }: { lens: Lens; azimuth: number }) {
  const m = useMats(OUTSIDE, INSIDE);
  const ghost = useMemo(() => {
    const g = new THREE.MeshBasicMaterial({ color: "#9cc2ff", transparent: true, opacity: 0.16, depthWrite: false, ...INSIDE });
    return { ...m, wood: g, brace: g, rot: g, metal: g };
  }, [m]);
  return (
    <FixedCanvas camera={{ position: [0, 6.4, 21], fov: 38 }} gl={{ antialias: true, stencil: true }}>
      <color attach="background" args={["#dfe6ea"]} />
      <hemisphereLight args={["#ffffff", "#b9b2a4", 1.6]} />
      <directionalLight position={[6, 10, 8]} intensity={2.2} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#c9c3b3" roughness={1} />
      </mesh>
      <Exterior m={m} />
      <group visible={lens === "structure"}>
        <Structure m={m} />
      </group>
      {/* 断熱と配管のレンズでも、位置がわかるよう骨組みを薄く描く */}
      <group visible={lens !== "structure"}>
        <Structure m={ghost} />
      </group>
      <group visible={lens === "thermal"}>
        <Thermal inside={INSIDE} />
      </group>
      <group visible={lens === "pipes"}>
        <Pipes m={m} inside={INSIDE} />
      </group>
      <LensRig lens={lens} azimuth={azimuth} />
    </FixedCanvas>
  );
}
