import { aeroState } from "./state";

// ケータイの画面（240 × 320）。モードごとに描き分け、毎フレーム CanvasTexture を更新する

const W = 240;
const H = 320;
const ICONS = [
  { l: "メール", c: ["#ff8ac2", "#ff4f9a"], g: "✉" },
  { l: "ウェブ", c: ["#7fd6ff", "#2f8fe0"], g: "◎" },
  { l: "カメラ", c: ["#c2f07a", "#5bbf2a"], g: "◉" },
  { l: "着メロ", c: ["#ffd36b", "#ff9a1f"], g: "♪" },
  { l: "待受", c: ["#b9a4ff", "#7a5ce0"], g: "☆" },
  { l: "ゲーム", c: ["#ff9b8a", "#f0503a"], g: "◆" },
  { l: "地図", c: ["#8ff0d8", "#1fb89a"], g: "▲" },
  { l: "電話帳", c: ["#ffe3a1", "#e8b43c"], g: "☎" },
  { l: "設定", c: ["#d7e1ec", "#8a9bb0"], g: "⚙" },
];

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function status(g: CanvasRenderingContext2D, font: string, dark = false) {
  g.fillStyle = dark ? "rgba(255,255,255,0.9)" : "#1c4a6e";
  for (let i = 0; i < 4; i++) g.fillRect(8 + i * 5, 14 - i * 3, 3, 4 + i * 3);
  g.font = `bold 12px ${font}`;
  g.textAlign = "center";
  const d = new Date();
  g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, W / 2, 16);
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 1.5;
  g.strokeRect(W - 30, 7, 20, 10);
  g.fillRect(W - 28, 9, 14, 6);
  g.fillRect(W - 10, 10, 2, 4);
}

export function drawScreen(g: CanvasRenderingContext2D, t: number, font: string) {
  const s = aeroState;
  const age = t - s.modeAt;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#bff0ff");
  sky.addColorStop(0.6, "#e9fbff");
  sky.addColorStop(1, "#ffffff");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  if (s.open < 0.6) {
    // 閉じているあいだは、画面を消しておく
    g.fillStyle = "#0b1a24";
    g.fillRect(0, 0, W, H);
    return;
  }

  if (s.mode === "boot") {
    const k = Math.min(1, age / 1.2);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) {
      const y = H - ((t * 40 + i * 60) % (H + 40));
      g.fillStyle = "rgba(90,200,240,0.25)";
      g.beginPath();
      g.arc(30 + ((i * 53) % 190), y, 6 + (i % 3) * 4, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = k;
    const lg = g.createLinearGradient(0, 130, 0, 170);
    lg.addColorStop(0, "#35c2ff");
    lg.addColorStop(1, "#0a6fc2");
    g.fillStyle = lg;
    g.font = `900 34px ${font}`;
    g.textAlign = "center";
    g.fillText("SORAIRO", W / 2, 160 + (1 - k) * 20);
    g.font = `bold 13px ${font}`;
    g.fillStyle = "#3a7aa8";
    g.fillText("そらいろモバイル", W / 2, 186);
    g.globalAlpha = 1;
    if (age > 2.2) {
      s.mode = "menu";
      s.modeAt = t;
    }
    return;
  }

  status(g, font);

  if (s.mode === "menu") {
    ICONS.forEach((ic, i) => {
      const x = 18 + (i % 3) * 72;
      const y = 40 + Math.floor(i / 3) * 86;
      const pop = Math.min(1, Math.max(0, (age - i * 0.06) / 0.3));
      g.save();
      g.translate(x + 30, y + 30);
      g.scale(pop, pop);
      const gr = g.createLinearGradient(0, -30, 0, 30);
      gr.addColorStop(0, ic.c[0]);
      gr.addColorStop(1, ic.c[1]);
      g.fillStyle = gr;
      round(g, -28, -28, 56, 56, 14);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.45)";
      round(g, -24, -25, 48, 22, 11);
      g.fill();
      g.fillStyle = "#fff";
      g.font = `bold 24px ${font}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(ic.g, 0, 3);
      g.restore();
      g.fillStyle = "#1c4a6e";
      g.font = `bold 11px ${font}`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.fillText(ic.l, x + 30, y + 74);
    });
    return;
  }

  // デコメール
  g.fillStyle = "#ff5aa0";
  g.fillRect(0, 24, W, 26);
  g.fillStyle = "#fff";
  g.font = `bold 13px ${font}`;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(s.mode === "sent" ? "送信しました ♪" : "✉ デコメール作成", 10, 37);
  g.fillStyle = "#1c4a6e";
  g.font = `bold 12px ${font}`;
  g.fillText(`To: ${s.to || "—"}`, 10, 66);
  g.strokeStyle = "rgba(28,74,110,0.2)";
  g.beginPath();
  g.moveTo(10, 78);
  g.lineTo(W - 10, 78);
  g.stroke();

  // 本文を折り返して描く
  g.fillStyle = "#123";
  g.font = `bold 17px ${font}`;
  g.textBaseline = "top";
  let line = "";
  let y = 90;
  for (const ch of s.text) {
    if (g.measureText(line + ch).width > W - 24) {
      g.fillText(line, 12, y);
      line = ch;
      y += 24;
    } else line += ch;
  }
  g.fillText(line, 12, y);

  // スタンプはきらきらと明滅させる
  s.stickers.forEach((st, i) => {
    const tw = 0.85 + Math.sin(t * 4 + i * 1.7) * 0.15;
    g.save();
    g.translate(st.x, st.y);
    g.rotate(Math.sin(t * 2 + i) * 0.2);
    g.scale(tw * st.s, tw * st.s);
    g.font = `bold 30px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = ["#ff4f9a", "#ffb400", "#2fa8ff", "#7a5ce0", "#3bc46a"][i % 5];
    g.fillText(st.c, 0, 0);
    g.restore();
  });

  if (s.mode === "sent") {
    const k = Math.min(1, age / 0.6);
    g.fillStyle = `rgba(255,255,255,${0.75 * k})`;
    g.fillRect(0, 50, W, H - 50);
    g.fillStyle = "#ff4f9a";
    g.font = `900 22px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("送信完了 ♡", W / 2, 190 - (1 - k) * 20);
  }
}

export const SCREEN = { W, H };
