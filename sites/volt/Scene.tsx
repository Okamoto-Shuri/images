"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, ChromaticAberration, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { voltState, PALETTE_SIZE } from "./state";

const COUNT = 1400;
const DEPTH = 120;

// 選んだ配色へ毎フレーム近づける、シーン全体で共有する現在色
function usePaletteLerp() {
  const cur = useMemo(() => voltState.palette.map((c) => c.clone()), []);
  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.02, dt);
    cur.forEach((c, i) => c.lerp(voltState.palette[i], k));
  });
  return cur;
}

// 光の線ごとに配色のどれを使うか。半分はメインの色、残りを差し色に振り分ける
const pickSlot = () => (Math.random() < 0.5 ? 0 : 1 + Math.floor(Math.random() * (PALETTE_SIZE - 1)));

function Tunnel({ palette }: { palette: THREE.Color[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const speed = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const lines = useMemo(
    () =>
      Array.from({ length: COUNT }, () => {
        const a = Math.random() * Math.PI * 2;
        const r = 2.2 + Math.random() * 6;
        return {
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          z: -Math.random() * DEPTH,
          len: 0.5 + Math.random() * 3,
          slot: pickSlot(),
          // ところどころ強く光る線を混ぜる
          glow: Math.random() < 0.15 ? 1.6 : 0.7 + Math.random() * 0.4,
        };
      }),
    []
  );

  useLayoutEffect(() => {
    lines.forEach((_, i) => mesh.current.setColorAt(i, tmp.setRGB(1, 1, 1)));
  }, [lines, tmp]);

  useFrame((state, dt) => {
    // 基本速度にスクロール速度を足す。スクロールが速いほど光が流れる
    const target = 6 + voltState.speed * 0.55 + Math.min(Math.abs(scrollState.velocity) * 3, 140);
    speed.current = THREE.MathUtils.damp(speed.current, target, 3, dt);
    const stretch = 1 + speed.current * 0.05;

    lines.forEach((l, i) => {
      l.z += speed.current * dt;
      if (l.z > 6) l.z -= DEPTH;
      dummy.position.set(l.x, l.y, l.z);
      dummy.scale.set(1, 1, l.len * stretch);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, tmp.copy(palette[l.slot]).multiplyScalar(l.glow));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;

    state.camera.rotation.z = THREE.MathUtils.damp(state.camera.rotation.z, state.pointer.x * 0.15 + scrollState.progress * Math.PI * 0.5, 2, dt);
    // 発進体験：加速中は体が座席に押しつけられるように、カメラを後ろへ引いて細かく震わせる
    const g = Math.max(0, voltState.accel) / 50;
    const shake = g * 0.035;
    state.camera.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, THREE.MathUtils.damp(state.camera.position.z, 5 + g * 1.2, 4, dt));
    const cam = state.camera as THREE.PerspectiveCamera;
    cam.fov = THREE.MathUtils.damp(cam.fov, 60 + Math.min(speed.current, 80) * 0.35, 3, dt);
    cam.updateProjectionMatrix();
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]}>
      <boxGeometry args={[0.03, 0.03, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

// リングはメインと差し色2色で塗り分ける
const RING_SLOTS = [0, 1, 2];

function Core({ palette }: { palette: THREE.Color[] }) {
  const ring = useRef<THREE.Group>(null!);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame((_, dt) => {
    ring.current.children.forEach((c, i) => {
      c.rotation.z += dt * (0.3 + i * 0.25) * (i % 2 ? -1 : 1);
    });
    ring.current.position.z = -14 + scrollState.progress * 10;
    mats.current.forEach((m, i) => m.color.copy(palette[RING_SLOTS[i]]));
  });
  return (
    <group ref={ring}>
      {[2.6, 3.1, 3.7].map((r, i) => (
        <mesh key={r}>
          <torusGeometry args={[r, 0.015 + i * 0.01, 8, 128, Math.PI * (1.2 + i * 0.3)]} />
          <meshBasicMaterial ref={(m) => { if (m) mats.current[i] = m; }} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// トンネルの奥で配色の光がゆっくり混ざり合う背景。文字が読めるよう明るさは抑える
function Nebula({ palette }: { palette: THREE.Color[] }) {
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uProg: { value: 0 }, uCols: { value: palette } }), [palette]);
  useFrame((_, dt) => {
    mat.current.uniforms.uTime.value += dt;
    mat.current.uniforms.uProg.value = scrollState.progress;
  });
  return (
    <mesh position={[0, 0, -70]}>
      <planeGeometry args={[320, 320]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        depthWrite={false}
        toneMapped={false}
        vertexShader={`
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `}
        fragmentShader={`
          uniform float uTime;
          uniform float uProg;
          uniform vec3 uCols[${PALETTE_SIZE}];
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 4.0;
            float t = uTime * 0.12 + uProg * 3.0;
            // 中心はメインの色で光らせ、差し色の光だまりをその周りで回す
            vec3 col = uCols[0] * exp(-dot(p, p) * 1.2) * 0.9;
            for (int i = 1; i < ${PALETTE_SIZE}; i++) {
              float f = float(i);
              vec2 c = vec2(sin(t * (0.7 + f * 0.13) + f * 1.9), cos(t * (0.5 + f * 0.11) + f * 2.7)) * 0.9;
              vec2 d = p - c;
              col += uCols[i] * exp(-dot(d, d) * 1.6) * 0.75;
            }
            // 渦を巻く帯で流れを出す
            float band = 0.5 + 0.5 * sin(atan(p.y, p.x) * 3.0 + t * 4.0 + length(p) * 2.0);
            col *= 0.7 + 0.3 * band;
            gl_FragColor = vec4(col * 0.09, 1.0);
          }
        `}
      />
    </mesh>
  );
}

function World() {
  const palette = usePaletteLerp();
  return (
    <>
      <Nebula palette={palette} />
      <Tunnel palette={palette} />
      <Core palette={palette} />
    </>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 5], fov: 60 }}>
      <color attach="background" args={["#030405"]} />
      <fog attach="fog" args={["#030405", 20, 90]} />
      <World />
      <EffectComposer>
        <Bloom mipmapBlur intensity={1.6} luminanceThreshold={0.2} />
        <ChromaticAberration offset={[0.0015, 0.0015]} radialModulation modulationOffset={0.2} />
        <Vignette darkness={0.85} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
