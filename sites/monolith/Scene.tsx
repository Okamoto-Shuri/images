"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, N8AO, Vignette, Noise } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { GRID, monolithState, sunPosition } from "./state";

const GAP = 1.25;
const PAPER = new THREE.Color("#e9e7e2");
const DUSK = new THREE.Color("#e8b48c");
const NIGHT = new THREE.Color("#23252b");
const tmpC = new THREE.Color();

function City() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const painted = useRef(-1);
  const bounded = useRef(false);
  const cells = useMemo(() => {
    const arr: { x: number; z: number; base: number; tone: THREE.Color }[] = [];
    const light = new THREE.Color("#e9e7e2");
    const dark = new THREE.Color("#2a2a2a");
    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const x = (i - GRID / 2) * GAP;
        const z = (j - GRID / 2) * GAP;
        const d = Math.hypot(x, z);
        arr.push({ x, z, base: Math.max(0.2, 5 - d * 0.18) * (0.4 + Math.random()), tone: Math.random() > 0.85 ? dark : light });
      }
    return arr;
  }, []);
  const red = useMemo(() => new THREE.Color("#c8452c"), []);

  useLayoutEffect(() => {
    cells.forEach((c, i) => mesh.current.setColorAt(i, c.tone));
    mesh.current.instanceColor!.needsUpdate = true;
  }, [cells]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = scrollState.progress;
    const study = monolithState.study;
    // スクロールに応じて都市がせり上がり、波の振幅が大きくなる。光の設計室では波を止めて、模型として静かに置く
    const rise = Math.max(THREE.MathUtils.smoothstep(p, 0, 0.35), study);
    const amp = (0.4 + p * 1.6) * (1 - study);
    const extra = monolithState.extra;
    cells.forEach((c, i) => {
      const wave = Math.sin(c.x * 0.35 + t * 0.8) * Math.cos(c.z * 0.35 + t * 0.6) * amp;
      const h = Math.max(0.05, (c.base * (0.25 + rise * 0.75) + wave + 1) * 1.2) + extra[i];
      dummy.position.set(c.x, h / 2, c.z);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (!bounded.current) {
      bounded.current = true;
      mesh.current.computeBoundingSphere();
    }

    // 建て増しした区画は朱色に塗る
    if (painted.current !== monolithState.version) {
      painted.current = monolithState.version;
      cells.forEach((c, i) => mesh.current.setColorAt(i, extra[i] > 0 ? red : c.tone));
      mesh.current.instanceColor!.needsUpdate = true;
      mesh.current.computeBoundingSphere();
    }
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, GRID * GRID]}
      castShadow
      receiveShadow
      onPointerMove={(e) => {
        if (monolithState.study < 0.6) return;
        e.stopPropagation();
        document.body.style.cursor = "crosshair";
      }}
      onPointerOut={() => (document.body.style.cursor = "")}
      onClick={(e) => {
        if (monolithState.study < 0.6 || e.instanceId === undefined) return;
        e.stopPropagation();
        // クリックするたびに 3 → 6 → 9 と高くなり、次でもとに戻る
        const ex = monolithState.extra;
        ex[e.instanceId] = ex[e.instanceId] >= 9 ? 0 : ex[e.instanceId] + 3;
        monolithState.version++;
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.85} metalness={0} />
    </instancedMesh>
  );
}

// 太陽：時刻と季節から位置を決め、影を落とす平行光源を動かす
function Sun() {
  const light = useRef<THREE.DirectionalLight>(null!);
  const disc = useRef<THREE.Mesh>(null!);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const def = useMemo(() => new THREE.Vector3(15, 30, 10).normalize(), []);

  useFrame((state, dt) => {
    const study = monolithState.study;
    const { alt, az } = sunPosition(monolithState.hour, monolithState.decl);
    dir.set(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));
    // 光の設計室の外では、これまでどおり斜め上からの光
    dir.lerp(def, 1 - study).normalize();
    light.current.position.copy(dir).multiplyScalar(40);
    light.current.target.position.set(0, 0, 0);
    light.current.target.updateMatrixWorld();

    const up = Math.max(0, dir.y);
    light.current.intensity = THREE.MathUtils.lerp(2.2, 3.2 * THREE.MathUtils.smoothstep(up, 0, 0.25), study);
    light.current.color.copy(PAPER).lerp(DUSK, study * (1 - THREE.MathUtils.smoothstep(up, 0.05, 0.45)));

    // 影のコントラストが出るよう、設計室では環境光を弱める
    hemi.current.intensity = THREE.MathUtils.lerp(1.1, 0.45 + up * 0.5, study);
    disc.current.position.copy(dir).multiplyScalar(60);
    disc.current.visible = study > 0.3 && dir.y > -0.05;

    // 背景と霧：日が低いと夕焼け色、沈むと夜の色へ
    const sky = tmpC.copy(PAPER).lerp(DUSK, 1 - THREE.MathUtils.smoothstep(up, 0.05, 0.4)).lerp(NIGHT, 1 - THREE.MathUtils.smoothstep(dir.y, -0.1, 0.05));
    const bg = state.scene.background as THREE.Color;
    bg.lerp(tmpC.copy(PAPER).lerp(sky, study), 1 - Math.pow(0.02, dt));
    const fog = state.scene.fog as THREE.Fog;
    fog.color.copy(bg);
    // 模型を引いて見るあいだは霧を遠ざける
    fog.near = THREE.MathUtils.lerp(25, 60, study);
    fog.far = THREE.MathUtils.lerp(80, 150, study);
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#b9b4aa", 1.1]} />
      <directionalLight
        ref={light}
        position={[15, 30, 10]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
      <mesh ref={disc}>
        <sphereGeometry args={[1.6, 24, 24]} />
        <meshBasicMaterial color="#ffd9a0" fog={false} toneMapped={false} />
      </mesh>
    </>
  );
}

function Rig() {
  const v = useMemo(() => new THREE.Vector3(), []);
  const studyPos = useMemo(() => new THREE.Vector3(24, 34, 30), []);
  const look = useMemo(() => new THREE.Vector3(0, 2, 0), []);
  useFrame((state, dt) => {
    const p = scrollState.progress;
    const s = THREE.MathUtils.smootherstep(monolithState.study, 0, 1);
    const angle = Math.PI * 0.25 + p * Math.PI * 1.2 + state.pointer.x * 0.1;
    const radius = THREE.MathUtils.lerp(30, 14, p);
    const height = THREE.MathUtils.lerp(34, 4, THREE.MathUtils.smoothstep(p, 0, 0.9));
    v.set(Math.cos(angle) * radius, height + state.pointer.y, Math.sin(angle) * radius);
    v.lerp(studyPos, s);
    state.camera.position.lerp(v, 1 - Math.pow(0.02, dt));
    look.set(0, THREE.MathUtils.lerp(2, 0, s), 0);
    state.camera.lookAt(look);
  });
  return null;
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [20, 34, 20], fov: 40 }} shadows>
      <color attach="background" args={["#e9e7e2"]} />
      <fog attach="fog" args={["#e9e7e2", 25, 80]} />
      <Sun />
      <City />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color="#dcd9d2" />
      </mesh>
      <Rig />
      <EffectComposer>
        <N8AO halfRes aoRadius={2} intensity={3} distanceFalloff={1} />
        <Noise opacity={0.04} />
        <Vignette darkness={0.4} offset={0.3} />
      </EffectComposer>
    </FixedCanvas>
  );
}
