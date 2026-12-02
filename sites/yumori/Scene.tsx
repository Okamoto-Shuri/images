"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { TIMES, yumoriState } from "./state";
import Animals from "./Animals";

// time（0〜3）に合わせて補間した、いまの空と光の色。毎フレーム書き換えて各マテリアルが参照する
const palette = {
  top: new THREE.Color(),
  bottom: new THREE.Color(),
  sun: new THREE.Color(),
  mountain: new THREE.Color(),
  deep: new THREE.Color(),
  sunDir: new THREE.Vector3(),
  lantern: 0,
  night: 0,
};
const ca = new THREE.Color();
const cb = new THREE.Color();

function mixPalette(t: number) {
  const i = Math.min(2, Math.floor(t));
  const f = THREE.MathUtils.smoothstep(t - i, 0, 1);
  const a = TIMES[i];
  const b = TIMES[i + 1];
  (["top", "bottom", "sun", "mountain", "deep"] as const).forEach((k) => palette[k].copy(ca.set(a[k])).lerp(cb.set(b[k]), f));
  palette.lantern = THREE.MathUtils.lerp(a.lantern, b.lantern, f);
  palette.night = THREE.MathUtils.clamp(t - 2, 0, 1);
  // 太陽は朝に右の低い位置、昼に高く、夕方に左へ沈み、夜は月が左上に出る
  const sx = [0.75, 0.15, -0.8, -0.45];
  const sy = [0.1, 0.55, 0.05, 0.35];
  palette.sunDir.set(THREE.MathUtils.lerp(sx[i], sx[i + 1], f), THREE.MathUtils.lerp(sy[i], sy[i + 1], f), -1).normalize();
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uBottom, uSun, uSunDir;
uniform float uNight;
varying vec3 vDir;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  vec3 col = mix(uBottom, uTop, pow(clamp(d.y * 1.4, 0.0, 1.0), 0.7));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSun * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.35);
  // 夜だけ星を散らす
  vec3 g = floor(d * 260.0);
  float star = step(0.9975, hash(g)) * smoothstep(0.05, 0.3, d.y);
  col += vec3(star) * uNight * 1.2;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const WATER_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const WATER_FRAG = /* glsl */ `
uniform float uTime, uLantern;
uniform vec3 uTop, uBottom, uSun, uDeep, uMountain, uSunDir;
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz;
  // さざ波の傾き（いくつかの正弦波と、湯口から広がる波紋の和）
  vec2 g = vec2(0.0);
  g.x += cos(p.x * 1.7 + uTime * 0.9) * 0.07;
  g.y += cos(p.y * 2.3 - uTime * 0.7) * 0.08;
  g += vec2(0.6, 0.8) * cos(dot(p, vec2(2.4, 3.1)) + uTime * 1.3) * 0.05;
  vec2 c = p - vec2(2.6, -1.4);
  float r = length(c) + 1e-4;
  g += c / r * cos(r * 9.0 - uTime * 2.4) * 0.1 * exp(-r * 0.6);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = normalize(vWorld - cameraPosition);
  vec3 rf = reflect(v, n);
  float h = clamp(rf.y, 0.0, 1.0);
  vec3 sky = mix(uBottom, uTop, pow(clamp(h * 1.4, 0.0, 1.0), 0.7));
  // 水平線近くには山の影が映る
  float ridge = 0.1 + 0.05 * sin(rf.x * 7.0) + 0.03 * sin(rf.x * 19.0);
  sky = mix(uMountain, sky, smoothstep(ridge - 0.02, ridge + 0.02, h));
  float fres = pow(1.0 - max(dot(-v, n), 0.0), 2.5);
  vec3 col = mix(uDeep, sky, 0.3 + 0.7 * fres);
  float spec = pow(max(dot(rf, normalize(uSunDir)), 0.0), 260.0);
  col += uSun * spec * 2.0;
  // 灯籠の明かりが揺れながら映る
  float lamp = exp(-abs(p.x + 2.8) * 3.0) + exp(-abs(p.x - 1.6) * 3.0);
  col += vec3(1.0, 0.62, 0.3) * lamp * uLantern * 0.35 * (0.6 + 0.4 * sin(p.y * 14.0 + uTime * 3.0 + g.x * 20.0));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const STEAM_VERT = /* glsl */ `
uniform float uTime, uDpr;
attribute vec3 aSeed;
varying float vAlpha;
void main() {
  float life = fract(uTime * (0.05 + aSeed.z * 0.05) + aSeed.x);
  vec3 p = position;
  p.y += life * 3.2;
  p.x += sin(uTime * 0.4 + aSeed.y * 6.28 + life * 3.0) * 0.5 * life + life * 0.6;
  vAlpha = sin(life * 3.14159) * (0.18 + aSeed.y * 0.14);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (260.0 + life * 900.0) * uDpr / -mv.z;
}`;

const STEAM_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * a * vAlpha * 0.5);
  #include <colorspace_fragment>
}`;

// 池の形（楕円）
const A = 4.2;
const B = 2.1;
const CZ = -0.6;

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTop: { value: palette.top }, uBottom: { value: palette.bottom }, uSun: { value: palette.sun }, uSunDir: { value: palette.sunDir }, uNight: { value: 0 } },
      }),
    []
  );
  useFrame(() => (mat.uniforms.uNight.value = palette.night));
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[80, 32, 16]} />
    </mesh>
  );
}

function Mountains() {
  const layers = useMemo(
    () =>
      [0, 1, 2].map((l) => {
        const s = new THREE.Shape();
        s.moveTo(-70, -6);
        for (let x = -70; x <= 70; x += 1) {
          const y = 3.5 + l * 1.6 + Math.sin(x * 0.07 + l * 2) * (2.2 + l) + Math.sin(x * 0.19 + l) * 1.1 + Math.sin(x * 0.5 + l * 4) * 0.3;
          s.lineTo(x, y);
        }
        s.lineTo(70, -6);
        return { geo: new THREE.ShapeGeometry(s), mat: new THREE.MeshBasicMaterial({ fog: false }), z: -22 - l * 9, k: 0.15 + l * 0.28 };
      }),
    []
  );
  useFrame(() => layers.forEach((L) => L.mat.color.copy(palette.mountain).lerp(palette.bottom, L.k)));
  return (
    <>
      {layers.map((L, i) => (
        <mesh key={i} geometry={L.geo} material={L.mat} position={[0, -1.5, L.z]} />
      ))}
    </>
  );
}

function Water() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uLantern: { value: 0 },
          uTop: { value: palette.top },
          uBottom: { value: palette.bottom },
          uSun: { value: palette.sun },
          uDeep: { value: palette.deep },
          uMountain: { value: palette.mountain },
          uSunDir: { value: palette.sunDir },
        },
      }),
    []
  );
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uLantern.value = palette.lantern;
  });
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position={[0, 0, CZ]} scale={[A, B, 1]}>
      <circleGeometry args={[1, 96]} />
    </mesh>
  );
}

const dummy = new THREE.Object3D();

function Rocks() {
  const N = 60;
  // 池のふちに石を並べる。配置は固定なので、マウント時に一度だけ行列を書き込む
  const setup = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + Math.sin(i * 7.1) * 0.04;
      const s = 0.2 + ((Math.sin(i * 12.9) + 1) / 2) * 0.22;
      dummy.position.set(Math.cos(a) * (A + s * 0.55), s * 0.25 - 0.05, CZ + Math.sin(a) * (B + s * 0.55));
      dummy.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      dummy.scale.set(s * 1.3, s * 0.8, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return (
    <instancedMesh ref={setup} args={[undefined, undefined, N]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#4a4640" roughness={0.95} flatShading />
    </instancedMesh>
  );
}

function Lanterns() {
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffb35c", toneMapped: false }), []);
  const spots: [number, number][] = [
    [-2.8, -3.4],
    [1.6, -3.3],
  ];
  useFrame((state) => {
    const k = palette.lantern;
    glow.color.set("#3a2a1c").lerp(ca.set("#ffc27a").multiplyScalar(1.6), k);
    lights.current.forEach((l, i) => l && (l.intensity = k * (6 + Math.sin(state.clock.elapsedTime * 7 + i) * 0.6)));
  });
  return (
    <>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.35}>
            <cylinderGeometry args={[0.08, 0.14, 0.7, 6]} />
            <meshStandardMaterial color="#6d665c" roughness={1} />
          </mesh>
          <mesh position-y={0.82} material={glow}>
            <boxGeometry args={[0.26, 0.24, 0.26]} />
          </mesh>
          <mesh position-y={1.02}>
            <coneGeometry args={[0.3, 0.2, 6]} />
            <meshStandardMaterial color="#5a544b" roughness={1} />
          </mesh>
          <pointLight
            ref={(el) => {
              lights.current[i] = el;
            }}
            position-y={0.85}
            color="#ffae5c"
            distance={5}
            decay={1.6}
          />
        </group>
      ))}
    </>
  );
}

function Steam() {
  const N = 220;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.9;
      pos.set([Math.cos(a) * r * A, 0.05, CZ + Math.sin(a) * r * B], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STEAM_VERT,
        fragmentShader: STEAM_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uColor: { value: new THREE.Color() } },
      }),
    []
  );
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uDpr.value = state.gl.getPixelRatio();
    (mat.uniforms.uColor.value as THREE.Color).set("#ffffff").lerp(palette.bottom, 0.35);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

function Rig() {
  const t = useRef(0);
  const soak = useRef(0);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const ground = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame((state, dt) => {
    t.current = THREE.MathUtils.damp(t.current, yumoriState.time, 1.6, dt);
    mixPalette(t.current);
    hemi.current.color.copy(palette.top);
    hemi.current.groundColor.copy(palette.deep);
    hemi.current.intensity = THREE.MathUtils.lerp(1.3, 0.25, palette.night);
    sun.current.color.copy(palette.sun);
    sun.current.position.copy(palette.sunDir).multiplyScalar(10);
    sun.current.intensity = THREE.MathUtils.lerp(1.6, 0.25, palette.night);
    const cam = state.camera;
    // 湯に浸かると、目の高さが水面すれすれまで下がり、湯船の中へ入る。のぼせると視界がゆらぐ
    soak.current = THREE.MathUtils.damp(soak.current, yumoriState.soak, 1.8, dt);
    const k = THREE.MathUtils.smootherstep(soak.current, 0, 1);
    const sway = yumoriState.flush * 0.25;
    const time = state.clock.elapsedTime;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 0.6 * (1 - k * 0.6) + Math.sin(time * 1.3) * sway, 2, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, THREE.MathUtils.lerp(2.6 + state.pointer.y * 0.25, 0.28 + Math.sin(time * 0.9) * 0.02, k), 2, dt);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, THREE.MathUtils.lerp(8, 2.2, k), 2, dt);
    cam.lookAt(Math.sin(time * 0.7) * sway, THREE.MathUtils.lerp(0.9, 0.6, k), -3);
    cam.rotateZ(Math.sin(time * 1.1) * sway * 0.3);
    ground.current.color.copy(palette.mountain).lerp(ca.set("#3a3226"), 0.55).multiplyScalar(0.7);
    const fog = state.scene.fog as THREE.Fog;
    fog.color.copy(palette.mountain).lerp(palette.bottom, 0.15);
  });
  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight ref={sun} />
      <fog attach="fog" args={["#000", 10, 26]} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.08}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial ref={ground} roughness={1} />
      </mesh>
    </>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 2.6, 8], fov: 45, far: 200 }}>
      <Rig />
      <Sky />
      <Mountains />
      <Water />
      <Rocks />
      <Lanterns />
      <Animals />
      <Steam />
    </FixedCanvas>
  );
}
