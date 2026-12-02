"use client";

import { Canvas, type CanvasProps } from "@react-three/fiber";

// 画面に固定した背景 Canvas。イベントは body で受けるので、上に重なる HTML があってもマウス位置を拾える。
// gl にオブジェクトを渡したときは既定値に上書きで重ねる（丸ごと置き換えると powerPreference が消えるため）
export default function FixedCanvas({ children, gl, ...props }: CanvasProps) {
  const base = { antialias: false, powerPreference: "high-performance" as const };
  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        dpr={[1, 1.75]}
        gl={gl && typeof gl === "object" && !("domElement" in gl) ? { ...base, ...gl } : (gl ?? base)}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
        {...props}
      >
        {children}
      </Canvas>
    </div>
  );
}
