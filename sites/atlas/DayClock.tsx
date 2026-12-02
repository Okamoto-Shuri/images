"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

// 30分ごとに48コマ。どのコマに何をしているかを塗り分ける
const KINDS = [
  { id: "sleep", label: "睡眠", color: "#34406b" },
  { id: "work", label: "仕事", color: "#8fb0ff" },
  { id: "move", label: "通勤", color: "#6fd3c1" },
  { id: "home", label: "家事・食事", color: "#e58f6f" },
  { id: "free", label: "自由", color: "#f5efe0" },
  { id: "learn", label: "学び", color: "#ffd166" },
] as const;
type Kind = (typeof KINDS)[number]["id"];

const byId = Object.fromEntries(KINDS.map((k) => [k.id, k])) as Record<Kind, (typeof KINDS)[number]>;

// よくある会社員の平日。時刻（時）で区切って塗る
function typicalDay(): Kind[] {
  const plan: [number, number, Kind][] = [
    [0, 6.5, "sleep"],
    [6.5, 7.5, "home"],
    [7.5, 8.5, "move"],
    [8.5, 17.5, "work"],
    [17.5, 18.5, "move"],
    [18.5, 20.5, "home"],
    [20.5, 23.5, "free"],
    [23.5, 24, "sleep"],
  ];
  return Array.from({ length: 48 }, (_, i) => plan.find(([a, b]) => i / 2 >= a && i / 2 < b)![2]);
}

// 修了までに必要な学習時間の目安（時間）
const NEED: Record<string, number> = { data: 260, ux: 215, biz: 170, ai: 130 };

const R = 150;
const r0 = 88;
// サーバーとブラウザで小数の末尾が食い違うとハイドレーションの警告が出るので、丸めておく
const round = (v: number) => Math.round(v * 100) / 100;
const polar = (a: number, rad: number) => [round(200 + Math.sin(a) * rad), round(200 - Math.cos(a) * rad)];

/** i 番目のコマの扇形 */
function slice(i: number) {
  const a0 = (i / 48) * Math.PI * 2;
  const a1 = ((i + 1) / 48) * Math.PI * 2;
  const [x0, y0] = polar(a0, R);
  const [x1, y1] = polar(a1, R);
  const [x2, y2] = polar(a1, r0);
  const [x3, y3] = polar(a0, r0);
  return `M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
}

type Course = { id: string; label: string };

// 24時間の円を塗って、学びに使える時間を見つける。塗った「学び」の時間から、各コースの修了までの期間を出す
export default function DayClock({ courses }: { courses: Course[] }) {
  const [day, setDay] = useState<Kind[]>(typicalDay);
  const [brush, setBrush] = useState<Kind>("learn");
  const painting = useRef(false);
  const svg = useRef<SVGSVGElement>(null);

  const paintAt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 400 - 200;
    const y = ((e.clientY - r.top) / r.height) * 400 - 200;
    const d = Math.hypot(x, y);
    if (d < r0 - 10 || d > R + 14) return;
    let a = Math.atan2(x, -y);
    if (a < 0) a += Math.PI * 2;
    const i = Math.floor((a / (Math.PI * 2)) * 48) % 48;
    setDay((prev) => (prev[i] === brush ? prev : prev.map((k, j) => (j === i ? brush : k))));
  };

  // おまかせ：通勤の時間と、自由時間の最初の30分を学びに
  const suggest = () => {
    setDay((prev) => {
      const next = prev.map((k) => (k === "move" ? "learn" : k === "learn" ? "free" : k));
      const f = next.indexOf("free");
      if (f >= 0) next[f] = "learn";
      return next;
    });
  };

  const hours = (k: Kind) => day.filter((x) => x === k).length / 2;
  const learnWeek = hours("learn") * 5;
  const sleep = hours("sleep");

  return (
    <section className="px-[7vw] py-[14vh]" data-dayclock>
      <p className="font-syne text-[13px] font-bold tracking-[0.3em] text-[#ffd166] uppercase">Your 24 hours</p>
      <h2 className="mt-4 text-[clamp(30px,4vw,56px)] leading-[1.35] font-bold">学ぶ時間は、つくるより、見つける。</h2>
      <p className="mt-4 max-w-[640px] leading-[1.9] opacity-80">
        円は、あなたの平日の24時間です。下の色を選んで、円をなぞって塗り替えてください。黄色の「学び」を塗ったぶんだけ、修了までの期間が縮みます。
      </p>

      <div className="mt-10 grid items-center gap-10 rounded-3xl border border-[#f5efe0]/12 bg-[#0c1633]/75 p-[clamp(20px,4vw,44px)] backdrop-blur-[10px] lg:grid-cols-[minmax(0,440px)_1fr]">
        <div>
          <svg
            ref={svg}
            viewBox="0 0 400 400"
            className="w-full cursor-crosshair touch-none select-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              painting.current = true;
              paintAt(e);
            }}
            onPointerMove={(e) => painting.current && paintAt(e)}
            onPointerUp={() => (painting.current = false)}
            role="img"
            aria-label="24時間の円グラフ。なぞると塗り替えられる"
          >
            {day.map((k, i) => (
              <motion.path key={i} d={slice(i)} animate={{ fill: byId[k].color }} transition={{ duration: 0.25 }} stroke="#0c1633" strokeWidth={1.2} />
            ))}
            {[0, 6, 12, 18].map((h) => {
              const [x, y] = polar((h / 24) * Math.PI * 2, R + 22);
              return (
                <text key={h} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="#f5efe0" fillOpacity={0.6} fontSize={13}>
                  {h}時
                </text>
              );
            })}
            <text x={200} y={185} textAnchor="middle" fill="#f5efe0" fillOpacity={0.6} fontSize={12}>
              1週間の学び
            </text>
            <text x={200} y={222} textAnchor="middle" fill="#ffd166" fontSize={38} fontWeight={700}>
              {learnWeek}
              <tspan fontSize={14}> 時間</tspan>
            </text>
          </svg>
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.id}
                onClick={() => setBrush(k.id)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] ${brush === k.id ? "border-[#ffd166] bg-[#f5efe0]/10" : "border-[#f5efe0]/15"}`}
                aria-pressed={brush === k.id}
              >
                <i className="size-2.5 rounded-full" style={{ background: k.color }} />
                {k.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-2">
            <button onClick={suggest} className="rounded-full bg-[#ffd166] px-5 py-2.5 text-[13px] font-bold text-[#0c1633]">
              おまかせで見つける
            </button>
            <button onClick={() => setDay(typicalDay())} className="rounded-full border border-[#f5efe0]/25 px-5 py-2.5 text-[13px]">
              元に戻す
            </button>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-[13px]">
            {(["sleep", "work", "free"] as Kind[]).map((k) => (
              <div key={k} className="rounded-xl bg-[#f5efe0]/6 p-3">
                <dt className="opacity-60">{byId[k].label}</dt>
                <dd className="font-syne text-[22px] font-bold">{hours(k)}h</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-2">
            {courses.map((c) => {
              const months = learnWeek ? Math.ceil(NEED[c.id] / (learnWeek * 4.3)) : null;
              return (
                <li key={c.id} className="flex items-baseline justify-between border-b border-[#f5efe0]/10 pb-2">
                  <span>{c.label}コース</span>
                  <span className="font-syne text-[20px] font-bold text-[#ffd166]">{months ? `${months}ヶ月で修了` : "—"}</span>
                </li>
              );
            })}
          </ul>
          <AnimatePresence mode="wait">
            <motion.p key={sleep < 6 ? "s" : learnWeek ? "l" : "z"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] leading-[1.8] opacity-80">
              {sleep < 6
                ? "睡眠が6時間を切っています。眠る時間を削って学ぶと、続きません。通勤や昼休みから探してみましょう。"
                : learnWeek
                  ? "講義は1本15分。通勤の片道でも1本見られます。平日のぶんだけで計算しているので、週末に進めればもっと早く終わります。"
                  : "まだ「学び」の時間がありません。黄色を選んで、円をなぞってみてください。"}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
