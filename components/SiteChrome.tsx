"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { sites, getSiteIndex } from "@/lib/sites";

type Props = { slug: string; tone?: "light" | "dark" };

const pillBase =
  "group pointer-events-auto inline-flex items-center gap-2 rounded-full border font-semibold tracking-[0.12em] backdrop-blur-[14px] backdrop-saturate-[140%] transition-[translate,background-color] duration-300 ease-in-out hover:-translate-y-0.5";
const pillTone = {
  dark: "border-white/18 bg-white/10 text-white",
  light: "border-black/10 bg-white/55 text-[#111]",
};
const pillMd = "px-4 py-2.5 text-[12px]";
const pillSm = "px-3.5 py-2 text-[10px] max-sm:max-w-[46vw] max-sm:truncate";

// 各デモサイトの上に重ねる、ショーケースへの戻り導線と前後サイトへのリンク
export default function SiteChrome({ slug, tone = "dark" }: Props) {
  const i = getSiteIndex(slug);
  const prev = sites[(i - 1 + sites.length) % sites.length];
  const next = sites[(i + 1) % sites.length];
  const pill = `${pillBase} ${pillTone[tone]}`;

  return (
    <div className="pointer-events-none fixed inset-0 z-100 font-grotesk">
      <motion.div
        className="absolute top-[18px] right-5 left-5 flex items-center gap-3.5"
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.6, type: "spring", stiffness: 200, damping: 22 }}
      >
        <Link href="/" className={`${pill} ${pillMd}`}>
          <span className="transition-transform duration-300 ease-in-out group-hover:-translate-x-1">←</span> SHOWCASE
        </Link>
        <span className={`text-[11px] tracking-[0.2em] opacity-70 ${tone === "dark" ? "text-white" : "text-[#111]"}`}>
          {String(i + 1).padStart(2, "0")} / {String(sites.length).padStart(2, "0")}
        </span>
      </motion.div>
      <motion.nav
        className="absolute right-5 bottom-[18px] left-5 flex items-center justify-between"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.8, type: "spring", stiffness: 200, damping: 22 }}
      >
        <Link href={`/sites/${prev.slug}`} className={`${pill} ${pillSm}`}>
          ← {prev.name}
        </Link>
        <Link href={`/sites/${next.slug}`} className={`${pill} ${pillSm}`}>
          {next.name} →
        </Link>
      </motion.nav>
    </div>
  );
}
