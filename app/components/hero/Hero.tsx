import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { stats } from "~/lib/books";
import { Dust } from "./Dust";
import { WALK_DISTANCE } from "./gl/layout";

// three.js is big; load the hall after the page is up (the title shows over the dark meanwhile).
const HallGL = lazy(() => import("./gl/HallGL"));

function useIsSmallScreen() {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    setSmall(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSmall(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return small;
}

// Foreground parallax bokeh dust layer; shifts subtly against the pointer for shallow depth-of-field.
function Layer({ depth, px, py, children }: { depth: number; px: MotionValue<number>; py: MotionValue<number>; children: ReactNode }) {
  const x = useTransform(px, (v) => v * depth * -64);
  const y = useTransform(py, (v) => v * depth * -40);
  return (
    <motion.div className="pointer-events-none absolute inset-[-5%]" style={{ x, y }}>
      {children}
    </motion.div>
  );
}

// Hero scroll progress at which the walk ends, in front of the wall of covers.
const WALK_END = 0.97;
const smoothstep = (t: number) => t * t * (3 - 2 * t);

const rise = {
  hidden: { opacity: 0, y: 26, filter: "blur(4px)" },
  shown: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 1.15, delay: 0.22 + i * 0.18, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const small = useIsSmallScreen();
  // The WebGL hall only exists in the browser; prerendering it at build time fails.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const px = useSpring(pointerX, { stiffness: 36, damping: 20 });
  const py = useSpring(pointerY, { stiffness: 36, damping: 20 });

  // Scrolling glides you down the cathedral nave and through the carved stone doorway to the cover wall.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 28, mass: 0.55 });
  const cam = useTransform(progress, (p) => (reduced ? 0 : WALK_DISTANCE * smoothstep(Math.min(1, p / WALK_END))));
  const titleY = useTransform(scrollYProgress, [0, 0.16], [0, reduced ? 0 : -110]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.12], [1, 0]);
  const titleScale = useTransform(scrollYProgress, [0, 0.15], [1, reduced ? 1 : 0.96]);

  const { scrollYProgress: passed } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const cueOpacity = useTransform(passed, [0.04, 0.08, 0.667, 0.7], [0, 1, 1, 0]);
  const [atWall, setAtWall] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (p) => setAtWall(p > 0.85));

  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerX.set(e.clientX / window.innerWidth - 0.5);
      pointerY.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced, pointerX, pointerY]);

  return (
    <section ref={ref} className={`relative ${reduced ? "h-screen" : "h-[300vh]"}`} aria-label="The Timechain Library">
      <div className="sticky top-0 h-screen overflow-hidden bg-night">
        {mounted && (
          <Suspense fallback={null}>
            <HallGL
              cam={cam}
              small={small}
              lookX={px}
              lookY={py}
              candleCount={small ? 28 : 48}
              bookCount={small ? 7 : 12}
              reduced={reduced}
            />
          </Suspense>
        )}

        {/* Foreground shallow-DOF golden dust bokeh drifting over the hall */}
        <Layer depth={1} px={px} py={py}>
          {!reduced && <Dust count={small ? 10 : 18} />}
        </Layer>

        {/* Cinematic optical vignette & bottom gradient scrim for effortless title legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,transparent_36%,rgb(6_4_9/0.76)_100%)]"
        />
        <motion.div
          aria-hidden="true"
          style={{ opacity: titleOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[62vh] bg-linear-to-t from-[#070509]/92 via-[#09060b]/58 to-transparent"
        />

        {/* Monumental Hero Title Lockup */}
        <motion.div
          className="absolute inset-x-0 bottom-[10vh] flex flex-col items-center px-4 text-center sm:bottom-[12vh]"
          style={{ y: titleY, opacity: titleOpacity, scale: titleScale }}
        >
          <motion.div
            className="flex items-center gap-3 sm:gap-5"
            variants={rise}
            initial="hidden"
            animate="shown"
            custom={0}
          >
            <span aria-hidden="true" className="hidden h-px w-10 bg-linear-to-r from-transparent to-gold/70 sm:block md:w-16" />
            <p className="font-heading text-[11px] tracking-[0.32em] text-gold/90 uppercase drop-shadow-[0_2px_10px_rgb(0_0_0/0.9)] sm:text-xs sm:tracking-[0.44em]">
              <span className="whitespace-nowrap">Est. at the Genesis Block</span>
              <span className="hidden text-gold/60 sm:inline"> · </span>
              <span className="block whitespace-nowrap sm:inline">3 January 2009</span>
            </p>
            <span aria-hidden="true" className="hidden h-px w-10 bg-linear-to-l from-transparent to-gold/70 sm:block md:w-16" />
          </motion.div>

          <motion.h1
            className="mt-4 bg-linear-to-b from-[#fff9eb] via-[#f2dca9] to-[#c48b35] bg-clip-text font-display text-5xl leading-[1.04] tracking-[0.02em] text-transparent drop-shadow-[0_6px_32px_rgb(247_147_26/0.32)] sm:text-7xl lg:text-[5.25rem]"
            variants={rise}
            initial="hidden"
            animate="shown"
            custom={1}
          >
            The Timechain
            <br />
            Library
          </motion.h1>

          <motion.p
            className="mt-4 max-w-xl text-lg text-balance text-parchment/90 italic drop-shadow-[0_2px_12px_rgb(0_0_0/0.85)] sm:text-2xl"
            variants={rise}
            initial="hidden"
            animate="shown"
            custom={2}
          >
            Every book ever written about Bitcoin, gathered in one hall.
          </motion.p>

          <motion.p
            className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-heading text-[11px] tracking-[0.26em] text-parchment/70 uppercase sm:text-xs"
            variants={rise}
            initial="hidden"
            animate="shown"
            custom={3}
          >
            <span className="whitespace-nowrap">{stats.count} volumes</span>
            <span aria-hidden="true" className="text-[9px] text-gold/65">◆</span>
            <span className="whitespace-nowrap">{stats.free} free to read</span>
            <span aria-hidden="true" className="hidden text-[9px] text-gold/65 sm:inline">◆</span>
            <span className="w-full whitespace-nowrap sm:w-auto">
              {stats.firstYear}–{stats.lastYear}
            </span>
          </motion.p>

          <motion.a
            href="#enter-stacks"
            className="group relative mt-8 inline-flex items-center gap-3 overflow-hidden rounded-xs border border-gold/65 bg-night/55 px-9 py-3.5 font-heading text-xs tracking-[0.34em] text-parchment uppercase shadow-[0_12px_36px_rgb(0_0_0/0.65),inset_0_1px_0_rgb(255_224_160/0.22)] backdrop-blur-md transition-all duration-300 hover:border-candle hover:bg-ember/15 hover:text-[#fff6e2] hover:shadow-[0_14px_42px_rgb(247_147_26/0.28),inset_0_1px_0_rgb(255_230_170/0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold sm:text-sm"
            variants={rise}
            initial="hidden"
            animate="shown"
            custom={4}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-candle/18 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
            />
            <span>Enter the stacks</span>
            <span className="inline-block text-gold transition-transform duration-300 group-hover:translate-y-0.5">↓</span>
          </motion.a>

          {!reduced && (
            <motion.p
              className="mt-3.5 text-sm tracking-wide text-parchment/55 italic"
              variants={rise}
              initial="hidden"
              animate="shown"
              custom={5}
            >
              or scroll to walk through the hall
            </motion.p>
          )}
        </motion.div>

        {/* Scroll Guidance Plaque during the walk */}
        {!reduced && (
          <motion.div
            style={{ opacity: cueOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t from-night/90 via-night/45 to-transparent px-4 pt-20 pb-[4.5vh]"
          >
            <div className="flex flex-col items-center rounded-sm border border-gold/40 bg-night/75 px-7 py-3 text-center shadow-[0_16px_48px_rgb(0_0_0/0.8),inset_0_1px_0_rgb(255_220_150/0.15)] backdrop-blur-md sm:px-10">
              <span className="font-heading text-[11px] tracking-[0.4em] text-gold uppercase sm:text-xs">Keep scrolling</span>
              <span className="mt-1 text-base text-parchment/90 italic sm:text-lg">
                {atWall ? "to enter the stacks and browse every book" : "to walk through the hall"}
              </span>
              <span className="mt-1.5 inline-block animate-bounce text-base text-gold/90">↓</span>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
