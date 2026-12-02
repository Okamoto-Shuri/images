"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { paint, type Design } from "./pattern";

// 注いでみる：糊で柄を残した布に、やかんで染料を注ぐ。布に染みこむのは糊のない柄の部分だけで、洗うと柄が現れる
const W = 300;
const H = 380;

type Blob = { x: number; y: number; r: number; max: number };

export default function Pour({ design }: { design: Design }) {
  const [open, setOpen] = useState(false);
  const [washed, setWashed] = useState<number | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const layers = useRef<{ mask: HTMLCanvasElement; dye: HTMLCanvasElement; tmp: HTMLCanvasElement } | null>(null);
  const blobs = useRef<Blob[]>([]);
  const pouring = useRef<{ x: number; y: number } | null>(null);
  const washedRef = useRef(false);

  const ink = design.reverse ? design.ground : design.dye;
  const ground = design.reverse ? design.dye : design.ground;

  useEffect(() => {
    if (!open) return;
    const mk = () => {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      return c;
    };
    // 柄の形を、白い部分だけ残る透明度のマスクにする
    const mask = mk();
    paint(mask, { ...design, dye: "#ffffff", ground: "#000000", reverse: false, name: "", bleed: false }, 0.6);
    const g = mask.getContext("2d")!;
    const img = g.getImageData(0, 0, W, H);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = design.reverse ? 255 - img.data[i] : img.data[i];
      img.data[i + 3] = v;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    }
    g.putImageData(img, 0, 0);
    layers.current = { mask, dye: mk(), tmp: mk() };
    blobs.current = [];
    washedRef.current = false;
    setWashed(null);

    let raf = 0;
    const frame = () => {
      const L = layers.current!;
      const p = pouring.current;
      if (p && !washedRef.current) blobs.current.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y + (Math.random() - 0.5) * 6, r: 2, max: 18 + Math.random() * 16 });
      // 注いだ染料は、ゆっくり広がって薄まる
      const dg = L.dye.getContext("2d")!;
      blobs.current = blobs.current.filter((b) => {
        b.r += (b.max - b.r) * 0.08;
        const grad = dg.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        grad.addColorStop(0, ink + "30");
        grad.addColorStop(1, ink + "00");
        dg.fillStyle = grad;
        dg.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
        return b.r < b.max - 1;
      });
      const v = view.current?.getContext("2d");
      if (v) {
        v.globalCompositeOperation = "source-over";
        v.fillStyle = ground;
        v.fillRect(0, 0, W, H);
        if (!washedRef.current) {
          // 洗う前：糊（柄の外）はうす茶色に盛り上がって見え、染料はその上にも溜まる
          const t = L.tmp.getContext("2d")!;
          t.globalCompositeOperation = "source-over";
          t.clearRect(0, 0, W, H);
          t.fillStyle = "#d9c9a3";
          t.fillRect(0, 0, W, H);
          t.globalCompositeOperation = "destination-out";
          t.drawImage(L.mask, 0, 0);
          v.globalAlpha = 0.85;
          v.drawImage(L.tmp, 0, 0);
          v.globalAlpha = 1;
          v.drawImage(L.dye, 0, 0);
        } else {
          // 洗ったあと：柄の部分に染みこんだ染料だけが残る
          const t = L.tmp.getContext("2d")!;
          t.globalCompositeOperation = "source-over";
          t.clearRect(0, 0, W, H);
          t.drawImage(L.dye, 0, 0);
          t.globalCompositeOperation = "destination-in";
          t.drawImage(L.mask, 0, 0);
          v.drawImage(L.tmp, 0, 0);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // 開いたときの柄と色で始める
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const at = (e: React.PointerEvent) => {
    const r = view.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  // 洗う：柄の面積のうち、しっかり染まった割合を測る
  const wash = () => {
    const L = layers.current!;
    const d = L.dye.getContext("2d")!.getImageData(0, 0, W, H).data;
    const m = L.mask.getContext("2d")!.getImageData(0, 0, W, H).data;
    let area = 0;
    let dyed = 0;
    for (let i = 3; i < d.length; i += 16) {
      if (m[i] < 128) continue;
      area++;
      if (d[i] > 150) dyed++;
    }
    washedRef.current = true;
    setWashed(area ? Math.round((dyed / area) * 100) : 0);
  };

  const reset = () => {
    const L = layers.current!;
    L.dye.getContext("2d")!.clearRect(0, 0, W, H);
    blobs.current = [];
    washedRef.current = false;
    setWashed(null);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="mt-6 w-full rounded-[14px] border-2 border-dashed border-[#1f3a6b]/40 py-3 text-[13px] font-bold text-[#1f3a6b]">
        🫖 この柄を、自分で注いで染めてみる
      </button>
      {open &&
        createPortal(
          <AnimatePresence>
            <motion.div
              key="pour"
              className="fixed inset-0 z-90 grid place-items-center overflow-y-auto bg-[#2a241c]/55 p-4 font-jp text-[#2a241c] backdrop-blur-[4px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={(e) => e.target === e.currentTarget && setOpen(false)}
            >
              <motion.div className="grid w-[min(720px,100%)] gap-6 rounded-[24px] bg-[#faf6ee] p-6 md:grid-cols-[300px_1fr]" initial={{ y: 30 }} animate={{ y: 0 }}>
                <canvas
                  ref={view}
                  width={W}
                  height={H}
                  className="mx-auto w-full max-w-[300px] cursor-crosshair touch-none rounded-[6px] shadow-inner"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pouring.current = at(e);
                  }}
                  onPointerMove={(e) => pouring.current && (pouring.current = at(e))}
                  onPointerUp={() => (pouring.current = null)}
                />
                <div className="flex flex-col">
                  <p className="font-grotesk text-[11px] font-bold tracking-[0.3em] text-[#b8323a]">CHUSEN</p>
                  <h3 className="mt-2 font-mincho text-[26px] font-extrabold">注いで、洗う。</h3>
                  <p className="mt-3 text-[13px] leading-[1.9] opacity-75">
                    うす茶色の部分は、型紙の上から置いた糊です。布を押さえながらドラッグして染料を注ぎ、「水で洗う」を押してください。糊の下には染料が入らず、柄だけが染まります。
                  </p>
                  <AnimatePresence mode="wait">
                    {washed !== null && (
                      <motion.div key="res" className="mt-5 rounded-[14px] bg-white p-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                        <p className="text-[12px] opacity-60">柄の染まり具合</p>
                        <p className="font-grotesk text-[40px] leading-none font-bold" style={{ color: ink }}>
                          {washed}%
                        </p>
                        <p className="mt-2 text-[13px] leading-[1.8]">
                          {washed >= 85 ? "むらのない、職人の染め上がりです。" : washed >= 50 ? "ところどころの、ぼかしが味になっています。" : "まだ白いところが多いようです。もっと注いでみて。"}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    {washed === null ? (
                      <button onClick={wash} className="rounded-full bg-[#1f3a6b] px-5 py-2.5 text-[13px] font-bold text-white">
                        水で洗う
                      </button>
                    ) : (
                      <button onClick={reset} className="rounded-full bg-[#1f3a6b] px-5 py-2.5 text-[13px] font-bold text-white">
                        もう一枚染める
                      </button>
                    )}
                    <button onClick={() => setOpen(false)} className="rounded-full border border-[#2a241c]/20 px-5 py-2.5 text-[13px] font-bold">
                      とじる
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
