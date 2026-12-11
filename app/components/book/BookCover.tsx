import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Book } from "~/lib/books";
import { BitcoinMark } from "~/components/ui/BitcoinMark";

const colors: Record<string, string> = {
  economics: "#6b1f1f", technical: "#24305a", programming: "#1f3b2d",
  history: "#6a4414", lightning: "#43205a", philosophy: "#4a1f2a",
  fiction: "#2f3a1c", "self-custody": "#2b3d45",
};

const leatherTextureUrl = `${import.meta.env.BASE_URL}textures/hall/book-cover.webp`;

// Realistic hardcover spine hinge (dark edge wrap -> sharp binding groove -> soft highlight ridge)
// paired with a soft top-left studio sheen and subtle board bevel rim.
const coverFinishStyle: CSSProperties = {
  backgroundImage: [
    "linear-gradient(90deg, rgb(0 0 0 / 0.44) 0%, rgb(0 0 0 / 0.14) 2.6%, rgb(255 245 220 / 0.16) 4.2%, rgb(0 0 0 / 0.36) 5.5%, rgb(255 244 218 / 0.2) 6.9%, rgb(255 244 218 / 0.04) 9.5%, transparent 14%)",
    "linear-gradient(128deg, rgb(255 244 216 / 0.14) 0%, rgb(255 244 216 / 0.03) 26%, transparent 50%, rgb(0 0 0 / 0.18) 100%)",
  ].join(", "),
  boxShadow:
    "inset 0 1px 0 rgb(255 242 212 / 0.24), inset -1px 0 0 rgb(255 236 196 / 0.16), inset 0 -1px 0 rgb(0 0 0 / 0.5)",
};

export function topicColor(book: Book) {
  return colors[book.topics[0]] ?? "#3b2a1a";
}

// The back of a book, matched to its front: the real cover's dominant colour when there is
// one (otherwise the generated cover's topic colour), with dark ink on light covers and
// light ink on dark ones.
export function coverBack(book: Book) {
  const bg = book.cover && book.cover_color ? book.cover_color : topicColor(book);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55;
  return light
    ? { backgroundColor: bg, color: "#26170d", accent: "#7c4b11" }
    : { backgroundColor: bg, color: "#efe3c8", accent: "#dfb054" };
}

// Inline style for a back face: colours, plus the accent as a CSS variable for headings.
export function backStyle(book: Book) {
  const { backgroundColor, color, accent } = coverBack(book);
  return { backgroundColor, color, "--accent": accent } as CSSProperties;
}

// The real cover when we have one. The generated cover is always drawn underneath, so a card
// is never blank while the image loads (or if it fails); the image fades in on top.
export function BookCover({ book }: { book: Book }) {
  const [loaded, setLoaded] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = book.cover && failed !== book.cover;
  // On a prerendered page the image can finish (or fail) loading before React attaches
  // onLoad/onError, and then they never fire: check once on mount.
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (el?.complete) (el.naturalWidth > 0 ? setLoaded : setFailed)(book.cover!);
  }, [book.cover]);
  return (
    <div className="relative aspect-2/3 w-full overflow-hidden rounded-r-[4px] rounded-l-[1.5px] shadow-[0_16px_34px_-6px_rgb(0_0_0/0.72),0_5px_12px_-3px_rgb(0_0_0/0.6),0_1px_0_rgb(255_230_175/0.08)]">
      <GeneratedCover book={book} />
      {showImage && (
        <>
          <img
            ref={img}
            src={book.cover!}
            alt={`Cover of ${book.title}`}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(book.cover!)}
            onError={() => setFailed(book.cover!)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${loaded === book.cover ? "opacity-100" : "opacity-0"}`}
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={coverFinishStyle} />
        </>
      )}
    </div>
  );
}

function CornerFlourish({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={`pointer-events-none absolute size-[clamp(0.65rem,7cqw,1.1rem)] text-gold/70 ${className}`}
      fill="none"
    >
      <path d="M1 12V3.5C1 2.1 2.1 1 3.5 1H12" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4 9V5.2C4 4.5 4.5 4 5.2 4H9" stroke="currentColor" strokeWidth="0.9" opacity="0.7" />
      <rect x="2.2" y="2.2" width="1.6" height="1.6" transform="rotate(45 3 3)" fill="currentColor" />
    </svg>
  );
}

function GeneratedCover({ book }: { book: Book }) {
  return (
    <div
      className="absolute inset-0 flex flex-col @container p-[7%] text-parchment"
      style={{
        backgroundColor: topicColor(book),
        backgroundImage: [
          "radial-gradient(ellipse at 28% 18%, rgb(255 232 182 / 0.14) 0%, transparent 56%)",
          "radial-gradient(ellipse at 78% 88%, rgb(0 0 0 / 0.42) 0%, transparent 65%)",
          "linear-gradient(155deg, rgb(255 255 255 / 0.06) 0%, transparent 40%, rgb(0 0 0 / 0.34) 100%)",
        ].join(", "),
      }}
    >
      {/* Subtle pebbled leather grain from hall texture (kept free of mix-blend-mode for crisp 3D transforms) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.15]"
        style={{
          backgroundImage: `url(${leatherTextureUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />

      {/* Spine crease & subtle specular board finish */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={coverFinishStyle} />

      {/* Outer & inner gold-tooled ornamental frame */}
      <div className="relative flex min-h-0 flex-1 flex-col border border-gold/55 p-[4%] shadow-[inset_0_0_18px_rgb(0_0_0/0.35)]">
        <CornerFlourish className="top-[3%] left-[3%]" />
        <CornerFlourish className="top-[3%] right-[3%] -scale-x-100" />
        <CornerFlourish className="bottom-[3%] left-[3%] -scale-y-100" />
        <CornerFlourish className="right-[3%] bottom-[3%] -scale-x-100 -scale-y-100" />

        <div className="flex min-h-0 flex-1 flex-col items-center justify-between border border-gold/28 px-[8%] py-[10%] text-center">
          <span className="mt-[4%] line-clamp-5 font-heading text-[clamp(0.76rem,7.8cqw,1.35rem)] leading-snug tracking-[0.03em] text-parchment drop-shadow-[0_1px_2px_rgb(0_0_0/0.75)] wrap-anywhere">
            {book.title}
          </span>

          {/* Embossed gold Bitcoin medallion */}
          <span className="relative my-[6%] grid size-[clamp(1.75rem,18cqw,3.15rem)] shrink-0 place-items-center rounded-full border border-gold/75 bg-[radial-gradient(circle_at_35%_30%,rgb(255_224_148/0.22),rgb(0_0_0/0.28)_72%)] text-brass-light shadow-[inset_0_2px_5px_rgb(0_0_0/0.55),0_0_0_3px_rgb(0_0_0/0.18),0_0_0_4px_rgb(217_164_65/0.38),0_0_18px_rgb(217_164_65/0.22)]">
            <BitcoinMark className="size-[60%] drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]" />
          </span>

          <div className="flex w-full flex-col items-center">
            <span aria-hidden="true" className="mb-[8%] h-px w-[48%] bg-gradient-to-r from-transparent via-gold/55 to-transparent" />
            <span className="line-clamp-2 text-[clamp(0.68rem,5.2cqw,0.92rem)] leading-tight text-parchment/85 italic">
              {book.authors.join(", ")}
            </span>
            <span className="mt-[6%] font-heading text-[clamp(0.58rem,4.2cqw,0.75rem)] tracking-[0.22em] text-gold/90 uppercase">
              {book.year ?? "Undated"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
