import * as THREE from "three";
import type { IngredientId } from "./state";

// ケーキの断面・側面・天面に貼るテクスチャを 2D Canvas で描く。
// 色（map）と凹凸（bumpMap）を同じ手順で 2 枚に描き分け、どれも上下左右につながる柄にする。

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx, b: Ctx, w: number, h: number, r: () => number) => void;

function canvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return cv;
}

function paint(w: number, h: number, seed: number, fn: Painter) {
  const a = canvas(w, h);
  const b = canvas(w, h);
  fn(a.getContext("2d")!, b.getContext("2d")!, w, h, rng(seed));
  const map = new THREE.CanvasTexture(a);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(b);
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  return { map, bump };
}

/** 端にかかる図形は反対側にも描いて、タイルの継ぎ目を消す */
function tiled(w: number, h: number, x: number, y: number, pad: number, draw: (x: number, y: number) => void) {
  for (const dx of [-w, 0, w])
    for (const dy of [-h, 0, h]) {
      const px = x + dx;
      const py = y + dy;
      if (px > -pad && px < w + pad && py > -pad && py < h + pad) draw(px, py);
    }
}

const gray = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, rot: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

/** 細かいざらつき。色と凹凸の両方にまく */
function grain(c: Ctx, b: Ctx, w: number, h: number, r: () => number, n: number, light: string, dark: string, amp = 0.12) {
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = 0.6 + r() * 1.6;
    const up = r() > 0.5;
    c.fillStyle = up ? light : dark;
    c.globalAlpha = r() * amp;
    c.fillRect(x, y, s, s);
    b.fillStyle = up ? "#fff" : "#000";
    b.globalAlpha = r() * amp;
    b.fillRect(x, y, s, s);
  }
  c.globalAlpha = b.globalAlpha = 1;
}

/** スポンジの断面。大小の気泡が穴になって見えるように、影と縁のハイライトを描く */
function crumb(base: string, deep: string, light: string, holes: number): Painter {
  return (c, b, w, h, r) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    b.fillStyle = gray(150);
    b.fillRect(0, 0, w, h);
    // ふんわりした色むら
    for (let i = 0; i < 60; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 30 + r() * 80;
      const col = r() > 0.5 ? light : deep;
      tiled(w, h, x, y, s, (px, py) => {
        const g = c.createRadialGradient(px, py, 0, px, py, s);
        g.addColorStop(0, col);
        g.addColorStop(1, "transparent");
        c.globalAlpha = 0.12;
        c.fillStyle = g;
        c.fillRect(px - s, py - s, s * 2, s * 2);
      });
    }
    c.globalAlpha = 1;
    grain(c, b, w, h, r, 6000, light, deep, 0.18);
    for (let i = 0; i < holes; i++) {
      const x = r() * w;
      const y = r() * h;
      const big = r() < 0.05;
      const rx = big ? 4 + r() * 5 : 1.1 + r() * r() * 4;
      const ry = rx * (0.5 + r() * 0.45);
      const rot = (r() - 0.5) * 0.9;
      const a = 0.35 + r() * 0.4;
      tiled(w, h, x, y, rx * 2, (px, py) => {
        // 穴の下縁に光、内側に影（上から照らされた凹み）
        c.globalAlpha = 0.25;
        ellipse(c, px, py + ry * 0.3, rx * 1.05, ry, rot, light);
        c.globalAlpha = a;
        ellipse(c, px, py - ry * 0.1, rx, ry, rot, deep);
        c.globalAlpha = 1;
        ellipse(b, px, py, rx, ry, rot, gray(big ? 60 : 95));
      });
    }
  };
}

/** スポンジの外側。焼き色の上に、ナイフで薄く塗ったクリームが残っている（セミネイキッド） */
function crust(base: string, bake: string, cream: string): Painter {
  return (c, b, w, h, r) => {
    crumb(base, bake, "#fff3cf", 1400)(c, b, w, h, r);
    // 横向きのへらの跡。薄く途切れ途切れにクリームが乗る
    for (let i = 0; i < 28; i++) {
      const x = r() * w;
      const y = r() * h;
      const len = 80 + r() * 220;
      const th = 3 + r() * 9;
      const a = 0.12 + r() * 0.25;
      const rot = (r() - 0.5) * 0.03;
      tiled(w, h, x, y, len, (px, py) => {
        const g = c.createLinearGradient(px, 0, px + len, 0);
        g.addColorStop(0, "transparent");
        g.addColorStop(0.3, cream);
        g.addColorStop(0.7, cream);
        g.addColorStop(1, "transparent");
        c.globalAlpha = a;
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(px + len / 2, py, len / 2, th / 2, rot, 0, Math.PI * 2);
        c.fill();
      });
    }
    c.globalAlpha = 1;
  };
}

/** なめらかなクリーム。dir が "h" なら横向きのへら跡、"swirl" なら中心から回したパレットナイフの跡 */
function smooth(base: string, shade: string, dir: "h" | "swirl", specks?: { colors: string[]; n: number; size: number }): Painter {
  return (c, b, w, h, r) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    b.fillStyle = gray(128);
    b.fillRect(0, 0, w, h);
    c.lineCap = b.lineCap = "round";
    if (dir === "h") {
      for (let i = 0; i < 90; i++) {
        const y = r() * h;
        const x = r() * w;
        const len = 80 + r() * 300;
        const lw = 2 + r() * 14;
        const v = r() > 0.5;
        const a = 0.08 + r() * 0.12;
        const d1 = (r() - 0.5) * 6;
        const d2 = (r() - 0.5) * 6;
        tiled(w, h, x, y, len, (px, py) => {
          c.strokeStyle = v ? "#ffffff" : shade;
          c.globalAlpha = a;
          c.lineWidth = lw;
          c.beginPath();
          c.moveTo(px, py);
          c.bezierCurveTo(px + len * 0.3, py + d1, px + len * 0.7, py + d2, px + len, py);
          c.stroke();
          b.strokeStyle = v ? gray(200) : gray(70);
          b.globalAlpha = 0.25;
          b.lineWidth = lw * 0.6;
          b.stroke(new Path2D(`M${px} ${py} L${px + len} ${py}`));
        });
      }
    } else {
      const cx = w / 2;
      const cy = h / 2;
      for (let i = 0; i < 70; i++) {
        const rad = r() * w * 0.52;
        const a0 = r() * Math.PI * 2;
        const span = 0.6 + r() * 2.2;
        const lw = 3 + r() * 16;
        const v = r() > 0.45;
        c.strokeStyle = v ? "#ffffff" : shade;
        c.globalAlpha = 0.08 + r() * 0.14;
        c.lineWidth = lw;
        c.beginPath();
        c.arc(cx, cy, rad, a0, a0 + span);
        c.stroke();
        b.strokeStyle = v ? gray(210) : gray(55);
        b.globalAlpha = 0.35;
        b.lineWidth = lw * 0.5;
        b.beginPath();
        b.arc(cx, cy, rad, a0, a0 + span);
        b.stroke();
      }
    }
    c.globalAlpha = b.globalAlpha = 1;
    grain(c, b, w, h, r, 3000, "#ffffff", shade, 0.06);
    if (specks) {
      for (let i = 0; i < specks.n; i++) {
        const x = r() * w;
        const y = r() * h;
        const s = specks.size * (0.4 + r());
        const col = specks.colors[Math.floor(r() * specks.colors.length)];
        const rot = r() * Math.PI;
        tiled(w, h, x, y, s * 2, (px, py) => {
          ellipse(c, px, py, s, s * (0.4 + r() * 0.6), rot, col);
          ellipse(b, px, py, s, s * 0.7, rot, gray(220));
        });
      }
    }
  };
}

/** 半割りのいちごを縦に切った断面。外側の赤から芯の白へ、放射状の筋が入る */
export function drawBerryCut(c: Ctx, x: number, y: number, rx: number, ry: number, seed: number) {
  const r = rng(seed);
  c.save();
  c.translate(x, y);
  const g = c.createRadialGradient(0, ry * 0.15, 0, 0, 0, Math.max(rx, ry));
  g.addColorStop(0, "#ffe6e0");
  g.addColorStop(0.2, "#fbb0b3");
  g.addColorStop(0.45, "#f15a6d");
  g.addColorStop(0.8, "#d71c39");
  g.addColorStop(1, "#9e0d24");
  c.fillStyle = g;
  // 縦に切った実は、肩が丸く先がすぼまったしずく形。向きは seed で左右に変える
  const dir = seed % 2 ? 1 : -1;
  c.scale(dir, 1);
  c.beginPath();
  c.moveTo(rx, 0);
  c.bezierCurveTo(rx * 0.6, -ry * 0.75, -rx * 0.35, -ry * 1.12, -rx * 0.85, -ry * 0.6);
  c.bezierCurveTo(-rx * 1.12, -ry * 0.25, -rx * 1.12, ry * 0.25, -rx * 0.85, ry * 0.6);
  c.bezierCurveTo(-rx * 0.35, ry * 1.12, rx * 0.6, ry * 0.75, rx, 0);
  c.fill();
  c.clip();
  // 芯から外へ伸びる維管束の筋
  c.strokeStyle = "rgba(255,225,225,0.3)";
  c.lineWidth = Math.max(1, rx * 0.035);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + r() * 0.2;
    c.beginPath();
    c.moveTo(Math.cos(a) * rx * 0.22, Math.sin(a) * ry * 0.22);
    c.quadraticCurveTo(Math.cos(a + 0.1) * rx * 0.55, Math.sin(a + 0.1) * ry * 0.55, Math.cos(a) * rx * 0.8, Math.sin(a) * ry * 0.8);
    c.stroke();
  }
  // 芯の白い部分
  ellipse(c, 0, 0, rx * 0.13, ry * 0.36, 0, "rgba(255,240,236,0.8)");
  // 外周の種
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2;
    ellipse(c, Math.cos(a) * rx * 0.93, Math.sin(a) * ry * 0.93, rx * 0.04, rx * 0.025, a, "#f0c865");
  }
  c.restore();
}

/** いちごの層の断面・側面。クリームの中に、半割りのいちごが並ぶ */
const berryBand: Painter = (c, b, w, h, r) => {
  smooth("#fff8ee", "#eadfcf", "h")(c, b, w, h, r);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const rx = (w / n) * (0.4 + r() * 0.08);
    const ry = h * (0.41 + r() * 0.05);
    const x = ((i + 0.5) / n) * w + (r() - 0.5) * 40;
    const y = h * 0.5 + (r() - 0.5) * h * 0.1;
    // いちごから染みた果汁
    tiled(w, h, x, y, rx * 2, (px, py) => {
      const g = c.createRadialGradient(px, py, rx * 0.7, px, py, rx * 1.35);
      g.addColorStop(0, "rgba(226,80,100,0.35)");
      g.addColorStop(1, "rgba(226,80,100,0)");
      c.fillStyle = g;
      c.fillRect(px - rx * 1.5, py - ry * 2, rx * 3, ry * 4);
      drawBerryCut(c, px, py, rx, ry, i + 1);
      ellipse(b, px, py, rx, ry, 0, gray(150));
      ellipse(b, px, py, rx * 0.2, ry * 0.4, 0, gray(170));
    });
  }
};

/** いちごの層の天面。半割りのいちごを切り口を下にして敷き詰めたところ */
const berryTop: Painter = (c, b, w, h, r) => {
  smooth("#fff8ee", "#eadfcf", "swirl")(c, b, w, h, r);
  for (let i = 0; i < 22; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = 26 + r() * 10;
    const rot = r() * Math.PI * 2;
    tiled(w, h, x, y, s * 2, (px, py) => {
      c.save();
      c.translate(px, py);
      c.rotate(rot);
      const g = c.createRadialGradient(-s * 0.3, -s * 0.3, 0, 0, 0, s * 1.2);
      g.addColorStop(0, "#f2566a");
      g.addColorStop(0.7, "#cf1834");
      g.addColorStop(1, "#8f0c20");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, s * 1.1);
      c.bezierCurveTo(s * 1.1, s * 0.4, s * 0.9, -s * 0.9, 0, -s * 0.8);
      c.bezierCurveTo(-s * 0.9, -s * 0.9, -s * 1.1, s * 0.4, 0, s * 1.1);
      c.fill();
      for (let k = 0; k < 16; k++) ellipse(c, (r() - 0.5) * s * 1.3, (r() - 0.5) * s * 1.5, 1.6, 1, r() * 3, "#f3cf6a");
      c.restore();
      ellipse(b, px, py, s, s, 0, gray(210));
    });
  }
};

/** ガナッシュ。つややかな面に、ナイフの跡のような流れ模様 */
const ganache: Painter = (c, b, w, h, r) => {
  smooth("#4a2718", "#2a140b", "h")(c, b, w, h, r);
  for (let i = 0; i < 40; i++) {
    const y = r() * h;
    c.strokeStyle = r() > 0.5 ? "rgba(120,70,45,0.25)" : "rgba(20,8,4,0.3)";
    c.lineWidth = 1 + r() * 4;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * (1 + Math.floor(r() * 2)) + i) * 5);
    c.stroke();
  }
};

/** カシスジャム。濃い赤紫に、小さな種と果皮 */
const jamPaint: Painter = (c, b, w, h, r) => {
  smooth("#6e1438", "#3d0820", "h")(c, b, w, h, r);
  for (let i = 0; i < 260; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = 1 + r() * 2.2;
    tiled(w, h, x, y, 6, (px, py) => {
      ellipse(c, px, py, s, s * 0.7, r() * 3, r() > 0.3 ? "#2a0414" : "#a8285a");
      ellipse(b, px, py, s, s * 0.7, 0, gray(210));
    });
  }
};

type Faces = { side: ReturnType<typeof paint>; cut: ReturnType<typeof paint>; top: ReturnType<typeof paint> };

/** 材料ごとに、側面・断面・天面の 3 種類 */
export function makeTextures(): Record<IngredientId, Faces> {
  const cache = new Map<Painter, ReturnType<typeof paint>>();
  let seed = 1;
  const p = (fn: Painter, w = 512, h = 512) => {
    if (!cache.has(fn)) cache.set(fn, paint(w, h, seed++, fn));
    return cache.get(fn)!;
  };
  const spongeCut = crumb("#f6d892", "#c3924a", "#fff3c8", 2300);
  const spongeSide = crust("#eec57a", "#b98141", "#fff8ec");
  const matchaCut = crumb("#a2bd66", "#5a7a30", "#cfe0a0", 2300);
  const matchaSide = crust("#95ae5c", "#556b2a", "#fff8ec");
  const creamSide = smooth("#fffaf1", "#ebdfcc", "h");
  const creamTop = smooth("#fffaf1", "#ebdfcc", "swirl");
  const custard = smooth("#f6d36b", "#d9a93c", "h", { colors: ["#2b1a10", "#3d2616"], n: 380, size: 0.9 });
  const custardTop = smooth("#f6d36b", "#d9a93c", "swirl", { colors: ["#2b1a10"], n: 380, size: 0.9 });
  const pist = smooth("#c7d78f", "#94a95b", "h", { colors: ["#6d8f2f", "#4f7322", "#8c5a6a", "#a8c566"], n: 240, size: 3.2 });
  const pistTop = smooth("#c7d78f", "#94a95b", "swirl", { colors: ["#6d8f2f", "#4f7322", "#8c5a6a"], n: 240, size: 3.2 });
  const ganacheTop: Painter = (c, b, w, h, r) => smooth("#4a2718", "#2a140b", "swirl")(c, b, w, h, r);
  return {
    sponge: { side: p(spongeSide, 512, 256), cut: p(spongeCut), top: p(spongeCut) },
    matcha: { side: p(matchaSide, 512, 256), cut: p(matchaCut), top: p(matchaCut) },
    cream: { side: p(creamSide), cut: p(creamSide), top: p(creamTop) },
    berry: { side: p(berryBand, 1024, 128), cut: p(berryBand, 1024, 128), top: p(berryTop) },
    choco: { side: p(ganache), cut: p(ganache), top: p(ganacheTop) },
    custard: { side: p(custard), cut: p(custard), top: p(custardTop) },
    jam: { side: p(jamPaint), cut: p(jamPaint), top: p(jamPaint) },
    pistachio: { side: p(pist), cut: p(pist), top: p(pistTop) },
  };
}

/** ミントの葉脈 */
export function mintTexture() {
  return paint(256, 256, 77, (c, b, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "#3f7a2c");
    g.addColorStop(0.5, "#6fae44");
    g.addColorStop(1, "#4d8a33");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    b.fillStyle = gray(128);
    b.fillRect(0, 0, w, h);
    // UV の u が葉の長さ方向、v が幅方向
    for (const [ctx, col, lw] of [
      [c, "rgba(200,235,160,0.8)", 3],
      [b, gray(40), 5],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.lineWidth = lw * 0.55;
      for (let i = 1; i < 8; i++) {
        const x = (i / 8) * w * 0.95;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x, h / 2);
          ctx.quadraticCurveTo(x + 22, h / 2 + s * 40, x + 40, h / 2 + s * 110);
          ctx.stroke();
        }
      }
    }
  });
}

/** 半割りいちごの切り口（UV は 0〜1 で輪郭全体） */
export function berryFaceTexture() {
  return paint(256, 320, 91, (c, b, w, h) => {
    c.fillStyle = "#b8132c";
    c.fillRect(0, 0, w, h);
    b.fillStyle = gray(128);
    b.fillRect(0, 0, w, h);
    drawBerryCut(c, w / 2, h * 0.55, w * 0.5, h * 0.52, 5);
  });
}
