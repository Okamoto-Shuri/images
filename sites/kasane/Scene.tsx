"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";
import { INGREDIENTS, kasaneState, type IngredientId, type Layer } from "./state";
import { berryFaceTexture, makeTextures, mintTexture, rng } from "./textures";
import { BERRY_H, crumbs, halfStrawberry, mintLeaf, plate, rosette, strawberry, wedge } from "./geometry";

const BG = "#fff6ec";
const R = 1.3;
// ひと切れぶんの角度。カメラ側（+z）を中心に切り分ける
const GAP = 0.9;
const G0 = -Math.PI / 2 - GAP / 2;
const G1 = -Math.PI / 2 + GAP / 2;
const DROP = 6;

type Kind = "sponge" | "cream" | "fruit" | "glaze";
const KIND: Record<IngredientId, Kind> = {
  sponge: "sponge",
  matcha: "sponge",
  cream: "cream",
  custard: "cream",
  pistachio: "cream",
  berry: "fruit",
  choco: "glaze",
  jam: "glaze",
};

// 外周のわずかなゆらぎ。手で塗ったクリームの厚みむら
const wobble = (a: number, amp: number) => amp * (Math.sin(7 * a + 0.3) * 0.5 + Math.sin(13 * a + 2.1) * 0.3 + Math.sin(29 * a + 4.2) * 0.2);

function radiusOf(id: IngredientId) {
  switch (KIND[id]) {
    // スポンジは上下の角がわずかに丸い
    case "sponge":
      return (a: number, t: number) => R - 0.004 - 0.014 * Math.pow(Math.abs(t * 2 - 1), 6) + wobble(a, 0.003);
    // クリームは挟まれて、外にふくらむ
    case "cream":
      return (a: number, t: number) => R + 0.022 * Math.sin(Math.PI * t) + wobble(a, 0.008);
    case "fruit":
      return (a: number, t: number) => R + 0.012 * Math.sin(Math.PI * t) + wobble(a, 0.006);
    // ジャムやガナッシュは少し奥まっている
    case "glaze":
      return (a: number, t: number) => R - (id === "jam" ? 0.018 : 0.004) + 0.01 * Math.sin(Math.PI * t) + wobble(a, 0.004);
  }
}

/** 材料ごとの「切り分けた残り」と「ひと切れ」のジオメトリと、側面・切り口・上下面の材質 */
function useLayerAssets() {
  return useMemo(() => {
    const tex = makeTextures();
    const out = {} as Record<IngredientId, { body: THREE.BufferGeometry; slice: THREE.BufferGeometry; mats: THREE.Material[] }>;
    (Object.keys(INGREDIENTS) as IngredientId[]).forEach((id) => {
      const ing = INGREDIENTS[id];
      const kind = KIND[id];
      const r = radiusOf(id);
      // いちごの層は、半割りのいちごが 1 段に収まるように層の高さに合わせる。ほかは縦横同じ縮尺
      const tile = kind === "fruit" ? 1.2 : kind === "sponge" ? 0.9 : 0.8;
      const tileV = kind === "fruit" ? ing.h : tile * (kind === "sponge" ? 1 : 1);
      const mat = (face: "side" | "cut" | "top", repU: number, repV: number, off = 0) => {
        const { map, bump } = tex[id][face];
        const m = map.clone();
        const b = bump.clone();
        for (const t of [m, b]) {
          t.repeat.set(repU, repV);
          t.offset.set(off, off);
          t.needsUpdate = true;
        }
        const soft = kind === "cream";
        const glossy = kind === "glaze";
        return new THREE.MeshPhysicalMaterial({
          map: m,
          bumpMap: b,
          bumpScale: kind === "sponge" ? 1.8 : kind === "fruit" ? 1.2 : 1,
          roughness: glossy ? (id === "jam" ? 0.18 : 0.32) : kind === "sponge" ? 0.92 : kind === "fruit" ? 0.42 : 0.5,
          clearcoat: glossy ? 0.9 : kind === "fruit" ? 0.35 : 0,
          clearcoatRoughness: 0.2,
          sheen: soft ? 0.5 : kind === "sponge" ? 0.25 : 0,
          sheenColor: new THREE.Color(soft ? "#ffffff" : "#fff1c8"),
          sheenRoughness: 0.6,
          // クリームやスポンジの、光が中で散って明るく見える感じ
          emissive: new THREE.Color("#ffffff"),
          emissiveMap: m,
          emissiveIntensity: soft ? 0.2 : kind === "sponge" ? 0.16 : kind === "fruit" ? 0.14 : 0.06,
        });
      };
      const mats = [
        mat("side", 1 / tile, 1 / tileV),
        mat("cut", 1 / tile, 1 / tileV),
        // 天面は中心から回したへら跡が、ちょうどケーキの中心に来るように
        mat("top", 1 / (2 * R + 0.1), 1 / (2 * R + 0.1), 0.5),
      ];
      out[id] = { body: wedge(G1, G0 + Math.PI * 2, ing.h, r), slice: wedge(G0, G1, ing.h, r), mats };
    });
    return out;
  }, []);
}

/** 飾りで共有するジオメトリと材質 */
function useDecor() {
  return useMemo(() => {
    const berry = strawberry();
    const half = halfStrawberry();
    const face = berryFaceTexture();
    const mint = mintTexture();
    const cream = new THREE.MeshPhysicalMaterial({
      color: "#fffaf2",
      roughness: 0.42,
      sheen: 0.6,
      sheenColor: new THREE.Color("#ffffff"),
      emissive: new THREE.Color("#fff3e2"),
      emissiveIntensity: 0.18,
    });
    // ナパージュを塗ったような、つやのある実
    const berryMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.3, sheenColor: new THREE.Color("#ff9aa8") });
    return {
      berry,
      half,
      rosette: rosette(),
      mintLeaf: mintLeaf(),
      mintSmall: mintLeaf(0.11),
      plate: plate(R),
      crumbs: crumbs(34, 5),
      cream,
      berryMat,
      seedMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }),
      calyxMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
      faceMat: new THREE.MeshPhysicalMaterial({ map: face.map, bumpMap: face.bump, roughness: 0.35, clearcoat: 0.8, emissive: new THREE.Color("#ffffff"), emissiveMap: face.map, emissiveIntensity: 0.12 }),
      mintMat: new THREE.MeshStandardMaterial({ map: mint.map, bumpMap: mint.bump, bumpScale: 2, roughness: 0.5, side: THREE.DoubleSide }),
      blueMat: new THREE.MeshPhysicalMaterial({ color: "#3b4468", roughness: 0.6, sheen: 1, sheenColor: new THREE.Color("#b5c0e0"), sheenRoughness: 0.4 }),
      crumbMat: new THREE.MeshStandardMaterial({ color: "#eecb82", roughness: 0.95 }),
      chocoMat: new THREE.MeshPhysicalMaterial({ color: "#3a1d10", roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    };
  }, []);
}
type Decor = ReturnType<typeof useDecor>;

function Strawberry({ d, ...props }: { d: Decor } & React.ComponentProps<"group">) {
  return (
    <group {...props}>
      <mesh geometry={d.berry.body} material={d.berryMat} castShadow receiveShadow />
      <mesh geometry={d.berry.seeds} material={d.seedMat} />
      <mesh geometry={d.berry.calyx} material={d.calyxMat} castShadow />
    </group>
  );
}

/** クリームの絞りと、その上に乗せたいちご */
function Crown({ d, a, seed }: { d: Decor; a: number; seed: number }) {
  const r = rng(seed);
  const rr = R - 0.2;
  const s = 0.92 + r() * 0.16;
  return (
    <group position={[Math.cos(a) * rr, 0, -Math.sin(a) * rr]} rotation-y={r() * 6}>
      <mesh geometry={d.rosette} material={d.cream} castShadow receiveShadow scale={[1.3, 1.25 + (r() - 0.5) * 0.15, 1.3]} />
      {/* 先を上にして、へたを絞りの中に少し沈める */}
      <group position-y={0.15} rotation={[(r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35]}>
        <Strawberry d={d} position-y={BERRY_H * s * 0.92} rotation={[Math.PI, r() * 6, 0]} scale={s * 0.9} />
      </group>
    </group>
  );
}

function MintSprig({ d, ...props }: { d: Decor } & React.ComponentProps<"group">) {
  return (
    <group {...props}>
      <mesh geometry={d.mintLeaf} material={d.mintMat} rotation={[0.35, 0.3, 0.25]} castShadow />
      <mesh geometry={d.mintLeaf} material={d.mintMat} rotation={[0.3, Math.PI - 0.25, -0.2]} castShadow />
      <mesh geometry={d.mintSmall} material={d.mintMat} rotation={[0.9, Math.PI / 2, 0]} position-y={0.02} castShadow />
    </group>
  );
}

function Blueberry({ d, ...props }: { d: Decor } & React.ComponentProps<"group">) {
  return (
    <group {...props}>
      <mesh material={d.blueMat} scale={[1, 0.85, 1]} castShadow>
        <sphereGeometry args={[0.055, 28, 20]} />
      </mesh>
      <mesh position-y={0.045} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.013, 0.006, 8, 10]} />
        <meshStandardMaterial color="#1f2438" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** チョコプレート。文字は Site の入力欄から受け取り、Canvas で描き直す */
function ChocoPlate({ d, ...props }: { d: Decor } & React.ComponentProps<"group">) {
  const W = 0.62;
  const H = 0.22;
  const body = useMemo(() => {
    const sh = new THREE.Shape();
    const rr = 0.04;
    sh.moveTo(-W / 2 + rr, -H / 2);
    sh.lineTo(W / 2 - rr, -H / 2);
    sh.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + rr);
    sh.lineTo(W / 2, H / 2 - rr);
    sh.quadraticCurveTo(W / 2, H / 2, W / 2 - rr, H / 2);
    sh.lineTo(-W / 2 + rr, H / 2);
    sh.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - rr);
    sh.lineTo(-W / 2, -H / 2 + rr);
    sh.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + rr, -H / 2);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 8 });
  }, []);
  const [cv] = useState(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 360;
    return c;
  });
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [cv]);
  const group = useRef<THREE.Group>(null!);
  const drawn = useRef<string | null>(null);

  const draw = (text: string) => {
    const c = cv.getContext("2d")!;
    c.clearRect(0, 0, cv.width, cv.height);
    // ホワイトチョコで書いた文字。少し盛り上がって見えるよう影を付ける
    const family = getComputedStyle(document.body).getPropertyValue("--f-serif").trim() || "serif";
    let size = 150;
    c.font = `italic 600 ${size}px ${family}, serif`;
    while (c.measureText(text).width > cv.width * 0.86 && size > 40) {
      size -= 6;
      c.font = `italic 600 ${size}px ${family}, serif`;
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = 6;
    c.shadowOffsetY = 5;
    c.fillStyle = "#fbefd9";
    c.fillText(text, cv.width / 2, cv.height / 2);
    c.shadowColor = "transparent";
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.lineWidth = 1.5;
    c.strokeText(text, cv.width / 2, cv.height / 2 - 2);
    tex.needsUpdate = true;
  };

  useEffect(() => {
    // Web フォントの読み込みを待ってから描き直す
    document.fonts?.ready.then(() => (drawn.current = null));
  }, []);

  useFrame(() => {
    const text = kasaneState.plate.trim();
    group.current.visible = text.length > 0;
    if (text !== drawn.current) {
      drawn.current = text;
      if (text) draw(text);
    }
  });

  return (
    <group ref={group} {...props}>
      <mesh geometry={body} material={d.chocoMat} position-z={-0.018} castShadow />
      <mesh position-z={0.0075}>
        <planeGeometry args={[W, (W * 360) / 1024]} />
        <meshStandardMaterial map={tex} transparent roughness={0.4} emissive="#fff4e0" emissiveMap={tex} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

/** 天面の飾り。body は切り分けた残り側、slice はひと切れ側 */
function Topping({ d, part }: { d: Decor; part: "body" | "slice" }) {
  const body = part === "body";
  const count = body ? 12 : 2;
  const from = body ? G1 : G0;
  const span = body ? Math.PI * 2 - GAP : GAP;
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Crown key={i} d={d} a={from + ((i + 0.5) / count) * span} seed={i * 7 + (body ? 1 : 101)} />
      ))}
      {body && (
        <>
          {/* 中央: チョコプレートと、半割りのいちご、ブルーベリー、ミント */}
          <ChocoPlate d={d} position={[-0.05, 0.16, -0.3]} rotation={[-0.42, 0.12, 0.04]} />
          <group position={[0.36, 0.0, 0.08]} rotation={[0, -0.9, 0]}>
            <group rotation-z={Math.PI / 2 - 0.12} position-y={0.12}>
              <mesh geometry={d.half.shell} material={d.berryMat} castShadow />
              <mesh geometry={d.half.face} material={d.faceMat} />
            </group>
          </group>
          <group position={[-0.42, 0.0, 0.02]} rotation={[0, 2.2, 0]}>
            <group rotation-z={Math.PI / 2 - 0.08} position-y={0.12}>
              <mesh geometry={d.half.shell} material={d.berryMat} castShadow />
              <mesh geometry={d.half.face} material={d.faceMat} />
            </group>
          </group>
          <Strawberry d={d} position={[0.05, 0.1, 0.12]} rotation={[1.35, 0.4, 0.2]} scale={0.95} />
          <Blueberry d={d} position={[0.24, 0.045, 0.2]} />
          <Blueberry d={d} position={[-0.2, 0.045, 0.26]} rotation={[0.4, 0, 0.3]} />
          <Blueberry d={d} position={[0.52, 0.045, -0.32]} rotation={[-0.3, 0, 0.2]} />
          <MintSprig d={d} position={[-0.26, 0.05, 0.12]} rotation-y={0.6} />
          <MintSprig d={d} position={[0.48, 0.07, -0.22]} rotation-y={-1.4} scale={0.8} />
        </>
      )}
    </>
  );
}

type Motion = { y: number; v: number };

function Cake() {
  const group = useRef<THREE.Group>(null!);
  const bodies = useRef<Map<number, THREE.Mesh>>(new Map());
  const slices = useRef<THREE.Group>(null!);
  const sliceMeshes = useRef<Map<number, THREE.Mesh>>(new Map());
  const top = useRef<THREE.Group>(null!);
  const sliceTop = useRef<THREE.Group>(null!);
  const crumbMesh = useRef<THREE.Mesh>(null!);
  const motion = useRef<Map<number, Motion>>(new Map());
  const cut = useRef(0);
  const [layers, setLayers] = useState<Layer[]>(kasaneState.layers);
  const version = useRef(kasaneState.version);
  const assets = useLayerAssets();
  const d = useDecor();

  useFrame((state, dt) => {
    if (kasaneState.version !== version.current) {
      version.current = kasaneState.version;
      setLayers(kasaneState.layers);
    }
    const n = layers.length;
    const k = Math.min(dt, 1 / 30);
    let base = 0;
    layers.forEach((l, i) => {
      const h = INGREDIENTS[l.id].h;
      let m = motion.current.get(l.uid);
      if (!m) {
        m = { y: base + DROP, v: 0 };
        motion.current.set(l.uid, m);
      }
      // スクロールの進み具合に応じて、下の層から順に落ちてくる
      const landed = kasaneState.stack * (n + 0.5) > i;
      const target = landed ? base : base + DROP + i * 0.4;
      // ばねで、着地のときに少し弾ませる
      m.v += ((target - m.y) * 90 - m.v * 11) * k;
      m.y += m.v * k;
      bodies.current.get(l.uid)?.position.setY(m.y);
      sliceMeshes.current.get(l.uid)?.position.setY(m.y);
      base += h;
    });
    const last = layers[n - 1];
    const lm = last && motion.current.get(last.uid);
    const topY = lm ? lm.y + INGREDIENTS[last.id].h : 0;
    top.current.position.y = sliceTop.current.position.y = topY;
    // いちばん上の層が着地したら、いちごを飾る
    top.current.visible = sliceTop.current.visible = !!lm && lm.y < base + 0.3;

    cut.current = THREE.MathUtils.damp(cut.current, kasaneState.cut, 3, dt);
    const c = THREE.MathUtils.smootherstep(cut.current, 0, 1);
    slices.current.position.set(0, c * 0.25, c * 1.5);
    slices.current.rotation.y = c * 0.35;
    // 切り分けたときにこぼれたくず
    crumbMesh.current.visible = c > 0.05;
    crumbMesh.current.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(c, 0.1, 0.6)));

    const narrow = Math.min(1, state.viewport.width / 11);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.3 * narrow, 2, dt);
    // 切り分けた後は、断面が見えるように少し回す
    const turn = -0.25 + c * 0.55 + state.pointer.x * 0.25;
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, turn + Math.sin(state.clock.elapsedTime * 0.3) * 0.08, 2, dt);
  });

  return (
    <group ref={group} position={[2.3, -1.0, 0]} scale={0.82}>
      <mesh geometry={d.plate} receiveShadow castShadow>
        <meshPhysicalMaterial color="#fdfbf8" roughness={0.18} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      {/* 皿の縁の金線 */}
      <mesh position-y={0.081} rotation-x={Math.PI / 2}>
        <torusGeometry args={[R + 0.585, 0.006, 8, 160]} />
        <meshStandardMaterial color="#c9a25a" metalness={1} roughness={0.28} />
      </mesh>
      <mesh ref={crumbMesh} geometry={d.crumbs} material={d.crumbMat} castShadow receiveShadow />
      {layers.map((l) => (
        <mesh
          key={l.uid}
          ref={(el) => {
            if (el) bodies.current.set(l.uid, el);
            else bodies.current.delete(l.uid);
          }}
          geometry={assets[l.id].body}
          material={assets[l.id].mats}
          position-y={DROP}
          castShadow
          receiveShadow
        />
      ))}
      <group ref={top} visible={false}>
        <Topping d={d} part="body" />
      </group>
      <group ref={slices}>
        {layers.map((l) => (
          <mesh
            key={l.uid}
            ref={(el) => {
              if (el) sliceMeshes.current.set(l.uid, el);
              else sliceMeshes.current.delete(l.uid);
            }}
            geometry={assets[l.id].slice}
            material={assets[l.id].mats}
            position-y={DROP}
            castShadow
            receiveShadow
          />
        ))}
        <group ref={sliceTop} visible={false}>
          <Topping d={d} part="slice" />
        </group>
      </group>
      <ContactShadows position-y={-0.052} scale={5} blur={2.6} opacity={0.35} far={1.2} color="#7a4a3a" />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas
      shadows="percentage"
      camera={{ position: [0, 3.2, 7.5], fov: 40 }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0.1, 0);
        // 白いクリームがくすまないように、色をそのまま出すトーンマップにする
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={[BG]} />
      <hemisphereLight args={["#ffffff", "#f3d9c4", 0.9]} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={2.2}
        color="#fff4e6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-4, 2, -3]} intensity={0.7} color="#ffd9e2" />
      {/* つやのある実やジャムに映り込む、やわらかい照明 */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#fff1e0" position={[-5, 2, 3]} rotation-y={Math.PI / 2.5} scale={[4, 3, 1]} />
        <Lightformer form="ring" intensity={2.5} color="#ffffff" position={[4, 3, 4]} scale={1.6} />
        <Lightformer form="rect" intensity={0.8} color="#ffc9d4" position={[0, 1, -6]} scale={[10, 3, 1]} />
      </Environment>
      <Cake />
    </FixedCanvas>
  );
}
