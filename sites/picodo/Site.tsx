"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { lenisRef } from "@/lib/scroll";
import { sfx, sound } from "./sound";
import Sprite from "./Sprite";
import { COIN, HEART, ITEMS, type Item } from "./sprites";
import { picodoState } from "./state";
import Town from "./Town";
import Dotter from "./Dotter";

gsap.registerPlugin(ScrollTrigger);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const PIXELS = [1, 2, 3, 4, 6, 8];
const BUDGET = 300;
const win = "border-4 border-[#fff1e8] bg-[#1d2b53] shadow-[0_0_0_4px_#000]";

type Result = { item: Item; atari: boolean };

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [pixel, setPixel] = useState(4);
  const [res, setRes] = useState<[number, number]>([0, 0]);
  const [on, setOn] = useState(true);
  const [basket, setBasket] = useState<Item[]>([]);
  const [warn, setWarn] = useState<string | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [bye, setBye] = useState(false);
  const total = basket.reduce((s, it) => s + it.price, 0);

  useEffect(() => {
    if (window.innerWidth < 700) setPixel(3);
    const m = () => setRes([window.innerWidth, window.innerHeight]);
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);

  useEffect(() => {
    sound.on = on;
  }, [on]);

  useGSAP(
    () => {
      // 店の前から、のれんをくぐるまで
      gsap.timeline({
        scrollTrigger: {
          trigger: "[data-front]",
          start: "top top",
          end: "+=220%",
          pin: true,
          scrub: 0.6,
          onUpdate: (s) => (picodoState.enter = s.progress),
        },
      })
        .to("[data-title]", { autoAlpha: 0, y: -40, duration: 0.3 }, 0)
        .fromTo("[data-door]", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "none" }, 0.75);

      gsap.from("[data-title] > *", { y: 24, opacity: 0, stagger: 0.12, duration: 0.6, ease: "steps(6)", delay: 0.3 });
      gsap.from("[data-shelf] > li", {
        y: 40,
        opacity: 0,
        stagger: 0.04,
        duration: 0.5,
        ease: "steps(5)",
        scrollTrigger: { trigger: "[data-shelf]", start: "top 80%" },
      });
    },
    { scope: root },
  );

  const add = (it: Item, el: HTMLElement) => {
    if (results) return;
    if (total + it.price > BUDGET) {
      sfx.buzz();
      setWarn(`${it.name}を 入れると ${total + it.price}えん。300えんを こえちゃう！`);
      gsap.fromTo(el, { x: -6 }, { x: 6, duration: 0.05, repeat: 5, yoyo: true, ease: "steps(1)", clearProps: "x" });
      return;
    }
    sfx.coin();
    setWarn(null);
    setBasket((b) => [...b, it]);
  };

  const pay = () => {
    if (!basket.length) return;
    sfx.pay();
    const r = basket.map((item) => ({ item, atari: !!item.atari && Math.random() < item.atari }));
    setResults(r);
    setRevealed(0);
    // 1つずつ、あたりかどうかを見ていく
    r.forEach((x, i) =>
      window.setTimeout(
        () => {
          setRevealed(i + 1);
          if (x.atari) sfx.atari();
        },
        500 + i * 260,
      ),
    );
  };

  const reset = () => {
    sfx.blip();
    setBasket([]);
    setResults(null);
    setWarn(null);
  };

  const atariCount = results?.slice(0, revealed).filter((r) => r.atari).length ?? 0;
  const left = BUDGET - total;

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="picodo" />
        <div className="[&_canvas]:[image-rendering:pixelated]">
          <Scene pixel={pixel} />
        </div>
        <div ref={root} className="relative z-10 font-dot text-[#fff1e8]">
          {/* 店先 */}
          <section data-front className="relative h-svh overflow-hidden">
            <div data-title className="absolute inset-x-0 top-[13vh] px-[6vw] max-md:top-[90px]">
              <p className="font-pixel text-[11px] tracking-[0.2em] text-[#ffec27] [text-shadow:2px_2px_0_#000]">DAGASHI SHOP SINCE 1958</p>
              <h1 className="mt-4 text-[clamp(64px,11vw,160px)] leading-none [text-shadow:6px_6px_0_#000]">ピコ堂</h1>
              <p className="mt-4 text-[clamp(16px,1.8vw,22px)] leading-[1.7] [text-shadow:3px_3px_0_#000]">
                まちの だがしや。
                <br />
                10えんで、たのしい。
              </p>
              <p className="mt-8 inline-block animate-blink text-[14px] [text-shadow:2px_2px_0_#000]">▶ スクロールで おみせに はいる</p>
            </div>

            {/* ドットの大きさ。3Dを描く解像度そのものを変える */}
            <div className={`absolute bottom-[84px] left-5 w-[min(320px,calc(100vw-40px))] p-4 text-[14px] ${win}`}>
              <div className="flex items-center justify-between">
                <span>ドットの おおきさ</span>
                <span className="flex items-center gap-2">
                  <button aria-label="小さく" className="px-1 hover:text-[#ffec27] disabled:opacity-30" disabled={pixel === PIXELS[0]} onClick={() => (sfx.blip(), setPixel(PIXELS[Math.max(0, PIXELS.indexOf(pixel) - 1)]))}>
                    ◀
                  </button>
                  <span className="w-6 text-center font-pixel text-[12px]">{pixel}</span>
                  <button aria-label="大きく" className="px-1 hover:text-[#ffec27] disabled:opacity-30" disabled={pixel === PIXELS.at(-1)} onClick={() => (sfx.blip(), setPixel(PIXELS[Math.min(PIXELS.length - 1, PIXELS.indexOf(pixel) + 1)]))}>
                    ▶
                  </button>
                </span>
              </div>
              <div className="mt-2 flex gap-1" aria-hidden>
                {PIXELS.map((p) => (
                  <span key={p} className={`h-2 flex-1 ${p <= pixel ? "bg-[#ffec27]" : "bg-[#5f574f]"}`} />
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-[1.7] opacity-70">
                いまの え： {Math.round(res[0] / pixel)} × {Math.round(res[1] / pixel)} ドット・16しょく
              </p>
              <button onClick={() => setOn((v) => !v)} className="mt-2 text-[12px] hover:text-[#ffec27]">
                ♪ おと {on ? "ON" : "OFF"}
              </button>
            </div>
            <div data-door className="pointer-events-none absolute inset-0 bg-black opacity-0" />
          </section>

          {/* 300円チャレンジ */}
          <section className="relative bg-black px-[5vw] pt-[12vh] pb-[14vh]">
            <div className={`mx-auto max-w-[760px] p-6 text-[clamp(15px,1.7vw,20px)] leading-[1.8] ${win}`}>
              おばあちゃん「いらっしゃい。えんそくの おやつは 300えん までだよ。よく かんがえて えらんでね」
              <span className="ml-2 inline-block animate-blink">▼</span>
            </div>

            <div className="mt-16 grid items-start gap-10 lg:grid-cols-[1fr_380px]">
              <div>
                <h2 className="text-[clamp(28px,3.6vw,48px)] leading-tight [text-shadow:4px_4px_0_#7e2553]">300えん チャレンジ</h2>
                <p className="mt-3 text-[14px] leading-[1.9] opacity-75">たなの だがしを おすと、かごに はいります。</p>
                <ul data-shelf className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                  {ITEMS.map((it) => (
                    <li key={it.id}>
                      <button
                        onClick={(e) => add(it, e.currentTarget)}
                        disabled={!!results}
                        className="group flex w-full flex-col items-center border-4 border-black bg-[#fff1e8] p-3 text-[#000] shadow-[4px_4px_0_#000] transition-[translate,background-color] duration-100 hover:-translate-y-1 hover:bg-[#ffec27] disabled:opacity-50"
                      >
                        <Sprite grid={it.grid} className="size-16 transition-transform group-hover:scale-110" />
                        <span className="mt-2 text-[14px]">{it.name}</span>
                        <span className="mt-1 font-pixel text-[11px] text-[#ff004d]">
                          {it.price}
                          <span className="font-dot text-[12px]">えん</span>
                        </span>
                        {it.atari && <span className="mt-1 bg-[#ff004d] px-1.5 text-[10px] text-[#fff1e8]">あたりつき</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* かご */}
              <aside className={`sticky top-[90px] p-5 ${win}`}>
                <div className="flex items-baseline justify-between">
                  <h3 className="text-[20px]">かご</h3>
                  <p className="text-[13px] opacity-75">{basket.length}こ</p>
                </div>
                <div className="mt-3 flex min-h-[96px] flex-wrap content-start gap-1 border-2 border-[#5f574f] bg-black/40 p-2">
                  <AnimatePresence>
                    {basket.map((it, i) => {
                      const r = results?.[i];
                      const show = r && i < revealed;
                      return (
                        <motion.div
                          key={`${it.id}-${i}`}
                          className="relative"
                          initial={{ y: -30, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ scale: 0, opacity: 0 }}
                          transition={{ type: "tween", ease: [0.4, 0, 1, 1], duration: 0.18 }}
                        >
                          <Sprite grid={it.grid} className={`size-9 ${results && !show ? "opacity-40" : ""}`} />
                          {show && r.atari && <span className="absolute -top-2 -right-1 bg-[#ff004d] px-0.5 text-[9px] leading-tight">あたり</span>}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  {!basket.length && <p className="p-2 text-[12px] opacity-50">まだ からっぽ</p>}
                </div>

                {/* 300円のメーター。1マス10円 */}
                <div className="mt-4 grid grid-cols-15 gap-0.5" aria-label={`${total}円 / 300円`}>
                  {Array.from({ length: 30 }, (_, i) => {
                    const fill = Math.max(0, Math.min(1, (total - i * 10) / 10));
                    return (
                      <span key={i} className="relative h-3 bg-[#5f574f]">
                        <span className={`absolute inset-y-0 left-0 ${left < 30 ? "bg-[#ff004d]" : "bg-[#ffec27]"}`} style={{ width: `${fill * 100}%` }} />
                      </span>
                    );
                  })}
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <p className="text-[13px] opacity-80">ごうけい</p>
                  <p className="font-pixel text-[22px]">
                    {total}
                    <span className="font-dot text-[14px]">えん</span>
                  </p>
                </div>
                <p className="mt-1 flex items-center justify-end gap-1.5 text-[13px] text-[#ffec27]">
                  <Sprite grid={COIN} className="size-3.5" />
                  のこり {left}えん
                </p>
                <AnimatePresence>
                  {warn && (
                    <motion.p
                      key={warn}
                      className="mt-3 border-2 border-[#ff004d] p-2 text-[12px] leading-[1.7] text-[#ff77a8]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      {warn}
                    </motion.p>
                  )}
                </AnimatePresence>

                {results ? (
                  <div className="mt-4 border-t-2 border-dashed border-[#fff1e8]/40 pt-4 text-[14px] leading-[1.8]">
                    {revealed < results.length ? (
                      <p>あたりを しらべています…</p>
                    ) : (
                      <>
                        <p className="flex items-center gap-2 text-[16px]">
                          {atariCount > 0 && <Sprite grid={HEART} className="h-4 w-[18px]" />}
                          {atariCount > 0 ? `あたり ${atariCount}こ！ もう${atariCount}こ もらえた` : "あたりは なかった。また こんど！"}
                        </p>
                        <p className="mt-1 text-[12px] opacity-70">
                          {basket.length + atariCount}この おやつ・{total}えん
                        </p>
                      </>
                    )}
                    <button onClick={reset} className="mt-4 w-full border-4 border-[#fff1e8] py-2 hover:bg-[#fff1e8] hover:text-[#1d2b53]">
                      もういちど えらぶ
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
                    <button
                      onClick={pay}
                      disabled={!basket.length}
                      className="border-4 border-black bg-[#ff004d] py-3 text-[16px] shadow-[4px_4px_0_#000] active:translate-y-1 active:shadow-none disabled:opacity-40"
                    >
                      おかいけい
                    </button>
                    <button onClick={reset} disabled={!basket.length} className="border-4 border-[#fff1e8] px-3 text-[12px] disabled:opacity-40">
                      もどす
                    </button>
                  </div>
                )}
              </aside>
            </div>
          </section>

          <Dotter />

          {/* まち */}
          <section className="bg-[#1d2b53] px-[5vw] py-[14vh]">
            <h2 className="text-[clamp(28px,3.6vw,48px)] leading-tight [text-shadow:4px_4px_0_#000]">おみせへの みち</h2>
            <p className="mt-3 max-w-[560px] text-[14px] leading-[1.9] opacity-80">ピコえきから あるいて 3ぷん。まちの ひとに はなしかけると、いろいろ おしえてくれます。</p>
            <div className="mt-10 grid items-start gap-10 xl:grid-cols-[1fr_300px]">
              <Town />
              <dl className={`grid gap-4 p-5 text-[14px] leading-[1.8] ${win}`}>
                {[
                  ["えいぎょう", "14:00 〜 18:30"],
                  ["おやすみ", "すいようび"],
                  ["ばしょ", "ピコちょう 3-5-8"],
                  ["でんわ", "000-0000-0000"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[12px] text-[#ffec27]">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* コンティニュー */}
          <section className="flex min-h-[70svh] flex-col items-center justify-center bg-black px-[5vw] py-[14vh] text-center">
            <p className="font-pixel text-[clamp(20px,3vw,34px)] leading-[1.6] text-[#ff004d]">CONTINUE?</p>
            <p className="mt-4 text-[16px]">また あそびに くる？</p>
            <AnimatePresence mode="wait">
              {bye ? (
                <motion.p key="bye" className="mt-10 text-[18px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  …そう。また きてね。
                </motion.p>
              ) : (
                <motion.div key="q" className="mt-10 flex flex-col gap-4 text-left text-[20px]" exit={{ opacity: 0 }}>
                  <button
                    onClick={() => {
                      sfx.coin();
                      lenisRef.current?.scrollTo(0, { duration: 2.4 });
                    }}
                    className="group flex items-center gap-3"
                  >
                    <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">▶</span>はい
                  </button>
                  <button
                    onClick={() => {
                      sfx.buzz();
                      setBye(true);
                    }}
                    className="group flex items-center gap-3"
                  >
                    <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">▶</span>いいえ
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            <p className="mt-16 text-[11px] opacity-45">※ 架空の駄菓子屋です。商品名もすべて架空です</p>
          </section>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
