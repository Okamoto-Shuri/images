"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

type Item = { q: ReactNode; a: ReactNode };
type Props = {
  items: Item[];
  /** 最初に開いておく項目。-1 ならすべて閉じる */
  initial?: number;
  itemClass?: string;
  buttonClass?: string;
  bodyClass?: string;
  iconClass?: string;
  /** 各 li に付ける data 属性（GSAP のセレクタ用） */
  dataAttr?: string;
};

// FAQ などで使う開閉リスト。見た目は各サイトがクラスで決める
export default function Accordion({ items, initial = 0, itemClass = "", buttonClass = "", bodyClass = "", iconClass = "", dataAttr }: Props) {
  const [open, setOpen] = useState(initial);

  return (
    <ul>
      {items.map((it, i) => (
        <li key={i} className={itemClass} {...(dataAttr ? { [dataAttr]: "" } : {})}>
          <button className={`flex w-full items-center justify-between gap-6 text-left ${buttonClass}`} onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            <span>{it.q}</span>
            <motion.span animate={{ rotate: open === i ? 45 : 0 }} className={`inline-block shrink-0 ${iconClass}`}>
              +
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className={bodyClass}>{it.a}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </li>
      ))}
    </ul>
  );
}
