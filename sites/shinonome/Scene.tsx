"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, Noise } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { ARTWORKS, SPACING, museumState } from "./state";

const BG = "#0d0b0a";
const tmp = new THREE.Color();
const N = ARTWORKS.length;
const END_Z = -N * SPACING - 3;

const vert = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

// 4つの画風をひとつのシェーダーで描き分ける。時間でゆっくり揺らぎ、「生きている絵」に見せる
const frag = /* glsl */ `
  uniform float uTime;
  uniform float uStyle;
  uniform float uSeed;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  varying vec2 vUv;
  varying float vDepth;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 13.1) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * 0.08;
    vec3 col;
    if (uStyle < 0.5) {
      // 色面：にじんだ境界で3つの帯を重ねる
      float n = fbm(uv * 3.0 + t) * 0.12;
      float y = uv.y + n;
      col = mix(uA, uB, smoothstep(0.3, 0.38, y));
      col = mix(col, uC, smoothstep(0.64, 0.72, y));
      col *= 0.85 + 0.15 * smoothstep(0.0, 0.08, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
    } else if (uStyle < 1.5) {
      // マーブリング：座標をノイズで2回ゆがめる
      vec2 q = vec2(fbm(uv * 2.0 + t), fbm(uv * 2.0 + 5.2 - t));
      vec2 r = vec2(fbm(uv * 2.0 + 4.0 * q + 1.7), fbm(uv * 2.0 + 4.0 * q + 9.2 + t));
      float f = fbm(uv * 2.0 + 4.0 * r);
      col = mix(uA, uB, smoothstep(0.2, 0.7, f));
      col = mix(col, uC, smoothstep(0.55, 0.9, length(q)));
    } else if (uStyle < 2.5) {
      // 波紋：中心から広がる輪
      vec2 c = vec2(0.5 + 0.1 * sin(uSeed), 0.55);
      float d = length((uv - c) * vec2(1.0, 1.2));
      float w = sin(d * 42.0 - uTime * 0.8 + fbm(uv * 4.0) * 3.0);
      col = mix(uA, uB, smoothstep(-0.2, 0.2, w) * smoothstep(0.55, 0.1, d));
      col = mix(col, uC, smoothstep(0.08, 0.0, d - 0.06));
    } else {
      // 格子：ランダムに塗られたマス目と黒い線
      vec2 g = uv * vec2(5.0, 6.0);
      vec2 id = floor(g);
      float h = hash(id);
      col = uB;
      if (h > 0.72) col = uA;
      else if (h > 0.6) col = uC;
      vec2 f = fract(g);
      float line = step(f.x, 0.06) + step(f.y, 0.06);
      col = mix(col, vec3(0.06), clamp(line, 0.0, 1.0) * 0.9);
      col *= 0.95 + 0.05 * sin(uTime + h * 6.28);
    }
    // 紙の質感
    col *= 0.92 + 0.08 * noise(uv * 400.0);
    // 遠くの絵は暗がりに沈める（ShaderMaterial には fog が効かないため）
    col *= smoothstep(28.0, 7.0, vDepth);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function Painting({ index, w, h, position, rotationY, style, palette, live = false }: {
  index: number; w: number; h: number; position: [number, number, number]; rotationY: number; style: number; palette: readonly string[]; live?: boolean;
}) {
  const group = useRef<THREE.Group>(null!);
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStyle: { value: style },
      uSeed: { value: index * 1.37 + 0.5 },
      uA: { value: new THREE.Color(palette[0]) },
      uB: { value: new THREE.Color(palette[1]) },
      uC: { value: new THREE.Color(palette[2]) },
    }),
    [index, style, palette]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // R3F は uniforms を複製して持つので、数値はマテリアル側へ書く（色は同じオブジェクトを共有している）
    const u = mat.current.uniforms;
    u.uTime.value = t;
    // 突き当たりの絵は、アトリエにいるあいだ訪問者の作品に描き替わる
    if (live) {
      const on = museumState.atelier > 0.02;
      const m = museumState.mine;
      u.uStyle.value = on ? m.style : style;
      u.uSeed.value = on ? m.seed : index * 1.37 + 0.5;
      uniforms.uA.value.lerp(tmp.set(on ? m.a : palette[0]), 0.12);
      uniforms.uB.value.lerp(tmp.set(on ? m.b : palette[1]), 0.12);
      uniforms.uC.value.lerp(tmp.set(on ? m.c : palette[2]), 0.12);
    }
    // 額は壁から少し浮いて、ゆっくり上下する
    group.current.position.y = position[1] + Math.sin(t * 0.8 + index) * 0.05;
  });

  return (
    <group ref={group} position={position} rotation-y={rotationY}>
      <mesh position-z={-0.05}>
        <boxGeometry args={[w + 0.26, h + 0.26, 0.08]} />
        <meshStandardMaterial color="#b8955a" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position-z={0.001}>
        <planeGeometry args={[w, h]} />
        <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} />
      </mesh>
    </group>
  );
}

function Rig() {
  const light = useRef<THREE.PointLight>(null!);
  const walk = useRef(0);
  const yaw = useRef(0);

  useFrame((state, dt) => {
    walk.current = THREE.MathUtils.damp(walk.current, museumState.walk, 2.2, dt);
    const at = THREE.MathUtils.smootherstep(museumState.atelier, 0, 1);
    // アトリエでは、突き当たりの絵の正面に立つ
    const z = THREE.MathUtils.lerp(4 - walk.current * N * SPACING, END_Z + 6.8, at);
    // 近くの作品の方へ、少しだけ顔を向ける
    let target = 0;
    ARTWORKS.forEach((_, i) => {
      const az = -1.5 - i * SPACING;
      target += (i % 2 ? -1 : 1) * 0.45 * Math.exp(-((z - (az + 3)) ** 2) / 3);
    });
    yaw.current = THREE.MathUtils.damp(yaw.current, (target - state.pointer.x * 0.25) * (1 - at), 3, dt);
    const cam = state.camera;
    // アトリエでは左に操作パネルが出るので、少し左に立って絵を右寄りに見る
    cam.position.set(THREE.MathUtils.lerp(Math.sin(state.clock.elapsedTime * 0.5) * 0.05, -1.5, at), 1.65 + Math.sin(z * 1.2) * 0.02, z);
    cam.rotation.set(state.pointer.y * 0.08, yaw.current, 0, "YXZ");
    light.current.position.set(0, 3.2, z - 2.5);
  });

  return <pointLight ref={light} intensity={30} distance={16} decay={1.6} color="#ffe2b8" />;
}

export default function Scene() {
  const works = ARTWORKS.map((a, i) => {
    const left = i % 2 === 0;
    const wide = i % 3 === 1;
    return {
      ...a,
      index: i,
      w: wide ? 3 : 2.1,
      h: wide ? 2 : 2.7,
      position: [left ? -2.9 : 2.9, 1.9, -1.5 - i * SPACING] as [number, number, number],
      rotationY: left ? Math.PI / 2 : -Math.PI / 2,
    };
  });
  const main = ARTWORKS[4];

  return (
    <FixedCanvas camera={{ position: [0, 1.65, 4], fov: 55 }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 6, 26]} />
      <ambientLight intensity={0.2} />
      <hemisphereLight args={["#fff1dc", "#0d0b0a", 0.35]} />
      <Rig />

      {/* 左右の壁と天井 */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 3.05, 2, -20]} rotation-y={-s * (Math.PI / 2)}>
          <planeGeometry args={[70, 4]} />
          <meshStandardMaterial color="#2a2522" roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 4, -20]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[6.1, 70]} />
        <meshStandardMaterial color="#141210" />
      </mesh>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 3.97, -20]}>
          <boxGeometry args={[0.06, 0.02, 70]} />
          <meshBasicMaterial color={[4, 3.5, 2.8]} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 2, END_Z - 1]}>
        <planeGeometry args={[6.1, 4]} />
        <meshStandardMaterial color="#2a2522" roughness={0.95} />
      </mesh>

      {/* 磨かれた床 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -20]}>
        <planeGeometry args={[6.1, 70]} />
        <MeshReflectorMaterial
          blur={[300, 80]}
          resolution={512}
          mixBlur={1}
          mixStrength={25}
          roughness={1}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#1a1614"
          metalness={0.6}
        />
      </mesh>

      {works.map((w) => (
        <Painting key={w.index} {...w} />
      ))}
      {/* 回廊の突き当たりに、展覧会の主役の作品 */}
      <Painting index={99} w={4.6} h={2.9} position={[0, 2, END_Z]} rotationY={0} style={main.style} palette={main.palette} live />

      <EffectComposer>
        <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.9} />
        <Noise opacity={0.04} />
        <Vignette darkness={0.75} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
