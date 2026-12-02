// 椅子の部材を作る。単位はメートル、原点は床の中心、+z が座る人の正面。
// 寸法は実際のダイニングチェア（座面高 44cm、全高 80cm）に合わせている。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 木目 1 枚が覆う長さ（m） */
const TILE = 0.32;

type End = { kind: "flat"; chamfer?: number } | { kind: "dome"; len: number };

type SweepOpts = {
  /** t（0〜1）での断面 [side 方向の幅, それと直交する方向の厚み, 角の半径] */
  section: (t: number) => [number, number, number];
  /** 断面の「幅」を向ける方向。曲線の接線と直交するように補正して使う */
  side: THREE.Vector3;
  steps?: number;
  ends?: [End, End];
};

const CORNER_SEGS = 4;

/** 角丸長方形の断面を曲線に沿って押し出す。脚・貫・笠木など、ほとんどの木部をこれで作る */
function sweep(curve: THREE.Curve<THREE.Vector3>, { section, side, steps = 48, ends = [{ kind: "flat" }, { kind: "flat" }] }: SweepOpts) {
  const length = curve.getLength();
  // 端の丸みを出すため、両端の近くだけ細かく刻む
  const ts = new Set<number>();
  for (let i = 0; i <= steps; i++) ts.add(i / steps);
  ends.forEach((e, k) => {
    const span = e.kind === "dome" ? e.len : (e.chamfer ?? 0);
    if (!span) return;
    for (let i = 1; i <= 8; i++) {
      const d = (span * i) / 8 / length;
      ts.add(k === 0 ? d : 1 - d);
    }
  });
  const tList = [...ts].sort((a, b) => a - b);

  const endScale = (s: number, e: End) => {
    if (e.kind === "dome") {
      if (s >= e.len) return 1;
      const u = 1 - s / e.len;
      return Math.max(0.02, Math.sqrt(1 - u * u));
    }
    const c = e.chamfer ?? 0;
    if (!c || s >= c) return 1;
    return 0.86 + 0.14 * Math.sqrt(s / c);
  };

  const ringN = 4 * (CORNER_SEGS + 1);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();

  tList.forEach((t) => {
    curve.getPointAt(t, P);
    curve.getTangentAt(t, T);
    X.copy(side).addScaledVector(T, -side.dot(T)).normalize();
    Y.crossVectors(T, X);
    const s = t * length;
    const k = Math.min(endScale(s, ends[0]), endScale(length - s, ends[1]));
    const [a, b, r0] = section(t);
    const hx = (a / 2) * k;
    const hy = (b / 2) * k;
    const r = Math.min(r0 * k, hx, hy);
    let around = 0;
    let prev: [number, number] | null = null;
    for (let c = 0; c < 4; c++) {
      const sx = c === 0 || c === 3 ? 1 : -1;
      const sy = c < 2 ? 1 : -1;
      const a0 = (c * Math.PI) / 2;
      for (let j = 0; j <= CORNER_SEGS; j++) {
        const ang = a0 + (j / CORNER_SEGS) * (Math.PI / 2);
        const px = sx * (hx - r) + Math.cos(ang) * r;
        const py = sy * (hy - r) + Math.sin(ang) * r;
        if (prev) around += Math.hypot(px - prev[0], py - prev[1]);
        prev = [px, py];
        pos.push(P.x + X.x * px + Y.x * py, P.y + X.y * px + Y.y * py, P.z + X.z * px + Y.z * py);
        uv.push(around / TILE + 0.37, s / TILE);
      }
    }
  });

  for (let i = 0; i < tList.length - 1; i++) {
    for (let j = 0; j < ringN; j++) {
      const a = i * ringN + j;
      const b = i * ringN + ((j + 1) % ringN);
      const c = a + ringN;
      const d = b + ringN;
      idx.push(a, c, b, b, c, d);
    }
  }
  // 両端のふた
  for (const [ring, flip] of [
    [0, true],
    [tList.length - 1, false],
  ] as const) {
    const center = new THREE.Vector3();
    for (let j = 0; j < ringN; j++) center.add(new THREE.Vector3().fromArray(pos, (ring * ringN + j) * 3));
    center.divideScalar(ringN);
    const ci = pos.length / 3;
    pos.push(center.x, center.y, center.z);
    uv.push(0.5, 0.5);
    for (let j = 0; j < ringN; j++) {
      const a = ring * ringN + j;
      const b = ring * ringN + ((j + 1) % ringN);
      if (flip) idx.push(ci, a, b);
      else idx.push(ci, b, a);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 曲線上で高さ y の点。脚に貫や幕板を差す位置を求めるのに使う */
function atY(curve: THREE.Curve<THREE.Vector3>, y: number) {
  const pts = curve.getSpacedPoints(200);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if ((a.y - y) * (b.y - y) <= 0) return a.clone().lerp(b, (y - a.y) / (b.y - a.y || 1));
  }
  return pts[pts.length - 1].clone();
}

const line = (a: THREE.Vector3, b: THREE.Vector3) => new THREE.LineCurve3(a, b);
const UP = new THREE.Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mirror = (p: THREE.Vector3) => v(-p.x, p.y, p.z);

/** 轆轤で挽いた貫。中央がふくらんだ紡錘形 */
const turned = (r0: number, r1: number) => (t: number): [number, number, number] => {
  const r = r0 + (r1 - r0) * Math.sin(Math.PI * t) ** 0.8;
  return [r * 2, r * 2, r];
};

/**
 * 張り込みの座面。平面は前が広い台形の角丸で、上面はわずかに盛り上がる。
 * 輪郭を中心に向かって縮めた輪を重ねて、縁の丸みと中央のふくらみを作る
 */
function cushion() {
  const FW = 0.225; // 前の半幅
  const BW = 0.198; // 後ろの半幅
  const ZF = 0.222;
  const ZB = -0.172;
  const R = 0.04;
  const shape = new THREE.Shape();
  const corners: [number, number][] = [
    [FW, ZF],
    [-FW, ZF],
    [-BW, ZB],
    [BW, ZB],
  ];
  // 角ごとに、前後の辺の方向へ R だけ戻った点を結び、角を二次曲線で丸める
  const toward = (a: [number, number], b: [number, number], d: number): [number, number] => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [a[0] + ((b[0] - a[0]) / l) * d, a[1] + ((b[1] - a[1]) / l) * d];
  };
  corners.forEach((c, i) => {
    const prev = corners[(i + 3) % 4];
    const next = corners[(i + 1) % 4];
    const p0 = toward(c, prev, R);
    const p1 = toward(c, next, R);
    if (i === 0) shape.moveTo(p0[0], p0[1]);
    else shape.lineTo(p0[0], p0[1]);
    shape.quadraticCurveTo(c[0], c[1], p1[0], p1[1]);
  });
  shape.closePath();
  const N = 160;
  const outline = shape.getSpacedPoints(N).slice(0, N);
  const cx = 0;
  const cz = (ZF + ZB) / 2;

  const Y0 = 0.398;
  // [中心からの縮尺, 高さ]。下面 → 側面 → 上の縁 → 上面の中央へ
  const profile: [number, number][] = [
    [0.02, 0],
    [0.5, 0],
    [0.9, 0],
    [0.965, 0.002],
    [0.99, 0.008],
    [1, 0.018],
    [1, 0.034],
    [0.997, 0.042],
    [0.99, 0.048],
    [0.975, 0.0525],
    [0.95, 0.0555],
    [0.9, 0.0585],
    [0.8, 0.0615],
    [0.62, 0.0645],
    [0.4, 0.0665],
    [0.18, 0.0675],
    [0.02, 0.068],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  profile.forEach(([s, h]) => {
    outline.forEach((p) => {
      const x = cx + (p.x - cx) * s;
      const z = cz + (p.y - cz) * s;
      // 前側の方がよく座られて、ほんの少し沈んでいる
      const sag = h > 0.05 ? 0.0025 * Math.max(0, (z - cz) / (ZF - cz)) * s : 0;
      pos.push(x, Y0 + h - sag, z);
      uv.push(x * 38, (z + h) * 38);
    });
  });
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * N + j;
      const b = i * N + ((j + 1) % N);
      idx.push(a, a + N, b, b, a + N, b + N);
    }
  }
  // 下面と上面の中心を 1 点で閉じる
  const last = profile.length - 1;
  for (const [ring, h, flip] of [
    [0, profile[0][1], false],
    [last, profile[last][1], true],
  ] as const) {
    const ci = pos.length / 3;
    pos.push(cx, Y0 + h, cz);
    uv.push(cx * 38, (cz + h) * 38);
    for (let j = 0; j < N; j++) {
      const a = ring * N + j;
      const b = ring * N + ((j + 1) % N);
      if (flip) idx.push(ci, b, a);
      else idx.push(ci, a, b);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  body.setIndex(idx);
  body.computeVertexNormals();

  // 上の縁に沿わせた玉縁（パイピング）
  const pipePts = outline.map((p) => v(cx + (p.x - cx) * 1.003, Y0 + 0.041, cz + (p.y - cz) * 1.003));
  const pipe = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pipePts, true), 240, 0.0042, 10, true);
  const pipeUv = pipe.getAttribute("uv");
  for (let i = 0; i < pipeUv.count; i++) pipeUv.setXY(i, pipeUv.getX(i) * 60, pipeUv.getY(i) * 1.2);
  return mergeGeometries([body, pipe])!;
}

export type Material = "wood" | "fabric" | "felt";

export type Piece = {
  geo: THREE.BufferGeometry;
  mat: Material;
  /** 部材の中心。ジオメトリはこの点を原点に移してある */
  center: [number, number, number];
  /** 組み上がる前の位置のずれ */
  from: [number, number, number];
  delay: number;
};

export function buildChair(): Piece[] {
  const pieces: Piece[] = [];
  const add = (geo: THREE.BufferGeometry, mat: Material, from: [number, number, number], delay: number) => {
    geo.computeBoundingBox();
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z);
    pieces.push({ geo, mat, center: c.toArray() as [number, number, number], from, delay });
  };

  // ── 脚 ──
  // 前脚は外へわずかに開き、下に向かって細くなる。角は大きく面を取る
  const frontLeg = (sx: number) => line(v(sx * 0.226, 0, 0.212), v(sx * 0.206, 0.4, 0.19));
  const legSection = (t: number): [number, number, number] => {
    const w = 0.026 + 0.009 * t;
    return [w, w, w * 0.36];
  };
  // 後ろ脚は座の高さで前へふくらみ、そのまま背柱として後ろへ反りながら立ち上がる
  const backLeg = (sx: number) =>
    new THREE.CatmullRomCurve3(
      [v(sx * 0.2, 0, -0.245), v(sx * 0.19, 0.2, -0.212), v(sx * 0.183, 0.4, -0.198), v(sx * 0.178, 0.58, -0.222), v(sx * 0.172, 0.8, -0.28)],
      false,
      "centripetal"
    );
  const backSection = (t: number): [number, number, number] => {
    // 座の高さ（t≒0.5）でいちばん太く、上下へ向かって細る
    const w = 0.025 + 0.011 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7;
    return [w * 0.92, w, w * 0.36];
  };
  const FELT_H = 0.004;
  for (const sx of [-1, 1]) {
    const fl = frontLeg(sx);
    add(sweep(fl, { section: legSection, side: v(1, 0, 0), steps: 24, ends: [{ kind: "flat", chamfer: 0.004 }, { kind: "flat" }] }), "wood", [sx * 0.5, -0.35, 0.45], 0);
    const bl = backLeg(sx);
    add(sweep(bl, { section: backSection, side: v(1, 0, 0), steps: 80, ends: [{ kind: "flat", chamfer: 0.004 }, { kind: "dome", len: 0.014 }] }), "wood", [sx * 0.55, -0.2, -0.45], 0.05);
    // 床を傷つけないフェルト
    for (const [p, d, f] of [
      [fl.getPointAt(0), 0.012, [sx * 0.5, -0.35, 0.45]],
      [bl.getPointAt(0), 0.011, [sx * 0.55, -0.2, -0.45]],
    ] as const) {
      const g = new THREE.CylinderGeometry(d, d, FELT_H, 24).translate(p.x, FELT_H / 2 - 0.001, p.z);
      add(g, "felt", [f[0], f[1] - 0.01, f[2]], sx < 0 ? 0 : 0.05);
    }
  }
  const fl = frontLeg(1);
  const bl = backLeg(1);

  // ── 貫 ──
  // ほぞが脚の中でぶつからないよう、前・横・後ろで高さをずらす
  const sideY = 0.155;
  for (const sx of [-1, 1]) {
    const a = atY(fl, sideY);
    const b = atY(bl, sideY);
    if (sx < 0) {
      a.x *= -1;
      b.x *= -1;
    }
    add(sweep(line(a, b), { section: turned(0.0085, 0.0118), side: UP, steps: 24 }), "wood", [sx * 0.75, 0, 0], 0.2 + (sx < 0 ? 0 : 0.03));
  }
  {
    const a = atY(fl, 0.205);
    add(sweep(line(mirror(a), a), { section: turned(0.0078, 0.011), side: UP, steps: 24 }), "wood", [0, -0.1, 0.75], 0.25);
    const b = atY(bl, 0.185);
    add(sweep(line(mirror(b), b), { section: turned(0.0078, 0.011), side: UP, steps: 24 }), "wood", [0, -0.1, -0.75], 0.28);
  }

  // ── 座枠 ──
  // 幕板の上端は脚の上端（座の高さ 40cm）にそろえる
  const apronY = 0.369;
  const apron = (): [number, number, number] => [0.062, 0.021, 0.005];
  const fA = atY(fl, apronY);
  const bA = atY(bl, apronY);
  add(sweep(line(mirror(fA), fA), { section: apron, side: UP, steps: 2 }), "wood", [0, 0.5, 0.6], 0.4);
  add(sweep(line(mirror(bA), bA), { section: apron, side: UP, steps: 2 }), "wood", [0, 0.5, -0.6], 0.43);
  for (const sx of [-1, 1]) {
    const a = sx < 0 ? mirror(fA) : fA;
    const b = sx < 0 ? mirror(bA) : bA;
    add(sweep(line(a, b), { section: apron, side: UP, steps: 2 }), "wood", [sx * 0.7, 0.45, 0], 0.45 + (sx < 0 ? 0 : 0.03));
  }

  // ── 座面 ──
  add(cushion(), "fabric", [0, 0.95, 0.35], 0.6);

  // ── 背 ──
  // 笠木は背中の丸みに沿って後ろへ弧を描き、中央ほど幅が広い
  const crestY = 0.735;
  const cL = mirror(atY(bl, crestY));
  const cR = atY(bl, crestY);
  const crest = new THREE.QuadraticBezierCurve3(cL, v(0, crestY + 0.004, cR.z - 0.085), cR);
  const rake = new THREE.Vector3(0, 1, -0.3).normalize();
  const crestSection = (t: number): [number, number, number] => {
    const h = 0.042 + 0.03 * Math.sin(Math.PI * t) ** 1.4;
    return [h, 0.021, 0.0095];
  };
  // 背棒は下を座枠の後ろの幕板に、上を笠木に差す。上に向かって細る
  const spindleBottom = (x: number) => v(x, apronY + 0.028, bA.z + 0.001);
  for (let i = 0; i < 5; i++) {
    const t = 0.2 + i * 0.15;
    const top = crest.getPointAt(t).addScaledVector(rake, -crestSection(t)[0] * 0.3);
    const bottom = spindleBottom(top.x * 0.78);
    add(
      sweep(line(bottom, top), {
        section: (u) => {
          const r = 0.0082 - 0.0024 * u + 0.0006 * Math.sin(Math.PI * u);
          return [r * 2, r * 2, r];
        },
        side: v(1, 0, 0),
        steps: 16,
      }),
      "wood",
      [(i - 2) * 0.28, 0.7, -0.55],
      0.76 + i * 0.022
    );
  }
  add(sweep(crest, { section: crestSection, side: rake, steps: 60 }), "wood", [0, 0.9, -0.65], 0.88);

  return pieces;
}

/** 木目。白地に、年輪の筋・導管の細かな刻み・色むらを描き、色はマテリアルの color で乗せる */
export function grainTexture() {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f6f1ea";
  g.fillRect(0, 0, S, S);
  // 幅のある色むら（板目の濃淡）
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * S;
    const w = 20 + Math.random() * 90;
    const grd = g.createLinearGradient(x - w, 0, x + w, 0);
    const a = 0.03 + Math.random() * 0.06;
    grd.addColorStop(0, "rgba(120,80,45,0)");
    grd.addColorStop(0.5, `rgba(120,80,45,${a})`);
    grd.addColorStop(1, "rgba(120,80,45,0)");
    g.fillStyle = grd;
    g.fillRect(x - w, 0, w * 2, S);
  }
  // 年輪。上下でつながるよう、周期を画像の高さの約数にする
  for (let i = 0; i < 150; i++) {
    const x0 = Math.random() * S;
    const amp = 1 + Math.random() * 6;
    const cycles = 1 + Math.floor(Math.random() * 3);
    const ph = Math.random() * Math.PI * 2;
    const late = Math.random() < 0.35;
    g.strokeStyle = `rgba(80,50,28,${late ? 0.16 + Math.random() * 0.14 : 0.04 + Math.random() * 0.08})`;
    g.lineWidth = late ? 1.2 + Math.random() * 2.2 : 0.5 + Math.random();
    g.beginPath();
    for (let y = 0; y <= S; y += 4) {
      const x = x0 + Math.sin((y / S) * Math.PI * 2 * cycles + ph) * amp + Math.sin((y / S) * Math.PI * 2 * 5 + i) * 0.8;
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // 導管の細かな刻み
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    g.fillStyle = `rgba(70,45,25,${0.05 + Math.random() * 0.12})`;
    g.fillRect(x, y, 0.8, 3 + Math.random() * 7);
  }
  // 縁で継ぎ目が出ないよう、左右を少しだけ重ねる
  g.drawImage(c, 0, 0, 24, S, S - 24, 0, 24, S);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 張地の織り目。平織りの凹凸を明暗で描き、色と凹凸の両方に使う */
export function weaveTexture() {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const cell = 8;
  g.fillStyle = "#d8d8d8";
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const warp = ((x + y) / cell) % 2 === 0;
      const grd = warp ? g.createLinearGradient(x, 0, x + cell, 0) : g.createLinearGradient(0, y, 0, y + cell);
      const base = 225 + Math.random() * 25;
      grd.addColorStop(0, `rgb(${base - 70},${base - 70},${base - 70})`);
      grd.addColorStop(0.5, `rgb(${base},${base},${base})`);
      grd.addColorStop(1, `rgb(${base - 70},${base - 70},${base - 70})`);
      g.fillStyle = grd;
      g.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

