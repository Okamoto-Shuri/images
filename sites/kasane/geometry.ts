import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "./textures";

// ケーキと飾りのジオメトリ。角度 θ は XZ 平面で (cosθ, -sinθ) の向き（-π/2 がカメラ側）。

/**
 * 扇形に切ったケーキの 1 層。側面・切り口・上下面をグループ 0・1・2 に分け、材質を変えられるようにする。
 * UV はすべてワールド単位（側面は弧の長さと高さ、切り口は半径と高さ、上下面は x と z）。
 * radius(θ, t) で外周の形を決める（t は層の中での高さ 0〜1）。
 */
export function wedge(a0: number, a1: number, h: number, radius: (a: number, t: number) => number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const g = new THREE.BufferGeometry();
  const na = Math.max(4, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 200));
  const ny = 8;
  const ns = 10;
  const R0 = 1.3;
  // u 方向と v 方向の格子を張る。法線は du × dv の向きになる
  const grid = (nu: number, nv: number, f: (i: number, j: number) => [number, number, number, number, number], group: number) => {
    const start = idx.length;
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const [x, y, z, u, v] = f(i / nu, j / nv);
        pos.push(x, y, z);
        uv.push(u, v);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    g.addGroup(start, idx.length - start, group);
  };
  const at = (a: number, s: number, t: number): [number, number, number] => {
    const r = radius(a, t) * s;
    return [Math.cos(a) * r, t * h, -Math.sin(a) * r];
  };
  // 側面
  grid(na, ny, (u, v) => {
    const a = a0 + (a1 - a0) * u;
    return [...at(a, 1, v), a * R0, v * h];
  }, 0);
  // 切り口（始点側と終点側で向きを揃える）
  grid(ns, ny, (u, v) => [...at(a0, u, v), u * R0, v * h], 1);
  grid(ny, ns, (u, v) => [...at(a1, v, u), v * R0, u * h], 1);
  // 天面と底面
  grid(ns, na, (u, v) => {
    const p = at(a0 + (a1 - a0) * v, u, 1);
    return [...p, p[0], p[2]];
  }, 2);
  grid(na, ns, (u, v) => {
    const p = at(a0 + (a1 - a0) * u, v, 0);
    return [...p, p[0], p[2]];
  }, 2);
  g.setIndex(idx);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 頂点ごとに色を付ける（t は高さ 0〜1） */
function paintVertices(g: THREE.BufferGeometry, color: (t: number, p: THREE.Vector3) => THREE.Color) {
  const p = g.attributes.position;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    color((v.y - min.y) / (max.y - min.y || 1), v).toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

// いちご: 高さ H、最大半径 W。y=0 が先端、y=H がへた
export const BERRY_H = 0.3;
const BERRY_W = 0.125;

function berryRadius(t: number) {
  const k = 0.58;
  if (t < k) return BERRY_W * Math.pow(Math.sin((t / k) * (Math.PI / 2)), 0.8);
  return BERRY_W * Math.pow(1 - Math.pow((t - k) / (1 - k), 2.6), 0.5);
}
// 少しいびつな、角ばった断面
const lumps = (a: number, t: number) => 1 + (0.045 * Math.sin(3 * a + 1.3) + 0.025 * Math.sin(5 * a + 0.4)) * Math.sin(Math.PI * Math.min(1, t * 1.2));

/** 丸ごとのいちご（実・種・へたの 3 つ） */
export function strawberry() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push(new THREE.Vector2(berryRadius(t), t * BERRY_H));
  }
  const body = new THREE.LatheGeometry(pts, 56);
  const p = body.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x);
    const s = lumps(a, v.y / BERRY_H);
    p.setXYZ(i, v.x * s, v.y, v.z * s);
  }
  body.computeVertexNormals();
  const deep = new THREE.Color("#b30f2c");
  const red = new THREE.Color("#e0203e");
  const pale = new THREE.Color("#f6c7a8");
  paintVertices(body, (t) => deep.clone().lerp(red, smoothstep(0, 0.45, t)).lerp(pale, smoothstep(0.84, 0.99, t)));

  // 種: 表面の少しくぼんだところに、黄色い粒を並べる
  const r = rng(12);
  const seeds: THREE.BufferGeometry[] = [];
  const n = 110;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const t = 0.05 + 0.78 * ((i + 0.5) / n);
    const a = i * 2.39996 + (r() - 0.5) * 0.2;
    const rad = berryRadius(t) * lumps(a, t) * 0.99;
    const pos = new THREE.Vector3(Math.cos(a) * rad, t * BERRY_H, Math.sin(a) * rad);
    // 輪郭の接線に沿って、種を縦長に寝かせる
    const dr = (berryRadius(t + 0.01) - berryRadius(t - 0.01)) / 0.02;
    const tangent = new THREE.Vector3(Math.cos(a) * dr, BERRY_H, Math.sin(a) * dr).normalize();
    q.setFromUnitVectors(up, tangent);
    const s = new THREE.SphereGeometry(0.0055, 6, 4);
    s.applyMatrix4(m.compose(pos, q, new THREE.Vector3(1, 1.7, 0.8)));
    seeds.push(s);
  }
  const seedGeo = mergeGeometries(seeds)!;
  const gold = new THREE.Color("#f2cf62");
  const green = new THREE.Color("#b5b34a");
  paintVertices(seedGeo, (t) => gold.clone().lerp(green, t * 0.6));

  // へた: 反り返ったがく片と、短い軸
  const parts: THREE.BufferGeometry[] = [];
  const nSep = 8;
  for (let i = 0; i < nSep; i++) {
    const len = 0.1 + r() * 0.035;
    const wid = 0.022 + r() * 0.008;
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(len * 0.25, wid, len * 0.7, wid * 0.8, len, 0);
    sh.bezierCurveTo(len * 0.7, -wid * 0.8, len * 0.25, -wid, 0, 0);
    const leaf = new THREE.ShapeGeometry(sh, 10);
    leaf.rotateX(-Math.PI / 2);
    const lp = leaf.attributes.position;
    const droop = 4 + r() * 3;
    for (let k = 0; k < lp.count; k++) {
      const x = lp.getX(k);
      const z = lp.getZ(k);
      // 根元は少し立ち上がり、先は肩に沿って垂れる。葉の中央を谷折りに
      lp.setY(k, 0.012 - x * x * droop + Math.abs(z) * 0.35);
    }
    leaf.computeVertexNormals();
    leaf.rotateY((i / nSep) * Math.PI * 2 + (r() - 0.5) * 0.4);
    parts.push(leaf);
  }
  const stem = new THREE.CylinderGeometry(0.008, 0.012, 0.07, 8);
  stem.translate(0, 0.04, 0);
  stem.rotateZ(0.25);
  parts.push(stem.toNonIndexed());
  const calyx = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  calyx.translate(0, BERRY_H - 0.012, 0);
  const c0 = new THREE.Color("#3f6b25");
  const c1 = new THREE.Color("#7fae45");
  paintVertices(calyx, (t, p) => c1.clone().lerp(c0, Math.min(1, Math.hypot(p.x, p.z) / 0.12)));
  return { body, seeds: seedGeo, calyx };
}

/** 縦に半分に切ったいちご。切り口は -x を向く */
export function halfStrawberry() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push(new THREE.Vector2(berryRadius(t), t * BERRY_H));
  }
  const shell = new THREE.LatheGeometry(pts, 28, 0, Math.PI);
  const deep = new THREE.Color("#b30f2c");
  const red = new THREE.Color("#e0203e");
  paintVertices(shell, (t) => deep.clone().lerp(red, smoothstep(0, 0.5, t)));
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  for (let i = 1; i <= 40; i++) sh.lineTo(berryRadius(i / 40), (i / 40) * BERRY_H);
  for (let i = 39; i >= 0; i--) sh.lineTo(-berryRadius(i / 40), (i / 40) * BERRY_H);
  const face = new THREE.ShapeGeometry(sh, 1);
  const fp = face.attributes.position;
  const fuv = face.attributes.uv;
  for (let i = 0; i < fp.count; i++) fuv.setXY(i, fp.getX(i) / (2 * BERRY_W) + 0.5, fp.getY(i) / BERRY_H);
  face.rotateY(-Math.PI / 2);
  return { shell, face };
}

/** 星口金で絞ったクリーム。回しながら絞ったねじれた筋が入る */
export function rosette() {
  const prof = new THREE.SplineCurve([
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.125, 0.0),
    new THREE.Vector2(0.14, 0.035),
    new THREE.Vector2(0.125, 0.075),
    new THREE.Vector2(0.09, 0.11),
    new THREE.Vector2(0.075, 0.13),
    new THREE.Vector2(0.06, 0.165),
    new THREE.Vector2(0.03, 0.2),
    new THREE.Vector2(0.008, 0.225),
    new THREE.Vector2(0.0, 0.23),
  ]).getPoints(60);
  const g = new THREE.LatheGeometry(prof, 96);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x);
    const ridge = 0.5 + 0.5 * Math.cos(8 * a + v.y * 38);
    // 絞り終わりの先端は、筋が細くなってつんと立つ
    const k = (0.84 + 0.26 * Math.pow(ridge, 1.6)) * (1 - 0.1 * smoothstep(0.17, 0.23, v.y));
    p.setXYZ(i, v.x * k, v.y + 0.012 * Math.sin(a * 2 + 0.7) * smoothstep(0.05, 0.2, v.y), v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** ミントの葉。ふちがぎざぎざで、中央の葉脈で少し谷折りになる */
export function mintLeaf(len = 0.16) {
  const n = 24;
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  const width = (t: number) => {
    const base = 0.42 * len * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.9);
    const saw = ((t * 9) % 1) * 0.12;
    return base * (0.92 + saw);
  };
  for (let i = 1; i <= n; i++) sh.lineTo((i / n) * len, width(i / n));
  for (let i = n - 1; i >= 1; i--) sh.lineTo((i / n) * len, -width(i / n));
  sh.lineTo(0, 0);
  const g = new THREE.ShapeGeometry(sh, 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    uv.setXY(i, x / len, y / (0.84 * len) + 0.5);
    // 谷折りと、先端がそり返るカーブ
    p.setZ(i, Math.abs(y) * 0.55 - Math.pow(x / len, 2) * len * 0.35);
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** 陶器の皿。縁が少し立ち上がる */
export function plate(R: number) {
  const pts = [
    [0, -0.05],
    [R * 0.9, -0.05],
    [R * 1.02, -0.035],
    [R + 0.42, 0.025],
    [R + 0.55, 0.075],
    [R + 0.58, 0.08],
    [R + 0.6, 0.07],
    [R + 0.57, 0.05],
    [R + 0.4, 0.0],
    [R * 1.02, -0.005],
    [R * 0.8, 0.0],
    [0, 0.0],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(80), 128);
  g.computeVertexNormals();
  return g;
}

/** 切り分けたときにこぼれたスポンジのくず */
export function crumbs(count: number, seed: number) {
  const r = rng(seed);
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.7 + r() * 0.6), p.getY(k) * (0.6 + r() * 0.5), p.getZ(k) * (0.7 + r() * 0.6));
    const s = 0.012 + r() * r() * 0.035;
    const a = -Math.PI / 2 + (r() - 0.5) * 1.3;
    const d = 1.36 + r() * 0.34;
    g.scale(s, s, s);
    g.rotateY(r() * 6);
    g.translate(Math.cos(a) * d, s * 0.5, -Math.sin(a) * d);
    list.push(g.index ? g.toNonIndexed() : g);
  }
  const m = mergeGeometries(list)!;
  m.computeVertexNormals();
  return m;
}
