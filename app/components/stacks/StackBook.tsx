import { useId, useState } from "react";
import { Link } from "react-router";
import type { Book } from "~/lib/books";
import { BookCover } from "~/components/book/BookCover";

export function StackBook({ book }: { book: Book }) {
  const [active, setActive] = useState(false);
  const caption = useId();
  return (
    <div className={`catalog-stack-slot ${active ? "is-active" : ""}`}>
      <Link
        to={`/books/${book.slug}`}
        state={{ fromLibrary: true }}
        aria-label={`${book.title} by ${book.authors.join(", ")}. Open book details`}
        aria-describedby={caption}
        className="catalog-stack-book block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        onBlur={() => setActive(false)}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setActive(false);
        }}
        onClick={(event) => {
          if (
            window.matchMedia("(hover: none)").matches &&
            !active &&
            event.detail !== 0 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault();
            setActive(true);
          }
        }}
      >
        <div className="relative z-1">
          <BookCover book={book} />
          {book.free_link && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 size-2 rounded-full bg-ember shadow-[0_0_0_2px_rgb(11_9_13/0.65),0_0_10px_var(--color-ember)]"
            />
          )}
        </div>
      </Link>
      <div id={caption} className="catalog-stack-caption">
        <p className="line-clamp-2 font-heading text-sm leading-snug text-brass-light">{book.title}</p>
        <p className="mt-1 line-clamp-2 text-xs text-parchment/85 italic">{book.authors.join(", ")}</p>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-gold/18 pt-1.5 text-[11px]">
          <span className="font-heading tracking-[0.12em] text-parchment/60">{book.year ?? "Undated"}</span>
          {book.free_link && (
            <span className="inline-flex items-center gap-1 text-ember">
              <span className="size-1.5 rounded-full bg-ember" aria-hidden="true" />
              Free
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
