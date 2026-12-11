import { useState } from "react";
import type { Book } from "~/lib/books";
import { BookCover, backStyle } from "./BookCover";
import "./flipping-cover.css";

export function FlippingCover({ book }: { book: Book }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="w-full">
      <button
        type="button"
        className={`book-flip relative block aspect-2/3 w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold ${flipped ? "is-flipped" : ""}`}
        aria-label={`About ${book.title}. Tap to turn the cover.`}
        aria-pressed={flipped}
        onClick={() => setFlipped(!flipped)}
      >
        <span className="book-flip-front absolute inset-0">
          <BookCover book={book} />
        </span>
        <span
          className="book-flip-back absolute inset-0 flex flex-col overflow-hidden rounded-l-[4px] rounded-r-[1.5px] p-4 shadow-[0_20px_42px_-6px_rgb(0_0_0/0.78),inset_-8px_0_16px_rgb(0_0_0/0.38)]"
          style={{
            ...backStyle(book),
            backgroundImage: [
              "linear-gradient(270deg, rgb(0 0 0 / 0.36) 0%, rgb(0 0 0 / 0.12) 3%, rgb(255 245 220 / 0.12) 4.6%, rgb(0 0 0 / 0.28) 6%, rgb(255 245 220 / 0.12) 7.4%, transparent 13%)",
              "radial-gradient(ellipse at 70% 18%, rgb(255 240 205 / 0.1) 0%, transparent 60%)",
              "radial-gradient(ellipse at 25% 90%, rgb(0 0 0 / 0.25) 0%, transparent 65%)",
            ].join(", "),
          }}
        >
          <span className="relative flex min-h-0 flex-1 flex-col justify-center overflow-y-auto border border-(--accent)/45 p-5 shadow-[inset_0_0_0_3px_rgb(0_0_0/0.06),inset_0_0_0_4px_color-mix(in_srgb,var(--accent)_22%,transparent)]">
            <span className="font-heading text-xs tracking-[0.26em] text-(--accent) uppercase opacity-90">
              Back cover
            </span>
            <span className="mt-1.5 font-heading text-xl text-(--accent)">
              About this book
            </span>
            <span
              aria-hidden="true"
              className="mt-3 block h-px w-16 opacity-55"
              style={{ background: "linear-gradient(90deg, var(--accent), transparent)" }}
            />
            {book.gist ? (
              <span className="mt-4 text-[1.06rem] leading-relaxed">{book.gist}</span>
            ) : (
              <>
                {book.subtitle && <span className="mt-4 text-lg leading-snug italic">{book.subtitle}</span>}
                <span className="mt-4 text-sm capitalize opacity-85">
                  {book.topics.join(" · ").replaceAll("-", " ")}
                </span>
                <span className="mt-5 text-sm italic opacity-70">No summary yet.</span>
              </>
            )}
          </span>
        </span>
      </button>
      {/* Soft elliptical grounded shadow resting beneath the book on the reading-room stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto mt-3.5 h-5 w-[84%] rounded-full bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.78)_0%,rgb(0_0_0/0.32)_52%,transparent_76%)] blur-[3px]"
      />
      <p className="mt-3 flex items-center justify-center gap-2 text-center font-heading text-[11px] tracking-[0.18em] text-parchment/50 uppercase">
        <svg viewBox="0 0 20 20" className="size-3.5 text-gold/70" fill="none" aria-hidden="true">
          <path
            d="M4.5 7.5A6.5 6.5 0 0 1 15.8 6M15.8 6V2.8M15.8 6H12.6M15.5 12.5A6.5 6.5 0 0 1 4.2 14M4.2 14v3.2M4.2 14h3.2"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{flipped ? "Tap cover to turn back" : "Hover or tap cover to read summary"}</span>
      </p>
    </div>
  );
}
