"use client";

import { canvasDpr } from "@/lib/device";
import { Canvas, type CanvasProps } from "@react-three/fiber";

// 画面に固定した背景 Canvas。イベントは body で受けるので、上に重なる HTML があってもマウス位置を拾える。
// gl にオブジェクトを渡したときは既定値に上書きで重ねる（丸ごと置き換えると powerPreference が消えるため）
export default function FixedCanvas({ children, gl, ...props }: CanvasProps) {
  const base = { antialias: false, powerPreference: "high-performance" as const };
  // 高さは lvh（アドレスバーが引っ込んだ状態の高さ）で固定。inset-0 だとバーの出入りのたびに Canvas がリサイズされて点滅する
  return (
    <div className="fixed left-0 top-0 z-0 h-[100lvh] w-full">
      <Canvas
        dpr={canvasDpr(1.75)}
        gl={gl && typeof gl === "object" && !("domElement" in gl) ? { ...base, ...gl } : (gl ?? base)}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
        {...props}
        onCreated={(state) => {
          // コンテキストが落ちても preventDefault しておけば自動で復帰できる（しないと真っ黒のままになる）
          state.gl.domElement.addEventListener("webglcontextlost", (e) => e.preventDefault());
          props.onCreated?.(state);
        }}
      >
        {children}
      </Canvas>
    </div>
  );
}
