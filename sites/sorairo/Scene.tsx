"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";
import { SCREEN, drawScreen } from "./screen";
import { aeroState } from "./state";

// 透けるボディの折りたたみケータイと、空に浮かぶシャボン玉。画面は 2D Canvas で描いて貼る

const font = () => getComputedStyle(document.documentElement).getPropertyValue("--f-rounded").trim() || "sans-serif";

function useKeypad() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 384;
    const g = c.getContext("2d")!;
    const f = font();
    const key = (x: number, y: number, w: number, h: number, top: string, bot: string) => {
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, top);
      gr.addColorStop(1, bot);
      g.fillStyle = gr;
      g.beginPath();
      g.roundRect(x, y, w, h, h / 2.4);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.7)";
      g.beginPath();
      g.roundRect(x + 4, y + 3, w - 8, h * 0.38, h / 4);
      g.fill();
    };
    // 十字キーと決定ボタン
    const dg = g.createRadialGradient(128, 70, 10, 128, 70, 56);
    dg.addColorStop(0, "#ffffff");
    dg.addColorStop(1, "#b8d4e6");
    g.fillStyle = dg;
    g.beginPath();
    g.arc(128, 70, 52, 0, Math.PI * 2);
    g.fill();
    key(108, 50, 40, 40, "#8fe0ff", "#2a9ae0");
    g.fillStyle = "#5a7a90";
    [
      [128, 26],
      [128, 114],
      [84, 70],
      [172, 70],
    ].forEach(([x, y]) => {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    });
    key(14, 30, 56, 30, "#ffffff", "#c7dbe8");
    key(186, 30, 56, 30, "#ffffff", "#c7dbe8");
    key(14, 88, 56, 30, "#b6f59a", "#3fbf3a");
    key(186, 88, 56, 30, "#ffb3b3", "#f04a4a");
    const labels = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
    const kana = [".@", "あ", "か", "さ", "た", "な", "は", "ま", "や", "", "わ", ""];
    labels.forEach((l, i) => {
      const x = 16 + (i % 3) * 78;
      const y = 150 + Math.floor(i / 3) * 56;
      key(x, y, 68, 44, "#ffffff", "#d3e3ee");
      g.fillStyle = "#1c4a6e";
      g.font = `900 20px ${f}`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(l, x + 12, y + 23);
      g.font = `bold 11px ${f}`;
      g.fillStyle = "#6a8aa0";
      g.fillText(kana[i], x + 36, y + 24);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
}

function Phone({ compact }: { compact: boolean }) {
  const root = useRef<THREE.Group>(null!);
  const hinge = useRef<THREE.Group>(null!);
  const body = useRef<THREE.MeshPhysicalMaterial>(null!);
  const lidMat = useRef<THREE.MeshPhysicalMaterial>(null!);
  const keypad = useKeypad();
  const screen = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = SCREEN.W;
    c.height = SCREEN.H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { c, g: c.getContext("2d")!, t, f: font() };
  }, []);
  const col = useMemo(() => new THREE.Color(), []);
  const spinY = useRef(0);

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    const a = aeroState;
    // 画面
    drawScreen(screen.g, performance.now() / 1000, screen.f);
    screen.t.needsUpdate = true;
    // ボディの色
    col.set(a.color);
    for (const m of [body.current, lidMat.current]) {
      m.color.lerp(col, 1 - Math.exp(-dt * 6));
      m.attenuationColor.copy(m.color);
    }
    // 開く：ヒンジを π（閉）から少し後ろへ倒れた角度（開）まで
    const o = THREE.MathUtils.smootherstep(a.open, 0, 1);
    hinge.current.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.985, -0.22, o);
    // 色の章ではくるくる回し、デコメの章では正面を向く
    spinY.current += dt * a.spin * 1.4;
    const yaw = THREE.MathUtils.lerp(0.55, 0.12, o) + spinY.current * (1 - a.front) + s.pointer.x * 0.15;
    if (a.front > 0.5) spinY.current = THREE.MathUtils.damp(spinY.current, Math.round(spinY.current / (Math.PI * 2)) * Math.PI * 2, 4, dt);
    const r = root.current;
    r.rotation.y = THREE.MathUtils.damp(r.rotation.y, yaw * (1 - a.front) + a.front * 0.05, 5, dt);
    r.rotation.x = THREE.MathUtils.damp(r.rotation.x, -0.08 - s.pointer.y * 0.1 + o * 0.12, 4, dt);
    r.rotation.z = THREE.MathUtils.damp(r.rotation.z, (1 - o) * 0.18, 4, dt);
    const baseX = compact ? 0 : 2.1;
    const x = baseX + a.away * (compact ? 0 : 1.2);
    const sc = (compact ? 0.62 : 0.8) * (1 + a.front * 0.08) * (1 - a.away * 0.3);
    // 閉じているときは下半分だけなので、そのぶん持ち上げて真ん中に置く
    const y = (compact ? -0.9 : 0) + Math.sin(t * 1.2) * 0.06 + (1 - o) * 0.95 * sc + a.away * 1.3;
    r.position.x = THREE.MathUtils.damp(r.position.x, x, 4, dt);
    r.position.y = THREE.MathUtils.damp(r.position.y, y, 4, dt);
    r.scale.setScalar(THREE.MathUtils.damp(r.scale.x, sc, 4, dt));
  });

  const skeleton = { transmission: 0.82, thickness: 0.7, roughness: 0.14, ior: 1.42, clearcoat: 1, clearcoatRoughness: 0.08, attenuationDistance: 0.9 };
  return (
    <group ref={root}>
      {/* 下半分（キー側） */}
      <group position={[0, -0.95, 0]}>
        <RoundedBox args={[1, 1.9, 0.2]} radius={0.09} smoothness={5}>
          <meshPhysicalMaterial ref={body} color={aeroState.color} {...skeleton} />
        </RoundedBox>
        {/* 透けて見える基板 */}
        <mesh position={[0, 0.02, -0.02]}>
          <boxGeometry args={[0.78, 1.62, 0.03]} />
          <meshStandardMaterial color="#2f9a5a" roughness={0.6} />
        </mesh>
        {[
          [-0.2, 0.4, 0.22, 0.18],
          [0.18, 0.35, 0.16, 0.24],
          [-0.12, -0.2, 0.3, 0.14],
          [0.2, -0.5, 0.14, 0.14],
          [-0.22, -0.6, 0.1, 0.2],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.005]}>
            <boxGeometry args={[w, h, 0.03]} />
            <meshStandardMaterial color={i % 2 ? "#222" : "#c9b37a"} metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, -0.12, 0.102]}>
          <planeGeometry args={[0.88, 1.32]} />
          <meshStandardMaterial map={keypad} transparent roughness={0.25} />
        </mesh>
      </group>
      {/* ヒンジ */}
      <mesh position={[0, 0, 0.1]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.09, 0.09, 0.62, 24]} />
        <meshStandardMaterial color="#e6eef5" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* 上半分（画面側） */}
      <group ref={hinge} position={[0, 0, 0.17]}>
        <group position={[0, 0.95, 0]}>
          <RoundedBox args={[1, 1.9, 0.14]} radius={0.07} smoothness={5}>
            <meshPhysicalMaterial ref={lidMat} color={aeroState.color} {...skeleton} />
          </RoundedBox>
          <mesh position={[0, 0.06, 0.071]}>
            <planeGeometry args={[0.86, 1.22]} />
            <meshStandardMaterial color="#0b1a24" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.06, 0.073]}>
            <planeGeometry args={[0.78, 1.04]} />
            <meshBasicMaterial map={screen.t} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.8, 0.072]}>
            <planeGeometry args={[0.2, 0.03]} />
            <meshBasicMaterial color="#1a2a36" />
          </mesh>
          {/* 外側の小さな画面と、アンテナ */}
          <mesh position={[0, 0.35, -0.072]} rotation-y={Math.PI}>
            <circleGeometry args={[0.16, 32]} />
            <meshStandardMaterial color="#0b1a24" emissive="#2fc0ff" emissiveIntensity={0.35} roughness={0.1} />
          </mesh>
          <mesh position={[0.36, 1.06, -0.02]}>
            <cylinderGeometry args={[0.035, 0.045, 0.28, 16]} />
            <meshStandardMaterial color="#e6eef5" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0.36, 1.22, -0.02]}>
            <sphereGeometry args={[0.05, 16, 12]} />
            <meshPhysicalMaterial color="#ff7ac0" roughness={0.1} clearcoat={1} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

const BUBBLES = 24;
function Bubbles() {
  const refs = useRef<THREE.Mesh[]>([]);
  const data = useMemo(
    () =>
      Array.from({ length: BUBBLES }, () => ({
        x: (Math.random() - 0.5) * 13,
        y: (Math.random() - 0.5) * 10,
        z: -3 + Math.random() * 3.5,
        r: 0.15 + Math.random() * 0.45,
        v: 0.2 + Math.random() * 0.4,
        ph: Math.random() * 6,
        pop: -1,
      })),
    [],
  );
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    data.forEach((b, i) => {
      const m = refs.current[i];
      if (!m) return;
      b.y += dt * b.v;
      if (b.y > 6.5) {
        b.y = -6.5;
        b.x = (Math.random() - 0.5) * 13;
      }
      let sc = b.r;
      const mat = m.material as THREE.MeshPhysicalMaterial;
      if (b.pop >= 0) {
        // はじけたら膨らんで消え、下から生まれなおす
        b.pop += dt * 4;
        sc = b.r * (1 + b.pop * 0.6);
        mat.opacity = 0.35 * (1 - b.pop);
        if (b.pop >= 1) {
          b.pop = -1;
          b.y = -6.5;
          mat.opacity = 0.35;
        }
      }
      m.position.set(b.x + Math.sin(t * 0.6 + b.ph) * 0.4, b.y, b.z);
      m.scale.setScalar(sc);
    });
  });
  const pop = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (data[i].pop < 0) data[i].pop = 0;
  };
  return (
    <>
      {data.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => void (refs.current[i] = m!)}
          onClick={pop(i)}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <sphereGeometry args={[1, 32, 24]} />
          <meshPhysicalMaterial transparent opacity={0.35} roughness={0} iridescence={1} iridescenceIOR={1.35} iridescenceThicknessRange={[120, 800]} clearcoat={1} envMapIntensity={1.6} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

export default function Scene({ compact }: { compact: boolean }) {
  return (
    <FixedCanvas camera={{ position: [0, 0, 7.5], fov: 38 }} gl={{ alpha: true }}>
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 6, 5]} intensity={1.6} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 6, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#9fe6ff" position={[-6, 1, 1]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#fff2c4" position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[6, 4, 1]} />
        <Lightformer form="ring" intensity={2} position={[0, 0, 6]} scale={3} />
      </Environment>
      <Bubbles />
      <Phone compact={compact} />
    </FixedCanvas>
  );
}
