"use client";

import { canvasDpr } from "@/lib/device";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { CameraControls, Environment, Html, Lightformer, Line, Outlines } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { PARTS, R_EARTH, period, type PartKey } from "./state";

type Mode = "craft" | "orbit";

/* ---------- 素材 ---------- */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function useMaterials() {
  return useMemo(() => {
    // 多層断熱材のしわ。ランダムな線を凹凸マップにする
    const crinkle = canvasTex(
      512,
      512,
      (g) => {
        g.fillStyle = "#808080";
        g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 900; i++) {
          g.strokeStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},0.08)`;
          g.lineWidth = 1 + Math.random() * 3;
          g.beginPath();
          const x = Math.random() * 512;
          const y = Math.random() * 512;
          g.moveTo(x, y);
          g.lineTo(x + (Math.random() - 0.5) * 120, y + (Math.random() - 0.5) * 120);
          g.stroke();
        }
      },
      false,
    );
    // 太陽電池のセル。濃い青に銀の配線
    const cells = canvasTex(512, 420, (g) => {
      g.fillStyle = "#0b1a3c";
      g.fillRect(0, 0, 512, 420);
      for (let x = 0; x < 8; x++)
        for (let y = 0; y < 6; y++) {
          const grd = g.createLinearGradient(x * 64, y * 70, x * 64 + 64, y * 70 + 70);
          grd.addColorStop(0, "#16306e");
          grd.addColorStop(1, "#0a1636");
          g.fillStyle = grd;
          g.fillRect(x * 64 + 3, y * 70 + 3, 58, 64);
          g.fillStyle = "rgba(200,210,230,0.35)";
          for (let k = 1; k < 4; k++) g.fillRect(x * 64 + 3, y * 70 + 3 + k * 16, 58, 1);
        }
    });
    return {
      foil: new THREE.MeshStandardMaterial({
        color: "#f0b54c",
        metalness: 0.9,
        roughness: 0.3,
        bumpMap: crinkle,
        bumpScale: 4,
        envMapIntensity: 1.6,
      }),
      white: new THREE.MeshStandardMaterial({
        color: "#e9ecef",
        roughness: 0.45,
      }),
      alu: new THREE.MeshStandardMaterial({
        color: "#b8bcc2",
        metalness: 0.9,
        roughness: 0.28,
      }),
      black: new THREE.MeshStandardMaterial({
        color: "#121316",
        roughness: 0.35,
        metalness: 0.4,
      }),
      lens: new THREE.MeshPhysicalMaterial({
        color: "#0e2a4a",
        metalness: 0.6,
        roughness: 0.05,
        clearcoat: 1,
        iridescence: 0.8,
      }),
      cells: new THREE.MeshStandardMaterial({
        map: cells,
        metalness: 0.55,
        roughness: 0.28,
      }),
      panelBack: new THREE.MeshStandardMaterial({
        color: "#3a3d42",
        roughness: 0.6,
      }),
    };
  }, []);
}
type Mats = ReturnType<typeof useMaterials>;

/* ---------- 部品。ホバーと選択で輪郭線を出す ---------- */

const PartCtx = createContext<{ lit: boolean }>({ lit: false });

// 輪郭線は、裏返したメッシュを少し太らせて描く。皿やフードのような閉じていない形は破綻するので outline={false} で外す
function M({
  geometry,
  material,
  outline = true,
  ...props
}: { geometry: THREE.BufferGeometry; material: THREE.Material; outline?: boolean } & Omit<React.ComponentProps<"mesh">, "geometry" | "material">) {
  const { lit } = useContext(PartCtx);
  return (
    <mesh geometry={geometry} material={material} {...props}>
      {outline && <Outlines visible={lit} thickness={0.018} color="#7fe0ff" />}
    </mesh>
  );
}

// ラベルを入れる DOM。Canvas の外に置いた固定の要素を渡し、Html の差し込み先が途中で変わらないようにする
const labelRoot = { current: null } as unknown as React.RefObject<HTMLElement>;

// 分解図で部品が離れていく向き。0〜1 の ex を掛ける
const explodeNow = { v: 0 };

type PartProps = {
  k: PartKey;
  dir: [number, number, number];
  hot: PartKey | null;
  selected: PartKey | null;
  onHover: (k: PartKey | null) => void;
  onSelect: (k: PartKey) => void;
  children: React.ReactNode;
};

function PartGroup({ k, dir, hot, selected, onHover, onSelect, children }: PartProps) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => ref.current.position.set(dir[0] * explodeNow.v, dir[1] * explodeNow.v, dir[2] * explodeNow.v));
  return (
    <PartCtx.Provider value={{ lit: hot === k || selected === k }}>
      <group
        ref={ref}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          if (!ref.current.parent?.parent?.visible) return;
          e.stopPropagation();
          onHover(k);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => (onHover(null), (document.body.style.cursor = ""))}
        onClick={(e: ThreeEvent<MouseEvent>) => (e.stopPropagation(), onSelect(k))}
      >
        {children}
      </group>
    </PartCtx.Provider>
  );
}

const G = {
  bus: new THREE.BoxGeometry(1, 1.3, 1),
  radiator: new THREE.BoxGeometry(0.8, 1.0, 0.02),
  arm: new THREE.CylinderGeometry(0.03, 0.03, 0.5, 12).rotateZ(Math.PI / 2),
  panel: new THREE.BoxGeometry(1.1, 0.9, 0.03),
  mast: new THREE.CylinderGeometry(0.04, 0.05, 0.4, 16),
  dish: new THREE.LatheGeometry(
    Array.from({ length: 14 }, (_, i) => new THREE.Vector2(0.02 + (i / 13) * 0.3, Math.pow((i / 13) * 0.3, 2) * 1.6)),
    48,
  ),
  feed: new THREE.CylinderGeometry(0.03, 0.045, 0.12, 12),
  barrel: new THREE.CylinderGeometry(0.24, 0.24, 0.42, 48),
  hood: new THREE.CylinderGeometry(0.27, 0.25, 0.14, 48, 1, true),
  lens: new THREE.CircleGeometry(0.2, 48).rotateX(Math.PI / 2),
  tracker: new THREE.CylinderGeometry(0.07, 0.07, 0.16, 20).rotateX(Math.PI / 2),
  baffle: new THREE.CylinderGeometry(0.12, 0.07, 0.16, 24, 1, true).rotateX(Math.PI / 2),
  nozzle: new THREE.CylinderGeometry(0.03, 0.08, 0.16, 20, 1, true).rotateX(Math.PI / 2),
};

function Satellite(
  props: Omit<PartProps, "k" | "dir" | "children"> & {
    m: Mats;
    labels: boolean;
  },
) {
  const { m, labels, ...p } = props;
  const label = (k: PartKey) => {
    const part = PARTS.find((x) => x.key === k)!;
    const active = p.selected === k;
    // Html は付け外しすると React のルートの破棄がぶつかるので、常に置いておき、非表示は CSS で切り替える
    return (
      <Html position={part.anchor} center zIndexRange={[5, 0]} portal={labelRoot}>
        <button
          onClick={() => p.onSelect(k)}
          onPointerEnter={() => p.onHover(k)}
          onPointerLeave={() => p.onHover(null)}
          className={`group items-center gap-2 rounded-full ${labels ? "flex" : "hidden"} border px-1 py-1 pr-1 font-mono text-[11px] whitespace-nowrap backdrop-blur-[6px] transition-colors ${
            active ? "border-[#7fe0ff] bg-[#7fe0ff] text-[#04121c]" : "border-white/40 bg-black/40 text-white hover:border-[#7fe0ff]"
          }`}
        >
          <span className="grid size-6 place-items-center rounded-full">{part.no}</span>
          <span className={`pr-2 ${active || p.hot === k ? "" : "hidden group-hover:inline"}`}>{part.name}</span>
        </button>
      </Html>
    );
  };

  return (
    <group>
      <PartGroup k="bus" dir={[0, 0, 0]} {...p}>
        <M geometry={G.bus} material={m.foil} />
        <M geometry={G.radiator} material={m.white} position={[0, 0.05, -0.515]} />
        {label("bus")}
      </PartGroup>
      {[-1, 1].map((s) => (
        <PartGroup key={s} k="panels" dir={[s * 0.7, 0, 0]} {...p}>
          <M geometry={G.arm} material={m.alu} position={[s * 0.75, 0.25, 0]} />
          {[0, 1, 2].map((i) => (
            <group key={i} position={[s * (1.55 + i * 1.14), 0.25, 0]}>
              <M geometry={G.panel} material={m.cells} />
            </group>
          ))}
          {s === 1 && label("panels")}
        </PartGroup>
      ))}
      <PartGroup k="dish" dir={[0, 0.7, 0.1]} {...p}>
        <M geometry={G.mast} material={m.alu} position={[0, 0.85, 0]} />
        <group position={[0, 1.05, 0]} rotation-x={0.5}>
          <M geometry={G.dish} material={m.white} outline={false} />
          <M geometry={G.feed} material={m.alu} position={[0, 0.2, 0]} />
        </group>
        {label("dish")}
      </PartGroup>
      <PartGroup k="camera" dir={[0, -0.7, 0]} {...p}>
        <M geometry={G.barrel} material={m.black} position={[0, -0.86, 0]} />
        <M geometry={G.hood} material={m.alu} position={[0, -1.13, 0]} outline={false} />
        <mesh geometry={G.lens} material={m.lens} position={[0, -1.07, 0]} rotation-x={Math.PI} />
        {label("camera")}
      </PartGroup>
      <PartGroup k="tracker" dir={[0, 0.15, -0.6]} {...p}>
        {[-0.25, 0.25].map((x) => (
          <group key={x} position={[x, 0.45, -0.58]} rotation-y={x * 0.8}>
            <M geometry={G.tracker} material={m.black} />
            <M geometry={G.baffle} material={m.alu} position={[0, 0, -0.14]} outline={false} />
          </group>
        ))}
        {label("tracker")}
      </PartGroup>
      <PartGroup k="thruster" dir={[0, -0.2, -0.7]} {...p}>
        {[-0.22, 0.22].map((x) => (
          <M key={x} geometry={G.nozzle} material={m.alu} position={[x, -0.45, -0.58]} outline={false} />
        ))}
        {label("thruster")}
      </PartGroup>
    </group>
  );
}

/* ---------- 地球と軌道 ---------- */

const EARTH_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vWN; varying vec3 vView;
void main() {
  vN = normal;
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// 大陸はノイズで作った架空の形。緯度経度の格子に点を打ち、陸の上だけ残す
const EARTH_FRAG = /* glsl */ `
uniform vec3 uSun;
varying vec3 vN; varying vec3 vWN; varying vec3 vView;
float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * n3(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec3 n = normalize(vN);
  float lat = asin(n.y);
  float lon = atan(n.z, n.x);
  vec2 grid = vec2(lon / 6.2832 * 220.0, (lat / 3.1416 + 0.5) * 110.0);
  float d = length(fract(grid) - 0.5);
  float land = smoothstep(0.53, 0.56, fbm(n * 1.7 + vec3(3.1, 1.7, 0.4)));
  float dotMask = (1.0 - smoothstep(0.16, 0.28, d)) * land;
  float day = smoothstep(-0.2, 0.35, dot(normalize(vWN), uSun));
  vec3 ocean = mix(vec3(0.004, 0.01, 0.03), vec3(0.02, 0.07, 0.16), day);
  vec3 city = vec3(1.0, 0.72, 0.35) * step(0.72, h(floor(vec3(grid, 1.0)))) * 1.4;
  vec3 col = ocean + dotMask * mix(city, vec3(0.45, 0.85, 1.0), day);
  float fres = pow(1.0 - max(dot(normalize(vWN), vView), 0.0), 3.0);
  col += vec3(0.25, 0.55, 1.0) * fres * (0.15 + day * 0.5);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const EARTH_R = 2;
const INCL = THREE.MathUtils.degToRad(97.4);

function Earth({ altitude }: { altitude: number }) {
  const earth = useRef<THREE.Mesh>(null!);
  const sat = useRef<THREE.Group>(null!);
  const theta = useRef(0);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: EARTH_VERT,
        fragmentShader: EARTH_FRAG,
        uniforms: {
          uSun: { value: new THREE.Vector3(1, 0.3, 0.6).normalize() },
        },
      }),
    [],
  );
  // 高度は見やすさのため4倍に誇張する
  const r = EARTH_R * (1 + (4 * altitude) / R_EARTH);
  const ring = useMemo(
    () => Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos((i / 128) * Math.PI * 2) * r, 0, Math.sin((i / 128) * Math.PI * 2) * r)),
    [r],
  );

  useFrame((_, dt) => {
    earth.current.rotation.y += dt * 0.04;
    // 高度500kmで1周12秒。周期に比例して遅くなる
    theta.current += (dt * Math.PI * 2) / ((period(altitude) / period(500)) * 12);
    const t = theta.current;
    sat.current.position.set(Math.cos(t) * r, 0, Math.sin(t) * r);
    sat.current.rotation.y = -t;
  });

  return (
    <group rotation-x={0.35}>
      <mesh ref={earth} material={mat}>
        <sphereGeometry args={[EARTH_R, 96, 64]} />
      </mesh>
      <mesh scale={1.06}>
        <sphereGeometry args={[EARTH_R, 64, 32]} />
        <meshBasicMaterial color="#3a8cff" transparent opacity={0.05} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <group rotation-x={Math.PI / 2 - INCL}>
        <Line points={ring} color="#7fe0ff" lineWidth={1.2} transparent opacity={0.6} />
        <group ref={sat}>
          <mesh>
            <boxGeometry args={[0.07, 0.09, 0.07]} />
            <meshStandardMaterial color="#d09a3c" metalness={1} roughness={0.3} emissive="#7fe0ff" emissiveIntensity={0.4} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.46, 0.005, 0.06]} />
            <meshStandardMaterial color="#1a3a8a" emissive="#7fe0ff" emissiveIntensity={0.6} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Stars() {
  const geo = useMemo(() => {
    const p = new Float32Array(2400 * 3);
    for (let i = 0; i < 2400; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 30);
      p.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.12} color="#cfe3ff" sizeAttenuation transparent opacity={0.8} />
    </points>
  );
}

/* ---------- 全体 ---------- */

type Props = {
  mode: Mode;
  selected: PartKey | null;
  exploded: boolean;
  altitude: number;
  onSelect: (k: PartKey | null) => void;
};

function World({ mode, selected, exploded, altitude, onSelect }: Props) {
  const controls = useRef<CameraControls>(null);
  const sat = useRef<THREE.Group>(null!);
  const [hot, setHot] = useState<PartKey | null>(null);
  const m = useMaterials();

  useFrame((_, dt) => {
    explodeNow.v = THREE.MathUtils.damp(explodeNow.v, exploded ? 1 : 0, 3.5, dt);
    // 何も選んでいないときは、ゆっくり回して見せる
    if (mode === "craft" && !selected && sat.current) sat.current.rotation.y += dt * 0.06;
  });

  // 選んだ部品へカメラを飛ばす。機体は回っているので、機体の座標をワールド座標に直してから渡す
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (mode === "orbit") {
      c.setLookAt(0, 2.4, 9.5, 0, 0, 0, true);
      c.minDistance = 4;
      c.maxDistance = 16;
      return;
    }
    c.minDistance = 2;
    c.maxDistance = 12;
    const part = PARTS.find((p) => p.key === selected);
    if (!part) {
      c.setLookAt(4.2, 2.2, 6.4, 0, 0, 0, true);
      return;
    }
    const g = sat.current;
    const to = g.localToWorld(new THREE.Vector3(...part.view).multiplyScalar(1.45 + explodeNow.v * 0.4));
    const at = g.localToWorld(new THREE.Vector3(...part.anchor));
    c.setLookAt(to.x, to.y, to.z, at.x, at.y, at.z, true);
  }, [selected, mode]);

  return (
    <>
      <CameraControls ref={controls} makeDefault smoothTime={0.6} draggingSmoothTime={0.12} dollySpeed={0.4} />
      <Stars />
      <group ref={sat} visible={mode === "craft"} onPointerMissed={() => mode === "craft" && onSelect(null)}>
        {/* 軌道モードでは見えていないが、レイキャストには当たるので、操作を受け付けない */}
        <Satellite
          m={m}
          hot={mode === "craft" ? hot : null}
          selected={selected}
          onHover={(k) => mode === "craft" && setHot(k)}
          onSelect={(k) => mode === "craft" && onSelect(k)}
          labels={mode === "craft"}
        />
      </group>
      <group visible={mode === "orbit"}>
        <Earth altitude={altitude} />
      </group>
    </>
  );
}

export default function Scene(props: Props) {
  return (
    <div className="fixed left-0 top-0 z-0 h-[100lvh] w-full">
      <Canvas
        dpr={canvasDpr(1.75)}
        camera={{ position: [4.2, 2.2, 6.4], fov: 40, near: 0.05, far: 200 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#02040a"]} />
        <ambientLight intensity={0.15} />
        <directionalLight position={[5, 3, 4]} intensity={3.2} color="#fff4e2" />
        <directionalLight position={[-4, -2, -3]} intensity={0.4} color="#6fa8ff" />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={3} position={[5, 3, 4]} scale={[4, 4, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#3a6cff" position={[-5, -2, -3]} scale={[6, 6, 1]} />
          <Lightformer form="ring" intensity={1.2} position={[0, 6, 0]} scale={3} rotation-x={Math.PI / 2} />
          {/* 地球からの照り返し。金色の断熱材が、どの向きでも光って見えるように */}
          <Lightformer form="rect" intensity={0.55} color="#ffe2b0" position={[0, -2, 10]} scale={[10, 6, 1]} />
          <Lightformer form="rect" intensity={0.7} color="#9cc6ff" position={[0, -10, 0]} scale={[24, 24, 1]} rotation-x={-Math.PI / 2} />
        </Environment>
        <World {...props} />
        <EffectComposer>
          <Bloom intensity={0.6} luminanceThreshold={0.8} mipmapBlur />
          <Vignette offset={0.3} darkness={0.7} />
        </EffectComposer>
      </Canvas>
      <div
        ref={(el) => {
          labelRoot.current = el!;
        }}
        className="pointer-events-none absolute inset-0 overflow-hidden *:pointer-events-auto"
      />
    </div>
  );
}
