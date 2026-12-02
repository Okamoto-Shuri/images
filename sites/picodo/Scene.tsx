"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, Effect } from "postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { PAL } from "./pixel";
import { picodoState } from "./state";

// 店先の3D。解像度を落として描き（dpr = 1 / ドットの大きさ）、最後に16色のパレットへディザリングして落とす

const P = (k: string) => PAL[k];

const paletteFrag = /* glsl */ `
uniform vec3 pal[16];
uniform float spread;

float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int i = x + y * 4;
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return m[i] / 16.0;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // パレットとの距離は sRGB で測る（見た目の近さに合わせる）
  vec3 c = pow(max(inputColor.rgb, 0.0), vec3(1.0 / 2.2));
  c += (bayer(gl_FragCoord.xy) - 0.5) * spread;
  vec3 best = pal[0];
  float bd = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 d = (c - pal[i]) * vec3(0.9, 1.2, 0.7);
    float e = dot(d, d);
    if (e < bd) { bd = e; best = pal[i]; }
  }
  outputColor = vec4(pow(best, vec3(2.2)), 1.0);
}
`;

class PaletteEffect extends Effect {
  constructor() {
    const pal = Object.values(PAL).map((h) => {
      const c = new THREE.Color(h);
      c.convertLinearToSRGB();
      return new THREE.Vector3(c.r, c.g, c.b);
    });
    super("PaletteEffect", paletteFrag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["pal", new THREE.Uniform(pal)],
        ["spread", new THREE.Uniform(0.075)],
      ]),
    });
  }
}

function useLabel(text: string, w: number, h: number, fg: string, bg: string, size: number, vertical = false) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--f-dot").trim() || "monospace";
    g.font = `${size}px ${fam}, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (vertical) [...text].forEach((ch, i, a) => g.fillText(ch, w / 2, h / 2 + (i - (a.length - 1) / 2) * size * 1.05));
    else g.fillText(text, w / 2, h / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    return t;
  }, [text, w, h, fg, bg, size, vertical]);
}

function Box({ p, s, c, e, ...rest }: { p: [number, number, number]; s: [number, number, number]; c: string; e?: number } & Omit<React.ComponentProps<"mesh">, "position" | "scale">) {
  return (
    <mesh position={p} castShadow receiveShadow {...rest}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.9} emissive={e ? c : "#000"} emissiveIntensity={e ?? 0} />
    </mesh>
  );
}

function Noren() {
  const panels = useRef<THREE.Mesh[]>([]);
  const tex = [useLabel("だ", 64, 128, P("7"), P("1"), 52), useLabel("が", 64, 128, P("7"), P("1"), 52), useLabel("し", 64, 128, P("7"), P("1"), 52)];
  useFrame((s) => {
    panels.current.forEach((m, i) => {
      if (m) m.rotation.x = Math.sin(s.clock.elapsedTime * 1.3 + i * 0.8) * 0.08 + picodoState.enter * 0.9;
    });
  });
  return (
    <group position={[0, 2.45, 1.02]}>
      {tex.map((t, i) => (
        <mesh key={i} ref={(m) => void (panels.current[i] = m!)} position={[(i - 1) * 0.62, 0, 0]} castShadow>
          <planeGeometry args={[0.58, 1.1]} />
          <meshStandardMaterial map={t} side={THREE.DoubleSide} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Shelves() {
  // 店の中の棚。色とりどりの箱を並べる
  const boxes = useMemo(() => {
    const cols = ["8", "9", "a", "b", "c", "e", "7", "d"];
    const out: { p: [number, number, number]; s: [number, number, number]; c: string }[] = [];
    let k = 0;
    for (const side of [-1, 1])
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 5; i++) {
          k++;
          out.push({ p: [side * 2.35, 0.55 + row * 0.62, -2.4 + i * 0.62], s: [0.4, 0.36 + (k % 3) * 0.06, 0.46], c: P(cols[(k * 5) % cols.length]) });
        }
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 7; i++) {
        k++;
        out.push({ p: [-1.8 + i * 0.6, 0.55 + row * 0.62, -2.72], s: [0.46, 0.36 + (k % 2) * 0.08, 0.36], c: P(cols[(k * 3) % cols.length]) });
      }
    return out;
  }, []);
  return (
    <group>
      {boxes.map((b, i) => (
        <Box key={i} p={b.p} s={b.s} c={b.c} />
      ))}
    </group>
  );
}

function Oba() {
  const g = useRef<THREE.Group>(null!);
  useFrame((s) => {
    g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.6) * 0.3;
  });
  return (
    <group ref={g} position={[0.9, 0, -1.6]}>
      <Box p={[0, 0.55, 0]} s={[0.6, 0.8, 0.45]} c={P("d")} />
      <mesh position={[0, 1.18, 0]} castShadow>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial color={P("f")} />
      </mesh>
      <mesh position={[0, 1.36, -0.06]}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color={P("6")} />
      </mesh>
    </group>
  );
}

function Gacha({ x, c }: { x: number; c: string }) {
  const caps = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ p: new THREE.Vector3((i % 3) * 0.16 - 0.16, Math.floor(i / 3) * 0.13 - 0.1, ((i * 7) % 3) * 0.1 - 0.1), c: P(["8", "a", "c", "b", "e", "9"][i % 6]) })), []);
  return (
    <group position={[x, 0, 2.1]}>
      <Box p={[0, 0.5, 0]} s={[0.6, 1, 0.55]} c={c} />
      <Box p={[0, 0.55, 0.29]} s={[0.22, 0.22, 0.04]} c={P("6")} />
      <group position={[0, 1.3, 0]}>
        <mesh>
          <sphereGeometry args={[0.34, 14, 12]} />
          <meshStandardMaterial color={P("7")} transparent opacity={0.35} roughness={0.2} />
        </mesh>
        {caps.map((k, i) => (
          <mesh key={i} position={k.p}>
            <sphereGeometry args={[0.08, 8, 6]} />
            <meshStandardMaterial color={k.c} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Cat() {
  const tail = useRef<THREE.Mesh>(null!);
  useFrame((s) => {
    tail.current.rotation.z = Math.sin(s.clock.elapsedTime * 2) * 0.4 - 0.6;
  });
  return (
    <group position={[-2.3, 0.62, 2.7]} rotation-y={0.4}>
      <Box p={[0, 0.14, 0]} s={[0.5, 0.26, 0.3]} c={P("9")} />
      <mesh position={[0.3, 0.26, 0]} castShadow>
        <sphereGeometry args={[0.15, 10, 8]} />
        <meshStandardMaterial color={P("9")} />
      </mesh>
      {[-0.07, 0.07].map((z) => (
        <mesh key={z} position={[0.33, 0.42, z]}>
          <coneGeometry args={[0.05, 0.1, 4]} />
          <meshStandardMaterial color={P("9")} />
        </mesh>
      ))}
      <mesh ref={tail} position={[-0.28, 0.2, 0]}>
        <boxGeometry args={[0.06, 0.35, 0.06]} />
        <meshStandardMaterial color={P("4")} />
      </mesh>
    </group>
  );
}

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(P("1")) },
          mid: { value: new THREE.Color(P("2")) },
          low: { value: new THREE.Color(P("9")) },
        },
        vertexShader: `varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vp;
          void main(){ float h = vp.y; vec3 c = h > 0.18 ? mix(mid, top, smoothstep(0.18, 0.6, h)) : mix(low, mid, smoothstep(-0.02, 0.18, h)); gl_FragColor = vec4(c, 1.0); }`,
      }),
    [],
  );
  return (
    <mesh material={mat}>
      <sphereGeometry args={[80, 24, 16]} />
    </mesh>
  );
}

function Clouds() {
  const g = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    g.current.children.forEach((c, i) => {
      c.position.x += dt * (0.25 + i * 0.05);
      if (c.position.x > 30) c.position.x = -30;
    });
  });
  return (
    <group ref={g}>
      {[
        [-12, 12, -30, 6],
        [4, 15, -34, 8],
        [18, 10, -28, 5],
        [-24, 16, -36, 7],
      ].map(([x, y, z, w], i) => (
        <group key={i} position={[x, y, z]}>
          <Box p={[0, 0, 0]} s={[w, 1, 1]} c={P("e")} e={0.6} />
          <Box p={[w * 0.15, 0.7, 0]} s={[w * 0.5, 0.8, 1]} c={P("f")} e={0.6} />
        </group>
      ))}
    </group>
  );
}

function Shop() {
  const sign = useLabel("だがし ピコ堂", 512, 96, P("8"), P("7"), 64);
  const wall = P("4");
  const stripes = Array.from({ length: 10 }, (_, i) => i);
  return (
    <group>
      {/* 1階（前が開いている） */}
      <Box p={[-2.85, 1.55, -1]} s={[0.3, 3.1, 4]} c={wall} />
      <Box p={[2.85, 1.55, -1]} s={[0.3, 3.1, 4]} c={wall} />
      <Box p={[0, 1.55, -2.95]} s={[6, 3.1, 0.1]} c={P("f")} />
      <Box p={[0, 0.05, -1]} s={[5.4, 0.1, 4]} c={P("5")} />
      <Box p={[0, 3.05, -1]} s={[6, 0.1, 4]} c={P("4")} />
      <Box p={[0.9, 0.45, -1.1]} s={[1.8, 0.9, 0.6]} c={P("4")} />
      <Shelves />
      <Oba />
      <pointLight position={[0, 2.4, -1]} intensity={6} distance={7} color={P("a")} />
      {/* 2階 */}
      <Box p={[0, 4.3, -1]} s={[6, 2.4, 4]} c={P("7")} />
      {[-1.6, 1.6].map((x) => (
        <group key={x}>
          <Box p={[x, 4.35, 1.02]} s={[1.4, 1, 0.06]} c={P("c")} e={0.4} />
          <Box p={[x, 4.35, 1.06]} s={[0.08, 1, 0.06]} c={P("7")} />
        </group>
      ))}
      {/* 屋根 */}
      <Box p={[0, 6, -0.1]} s={[6.8, 0.25, 2.8]} c={P("1")} rotation-x={0.45} />
      <Box p={[0, 6, -1.9]} s={[6.8, 0.25, 2.8]} c={P("1")} rotation-x={-0.45} />
      {/* 看板と日よけ */}
      <mesh position={[0, 3.55, 1.08]} castShadow>
        <boxGeometry args={[5, 0.9, 0.12]} />
        <meshStandardMaterial attach="material-0" color={P("7")} />
        <meshStandardMaterial attach="material-1" color={P("7")} />
        <meshStandardMaterial attach="material-2" color={P("7")} />
        <meshStandardMaterial attach="material-3" color={P("7")} />
        <meshStandardMaterial attach="material-4" map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.25} />
        <meshStandardMaterial attach="material-5" color={P("7")} />
      </mesh>
      {stripes.map((i) => (
        <Box key={i} p={[-2.7 + i * 0.6, 3.02, 1.55]} s={[0.6, 0.06, 1.1]} c={i % 2 ? P("7") : P("8")} rotation-x={0.35} />
      ))}
      <Noren />
      {/* 店先 */}
      <Box p={[-3.9, 0.8, 1.6]} s={[1, 1.6, 0.8]} c={P("7")} />
      <Box p={[-3.9, 1.0, 2.01]} s={[0.8, 1, 0.02]} c={P("c")} e={0.5} />
      <Gacha x={3.4} c={P("8")} />
      <Gacha x={4.2} c={P("c")} />
      <Box p={[-2.2, 0.45, 2.7]} s={[2, 0.12, 0.6]} c={P("8")} />
      {[-3, -1.4].map((x) => (
        <Box key={x} p={[x, 0.2, 2.7]} s={[0.1, 0.4, 0.5]} c={P("8")} />
      ))}
      <Cat />
      {[-5.3, 5.3].map((x) => (
        <group key={x} position={[x, 0, 2.2]}>
          <Box p={[0, 0.3, 0]} s={[0.6, 0.6, 0.6]} c={P("4")} />
          <mesh position={[0, 0.95, 0]} castShadow>
            <sphereGeometry args={[0.5, 8, 6]} />
            <meshStandardMaterial color={P("3")} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Street() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color={P("5")} />
      </mesh>
      <Box p={[0, 0.04, 2.6]} s={[40, 0.08, 3.4]} c={P("6")} />
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} p={[-22 + i * 4, 0.02, 7]} s={[2, 0.02, 0.25]} c={P("7")} />
      ))}
      {/* となりの家 */}
      <Box p={[-9, 2.5, -2]} s={[5.6, 5, 5]} c={P("d")} />
      <Box p={[-9, 5.2, -2]} s={[6, 0.3, 5.4]} c={P("1")} />
      <Box p={[9.2, 3.2, -2]} s={[6, 6.4, 5]} c={P("6")} />
      {[-10.5, -7.5].map((x) => (
        <Box key={x} p={[x, 3.4, 0.52]} s={[1.2, 1, 0.05]} c={P("a")} e={0.8} />
      ))}
      {[7.6, 10.8].map((x) =>
        [2, 4.6].map((y) => <Box key={`${x}${y}`} p={[x, y, 0.52]} s={[1.2, 1, 0.05]} c={y > 3 ? P("a") : P("1")} e={y > 3 ? 0.8 : 0} />),
      )}
      {/* 電柱 */}
      <mesh position={[7.4, 4.5, 4]} castShadow>
        <cylinderGeometry args={[0.14, 0.18, 9, 8]} />
        <meshStandardMaterial color={P("6")} />
      </mesh>
      <Box p={[7.4, 8.2, 4]} s={[2, 0.12, 0.12]} c={P("5")} />
      <mesh position={[0, 8.1, 4]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.02, 0.02, 40, 4]} />
        <meshBasicMaterial color={P("0")} />
      </mesh>
    </group>
  );
}

function Rig() {
  const look = useMemo(() => new THREE.Vector3(), []);
  const from = useMemo(() => ({ pos: new THREE.Vector3(6, 3.2, 13.5), look: new THREE.Vector3(-2.6, 2.6, 0) }), []);
  const to = useMemo(() => ({ pos: new THREE.Vector3(0, 1.75, 2.4), look: new THREE.Vector3(0, 1.6, -2) }), []);
  useFrame((s, dt) => {
    const t = THREE.MathUtils.smootherstep(picodoState.enter, 0, 1);
    const cam = s.camera;
    const px = s.pointer.x * (1 - t) * 0.8;
    const py = s.pointer.y * (1 - t) * 0.4;
    cam.position.set(
      THREE.MathUtils.damp(cam.position.x, THREE.MathUtils.lerp(from.pos.x, to.pos.x, t) + px, 4, dt),
      THREE.MathUtils.damp(cam.position.y, THREE.MathUtils.lerp(from.pos.y, to.pos.y, t) + py, 4, dt),
      THREE.MathUtils.damp(cam.position.z, THREE.MathUtils.lerp(from.pos.z, to.pos.z, t), 4, dt),
    );
    look.lerpVectors(from.look, to.look, t);
    cam.lookAt(look);
  });
  return null;
}

export default function Scene({ pixel }: { pixel: number }) {
  const effect = useMemo(() => new PaletteEffect(), []);
  useEffect(() => () => effect.dispose(), [effect]);
  return (
    <FixedCanvas shadows dpr={1 / pixel} camera={{ position: [6, 3.2, 13.5], fov: 36 }} gl={{ antialias: false }}>
      <Sky />
      <fog attach="fog" args={[P("2"), 34, 70]} />
      <hemisphereLight args={[P("f"), P("1"), 1.2]} />
      <directionalLight position={[-10, 6, 8]} intensity={2.8} color={P("f")} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={10} shadow-camera-bottom={-6} />
      <mesh position={[-30, 4, -40]}>
        <sphereGeometry args={[4, 16, 12]} />
        <meshBasicMaterial color={P("a")} fog={false} />
      </mesh>
      <Clouds />
      <Street />
      <Shop />
      <Rig />
      <EffectComposer multisampling={0}>
        <primitive object={effect} />
      </EffectComposer>
    </FixedCanvas>
  );
}
