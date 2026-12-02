"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { BOTTOM, CAP, FULL, MASU_MAX, sakeState } from "./state";

const BG = "#0e1420";
const RIM = 1.03;
const FALL = 0.55;
// 升の内寸の半分・板の厚み・高さ（床板の上面が y=0）
const M = 1.3;
const WALL = 0.09;
const MASU_H = 0.64;
const GRAVITY = 5.5;
const RIPS = 6;

// 猪口の断面（高さ → 半径）。液面の広さや、しずくが外側をつたう位置に使う
const INNER: [number, number][] = [
  [0.12, 0.66],
  [0.5, 0.88],
  [1.0, 0.99],
  [1.04, 1.02],
];
const OUTER: [number, number][] = [
  [0, 0.72],
  [0.08, 0.75],
  [0.5, 0.95],
  [0.98, 1.05],
  [1.05, 1.06],
];
function profile(pts: [number, number][], y: number) {
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i][0]) {
      const [y0, r0] = pts[i - 1];
      const [y1, r1] = pts[i];
      return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
  }
  return pts[pts.length - 1][1];
}
const innerR = (y: number) => profile(INNER, y);
const outerR = (y: number) => profile(OUTER, y);

/** 利き猪口の底に描かれる、青い二重の輪（蛇の目） */
function janomeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f7f5ef";
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "#1f4f9c";
  for (const [r, w] of [
    [205, 34],
    [100, 34],
  ]) {
    g.lineWidth = w;
    g.beginPath();
    g.arc(256, 256, r, 0, Math.PI * 2);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 徳利の染付。LatheGeometry の uv は u が周、v が断面の点の順 */
function tokkuriTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#1f4f9c";
  g.fillRect(0, 262, 512, 22);
  g.fillRect(0, 300, 512, 6);
  g.fillRect(0, 462, 512, 12);
  g.font = "bold 64px 'Hiragino Mincho ProN', 'Yu Mincho', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const x of [128, 384]) g.fillText("澄", x, 380);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 升の檜の木目。brand なら焼印を押す */
function woodTexture(brand: boolean) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#dcbd8e";
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 80; i++) {
    g.strokeStyle = `rgba(130,86,42,${0.06 + Math.random() * 0.2})`;
    g.lineWidth = 1 + Math.random() * 2.5;
    const y0 = Math.random() * 256;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 16) {
      const y = y0 + Math.sin(x * 0.006 + i) * 7 + Math.sin(x * 0.04 + i * 2) * 1.5;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  if (brand) {
    g.fillStyle = "rgba(62,32,12,0.85)";
    g.font = "bold 132px 'Hiragino Mincho ProN', 'Yu Mincho', serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("澄川", 512, 128);
    g.strokeStyle = "rgba(62,32,12,0.7)";
    g.lineWidth = 6;
    g.strokeRect(512 - 170, 128 - 90, 340, 180);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 液面の高さ。頂点をずらすのと、フラグメントで法線を求めるのに同じ関数を使う
const HEIGHT_GLSL = /* glsl */ `
uniform vec2 uTilt, uImpact;
uniform float uTime, uBulge, uFlow, uR;
uniform vec4 uRip[${RIPS}];
float height(vec2 p) {
  float h = dot(p, uTilt);
  float rn = length(p) / uR;
  h += uBulge * (1.0 - rn * rn);
  for (int i = 0; i < ${RIPS}; i++) {
    vec4 d = uRip[i];
    if (d.z > 4.0) continue;
    float x = length(p - d.xy) - d.z * 0.75;
    h += sin(x * 34.0) * exp(-d.z * 1.3) * exp(-x * x * 26.0) * 0.03 * d.w;
  }
  float di = length(p - uImpact);
  h += (sin(di * 46.0 - uTime * 16.0) * 0.009 * exp(-di * 3.5) - exp(-di * di * 120.0) * 0.035) * uFlow;
  h += sin(p.x * 7.0 + uTime * 1.3) * sin(p.y * 6.0 - uTime) * 0.004;
  return h;
}`;

const LIQUID_VERT = /* glsl */ `
${HEIGHT_GLSL}
varying vec3 vWorld;
varying vec2 vP;
void main() {
  vec2 p = position.xy * uR;
  vP = p;
  vec4 w = modelMatrix * vec4(p.x, height(p), p.y, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const LIQUID_FRAG = /* glsl */ `
${HEIGHT_GLSL}
uniform vec3 uTint;
uniform float uHole, uSquare, uDepth;
uniform mat3 uNormalMat;
varying vec3 vWorld;
varying vec2 vP;
void main() {
  if (length(vP) < uHole) discard;
  float e = 0.004;
  vec3 nl = normalize(vec3(height(vP - vec2(e, 0.0)) - height(vP + vec2(e, 0.0)), 2.0 * e, height(vP - vec2(0.0, e)) - height(vP + vec2(0.0, e))));
  vec3 n = normalize(uNormalMat * nl);
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - clamp(dot(v, n), 0.0, 1.0), 3.0);
  vec3 l = normalize(vec3(-0.4, 1.0, 0.6));
  float spec = pow(max(dot(reflect(-l, n), v), 0.0), 120.0);
  float spec2 = pow(max(dot(reflect(-normalize(vec3(0.7, 0.8, -0.2)), n), v), 0.0), 60.0);
  float edge = uSquare > 0.5 ? max(abs(vP.x), abs(vP.y)) / uR : length(vP) / uR;
  // 液面の波立ちと、縁に沿った水際の線で「酒が入っている」ことを見せる
  float ripple = smoothstep(0.015, 0.08, length(nl.xz));
  float rim = smoothstep(0.9, 0.99, edge);
  vec3 col = mix(uTint * 0.85, uTint * 0.45, rim * 0.6) + vec3(0.9, 0.95, 1.0) * (fres * 0.5 + spec * 1.6 + spec2 * 0.5 + ripple * 0.25);
  float a = 0.2 + uDepth * 0.25 + fres * 0.4 + spec + spec2 * 0.4 + ripple * 0.2 + rim * 0.35;
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.95));
  #include <colorspace_fragment>
}`;

function liquidMaterial(square: boolean) {
  return new THREE.ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTilt: { value: new THREE.Vector2() },
      uImpact: { value: new THREE.Vector2(9, 9) },
      uTime: { value: 0 },
      uBulge: { value: 0 },
      uFlow: { value: 0 },
      uR: { value: 1 },
      uRip: { value: Array.from({ length: RIPS }, () => new THREE.Vector4(0, 0, 10, 0)) },
      uTint: { value: new THREE.Color() },
      uHole: { value: 0 },
      uSquare: { value: square ? 1 : 0 },
      uDepth: { value: 0 },
      uNormalMat: { value: new THREE.Matrix3() },
    },
  });
}

/** いちばん古い波紋の枠を使い回して、新しい波紋を立てる */
function addRipple(mat: THREE.ShaderMaterial, x: number, z: number, s: number) {
  const rips = mat.uniforms.uRip.value as THREE.Vector4[];
  let o = rips[0];
  for (const r of rips) if (r.z > o.z) o = r;
  o.set(x, z, 0, s);
}

function ageRipples(mat: THREE.ShaderMaterial, dt: number) {
  for (const r of mat.uniforms.uRip.value as THREE.Vector4[]) r.z += dt;
}

const STREAM_VERT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  vUv = uv;
  vec3 p = position;
  p.xz *= 1.0 + sin(uv.y * 18.0 + uTime * 22.0) * 0.12 + sin(uv.y * 7.0 - uTime * 13.0) * 0.08;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const STREAM_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform float uTime, uFlow;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  vec3 v = normalize(cameraPosition - vW);
  float f = 1.0 - abs(dot(normalize(vN), v));
  float streak = 0.5 + 0.5 * sin(vUv.x * 25.0 + sin(vUv.y * 9.0 + uTime * 3.0) * 2.0) * sin(vUv.y * 30.0 + uTime * 28.0);
  vec3 col = mix(uTint, vec3(1.0), 0.35 + f * 0.6) + streak * 0.35;
  float a = (0.35 + f * 0.55 + streak * 0.2) * uFlow;
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  #include <colorspace_fragment>
}`;

const dummy = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);

type Sim = {
  tilt: THREE.Vector2;
  tiltVel: THREE.Vector2;
  total: THREE.Vector2;
  flow: number;
  impact: THREE.Vector2;
  cupLiquid: THREE.ShaderMaterial;
};

/** 飛び散る・あふれる・つたう酒のしずく。升の座標で動かす */
function makeDroplets(n: number) {
  return {
    n,
    p: new Float32Array(n * 3),
    v: new Float32Array(n * 3),
    life: new Float32Array(n),
    size: new Float32Array(n),
    next: 0,
    spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number) {
      const i = this.next;
      this.next = (this.next + 1) % this.n;
      this.p.set([x, y, z], i * 3);
      this.v.set([vx, vy, vz], i * 3);
      this.life[i] = 3;
      this.size[i] = s;
    },
  };
}

function Sake() {
  const group = useRef<THREE.Group>(null!);
  const rig = useRef<THREE.Group>(null!);
  const pourRig = useRef<THREE.Group>(null!);
  const tokkuri = useRef<THREE.Group>(null!);
  const spout = useRef<THREE.Object3D>(null!);
  const stream = useRef<THREE.Mesh>(null!);
  const cupSurface = useRef<THREE.Mesh>(null!);
  const masuSurface = useRef<THREE.Mesh>(null!);
  const drop = useRef<THREE.Mesh>(null!);
  const dropletMesh = useRef<THREE.InstancedMesh>(null!);
  const prevPointer = useRef(new THREE.Vector2());

  const cup = useMemo(() => {
    const pts = [
      [0, 0.02],
      [0.55, 0.02],
      [0.6, 0],
      [0.72, 0],
      [0.75, 0.08],
      [0.95, 0.5],
      [1.05, 0.98],
      [1.06, 1.01],
      [1.03, 1.03],
      [0.99, 1.0],
      [0.88, 0.5],
      [0.66, 0.12],
      [0, 0.12],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 96);
  }, []);
  const tokkuriGeo = useMemo(() => {
    const pts = [
      [0, 0],
      [0.26, 0],
      [0.3, 0.03],
      [0.38, 0.2],
      [0.43, 0.45],
      [0.42, 0.62],
      [0.34, 0.82],
      [0.2, 1.0],
      [0.12, 1.15],
      [0.1, 1.32],
      [0.12, 1.45],
      [0.16, 1.52],
      [0.15, 1.55],
      [0.11, 1.52],
      [0.09, 1.4],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 64).translate(0, -0.75, 0);
  }, []);
  // 波紋が形になるよう、半径方向にも細かく割った円
  const disc = useMemo(() => new THREE.RingGeometry(0, 1, 128, 40), []);
  const square = useMemo(() => new THREE.PlaneGeometry(2, 2, 96, 96), []);
  const streamGeo = useMemo(() => new THREE.CylinderGeometry(1, 0.6, 1, 20, 12, true).translate(0, -0.5, 0), []);
  const janome = useMemo(janomeTexture, []);
  const tokkuriMap = useMemo(tokkuriTexture, []);
  const wood = useMemo(() => woodTexture(false), []);
  const woodBrand = useMemo(() => woodTexture(true), []);
  const cupLiquid = useMemo(() => liquidMaterial(false), []);
  const masuLiquid = useMemo(() => liquidMaterial(true), []);
  const streamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STREAM_VERT,
        fragmentShader: STREAM_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uFlow: { value: 0 }, uTint: { value: new THREE.Color() } },
      }),
    []
  );
  const pale = useMemo(() => new THREE.Color("#9ebfd8"), []);
  const aged = useMemo(() => new THREE.Color("#d9a441"), []);
  const droplets = useMemo(() => makeDroplets(420), []);

  const sim = useMemo<Sim>(
    () => ({ tilt: new THREE.Vector2(), tiltVel: new THREE.Vector2(), total: new THREE.Vector2(), flow: 0, impact: new THREE.Vector2(9, 9), cupLiquid }),
    [cupLiquid]
  );
  const st = useRef({
    phase: 0,
    ripTimer: 0,
    seenDrops: sakeState.drops,
    fall: -1,
    fallAt: new THREE.Vector2(),
    seenDrinks: sakeState.drinks,
    drinkT: -1,
    drinkFrom: [0, 0],
  });
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), u: new THREE.Vector3(), vel: new THREE.Vector3() }), []);

  // 長押しで注ぐ。指を離したら、どこで離しても止める
  useEffect(() => {
    const up = () => (sakeState.holding = false);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      sakeState.holding = false;
      document.body.style.cursor = "";
    };
  }, []);
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const el = e.nativeEvent.target as HTMLElement | null;
    if (el?.closest?.("a,button,input,label,select,textarea,[data-panel]")) return;
    e.stopPropagation();
    sakeState.holding = true;
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const s = sakeState;
    const S = st.current;
    const { a, b, q, u, vel } = tmp;
    const spill = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number) => droplets.spawn(x, y, z, vx, vy, vz, size);

    // --- 置き場所（升ごと）
    const narrow = Math.min(1, state.viewport.width / 11);
    const g = group.current;
    g.position.x = THREE.MathUtils.damp(g.position.x, 2.3 * narrow, 2, dt);
    // 狭い画面では小さくして、見出しの下（手前）に置く
    const small = Math.max(0.5, narrow);
    g.position.z = -0.3 + (1 - small) * 2.4;
    g.scale.setScalar(0.88 * small);
    g.rotation.y = 0.3 + Math.sin(t * 0.15) * 0.3;
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, -state.pointer.x * 0.04, 3, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, state.pointer.y * -0.03, 3, dt);
    pourRig.current.position.copy(g.position);
    pourRig.current.scale.copy(g.scale);

    // --- 飲み干す：猪口を持ち上げて傾け、升ごと空にする
    if (s.drinks !== S.seenDrinks) {
      S.seenDrinks = s.drinks;
      if (S.drinkT < 0) {
        S.drinkT = 0;
        S.drinkFrom = [s.level, s.masu];
        s.target = 0;
      }
    }
    let lift = 0;
    if (S.drinkT >= 0) {
      S.drinkT += dt / 2.4;
      const p = Math.min(S.drinkT, 1);
      lift = Math.sin(Math.PI * p);
      const k = THREE.MathUtils.smoothstep(p, 0.3, 0.75);
      s.level = THREE.MathUtils.lerp(S.drinkFrom[0], BOTTOM, k);
      s.masu = THREE.MathUtils.lerp(S.drinkFrom[1], 0, k);
      if (p >= 1) S.drinkT = -1;
    }
    const drinking = S.drinkT >= 0;
    const r = rig.current;
    r.position.set(0, lift * 0.35, lift * 0.1);
    r.rotation.x = lift * 0.34;
    r.updateWorldMatrix(true, false);

    // --- 徳利：降りてきて傾き、とくとくと注ぐ
    const auto = s.target > 0 && s.level + s.masu < s.target;
    if (s.target > 0 && !auto) s.target = 0;
    const pouring = !drinking && (s.holding || auto);
    S.phase = THREE.MathUtils.clamp(S.phase + (pouring ? 1.1 : -1.6) * dt, 0, 1);
    const reach = THREE.MathUtils.smoothstep(S.phase, 0, 0.5);
    const tip = THREE.MathUtils.smoothstep(S.phase, 0.35, 0.9);
    sim.flow = THREE.MathUtils.damp(sim.flow, pouring && S.phase > 0.85 ? 1 : 0, pouring ? 5 : 10, dt);
    s.pouring = sim.flow > 0.05;
    const tk = tokkuri.current;
    tk.visible = S.phase > 0.001;
    tk.position.set(THREE.MathUtils.lerp(-1.6, -0.5, reach), THREE.MathUtils.lerp(5.5, 2.3, reach), 0.1);
    tk.rotation.z = -THREE.MathUtils.lerp(0.25, 1.95, tip) - Math.sin(t * 7) * 0.04 * sim.flow;

    spout.current.getWorldPosition(a);
    r.worldToLocal(b.copy(a));
    sim.impact.set(b.x, b.z);
    pourRig.current.worldToLocal(b.copy(a));
    const sm = stream.current;
    sm.visible = sim.flow > 0.02;
    const w = 0.042 * (0.3 + 0.7 * sim.flow);
    sm.position.copy(b);
    sm.scale.set(w, Math.max(0.01, b.y - s.level), w);

    const tint = (cupLiquid.uniforms.uTint.value as THREE.Color).copy(pale).lerp(aged, s.tint);
    (masuLiquid.uniforms.uTint.value as THREE.Color).copy(tint);
    (streamMat.uniforms.uTint.value as THREE.Color).copy(tint);
    streamMat.uniforms.uTime.value = t;
    streamMat.uniforms.uFlow.value = sim.flow;

    if (sim.flow > 0.01) {
      const add = sim.flow * 0.2 * (0.8 / innerR(s.level)) ** 2 * dt;
      if (s.level < CAP) s.level = Math.min(CAP, s.level + add);
      else {
        // 表面張力の限界を越えた分は、縁からあふれて升へ
        s.masu = Math.min(MASU_MAX, s.masu + add * 0.5);
        for (let k = 0; k < 3; k++) {
          const ang = Math.random() * Math.PI * 2;
          spill(Math.cos(ang) * 1.03, RIM + 0.01, Math.sin(ang) * 1.03, Math.cos(ang) * 0.25, 0, Math.sin(ang) * 0.25, 0.018 + Math.random() * 0.014);
        }
      }
      S.ripTimer -= dt;
      if (S.ripTimer <= 0) {
        addRipple(cupLiquid, sim.impact.x, sim.impact.y, 0.6 * sim.flow);
        S.ripTimer = 0.16;
      }
      // 注ぎ口の下で跳ねるしぶき
      for (let k = 0; k < 2; k++) {
        if (Math.random() > sim.flow) continue;
        const ang = Math.random() * Math.PI * 2;
        const sp = 0.15 + Math.random() * 0.35;
        spill(sim.impact.x, s.level + 0.01, sim.impact.y, Math.cos(ang) * sp, 0.6 + Math.random() * 0.9, Math.sin(ang) * sp, 0.01 + Math.random() * 0.015);
      }
    }

    // --- 液面の揺れ：マウスを速く動かす・速くスクロールするほど傾き、ばねのように揺れ戻る
    const dp = a.set(state.pointer.x - prevPointer.current.x, state.pointer.y - prevPointer.current.y, 0);
    prevPointer.current.copy(state.pointer);
    sim.tiltVel.x += dp.x * -1.1 + (-sim.tilt.x * 60 - sim.tiltVel.x * 3.2) * dt;
    sim.tiltVel.y += dp.y * 1.1 + (-sim.tilt.y * 60 - sim.tiltVel.y * 3.2) * dt;
    sim.tiltVel.x += scrollState.velocity * 0.0008;
    sim.tilt.addScaledVector(sim.tiltVel, dt);
    sim.tilt.clampLength(0, 0.16);
    // 猪口そのものの傾きぶん、液面は水平を保とうとする
    r.getWorldQuaternion(q).invert();
    u.copy(UP).applyQuaternion(q);
    sim.total.set(sim.tilt.x - u.x / u.y, sim.tilt.y - u.z / u.y);

    // 縁より高く傾いた側から、こぼれる
    const edge = Math.min(s.level, FULL) + sim.total.length() * innerR(s.level);
    if (!drinking && s.level > 0.6 && edge > RIM + 0.005) {
      const ex = edge - RIM;
      const amt = Math.min(ex, 0.08) * dt * 3;
      s.level -= amt;
      s.masu = Math.min(MASU_MAX, s.masu + amt * 0.5);
      s.spilledAt = performance.now();
      const dir = Math.atan2(sim.total.y, sim.total.x);
      const n = Math.min(8, 1 + Math.floor(ex * 150));
      for (let k = 0; k < n; k++) {
        const ang = dir + (Math.random() - 0.5) * 1.1;
        const sp = 0.4 + Math.random() * 0.9;
        spill(Math.cos(ang) * 1.02, RIM + 0.01, Math.sin(ang) * 1.02, Math.cos(ang) * sp, 0.2 + Math.random() * 0.6, Math.sin(ang) * sp, 0.016 + Math.random() * 0.02);
      }
    }

    // --- 工程が進むたびに落ちる、ひとしずく
    if (s.drops !== S.seenDrops && S.fall < 0) {
      S.seenDrops = s.drops;
      S.fall = 0;
      const ang = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * innerR(s.level) * 0.55;
      S.fallAt.set(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    if (S.fall >= 0) {
      S.fall += dt;
      const f = Math.min(1, S.fall / FALL);
      drop.current.visible = true;
      drop.current.position.set(S.fallAt.x, s.level + (1 - f * f) * 3.2, S.fallAt.y);
      drop.current.scale.set(1, 1.4, 1);
      if (f >= 1) {
        S.fall = -1;
        drop.current.visible = false;
        addRipple(cupLiquid, S.fallAt.x, S.fallAt.y, 1);
        s.level = Math.min(CAP, s.level + 0.015);
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2;
          spill(S.fallAt.x, s.level + 0.01, S.fallAt.y, Math.cos(ang) * 0.35, 0.9 + Math.random() * 0.4, Math.sin(ang) * 0.35, 0.012);
        }
      }
    }

    // --- 液面
    const lv = s.level;
    const cu = cupLiquid.uniforms;
    cu.uTilt.value.copy(sim.total);
    cu.uTime.value = t;
    cu.uR.value = innerR(Math.min(lv, FULL + 0.02));
    cu.uBulge.value = Math.max(0, lv - FULL);
    cu.uFlow.value = sim.flow;
    (cu.uImpact.value as THREE.Vector2).copy(sim.impact);
    cu.uDepth.value = THREE.MathUtils.clamp((lv - BOTTOM) / (FULL - BOTTOM), 0, 1);
    cupSurface.current.position.y = Math.min(lv, FULL);
    cupSurface.current.visible = lv > BOTTOM + 0.004;
    cu.uNormalMat.value.setFromMatrix4(cupSurface.current.matrixWorld);
    ageRipples(cupLiquid, dt);

    const my = Math.max(s.masu, 0.004);
    const mu = masuLiquid.uniforms;
    g.getWorldQuaternion(q).invert();
    u.copy(UP).applyQuaternion(q);
    mu.uTilt.value.set(sim.tilt.x * 0.3 - u.x / u.y, sim.tilt.y * 0.3 - u.z / u.y);
    mu.uTime.value = t;
    mu.uR.value = M - 0.005;
    mu.uHole.value = outerR(my) + 0.01;
    mu.uDepth.value = Math.min(1, s.masu / MASU_MAX);
    masuSurface.current.position.y = my;
    masuSurface.current.visible = s.masu > 0.004;
    mu.uNormalMat.value.setFromMatrix4(masuSurface.current.matrixWorld);
    ageRipples(masuLiquid, dt);

    // --- しずく
    const dm = dropletMesh.current;
    const { p, v, life, size } = droplets;
    let n = 0;
    for (let i = 0; i < droplets.n; i++) {
      if (life[i] <= 0) continue;
      const j = i * 3;
      v[j + 1] -= GRAVITY * dt;
      p[j] += v[j] * dt;
      p[j + 1] += v[j + 1] * dt;
      p[j + 2] += v[j + 2] * dt;
      life[i] -= dt;
      const x = p[j],
        y = p[j + 1],
        z = p[j + 2],
        sz = size[i];
      const rr = Math.hypot(x, z);
      const cupY = y - r.position.y;
      let dead = life[i] <= 0 || y < -3;
      if (!dead && v[j + 1] < 0 && cupY < lv && cupY > BOTTOM - 0.03 && rr < innerR(cupY) - 0.01) {
        // 猪口の酒に戻る
        dead = true;
        if (Math.random() < 0.15) addRipple(cupLiquid, x, z, 0.3);
      } else if (!dead && !drinking && y > 0 && y < RIM && rr >= innerR(y) - 0.01 && rr < outerR(y) + sz) {
        // 猪口の外側をつたって流れ落ちる
        const k = (outerR(y) + sz) / rr;
        p[j] *= k;
        p[j + 2] *= k;
        const nx = x / rr,
          nz = z / rr;
        const vr = v[j] * nx + v[j + 2] * nz;
        if (vr < 0) {
          v[j] -= vr * nx;
          v[j + 2] -= vr * nz;
        }
        v[j] *= 0.95;
        v[j + 2] *= 0.95;
        v[j + 1] = Math.max(v[j + 1], -1.1);
      }
      if (!dead && Math.abs(x) < M && Math.abs(z) < M && y < my && rr > outerR(Math.max(y, 0)) - 0.01) {
        // 升にたまる
        dead = true;
        if (Math.random() < 0.08) addRipple(masuLiquid, x, z, 0.5);
      }
      if (!dead && Math.abs(x) < M && Math.abs(z) < M && y < 0) dead = true;
      if (dead) {
        life[i] = 0;
        continue;
      }
      vel.set(v[j], v[j + 1], v[j + 2]);
      const speed = vel.length();
      dummy.position.set(p[j], p[j + 1], p[j + 2]);
      if (speed > 1e-4) dummy.quaternion.setFromUnitVectors(UP, vel.divideScalar(speed));
      dummy.scale.set(sz, sz * (1 + speed * 0.5), sz);
      dummy.updateMatrix();
      dm.setMatrixAt(n++, dummy.matrix);
    }
    dm.count = n;
    dm.instanceMatrix.needsUpdate = true;
  });

  const woodMat = <meshStandardMaterial map={wood} roughness={0.75} />;
  const side = MASU_H + 0.08;

  return (
    <>
      <group ref={group} position={[2.3, -0.75, -0.3]} scale={0.88}>
        {/* 升 */}
        <mesh position-y={-0.04}>
          <boxGeometry args={[2 * M + 2 * WALL, 0.08, 2 * M + 2 * WALL]} />
          {woodMat}
        </mesh>
        <mesh position={[0, (MASU_H - 0.08) / 2, M + WALL / 2]}>
          <boxGeometry args={[2 * M + 2 * WALL, side, WALL]} />
          <meshStandardMaterial attach="material-0" map={wood} roughness={0.75} />
          <meshStandardMaterial attach="material-1" map={wood} roughness={0.75} />
          <meshStandardMaterial attach="material-2" map={wood} roughness={0.75} />
          <meshStandardMaterial attach="material-3" map={wood} roughness={0.75} />
          <meshStandardMaterial attach="material-4" map={woodBrand} roughness={0.75} />
          <meshStandardMaterial attach="material-5" map={wood} roughness={0.75} />
        </mesh>
        <mesh position={[0, (MASU_H - 0.08) / 2, -M - WALL / 2]}>
          <boxGeometry args={[2 * M + 2 * WALL, side, WALL]} />
          {woodMat}
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * (M + WALL / 2), (MASU_H - 0.08) / 2, 0]}>
            <boxGeometry args={[WALL, side, 2 * M]} />
            {woodMat}
          </mesh>
        ))}
        <mesh ref={masuSurface} geometry={square} material={masuLiquid} frustumCulled={false} visible={false} />

        {/* 猪口（飲むときだけ持ち上がる） */}
        <group ref={rig}>
          <mesh geometry={cup}>
            <meshPhysicalMaterial color="#f7f5ef" roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={THREE.DoubleSide} />
          </mesh>
          <mesh position-y={0.122} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.66, 64]} />
            <meshStandardMaterial map={janome} roughness={0.3} />
          </mesh>
          <mesh ref={cupSurface} geometry={disc} material={cupLiquid} frustumCulled={false} visible={false} />
          <mesh ref={drop} visible={false}>
            <sphereGeometry args={[0.045, 16, 16]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0} transmission={0.6} thickness={0.2} />
          </mesh>
          <Bubbles sim={sim} />
          <Gold sim={sim} />
          <Aroma />
        </group>

        <instancedMesh ref={dropletMesh} args={[undefined, undefined, droplets.n]} frustumCulled={false}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshStandardMaterial color="#eef6ff" transparent opacity={0.85} roughness={0.05} emissive="#9fc6e0" emissiveIntensity={0.5} />
        </instancedMesh>

        {/* 長押しを受ける、見えない当たり判定 */}
        <mesh
          position-y={0.5}
          onPointerDown={onDown}
          onPointerOver={() => (document.body.style.cursor = "grab")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <cylinderGeometry args={[1.45, 1.45, 1.3, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* 徳利は回転させず、猪口の真上から注ぐ */}
      <group ref={pourRig} position={[2.3, -0.75, -0.3]} scale={0.88}>
        <group ref={tokkuri} visible={false}>
          <mesh geometry={tokkuriGeo}>
            <meshPhysicalMaterial map={tokkuriMap} roughness={0.2} clearcoat={1} clearcoatRoughness={0.08} side={THREE.DoubleSide} />
          </mesh>
          <object3D ref={spout} position={[0.16, 0.79, 0]} />
        </group>
        <mesh ref={stream} geometry={streamGeo} material={streamMat} visible={false} frustumCulled={false} />
      </group>
    </>
  );
}

/** 底から立ちのぼり、液面ではじける泡。注いでいる間は注ぎ口の下で激しく湧く */
function Bubbles({ sim }: { sim: Sim }) {
  const N = 90;
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const items = useMemo(
    () =>
      Array.from({ length: N }, () => ({
        x: 0,
        z: 0,
        a: Math.random() * Math.PI * 2,
        r: Math.random(),
        y: BOTTOM + Math.random() * 0.6,
        s: 0.008 + Math.random() * 0.018,
        v: 0.08 + Math.random() * 0.14,
        jet: false,
      })),
    []
  );
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const lv = sakeState.level;
    const boost = 1 + sim.flow * 3;
    items.forEach((b, i) => {
      b.y += b.v * boost * dt;
      if (b.y > lv) {
        b.jet = Math.random() < sim.flow * 0.7;
        b.y = b.jet ? lv - 0.05 - Math.random() * 0.25 : BOTTOM + 0.01;
        b.a = Math.random() * Math.PI * 2;
      }
      if (b.jet) {
        b.x = sim.impact.x + Math.cos(b.a) * b.r * 0.12;
        b.z = sim.impact.y + Math.sin(b.a) * b.r * 0.12;
      } else {
        // 高さに応じた内径の中に収める
        const inner = (innerR(b.y) - 0.05) * Math.sqrt(b.r);
        b.x = Math.cos(b.a + Math.sin(t + i) * 0.1) * inner;
        b.z = Math.sin(b.a) * inner;
      }
      dummy.position.set(b.x, b.y, b.z);
      dummy.quaternion.identity();
      const pop = 1 - THREE.MathUtils.smoothstep(b.y, lv - 0.04, lv);
      const shown = lv > BOTTOM + 0.08 ? 1 : 0;
      dummy.scale.setScalar(b.s * (0.6 + (b.y / Math.max(lv, 0.2)) * 0.6) * pop * shown);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshStandardMaterial color="#ffffff" transparent opacity={0.6} roughness={0.1} emissive="#9fc6e0" emissiveIntensity={0.4} />
    </instancedMesh>
  );
}

/** 舞い降りて液面に浮かぶ金箔。注いだり揺らしたりすると渦を巻く */
function Gold({ sim }: { sim: Sim }) {
  const N = 34;
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const items = useMemo(
    () =>
      Array.from({ length: N }, () => ({
        a: Math.random() * Math.PI * 2,
        rf: 0.15 + Math.random() * 0.75,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.8,
        sx: 0.03 + Math.random() * 0.045,
        sy: 0.03 + Math.random() * 0.045,
        fy: 0,
      })),
    []
  );
  const st = useRef({ gold: sakeState.gold, show: 0, swirl: 0.12 });
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const S = st.current;
    if (sakeState.gold !== S.gold) {
      S.gold = sakeState.gold;
      if (S.gold) items.forEach((it) => (it.fy = 0.6 + Math.random() * 1.8));
    }
    S.show = THREE.MathUtils.damp(S.show, S.gold ? 1 : 0, S.gold ? 8 : 3, dt);
    S.swirl = THREE.MathUtils.damp(S.swirl, 0.12 + sim.flow * 2.2 + sim.tiltVel.length() * 2.5, 1.5, dt);
    const lv = sakeState.level;
    const bulge = Math.max(0, lv - FULL);
    const R = innerR(Math.min(lv, FULL)) * 0.9;
    items.forEach((it, i) => {
      it.a += (S.swirl * dt) / (0.3 + it.rf);
      let x = Math.cos(it.a) * R * it.rf;
      let z = Math.sin(it.a) * R * it.rf;
      if (it.fy > 0) {
        it.fy = Math.max(0, it.fy - dt * 0.55);
        x += Math.sin(t * 2.3 + i) * 0.25 * it.fy;
        z += Math.cos(t * 1.9 + i * 2) * 0.2 * it.fy;
        if (it.fy === 0 && lv > BOTTOM + 0.02) addRipple(sim.cupLiquid, x, z, 0.25);
      }
      const y = Math.min(lv, FULL) + x * sim.total.x + z * sim.total.y + bulge * (1 - it.rf * it.rf) + 0.006 + it.fy;
      dummy.position.set(x, y, z);
      const flutter = it.fy > 0 ? Math.sin(t * 5 + i) * 1.1 : 0;
      dummy.rotation.set(-Math.PI / 2 + flutter + sim.total.y * 2, sim.total.x * 2, it.rot + t * it.spin);
      const shown = lv > BOTTOM + 0.02 || it.fy > 0 ? S.show : 0;
      dummy.scale.set(it.sx * shown, it.sy * shown, 1);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false}>
      <circleGeometry args={[1, 5]} />
      <meshStandardMaterial color="#ffd873" metalness={0.55} roughness={0.28} emissive="#c8901c" emissiveIntensity={0.9} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

const AROMA_VERT = /* glsl */ `
uniform float uTime, uDpr, uLevel;
attribute vec3 aSeed;
varying float vAlpha;
void main() {
  float life = fract(uTime * (0.04 + aSeed.z * 0.04) + aSeed.x);
  vec3 p = position;
  p.y = uLevel + life * 3.0;
  float sw = sin(uTime * 0.6 + aSeed.y * 6.28 + life * 5.0);
  p.x += sw * 0.35 * life;
  p.z += cos(uTime * 0.5 + aSeed.x * 6.28) * 0.25 * life;
  vAlpha = sin(life * 3.14159) * (0.3 + aSeed.y * 0.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (14.0 + aSeed.z * 30.0) * uDpr / -mv.z;
}`;

const AROMA_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vAlpha * uAlpha);
  #include <colorspace_fragment>
}`;

/** 液面から立ちのぼる、吟醸香の粒。酒が入っているときだけ */
function Aroma() {
  const N = 140;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.8;
      pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: AROMA_VERT,
        fragmentShader: AROMA_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uLevel: { value: BOTTOM }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color("#8fc2e6") } },
      }),
    []
  );
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uDpr.value = state.gl.getPixelRatio();
    mat.uniforms.uLevel.value = Math.min(sakeState.level, FULL);
    mat.uniforms.uAlpha.value = THREE.MathUtils.smoothstep(sakeState.level, 0.25, 0.6);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 5.8, 4.4], fov: 38 }} onCreated={({ camera }) => camera.lookAt(0, 0.1, 0)} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[-3, 6, 4]} intensity={1.6} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#5aa0c8" position={[-5, 1, 0]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} />
        <Lightformer form="ring" intensity={2} position={[4, 2, 3]} scale={2} />
      </Environment>
      <Sake />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.4} luminanceThreshold={0.95} />
        <Vignette darkness={0.45} offset={0.3} />
      </EffectComposer>
    </FixedCanvas>
  );
}
