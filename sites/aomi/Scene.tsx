"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { aomiState } from "./state";

const SHALLOW = new THREE.Color("#0c5a80");
const MID = new THREE.Color("#04243d");
const DEEP = new THREE.Color("#010710");
const tmp = new THREE.Color();

function waterColor(d: number, out: THREE.Color) {
  return d < 0.5 ? out.copy(SHALLOW).lerp(MID, d / 0.5) : out.copy(MID).lerp(DEEP, (d - 0.5) / 0.5);
}

/** 細長い魚の形。頭が +z、尾びれが −z */
function fishGeometry() {
  const g = new THREE.ConeGeometry(0.5, 2.4, 6, 1);
  g.rotateX(Math.PI / 2);
  g.scale(0.7, 1.4, 1);
  const tail = new THREE.ConeGeometry(0.45, 0.7, 4, 1);
  tail.rotateX(-Math.PI / 2);
  tail.scale(0.15, 1, 1);
  tail.translate(0, 0, -1.4);
  const merged = new THREE.BufferGeometry();
  const a = g.toNonIndexed();
  const b = tail.toNonIndexed();
  const pos = new Float32Array(a.attributes.position.count * 3 + b.attributes.position.count * 3);
  pos.set(a.attributes.position.array as Float32Array, 0);
  pos.set(b.attributes.position.array as Float32Array, a.attributes.position.count * 3);
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.computeVertexNormals();
  merged.scale(0.13, 0.13, 0.13);
  return merged;
}

const FISH = 260;
const dummy = new THREE.Object3D();
const tmpLook = new THREE.Vector3();

const FOOD = 60;
type Pellet = { p: THREE.Vector3; alive: boolean };
// 餌は群れと共有する。School が食べ、Food が描く
const pellets: Pellet[] = Array.from({ length: FOOD }, () => ({ p: new THREE.Vector3(), alive: false }));

// クリックした位置から餌をぱらぱらと落とす。ゆっくり沈み、底まで行くと消える
function Food() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const hide = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);
  useFrame((state, dt) => {
    while (aomiState.feed.length) {
      const f = aomiState.feed.shift()!;
      ray.setFromCamera(new THREE.Vector2(f.x, f.y), state.camera);
      if (!ray.ray.intersectPlane(plane, hit)) continue;
      for (let i = 0; i < 8; i++) {
        const free = pellets.find((q) => !q.alive);
        if (!free) break;
        free.alive = true;
        free.p.set(hit.x + (Math.random() - 0.5) * 0.5, hit.y + Math.random() * 0.3, (Math.random() - 0.5) * 0.8);
      }
    }
    pellets.forEach((q, i) => {
      if (q.alive) {
        q.p.y -= dt * 0.25;
        q.p.x += Math.sin(state.clock.elapsedTime * 2 + i) * dt * 0.05;
        if (q.p.y < -3) q.alive = false;
      }
      if (q.alive) {
        dummy.position.copy(q.p);
        dummy.quaternion.identity();
        dummy.scale.setScalar(0.035);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(i, dummy.matrix);
      } else mesh.current.setMatrixAt(i, hide);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, FOOD]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial color="#f4a261" emissive="#f4a261" emissiveIntensity={0.4} roughness={0.6} />
    </instancedMesh>
  );
}

/** 分離・整列・結合の3つの規則で泳ぐ群れ（boids）。群れの中心はマウスのほうへ寄っていく */
function School() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geo = useMemo(fishGeometry, []);
  const boids = useMemo(
    () =>
      Array.from({ length: FISH }, () => ({
        p: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3),
        v: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.3, Math.random() - 0.5).normalize().multiplyScalar(0.8),
      })),
    []
  );
  const acc = useMemo(() => new THREE.Vector3(), []);
  const sep = useMemo(() => new THREE.Vector3(), []);
  const ali = useMemo(() => new THREE.Vector3(), []);
  const coh = useMemo(() => new THREE.Vector3(), []);
  const goal = useMemo(() => new THREE.Vector3(), []);
  const toGoal = useMemo(() => new THREE.Vector3(), []);
  // 光を当てる材質だと、陰になった側が水の色に溶けて魚がほとんど見えなかった。逆光の銀色のシルエットとして描き、奥行きは霧でつける
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#cdeaf7" }), []);

  useFrame((state, dt) => {
    const k = Math.min(dt, 1 / 30);
    const t = state.clock.elapsedTime;
    const d = aomiState.depth;
    // 深くなるほど、群れは画面の奥へ離れていき、見えにくくなる
    goal.set(state.pointer.x * 3 + Math.sin(t * 0.3) * 1.5 + 1.5, state.pointer.y * 1.6 + Math.sin(t * 0.5) * 0.4, -d * 6 + Math.cos(t * 0.25));
    for (let i = 0; i < FISH; i++) {
      const b = boids[i];
      sep.set(0, 0, 0);
      ali.set(0, 0, 0);
      coh.set(0, 0, 0);
      let n = 0;
      for (let j = 0; j < FISH; j++) {
        if (i === j) continue;
        const o = boids[j];
        const dx = b.p.x - o.p.x;
        const dy = b.p.y - o.p.y;
        const dz = b.p.z - o.p.z;
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd > 0.5) continue;
        if (dd < 0.07) sep.add(toGoal.set(dx, dy, dz).multiplyScalar(1 / (dd + 1e-4)));
        ali.add(o.v);
        coh.add(o.p);
        n++;
      }
      acc.set(0, 0, 0);
      if (n) {
        ali.multiplyScalar(1 / n).sub(b.v);
        coh.multiplyScalar(1 / n).sub(b.p);
        acc.addScaledVector(ali, 1.2).addScaledVector(coh, 0.6);
      }
      acc.addScaledVector(sep, 0.02);
      // 近くに餌があれば、群れから離れてでも食べに行く
      let near: Pellet | null = null;
      // 餌は画面のどこにまいても気づいて寄ってくる
      let best = 7 * 7;
      for (const q of pellets) {
        if (!q.alive) continue;
        const dd = q.p.distanceToSquared(b.p);
        if (dd < best) {
          best = dd;
          near = q;
        }
      }
      if (near) {
        acc.addScaledVector(toGoal.subVectors(near.p, b.p), 2.2);
        if (best < 0.02) {
          near.alive = false;
          aomiState.eaten++;
        }
      } else acc.addScaledVector(toGoal.subVectors(goal, b.p), 0.35);
      b.v.addScaledVector(acc, k);
      const s = b.v.length();
      // 速さを一定の範囲に保つ
      b.v.multiplyScalar(THREE.MathUtils.clamp(s, 0.7, near ? 2.6 : 1.6) / (s || 1));
      b.p.addScaledVector(b.v, k);
      dummy.position.copy(b.p);
      dummy.lookAt(tmpLook.copy(b.p).add(b.v));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mat.opacity = 1 - THREE.MathUtils.smoothstep(d, 0.35, 0.6);
    mat.transparent = mat.opacity < 1;
    mesh.current.visible = mat.opacity > 0.01;
  });

  return <instancedMesh ref={mesh} args={[geo, mat, FISH]} frustumCulled={false} />;
}

const CAUSTIC_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// 揺れる光の網。ずらした2枚の模様の明るいところだけを重ねる
const CAUSTIC_FRAG = /* glsl */ `
uniform float uTime, uStrength;
uniform vec3 uColor, uFloor;
varying vec2 vUv;
float pattern(vec2 p, float t) {
  vec2 q = p;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    q += vec2(sin(q.y * 1.7 + t), cos(q.x * 1.5 - t * 0.8)) * 0.6;
    c += abs(sin(q.x * 2.0) * sin(q.y * 2.0));
  }
  return c / 3.0;
}
void main() {
  vec2 p = vUv * 14.0;
  float c = pow(1.0 - pattern(p, uTime * 0.6), 6.0) + pow(1.0 - pattern(p * 1.3 + 4.0, uTime * 0.45), 6.0) * 0.6;
  float edge = 1.0 - smoothstep(0.25, 0.5, length(vUv - 0.5));
  vec3 col = uFloor + uColor * c * uStrength;
  gl_FragColor = vec4(col, edge);
  #include <colorspace_fragment>
}`;

function Seabed() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: CAUSTIC_VERT,
        fragmentShader: CAUSTIC_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uStrength: { value: 1 }, uColor: { value: new THREE.Color("#8fe6ff") }, uFloor: { value: new THREE.Color() } },
      }),
    []
  );
  useFrame((state) => {
    const d = aomiState.depth;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uStrength.value = 1 - THREE.MathUtils.smoothstep(d, 0.05, 0.4);
    waterColor(d, mat.uniforms.uFloor.value as THREE.Color).multiplyScalar(1.3);
  });
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position-y={-2.6}>
      <planeGeometry args={[40, 40]} />
    </mesh>
  );
}

/** 水面から差しこむ光の筋 */
function Rays() {
  const group = useRef<THREE.Group>(null!);
  const mat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(200,240,255,0.55)");
    grad.addColorStop(1, "rgba(200,240,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 256);
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, "rgba(0,0,0,1)");
    side.addColorStop(0.5, "rgba(0,0,0,0)");
    side.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = side;
    g.fillRect(0, 0, 64, 256);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  }, []);
  const rays = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: (i - 4) * 1.6 + Math.sin(i * 3.1), w: 0.6 + (i % 3) * 0.4, r: -0.25 + Math.sin(i) * 0.1, z: -2 - (i % 4) })), []);
  useFrame((state) => {
    const d = aomiState.depth;
    mat.opacity = (1 - THREE.MathUtils.smoothstep(d, 0.05, 0.35)) * (0.7 + Math.sin(state.clock.elapsedTime * 0.7) * 0.15);
    group.current.visible = mat.opacity > 0.01;
    group.current.children.forEach((m, i) => (m.rotation.z = rays[i].r + Math.sin(state.clock.elapsedTime * 0.2 + i) * 0.04));
  });
  return (
    <group ref={group}>
      {rays.map((r, i) => (
        <mesh key={i} material={mat} position={[r.x, 2.2, r.z]}>
          <planeGeometry args={[r.w, 9]} />
        </mesh>
      ))}
    </group>
  );
}

/** 深海で光るクラゲ。傘が脈打ちながら、ゆっくり上下する */
function Jellies() {
  const group = useRef<THREE.Group>(null!);
  const bells = useRef<(THREE.Group | null)[]>([]);
  const jellies = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 1.4 + Math.sin(i * 5) * 0.6 + 1.5, y: Math.sin(i * 2.3) * 1.2, z: -1 - (i % 3) * 1.5, s: 0.25 + (i % 3) * 0.12, ph: i * 1.3 })), []);
  const bellMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#7fe7ff", transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }), []);
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: "#7fe7ff", transparent: true, opacity: 0 }), []);
  const tentacles = useMemo(() => {
    const pts: number[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      for (let s = 0; s < 10; s++) {
        const y0 = -s * 0.25;
        const y1 = -(s + 1) * 0.25;
        pts.push(Math.cos(a) * 0.6, y0, Math.sin(a) * 0.6, Math.cos(a) * 0.6 + Math.sin(s) * 0.05, y1, Math.sin(a) * 0.6);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const vis = THREE.MathUtils.smoothstep(aomiState.depth, 0.55, 0.85);
    bellMat.opacity = vis * 0.55;
    lineMat.opacity = vis * 0.35;
    group.current.visible = vis > 0.01;
    jellies.forEach((j, i) => {
      const b = bells.current[i];
      if (!b) return;
      const pulse = Math.sin(t * 1.6 + j.ph);
      b.position.set(j.x + Math.sin(t * 0.2 + j.ph) * 0.3, j.y + Math.sin(t * 0.4 + j.ph) * 0.4 + Math.max(0, pulse) * 0.05, j.z);
      b.scale.set(j.s * (1 + pulse * 0.08), j.s * (1 - pulse * 0.1), j.s * (1 + pulse * 0.08));
    });
  });
  return (
    <group ref={group}>
      {jellies.map((j, i) => (
        <group
          key={i}
          ref={(el) => {
            bells.current[i] = el;
          }}
        >
          <mesh material={bellMat}>
            <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <lineSegments geometry={tentacles} material={lineMat} />
        </group>
      ))}
    </group>
  );
}

/** 漂うマリンスノー */
function Snow() {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) p.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10 - 2], i * 3);
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    ref.current.position.y -= dt * 0.08;
    if (ref.current.position.y < -3) ref.current.position.y = 3;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#cfefff" size={0.025} transparent opacity={0.6} sizeAttenuation />
    </points>
  );
}

function Water() {
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const d = useRef(0);
  useFrame((state, dt) => {
    d.current = THREE.MathUtils.damp(d.current, aomiState.depth, 2, dt);
    const bg = state.scene.background as THREE.Color;
    waterColor(d.current, bg);
    (state.scene.fog as THREE.Fog).color.copy(bg);
    hemi.current.intensity = THREE.MathUtils.lerp(1.6, 0.25, d.current);
    hemi.current.color.copy(tmp.set("#bfefff")).lerp(MID, d.current);
  });
  return <hemisphereLight ref={hemi} args={["#bfefff", "#02121f", 1.6]} />;
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 7], fov: 45 }} gl={{ antialias: true }}>
      <color attach="background" args={["#0c5a80"]} />
      <fog attach="fog" args={["#0c5a80", 3, 16]} />
      <Water />
      <directionalLight position={[0, 8, 2]} intensity={1.2} color="#dff6ff" />
      <Rays />
      <Seabed />
      <School />
      <Food />
      <Jellies />
      <Snow />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.35} />
        <Vignette darkness={0.85} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
