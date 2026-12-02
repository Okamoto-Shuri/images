// 手ぬぐいの柄を 2D Canvas で描く。布（Scene）のテクスチャと、選択肢の見本の両方に使う

export type PatternKey = "asanoha" | "seigaiha" | "shippo" | "ichimatsu" | "yagasuri" | "mizutama";

export const PATTERNS: { key: PatternKey; name: string; meaning: string }[] = [
  { key: "asanoha", name: "麻の葉", meaning: "まっすぐ育つ麻にちなみ、子の成長を願う柄" },
  { key: "seigaiha", name: "青海波", meaning: "どこまでも続く穏やかな波に、平和な暮らしを重ねた柄" },
  { key: "shippo", name: "七宝", meaning: "円がつながり続ける形に、円満と縁を願う柄" },
  { key: "ichimatsu", name: "市松", meaning: "途切れずに続く石畳。繁栄が広がっていく柄" },
  { key: "yagasuri", name: "矢絣", meaning: "放った矢は戻らない。門出や嫁入りに贈られた柄" },
  { key: "mizutama", name: "水玉", meaning: "雨粒を散らした、夏らしい軽やかな柄" },
];

export const DYES = [
  { key: "#1f3a6b", name: "藍" },
  { key: "#b8323a", name: "紅" },
  { key: "#5f7d3a", name: "抹茶" },
  { key: "#2a2a2a", name: "墨" },
  { key: "#5b3f7a", name: "江戸紫" },
  { key: "#d9952b", name: "山吹" },
];

export const GROUNDS = [
  { key: "#f3eee2", name: "生成り" },
  { key: "#fbfbf8", name: "白" },
  { key: "#e9dcc4", name: "砂" },
];

export type Design = { pattern: PatternKey; dye: string; ground: string; bleed: boolean; name: string; reverse: boolean };

function drawPattern(g: CanvasRenderingContext2D, w: number, h: number, key: PatternKey, s: number) {
  g.lineCap = "round";
  g.lineJoin = "round";
  if (key === "asanoha") {
    // 正三角形の格子。各三角形の重心から3つの頂点へ線を引くと、麻の葉になる
    const th = (s * Math.sqrt(3)) / 2;
    g.lineWidth = s * 0.045;
    for (let row = -1; row < h / th + 1; row++) {
      for (let col = -1; col < w / s + 2; col++) {
        const ox = col * s + (row % 2 ? s / 2 : 0);
        const oy = row * th;
        const tris: [number, number][][] = [
          [
            [ox, oy],
            [ox + s, oy],
            [ox + s / 2, oy + th],
          ],
          [
            [ox + s / 2, oy + th],
            [ox + s, oy],
            [ox + s * 1.5, oy + th],
          ],
        ];
        tris.forEach((t) => {
          const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
          const cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
          g.beginPath();
          g.moveTo(t[0][0], t[0][1]);
          g.lineTo(t[1][0], t[1][1]);
          g.lineTo(t[2][0], t[2][1]);
          g.closePath();
          t.forEach(([x, y]) => {
            g.moveTo(cx, cy);
            g.lineTo(x, y);
          });
          g.stroke();
        });
      }
    }
  } else if (key === "seigaiha") {
    // 扇形の同心円を、半分ずつずらして重ねる。上の段から描き、下の段の扇で上の段を覆い隠していく
    const r = s * 0.9;
    g.lineWidth = r * 0.07;
    for (let row = -1; row <= Math.ceil(h / (r * 0.5)) + 1; row++) {
      for (let col = -1; col < w / (r * 2) + 1; col++) {
        const cx = col * r * 2 + (row % 2 ? r : 0);
        const cy = row * r * 0.5;
        for (let k = 0; k < 4; k++) {
          const rr = r * (1 - k * 0.24);
          g.beginPath();
          g.arc(cx, cy, rr, Math.PI, 0);
          if (k === 0) {
            g.save();
            g.globalCompositeOperation = "destination-out";
            g.fill();
            g.restore();
          }
          g.stroke();
        }
      }
    }
  } else if (key === "shippo") {
    const r = s * 0.5;
    g.lineWidth = s * 0.045;
    for (let y = -1; y < h / r + 1; y++)
      for (let x = -1; x < w / r + 1; x++) {
        g.beginPath();
        g.arc(x * r, y * r, r * 0.7071 * 1.0, 0, Math.PI * 2);
        if ((x + y) % 2 === 0) g.stroke();
      }
  } else if (key === "ichimatsu") {
    const c = s * 0.55;
    for (let y = 0; y < h / c + 1; y++) for (let x = 0; x < w / c + 1; x++) if ((x + y) % 2 === 0) g.fillRect(x * c, y * c, c, c);
  } else if (key === "yagasuri") {
    // 矢羽根を縦に並べ、列ごとに向きを変える
    const cw = s * 0.7;
    const ch = s * 0.9;
    for (let col = 0; col < w / cw + 1; col++) {
      for (let row = -1; row < h / ch + 1; row++) {
        const x = col * cw;
        const y = row * ch + (col % 2 ? ch / 2 : 0);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + cw / 2, y + ch * 0.35);
        g.lineTo(x + cw, y);
        g.lineTo(x + cw, y + ch * 0.55);
        g.lineTo(x + cw / 2, y + ch * 0.9);
        g.lineTo(x, y + ch * 0.55);
        g.closePath();
        if (col % 2 === 0) g.fill();
        else {
          g.lineWidth = s * 0.05;
          g.stroke();
        }
      }
    }
  } else {
    const c = s * 0.6;
    for (let y = 0; y < h / c + 1; y++)
      for (let x = 0; x < w / c + 1; x++) {
        g.beginPath();
        g.arc(x * c + (y % 2 ? c / 2 : 0), y * c, c * 0.18, 0, Math.PI * 2);
        g.fill();
      }
  }
}

/** 手ぬぐい1枚ぶんの絵。w×h の Canvas に描く */
export function paint(canvas: HTMLCanvasElement, d: Design, scale = 1) {
  const g = canvas.getContext("2d")!;
  const w = canvas.width;
  const h = canvas.height;
  const ink = d.reverse ? d.ground : d.dye;
  const ground = d.reverse ? d.dye : d.ground;
  g.globalCompositeOperation = "source-over";
  g.filter = "none";
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);

  // 柄は別の Canvas に描いてから重ねる（注染のにじみをかけるため）
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const lg = layer.getContext("2d")!;
  lg.fillStyle = ink;
  lg.strokeStyle = ink;
  drawPattern(lg, w, h, d.pattern, 96 * scale);
  if (d.bleed) {
    g.filter = `blur(${1.6 * scale}px)`;
    g.globalAlpha = 0.9;
  }
  g.drawImage(layer, 0, 0);
  g.filter = "none";
  g.globalAlpha = 1;

  // 注染は染料が布に染みこむので、濃さにむらが出る
  if (d.bleed) {
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = (40 + Math.random() * 140) * scale;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, `${ground}33`);
      grd.addColorStop(1, `${ground}00`);
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  // 織り目
  g.globalAlpha = 0.07;
  g.fillStyle = "#000";
  for (let y = 0; y < h; y += 3 * scale) g.fillRect(0, y, w, scale);
  for (let x = 0; x < w; x += 3 * scale) g.fillRect(x, 0, scale, h);
  g.globalAlpha = 1;

  // 名入れ：右下に朱の落款を押す
  if (d.name.trim()) {
    const size = 120 * scale;
    const x = w - size - 60 * scale;
    const y = h - size - 90 * scale;
    g.fillStyle = "#c23b2e";
    g.fillRect(x, y, size, size);
    g.fillStyle = "#fff6ec";
    const chars = [...d.name.trim()].slice(0, 4);
    const fs = chars.length <= 1 ? size * 0.7 : chars.length <= 2 ? size * 0.42 : size * 0.36;
    g.font = `800 ${fs}px 'Hiragino Mincho ProN', 'Yu Mincho', serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    // 2文字までは縦に1列、3〜4文字は右の列から縦に2列
    if (chars.length <= 2) chars.forEach((c, i) => g.fillText(c, x + size / 2, y + size / 2 + (i - (chars.length - 1) / 2) * fs * 1.02));
    else
      chars.forEach((c, i) => {
        const colX = i < 2 ? x + size * 0.72 : x + size * 0.28;
        g.fillText(c, colX, y + size * 0.3 + (i % 2) * size * 0.42);
      });
  }
}
