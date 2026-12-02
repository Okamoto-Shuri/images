"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import FixedCanvas from "@/components/FixedCanvas";
import { AMENITY_FLOORS, FLOORS, PLAN_FLOOR, SHOT, soranoState } from "./state";
import { PLANS, type RoomKind } from "./data";

// ---------------------------------------------------------------------------
// 寸法。タワーは原点に建ち、西（-x）に公園と海、その先に富士山がある
// ---------------------------------------------------------------------------
const FW = 1.3; // 基準階の幅（x）
const FD = 1.1; // 奥行き（z）
const FR = 0.3; // 角の丸み
const H = 0.42; // 1グループ（3フロア）の高さ
const PODIUM = 0.34;
const TOWER_H = FLOORS * H;
const PARK = { x: -5.2, z: 2.2, r: 3.4 };
const SEA = { x: -190, z: 30, r: 172 };
const FUJI = new THREE.Vector3(-118, 0, -52);

/** 1〜45階の、床の高さ（ワールド座標） */
const floorY = (f: number) => PODIUM + ((f - 1) / 45) * TOWER_H + 0.12;

const rand = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();

// ---------------------------------------------------------------------------
// 時刻ごとの空の色。hour の間を線形補間する
// ---------------------------------------------------------------------------
type Stop = { h: number; zen: string; hor: string; sun: string; sunI: number; amb: string; night: number };
const STOPS: Stop[] = [
  { h: 0, zen: "#030817", hor: "#131c38", sun: "#8ea4d8", sunI: 0.35, amb: "#1b2442", night: 1 },
  { h: 4.4, zen: "#0a1433", hor: "#2a2a50", sun: "#8ea4d8", sunI: 0.3, amb: "#1f2746", night: 1 },
  { h: 5.2, zen: "#2b3d72", hor: "#ec9d86", sun: "#ff9868", sunI: 0.7, amb: "#6d6891", night: 0.45 },
  { h: 6.1, zen: "#5a86c6", hor: "#f8cba5", sun: "#ffc590", sunI: 1.8, amb: "#aeaac2", night: 0 },
  { h: 8, zen: "#3f7fd6", hor: "#d3e3f2", sun: "#fff0dc", sunI: 2.6, amb: "#bccadc", night: 0 },
  { h: 12, zen: "#2c6bd0", hor: "#c6dcf2", sun: "#fffaf1", sunI: 3.2, amb: "#b3c6de", night: 0 },
  { h: 15.3, zen: "#3a78cc", hor: "#e2ddd2", sun: "#ffeccc", sunI: 2.9, amb: "#bcc3d0", night: 0 },
  { h: 16.8, zen: "#4a6aa8", hor: "#f6c08c", sun: "#ffb676", sunI: 2.2, amb: "#b8abb2", night: 0 },
  { h: 17.8, zen: "#2c3c78", hor: "#ff8a5a", sun: "#ff6c3a", sunI: 1.4, amb: "#907892", night: 0.2 },
  { h: 18.6, zen: "#1a2152", hor: "#cf7466", sun: "#ff7a52", sunI: 0.5, amb: "#4c4870", night: 0.65 },
  { h: 19.5, zen: "#070d2b", hor: "#2d3064", sun: "#8ea4d8", sunI: 0.35, amb: "#242b52", night: 1 },
  { h: 24, zen: "#030817", hor: "#131c38", sun: "#8ea4d8", sunI: 0.35, amb: "#1b2442", night: 1 },
];
const STOP_COLORS = STOPS.map((s) => ({
  zen: new THREE.Color(s.zen),
  hor: new THREE.Color(s.hor),
  sun: new THREE.Color(s.sun),
  amb: new THREE.Color(s.amb),
}));

/** 全シェーダーで共有する uniform。DayCycle が毎フレーム書き換える */
const U = {
  uZenith: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uSunColor: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunI: { value: 1 },
  uAmbient: { value: new THREE.Color() },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uFogD: { value: 0.0075 },
};

/** 日の出 5:10、日の入り 18:10 で東（+x）から西（-x）へ。夜は月の向き */
function sunDirection(h: number, out: THREE.Vector3) {
  const a = ((h - 5.15) / 13) * Math.PI;
  if (a > 0 && a < Math.PI) out.set(Math.cos(a), Math.sin(a) * 0.82, Math.sin(a) * 0.45 - 0.22);
  else out.set(0.35, 0.75, 0.55);
  return out.normalize();
}

// 共通の GLSL。空の色を方向から引き、霧をかける
const COMMON = /* glsl */ `
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunColor; uniform vec3 uSunDir;
uniform float uSunI; uniform vec3 uAmbient; uniform float uNight; uniform float uTime; uniform float uFogD;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.; float a = .5; for(int i=0;i<5;i++){ v += a*noise(p); p = p*2.03 + 17.1; a *= .5; } return v; }
vec3 skyAt(vec3 d){
  float h = max(d.y, 0.);
  vec3 c = mix(uHorizon, uZenith, pow(h, .5));
  if (d.y < 0.) c = mix(uHorizon, uAmbient * .35, clamp(-d.y * 3., 0., 1.));
  return c;
}
vec3 applyFog(vec3 c, vec3 wp){
  float d = length(wp - cameraPosition);
  float f = 1. - exp(-pow(uFogD * d, 1.5));
  vec3 fogC = mix(uHorizon, uZenith, .18);
  return mix(c, fogC, clamp(f, 0., .92));
}
`;

const ENDING = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// ---------------------------------------------------------------------------
// 空（グラデーション、太陽、雲、星、月）
// ---------------------------------------------------------------------------
function Sky() {
  const mesh = useRef<THREE.Mesh>(null!);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: U,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main(){
            vDir = position;
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            gl_Position = p.xyww;
          }`,
        fragmentShader: /* glsl */ `
          ${COMMON}
          varying vec3 vDir;
          void main(){
            vec3 d = normalize(vDir);
            vec3 col = skyAt(d);
            float day = 1. - uNight;
            float sd = max(dot(d, uSunDir), 0.);
            // 太陽まわりの光と、地平線の照り返し
            col += uSunColor * (pow(sd, 6.) * .28 + pow(sd, 90.) * .9) * day;
            vec2 hd = normalize(d.xz + 1e-4); vec2 hs = normalize(uSunDir.xz + 1e-4);
            col += uSunColor * pow(1. - max(d.y, 0.), 8.) * pow(max(dot(hd, hs), 0.), 2.) * .35 * day;
            col += uSunColor * smoothstep(.99955, .9998, sd) * 12. * day;
            // 雲（地平線に近いほど薄く伸びる）
            if (d.y > 0.) {
              vec2 uv = d.xz / (d.y + .08) * 1.1 + vec2(uTime * .006, uTime * .002);
              float n = fbm(uv) * .75 + fbm(uv * 3.1 + 5.) * .25;
              float c = smoothstep(.46, .74, n) * smoothstep(.0, .18, d.y);
              float edge = smoothstep(.5, .7, n) - smoothstep(.62, .85, n);
              vec3 lit = mix(uHorizon * 1.05, vec3(1.), .45 * day) * (.55 + .45 * day);
              vec3 shade = mix(uZenith, uHorizon, .5) * (.7 + .1 * day);
              vec3 cc = mix(shade, lit, smoothstep(.55, .8, n));
              cc += uSunColor * edge * pow(sd, 3.) * 1.4 * day;
              col = mix(col, cc, c * (.85 - .45 * uNight));
            }
            // 星と月
            if (uNight > 0. && d.y > 0.) {
              vec2 suv = vec2(atan(d.z, d.x), asin(d.y)) * 150.;
              vec2 id = floor(suv);
              float r = hash(id);
              float s = step(.988, r) * smoothstep(.16, 0., length(fract(suv) - .5)) * (.5 + hash(id + 3.) * .8);
              s *= .6 + .4 * sin(uTime * 2. + r * 80.);
              col += vec3(.85, .9, 1.) * s * smoothstep(.6, 1., uNight) * smoothstep(0., .25, d.y) * 1.6;
              vec3 md = normalize(vec3(.45, .42, -.8));
              float m = dot(d, md);
              col += vec3(1., .96, .88) * (smoothstep(.99975, .99985, m) * 2.2 + pow(max(m, 0.), 900.) * .25) * smoothstep(.6, 1., uNight);
            }
            gl_FragColor = vec4(col, 1.);
            ${ENDING}
          }`,
      }),
    []
  );
  useFrame(({ camera }) => mesh.current.position.copy(camera.position));
  return (
    <mesh ref={mesh} material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[400, 48, 24]} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// 時刻の進行。空の色、光、霧をまとめて更新する
// ---------------------------------------------------------------------------
function DayCycle() {
  const sun = useRef<THREE.DirectionalLight>(null!);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const hour = useRef(soranoState.clock);
  const tmp = useMemo(() => new THREE.Color(), []);
  const { scene } = useThree();

  useFrame((state, dt) => {
    const target = targetHour();
    hour.current = THREE.MathUtils.damp(hour.current, target, 1.6, Math.min(dt, 0.1));
    const h = hour.current;
    soranoState.clock = h;
    let i = 0;
    while (i < STOPS.length - 2 && STOPS[i + 1].h < h) i++;
    const a = STOPS[i];
    const b = STOPS[i + 1];
    const t = THREE.MathUtils.smoothstep(h, a.h, b.h);
    const ca = STOP_COLORS[i];
    const cb = STOP_COLORS[i + 1];
    U.uZenith.value.copy(ca.zen).lerp(cb.zen, t);
    U.uHorizon.value.copy(ca.hor).lerp(cb.hor, t);
    U.uSunColor.value.copy(ca.sun).lerp(cb.sun, t);
    U.uAmbient.value.copy(ca.amb).lerp(cb.amb, t);
    U.uSunI.value = THREE.MathUtils.lerp(a.sunI, b.sunI, t);
    U.uNight.value = THREE.MathUtils.lerp(a.night, b.night, t);
    U.uTime.value = state.clock.elapsedTime;
    sunDirection(h, U.uSunDir.value);

    sun.current.position.copy(U.uSunDir.value).multiplyScalar(30);
    sun.current.color.copy(U.uSunColor.value);
    sun.current.intensity = U.uSunI.value;
    hemi.current.color.copy(tmp.copy(U.uZenith.value).lerp(U.uHorizon.value, 0.5));
    hemi.current.groundColor.copy(U.uAmbient.value).multiplyScalar(0.5);
    hemi.current.intensity = 0.6 + (1 - U.uNight.value) * 1.4;
    if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(U.uHorizon.value);
  });

  return (
    <>
      <fogExp2 attach="fog" args={["#ffffff", 0.009]} />
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={11}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}

/** いまのカットと進み具合から、目標の時刻を決める */
function targetHour() {
  const s = soranoState;
  if (s.shot === SHOT.view) return s.viewHour;
  const [h0, h1] = SHOTS[s.shot]?.h ?? [12, 12];
  return THREE.MathUtils.lerp(h0, h1, s.sub);
}

// ---------------------------------------------------------------------------
// 地面・公園・海・富士山
// ---------------------------------------------------------------------------
function Ground() {
  const trees = useMemo(() => {
    const out: { p: [number, number, number]; s: number }[] = [];
    let guard = 0;
    while (out.length < 170 && guard++ < 4000) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * (PARK.r - 0.25);
      const x = PARK.x + Math.cos(a) * r;
      const z = PARK.z + Math.sin(a) * r;
      // 園路（十字）と池をよける
      if (Math.abs(x - PARK.x) < 0.22 || Math.abs(z - PARK.z) < 0.22) continue;
      if (Math.hypot(x - PARK.x - 1, z - PARK.z + 1.1) < 0.8) continue;
      out.push({ p: [x, 0, z], s: 0.14 + rand() * 0.16 });
    }
    // 街路樹。タワーの前の並木道
    for (let i = 0; i < 14; i++) out.push({ p: [-2.2 + i * 0.45, 0, 3.9], s: 0.12 }, { p: [3.9, 0, -3 + i * 0.5], s: 0.12 });
    return out;
  }, []);
  const treeRef = useRef<THREE.InstancedMesh>(null!);
  const treeGeo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    g.scale(1, 1.25, 1);
    g.translate(0, 1.35, 0);
    const trunk = new THREE.CylinderGeometry(0.12, 0.16, 0.6, 5);
    trunk.translate(0, 0.3, 0);
    return mergeGeometries([g.toNonIndexed(), trunk.toNonIndexed()])!;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    trees.forEach((t, i) => {
      m.makeRotationY(rand() * 6).scale(new THREE.Vector3(t.s, t.s * (0.8 + rand() * 0.5), t.s)).setPosition(...t.p);
      treeRef.current.setMatrixAt(i, m);
      treeRef.current.setColorAt(i, c.setHSL(0.26 + rand() * 0.08, 0.35 + rand() * 0.15, 0.3 + rand() * 0.12));
    });
    treeRef.current.instanceMatrix.needsUpdate = true;
    if (treeRef.current.instanceColor) treeRef.current.instanceColor.needsUpdate = true;
  }, [trees]);

  const ground = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 });
    // 道路・街灯・車の光跡を描く。影を受けたいので MeshStandardMaterial に差し込む
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = U.uNight;
      sh.uniforms.uTime = U.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vGP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vGP; uniform float uNight; uniform float uTime;
          float h1(float n){ return fract(sin(n) * 43758.5453); }
          // 大通りまでの距離（x 方向の通りは 10.15 間隔、z 方向は 8.7 間隔）
          vec2 avenue(vec2 p){ return abs(mod(p + vec2(5.075, 4.35), vec2(10.15, 8.7)) - vec2(5.075, 4.35)); }`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec2 p = vGP.xz;
          vec2 av = avenue(p);
          float r = length(p);
          float city = 1. - smoothstep(58., 70., r);
          vec2 cell = abs(fract(p / 1.45 + .5) - .5) * 1.45;
          float minor = max(step(.6, cell.x), step(.6, cell.y)) * city;
          float road = max(step(av.x, .62), step(av.y, .62)) * city;
          vec3 c = vec3(.58, .56, .53);
          c = mix(c, vec3(.42, .42, .43), minor);
          c = mix(c, vec3(.24, .25, .27), road);
          float dash = step(av.x, .02) * step(.5, fract(p.y * 1.5)) + step(av.y, .02) * step(.5, fract(p.x * 1.5));
          c = mix(c, vec3(.85), dash * city * .8);
          diffuseColor.rgb = c;`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          {
            vec2 p = vGP.xz;
            vec2 av = avenue(p);
            float city = 1. - smoothstep(55., 68., length(p));
            // 街灯：大通りの両側に等間隔
            float lx = smoothstep(.07, 0., length(vec2(abs(av.x - .55), abs(fract(p.y / .7) - .5) * .7)));
            float lz = smoothstep(.07, 0., length(vec2(abs(av.y - .55), abs(fract(p.x / .7) - .5) * .7)));
            vec3 glow = vec3(1., .62, .3) * (lx + lz) * 3.;
            glow += vec3(1., .6, .3) * (smoothstep(.6, .0, abs(av.x - .55)) * .06 + smoothstep(.6, .0, abs(av.y - .55)) * .06);
            // 車の光跡：片側は白いヘッドライト、反対は赤いテールランプ
            float idx = floor((p.x + 5.075) / 10.15);
            float idz = floor((p.y + 4.35) / 8.7);
            float lane = sign(mod(p.x + 5.075, 10.15) - 5.075);
            float carsX = step(abs(av.x - .22), .05) * step(.86, fract(p.y * .45 + uTime * .5 * lane + h1(idx) * 9.));
            float laneZ = sign(mod(p.y + 4.35, 8.7) - 4.35);
            float carsZ = step(abs(av.y - .22), .05) * step(.86, fract(p.x * .45 + uTime * .5 * laneZ + h1(idz + 7.) * 9.));
            glow += mix(vec3(1.6, .15, .1), vec3(1.8, 1.7, 1.5), step(0., lane)) * carsX * 1.4;
            glow += mix(vec3(1.6, .15, .1), vec3(1.8, 1.7, 1.5), step(0., laneZ)) * carsZ * 1.4;
            totalEmissiveRadiance += glow * uNight * city;
          }`
        );
    };
    return m;
  }, []);

  const water = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: /* glsl */ `
          varying vec3 vWorld;
          void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          ${COMMON}
          varying vec3 vWorld;
          void main(){
            vec2 p = vWorld.xz;
            float t = uTime * .35;
            vec2 g = vec2(fbm(p * .35 + vec2(t, 0.)) - .5, fbm(p * .35 + vec2(0., t) + 9.) - .5);
            g += vec2(noise(p * 2.4 - t * 2.) - .5, noise(p * 2.4 + t * 2.) - .5) * .35;
            vec3 n = normalize(vec3(g.x * .5, 1., g.y * .5));
            vec3 v = normalize(cameraPosition - vWorld);
            vec3 r = reflect(-v, n);
            float fres = .08 + .92 * pow(1. - max(dot(n, v), 0.), 4.);
            vec3 deep = mix(vec3(.02, .07, .12), uZenith * .35, .5) * (.3 + .7 * (1. - uNight));
            vec3 col = mix(deep, skyAt(r) * .9, fres);
            float s = pow(max(dot(r, uSunDir), 0.), 180.);
            col += uSunColor * s * uSunI * 2.5 * (1. - uNight * .8);
            // 対岸の街の灯りが水面に揺れる
            float lights = step(.93, noise(vec2(p.x * 3., p.y * .4 + g.x * 2.))) * uNight;
            col += vec3(1., .7, .4) * lights * .5 * smoothstep(-40., -18., vWorld.x);
            col = applyFog(col, vWorld);
            gl_FragColor = vec4(col, 1.);
            ${ENDING}
          }`,
      }),
    []
  );

  const fuji = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uHeight: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec3 vLocal; varying vec3 vNormalW; varying vec3 vWorld;
        void main(){ vLocal = position; vNormalW = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        ${COMMON}
        uniform float uHeight;
        varying vec3 vLocal; varying vec3 vNormalW; varying vec3 vWorld;
        void main(){
          float a = atan(vLocal.z, vLocal.x);
          float y = vLocal.y / uHeight;
          float line = .58 + .07 * sin(a * 9.) + .04 * sin(a * 23. + 1.) + (noise(vec2(a * 6., y * 4.)) - .5) * .12;
          float snow = smoothstep(line, line + .03, y);
          vec3 rock = vec3(.23, .29, .4);
          vec3 base = mix(rock, vec3(.95, .96, 1.), snow);
          float diff = max(dot(normalize(vNormalW), uSunDir), 0.);
          vec3 col = base * (uAmbient * .7 + uSunColor * uSunI * diff * .35);
          col = mix(col, uHorizon, .5 - snow * .18);
          col = mix(col, uZenith * .25 + uHorizon * .25, uNight * .6);
          gl_FragColor = vec4(col, 1.);
          ${ENDING}
        }`,
    });
    const make = (height: number, radius: number, crater: number) => {
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        pts.push(new THREE.Vector2(radius * (crater + (1 - crater) * Math.pow(t, 2.1)), height * (1 - t)));
      }
      pts.unshift(new THREE.Vector2(0, height * 0.985));
      return new THREE.LatheGeometry(pts, 96);
    };
    const hills = (() => {
      const pts: THREE.Vector2[] = [new THREE.Vector2(0, 5)];
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector2(36 * t, 5 * Math.cos((t * Math.PI) / 2) ** 1.4));
      }
      return new THREE.LatheGeometry(pts, 64);
    })();
    return { mat, main: make(17, 40, 0.05), ridge: hills };
  }, []);
  fuji.mat.uniforms.uHeight.value = 17;
  // 手前の山並みは雪をかぶらない高さとして扱う
  const ridgeMat = useMemo(() => {
    const m = fuji.mat.clone();
    m.uniforms = { ...U, uHeight: { value: 40 } };
    return m;
  }, [fuji]);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={ground}>
        <circleGeometry args={[320, 64]} />
      </mesh>
      {/* タワー前の広場と、水盤 */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow>
        <circleGeometry args={[3.7, 64]} />
        <meshStandardMaterial color="#dcd6cb" roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, 2.55]}>
        <planeGeometry args={[2.6, 0.7]} />
        <meshStandardMaterial color="#8fb0cc" roughness={0.15} metalness={0.1} />
      </mesh>
      {/* 公園 */}
      <mesh rotation-x={-Math.PI / 2} position={[PARK.x, 0.006, PARK.z]} receiveShadow>
        <circleGeometry args={[PARK.r, 64]} />
        <meshStandardMaterial color="#86a06a" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[PARK.x + 1, 0.01, PARK.z - 1.1]}>
        <circleGeometry args={[0.7, 40]} />
        <meshStandardMaterial color="#7fa4c0" roughness={0.15} metalness={0.1} />
      </mesh>
      <instancedMesh ref={treeRef} args={[treeGeo, undefined, trees.length]} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.95} flatShading />
      </instancedMesh>
      {/* 湾。弧を描く海岸線になるよう、大きな円を置く */}
      <mesh rotation-x={-Math.PI / 2} position={[SEA.x, 0.012, SEA.z]} material={water}>
        <circleGeometry args={[SEA.r, 160]} />
      </mesh>
      <mesh geometry={fuji.main} material={fuji.mat} position={FUJI} />
      <mesh geometry={fuji.ridge} material={ridgeMat} position={[-130, 0, 30]} scale={[1.6, 0.9, 1]} />
      <mesh geometry={fuji.ridge} material={ridgeMat} position={[-70, 0, -130]} scale={[2.2, 1.1, 1]} />
      <mesh geometry={fuji.ridge} material={ridgeMat} position={[-150, 0, -90]} scale={[1.4, 1.3, 1]} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// 周りの街。箱をインスタンスで並べ、窓はシェーダーで描く（夜は灯りがともる）
// ---------------------------------------------------------------------------
function City() {
  const { geo, mat, mats } = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const seeds: number[] = [];
    const STEP = 1.45;
    const m = new THREE.Matrix4();
    for (let gx = -40; gx <= 40; gx++) {
      for (let gz = -40; gz <= 40; gz++) {
        const x = gx * STEP + (rand() - 0.5) * 0.3;
        const z = gz * STEP + (rand() - 0.5) * 0.3;
        const r = Math.hypot(x, z);
        if (r < 4.3 || r > 62) continue;
        if (Math.hypot(x - PARK.x, z - PARK.z) < PARK.r + 0.5) continue;
        if (Math.hypot(x - SEA.x, z - SEA.z) < SEA.r + 1.5) continue;
        // 南の並木道と、南西（公園側）の見通しは空けておく
        if (Math.abs(x) < 2.6 && z > 0 && z < 18) continue;
        if (Math.abs(x * 0.82 + z * 0.57) < 2.4 && x < 0 && z > 0 && r < 20) continue;
        // 大通り
        if (Math.abs(gz) % 6 === 0 || Math.abs(gx) % 7 === 0) continue;
        if (rand() < 0.08) continue;
        const downtown = Math.exp(-(Math.pow(x - 12, 2) + Math.pow(z + 10, 2)) / 90);
        const nearby = Math.exp(-r / 22);
        let h = 0.18 + Math.pow(rand(), 2.6) * 1.3 * (0.5 + nearby) + downtown * rand() * 4.5;
        if (rand() < 0.015) h += 2 + rand() * 2;
        // タワーのまわりは低層にして、見上げたときに隠れないようにする
        h *= THREE.MathUtils.smoothstep(r, 4, 12) * 0.85 + 0.15;
        const w = STEP * (0.45 + rand() * 0.4);
        const d = STEP * (0.45 + rand() * 0.4);
        m.makeScale(w, h, d).setPosition(x, 0, z);
        mats.push(m.clone());
        seeds.push(rand());
      }
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying float vSeed;
        void main(){
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
          vWorld = w.xyz;
          vN = normalize(mat3(instanceMatrix) * normal);
          vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vLocal = position * sc;
          vSeed = aSeed;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${COMMON}
        varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying float vSeed;
        void main(){
          vec3 n = normalize(vN);
          float roof = step(.5, n.y);
          float u = abs(n.x) > .5 ? vLocal.z : vLocal.x;
          vec2 cell = vec2(u / .11, vLocal.y / .12);
          vec2 id = floor(cell); vec2 f = fract(cell);
          float win = step(.2, f.x) * step(f.x, .8) * step(.28, f.y) * step(f.y, .82) * (1. - roof) * step(.09, vLocal.y);
          vec3 base = mix(vec3(.8, .78, .74), vec3(.5, .55, .62), hash(vec2(vSeed * 91., 3.)));
          base = mix(base, vec3(.72, .6, .5), step(.8, vSeed));
          base = mix(base, vec3(.36, .4, .46), step(.93, vSeed));
          float diff = max(dot(n, uSunDir), 0.);
          vec3 light = uAmbient * .34 + uSunColor * uSunI * diff * .32;
          light *= mix(.55, 1., smoothstep(0., .5, vLocal.y));
          vec3 col = base * light * (roof > .5 ? 1.05 : 1.);
          vec3 glass = mix(uHorizon, uZenith, .6) * .45 * (1. - uNight * .7);
          col = mix(col, glass + base * light * .15, win * .8);
          // 夜の灯り
          float on = step(.48, hash(id + vSeed * 37.));
          vec3 lamp = mix(vec3(1., .64, .34), vec3(.95, .86, .72), step(.6, hash(id.yx + vSeed * 13.)));
          col += lamp * win * on * uNight * (.5 + hash(id * 1.7) * 1.1);
          // 屋上の航空障害灯（高い建物だけ）
          col = applyFog(col, vWorld);
          gl_FragColor = vec4(col, 1.);
          ${ENDING}
        }`,
    });
    return { geo, mat, mats };
  }, []);

  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    mats.forEach((m, i) => ref.current.setMatrixAt(i, m));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [mats]);
  return <instancedMesh ref={ref} args={[geo, mat, mats.length]} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// タワー
// ---------------------------------------------------------------------------

/** 角の丸い長方形の輪郭。点と外向きの法線を返す */
function outline(w: number, d: number, r: number, n = 120) {
  const shape = roundedShape(w, d, r);
  const pts = shape.getSpacedPoints(n).slice(0, n);
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    return { p, n: new THREE.Vector2(t.y, -t.x) };
  });
}

function roundedShape(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = d / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** 輪郭に沿った側面だけの帯。uv.x は周長（ワールド単位）、uv.y は 0〜1 */
function strip(w: number, d: number, r: number, h: number, y0 = 0) {
  const ring = outline(w, d, r, 160);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  for (let i = 0; i <= ring.length; i++) {
    const cur = ring[i % ring.length];
    if (i > 0) len += cur.p.distanceTo(ring[i - 1].p);
    // Shape の y を -z に向ける（ExtrudeGeometry を rotateX(-π/2) したときと合わせる）
    pos.push(cur.p.x, y0, -cur.p.y, cur.p.x, y0 + h, -cur.p.y);
    nor.push(cur.n.x, 0, -cur.n.y, cur.n.x, 0, -cur.n.y);
    uv.push(len, 0, len, 1);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function plate(w: number, d: number, r: number, depth: number) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w, d, r), { depth, bevelEnabled: false, curveSegments: 12 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** 輪郭に沿って縦のフィンを並べ、1つのジオメトリにまとめる */
function fins(h: number, every: number, depth = 0.06) {
  const ring = outline(FW, FD, FR, 400);
  const parts: THREE.BufferGeometry[] = [];
  let acc = 0;
  for (let i = 1; i < ring.length; i++) {
    acc += ring[i].p.distanceTo(ring[i - 1].p);
    if (acc < every) continue;
    acc = 0;
    const { p, n } = ring[i];
    const g = new THREE.BoxGeometry(0.014, h, depth);
    g.lookAt(new THREE.Vector3(n.x, 0, -n.y));
    g.translate(p.x + n.x * depth * 0.5, h / 2, -p.y - n.y * depth * 0.5);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

const glassVertex = /* glsl */ `
  varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
  void main(){
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.);
    vWorld = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

function glassMaterial(index: number) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uFloor: { value: index }, uGlow: { value: 0 }, uCut: { value: 0 } },
    transparent: true,
    vertexShader: glassVertex,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform float uFloor; uniform float uGlow; uniform float uCut;
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vWorld);
        if (!gl_FrontFacing) n = -n;
        vec3 r = reflect(-v, n);
        float fres = .18 + .82 * pow(1. - max(dot(n, v), 0.), 3.);
        float cu = vUv.x / .105;
        float cv = vUv.y * 3.;
        vec2 id = vec2(floor(cu), floor(cv) + uFloor * 3.);
        float fx = fract(cu); float fy = fract(cv);
        float mull = 1. - step(.07, fx) * step(fx, .93);
        float band = step(fy, .16);
        // 室内：昼はほの暗く、夜は部屋ごとに灯りがつく
        float on = step(.42, hash(id * .731 + 4.));
        float warm = hash(id.yx + 11.);
        vec3 lamp = mix(vec3(1., .66, .36), vec3(1., .86, .66), warm) * (.9 + warm * 1.2);
        vec3 inside = mix(vec3(.05, .07, .1), vec3(.22, .2, .18), (1. - uNight) * .6);
        inside += lamp * on * uNight * smoothstep(.1, .5, fy) * (1. - smoothstep(.85, 1., fy) * .5);
        vec3 refl = skyAt(r);
        refl += uSunColor * pow(max(dot(r, uSunDir), 0.), 220.) * uSunI * 4. * (1. - uNight);
        vec3 col = mix(inside, refl, fres * (1. - uNight * .55));
        // 窓の縦桟と、各フロアのスパンドレル
        float diff = max(dot(n, uSunDir), 0.);
        vec3 frame = vec3(.86, .83, .78) * (uAmbient * .6 + uSunColor * uSunI * diff * .35);
        frame = mix(frame, vec3(1., .72, .36) * 1.4, uGlow * band);
        col = mix(col, frame, max(mull * .85, band));
        col += vec3(1., .7, .35) * uGlow * .18;
        col = applyFog(col, vWorld);
        float alpha = mix(.96, .4, uCut);
        alpha = max(alpha, max(mull, band));
        gl_FragColor = vec4(col, alpha);
        ${ENDING}
      }`,
  });
}

type Wall = [number, number, number, number];
// 1フロアの間仕切り壁。フットプリントを 0〜1 の比率で表した線分 [x1, z1, x2, z2]
const WALLS: Wall[] = [
  [0.38, 0, 0.38, 0.55],
  [0, 0.55, 0.62, 0.55],
  [0.62, 0.3, 0.62, 1],
  [0.62, 0.3, 1, 0.3],
  [0.8, 0.3, 0.8, 0.62],
  [0.18, 0.55, 0.18, 1],
  [0.38, 0.75, 0.62, 0.75],
];

function wallGeometry(walls: Wall[], w = FW * 0.86, d = FD * 0.86, h = H * 0.5) {
  const parts = walls.map(([x1, z1, x2, z2]) => {
    const len = Math.hypot((x2 - x1) * w, (z2 - z1) * d) + 0.02;
    const g = new THREE.BoxGeometry(len, h, 0.022);
    g.rotateY(-Math.atan2((z2 - z1) * d, (x2 - x1) * w));
    g.translate(((x1 + x2) / 2 - 0.5) * w, h / 2 + 0.04, ((z1 + z2) / 2 - 0.5) * d);
    return g;
  });
  return mergeGeometries(parts)!;
}

const ROOM_COLOR: Record<RoomKind, string> = { ldk: "#c8a47c", room: "#dcc6a4", wet: "#b9d0dc", entry: "#d6d0c7" };

/** 間取りセクションで引き出す階の中身。選んだ間取りの壁と床を並べる */
function PlanInterior() {
  const plans = useMemo(
    () =>
      PLANS.map((pl) => {
        const w = FW * 0.84;
        const d = FD * 0.84;
        const walls: Wall[] = [];
        pl.rooms.forEach(([x, y, rw, rh]) => {
          const a = [x / 100, y / 70, (x + rw) / 100, (y + rh) / 70];
          walls.push([a[0], a[1], a[2], a[1]], [a[2], a[1], a[2], a[3]], [a[0], a[3], a[2], a[3]], [a[0], a[1], a[0], a[3]]);
        });
        return {
          walls: wallGeometry(walls, w, d, H * 0.55),
          rooms: pl.rooms.map(([x, y, rw, rh, , kind]) => ({
            pos: [((x + rw / 2) / 100 - 0.5) * w, 0.045, ((y + rh / 2) / 70 - 0.5) * d] as [number, number, number],
            size: [(rw / 100) * w - 0.01, (rh / 70) * d - 0.01] as [number, number],
            mat: new THREE.MeshStandardMaterial({ color: ROOM_COLOR[kind], roughness: 0.8 }),
          })),
        };
      }),
    []
  );
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#faf7f1", roughness: 0.7 }), []);
  const gold = useMemo(() => new THREE.Color("#ffb45a"), []);
  const groups = useRef<(THREE.Group | null)[]>([]);
  // 間取りの切り替えは React を通さず、表示の切り替えだけで行う
  useFrame(() => {
    groups.current.forEach((g, k) => g && (g.visible = soranoState.plan === k));
    plans[soranoState.plan].rooms.forEach((r, i) => {
      r.mat.emissive.copy(gold);
      r.mat.emissiveIntensity = THREE.MathUtils.lerp(r.mat.emissiveIntensity, soranoState.room === i ? 0.6 : 0, 0.15);
    });
  });
  return plans.map((p, k) => (
    <group
      key={k}
      ref={(el) => {
        groups.current[k] = el;
      }}
    >
      <mesh geometry={p.walls} material={wallMat} castShadow />
      {p.rooms.map((r, i) => (
        <mesh key={i} position={r.pos} rotation-x={-Math.PI / 2} material={r.mat}>
          <planeGeometry args={r.size} />
        </mesh>
      ))}
    </group>
  ));
}

function Tower() {
  const group = useRef<THREE.Group>(null!);
  const floors = useRef<(THREE.Group | null)[]>([]);
  const explode = useRef(0);
  const pull = useRef<number[]>(Array(FLOORS).fill(0));
  const glow = useRef<number[]>(Array(FLOORS).fill(0));
  const crownMat = useRef<THREE.MeshStandardMaterial>(null!);
  const beacon = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ff3030", toneMapped: false }), []);
  const planRef = useRef<THREE.Group>(null!);
  const genericRef = useRef<THREE.Mesh>(null!);
  const quakeRings = useRef<THREE.Group>(null!);

  const geos = useMemo(
    () => ({
      slab: plate(FW + 0.12, FD + 0.12, FR + 0.06, 0.04),
      rail: strip(FW + 0.115, FD + 0.115, FR + 0.058, 0.07, 0.04),
      glass: strip(FW, FD, FR, H - 0.04, 0.04),
      fins: fins(H - 0.04, 0.3),
      walls: wallGeometry(WALLS),
      crownFins: fins(0.7, 0.16, 0.05),
      crownBand: strip(FW + 0.02, FD + 0.02, FR + 0.01, 0.05, 0),
      roof: plate(FW, FD, FR, 0.03),
      podium: plate(2.9, 2.4, 0.5, PODIUM),
      podiumGlass: strip(2.86, 2.36, 0.48, PODIUM * 0.62, 0.02),
    }),
    []
  );
  const glassMats = useMemo(() => Array.from({ length: FLOORS }, (_, i) => glassMaterial(i)), []);
  const podiumGlass = useMemo(() => glassMaterial(-3), []);
  const slabMats = useMemo(() => Array.from({ length: FLOORS }, () => new THREE.MeshStandardMaterial({ color: "#f3efe8", roughness: 0.6 })), []);
  const finMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e4ddd0", roughness: 0.45, metalness: 0.05 }), []);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#efe7da", roughness: 0.9 }), []);
  const railMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#bcd3e6", transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.4, depthWrite: false }), []);
  const gold = useMemo(() => new THREE.Color("#e2a65e"), []);
  const white = useMemo(() => new THREE.Color("#f3efe8"), []);

  useFrame((state, dt) => {
    const s = soranoState;
    const t = state.clock.elapsedTime;
    explode.current = THREE.MathUtils.damp(explode.current, s.explode, 3, dt);
    const e = explode.current;
    floors.current.forEach((f, i) => {
      if (!f) return;
      pull.current[i] = THREE.MathUtils.damp(pull.current[i], s.floor === i ? 1 : 0, 4, dt);
      const p = pull.current[i];
      f.position.y = PODIUM + i * H * (1 + e * 0.75);
      // 離れるほど少しずつねじれ、選ばれた階は手前（南）へ引き出される
      f.rotation.y = e * (i - FLOORS / 2) * 0.05;
      f.position.z = p * 1.35;
      f.position.x = p * 0.15;
      slabMats[i].color.copy(white).lerp(gold, p * 0.8);
      glow.current[i] = THREE.MathUtils.damp(glow.current[i], s.mark === i ? 1 : 0, 4, dt);
      glassMats[i].uniforms.uGlow.value = Math.max(p, glow.current[i]);
      glassMats[i].uniforms.uCut.value = Math.min(1, e * 1.4 + p);
    });
    // 引き出した階だけ、間取りの壁に差し替える
    const planOn = s.floor === PLAN_FLOOR && s.shot === SHOT.plan;
    planRef.current.visible = planOn;
    genericRef.current.visible = !planOn;

    // 免震：地面が揺れても、建物はゆっくり大きく動くだけ
    const q = s.quake;
    group.current.position.x = Math.sin(t * 1.7) * 0.07 * q;
    group.current.rotation.z = Math.sin(t * 1.7 + 0.6) * 0.006 * q;
    quakeRings.current.visible = q > 0.01;
    quakeRings.current.children.forEach((c, i) => {
      const k = (t * 0.45 + i / 3) % 1;
      c.scale.setScalar(1 + k * 7);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.55 * q;
    });

    const night = U.uNight.value;
    crownMat.current.emissiveIntensity = 0.2 + night * 3.2;
    // 航空障害灯。夜はゆっくり点滅する
    const blink = Math.sin(t * 3) > 0.2 ? 1 : 0.15;
    beacon.color.setRGB(0.7 + 2.6 * night * blink, 0.06, 0.05);
  });

  return (
    <group ref={group}>
      {/* 低層部（エントランス） */}
      <mesh geometry={geos.podium} castShadow receiveShadow>
        <meshStandardMaterial color="#e8e2d8" roughness={0.7} />
      </mesh>
      <mesh geometry={geos.podiumGlass} material={podiumGlass} scale={[1.001, 1, 1.001]} />
      <mesh position={[0, PODIUM * 0.82, 1.45]} castShadow>
        <boxGeometry args={[1.1, 0.03, 0.4]} />
        <meshStandardMaterial color="#2b3440" roughness={0.4} metalness={0.6} />
      </mesh>

      {Array.from({ length: FLOORS }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            floors.current[i] = el;
          }}
        >
          <mesh geometry={geos.slab} material={slabMats[i]} castShadow receiveShadow />
          <mesh geometry={geos.rail} material={railMat} />
          {i === PLAN_FLOOR ? (
            <>
              <mesh ref={genericRef} geometry={geos.walls} material={wallMat} />
              <group ref={planRef}>
                <PlanInterior />
              </group>
            </>
          ) : (
            <mesh geometry={geos.walls} material={wallMat} />
          )}
          <mesh geometry={geos.glass} material={glassMats[i]} castShadow />
          <mesh geometry={geos.fins} material={finMat} castShadow />
          {i === FLOORS - 1 && (
            <group position-y={H}>
              <mesh geometry={geos.roof} material={slabMats[i]} castShadow />
              <mesh geometry={geos.crownFins} material={finMat} castShadow />
              <mesh geometry={geos.crownBand} position-y={0.65}>
                <meshStandardMaterial ref={crownMat} color="#e9dcc6" emissive="#ffb866" emissiveIntensity={0.2} side={THREE.DoubleSide} />
              </mesh>
              <mesh position-y={0.035} rotation-x={-Math.PI / 2}>
                <ringGeometry args={[0.28, 0.32, 48]} />
                <meshBasicMaterial color="#e2a65e" />
              </mesh>
              {[
                [FW / 2 - 0.08, FD / 2 - 0.08],
                [-FW / 2 + 0.08, FD / 2 - 0.08],
                [FW / 2 - 0.08, -FD / 2 + 0.08],
                [-FW / 2 + 0.08, -FD / 2 + 0.08],
              ].map(([x, z], k) => (
                <mesh key={k} position={[x, 0.74, z]} material={beacon}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      ))}

      <group ref={quakeRings} position-y={0.02} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[1.6, 1.66, 96]} />
            <meshBasicMaterial color="#e2a65e" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// カメラ。セクションごとのカット（a→b をセクション内の進み具合で補間）
// ---------------------------------------------------------------------------
type Pose = { pos: [number, number, number]; look: [number, number, number] };
type Shot = { a: Pose; b: Pose; h: [number, number] };

const pose = (pos: Pose["pos"], look: Pose["look"]): Pose => ({ pos, look });

const SHOTS: Shot[] = [
  // hero：夜明け。見上げるアングル
  { a: pose([-6.4, 1.3, 9.2], [-3.2, 4.4, -2.2]), b: pose([-6, 2, 8.6], [-3, 4.6, -2]), h: [5.45, 6] },
  // intro：朝。ゆっくり上昇
  { a: pose([-4.5, 3, 10.5], [-3.4, 4.9, -1]), b: pose([2.5, 8.5, 11], [-2.2, 5.2, 0]), h: [6.2, 8.5] },
  // structure：昼。各階が離れていく
  { a: pose([8.6, 4.2, 12], [-2.6, 5, 0]), b: pose([12.5, 7, 15], [-3.6, 7.6, 0]), h: [10, 12.5] },
  // amenity：昼過ぎ。フロアを上から下へたどる（Camera 側で上書き）
  { a: pose([0, 0, 0], [0, 0, 0]), b: pose([0, 0, 0], [0, 0, 0]), h: [13, 15] },
  // plan：引き出した階を見下ろす
  { a: pose([3, 7.2, 5.6], [-2.1, 4.1, 0.4]), b: pose([2.6, 7.5, 5], [-2, 4.1, 0.4]), h: [15, 15.4] },
  // view：選んだ階から西を見る（Camera 側で上書き）
  { a: pose([0, 0, 0], [0, 0, 0]), b: pose([0, 0, 0], [0, 0, 0]), h: [15, 15] },
  // loan：夕日。東側から、富士に沈む太陽とタワーのシルエット
  { a: pose([13, 2.2, 5.5], [-2, 4.6, -2.6]), b: pose([12, 3.2, 3.5], [-2, 4.8, -3]), h: [17.1, 17.9] },
  // outline：ブルーアワーの俯瞰。街に灯りがともりはじめる
  { a: pose([15, 12, 17], [-3.5, 1.5, -2]), b: pose([18, 10, 12], [-4, 1.8, -3]), h: [18.85, 19.35] },
  // faq：夜。湾側から
  { a: pose([-9, 6, 12], [2.5, 4, 0]), b: pose([-11, 4.5, 9], [2.8, 4.2, 0]), h: [20, 21] },
  // visit：深夜。正面から見上げる
  { a: pose([1.6, 0.8, 11], [-2.6, 5, 0]), b: pose([1.2, 0.6, 9.4], [-2.4, 5.4, 0]), h: [21.5, 22.5] },
];


function Camera() {
  const pos = useMemo(() => new THREE.Vector3(-6.4, 1.3, 9.2), []);
  const look = useMemo(() => new THREE.Vector3(-3.2, 4.4, -2.2), []);
  const tp = useMemo(() => new THREE.Vector3(), []);
  const tl = useMemo(() => new THREE.Vector3(), []);
  const va = useMemo(() => new THREE.Vector3(), []);
  const vb = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, dt) => {
    const s = soranoState;
    const shot = SHOTS[s.shot] ?? SHOTS[0];
    const k = THREE.MathUtils.smoothstep(s.sub, 0, 1);
    if (s.shot === SHOT.view) {
      const y = floorY(s.viewFloor) + 0.14;
      tp.set(-1.05, y, 1.25);
      tl.set(-40, y * 0.55 - 2.2, -9);
    } else if (s.shot === SHOT.amenity) {
      // カードの並びに合わせて、45F → 44F → 3F → 1F とたどる
      const x = s.sub * (AMENITY_FLOORS.length - 1);
      const i = Math.min(AMENITY_FLOORS.length - 2, Math.floor(x));
      const f = THREE.MathUtils.lerp(AMENITY_FLOORS[i], AMENITY_FLOORS[i + 1], THREE.MathUtils.smoothstep(x - i, 0.15, 0.85));
      const y = floorY(f);
      const ang = 0.55 + s.sub * 0.9;
      tp.set(Math.sin(ang) * 6.2, y + 1.2, Math.cos(ang) * 6.2);
      // タワーが画面の右寄りに来るよう、注視点をカメラから見て左へずらす
      tl.set(-Math.cos(ang) * 1.9, y - 0.7, Math.sin(ang) * 1.9);
    } else {
      tp.set(...shot.a.pos).lerp(va.set(...shot.b.pos), k);
      tl.set(...shot.a.look).lerp(vb.set(...shot.b.look), k);
    }
    // 縦長の画面では、タワーを中央に寄せる
    const aspect = state.size.width / state.size.height;
    const wide = THREE.MathUtils.clamp((aspect - 0.7) / 0.8, 0, 1);
    if (s.shot !== SHOT.view) {
      tl.x *= wide;
      tl.z *= wide;
    }
    if (aspect < 1 && s.shot !== SHOT.view) {
      tp.multiplyScalar(1.25);
      // 縦長では見出しと重ならないよう、タワーを画面の下寄りに置く
      if (s.shot !== SHOT.plan && s.shot !== SHOT.amenity && s.shot !== SHOT.structure) tl.y += 2.6;
    }

    const lam = 2.2;
    const d = Math.min(dt, 0.1);
    pos.x = THREE.MathUtils.damp(pos.x, tp.x + state.pointer.x * 0.35, lam, d);
    pos.y = THREE.MathUtils.damp(pos.y, tp.y + state.pointer.y * 0.2, lam, d);
    pos.z = THREE.MathUtils.damp(pos.z, tp.z, lam, d);
    look.x = THREE.MathUtils.damp(look.x, tl.x, lam, d);
    look.y = THREE.MathUtils.damp(look.y, tl.y, lam, d);
    look.z = THREE.MathUtils.damp(look.z, tl.z, lam, d);
    state.camera.position.copy(pos);
    state.camera.lookAt(look);
  });
  return null;
}

export default function Scene() {
  return (
    <FixedCanvas shadows camera={{ position: [-6.4, 1.3, 9.2], fov: 38, near: 0.05, far: 900 }} gl={{ antialias: true }}>
      <DayCycle />
      <Sky />
      <Ground />
      <City />
      <Tower />
      <Camera />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.95} luminanceSmoothing={0.2} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.35} />
      </EffectComposer>
    </FixedCanvas>
  );
}
