import type { Metadata } from "next";
import {
  Inter,
  Syne,
  Playfair_Display,
  Press_Start_2P,
  Noto_Sans_JP,
  Space_Grotesk,
  JetBrains_Mono,
  Shippori_Mincho,
  DotGothic16,
  Dela_Gothic_One,
  Zen_Maru_Gothic,
  M_PLUS_Rounded_1c,
  Zen_Old_Mincho,
  Archivo_Black,
} from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--f-inter" });
const syne = Syne({ subsets: ["latin"], variable: "--f-syne", weight: ["400", "600", "700", "800"] });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--f-serif", style: ["normal", "italic"] });
const pixel = Press_Start_2P({ subsets: ["latin"], variable: "--f-pixel", weight: "400" });
const jp = Noto_Sans_JP({ subsets: ["latin"], variable: "--f-jp", weight: ["400", "500", "700", "900"], preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--f-grotesk" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono" });
const mincho = Shippori_Mincho({ subsets: ["latin"], variable: "--f-mincho", weight: ["400", "600", "800"], preload: false });
const dot = DotGothic16({ subsets: ["latin"], variable: "--f-dot", weight: "400", preload: false });
const dela = Dela_Gothic_One({ subsets: ["latin"], variable: "--f-dela", weight: "400", preload: false });
const maru = Zen_Maru_Gothic({ subsets: ["latin"], variable: "--f-maru", weight: ["500", "700", "900"], preload: false });
const rounded = M_PLUS_Rounded_1c({ subsets: ["latin"], variable: "--f-rounded", weight: ["500", "800"], preload: false });
const oldmincho = Zen_Old_Mincho({ subsets: ["latin"], variable: "--f-oldmincho", weight: ["400", "700", "900"], preload: false });
const archivo = Archivo_Black({ subsets: ["latin"], variable: "--f-archivo", weight: "400" });

export const metadata: Metadata = {
  title: "DYNAMIC WEB SHOWCASE",
  description: "R3F / GSAP ScrollTrigger / Lenis / Motion で作るダイナミックなWebサイトのデモ集",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fonts = [inter, syne, playfair, pixel, jp, grotesk, mono, mincho, dot, dela, maru, rounded, oldmincho, archivo].map((f) => f.variable).join(" ");
  return (
    <html lang="ja" className={fonts}>
      <body className="overflow-x-hidden bg-[#050505] font-inter text-[#f4f4f4]">{children}</body>
    </html>
  );
}
