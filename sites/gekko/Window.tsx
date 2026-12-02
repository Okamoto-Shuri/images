"use client";

import { canvasDpr } from "@/lib/device";
import { useMemo } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { scrollState } from "@/lib/scroll";
import { gekkoState } from "./state";

// 車窓の景色。夜空・遠くの山・中景（丘か街）・水面・手前の電柱を、1枚のシェーダーで描く。
// uDist（進んだ距離）が層ごとに違う速さで効くので、奥ほどゆっくり流れる

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
uniform float uTime, uDist, uAspect;
uniform vec4 uTheme; // x: 街, y: 山, z: 水, w: 夜明け
varying vec2 vUv;

float hash(float n) { return fract(sin(n) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
float fbm(float x) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(x); x *= 2.1; a *= 0.5; } return v; }

vec3 sky(vec2 uv) {
  vec3 night = mix(vec3(0.015, 0.02, 0.06), vec3(0.05, 0.07, 0.17), uv.y);
  vec3 dawn = mix(vec3(1.0, 0.56, 0.32), vec3(0.28, 0.38, 0.68), smoothstep(0.25, 1.0, uv.y));
  vec3 c = mix(night, dawn, uTheme.w);
  float star = step(0.9965, hash2(floor(uv * vec2(260.0 * uAspect, 260.0)))) * (1.0 - uTheme.w) * smoothstep(0.3, 0.7, uv.y);
  c += star * (0.6 + 0.4 * sin(uTime * 3.0 + uv.x * 50.0));
  // 月（夜明けには沈む）と、朝日
  vec2 mp = vec2(0.78, 0.8 - uTheme.w * 0.6);
  float md = length((uv - mp) * vec2(uAspect, 1.0));
  c += (smoothstep(0.055, 0.05, md) * vec3(1.0, 0.95, 0.82) + exp(-md * 10.0) * vec3(0.25, 0.25, 0.3)) * (1.0 - uTheme.w);
  vec2 sp = vec2(0.3, 0.3 + uTheme.w * 0.1);
  float sd = length((uv - sp) * vec2(uAspect, 1.0));
  c += (smoothstep(0.08, 0.075, sd) * vec3(1.0, 0.85, 0.6) + exp(-sd * 5.0) * vec3(1.0, 0.5, 0.25) * 0.6) * uTheme.w;
  return c;
}

void main() {
  vec2 uv = vUv;
  vec3 col = sky(uv);
  float dawn = uTheme.w;

  // 遠くの山並み。山のテーマでは富士山の形が時々あらわれる
  float x1 = uv.x * uAspect + uDist * 0.015;
  float fuji = max(0.0, 0.3 - abs(mod(x1, 7.0) - 3.5) * 0.22) * uTheme.y;
  float hFar = 0.3 + fbm(x1 * 1.3) * (0.08 + uTheme.y * 0.12) + fuji;
  vec3 farC = mix(vec3(0.05, 0.07, 0.15), vec3(0.45, 0.4, 0.55), dawn);
  // 富士山の頂の雪
  farC = mix(farC, vec3(0.5, 0.55, 0.7) * (0.6 + dawn), step(hFar - 0.035, uv.y) * step(0.12, fuji));
  col = mix(col, farC, step(uv.y, hFar) * 0.95);

  // 中景：丘と、街のテーマではビル
  float x2 = uv.x * uAspect + uDist * 0.05;
  float hill = 0.2 + fbm(x2 * 2.0 + 10.0) * 0.08;
  float bx = floor(x2 * 9.0);
  float bld = 0.16 + hash(bx) * 0.22 * step(0.25, hash(bx + 7.0));
  float hMid = mix(hill, max(hill * 0.8, bld), uTheme.x);
  vec3 midC = mix(vec3(0.025, 0.035, 0.08), vec3(0.25, 0.22, 0.32), dawn);
  float inMid = step(uv.y, hMid);
  col = mix(col, midC, inMid);
  // 窓の明かり
  vec2 win = vec2(x2 * 9.0 * 5.0, uv.y * 70.0);
  float lit = step(0.72, hash2(floor(win))) * step(0.2, fract(win.x)) * step(0.3, fract(win.y));
  col += vec3(1.0, 0.78, 0.4) * lit * inMid * uTheme.x * step(uv.y, bld - 0.01) * (1.0 - dawn * 0.8) * 0.9;

  // 水面：下の方を水にして、空と月を映す
  float waterLine = 0.2;
  if (uTheme.z > 0.01 && uv.y < waterLine) {
    float ripple = sin(uv.y * 220.0 - uTime * 2.0 + sin(uv.x * 30.0 + uDist * 0.2) * 2.0) * 0.004;
    vec3 refl = sky(vec2(uv.x + ripple, waterLine * 2.0 - uv.y + 0.25));
    vec3 water = mix(vec3(0.01, 0.02, 0.05), refl * 0.75, 0.8);
    col = mix(col, water, uTheme.z);
  }

  // 手前：電柱と電線。いちばん速く流れる
  float x3 = uv.x * uAspect + uDist * 0.6;
  float pole = step(0.975, fract(x3 * 0.35)) * step(uv.y, 0.9);
  float sag = pow(fract(x3 * 0.35) - 0.5, 2.0) * 0.25;
  float wire = smoothstep(0.004, 0.0, abs(uv.y - (0.8 + sag))) + smoothstep(0.004, 0.0, abs(uv.y - (0.74 + sag)));
  vec3 nearC = mix(vec3(0.0), vec3(0.08, 0.06, 0.08), dawn);
  col = mix(col, nearC, max(pole, wire * 0.7));
  // 線路脇の地面
  col = mix(col, nearC, step(uv.y, 0.06 + noise(x3 * 3.0) * 0.02));

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function View() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        depthTest: false,
        uniforms: { uTime: { value: 0 }, uDist: { value: 0 }, uAspect: { value: 1.5 }, uTheme: { value: new THREE.Vector4(1, 0, 0, 0) } },
      }),
    [],
  );
  useFrame((state, dt) => {
    // スクロールしている間は速く、止まるとゆっくり流れる
    const v = Math.min(60, Math.abs(scrollState.velocity));
    gekkoState.speed = THREE.MathUtils.damp(gekkoState.speed, 1.5 + v * 1.4, 3, dt);
    mat.uniforms.uDist.value += dt * gekkoState.speed;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uAspect.value = state.size.width / state.size.height;
    const t = gekkoState.theme;
    (mat.uniforms.uTheme.value as THREE.Vector4).lerp(new THREE.Vector4(t[0], t[1], t[2], t[3]), 1 - Math.exp(-dt * 3));
  });
  return (
    <mesh material={mat} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

export default function Window() {
  return (
    <Canvas dpr={canvasDpr(2)} gl={{ antialias: false }}>
      <View />
    </Canvas>
  );
}
