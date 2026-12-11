import { motion, useReducedMotion } from "motion/react";
import { data, isRouteErrorResponse, Link, useLocation, useNavigate } from "react-router";
import type { Route } from "./+types/book";
import { amazonLink, books, findLinks, getBook, infoLink } from "~/lib/books";
import { enterStacks } from "~/lib/stacksMode";
import { FlippingCover } from "~/components/book/FlippingCover";
import { BookCover } from "~/components/book/BookCover";
import { SiteNav } from "~/components/ui/SiteNav";

// Runs at build time to prerender each book page; in the browser, clientLoader reads the same
// bundled data, so navigating between books never fetches anything.
function load(slug: string) {
  const book = getBook(slug);
  if (!book) throw data(null, { status: 404 });
  return { book };
}

export function loader({ params }: Route.LoaderArgs) {
  return load(params.slug);
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  return load(params.slug);
}

export function meta({ data: loaderData }: Route.MetaArgs) {
  const book = loaderData?.book;
  return [
    { title: `${book?.title ?? "Book not found"} · The Timechain Library` },
    { name: "description", content: book ? `${book.title}${book.subtitle ? `: ${book.subtitle}` : ""} by ${book.authors.join(", ")}. Explore this Bitcoin book and discover related reading at The Timechain Library.` : "Find your next Bitcoin book in The Timechain Library." },
  ];
}

const background =
  "relative min-h-screen overflow-x-clip bg-[radial-gradient(ellipse_62%_42%_at_22%_18%,rgb(217_164_65/0.16),transparent_65%),radial-gradient(ellipse_55%_45%_at_82%_12%,rgb(122_74_28/0.15),transparent_68%),linear-gradient(145deg,var(--color-wood)_0%,var(--color-mahogany)_38%,var(--color-velvet)_72%,var(--color-night)_100%)] px-5 pt-24 pb-16 text-parchment sm:px-10 sm:pt-28 sm:pb-24";
const ctaBase =
  "inline-flex items-center justify-center gap-1.5 rounded-md px-6 py-3 font-heading text-sm tracking-[0.1em] uppercase focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold";
const primaryCta = `${ctaBase} btn-gilded font-semibold`;
const secondaryCta = `${ctaBase} btn-brass-outline`;
const quiet =
  "text-brass-light underline decoration-gold/45 underline-offset-4 transition-colors hover:text-candle hover:decoration-candle focus-visible:outline-2 focus-visible:outline-gold";

export default function BookPage({ loaderData }: Route.ComponentProps) {
  const { book } = loaderData;
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const find = findLinks(book);
  const amazon = amazonLink(book);
  const info = infoLink(book);
  // One way to buy: the book's Amazon page, else its own link, else an Amazon search (most books
  // we couldn't find on amazon.in aren't sold there, so a search would mostly show other books),
  // else a comparison of sellers.
  const buy = amazon?.direct ? { href: amazon.href, label: "Buy on Amazon", sponsored: true }
    : info ? { href: info, label: "Get the book", sponsored: false }
    : amazon ? { href: amazon.href, label: "Find on Amazon", sponsored: true }
    : { href: find.sellers, label: "Find a copy", sponsored: false };
  const related = books.filter((candidate) => candidate.slug !== book.slug && candidate.topics.some((topic) => book.topics.includes(topic)))
    .sort((a, b) => Number(b.authors.some((author) => book.authors.includes(author))) - Number(a.authors.some((author) => book.authors.includes(author))) || a.title.localeCompare(b.title)).slice(0, 6);
  const entrance = {
    initial: { opacity: 0, y: reduceMotion ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduceMotion ? 0.15 : 0.6, ease: [0.22, 1, 0.36, 1] as const },
  };
  return (
    <main className={background}>
      <div aria-hidden="true" className="library-grain absolute inset-0" />
      <SiteNav />
      <div className="relative mx-auto max-w-6xl">
        <Link
          to="/#stacks"
          className="group inline-flex items-center gap-2 font-heading text-xs tracking-[0.2em] text-gold/90 uppercase transition-colors hover:text-candle focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          onClick={(event) => {
            enterStacks();
            if (location.state?.fromLibrary && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
              event.preventDefault();
              navigate(-1);
            }
          }}
        >
          <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1">←</span>
          <span>Back to the library</span>
        </Link>

        <div className="mt-10 grid min-w-0 items-center gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] md:gap-16 lg:gap-20">
          {/* Candlelit reading-room stage behind the physical book */}
          <motion.div {...entrance} className="relative mx-auto w-full max-w-xs md:max-w-sm">
            {/* Warm overhead candlelit spotlight halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-12 -top-14 -bottom-8 rounded-full bg-[radial-gradient(ellipse_at_50%_38%,rgb(255_204_112/0.24)_0%,rgb(217_164_65/0.1)_42%,transparent_72%)] blur-xl"
            />
            <div className="relative">
              <FlippingCover key={book.slug} book={book} />
            </div>
          </motion.div>

          <motion.div
            {...entrance}
            transition={{ ...entrance.transition, delay: reduceMotion ? 0 : 0.08 }}
            className="min-w-0 self-center"
          >
            <p className="inline-flex items-center gap-3 font-heading text-xs tracking-[0.34em] text-gold/90 uppercase">
              <span aria-hidden="true" className="h-px w-6 bg-gold/55" />
              From the stacks
            </p>
            <h1 className="text-engraved mt-4 font-display text-3xl leading-tight text-parchment [overflow-wrap:anywhere] sm:text-5xl">
              {book.title}
            </h1>
            {book.subtitle && (
              <p className="mt-4 text-xl leading-snug text-parchment/72 italic sm:text-2xl">
                {book.subtitle}
              </p>
            )}
            <p className="mt-5 text-xl text-brass-light/95">
              <span className="text-parchment/60 italic">By</span> {book.authors.join(", ")}
            </p>
            {book.gist && (
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-parchment/82">
                {book.gist}
              </p>
            )}

            {/* Metadata strip with antique-gold hairline dividers */}
            <div className="mt-8">
              <div aria-hidden="true" className="ornament-rule opacity-70" />
              <dl className="grid grid-cols-3 divide-x divide-gold/18 py-5">
                {([
                  ["Published", book.year ?? "Unknown"],
                  ["Language", book.language ?? "Unknown"],
                  ["Level", book.level ?? "Unspecified"],
                ] as const).map(([label, value], index) => (
                  <div key={label} className={index === 0 ? "pr-3" : index === 1 ? "px-3 sm:px-5" : "pl-3 sm:pl-5"}>
                    <dt className="font-heading text-[11px] tracking-[0.22em] text-gold/85 uppercase">
                      {label}
                    </dt>
                    <dd className="mt-1.5 text-base break-words text-parchment capitalize sm:text-lg">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div aria-hidden="true" className="ornament-rule opacity-70" />
            </div>

            <ul aria-label="Topics" className="mt-6 flex flex-wrap gap-2">
              {book.topics.map((topic) => (
                <li
                  key={topic}
                  className="rounded-full border border-gold/28 bg-night/50 px-3.5 py-1 text-sm text-parchment/82 capitalize shadow-[inset_0_1px_0_rgb(255_220_150/0.06)]"
                >
                  {topic.replaceAll("-", " ")}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3.5">
              {book.free_link && (
                <a href={book.free_link} target="_blank" rel="noopener noreferrer" className={primaryCta}>
                  <span>Read free</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
              <a
                href={buy.href}
                target="_blank"
                rel={`${buy.sponsored ? "sponsored " : ""}noopener noreferrer`}
                className={book.free_link ? secondaryCta : primaryCta}
              >
                <span>{buy.label}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            {book.free_link && book.free_link_note && (
              <p className="mt-3.5 text-sm text-parchment/65 italic">{book.free_link_note}</p>
            )}
            <p className="mt-4 text-sm text-parchment/68">
              {buy.href !== find.sellers ? (
                <>
                  <a href={find.sellers} target="_blank" rel="noopener noreferrer" className={quiet}>
                    Compare sellers
                  </a>{" "}
                  ·{" "}
                </>
              ) : (
                "Compares new and used sellers. "
              )}
              Or borrow it:{" "}
              <a href={find.library} target="_blank" rel="noopener noreferrer" className={quiet}>
                a library near you
              </a>{" "}
              ·{" "}
              <a href={find.openLibrary} target="_blank" rel="noopener noreferrer" className={quiet}>
                Open Library
              </a>
            </p>
            {buy.sponsored && (
              <p className="mt-2.5 text-xs text-parchment/50">
                As an Amazon Associate, we earn from qualifying purchases.
              </p>
            )}
            {book.companion_repo && (
              <a
                href={book.companion_repo}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-1.5 font-heading text-xs tracking-[0.18em] text-gold uppercase underline decoration-gold/45 underline-offset-4 transition-colors hover:text-candle hover:decoration-candle focus-visible:outline-2 focus-visible:outline-gold"
              >
                Companion code ↗
              </a>
            )}
          </motion.div>
        </div>

        {related.length > 0 && (
          <section className="mt-24 pt-12" aria-labelledby="related-title">
            <div aria-hidden="true" className="ornament-rule mb-12 opacity-80" />
            <p className="inline-flex items-center gap-3 font-heading text-xs tracking-[0.32em] text-gold/85 uppercase">
              <span aria-hidden="true" className="h-px w-6 bg-gold/50" />
              Keep exploring
            </p>
            <h2 id="related-title" className="text-engraved mt-3 font-heading text-2xl text-parchment sm:text-3xl">
              Nearby on the shelves
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
              {related.map((candidate) => (
                <Link
                  key={candidate.slug}
                  to={`/books/${candidate.slug}`}
                  className="group relative min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
                >
                  <div className="relative transition-transform duration-300 ease-out group-hover:-translate-y-1.5 motion-reduce:transform-none">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-2 rounded-lg bg-[radial-gradient(ellipse_at_center,rgb(255_204_112/0.22),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    />
                    <div className="relative">
                      <BookCover book={candidate} />
                    </div>
                  </div>
                  <h3 className="mt-3.5 line-clamp-2 font-heading text-sm leading-snug text-brass-light transition-colors duration-200 group-hover:text-candle">
                    {candidate.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-parchment/65 italic">
                    {candidate.authors.join(", ")}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className={`${background} grid place-items-center`}>
      <div aria-hidden="true" className="library-grain absolute inset-0" />
      <SiteNav />
      <div className="relative max-w-lg rounded-lg border border-gold/25 bg-night/65 px-8 py-12 text-center shadow-[inset_0_1px_0_rgb(255_220_150/0.12),0_24px_60px_-16px_rgb(0_0_0/0.8)] backdrop-blur-sm">
        <p className="font-heading text-xs tracking-[0.34em] text-gold uppercase">The Timechain Library</p>
        <h1 className="text-engraved mt-5 font-display text-3xl text-parchment">
          {missing ? "This book has wandered off" : "We couldn’t open this book"}
        </h1>
        <p className="mt-4 text-lg text-parchment/72 italic">
          {missing
            ? "We couldn’t find that title in our catalog. There are plenty of other stories waiting on the shelves."
            : "Please try again, or return to the stacks to find another title."}
        </p>
        <Link to="/#stacks" onClick={enterStacks} className={`${primaryCta} mt-8`}>
          Back to the library
        </Link>
      </div>
    </main>
  );
}
