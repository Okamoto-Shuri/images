"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { atlasState } from "./state";

const BG = "#0c1633";
const W = 2;
const H = 2.8;
const PAGES = 10;
const SEG = 24;

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 本文の行と図版を描いたページのテクスチャ */
function pageTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 716;
  const g = c.getContext("2d")!;
  const rand = mulberry(3);
  g.fillStyle = "#f5efe0";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1b2a55";
  g.fillRect(48, 56, 220, 22);
  g.fillStyle = "rgba(27,42,85,0.35)";
  let y = 112;
  while (y < 660) {
    if (y > 300 && y < 330) {
      // 図版：円と線で描いた簡単な図
      g.strokeStyle = "#e0a42e";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(150, 400, 60, 0, Math.PI * 2);
      g.moveTo(210, 400);
      g.lineTo(330, 360);
      g.lineTo(420, 430);
      g.stroke();
      g.fillStyle = "#e0a42e";
      [330, 420].forEach((x, i) => {
        g.beginPath();
        g.arc(x, i ? 430 : 360, 14, 0, Math.PI * 2);
        g.fill();
      });
      g.fillStyle = "rgba(27,42,85,0.35)";
      y = 500;
      continue;
    }
    g.fillRect(48, y, 416 * (0.55 + rand() * 0.45), 9);
    y += 24;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function Page({ index, tex }: { index: number; tex: THREE.Texture }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, H, SEG, 1);
    g.translate(W / 2, 0, 0);
    return g;
  }, []);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo]);
  const angle = useRef(0);

  useFrame((state, dt) => {
    // ページごとに少しずつずらしてめくる（複数枚が同時に宙に浮く）
    const f = atlasState.flip * (PAGES + 2) - index;
    let p = THREE.MathUtils.clamp(f / 3, 0, 1);
    if (index === 0 && atlasState.flip === 0) p = 0.04 + Math.sin(state.clock.elapsedTime * 1.2) * 0.03;
    const target = THREE.MathUtils.smootherstep(p, 0, 1) * Math.PI;
    angle.current = THREE.MathUtils.damp(angle.current, target, 6, dt);
    const th = angle.current;
    // 右に残っているページほど上、めくり終えたページは左で重なる順に上へ
    const lift = THREE.MathUtils.lerp((PAGES - index) * 0.006, index * 0.006, th / Math.PI) + 0.004;
    const pos = geo.attributes.position.array as Float32Array;
    for (let v = 0; v < pos.length; v += 3) {
      const x = base[v];
      // 外側ほど遅れてついてくるので、紙がしなって見える
      const phi = th - 0.55 * Math.sin(th) * (x / W);
      pos[v] = Math.cos(phi) * x;
      pos[v + 1] = base[v + 1];
      pos[v + 2] = Math.sin(phi) * x + lift;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return (
    <mesh geometry={geo}>
      <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.9} />
    </mesh>
  );
}

type Branch = { curve: THREE.QuadraticBezierCurve3; start: number; dur: number; level: number; radius: number };

const DEPTH = 6;
const TUBE_SEG = 10;
const TUBE_RAD = 5;

/** 本から伸びる知識の樹。枝ごとに「生える時刻」を持たせ、シェーダー側でその時刻まで伸ばす */
function buildTree() {
  const rand = mulberry(11);
  const branches: Branch[] = [];
  const up = new THREE.Vector3(0, 0, 1);

  const sprout = (from: THREE.Vector3, dir: THREE.Vector3, len: number, level: number, start: number, radius: number) => {
    // 進行方向に垂直な向きへ制御点をずらして、枝をゆるく曲げる
    const side = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(dir).normalize();
    const end = from.clone().addScaledVector(dir, len);
    const ctrl = from.clone().addScaledVector(dir, len * 0.5).addScaledVector(side, len * (0.12 + rand() * 0.2));
    const dur = 0.75 + rand() * 0.45;
    branches.push({ curve: new THREE.QuadraticBezierCurve3(from.clone(), ctrl, end), start, dur, level, radius });
    if (level >= DEPTH) return;
    const tangent = end.clone().sub(ctrl).normalize();
    const n = level > 0 && rand() < 0.2 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const axis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(tangent).normalize();
      const d = tangent
        .clone()
        .applyAxisAngle(axis, 0.35 + rand() * 0.45)
        .addScaledVector(up, 0.12)
        .normalize();
      // 本の紙面より下には潜らせない
      if (d.z < 0.08) d.setZ(0.08).normalize();
      sprout(end, d, len * (0.7 + rand() * 0.14), level + 1, start + dur + rand() * 0.15, radius * 0.68);
    }
  };

  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    sprout(new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 1).normalize(), 0.7 + rand() * 0.15, 0, rand() * 0.25, 0.026);
  }
  return branches;
}

const COMMON = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uScale;
// 根元から遠いほど大きく揺れる。枝・花・胞子で同じ関数を使うので、揺れてもつながったまま
vec3 sway(vec3 p) {
  float a = length(p) * 0.035;
  return p + a * vec3(
    sin(uTime * 0.7 + p.z * 1.4 + p.y * 0.8),
    cos(uTime * 0.55 + p.z * 1.2 + p.x * 0.9),
    0.4 * sin(uTime * 0.9 + p.x * 1.1)
  );
}
// ShaderMaterial には fog が効かないので、奥ほど暗くする
float fogFade(vec4 mv) { return 1.0 - smoothstep(9.0, 19.0, -mv.z) * 0.8; }
`;

const BRANCH_VERT = /* glsl */ `
${COMMON}
attribute float aBirth;
attribute float aLevel;
varying float vBirth;
varying float vLevel;
varying float vFog;
void main() {
  vBirth = aBirth;
  vLevel = aLevel;
  vec4 mv = modelViewMatrix * vec4(sway(position), 1.0);
  vFog = fogFade(mv);
  gl_Position = projectionMatrix * mv;
}
`;

const BRANCH_FRAG = /* glsl */ `
${COMMON}
varying float vBirth;
varying float vLevel;
varying float vFog;
void main() {
  float age = uGrow - vBirth;
  if (age < 0.0) discard;
  vec3 base = mix(vec3(1.0, 0.72, 0.3), vec3(0.56, 0.69, 1.0), vLevel / ${DEPTH}.0);
  // 伸びている先端は明るく光る
  float front = smoothstep(0.5, 0.0, age);
  // 根元から枝先へ、光の脈が流れ続ける
  float pulse = pow(max(0.0, sin(vBirth * 1.6 - uTime * 2.2)), 24.0);
  vec3 col = base * 0.32 + vec3(1.0, 0.9, 0.6) * front * 1.6 + base * pulse * 1.5;
  gl_FragColor = vec4(col * vFog, 1.0);
}
`;

const BLOSSOM_VERT = /* glsl */ `
${COMMON}
attribute float aBirth;
attribute float aSize;
attribute float aSeed;
attribute vec3 aColor;
varying vec3 vColor;
varying float vFog;
void main() {
  float age = uGrow - aBirth;
  // 枝が伸びきった瞬間にふくらんで、少し縮んで落ち着く
  float open = smoothstep(0.0, 0.5, age) * (1.0 + 0.9 * exp(-max(age, 0.0) * 3.0));
  float twinkle = 0.7 + 0.3 * sin(uTime * 2.0 + aSeed * 6.283);
  vec4 mv = modelViewMatrix * vec4(sway(position), 1.0);
  gl_PointSize = aSize * open * twinkle * uScale / -mv.z;
  vColor = aColor;
  vFog = fogFade(mv);
  gl_Position = projectionMatrix * mv;
}
`;

const SPORE_VERT = /* glsl */ `
${COMMON}
attribute float aBirth;
attribute float aSeed;
attribute float aSpeed;
attribute vec3 aDrift;
varying vec3 vColor;
varying float vFog;
void main() {
  // 花が開いたあと、光の粒が枝先から立ちのぼり続ける
  float ph = fract(uTime * aSpeed + aSeed);
  float on = smoothstep(0.4, 1.4, uGrow - aBirth);
  vec3 p = sway(position) + aDrift * ph * 1.8;
  p.xy += vec2(sin(uTime * 1.3 + aSeed * 20.0), cos(uTime * 1.1 + aSeed * 13.0)) * 0.12 * ph;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = 0.045 * sin(ph * 3.1416) * on * uScale / -mv.z;
  vColor = vec3(1.0, 0.85, 0.5);
  vFog = fogFade(mv);
  gl_Position = projectionMatrix * mv;
}
`;

const POINT_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vFog;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  float core = smoothstep(0.14, 0.0, d);
  gl_FragColor = vec4((vColor * a * a + vec3(1.0) * core * 0.7) * vFog, 1.0);
}
`;

const TIP_COLORS = ["#ffd166", "#f5efe0", "#8fb0ff", "#ffb38a"].map((c) => new THREE.Color(c));
const SPORES = 420;

function useTreeGeometry() {
  return useMemo(() => {
    const branches = buildTree();
    const rand = mulberry(7);
    const ringVerts = TUBE_RAD + 1;
    const perBranch = (TUBE_SEG + 1) * ringVerts;
    const pos = new Float32Array(branches.length * perBranch * 3);
    const birth = new Float32Array(branches.length * perBranch);
    const level = new Float32Array(branches.length * perBranch);
    const index: number[] = [];

    // 枝の先端ごとの花
    const bPos = new Float32Array(branches.length * 3);
    const bBirth = new Float32Array(branches.length);
    const bSize = new Float32Array(branches.length);
    const bSeed = new Float32Array(branches.length);
    const bColor = new Float32Array(branches.length * 3);
    const tips: number[] = [];
    let maxBirth = 0;

    branches.forEach((b, i) => {
      const tube = new THREE.TubeGeometry(b.curve, TUBE_SEG, Math.max(b.radius, 0.004), TUBE_RAD, false);
      pos.set(tube.attributes.position.array as Float32Array, i * perBranch * 3);
      for (let r = 0; r <= TUBE_SEG; r++) {
        for (let v = 0; v < ringVerts; v++) {
          const k = i * perBranch + r * ringVerts + v;
          birth[k] = b.start + (r / TUBE_SEG) * b.dur;
          level[k] = b.level;
        }
      }
      const idx = tube.index!.array;
      for (let j = 0; j < idx.length; j++) index.push(idx[j] + i * perBranch);
      tube.dispose();

      const end = b.curve.v2;
      const done = b.start + b.dur;
      maxBirth = Math.max(maxBirth, done);
      bPos.set([end.x, end.y, end.z], i * 3);
      bBirth[i] = done;
      bSeed[i] = rand();
      const terminal = b.level === DEPTH;
      bSize[i] = terminal ? 0.07 + rand() * 0.06 : 0.05;
      (terminal ? TIP_COLORS[Math.floor(rand() * TIP_COLORS.length)] : TIP_COLORS[0]).toArray(bColor, i * 3);
      if (terminal) tips.push(i);
    });

    const branch = new THREE.BufferGeometry();
    branch.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    branch.setAttribute("aBirth", new THREE.BufferAttribute(birth, 1));
    branch.setAttribute("aLevel", new THREE.BufferAttribute(level, 1));
    branch.setIndex(index);

    const blossom = new THREE.BufferGeometry();
    blossom.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
    blossom.setAttribute("aBirth", new THREE.BufferAttribute(bBirth, 1));
    blossom.setAttribute("aSize", new THREE.BufferAttribute(bSize, 1));
    blossom.setAttribute("aSeed", new THREE.BufferAttribute(bSeed, 1));
    blossom.setAttribute("aColor", new THREE.BufferAttribute(bColor, 3));

    // 枝先から立ちのぼる光の粒
    const sPos = new Float32Array(SPORES * 3);
    const sBirth = new Float32Array(SPORES);
    const sSeed = new Float32Array(SPORES);
    const sSpeed = new Float32Array(SPORES);
    const sDrift = new Float32Array(SPORES * 3);
    for (let i = 0; i < SPORES; i++) {
      const t = tips[Math.floor(rand() * tips.length)];
      sPos.set(bPos.subarray(t * 3, t * 3 + 3), i * 3);
      sBirth[i] = bBirth[t];
      sSeed[i] = rand();
      sSpeed[i] = 0.12 + rand() * 0.15;
      sDrift.set([(rand() - 0.5) * 0.8, (rand() - 0.5) * 0.8, 0.6 + rand() * 0.6], i * 3);
    }
    const spore = new THREE.BufferGeometry();
    spore.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    spore.setAttribute("aBirth", new THREE.BufferAttribute(sBirth, 1));
    spore.setAttribute("aSeed", new THREE.BufferAttribute(sSeed, 1));
    spore.setAttribute("aSpeed", new THREE.BufferAttribute(sSpeed, 1));
    spore.setAttribute("aDrift", new THREE.BufferAttribute(sDrift, 3));

    return { branch, blossom, spore, maxBirth };
  }, []);
}

// スクロールで伸ばせるのは樹の途中まで。そこから先は時間とともに自分で伸び続ける
const SCROLL_SPAN = 4;
const AUTO_RATE = 0.22;
// 終盤で大樹になったときの大きさ（本に対する倍率）
const RISE_SCALE = 3.4;

function Knowledge() {
  const { branch, blossom, spore, maxBirth } = useTreeGeometry();
  const group = useRef<THREE.Group>(null!);
  const target = useRef(0);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uGrow: { value: 0 }, uScale: { value: 1 } }), []);
  const mats = useMemo(() => {
    const opts = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    return {
      branch: new THREE.ShaderMaterial({ ...opts, vertexShader: BRANCH_VERT, fragmentShader: BRANCH_FRAG }),
      blossom: new THREE.ShaderMaterial({ ...opts, vertexShader: BLOSSOM_VERT, fragmentShader: POINT_FRAG }),
      spore: new THREE.ShaderMaterial({ ...opts, vertexShader: SPORE_VERT, fragmentShader: POINT_FRAG }),
    };
  }, [uniforms]);

  useFrame((state, dt) => {
    const g = atlasState.grow;
    const rise = atlasState.rise;
    // セクションより上に戻ったときだけ、樹を本の中へしまう
    if (g <= 0.001) target.current = Math.max(0, target.current - dt * 4);
    else target.current = Math.min(maxBirth + 1, Math.max(target.current + dt * AUTO_RATE, g * SCROLL_SPAN, rise * (maxBirth + 1)));
    // 大樹へ育つあいだ、枝の太さや花の大きさも一緒に大きくする
    const s = THREE.MathUtils.damp(group.current.scale.x, 1 + THREE.MathUtils.smoothstep(rise, 0, 1) * (RISE_SCALE - 1), 2, dt);
    group.current.scale.setScalar(s);
    uniforms.uGrow.value = THREE.MathUtils.damp(uniforms.uGrow.value, target.current, 2.5, dt);
    uniforms.uTime.value = state.clock.elapsedTime;
    // 点の大きさをワールド単位で指定するための係数
    const fov = (state.camera as THREE.PerspectiveCamera).fov;
    uniforms.uScale.value = (s * state.size.height * state.gl.getPixelRatio()) / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    group.current.rotation.z += dt * 0.06;
  });

  return (
    <group ref={group}>
      <mesh geometry={branch} material={mats.branch} frustumCulled={false} />
      <points geometry={blossom} material={mats.blossom} frustumCulled={false} />
      <points geometry={spore} material={mats.spore} frustumCulled={false} />
    </group>
  );
}

function Dust() {
  const ref = useRef<THREE.Points>(null!);
  const pos = useMemo(() => {
    const rand = mulberry(5);
    const a = new Float32Array(500 * 3);
    for (let i = 0; i < a.length; i++) a[i] = (rand() - 0.5) * 16;
    return a;
  }, []);
  useFrame((_, dt) => (ref.current.rotation.y += dt * 0.02));
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.03} color="#ffd166" transparent opacity={0.6} depthWrite={false} />
    </points>
  );
}

function Book() {
  const tex = useMemo(pageTexture, []);
  const outer = useRef<THREE.Group>(null!);

  useFrame((state, dt) => {
    const g = atlasState.grow;
    const away = atlasState.away;
    const rise = THREE.MathUtils.smoothstep(atlasState.rise, 0, 1);
    const narrow = Math.min(1, state.viewport.width / 11);
    const { lerp, damp } = THREE.MathUtils;
    // 後半のセクションでは、本を霧の奥へ下げて文字の邪魔をしない。
    // 終盤（rise）は本を画面の下へ寝かせ、樹を立てて手前へ寄せ、大樹として見上げる構図にする
    const x = lerp(lerp(2.1, 1.6, g) * narrow + away * 1.5, 1.4 * narrow, rise);
    const y = lerp(-0.5 - g * 0.6 - away * 1.2, -4.6, rise);
    outer.current.position.x = damp(outer.current.position.x, x, 2, dt);
    outer.current.position.y = damp(outer.current.position.y, y, 2, dt);
    outer.current.position.z = damp(outer.current.position.z, lerp(-away * 9, -5, rise), 2, dt);
    outer.current.rotation.x = damp(outer.current.rotation.x, lerp(-1.0 - g * 0.2, -1.45, rise) - state.pointer.y * 0.1, 2, dt);
    outer.current.rotation.z = THREE.MathUtils.damp(outer.current.rotation.z, 0.25 + state.pointer.x * 0.1, 2, dt);
  });

  return (
    <group ref={outer}>
      {/* 表紙と、左右に積まれたページの束 */}
      <mesh position={[0, 0, -0.12]}>
        <boxGeometry args={[W * 2 + 0.24, H + 0.2, 0.06]} />
        <meshStandardMaterial color="#e0a42e" roughness={0.5} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * W) / 2, 0, -0.05]}>
          <boxGeometry args={[W - 0.02, H - 0.02, 0.1]} />
          <meshStandardMaterial color="#e9e1cd" roughness={0.9} />
        </mesh>
      ))}
      {Array.from({ length: PAGES }, (_, i) => (
        <Page key={i} index={i} tex={tex} />
      ))}
      <Knowledge />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 8], fov: 45 }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 8, 18]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-3, 5, 6]} intensity={2.2} color="#fff3d6" />
      <pointLight position={[2, -1, 3]} intensity={6} color="#8fb0ff" />
      <Book />
      <Dust />
      <EffectComposer>
        <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.6} />
        <Vignette darkness={0.7} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
