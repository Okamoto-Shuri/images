import { useMemo } from "react";
import { PAL, toPaths, type Grid } from "./pixel";

/** ドット絵を SVG で描く。色ごとに1本のパスにまとめ、拡大してもにじまないよう crispEdges にする */
export default function Sprite({ grid, className = "", flip = false }: { grid: Grid; className?: string; flip?: boolean }) {
  const paths = useMemo(() => toPaths(grid), [grid]);
  const w = grid[0].length;
  const h = grid.length;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} shapeRendering="crispEdges" aria-hidden>
      <g transform={flip ? `translate(${w} 0) scale(-1 1)` : undefined}>
        {Object.entries(paths).map(([c, d]) => (
          <path key={c} d={d} fill={PAL[c]} />
        ))}
      </g>
    </svg>
  );
}
