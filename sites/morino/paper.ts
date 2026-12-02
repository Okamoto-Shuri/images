import * as THREE from "three";

// 切り絵の部品。はさみで切ったように、輪郭をこまかく刻んで少しだけ揺らす

export function rnd(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

type Pt = [number, number];

/** 折れ線を細かく分けて、輪郭にはさみの揺れを足す */
function snip(pts: Pt[], r: () => number, amp = 0.012, step = 0.08): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / step));
    const nx = -(by - ay) / (len || 1);
    const ny = (bx - ax) / (len || 1);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const j = (r() - 0.5) * 2 * amp;
      out.push([ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j]);
    }
  }
  return out;
}

export function shape(pts: Pt[], seed = 1, holes: Pt[][] = []) {
  const r = rnd(seed);
  const s = new THREE.Shape(snip(pts, r).map(([x, y]) => new THREE.Vector2(x, y)));
  holes.forEach((h) => s.holes.push(new THREE.Path(snip(h, r, 0.006, 0.05).map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
}

export const circle = (cx: number, cy: number, rad: number, n = 28): Pt[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rad, cy + Math.sin((i / n) * Math.PI * 2) * rad]);
export const rect = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** 横に連なる山。幅 w、峰の数 n、高さ h */
export function hills(w: number, n: number, h: number, seed: number): Pt[] {
  const r = rnd(seed);
  const pts: Pt[] = [[-w / 2, 0]];
  for (let i = 0; i <= n * 2; i++) {
    const x = -w / 2 + (i / (n * 2)) * w;
    pts.push([x, i % 2 ? h * (0.7 + r() * 0.3) : h * (0.25 + r() * 0.2)]);
  }
  pts.push([w / 2, 0]);
  return pts;
}

/** もみの木（三角を3段重ねる） */
export function pine(cx: number, w: number, h: number): Pt[] {
  const t = h * 0.12;
  return [
    [cx - t * 0.4, 0],
    [cx - t * 0.4, t],
    [cx - w / 2, t],
    [cx - w * 0.2, h * 0.42],
    [cx - w * 0.38, h * 0.42],
    [cx - w * 0.12, h * 0.72],
    [cx - w * 0.26, h * 0.72],
    [cx, h],
    [cx + w * 0.26, h * 0.72],
    [cx + w * 0.12, h * 0.72],
    [cx + w * 0.38, h * 0.42],
    [cx + w * 0.2, h * 0.42],
    [cx + w / 2, t],
    [cx + t * 0.4, t],
    [cx + t * 0.4, 0],
  ];
}

export function waves(w: number, h: number, n: number, phase = 0): Pt[] {
  const pts: Pt[] = [[-w / 2, 0]];
  for (let i = 0; i <= 60; i++) {
    const x = -w / 2 + (i / 60) * w;
    pts.push([x, h + Math.sin((i / 60) * Math.PI * 2 * n + phase) * h * 0.35]);
  }
  pts.push([w / 2, 0]);
  return pts;
}

export function house(x: number, w: number, h: number, roof: number): { outline: Pt[]; holes: Pt[][] } {
  return {
    outline: [
      [x, 0],
      [x + w, 0],
      [x + w, h],
      [x + w / 2, h + roof],
      [x, h],
    ],
    holes: [rect(x + w * 0.18, h * 0.5, w * 0.24, h * 0.24), rect(x + w * 0.58, h * 0.5, w * 0.24, h * 0.24), rect(x + w * 0.38, 0.02, w * 0.24, h * 0.34)],
  };
}

export const FOX: Pt[] = [
  [-0.42, 0],
  [-0.3, 0.02],
  [-0.28, 0.2],
  [-0.12, 0.26],
  [0.12, 0.24],
  [0.2, 0.3],
  [0.22, 0.46],
  [0.26, 0.56],
  [0.3, 0.46],
  [0.36, 0.52],
  [0.36, 0.4],
  [0.46, 0.34],
  [0.34, 0.28],
  [0.3, 0.16],
  [0.26, 0],
  [0.18, 0],
  [0.16, 0.12],
  [-0.16, 0.12],
  [-0.2, 0],
  [-0.3, 0.1],
  [-0.46, 0.18],
  [-0.62, 0.34],
  [-0.58, 0.2],
];

/** 紙の繊維の模様。すべての紙の素材の map に使う */
export function paperTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 256);
  const r = rnd(7);
  for (let i = 0; i < 1400; i++) {
    g.strokeStyle = `rgba(120,100,70,${0.03 + r() * 0.05})`;
    g.lineWidth = 0.6 + r();
    const x = r() * 256;
    const y = r() * 256;
    const a = r() * Math.PI;
    const l = 3 + r() * 10;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
