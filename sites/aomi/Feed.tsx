"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { aomiState } from "./state";

// えさの時間：水の中をクリックすると餌が落ち、魚の群れが集まって食べる
export default function Feed() {
  const [eaten, setEaten] = useState(0);
  const [drops, setDrops] = useState(0);
  const base = useRef(0);

  useEffect(() => {
    base.current = aomiState.eaten;
    let last = -1;
    const tick = () => {
      const n = aomiState.eaten - base.current;
      if (n !== last) {
        last = n;
        setEaten(n);
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      aomiState.feed.length = 0;
    };
  }, []);

  const feed = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,a,[data-feed-panel]")) return;
    aomiState.feed.push({ x: (e.clientX / innerWidth) * 2 - 1, y: -(e.clientY / innerHeight) * 2 + 1 });
    setDrops((d) => d + 8);
  };

  return (
    <section className="relative h-[200svh]" data-feed>
      <div className="sticky top-0 flex h-svh cursor-pointer items-end px-[7vw] pb-[12vh] max-md:pb-16" onPointerDown={feed}>
        <div className="w-[min(100%,380px)] cursor-default rounded-[22px] border border-white/15 bg-[#02121f]/70 p-6 backdrop-blur-[10px]" data-feed-panel>
          <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#f4d35e]">FEEDING TIME</p>
          <h2 className="mt-2 text-[clamp(22px,2.4vw,30px)] leading-[1.4] font-bold">えさを、まいてみる。</h2>
          <p className="mt-2 text-[13px] leading-[1.8] opacity-75">水の中のどこかをクリックすると、餌がぱらぱらと沈んでいきます。群れがどう動くか、見ていてください。</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] opacity-60">まいた餌</p>
              <p className="font-grotesk text-[28px] font-bold tabular-nums">{drops}</p>
            </div>
            <div>
              <p className="text-[11px] opacity-60">食べた餌</p>
              <p className="font-grotesk text-[28px] font-bold text-[#f4d35e] tabular-nums">{eaten}</p>
            </div>
          </div>
          <p className="mt-2 text-[12px] opacity-60">
            {drops === 0 ? "" : eaten / Math.max(1, drops) > 0.6 ? "よく食べています。群れの近くにまくのがコツです。" : "群れから遠いと、餌は底まで沈んでしまいます。"}
          </p>
          <p className="mt-3 border-t border-white/10 pt-3 text-[12px] opacity-70">本物の給餌は、毎日 11:00 と 15:00。飼育員の解説つきです。</p>
        </div>
      </div>
    </section>
  );
}
