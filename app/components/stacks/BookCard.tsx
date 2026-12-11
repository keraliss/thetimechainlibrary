import { useState } from "react";
import { Link } from "react-router";
import type { Book } from "~/lib/books";
import { BookCover, backStyle } from "~/components/book/BookCover";

export function BookCard({ book }: { book: Book }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <Link
      to={`/books/${book.slug}`}
      state={{ fromLibrary: true }}
      aria-label={`${book.title} by ${book.authors.join(", ")}. Open book details`}
      className={`catalog-card group block min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold ${flipped ? "is-flipped" : ""}`}
      onClick={(event) => {
        if (window.matchMedia("(hover: none)").matches && !flipped && !event.ctrlKey && !event.metaKey) {
          event.preventDefault();
          setFlipped(true);
        }
      }}
    >
      <div className="catalog-card-inner relative aspect-[2/3]">
        <div className="catalog-front absolute inset-0" aria-hidden="true">
          <BookCover book={book} />
        </div>
        <div
          className="catalog-back absolute inset-0 flex flex-col overflow-hidden rounded-l-[4px] rounded-r-[1.5px] p-2.5 text-sm shadow-[0_18px_36px_-6px_rgb(0_0_0/0.75)]"
          style={{
            ...backStyle(book),
            backgroundImage: [
              "linear-gradient(270deg, rgb(0 0 0 / 0.34) 0%, rgb(0 0 0 / 0.1) 4%, rgb(255 244 218 / 0.12) 6%, transparent 13%)",
              "radial-gradient(ellipse at 65% 20%, rgb(255 240 205 / 0.1) 0%, transparent 60%)",
              "radial-gradient(ellipse at 25% 92%, rgb(0 0 0 / 0.25) 0%, transparent 65%)",
            ].join(", "),
          }}
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto border border-(--accent)/45 p-3 shadow-[inset_0_0_0_2px_rgb(0_0_0/0.06),inset_0_0_0_3px_color-mix(in_srgb,var(--accent)_20%,transparent)]">
            <h3 className="line-clamp-3 font-heading text-sm leading-snug text-(--accent)">{book.title}</h3>
            <span
              aria-hidden="true"
              className="mt-2 block h-px w-10 opacity-50"
              style={{ background: "linear-gradient(90deg, var(--accent), transparent)" }}
            />
            {book.gist && <p className="mt-2.5 line-clamp-4 text-[0.86rem] leading-snug opacity-90">{book.gist}</p>}
            <p className="mt-2.5 line-clamp-2 text-xs italic opacity-85">{book.authors.join(", ")}</p>
            <p className="mt-1.5 text-xs capitalize opacity-75">
              {[book.year ?? "Undated", book.level].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1.5 line-clamp-2 text-xs capitalize opacity-70">
              {book.topics.join(" · ").replaceAll("-", " ")}
            </p>
            {book.free_link && (
              <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-ember">
                <span className="size-1.5 rounded-full bg-ember" aria-hidden="true" />
                Free to read
              </span>
            )}
            <span className="mt-auto flex items-center justify-between border-t border-(--accent)/25 pt-2.5 font-heading text-[11px] tracking-[0.14em] text-(--accent) uppercase">
              <span>Open book</span>
              <span aria-hidden="true">→</span>
            </span>
          </div>
        </div>
      </div>
      <p className="mt-3.5 line-clamp-2 font-heading text-sm leading-snug text-parchment/90 transition-colors duration-200 group-hover:text-candle">
        {book.title}
      </p>
    </Link>
  );
}
