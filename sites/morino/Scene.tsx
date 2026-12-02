"use client";

import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { FOX, circle, hills, house, paperTexture, pine, rect, shape, waves } from "./paper";
import { bookState } from "./state";

// 飛び出す絵本。本は机の上に開いて置かれ、背（x = 0）を軸に表紙とページがめくれる。
// 見開きの切り絵は手前を向いて立ち、開きぐあい o（0〜1）に合わせて奥へ倒れる

const W = 3.2;
const D = 4.2;
const TOP = 0.18;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => THREE.MathUtils.smootherstep(clamp(v), 0, 1);

/** 見開きの地の絵（左右2ページぶん） */
function useSpreadArt() {
  return useMemo(() => {
    const make = (draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 672;
      const g = c.getContext("2d")!;
      draw(g);
      // 綴じ目の影と、紙の端
      const gut = g.createLinearGradient(452, 0, 572, 0);
      gut.addColorStop(0, "rgba(60,40,20,0)");
      gut.addColorStop(0.5, "rgba(60,40,20,0.28)");
      gut.addColorStop(1, "rgba(60,40,20,0)");
      g.fillStyle = gut;
      g.fillRect(452, 0, 120, 672);
      return c;
    };
    const blobs = (g: CanvasRenderingContext2D, color: string, n: number, seed: number) => {
      let s = seed;
      const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        g.beginPath();
        g.ellipse(r() * 1024, r() * 672, 6 + r() * 30, 4 + r() * 14, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    };
    return [
      make((g) => {
        g.fillStyle = "#cfe3b4";
        g.fillRect(0, 0, 1024, 672);
        blobs(g, "#bdd8a0", 60, 3);
        g.strokeStyle = "#efe2c4";
        g.lineWidth = 60;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(80, 660);
        g.bezierCurveTo(300, 480, 700, 560, 900, 300);
        g.stroke();
        blobs(g, "#f4ecdc", 30, 9);
        blobs(g, "#e8a0a8", 18, 21);
      }),
      make((g) => {
        const gr = g.createLinearGradient(0, 0, 0, 672);
        gr.addColorStop(0, "#1d2d50");
        gr.addColorStop(1, "#34507a");
        g.fillStyle = gr;
        g.fillRect(0, 0, 1024, 672);
        g.strokeStyle = "rgba(244,236,220,0.35)";
        g.lineWidth = 3;
        for (let i = 0; i < 26; i++) {
          const y = 40 + i * 24;
          g.beginPath();
          for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 4);
          g.stroke();
        }
        g.fillStyle = "rgba(243,213,122,0.55)";
        for (let i = 0; i < 12; i++) g.fillRect(700 + Math.sin(i) * 20, 60 + i * 44, 50 - i * 2, 6);
      }),
      make((g) => {
        g.fillStyle = "#a9cf8f";
        g.fillRect(0, 0, 1024, 672);
        g.fillStyle = "#d9d2c3";
        g.fillRect(0, 250, 1024, 300);
        g.fillStyle = "#8f8a82";
        g.fillRect(0, 310, 1024, 180);
        g.fillStyle = "#f4ecdc";
        for (let x = 20; x < 1024; x += 90) g.fillRect(x, 396, 50, 8);
        for (let i = 0; i < 6; i++) g.fillRect(620, 316 + i * 30, 90, 16);
        blobs(g, "#8fbf8a", 20, 5);
      }),
    ];
  }, []);
}

function useHalfTex(canvas: HTMLCanvasElement, half: "L" | "R" | "Lback") {
  return useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (half === "L") t.repeat.set(0.5, 1);
    if (half === "R") (t.repeat.set(0.5, 1), t.offset.set(0.5, 0));
    // めくったページの裏は、ひっくり返って左に着地するので、左右と上下を反転して貼る
    if (half === "Lback") (t.repeat.set(-0.5, -1), t.offset.set(0.5, 1));
    return t;
  }, [canvas, half]);
}

/** ページ1枚ぶんの平面（x = 0 から x = W まで、上向き）。back なら下向き */
function usePageGeo(back = false) {
  return useMemo(() => {
    const g = new THREE.PlaneGeometry(W, D);
    g.rotateX(back ? Math.PI / 2 : -Math.PI / 2);
    g.translate(W / 2, 0, 0);
    return g;
  }, [back]);
}

type LayerSpec = { z: number; parts: { pts: [number, number][][]; holes?: [number, number][][]; color: string; key?: string }[] };

function useLayers(paper: THREE.Texture) {
  return useMemo(() => {
    const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, map: paper, roughness: 0.95, side: THREE.DoubleSide });
    const geo = (pts: [number, number][][], seed: number, holes: [number, number][][] = []) =>
      new THREE.ExtrudeGeometry(
        pts.map((p, i) => shape(p, seed + i, i === 0 ? holes : [])),
        { depth: 0.014, bevelEnabled: false, curveSegments: 4 },
      );
    const star = (cx: number, cy: number, r: number): [number, number][] =>
      Array.from({ length: 10 }, (_, i) => [cx + Math.cos((i / 10) * Math.PI * 2 + Math.PI / 2) * (i % 2 ? r * 0.45 : r), cy + Math.sin((i / 10) * Math.PI * 2 + Math.PI / 2) * (i % 2 ? r * 0.45 : r)]);
    const fox = (x: number, s: number) => FOX.map(([a, b]) => [x + a * s, b * s] as [number, number]);
    const cloud = (x: number, y: number, s: number) => [circle(x, y, 0.28 * s), circle(x + 0.3 * s, y + 0.1 * s, 0.34 * s), circle(x + 0.62 * s, y, 0.26 * s)];
    const spreads: LayerSpec[][] = [
      [
        { z: -1.8, parts: [{ pts: [circle(1.7, 1.75, 0.42)], color: "#f3c969" }] },
        { z: -1.6, parts: [{ pts: [hills(6.2, 3, 1.8, 4)], color: "#2f5d50" }] },
        { z: -0.9, parts: [{ pts: [pine(-2.4, 0.9, 1.8), pine(-1.5, 0.8, 1.45), pine(-0.35, 1.05, 2.05), pine(0.95, 0.8, 1.55), pine(2.2, 0.95, 1.9)], color: "#4f8a6b" }] },
        { z: -0.2, parts: [{ pts: [fox(0, 1.35)], color: "#e07b39", key: "fox" }] },
        { z: 0.3, parts: [{ pts: [hills(6.2, 5, 0.55, 8)], color: "#8fbf8a" }] },
        {
          z: 0.95,
          parts: [
            { pts: [[[1.9, 0], [1.96, 0], [1.96, 0.18], [1.9, 0.18]], [[2.4, 0], [2.46, 0], [2.46, 0.14], [2.4, 0.14]]], color: "#f4ecdc" },
            { pts: [circle(1.93, 0.2, 0.16).filter(([, y]) => y >= 0.2), circle(2.43, 0.15, 0.12).filter(([, y]) => y >= 0.15)], color: "#d9543f" },
          ],
        },
      ],
      [
        { z: -1.9, parts: [{ pts: [rect(-3.05, 0, 6.1, 2.35)], color: "#22335e" }] },
        { z: -1.8, parts: [{ pts: [star(-2.2, 1.9, 0.1), star(-1.1, 2.1, 0.07), star(-0.2, 1.7, 0.09), star(0.6, 2.05, 0.06), star(2.4, 1.95, 0.08), star(-2.7, 1.4, 0.06)], color: "#f3d57a" }] },
        { z: -1.75, parts: [{ pts: [circle(1.4, 1.1, 0.42)], color: "#f3d57a", key: "moon" }] },
        { z: -1.0, parts: [{ pts: [waves(6.2, 0.9, 3)], color: "#34507a" }] },
        {
          z: -0.3,
          parts: [
            { pts: [[[-0.3, 0.25], [0.9, 0.25], [0.7, 0], [-0.1, 0]]], color: "#8a5a3c" },
            { pts: [[[0.28, 0.3], [0.28, 1.3], [0.8, 0.34]]], color: "#f4ecdc" },
            { pts: [[[0.2, 0.3], [0.2, 0.9], [-0.15, 0.34]]], color: "#d9543f" },
          ],
        },
        { z: 0.4, parts: [{ pts: [waves(6.2, 0.55, 4, 1.2)], color: "#4b6fa3" }] },
        { z: 1.0, parts: [{ pts: [waves(6.2, 0.32, 5, 2.4)], color: "#6f93c4" }] },
      ],
      [
        { z: -1.8, parts: [{ pts: [...cloud(-2.4, 1.8, 1), ...cloud(0.8, 2.0, 0.8)], color: "#f4ecdc" }] },
        { z: -1.65, parts: [{ pts: [hills(6.2, 2, 1.35, 12)], color: "#a9cf8f" }] },
        ...[
          [-2.9, 0.9, 0.85, 0.5, "#d9543f"],
          [-1.8, 0.8, 1.1, 0.45, "#f3d57a"],
          [-0.8, 1.0, 0.8, 0.55, "#7fb0d8"],
          [0.4, 0.85, 1.25, 0.4, "#f4ecdc"],
          [1.5, 1.0, 0.9, 0.55, "#b48ad0"],
        ].map(([x, w, h, r, c], i) => {
          const hs = house(x as number, w as number, h as number, r as number);
          return { z: -1.0 + i * 0.02, parts: [{ pts: [hs.outline], holes: hs.holes, color: c as string }] };
        }),
        { z: -0.25, parts: [{ pts: [fox(-1.8, 1.1)], color: "#e07b39" }, { pts: [pine(2.3, 0.8, 1.3)], color: "#4f8a6b" }] },
        {
          z: 0.35,
          parts: [
            { pts: [[[-0.8, 0.12], [0.8, 0.12], [0.84, 0.7], [-0.8, 0.7]]], holes: [rect(-0.66, 0.4, 0.34, 0.2), rect(-0.22, 0.4, 0.34, 0.2), rect(0.22, 0.4, 0.34, 0.2)], color: "#e0b43a", key: "bus" },
            { pts: [circle(-0.45, 0.12, 0.13), circle(0.45, 0.12, 0.13)], color: "#3a3a3a", key: "bus" },
          ],
        },
        { z: 1.0, parts: [{ pts: [hills(6.2, 7, 0.3, 17)], color: "#8fbf8a" }] },
      ],
    ];
    return spreads.map((layers, si) =>
      layers.map((l, li) => ({
        z: l.z,
        parts: l.parts.map((p, pi) => ({ geo: geo(p.pts, si * 100 + li * 10 + pi, p.holes), mat: mat(p.color), key: p.key })),
      })),
    );
  }, [paper]);
}

function Spread({ layers, open, pull }: { layers: ReturnType<typeof useLayers>[number]; open: () => number; pull: () => number }) {
  const refs = useRef<THREE.Group[]>([]);
  const movers = useRef<{ m: THREE.Mesh; key: string }[]>([]);
  useFrame(() => {
    const o = open();
    const p = pull();
    refs.current.forEach((g, i) => {
      if (!g) return;
      // 奥の層ほど少し遅れて立ち上がる
      const k = smooth(o * 1.3 - (layers.length - 1 - i) * 0.05);
      g.rotation.x = -(1 - k) * (Math.PI / 2 - 0.02);
      g.visible = o > 0.01;
    });
    movers.current.forEach(({ m, key }) => {
      if (key === "fox") m.position.x = THREE.MathUtils.lerp(-2.2, 1.1, p);
      if (key === "moon") m.position.y = p * 0.95;
      if (key === "bus") m.position.x = THREE.MathUtils.lerp(-2.1, 2.1, p);
    });
  });
  return (
    <>
      {layers.map((l, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g!)} position={[0, TOP + 0.005, l.z]}>
          {l.parts.map((p, j) => (
            <mesh
              key={j}
              geometry={p.geo}
              material={p.mat}
              castShadow
              receiveShadow
              ref={(m) => {
                if (m && p.key && !movers.current.some((x) => x.m === m)) movers.current.push({ m, key: p.key });
              }}
            />
          ))}
        </group>
      ))}
    </>
  );
}

function Board({ children }: { children?: ReactNode }) {
  return (
    <>
      <mesh position={[W / 2, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.12, 0.06, D + 0.16]} />
        <meshStandardMaterial color="#2f5d50" roughness={0.8} />
      </mesh>
      <mesh position={[W / 2 - 0.02, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[W - 0.04, 0.12, D - 0.04]} />
        <meshStandardMaterial color="#f1e8d6" roughness={1} />
      </mesh>
      {children}
    </>
  );
}

function useCover() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 672;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2f5d50";
    g.fillRect(0, 0, 512, 672);
    g.fillStyle = "#f4ecdc";
    g.fillRect(40, 40, 432, 592);
    g.fillStyle = "#4f8a6b";
    g.beginPath();
    g.moveTo(40, 520);
    [80, 150, 220, 300, 380, 472].forEach((x, i) => g.lineTo(x, i % 2 ? 380 : 450));
    g.lineTo(472, 632);
    g.lineTo(40, 632);
    g.fill();
    g.fillStyle = "#e07b39";
    g.beginPath();
    FOX.forEach(([x, y], i) => (i ? g.lineTo(256 + x * 190, 560 - y * 190) : g.moveTo(256 + x * 190, 560 - y * 190)));
    g.fill();
    const jp = getComputedStyle(document.documentElement).getPropertyValue("--f-maru").trim() || "sans-serif";
    g.fillStyle = "#2f5d50";
    g.textAlign = "center";
    g.font = `900 40px ${jp}`;
    g.fillText("もりのなかの", 256, 160);
    g.font = `900 58px ${jp}`;
    g.fillText("ちいさなきつね", 256, 236);
    g.font = `700 22px ${jp}`;
    g.fillText("しかけえほん ・ 森ノ書房", 256, 300);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    // 表紙は閉じたときに半回転した向きで上を向くので、絵も半回転させておく
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI;
    return t;
  }, []);
}

function Book({ compact }: { compact: boolean }) {
  const paper = useMemo(() => paperTexture(), []);
  const arts = useSpreadArt();
  const layers = useLayers(paper);
  const cover = useCover();
  const left = useRef<THREE.Group>(null!);
  const leaves = [useRef<THREE.Group>(null!), useRef<THREE.Group>(null!)];
  const leftBase = useRef<THREE.Mesh>(null!);
  const rightBase = useRef<THREE.Mesh>(null!);
  const root = useRef<THREE.Group>(null!);
  const geoTop = usePageGeo(false);
  const geoBack = usePageGeo(true);
  const texL = [useHalfTex(arts[0], "L"), useHalfTex(arts[1], "L"), useHalfTex(arts[2], "L")];
  const texR = [useHalfTex(arts[0], "R"), useHalfTex(arts[1], "R"), useHalfTex(arts[2], "R")];
  const texB = [useHalfTex(arts[1], "Lback"), useHalfTex(arts[2], "Lback")];
  const coverGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W + 0.1, D + 0.14);
    g.rotateX(Math.PI / 2);
    // 表紙は、閉じたときに上を向く面（開いたときの下の面）に貼る
    g.translate(-W / 2, -0.001, 0);
    return g;
  }, []);

  const phase = () => {
    const p = bookState.p;
    return { c: clamp(p), t1: clamp(p - 1), t2: clamp(p - 2) };
  };

  useFrame((s, dt) => {
    const { c, t1, t2 } = phase();
    left.current.rotation.z = -Math.PI * (1 - smooth(c)) * 0.995;
    leaves[0].current.rotation.z = Math.PI * smooth(t1) * 0.995;
    leaves[1].current.rotation.z = Math.PI * smooth(t2) * 0.995;
    leaves[0].current.visible = t1 > 0 && t1 < 1;
    leaves[1].current.visible = t2 > 0 && t2 < 1;
    const li = t2 >= 1 ? 2 : t1 >= 1 ? 1 : 0;
    const ri = t2 > 0 ? 2 : t1 > 0 ? 1 : 0;
    (leftBase.current.material as THREE.MeshStandardMaterial).map = texL[li];
    (rightBase.current.material as THREE.MeshStandardMaterial).map = texR[ri];
    // カメラ：閉じているあいだは右半分（表紙）に寄せる
    const tx = (1 - smooth(c)) * (W / 2);
    const r = root.current;
    r.position.x = THREE.MathUtils.damp(r.position.x, (compact ? 0 : 1.15) - tx, 4, dt);
    r.rotation.y = THREE.MathUtils.damp(r.rotation.y, s.pointer.x * 0.06, 3, dt);
    s.camera.position.x = THREE.MathUtils.damp(s.camera.position.x, s.pointer.x * 0.4, 2, dt);
    s.camera.lookAt(0, 0.6, -0.1);
  });

  const o0 = () => {
    const { c, t1 } = phase();
    return smooth((c - 0.35) / 0.65) * (1 - smooth(t1 * 2));
  };
  const o1 = () => {
    const { t1, t2 } = phase();
    return smooth(t1 * 2 - 1) * (1 - smooth(t2 * 2));
  };
  const o2 = () => smooth(phase().t2 * 2 - 1);

  return (
    <group ref={root}>
      {/* 右半分（裏表紙とページ） */}
      <Board />
      <mesh ref={rightBase} geometry={geoTop} position={[0, TOP + 0.002, 0]} receiveShadow>
        <meshStandardMaterial map={texR[0]} roughness={1} />
      </mesh>
      {/* 左半分（表紙）。背を軸にめくれる */}
      <group ref={left} position={[0, TOP, 0]}>
        <group position={[0, -TOP, 0]} scale={[-1, 1, 1]}>
          <Board />
        </group>
        <mesh ref={leftBase} geometry={geoTop} position={[-W, 0.002, 0]} receiveShadow>
          <meshStandardMaterial map={texL[0]} roughness={1} />
        </mesh>
        <mesh geometry={coverGeo} position={[0, -TOP, 0]}>
          <meshStandardMaterial map={cover} roughness={0.85} />
        </mesh>
      </group>
      {/* めくれるページ */}
      {[0, 1].map((k) => (
        <group key={k} ref={leaves[k]} position={[0, TOP + 0.004 + k * 0.001, 0]}>
          <mesh geometry={geoTop} castShadow>
            <meshStandardMaterial map={texR[k]} roughness={1} />
          </mesh>
          <mesh geometry={geoBack}>
            <meshStandardMaterial map={texB[k]} roughness={1} />
          </mesh>
        </group>
      ))}
      <Spread layers={layers[0]} open={o0} pull={() => bookState.pull[0]} />
      <Spread layers={layers[1]} open={o1} pull={() => bookState.pull[1]} />
      <Spread layers={layers[2]} open={o2} pull={() => bookState.pull[2]} />
    </group>
  );
}

export default function Scene({ compact }: { compact: boolean }) {
  return (
    <FixedCanvas shadows="variance" camera={{ position: [0, 8.2, 8.8], fov: compact ? 50 : 36 }}>
      <color attach="background" args={["#e9dcc4"]} />
      <hemisphereLight args={["#fff8ec", "#cdb99a", 1.1]} />
      <directionalLight position={[-4, 9, 6]} intensity={2.1} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-radius={8} shadow-blurSamples={16} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-bias={-0.0004} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#e2d3b8" roughness={1} />
      </mesh>
      <group position={compact ? [0, 0, 0.6] : [0, 0, 0]} scale={compact ? 0.62 : 1}>
        <Book compact={compact} />
      </group>
    </FixedCanvas>
  );
}
