import { motion } from "motion/react";
import { Link } from "react-router";
import { leaveStacks } from "~/lib/stacksMode";
import { BitcoinMark } from "./BitcoinMark";

// Shown once you're in the stacks and on book pages. The logo takes you home, to the top of the hall.
export function SiteNav() {
  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-50 border-b border-gold/12 bg-night/80 shadow-[0_12px_34px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_225_165/0.06)] backdrop-blur-md"
    >
      <nav className="mx-auto flex h-15 max-w-6xl items-center justify-between px-4 sm:px-8">
        <Link
          to="/"
          onClick={(event) => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) leaveStacks();
          }}
          className="group flex items-center gap-3 rounded-sm py-1 font-heading text-xs tracking-[0.22em] text-parchment/95 uppercase transition-colors duration-200 hover:text-candle focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold sm:text-sm"
        >
          <span className="relative grid size-8 place-items-center rounded-full border border-gold/30 bg-gradient-to-b from-wood-light/45 to-night/90 shadow-[inset_0_1px_0_rgb(255_224_160/0.22),0_0_14px_rgb(247_147_26/0.14)] transition-all duration-300 group-hover:border-candle/65 group-hover:shadow-[inset_0_1px_0_rgb(255_235_190/0.38),0_0_20px_rgb(247_147_26/0.4)]">
            <BitcoinMark className="h-[18px] w-[18px] text-ember transition-transform duration-300 group-hover:scale-105 group-hover:text-candle" />
          </span>
          <span className="text-engraved transition-all duration-300 group-hover:drop-shadow-[0_0_12px_rgb(255_207_122/0.32)]">
            The Timechain Library
          </span>
        </Link>
        <span
          aria-hidden="true"
          className="hidden items-center gap-2 font-heading text-[10px] tracking-[0.28em] text-gold/45 uppercase sm:inline-flex"
        >
          <span className="h-px w-6 bg-gradient-to-r from-transparent to-gold/35" />
          Est. Block 0
        </span>
      </nav>
      {/* Layered antique-brass hairline accent along the bottom edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1/4 -bottom-px h-px bg-gradient-to-r from-transparent via-candle/45 to-transparent blur-[1px]"
      />
    </motion.header>
  );
}
