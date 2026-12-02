"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

// マウスに追従して傾き、ホログラムの光沢が動くカード
export default function Card() {
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [18, -18]), { stiffness: 150, damping: 15 });
  const ry = useSpring(useTransform(mx, [0, 1], [-22, 22]), { stiffness: 150, damping: 15 });
  const holo = useTransform(
    [mx, my],
    ([x, y]: number[]) =>
      `linear-gradient(${110 + x * 60}deg, transparent 20%, rgba(255,77,109,.35) ${30 + y * 10}%, rgba(255,242,117,.35) ${40 + x * 10}%, rgba(124,245,196,.35) ${50 + y * 10}%, rgba(77,201,255,.35) ${60 + x * 10}%, transparent 80%)`
  );

  return (
    <div
      className="grid place-items-center p-10 perspective-[1200px]"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width);
        my.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        mx.set(0.5);
        my.set(0.5);
      }}
    >
      <motion.div
        className="relative flex aspect-[1.586] w-[min(440px,80vw)] flex-col justify-between overflow-hidden rounded-[22px] border border-white/20 bg-[linear-gradient(135deg,#2b2d36,#0f1016_60%,#2b2d36)] p-7 shadow-[0_40px_80px_rgba(0,0,0,0.6)] transform-3d"
        style={{ rotateX: rx, rotateY: ry }}
      >
        <motion.div className="pointer-events-none absolute inset-0 mix-blend-color-dodge" style={{ background: holo }} />
        <div className="relative flex items-center justify-between">
          <span className="font-bold tracking-[0.3em]">PRISM</span>
          <span className="h-[34px] w-[46px] rounded-md bg-[linear-gradient(135deg,#d9c38a,#8a7440)]" />
        </div>
        <div className="relative font-mono text-[clamp(16px,2vw,22px)] tracking-[0.15em]">•••• •••• •••• 2026</div>
        <div className="relative flex items-center justify-between font-mono text-[12px] tracking-[0.15em] opacity-80">
          <span>TARO PRISM</span>
          <span>09 / 31</span>
        </div>
      </motion.div>
    </div>
  );
}
