import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

// いずれも useGSAP のコールバック内から呼ぶ前提。作られたトゥイーンと ScrollTrigger はアンマウント時に自動で破棄される。

/** 文字を下からせり上げて表示する */
export function charsIn(target: Element | string, vars: gsap.TweenVars = {}) {
  const split = SplitText.create(target, { type: "lines,words,chars", mask: "lines" });
  gsap.set(target, { visibility: "visible" });
  return gsap.from(split.chars, { yPercent: 115, duration: 1.1, ease: "expo.out", stagger: 0.03, ...vars });
}

/** スクロールに合わせて単語が1つずつ濃くなる */
export function scrubWords(target: Element, from = 0.12) {
  const split = SplitText.create(target, { type: "words" });
  gsap.from(split.words, {
    opacity: from,
    stagger: 0.1,
    ease: "none",
    scrollTrigger: { trigger: target, start: "top 80%", end: "bottom 50%", scrub: true },
  });
}

/** data-to（と任意で data-dec）を持つ要素を、画面に入ったらカウントアップする */
export function countUp(root: Element, selector = "[data-to]") {
  root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const end = parseFloat(el.dataset.to ?? "0");
    const dec = parseInt(el.dataset.dec ?? "0", 10);
    const obj = { v: 0 };
    el.textContent = (0).toFixed(dec);
    gsap.to(obj, {
      v: end,
      duration: 2.2,
      ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 85%" },
      onUpdate: () => {
        el.textContent = obj.v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      },
    });
  });
}

/** セクションをピン留めし、縦スクロールで track を横に流す */
export function horizontalScroll(section: HTMLElement, track: HTMLElement, scrub: number | boolean = 1) {
  const distance = () => track.scrollWidth - window.innerWidth;
  return gsap.to(track, {
    x: () => -distance(),
    ease: "none",
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: () => `+=${distance()}`,
      pin: true,
      scrub,
      invalidateOnRefresh: true,
    },
  });
}

/** 要素群を画面に入ったときに下からフェードイン */
export function fadeUp(targets: gsap.TweenTarget, trigger: Element, vars: gsap.TweenVars = {}) {
  return gsap.from(targets, {
    y: 60,
    opacity: 0,
    duration: 1,
    ease: "power3.out",
    stagger: 0.1,
    scrollTrigger: { trigger, start: "top 78%" },
    ...vars,
  });
}
