"use client";

import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { lenisRef, scrollState } from "@/lib/scroll";
import { isTouch } from "@/lib/device";

gsap.registerPlugin(ScrollTrigger);

// スマホはアドレスバーの出入りで resize が頻発する。そのたびにピンや高さを計算し直すと画面が跳ねるので無視する
ScrollTrigger.config({ ignoreMobileResize: true });

export default function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    scrollState.progress = 0;
    scrollState.velocity = 0;

    // anchors: ページ内リンク（href="#..."）も Lenis でなめらかに動かす
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, anchors: true });
    lenisRef.current = lenis;
    lenis.on("scroll", (l: Lenis) => {
      scrollState.progress = Number.isFinite(l.progress) ? l.progress : 0;
      scrollState.velocity = l.velocity;
      scrollState.scroll = l.scroll;
      ScrollTrigger.update();
    });

    // タッチ端末: スクロールを JS 側に寄せ、ピン留め（position: fixed の切り替え）がスクロールとずれてちらつくのを防ぐ
    let normalizer: ReturnType<typeof ScrollTrigger.normalizeScroll> | undefined;
    if (isTouch()) {
      normalizer = ScrollTrigger.normalizeScroll({ allowNestedScroll: true });
      // lenis.stop() 中（演出でスクロールを止めているとき）は、JS 側のスクロールも止める
      const stop = lenis.stop.bind(lenis);
      const start = lenis.start.bind(lenis);
      lenis.stop = () => {
        stop();
        normalizer?.disable();
      };
      lenis.start = () => {
        start();
        normalizer?.enable();
      };
    }

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // フォントや Canvas の読み込みでページの高さが変わるため、少し遅らせて位置を計算し直す
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 400);

    return () => {
      window.clearTimeout(t);
      gsap.ticker.remove(tick);
      normalizer?.kill();
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  return <>{children}</>;
}
