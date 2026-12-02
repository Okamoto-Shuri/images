"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { kazenamiState, power } from "./state";

const SKY = "#dfeef4";

const OCEAN_VERT = /* glsl */ `
uniform float uTime, uAmp;
varying vec3 vWorld;
varying vec3 vN;
varying float vCrest;
// 向きと波長の違う3つの波を重ねる
vec3 wave(vec2 p, vec2 dir, float len, float amp, float speed, inout vec3 dx, inout vec3 dz) {
  float k = 6.2831 / len;
  float f = k * (dot(dir, p) - speed * uTime);
  float a = amp * uAmp;
  dx += vec3(-dir.x * dir.x * a * k * sin(f), dir.x * a * k * cos(f), -dir.x * dir.y * a * k * sin(f));
  dz += vec3(-dir.x * dir.y * a * k * sin(f), dir.y * a * k * cos(f), -dir.y * dir.y * a * k * sin(f));
  return vec3(dir.x * a * cos(f) * 0.6, a * sin(f), dir.y * a * cos(f) * 0.6);
}
void main() {
  vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 dx = vec3(1.0, 0.0, 0.0);
  vec3 dz = vec3(0.0, 0.0, 1.0);
  vec3 d = vec3(0.0);
  d += wave(p.xz, normalize(vec2(1.0, 0.6)), 14.0, 0.45, 2.2, dx, dz);
  d += wave(p.xz, normalize(vec2(0.3, 1.0)), 8.0, 0.25, 1.8, dx, dz);
  d += wave(p.xz, normalize(vec2(-0.7, 0.8)), 4.5, 0.12, 1.4, dx, dz);
  p += d;
  vCrest = d.y;
  vN = normalize(cross(dz, dx));
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const OCEAN_FRAG = /* glsl */ `
uniform vec3 uDeep, uShallow, uSky, uSun;
uniform float uAmp;
varying vec3 vWorld;
varying vec3 vN;
varying float vCrest;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 col = mix(uDeep, uShallow, clamp(vCrest * 0.8 + 0.4, 0.0, 1.0));
  col = mix(col, uSky, fres * 0.85);
  vec3 l = normalize(vec3(-0.4, 0.5, -1.0));
  col += uSun * pow(max(dot(reflect(-l, n), v), 0.0), 90.0) * 0.9;
  // 波頭に白い泡
  col = mix(col, vec3(1.0), smoothstep(0.35, 0.7, vCrest / max(uAmp, 0.3)) * 0.55);
  // 遠くは空に溶ける
  float fog = smoothstep(30.0, 110.0, length(vWorld - cameraPosition));
  gl_FragColor = vec4(mix(col, uSky, fog), 1.0);
  #include <colorspace_fragment>
}`;

function Ocean() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: OCEAN_VERT,
        fragmentShader: OCEAN_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uAmp: { value: 1 },
          uDeep: { value: new THREE.Color("#0b3b5c") },
          uShallow: { value: new THREE.Color("#2f7f9a") },
          uSky: { value: new THREE.Color(SKY) },
          uSun: { value: new THREE.Color("#fff6e0") },
        },
      }),
    []
  );
  useFrame((state, dt) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    // 風が強いほど、波が高くなる
    mat.uniforms.uAmp.value = THREE.MathUtils.damp(mat.uniforms.uAmp.value, 0.4 + kazenamiState.wind / 12, 1.5, dt);
  });
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[240, 200, 260, 220]} />
    </mesh>
  );
}

/** 風車の羽1枚。付け根が太く、先へ向かって細くなる */
function bladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.12, 0);
  s.quadraticCurveTo(-0.32, 0.9, -0.14, 2.2);
  s.lineTo(-0.03, 5.2);
  s.lineTo(0.05, 5.2);
  s.quadraticCurveTo(0.14, 2, 0.12, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0.35, -0.025);
  return g;
}

const FARM: [number, number][] = [];
for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) FARM.push([c * 11 + (r % 2) * 5.5 + (r === 0 && c === 0 ? 2 : 0), -15 - r * 16]);

function Turbines() {
  const rotors = useRef<(THREE.Group | null)[]>([]);
  const angle = useRef(0);
  const speed = useRef(0);
  const blade = useMemo(bladeGeometry, []);
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f7f9fa", roughness: 0.45 }), []);
  const phases = useMemo(() => FARM.map((_, i) => (i * 1.37) % (Math.PI * 2)), []);

  useFrame((_, dt) => {
    // 出力に応じた回転数に、スクロールの勢いを少し足す
    const base = 0.25 + (power(kazenamiState.wind) / 12) * 1.6;
    const target = kazenamiState.wind >= 25 ? 0 : base + Math.min(Math.abs(scrollState.velocity) * 0.03, 2.5);
    speed.current = THREE.MathUtils.damp(speed.current, target, 1.2, dt);
    angle.current += speed.current * dt;
    rotors.current.forEach((r, i) => r && (r.rotation.z = angle.current + phases[i]));
  });

  return (
    <>
      {FARM.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh material={white} position-y={4.2}>
            <cylinderGeometry args={[0.12, 0.28, 10, 16]} />
          </mesh>
          <mesh position-y={-0.6}>
            <cylinderGeometry args={[0.45, 0.45, 1.2, 16]} />
            <meshStandardMaterial color="#f2c230" roughness={0.6} />
          </mesh>
          <mesh material={white} position={[0, 9.35, -0.3]}>
            <boxGeometry args={[0.6, 0.6, 1.6]} />
          </mesh>
          <group
            ref={(el) => {
              rotors.current[i] = el;
            }}
            position={[0, 9.35, 0.6]}
          >
            <mesh material={white} rotation-x={Math.PI / 2}>
              <coneGeometry args={[0.32, 0.7, 16]} />
            </mesh>
            {[0, 1, 2].map((b) => (
              <mesh key={b} geometry={blade} material={white} rotation-z={(b / 3) * Math.PI * 2} />
            ))}
          </group>
        </group>
      ))}
    </>
  );
}

const STREAKS = 90;

/** 風の流れを見せる細い線。風速に合わせて流れる速さが変わる */
function Wind() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const items = useMemo(
    () =>
      Array.from({ length: STREAKS }, () => ({
        p: new THREE.Vector3((Math.random() - 0.5) * 60, 1 + Math.random() * 14, -Math.random() * 60),
        s: 0.6 + Math.random() * 0.8,
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const v = kazenamiState.wind * 1.4 + Math.abs(scrollState.velocity) * 0.3;
    items.forEach((it, i) => {
      it.p.x += v * it.s * dt;
      if (it.p.x > 32) it.p.x = -32;
      dummy.position.copy(it.p);
      dummy.scale.set(1.5 + v * 0.12, 1, 1);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, STREAKS]} frustumCulled={false}>
      <planeGeometry args={[1, 0.025]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} />
    </instancedMesh>
  );
}

function Rig() {
  useFrame((state, dt) => {
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 1.5, 1.5, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, 4 + state.pointer.y * 0.8 + scrollState.progress * 3, 1.5, dt);
    cam.lookAt(0, 5 - scrollState.progress * 1.5, -30);
  });
  return null;
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 4, 16], fov: 45, far: 300 }}>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 40, 130]} />
      <hemisphereLight args={["#ffffff", "#7fb0c4", 1.4]} />
      <directionalLight position={[-10, 12, -20]} intensity={1.6} color="#fff4e2" />
      <directionalLight position={[10, 6, 10]} intensity={0.6} />
      <Rig />
      <Ocean />
      <Turbines />
      <Wind />
    </FixedCanvas>
  );
}
