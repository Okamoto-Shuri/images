"use client";

import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { height, profile, ridgeState } from "./state";

const BG = "#f2efe6";
const SIZE = 16;

const TERRAIN_VERT = /* glsl */ `
varying float vH;
varying vec2 vXZ;
void main() {
  vH = position.y;
  vXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// 高さの等間隔ごとに線を引く。5本に1本は太い計曲線
const TERRAIN_FRAG = /* glsl */ `
uniform vec3 uBg, uLow, uHigh, uLine;
varying float vH;
varying vec2 vXZ;
void main() {
  float k = vH / 0.18;
  float w = fwidth(k);
  float minor = 1.0 - smoothstep(0.0, w * 1.2, abs(fract(k - 0.5) - 0.5));
  float kk = vH / 0.9;
  float ww = fwidth(kk);
  float major = 1.0 - smoothstep(0.0, ww * 1.8, abs(fract(kk - 0.5) - 0.5));
  vec3 col = mix(uLow, uHigh, smoothstep(-1.5, 3.5, vH));
  col = mix(col, uLine, max(minor * 0.35, major * 0.8));
  // 地図の外周はやわらかく背景に溶かす
  float r = length(vXZ) / ${(SIZE / 2).toFixed(1)};
  float edge = 1.0 - smoothstep(0.72, 1.0, r);
  gl_FragColor = vec4(mix(uBg, col, edge), 1.0);
  #include <colorspace_fragment>
}`;

function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, 240, 240).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: TERRAIN_VERT,
        fragmentShader: TERRAIN_FRAG,
        uniforms: {
          uBg: { value: new THREE.Color(BG) },
          uLow: { value: new THREE.Color("#ece7d9") },
          uHigh: { value: new THREE.Color("#dbe3cf") },
          uLine: { value: new THREE.Color("#1d3b2a") },
        },
      }),
    []
  );
  return <mesh geometry={geo} material={mat} />;
}

function Route() {
  const [route, setRoute] = useState(ridgeState.route);
  const rider = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const shown = useRef(0);
  const { curve, geo } = useMemo(() => {
    const pts = profile(route, 160).map((p) => new THREE.Vector3(p.x, height(p.x, p.z) + 0.07, p.z));
    const c = new THREE.CatmullRomCurve3(pts);
    return { curve: c, geo: new THREE.TubeGeometry(c, 700, 0.055, 8) };
  }, [route]);
  const start = curve.getPointAt(0);

  useFrame((state, dt) => {
    if (ridgeState.route !== route) {
      shown.current = 0;
      setRoute(ridgeState.route);
      return;
    }
    shown.current = THREE.MathUtils.damp(shown.current, ridgeState.progress, 3, dt);
    const p = THREE.MathUtils.clamp(shown.current, 0, 1);
    // チューブのインデックスは道のりの順に並んでいるので、描画範囲を伸ばすだけで線が伸びる
    const total = geo.index!.count;
    geo.setDrawRange(0, Math.floor((total * p) / 6) * 6);
    rider.current.position.copy(curve.getPointAt(Math.max(0.0001, p)));
    rider.current.visible = p > 0.005;
    const s = 1 + ((state.clock.elapsedTime * 1.2) % 1) * 2.5;
    ring.current.scale.setScalar(s);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - (s - 1) / 2.5);
  });

  return (
    <>
      <mesh geometry={geo}>
        <meshBasicMaterial color="#ff5a1f" toneMapped={false} />
      </mesh>
      <mesh position={start}>
        <cylinderGeometry args={[0.12, 0.12, 0.06, 24]} />
        <meshBasicMaterial color="#1d3b2a" />
      </mesh>
      <group ref={rider}>
        <mesh position-y={0.12}>
          <sphereGeometry args={[0.13, 20, 16]} />
          <meshBasicMaterial color="#ff5a1f" toneMapped={false} />
        </mesh>
        <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.03}>
          <ringGeometry args={[0.14, 0.18, 40]} />
          <meshBasicMaterial color="#ff5a1f" transparent depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

function Landscape() {
  const group = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    const narrow = Math.min(1, state.viewport.width / 11);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.6 * narrow, 2, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, -0.5 + state.pointer.x * 0.3 + state.clock.elapsedTime * 0.02, 2, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, state.pointer.y * -0.08, 2, dt);
  });
  return (
    <group ref={group} position={[2.6, -1.4, -2]} scale={0.72}>
      <Terrain />
      <Route />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 7, 9], fov: 40 }} onCreated={({ camera }) => camera.lookAt(0, -0.6, -1)} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <Landscape />
    </FixedCanvas>
  );
}
