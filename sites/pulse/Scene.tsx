"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Glitch, ChromaticAberration, Vignette } from "@react-three/postprocessing";
import { GlitchMode } from "postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { pulseState } from "./state";

// 波紋を落とす間隔（秒）と、同時に広がっていられる波紋の数
const DROP_EVERY = 1.1;
const DROPS = 12;

const vertex = /* glsl */ `
  #define DROPS ${DROPS}
  uniform float uTime;
  uniform float uPhase;
  uniform float uAmp;
  uniform vec4 uDrops[DROPS];
  varying float vH;
  varying float vDist;
  varying float vFront;

  // 一方向に進むうねり。dir の向きへ speed で伝わり、Gerstner 波のように頂点を山へ寄せる
  vec3 swell(vec2 p, vec2 dir, float k, float speed, float amp, float steep) {
    float ph = dot(p, dir) * k + uPhase * speed;
    float c = cos(ph);
    return vec3(-dir * steep * amp * c, amp * sin(ph));
  }

  void main() {
    vec3 pos = position;
    vec2 p = pos.xy;
    // 中央は谷、両脇はゆるく持ち上がる
    float valley = smoothstep(4.0, 22.0, abs(p.x));

    // 奥からカメラへ向かって寄せてくるうねりを数本重ねる
    vec3 s = vec3(0.0);
    s += swell(p, normalize(vec2(0.15, 1.0)), 0.22, 1.6, 1.0, 0.9);
    s += swell(p, normalize(vec2(-0.5, 1.0)), 0.38, 2.3, 0.45, 0.7);
    s += swell(p, normalize(vec2(0.8, 0.6)), 0.6, 3.1, 0.2, 0.5);
    s *= uAmp;

    // 落ちた点から輪になって広がる波紋。先頭の後ろに数本の波を引き連れて進み、遠くへ行くほど弱まる
    float ripple = 0.0;
    float front = 0.0;
    for (int i = 0; i < DROPS; i++) {
      vec4 dr = uDrops[i];
      float age = uTime - dr.z;
      if (age < 0.0 || age > 9.0) continue;
      float d = length(p - dr.xy);
      float behind = age * 7.0 - d;
      if (behind < 0.0) continue;
      float env = exp(-behind * 0.28) * smoothstep(0.0, 0.6, behind);
      float fade = dr.w * (1.0 - age / 9.0) / (1.0 + d * 0.08);
      ripple += sin(behind * 1.1) * env * fade;
      front += env * fade;
    }

    pos.xy += s.xy;
    float h = s.z * (0.8 + valley * 1.4) + ripple * 2.2 + valley * 2.5;
    pos.z += h;

    vH = s.z + ripple * 2.2;
    vFront = clamp(front, 0.0, 1.5);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColA;
  uniform vec3 uColB;
  varying float vH;
  varying float vDist;
  varying float vFront;
  void main() {
    // 波の山ほどピンク、谷ほどシアン。波紋の先頭は白く光らせる
    float t = smoothstep(-1.6, 1.8, vH);
    vec3 col = mix(uColA, uColB, t) * (1.2 + t * 0.8);
    col += vec3(1.0, 0.85, 1.0) * vFront * 0.8;
    float fade = 1.0 - smoothstep(20.0, 60.0, vDist);
    gl_FragColor = vec4(col, fade);
  }
`;

function Terrain() {
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uAmp: { value: 1 },
      // x, y: 落ちた位置（平面の座標） / z: 落ちた時刻 / w: 強さ
      uDrops: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, -100, 0)) },
      uColA: { value: new THREE.Color("#28f7ff") },
      uColB: { value: new THREE.Color("#ff2e88") },
    }),
    []
  );
  const drop = useRef({ next: 0, index: 0, beat: 0 });

  useFrame((state, dt) => {
    const time = state.clock.elapsedTime;
    const d = drop.current;
    // useMemo の uniforms は R3F が複製して持つので、マテリアル側の uniforms に書き込む
    const u = mat.current.uniforms;
    const emit = (x: number, y: number, strength: number) => {
      u.uDrops.value[d.index % DROPS].set(x, y, time, strength);
      d.index++;
    };

    // 一定の間隔で、奥のどこかに波紋を落とす
    if (time >= d.next) {
      d.next = time + DROP_EVERY * (0.7 + Math.random() * 0.6);
      emit((Math.random() - 0.5) * 30, -6 + Math.random() * 32, 0.7 + Math.random() * 0.5);
    }
    // 「ビートを鳴らす」で手前の中央から大きな波紋を出す
    if (pulseState.beat > 0.99 && d.beat <= 0.99) emit(0, -14, 2.2);
    // パッドを叩いた波紋。左右の位置はパッドごとに決まっている
    while (pulseState.hits.length) {
      const h = pulseState.hits.shift()!;
      emit(h.x * 16, -12 + Math.random() * 6, h.s);
    }
    d.beat = pulseState.beat;
    pulseState.beat = THREE.MathUtils.damp(pulseState.beat, 0, 1.5, dt);

    const speed = Math.abs(scrollState.velocity);
    u.uTime.value = time;
    // スクロールが速いほど、うねりが速く寄せてくる
    u.uPhase.value += dt * (1 + Math.min(speed * 0.04, 2) + pulseState.beat * 1.5);
    const target = 1.2 + Math.min(speed * 0.06, 1.5) + pulseState.beat * 1.2 + pulseState.hype * 0.8;
    u.uAmp.value = THREE.MathUtils.damp(u.uAmp.value, target, 3, dt);

    // カメラはマウスとスクロール速度で傾き、ゆっくり揺れる
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 1.5, 2, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, 3.4 + Math.sin(time * 0.9) * 0.15 + state.pointer.y * 0.4, 4, dt);
    cam.lookAt(0, 1.5, -20);
    cam.rotation.z = THREE.MathUtils.damp(cam.rotation.z, -state.pointer.x * 0.08 + Math.sin(time * 0.5) * 0.03 + Math.min(scrollState.velocity * 0.002, 0.08), 3, dt);
  });

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -1, -20]}>
      <planeGeometry args={[60, 70, 180, 200]} />
      <shaderMaterial ref={mat} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} wireframe transparent />
    </mesh>
  );
}


function Sun() {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const s = 1 + Math.sin(state.clock.elapsedTime * 0.8) * 0.03 + pulseState.beat * 0.3;
    ref.current.scale.setScalar(s);
    ref.current.rotation.z += 0.004;
  });
  return (
    <mesh ref={ref} position={[0, 6, -50]}>
      <torusGeometry args={[7, 0.25, 16, 100]} />
      <meshBasicMaterial color="#ff2e88" toneMapped={false} />
    </mesh>
  );
}

export default function Scene({ glitch }: { glitch: boolean }) {
  return (
    <FixedCanvas camera={{ position: [0, 3, 8], fov: 65 }}>
      <color attach="background" args={["#07000f"]} />
      <Terrain />
      <Sun />
      <EffectComposer>
        <Bloom mipmapBlur intensity={1.3} luminanceThreshold={0.15} />
        <ChromaticAberration offset={[0.002, 0.001]} radialModulation modulationOffset={0.1} />
        <Glitch active={glitch} mode={GlitchMode.CONSTANT_MILD} strength={[0.2, 0.5]} delay={[0, 0]} duration={[0.1, 0.3]} />
        <Vignette darkness={0.8} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
