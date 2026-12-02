"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

// ブレンドモードで下地を反転させる円形カーソル。data-cursor 属性の要素の上ではラベル付きで拡大する。
export default function Cursor() {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 500, damping: 40 });
  const sy = useSpring(y, { stiffness: 500, damping: 40 });
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-cursor]");
      setLabel(el ? el.dataset.cursor! : null);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [x, y]);

  return (
    <motion.div
      className="pointer-events-none fixed top-0 left-0 z-200 grid -translate-1/2 place-items-center rounded-full bg-[#f1ece4] font-grotesk text-[12px] font-bold tracking-[0.2em] text-black mix-blend-difference pointer-coarse:hidden"
      style={{ x: sx, y: sy }}
      animate={{ width: label ? 110 : 18, height: label ? 110 : 18 }}
    >
      <motion.span animate={{ opacity: label ? 1 : 0, scale: label ? 1 : 0.5 }}>{label}</motion.span>
    </motion.div>
  );
}
