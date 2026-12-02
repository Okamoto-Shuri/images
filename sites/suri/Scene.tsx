"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { PAPER, suriState } from "./inks";

// シーンは「版分け」の色で描く。赤チャンネルが暗いほどインク1、緑チャンネルが暗いほどインク2が乗る。
// 最後のエフェクトで、それぞれを角度のちがう網点にして、紙の上に重ねて刷る（乗算）

const A = "#00ffff"; // インク1だけ
const B = "#ff00ff"; // インク2だけ
const AB = "#0000ff"; // 両方

const frag = /* glsl */ `
uniform vec3 ink1;
uniform vec3 ink2;
uniform vec3 paper;
uniform float cell;
uniform vec2 mis;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float dots(float cov, vec2 px, float ang) {
  mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 q = R * px / cell;
  float d = length(fract(q) - 0.5);
  float r = sqrt(clamp(cov, 0.0, 1.0)) * 0.72;
  float aa = 1.0 / cell;
  return 1.0 - smoothstep(r - aa, r + aa, d);
}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 px = gl_FragCoord.xy;
  vec3 a = pow(max(texture2D(inputBuffer, uv).rgb, 0.0), vec3(1.0 / 2.2));
  vec3 b = pow(max(texture2D(inputBuffer, uv + mis * texelSize).rgb, 0.0), vec3(1.0 / 2.2));
  float g = noise(px * 0.3) * 0.5 + noise(px * 0.05) * 0.5;
  float cA = (1.0 - a.r) * (0.8 + 0.34 * g);
  float cB = (1.0 - b.g) * (0.8 + 0.34 * (1.0 - g));
  vec3 col = paper;
  col *= mix(vec3(1.0), ink1, dots(cA, px, 0.2618) * 0.94);
  col *= mix(vec3(1.0), ink2, dots(cB, px + mis, 1.309) * 0.9);
  col *= 0.965 + 0.035 * noise(px * 1.4);
  outputColor = vec4(pow(col, vec3(2.2)), 1.0);
}
`;

const rgb = (hex: string) => new THREE.Vector3(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);

class RisoEffect extends Effect {
  constructor() {
    super("RisoEffect", frag, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ["ink1", new THREE.Uniform(rgb(suriState.ink1))],
        ["ink2", new THREE.Uniform(rgb(suriState.ink2))],
        ["paper", new THREE.Uniform(rgb(PAPER))],
        ["cell", new THREE.Uniform(8)],
        ["mis", new THREE.Uniform(new THREE.Vector2(3, 1))],
      ]),
    });
  }
}

/** 刷り上がった紙の柄。版分けの色（A / B / AB）で描く */
function useSheets() {
  return useMemo(() => {
    const make = (draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 362;
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 256, 362);
      draw(g);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const jp = getComputedStyle(document.documentElement).getPropertyValue("--f-jp").trim() || "sans-serif";
    return [
      make((g) => {
        g.fillStyle = A;
        g.beginPath();
        g.arc(150, 150, 90, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = B;
        g.font = `900 200px ${jp}`;
        g.textAlign = "center";
        g.fillText("刷", 118, 270);
      }),
      make((g) => {
        for (let y = 0; y < 362; y += 36) {
          g.fillStyle = A;
          g.fillRect(0, y, 256, 18);
        }
        g.fillStyle = B;
        g.font = `900 92px ${jp}`;
        g.fillText("ZINE", 18, 230);
      }),
      make((g) => {
        const gr = g.createRadialGradient(128, 180, 10, 128, 180, 170);
        gr.addColorStop(0, A);
        gr.addColorStop(1, "#fff");
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 362);
        g.fillStyle = B;
        for (let x = 0; x < 5; x++) for (let y = 0; y < 7; y++) g.fillRect(24 + x * 46, 24 + y * 48, 20, 20);
      }),
      make((g) => {
        g.fillStyle = A;
        g.fillRect(20, 30, 216, 140);
        g.fillStyle = AB;
        g.beginPath();
        g.moveTo(20, 170);
        g.lineTo(100, 90);
        g.lineTo(160, 140);
        g.lineTo(200, 110);
        g.lineTo(236, 170);
        g.fill();
        g.fillStyle = B;
        g.font = `900 40px ${jp}`;
        g.fillText("SURI PRINT", 20, 240);
        g.fillRect(20, 262, 216, 8);
        g.fillRect(20, 282, 150, 8);
      }),
    ];
  }, []);
}

const N = 11;
function Sheets() {
  const tex = useSheets();
  const refs = useRef<THREE.Mesh[]>([]);
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({ u: i / N, x: (Math.random() - 0.5) * 2, r: Math.random() * 6, s: 0.5 + Math.random() * 0.25 })), []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.4, 1.98, 8, 8);
    // 紙が少しだけ反るように、真ん中を持ち上げる
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 1.4 + 0.5) * Math.PI) * 0.08);
    g.computeVertexNormals();
    return g;
  }, []);
  useFrame((_, dt) => {
    const speed = 0.07 + Math.min(Math.abs(scrollState.velocity) * 0.012, 0.4);
    seeds.forEach((s, i) => {
      s.u += dt * speed;
      if (s.u > 1) {
        s.u -= 1;
        s.x = (Math.random() - 0.5) * 2;
      }
      const m = refs.current[i];
      if (!m) return;
      const u = s.u;
      // 胴から出て、宙に放り出され、手前へ落ちていく
      m.position.set(s.x * u * 5, -1.5 + 6.2 * u - 5.2 * u * u, 0.6 + u * 3.6);
      m.rotation.set(-Math.PI / 2 + u * 3.2 + s.r * 0.1, s.x * u * 2, s.r + u * s.x * 3);
      m.scale.setScalar(s.s * Math.min(1, u * 8));
    });
  });
  return (
    <>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m!)} geometry={geo}>
          <meshLambertMaterial map={tex[i % tex.length]} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );
}

function Drum() {
  const drum = useRef<THREE.Mesh>(null!);
  const rollers = useRef<THREE.Group>(null!);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#58c8ff";
    g.fillRect(0, 0, 512, 64);
    g.fillStyle = AB;
    for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 10, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useFrame((_, dt) => {
    const v = 0.8 + Math.min(Math.abs(scrollState.velocity) * 0.08, 5);
    drum.current.rotation.x -= dt * v;
    rollers.current.children.forEach((r) => (r.rotation.x += dt * v * 2.4));
  });
  return (
    <group position={[0, -0.2, -1]}>
      <mesh ref={drum} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[1.25, 1.25, 4.6, 48, 1]} />
        <meshLambertMaterial map={tex} />
      </mesh>
      {[-1.25, 1.25].map((y) => (
        <mesh key={y} position={[0, y * 0.2, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.18, 0.18, 5.2, 16]} />
          <meshLambertMaterial color={B} />
        </mesh>
      ))}
      <group ref={rollers} position={[0, -1.45, 0.5]}>
        {[-0.5, 0.5].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.22, 0.22, 4.4, 20]} />
            <meshLambertMaterial color="#ff66ff" />
          </mesh>
        ))}
      </group>
      <mesh position={[0, -1.8, 1.4]} rotation-x={-0.25}>
        <boxGeometry args={[3.2, 0.06, 2.2]} />
        <meshLambertMaterial color="#ffb0ff" />
      </mesh>
    </group>
  );
}

function Riso({ effect }: { effect: RisoEffect }) {
  const { gl, pointer } = useThree();
  const mis = useRef(3);
  useFrame((_, dt) => {
    const u = effect.uniforms;
    (u.get("ink1")!.value as THREE.Vector3).copy(rgb(suriState.ink1));
    (u.get("ink2")!.value as THREE.Vector3).copy(rgb(suriState.ink2));
    u.get("cell")!.value = suriState.lpi * gl.getPixelRatio();
    // 版ずれ：ふだんから少しずれていて、速くスクロールするほど大きくずれる
    const target = 3 + Math.min(Math.abs(scrollState.velocity) * 0.9, 26);
    mis.current = THREE.MathUtils.damp(mis.current, target, 5, dt);
    suriState.mis = mis.current;
    const dpr = gl.getPixelRatio();
    (u.get("mis")!.value as THREE.Vector2).set((mis.current + pointer.x * 4) * dpr, (mis.current * 0.45 + pointer.y * 3) * dpr);
  });
  return null;
}

function Rig() {
  useFrame((s, dt) => {
    s.camera.position.x = THREE.MathUtils.damp(s.camera.position.x, s.pointer.x * 0.6, 2, dt);
    s.camera.position.y = THREE.MathUtils.damp(s.camera.position.y, 0.8 + s.pointer.y * 0.3, 2, dt);
    s.camera.lookAt(0, 0.6, 0);
  });
  return null;
}

export default function Scene({ compact = false }: { compact?: boolean }) {
  const effect = useMemo(() => new RisoEffect(), []);
  useEffect(() => () => effect.dispose(), [effect]);
  return (
    <FixedCanvas flat camera={{ position: [0, 0.8, 9.5], fov: 40 }}>
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.95} />
      <directionalLight position={[3, 5, 4]} intensity={0.55} />
      <group position={compact ? [0, -1.1, -1.5] : [2.5, 0.35, 0]}>
        <Drum />
        <Sheets />
      </group>
      <Riso effect={effect} />
      <Rig />
      <EffectComposer multisampling={0}>
        <primitive object={effect} />
      </EffectComposer>
    </FixedCanvas>
  );
}
