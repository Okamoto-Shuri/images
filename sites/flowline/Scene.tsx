"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { DESTS, SOURCES, flowState } from "./state";

const BG = "#070b14";
const BLUE = new THREE.Color("#4f7cff");
const TEAL = new THREE.Color("#37e6c8");
const DIM = new THREE.Color("#1a2440");
const HUB = new THREE.Vector3(0, 0, 0);
const PER_PIPE = 14;

type Pipe = { curve: THREE.CatmullRomCurve3; geo: THREE.TubeGeometry; source: number; out: boolean };

function usePipes() {
  return useMemo(() => {
    const pipes: Pipe[] = [];
    SOURCES.forEach((_, i) => {
      const y = (i - (SOURCES.length - 1) / 2) * 1.05;
      const z = Math.sin(i * 1.7) * 0.8;
      const start = new THREE.Vector3(-5.2, y, z);
      const curve = new THREE.CatmullRomCurve3([start, new THREE.Vector3(-3, y * 0.9, z), new THREE.Vector3(-1.4, y * 0.3, z * 0.4), HUB.clone()]);
      pipes.push({ curve, geo: new THREE.TubeGeometry(curve, 80, 0.028, 8), source: i, out: false });
    });
    DESTS.forEach((_, i) => {
      const y = (i - 1) * 1.8;
      const end = new THREE.Vector3(5.2, y, (i - 1) * -0.6);
      const curve = new THREE.CatmullRomCurve3([HUB.clone(), new THREE.Vector3(1.4, y * 0.3, 0), new THREE.Vector3(3.2, y * 0.95, end.z), end]);
      pipes.push({ curve, geo: new THREE.TubeGeometry(curve, 80, 0.04, 8), source: -1, out: true });
    });
    return pipes;
  }, []);
}

const dummy = new THREE.Object3D();

function Pipeline() {
  const group = useRef<THREE.Group>(null!);
  const packets = useRef<THREE.InstancedMesh>(null!);
  const hub = useRef<THREE.Group>(null!);
  const sourceMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const pipes = usePipes();
  const connect = useRef(0);
  const flow = useRef(0);
  const on = useRef(SOURCES.map(() => 1));
  const pipeMat = useMemo(() => pipes.map(() => new THREE.MeshBasicMaterial({ color: DIM, transparent: true, opacity: 0.9 })), [pipes]);
  const phases = useMemo(() => Array.from({ length: pipes.length * PER_PIPE }, (_, i) => (i % PER_PIPE) / PER_PIPE + Math.random() * 0.03), [pipes]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    connect.current = THREE.MathUtils.damp(connect.current, flowState.connect, 2.5, dt);
    const c = connect.current;
    flow.current += dt * (0.12 + Math.min(Math.abs(scrollState.velocity) * 0.004, 0.4));
    on.current = on.current.map((v, i) => THREE.MathUtils.damp(v, flowState.active[i] ? 1 : 0, 4, dt));
    const anyOn = on.current.reduce((a, b) => Math.max(a, b), 0);

    pipes.forEach((p, pi) => {
      // 入力側は先に、出力側はあとからつながる
      const grow = p.out ? THREE.MathUtils.clamp((c - 0.5) * 2, 0, 1) : THREE.MathUtils.clamp(c * 2, 0, 1);
      p.geo.setDrawRange(0, Math.floor((p.geo.index!.count * grow) / 6) * 6);
      const lit = p.out ? anyOn : on.current[p.source];
      pipeMat[pi].color.copy(DIM).lerp(p.out ? TEAL : BLUE, 0.25 * lit * grow);
      for (let k = 0; k < PER_PIPE; k++) {
        const idx = pi * PER_PIPE + k;
        const u = (flow.current * (p.out ? 1.3 : 1) + phases[idx]) % 1;
        const visible = grow >= 1 && lit > 0.05;
        dummy.position.copy(p.curve.getPointAt(u));
        dummy.scale.setScalar(visible ? (p.out ? 0.075 : 0.055) * lit * Math.sin(u * Math.PI) : 0);
        dummy.updateMatrix();
        packets.current.setMatrixAt(idx, dummy.matrix);
        packets.current.setColorAt(idx, p.out ? TEAL : BLUE);
      }
    });
    packets.current.instanceMatrix.needsUpdate = true;
    packets.current.instanceColor!.needsUpdate = true;

    sourceMats.current.forEach((m, i) => {
      m.emissive.copy(DIM).lerp(BLUE, on.current[i]);
      m.emissiveIntensity = 0.4 + on.current[i] * 1.2;
    });
    hub.current.rotation.x = t * 0.3;
    hub.current.rotation.y = t * 0.45;
    hub.current.scale.setScalar(0.6 + c * 0.4 + Math.sin(t * 3) * 0.03 * c);

    const narrow = Math.min(1, state.viewport.width / 12);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.1 * narrow, 2, dt);
    group.current.scale.setScalar(0.5 * (0.7 + 0.3 * narrow));
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, -0.35 + state.pointer.x * 0.3, 2, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0.15 - state.pointer.y * 0.15, 2, dt);
  });

  return (
    <group ref={group} position={[2.3, 0, 0]}>
      {pipes.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={pipeMat[i]} />
      ))}
      <instancedMesh ref={packets} args={[undefined, undefined, pipes.length * PER_PIPE]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {SOURCES.map((_, i) => (
        <mesh key={i} position={pipes[i].curve.getPointAt(0)}>
          <boxGeometry args={[0.42, 0.42, 0.42]} />
          <meshStandardMaterial
            ref={(el) => {
              if (el) sourceMats.current[i] = el;
            }}
            color="#0e1630"
            roughness={0.3}
          />
        </mesh>
      ))}
      {DESTS.map((_, i) => (
        <mesh key={i} position={pipes[SOURCES.length + i].curve.getPointAt(1)}>
          <octahedronGeometry args={[0.32]} />
          <meshStandardMaterial color="#0e1630" emissive={TEAL} emissiveIntensity={1.2} roughness={0.3} />
        </mesh>
      ))}
      <group ref={hub}>
        <mesh>
          <icosahedronGeometry args={[0.75, 1]} />
          <meshBasicMaterial color="#4f7cff" wireframe toneMapped={false} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.4, 2]} />
          <meshStandardMaterial color="#0e1630" emissive="#8fb0ff" emissiveIntensity={1.4} />
        </mesh>
      </group>
    </group>
  );
}

/** 奥に散らばる、ごく小さな点 */
function Dust() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) p.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 24, -5 - Math.random() * 20], i * 3);
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial color="#3a4c80" size={0.05} sizeAttenuation />
    </points>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 9], fov: 42 }} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[3, 5, 6]} intensity={0.8} />
      <Dust />
      <Pipeline />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.25} />
        <Vignette darkness={0.7} offset={0.3} />
      </EffectComposer>
    </FixedCanvas>
  );
}
