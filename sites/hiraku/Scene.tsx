"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { DEPTS, hirakuState } from "./state";

const BG = "#f7f7f2";

type Node = { tree: THREE.Vector3; scatter: THREE.Vector3; parent: number; dept: number; level: number };

/** 代表 → 4部署 → 各2チーム → 各6人 の組織図と、散らばった初期位置 */
function buildOrg() {
  const nodes: Node[] = [];
  const rand = (s: number) => {
    const x = Math.sin(s * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  const scatter = (i: number) => {
    const a = rand(i + 1) * Math.PI * 2;
    const b = Math.acos(rand(i + 7) * 2 - 1);
    const r = 4 + rand(i + 13) * 5;
    return new THREE.Vector3(Math.sin(b) * Math.cos(a) * r * 1.4, Math.cos(b) * r * 0.8, Math.sin(b) * Math.sin(a) * r * 0.45 - 3);
  };
  nodes.push({ tree: new THREE.Vector3(0, 3.4, 0), scatter: scatter(0), parent: -1, dept: -1, level: 0 });
  DEPTS.forEach((_, d) => {
    const dx = (d - 1.5) * 2.9;
    const di = nodes.length;
    nodes.push({ tree: new THREE.Vector3(dx, 1.8, 0), scatter: scatter(di), parent: 0, dept: d, level: 1 });
    [-1, 1].forEach((side) => {
      const tx = dx + side * 0.72;
      const ti = nodes.length;
      nodes.push({ tree: new THREE.Vector3(tx, 0.5, side * 0.3), scatter: scatter(ti), parent: di, dept: d, level: 2 });
      for (let m = 0; m < 6; m++) {
        // メンバーはチームの下に、2列で並ぶ
        const col = m % 2;
        const row = Math.floor(m / 2);
        const mi = nodes.length;
        nodes.push({ tree: new THREE.Vector3(tx + (col - 0.5) * 0.5, -0.6 - row * 0.7, side * 0.3 + (col - 0.5) * 0.4), scatter: scatter(mi), parent: ti, dept: d, level: 3 });
      }
    });
  });
  return nodes;
}

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const bgColor = new THREE.Color(BG);
const SIZES = [0.3, 0.2, 0.14, 0.1];

function Org() {
  const group = useRef<THREE.Group>(null!);
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const nodes = useMemo(buildOrg, []);
  const pos = useMemo(() => nodes.map((n) => n.scatter.clone()), [nodes]);
  const scales = useRef(nodes.map(() => 1));
  const k = useRef(0);
  const lines = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((nodes.length - 1) * 6), 3));
    return g;
  }, [nodes]);
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: "#1c1c1c", transparent: true, opacity: 0 }), []);
  const colors = useMemo(() => nodes.map((n) => new THREE.Color(n.dept < 0 ? "#1c1c1c" : DEPTS[n.dept].color)), [nodes]);

  useFrame((state, dt) => {
    k.current = THREE.MathUtils.damp(k.current, hirakuState.assemble, 2.2, dt);
    const t = state.clock.elapsedTime;
    const focus = hirakuState.dept ? DEPTS.findIndex((d) => d.id === hirakuState.dept) : -1;
    nodes.forEach((n, i) => {
      // 上の階層ほど先に、組織図の位置へ収まる
      const local = THREE.MathUtils.smootherstep(THREE.MathUtils.clamp(k.current * 1.6 - n.level * 0.2, 0, 1), 0, 1);
      const drift = (1 - local) * 0.3;
      pos[i].lerpVectors(n.scatter, n.tree, local);
      pos[i].x += Math.sin(t * 0.6 + i) * drift;
      pos[i].y += Math.cos(t * 0.5 + i * 1.3) * drift;
      const dim = focus >= 0 && n.dept !== focus && n.dept >= 0;
      scales.current[i] = THREE.MathUtils.damp(scales.current[i], dim ? 0.6 : focus === n.dept ? 1.35 : 1, 6, dt);
      dummy.position.copy(pos[i]);
      dummy.scale.setScalar(SIZES[n.level] * scales.current[i]);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, tmpColor.copy(colors[i]).lerp(bgColor, dim ? 0.7 : 0));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;

    const arr = lines.attributes.position.array as Float32Array;
    let j = 0;
    nodes.forEach((n, i) => {
      if (n.parent < 0) return;
      const a = pos[n.parent];
      const b = pos[i];
      arr.set([a.x, a.y, a.z, b.x, b.y, b.z], j);
      j += 6;
    });
    lines.attributes.position.needsUpdate = true;
    lineMat.opacity = THREE.MathUtils.smoothstep(k.current, 0.35, 0.9) * 0.35;

    const narrow = Math.min(1, state.viewport.width / 11);
    // 自分のノードを足したあとは、左端の部署も操作パネルに隠れないよう、少し右へ寄せて縮める
    const joined = hirakuState.me ? 1 : 0;
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.4 * narrow * k.current + joined * 1.3 * narrow, 2, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, state.pointer.x * 0.35 + (1 - k.current) * t * 0.1, 2, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, -state.pointer.y * 0.15, 2, dt);
    group.current.scale.setScalar(THREE.MathUtils.lerp(1, 0.7 * (0.75 + 0.25 * narrow), k.current) * (1 - joined * 0.12));
    group.current.position.y = THREE.MathUtils.lerp(0, -0.45, k.current);
  });

  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, undefined, nodes.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial roughness={0.35} />
      </instancedMesh>
      <lineSegments geometry={lines} material={lineMat} frustumCulled={false} />
      <Me />
    </group>
  );
}

// 2D Canvas で名札を描く（日本語も出せる）
function nameTag(name: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(8, 24, 496, 80, 40);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = "bold 44px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 「組織に加わる」で入れた自分のノード。画面の手前から飛んできて、選んだチームの下に収まる
function Me() {
  const ball = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const tag = useRef<THREE.Sprite>(null!);
  const line = useRef<THREE.Line>(null!);
  const seen = useRef<typeof hirakuState.me>(null);
  const from = useMemo(() => new THREE.Vector3(), []);
  const to = useMemo(() => new THREE.Vector3(), []);
  const team = useMemo(() => new THREE.Vector3(), []);
  const k = useRef(1);
  const geo = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), []);
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: "#1c1c1c", transparent: true, opacity: 0.6 }), []);
  const lineObj = useMemo(() => new THREE.Line(geo, lineMat), [geo, lineMat]);

  useFrame((state, dt) => {
    const me = hirakuState.me;
    if (me !== seen.current) {
      seen.current = me;
      if (me) {
        const dx = (me.dept - 1.5) * 2.9;
        const tx = dx + me.side * 0.72;
        team.set(tx, 0.5, me.side * 0.3);
        to.set(tx, -0.6 - 3 * 0.7, me.side * 0.3 + 0.3);
        // カメラの前（組織図の座標で）から飛ばす
        from.copy(state.camera.position).add(new THREE.Vector3(0, -0.5, -2.5));
        ball.current.parent!.worldToLocal(from);
        k.current = 0;
        const color = DEPTS[me.dept].color;
        (ball.current.material as THREE.MeshStandardMaterial).color.set(color);
        (ring.current.material as THREE.MeshBasicMaterial).color.set(color);
        const m = tag.current.material as THREE.SpriteMaterial;
        m.map?.dispose();
        m.map = nameTag(me.name, color);
        m.needsUpdate = true;
      }
    }
    const on = !!me;
    ball.current.visible = ring.current.visible = tag.current.visible = lineObj.visible = on;
    if (!on) return;
    k.current = Math.min(1, k.current + dt / 1.6);
    const e = THREE.MathUtils.smootherstep(k.current, 0, 1);
    ball.current.position.lerpVectors(from, to, e);
    ball.current.position.y += Math.sin(e * Math.PI) * 1.5;
    const t = state.clock.elapsedTime;
    ball.current.scale.setScalar(0.13 * (1 + Math.sin(t * 4) * 0.08));
    ring.current.position.copy(ball.current.position);
    ring.current.quaternion.copy(state.camera.quaternion);
    ring.current.scale.setScalar(1 + ((t * 0.8) % 1) * 1.5);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1);
    tag.current.position.copy(ball.current.position).add(new THREE.Vector3(0, -0.45, 0));
    const arr = geo.attributes.position.array as Float32Array;
    arr.set([team.x, team.y, team.z, ball.current.position.x, ball.current.position.y, ball.current.position.z]);
    geo.attributes.position.needsUpdate = true;
    lineMat.opacity = e * 0.6;
  });

  return (
    <>
      <mesh ref={ball} visible={false}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial roughness={0.3} emissive="#ffffff" emissiveIntensity={0.15} />
      </mesh>
      <mesh ref={ring} visible={false}>
        <ringGeometry args={[0.16, 0.18, 40]} />
        <meshBasicMaterial transparent />
      </mesh>
      <sprite ref={tag} scale={[1.7, 0.42, 1]} visible={false}>
        <spriteMaterial transparent depthTest={false} />
      </sprite>
      <primitive object={lineObj} />
    </>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0.5, 10], fov: 42 }} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <hemisphereLight args={["#ffffff", "#e7e2d6", 1.6]} />
      <directionalLight position={[4, 6, 6]} intensity={1.4} />
      <Org />
    </FixedCanvas>
  );
}
