"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { fadeUp } from "@/lib/anim";
import { neonState, resetNeonState } from "./state";
import Arcade from "./Arcade";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const GAMES = [
  { title: "HYPER DRIFT", genre: "レース", year: "2025", color: "#ff00aa", desc: "ネオンの高速道路を300km/hで駆け抜けるアーケードレーサー。" },
  { title: "PIXEL RONIN", genre: "アクション", year: "2024", color: "#00e5ff", desc: "ドット絵の侍が、サイバー江戸を斬り進む2Dアクション。" },
  { title: "STAR COURIER", genre: "シューティング", year: "2026", color: "#ffb800", desc: "宇宙の宅配便。弾幕をかいくぐって荷物を届けろ。" },
];

// 職種を「キャラクター選択」風に見せる。stats は 0〜5
const CLASSES = [
  { id: "prog", name: "プログラマー", color: "#00e5ff", stats: { 論理: 5, 表現: 2, 連携: 3 }, body: "C++ と独自エンジンで、60fps を守り抜く。描画・物理・ネットワークまで担当は幅広い。" },
  { id: "art", name: "ドット絵師", color: "#ff00aa", stats: { 論理: 2, 表現: 5, 連携: 3 }, body: "16×16 の中に感情を描く。背景から UI、アニメーションまで一貫して手がける。" },
  { id: "plan", name: "プランナー", color: "#ffb800", stats: { 論理: 4, 表現: 3, 連携: 5 }, body: "遊びの芯を決め、数字で調整する。チーム全員の翻訳者でもある。" },
  { id: "sound", name: "サウンド", color: "#7dff6b", stats: { 論理: 3, 表現: 5, 連携: 3 }, body: "チップチューンからオーケストラまで。効果音ひとつで手触りを変える。" },
];

const JOBS = [
  { role: "ゲームプログラマー", type: "正社員", pay: "年収 600万〜1,000万円", place: "渋谷 ／ リモート可" },
  { role: "2Dアーティスト（ドット絵）", type: "正社員", pay: "年収 480万〜800万円", place: "渋谷" },
  { role: "レベルデザイナー", type: "正社員", pay: "年収 500万〜850万円", place: "渋谷 ／ 週2リモート" },
  { role: "QA エンジニア", type: "契約社員", pay: "月給 32万円〜", place: "渋谷" },
];

const NEWS = [
  { d: "2026.09.10", t: "『STAR COURIER』東京ゲームショウに出展します" },
  { d: "2026.07.22", t: "『PIXEL RONIN』累計販売本数が100万本を突破" },
  { d: "2026.05.01", t: "新オフィスへ移転しました（渋谷区）" },
];

const glitchHover = {
  x: [0, -4, 4, -2, 2, 0],
  textShadow: [
    "0 0 0 #ff00aa, 0 0 0 #00e5ff",
    "-4px 0 0 #ff00aa, 4px 0 0 #00e5ff",
    "4px 0 0 #ff00aa, -4px 0 0 #00e5ff",
    "-2px 0 0 #ff00aa, 2px 0 0 #00e5ff",
    "0 0 0 #ff00aa, 0 0 0 #00e5ff",
  ],
  transition: { duration: 0.35 },
};

const heading = "mb-[6vh] text-center font-jp text-[clamp(26px,3.6vw,48px)] font-black text-[#00e5ff] [text-shadow:0_0_20px_#00e5ff]";
const sub = "mb-3 text-center text-[10px] tracking-[0.2em] text-[#ff00aa]";
const box = "border-4 bg-[rgba(18,0,36,0.85)]";
const note = "font-jp text-[12px] opacity-50";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [cls, setCls] = useState(CLASSES[0].id);
  const current = CLASSES.find((c) => c.id === cls)!;

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      // タイトルは1文字ずつ「パッ」と点灯させる
      gsap.from("[data-title] span", { opacity: 0, duration: 0.01, stagger: 0.08, delay: 0.4, ease: "none" });
      gsap.from("[data-press]", { opacity: 0, delay: 1.4 });

      // ハイスコアとステージ進捗は、ピン留め中のスクロールで増える
      const score = { v: 0 };
      const scoreEl = q("[data-score]");
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: "[data-hud]",
          start: "top top",
          end: "+=200%",
          pin: true,
          scrub: 0.5,
        },
      });
      tl.to(
        score,
        {
          v: 9999990,
          ease: "none",
          onUpdate: () => {
            scoreEl.textContent = Math.round(score.v).toString().padStart(8, "0");
            // 背景では、スコアの加算に合わせてインベーダーを撃ち落とす
            neonState.battle = score.v / 9999990;
          },
        },
        0
      )
        .fromTo("[data-progress] i", { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0)
        .from("[data-stage]", { opacity: 0.15, stagger: 0.25, ease: "steps(1)" }, 0);

      ScrollTrigger.create({
        trigger: "[data-hud]",
        start: "top bottom",
        end: "top top",
        onUpdate: (self) => (neonState.invade = self.progress),
      });
      ScrollTrigger.create({
        trigger: "[data-continue]",
        start: "top 90%",
        end: "bottom bottom",
        onUpdate: (self) => (neonState.warp = self.progress),
      });

      fadeUp("[data-game]", q("[data-games]"), { stagger: 0.15, ease: "steps(6)" });
      fadeUp("[data-class]", q("[data-classes]"), { ease: "steps(6)" });
      fadeUp("[data-job]", q("[data-jobs]"), { stagger: 0.1, ease: "steps(5)" });
      fadeUp("[data-news]", q("[data-newslist]"), { stagger: 0.1, ease: "steps(5)" });
      return resetNeonState;
    },
    { scope: root }
  );

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="neon" />
      <main ref={root} className="relative z-1 font-pixel text-white">
        <section className="flex h-svh flex-col items-center justify-center gap-8 px-[4vw] text-center">
          <p className="text-[10px] tracking-[0.1em] text-[#00e5ff]" data-arcade-hide>© 1986–2026 NEON RIDER GAMES</p>
          <h1
            className="text-[clamp(34px,8vw,120px)] leading-[1.2] font-bold text-[#ffb800] [text-shadow:4px_4px_0_#ff00aa,8px_8px_0_#5a00a0,0_0_40px_rgba(255,184,0,0.6)]"
            data-title
            data-arcade-hide
          >
            {"NEON RIDER".split("").map((c, i) => (
              <span key={i} className="inline-block">
                {c === " " ? " " : c}
              </span>
            ))}
          </h1>
          <p className="font-jp text-[clamp(14px,1.6vw,20px)] font-bold" data-arcade-hide>80年代の熱を、いまのゲームに。</p>
          <Arcade />
        </section>

        <section className="px-[5vw] py-[14vh]" data-games>
          <p className={sub}>SELECT GAME</p>
          <h2 className={heading}>ゲームを選ぶ</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6">
            {GAMES.map((g) => (
              <motion.article
                key={g.title}
                className={`flex flex-col gap-4 border-(--c) p-4 shadow-[8px_8px_0_var(--c)] ${box}`}
                style={{ "--c": g.color } as React.CSSProperties}
                whileHover={{ y: -8 }}
                data-game
              >
                <div className="grid aspect-[4/3] place-items-center bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.04)_0_2px,transparent_2px_4px),radial-gradient(circle_at_50%_120%,var(--c),#120024_70%)] p-4 text-center">
                  <motion.h3 className="text-[clamp(16px,1.8vw,24px)] leading-normal font-bold" whileHover={glitchHover}>
                    {g.title}
                  </motion.h3>
                </div>
                <div className="flex justify-between font-jp text-[13px] font-bold text-(--c)">
                  <span>{g.genre}</span>
                  <span>{g.year}年</span>
                </div>
                <p className="font-jp text-[14px] leading-[1.8]">{g.desc}</p>
                <span className="mt-auto animate-blink-slow font-jp text-[13px] font-bold">▶ 予告編を見る</span>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="grid h-svh place-items-center px-[5vw]" data-hud>
          <div className={`w-[min(760px,100%)] border-[#00e5ff] p-9 shadow-[0_0_40px_rgba(0,229,255,0.4)] ${box}`}>
            <div className="flex justify-between text-[12px] text-[#ff00aa]">
              <span>1UP</span>
              <span className="font-jp font-bold">ハイスコア</span>
            </div>
            <div className="mt-5 mb-7 text-[clamp(28px,6vw,72px)] text-[#ffb800] tabular-nums [text-shadow:0_0_20px_#ffb800]" data-score>
              00000000
            </div>
            <div className="h-5 border-[3px] border-white p-0.5" data-progress>
              <i className="block h-full origin-left bg-[repeating-linear-gradient(90deg,#ff00aa_0_12px,#ffb800_12px_16px)]" />
            </div>
            <ol className="mt-7 flex flex-col gap-3.5 font-jp text-[clamp(13px,1.4vw,17px)] font-bold">
              {["ステージ1 — 1986年 創業", "ステージ2 — 初のミリオンヒット", "ステージ3 — 世界12か国へ進出", "ステージ4 — 次の伝説へ"].map((st) => (
                <li key={st} className="before:text-[#ff00aa] before:content-['►_']" data-stage>
                  {st}
                </li>
              ))}
            </ol>
            <p className="mt-7 font-jp text-[12px] opacity-60">スクロールでスコアが加算されます</p>
          </div>
        </section>

        <section className="px-[5vw] py-[14vh]" data-classes>
          <p className={sub}>SELECT PLAYER</p>
          <h2 className={heading}>仲間を選ぶ</h2>
          <div className="mx-auto grid max-w-[1000px] gap-6 md:grid-cols-[260px_1fr]" data-class>
            <ul className="flex flex-col gap-2">
              {CLASSES.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => setCls(c.id)}
                    className={`w-full border-4 px-4 py-3 text-left font-jp text-[15px] font-bold transition-colors ${cls === c.id ? "text-[#120024]" : "bg-[rgba(18,0,36,0.85)]"}`}
                    style={{ borderColor: c.color, background: cls === c.id ? c.color : undefined }}
                  >
                    {cls === c.id ? "► " : "　"}
                    {c.name}
                  </button>
                </li>
              ))}
            </ul>
            <div className={`p-7 ${box}`} style={{ borderColor: current.color }}>
              <AnimatePresence mode="wait">
                <motion.div key={current.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  <h3 className="font-jp text-[24px] font-black" style={{ color: current.color }}>
                    {current.name}
                  </h3>
                  <p className="mt-4 font-jp text-[15px] leading-[1.9]">{current.body}</p>
                  <dl className="mt-6 flex flex-col gap-3">
                    {Object.entries(current.stats).map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[60px_1fr] items-center gap-3">
                        <dt className="font-jp text-[13px] font-bold">{k}</dt>
                        <dd className="flex gap-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <motion.i
                              key={i}
                              className="block h-4 flex-1"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: i * 0.06 }}
                              style={{ background: i < v ? current.color : "rgba(255,255,255,0.12)" }}
                            />
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="px-[5vw] py-[14vh]" data-jobs>
          <p className={sub}>NOW HIRING</p>
          <h2 className={heading}>採用情報</h2>
          <ul className="mx-auto flex max-w-[1000px] flex-col gap-4">
            {JOBS.map((j) => (
              <motion.li
                key={j.role}
                className={`grid gap-2 border-[#ff00aa] px-6 py-5 font-jp md:grid-cols-[1fr_auto] md:items-center ${box}`}
                whileHover={{ x: 8, boxShadow: "6px 6px 0 #ff00aa" }}
                data-job
              >
                <div>
                  <p className="text-[18px] font-black">
                    {j.role} <span className="ml-2 border border-[#00e5ff] px-2 py-0.5 text-[12px] text-[#00e5ff]">{j.type}</span>
                  </p>
                  <p className="mt-2 text-[13px] opacity-75">{j.place}</p>
                </div>
                <p className="text-[15px] font-bold text-[#ffb800]">{j.pay}</p>
              </motion.li>
            ))}
          </ul>
          <p className="mt-8 text-center font-jp text-[14px] leading-[1.9] opacity-80">フレックス制・副業OK・書籍とゲームの購入費は全額補助</p>
        </section>

        <section className="px-[5vw] py-[14vh]" data-newslist>
          <p className={sub}>NEWS</p>
          <h2 className={heading}>お知らせ</h2>
          <ul className={`mx-auto max-w-[1000px] border-[#00e5ff] p-2 ${box}`}>
            {NEWS.map((n) => (
              <li key={n.t} className="grid gap-2 border-b-2 border-dashed border-white/20 px-5 py-5 last:border-0 md:grid-cols-[140px_1fr]" data-news>
                <span className="text-[11px] text-[#00e5ff]">{n.d}</span>
                <a href="#" className="font-jp text-[15px] font-bold hover:text-[#ffb800]">
                  {n.t}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex min-h-svh flex-col items-center justify-center gap-8 px-[5vw] text-center" data-continue>
          <p className="text-[11px] text-[#ff00aa]">CONTINUE?</p>
          <h2 className="font-jp text-[clamp(28px,4.4vw,60px)] leading-[1.5] font-black">
            次の伝説を、
            <br />
            一緒につくろう。
          </h2>
          <motion.button
            className="border-4 border-[#ff00aa] bg-[#120024] px-11 py-7 font-jp text-[clamp(16px,2vw,24px)] font-black text-white"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9, rotate: -3 }}
            animate={{ boxShadow: ["0 0 20px #ff00aa", "0 0 60px #ff00aa", "0 0 20px #ff00aa"] }}
            transition={{ boxShadow: { duration: 1.6, repeat: Infinity } }}
          >
            ▶ エントリーする
          </motion.button>
          <p className="font-jp text-[14px]">お問い合わせ ／ 取材のご依頼</p>
          <p className={note}>※ 架空のゲームスタジオです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
