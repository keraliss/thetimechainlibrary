import type { CSSProperties } from "react";
import { mulberry32 } from "~/lib/random";

const MOTES = (() => {
  const rand = mulberry32(840000);
  return Array.from({ length: 24 }, () => ({
    left: rand() * 100,
    top: 45 + rand() * 55,
    size: 2.2 + rand() * 3.8,
    duration: 14 + rand() * 14,
    delay: -rand() * 26,
    dx: `${(rand() - 0.5) * 140}px`,
  }));
})();

// Soft foreground shallow-depth-of-field bokeh dust specks drifting across the lens.
export function Dust({ count }: { count: number }) {
  return (
    <>
      {MOTES.slice(0, count).map((m, i) => (
        <span
          key={i}
          className="mote absolute rounded-full bg-[#ffe0a8]/75 blur-[0.8px]"
          style={
            {
              left: `${m.left}%`,
              top: `${m.top}%`,
              width: m.size,
              height: m.size,
              boxShadow: "0 0 10px rgb(255 196 107 / 0.7)",
              animationDuration: `${m.duration}s`,
              animationDelay: `${m.delay}s`,
              "--dx": m.dx,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}
