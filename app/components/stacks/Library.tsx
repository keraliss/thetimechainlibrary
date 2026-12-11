import Fuse from "fuse.js";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { books } from "~/lib/books";
import { BitcoinMark } from "~/components/ui/BitcoinMark";
import { StackBook } from "./StackBook";
import { BookCard } from "./BookCard";
import "./library.css";

const topics = [...new Set(books.flatMap((book) => book.topics))].sort();
const languages = [...new Set(books.flatMap((book) => book.language ? [book.language] : []))].sort();
const decades = [...new Set(books.flatMap((book) => book.year ? [String(Math.floor(book.year / 10) * 10)] : []))].sort();
const search = new Fuse(books, { keys: ["title", "subtitle", "authors"], threshold: 0.35 });
const control =
  "min-w-0 rounded-md border border-gold/25 bg-night/80 px-3.5 py-2.5 text-parchment shadow-[inset_0_2px_6px_rgb(0_0_0/0.48)] transition-colors duration-200 hover:border-gold/55 focus-visible:border-candle/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

export function Library() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const selectedTopics = params.getAll("topic");
  const grid = params.get("view") === "grid";
  const sortValue = params.get("sort") ?? "featured";
  const freeOnly = params.get("free") === "1";

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    selectedTopics.length +
    (params.get("level") ? 1 : 0) +
    (params.get("language") ? 1 : 0) +
    (params.get("decade") ? 1 : 0) +
    (freeOnly ? 1 : 0) +
    (sortValue !== "featured" ? 1 : 0);

  function update(key: string, value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true, preventScrollReset: true });
  }

  const results = useMemo(() => {
    const selected = params.getAll("topic");
    const filtered = (query.trim() ? search.search(query).map(({ item }) => item) : [...books]).filter((book) =>
      (!selected.length || selected.some((topic) => book.topics.includes(topic))) &&
      (!params.get("level") || book.level === params.get("level")) &&
      (!params.get("language") || book.language === params.get("language")) &&
      (!params.get("decade") || (book.year != null && String(Math.floor(book.year / 10) * 10) === params.get("decade"))) &&
      (params.get("free") !== "1" || !!book.free_link));
    const sort = params.get("sort") ?? "featured";
    return filtered.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      // Featured: books with a real cover first, then ones with a summary; newest within each.
      if (sort === "featured") {
        const rank = (x: typeof a) => (x.cover ? 0 : x.gist ? 1 : 2);
        const r = rank(a) - rank(b);
        if (r) return r;
      }
      if (a.year == null) return b.year == null ? a.title.localeCompare(b.title) : 1;
      if (b.year == null) return -1;
      return (sort === "oldest" ? a.year - b.year : b.year - a.year) || a.title.localeCompare(b.title);
    });
  }, [params, query]);

  function clear() {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      ["q", "topic", "level", "language", "decade", "free", "sort"].forEach((key) => next.delete(key));
      return next;
    }, { replace: true, preventScrollReset: true });
  }

  return (
    <section
      id="stacks"
      className="relative min-h-screen scroll-mt-4 overflow-x-clip bg-[radial-gradient(ellipse_75%_38%_at_50%_0%,rgb(217_164_65/0.16),transparent_68%),radial-gradient(ellipse_55%_45%_at_12%_35%,rgb(122_74_28/0.18),transparent_70%),radial-gradient(ellipse_55%_45%_at_88%_58%,rgb(86_48_24/0.18),transparent_72%),linear-gradient(180deg,var(--color-night)_0%,var(--color-velvet)_16%,var(--color-mahogany)_52%,var(--color-wood)_100%)] px-4 py-22 sm:px-8 sm:py-26"
    >
      {/* Subtle parchment/film atmosphere */}
      <div aria-hidden="true" className="library-grain absolute inset-0" />
      {/* Soft top golden transition edge from the 3D hall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/35 to-transparent"
      />

      <div className="relative mx-auto max-w-6xl">
        <div className="text-center">
          <p className="inline-flex items-center gap-3 font-heading text-xs tracking-[0.42em] text-gold/90 uppercase">
            <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-transparent to-gold/55" />
            The Stacks
            <span aria-hidden="true" className="h-px w-8 bg-gradient-to-l from-transparent to-gold/55" />
          </p>
          <h2 className="text-engraved mt-4 font-display text-3xl text-parchment sm:text-5xl">
            A world of Bitcoin, bound in books
          </h2>
          <p className="mt-4 text-lg text-parchment/72 italic sm:text-xl">
            Follow your curiosity. Find your next chapter.
          </p>

          {/* Ornamental architectural divider */}
          <div aria-hidden="true" className="mx-auto mt-7 flex max-w-md items-center justify-center gap-3.5">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/45 to-gold/70" />
            <span className="size-1.5 rotate-45 bg-gold/65" />
            <span className="grid size-6 place-items-center rounded-full border border-gold/45 bg-night/70 text-gold shadow-[0_0_14px_rgb(217_164_65/0.2)]">
              <BitcoinMark className="size-3.5" />
            </span>
            <span className="size-1.5 rotate-45 bg-gold/65" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent via-gold/45 to-gold/70" />
          </div>
        </div>

        {/* Mahogany & brushed-brass catalogue desk */}
        <div className="relative mt-11 space-y-6 rounded-lg border border-gold/22 bg-gradient-to-b from-stone/82 via-mahogany/85 to-night/92 p-5 shadow-[inset_0_1px_0_rgb(255_220_150/0.14),inset_0_-1px_0_rgb(0_0_0/0.5),0_24px_60px_-16px_rgb(0_0_0/0.8)] backdrop-blur-sm sm:p-7">
          {/* Subtle brass corner brackets */}
          <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 border-t border-l border-gold/45" />
          <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 size-3.5 border-t border-r border-gold/45" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 size-3.5 border-b border-l border-gold/45" />
          <span aria-hidden="true" className="pointer-events-none absolute right-2.5 bottom-2.5 size-3.5 border-r border-b border-gold/45" />

          {/* Search input with icon & clear action */}
          <label className="group block">
            <span className="font-heading text-xs tracking-[0.24em] text-gold/90 uppercase">Search the library</span>
            <span className="relative mt-2.5 block">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-gold/65 transition-colors duration-200 group-focus-within:text-candle"
              >
                <circle cx="9" cy="9" r="5.75" stroke="currentColor" strokeWidth="1.5" />
                <path d="M13.5 13.5L17.25 17.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => update("q", event.target.value)}
                placeholder="Title, subtitle, or author…"
                className={`${control} block w-full py-3 pr-10 pl-11 text-lg placeholder:text-parchment/40 [&::-webkit-search-cancel-button]:hidden`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => update("q", "")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-parchment/55 transition-colors hover:bg-gold/15 hover:text-candle focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </span>
          </label>

          {/* Topic chips */}
          <fieldset>
            <legend className="mb-2.5 font-heading text-xs tracking-[0.24em] text-gold/90 uppercase">
              Topics <span className="font-body text-sm tracking-normal text-parchment/55 normal-case italic">(match any)</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {topics.map((topic) => {
                const selected = selectedTopics.includes(topic);
                return (
                  <button
                    type="button"
                    key={topic}
                    aria-pressed={selected}
                    onClick={() => {
                      setParams((previous) => {
                        const next = new URLSearchParams(previous);
                        const active = next.getAll("topic");
                        next.delete("topic");
                        (active.includes(topic) ? active.filter((item) => item !== topic) : [...active, topic]).forEach((item) => next.append("topic", item));
                        return next;
                      }, { replace: true, preventScrollReset: true });
                    }}
                    className={`cursor-pointer rounded-full border px-3.5 py-1 text-sm capitalize transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                      selected
                        ? "border-candle/85 bg-gradient-to-b from-candle via-gold to-brass font-medium text-ink shadow-[0_0_16px_rgb(217_164_65/0.35),inset_0_1px_0_rgb(255_248_224/0.6)]"
                        : "border-gold/25 bg-night/55 text-parchment/80 shadow-[inset_0_1px_0_rgb(255_220_150/0.06)] hover:border-gold/65 hover:bg-wood/45 hover:text-candle"
                    }`}
                  >
                    {topic.replaceAll("-", " ")}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Refined select dropdowns with custom brass chevrons */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {([
              ["level", "Level", ["beginner", "intermediate", "advanced"]],
              ["language", "Language", languages],
              ["decade", "Decade", decades],
              ["sort", "Sort", ["featured", "newest", "oldest", "title"]],
            ] as const).map(([key, label, options]) => (
              <label key={key} className="block">
                <span className="font-heading text-xs tracking-[0.22em] text-gold/90 uppercase">{label}</span>
                <span className="relative mt-2 block">
                  <select
                    value={params.get(key) ?? (key === "sort" ? "featured" : "")}
                    onChange={(event) => update(key, event.target.value)}
                    className={`${control} block w-full cursor-pointer appearance-none pr-9 capitalize`}
                  >
                    {key !== "sort" && (
                      <option value="" className="bg-night text-parchment">
                        All {label === "Language" ? "languages" : label === "Decade" ? "decades" : "levels"}
                      </option>
                    )}
                    {options.map((option) => (
                      <option key={option} value={option} className="bg-night text-parchment">
                        {key === "decade"
                          ? `${option}s`
                          : option === "newest"
                            ? "Year: newest"
                            : option === "oldest"
                              ? "Year: oldest"
                              : option === "title"
                                ? "Title A–Z"
                                : option}
                      </option>
                    ))}
                  </select>
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-gold/75"
                  >
                    <path d="M4.25 6.25L8 10L11.75 6.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </label>
            ))}
          </div>

          <div aria-hidden="true" className="ornament-rule opacity-55" />

          {/* Free-to-read toggle switch & clear filters indicator */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="group inline-flex cursor-pointer items-center gap-3 select-none">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(event) => update("free", event.target.checked ? "1" : "")}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="relative h-6 w-11 rounded-full border border-gold/35 bg-night/90 shadow-[inset_0_2px_5px_rgb(0_0_0/0.65)] transition-all duration-200 peer-checked:border-candle/80 peer-checked:bg-gradient-to-r peer-checked:from-brass peer-checked:to-ember peer-checked:shadow-[0_0_16px_rgb(247_147_26/0.38)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold"
              >
                <span
                  className={`absolute top-0.5 left-0.5 size-4.5 rounded-full shadow-[0_1px_4px_rgb(0_0_0/0.65)] transition-transform duration-200 ${
                    freeOnly ? "translate-x-5 bg-parchment" : "translate-x-0 bg-parchment/75 group-hover:bg-candle"
                  }`}
                />
              </span>
              <span className="text-base text-parchment/90 transition-colors group-hover:text-candle">
                Free to read
              </span>
            </label>

            <button
              type="button"
              onClick={clear}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 font-heading text-xs tracking-[0.16em] uppercase transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                activeFilterCount > 0
                  ? "border-gold/60 bg-gold/12 text-candle shadow-[0_0_18px_rgb(217_164_65/0.2)] hover:border-candle hover:bg-gold/20"
                  : "border-transparent text-parchment/45 hover:text-parchment/75"
              }`}
            >
              {activeFilterCount > 0 && (
                <span className="size-1.5 rounded-full bg-ember shadow-[0_0_8px_var(--color-ember)]" aria-hidden="true" />
              )}
              <span>Clear filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-gold/25 px-1.5 py-0.5 text-[10px] leading-none text-candle">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Status bar & brass-framed segmented view control */}
        <div className="mt-9 mb-10 flex flex-wrap items-center justify-between gap-4">
          <p role="status" aria-live="polite" className="text-base text-parchment/75">
            <span className="font-heading text-lg text-gold">{results.length}</span>{" "}
            {results.length === 1 ? "book" : "books"} found
          </p>

          <div
            className="inline-flex items-center gap-1 rounded-md border border-gold/25 bg-night/80 p-1 shadow-[inset_0_2px_6px_rgb(0_0_0/0.6)]"
            role="group"
            aria-label="Library view"
          >
            {(["stacks", "grid"] as const).map((view) => {
              const active = grid === (view === "grid");
              return (
                <button
                  key={view}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update("view", view)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded px-3.5 py-1.5 font-heading text-xs tracking-[0.14em] uppercase transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                    active
                      ? "border border-gold/45 bg-gradient-to-b from-wood-light/80 to-wood/90 text-candle shadow-[inset_0_1px_0_rgb(255_224_160/0.22),0_2px_10px_rgb(0_0_0/0.45)]"
                      : "border border-transparent text-parchment/65 hover:text-parchment"
                  }`}
                >
                  {view === "stacks" ? (
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
                      <path d="M2.5 13h11M4 11V4.5l2-.8V11M7.5 11V3.5l2 .6V11M11 11V5l2-.5V11" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
                      <rect x="2.25" y="2.25" width="4.75" height="4.75" rx="0.8" stroke="currentColor" strokeWidth="1.25" />
                      <rect x="9" y="2.25" width="4.75" height="4.75" rx="0.8" stroke="currentColor" strokeWidth="1.25" />
                      <rect x="2.25" y="9" width="4.75" height="4.75" rx="0.8" stroke="currentColor" strokeWidth="1.25" />
                      <rect x="9" y="9" width="4.75" height="4.75" rx="0.8" stroke="currentColor" strokeWidth="1.25" />
                    </svg>
                  )}
                  <span>{view === "stacks" ? "Stacks" : "Cover grid"}</span>
                </button>
              );
            })}
          </div>
        </div>

        {!results.length ? (
          <div className="mx-auto max-w-lg rounded-lg border border-gold/20 bg-night/55 px-6 py-16 text-center shadow-[inset_0_1px_0_rgb(255_220_150/0.08)]">
            <h3 className="font-heading text-2xl text-parchment">No books on this shelf yet</h3>
            <p className="mt-3 text-parchment/70 italic">Try another search or loosen your filters.</p>
            <button
              type="button"
              onClick={clear}
              className="btn-brass-outline mt-6 inline-flex cursor-pointer items-center justify-center rounded px-5 py-2.5 font-heading text-xs tracking-[0.18em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              Clear filters
            </button>
          </div>
        ) : grid ? (
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
            {results.map((book) => (
              <BookCard key={book.slug} book={book} />
            ))}
          </div>
        ) : (
          <>
            <div className="catalog-shelves">
              {results.map((book) => (
                <StackBook key={book.slug} book={book} />
              ))}
            </div>
            <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-parchment/60">
              <span className="inline-block size-2 rounded-full bg-ember shadow-[0_0_8px_var(--color-ember)]" aria-hidden="true" />
              Free to read
            </p>
          </>
        )}
      </div>
    </section>
  );
}
