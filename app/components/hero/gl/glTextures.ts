import * as THREE from "three";
import { BITCOIN_PATH } from "~/components/ui/BitcoinMark";
import { books } from "~/lib/books";
import { COVER_WALL } from "./layout";

// Loads bespoke Nano Banana architectural WebP textures, derives fast grayscale bump maps
// on offscreen canvases (zero extra network payload), and paints the dynamic inscription
// and real-covers gallery wall.

const BASE = import.meta.env.BASE_URL;
const texUrl = (name: string) => `${BASE}textures/hall/${name}`;

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext("2d")!] as const;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeTexture(
  source: HTMLImageElement | HTMLCanvasElement,
  opts: { repeatX?: number; repeatY?: number; srgb?: boolean; wrap?: boolean } = {},
) {
  const t = new THREE.Texture(source);
  t.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (opts.wrap || opts.repeatX || opts.repeatY) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  t.needsUpdate = true;
  return t;
}

// Fast luminance-based bump map computed client-side so stone mortar, oak moldings, leather
// grain, and gold book spine bands catch flickering candlelight with real specular relief.
function deriveBumpCanvas(img: HTMLImageElement, size = 512, contrast = 1.45) {
  const [c, ctx] = canvas(size, size);
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

// Masks the circular stained-glass rose window cleanly so its pure-black surround becomes
// transparent around the outer carved stone rim.
function roseWindowCanvas(img: HTMLImageElement) {
  const size = 1024;
  const [c, ctx] = canvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.478;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, 0, 0, size, size);
  ctx.restore();
  return c;
}

function radialCanvas(size: number, stops: [number, string][]) {
  const [c, ctx] = canvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// Aged cream parchment leaf with faint printed text columns & warm deckled margins
function parchmentPageCanvas() {
  const [c, ctx] = canvas(256, 384);
  const bg = ctx.createLinearGradient(0, 0, 256, 384);
  bg.addColorStop(0, "#f5ead2");
  bg.addColorStop(0.55, "#ead9b7");
  bg.addColorStop(1, "#d5be92");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 384);

  // Subtle gutter shadow along the spine edge
  const gutter = ctx.createLinearGradient(0, 0, 48, 0);
  gutter.addColorStop(0, "rgb(45 26 12 / 0.36)");
  gutter.addColorStop(1, "rgb(45 26 12 / 0)");
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, 48, 384);

  // Faint antique typography lines so open flying books feel genuinely inscribed
  ctx.fillStyle = "rgb(72 52 32 / 0.24)";
  for (let y = 44; y < 340; y += 11) {
    const lineW = y % 77 === 0 ? 120 : 164 + ((y * 37) % 24);
    ctx.fillRect(36, y, Math.min(lineW, 188), 3);
  }
  // Thin ornamental header rule
  ctx.fillStyle = "rgb(140 96 42 / 0.32)";
  ctx.fillRect(36, 26, 184, 1.5);
  return c;
}

// ---------- the floating inscription ----------

const bitcoin = new Path2D(BITCOIN_PATH);
export const INSCRIPTION_ASPECT = 2560 / 760;

async function inscriptionCanvas() {
  await Promise.all([
    document.fonts.load('600 84px "Cinzel"'),
    document.fonts.load('700 196px "Cinzel"'),
  ]).catch(() => {});

  const [c, ctx] = canvas(2560, 760);
  const cx = c.width / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  const lines = [
    { text: "YOUR ONE-STOP LIBRARY", font: '600 78px "Cinzel", Georgia, serif', spacing: "34px", x: cx + 17, y: 185 },
    { text: "for every Bitcoin book", font: '700 188px "Cinzel", Georgia, serif', spacing: "4px", x: cx, y: 428 },
  ];

  const set = (l: (typeof lines)[number]) => {
    ctx.font = l.font;
    ctx.letterSpacing = l.spacing;
  };

  // Soft dark readability halo over the sunlit stained-glass corridor
  ctx.shadowColor = "rgb(6 4 6 / 0.96)";
  ctx.shadowBlur = 76;
  ctx.fillStyle = "rgb(10 7 6 / 0.78)";
  for (const l of lines) {
    set(l);
    ctx.fillText(l.text, l.x, l.y);
    ctx.fillText(l.text, l.x, l.y);
  }

  // Luminous antique-gold lettering
  ctx.shadowColor = "rgb(247 147 26 / 0.45)";
  ctx.shadowBlur = 32;
  set(lines[0]);
  ctx.fillStyle = "rgb(228 184 96 / 0.96)";
  ctx.fillText(lines[0].text, lines[0].x, lines[0].y);

  set(lines[1]);
  const g = ctx.createLinearGradient(0, 240, 0, 445);
  g.addColorStop(0, "#fff8e6");
  g.addColorStop(0.45, "#f3dfb2");
  g.addColorStop(1, "#c8903a");
  ctx.fillStyle = g;
  ctx.fillText(lines[1].text, lines[1].x, lines[1].y);

  // Ornamental architectural filigree rule with central Bitcoin medallion
  ctx.shadowBlur = 16;
  const ry = 556;
  const lineGradL = ctx.createLinearGradient(cx - 600, ry, cx - 74, ry);
  lineGradL.addColorStop(0, "rgb(217 164 65 / 0)");
  lineGradL.addColorStop(0.5, "rgb(217 164 65 / 0.65)");
  lineGradL.addColorStop(1, "rgb(255 214 128 / 0.95)");
  ctx.strokeStyle = lineGradL;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 600, ry);
  ctx.lineTo(cx - 74, ry);
  ctx.stroke();

  const lineGradR = ctx.createLinearGradient(cx + 74, ry, cx + 600, ry);
  lineGradR.addColorStop(0, "rgb(255 214 128 / 0.95)");
  lineGradR.addColorStop(0.5, "rgb(217 164 65 / 0.65)");
  lineGradR.addColorStop(1, "rgb(217 164 65 / 0)");
  ctx.strokeStyle = lineGradR;
  ctx.beginPath();
  ctx.moveTo(cx + 74, ry);
  ctx.lineTo(cx + 600, ry);
  ctx.stroke();

  // Small filigree diamonds flanking the emblem
  ctx.fillStyle = "rgb(245 202 112 / 0.9)";
  for (const dx of [-88, 88]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, ry - 8);
    ctx.lineTo(cx + dx + 8, ry);
    ctx.lineTo(cx + dx, ry + 8);
    ctx.lineTo(cx + dx - 8, ry);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, ry);
  ctx.rotate((14 * Math.PI) / 180);
  ctx.scale(2.7, 2.7);
  ctx.translate(-12, -12);
  ctx.fillStyle = "rgb(242 192 92)";
  ctx.fill(bitcoin, "evenodd");
  ctx.restore();
  return c;
}

// ---------- the illuminated inner sanctum cover wall ----------

async function coverWallCanvas() {
  await document.fonts.load('600 32px "Cinzel"').catch(() => {});
  const s = 1.25;
  const W = COVER_WALL.w;
  const H = COVER_WALL.h;
  const [c, ctx] = canvas(W * s, H * s);
  ctx.scale(s, s);

  // Deep mahogany library panelling
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#140c09");
  bg.addColorStop(0.48, "#22140e");
  bg.addColorStop(1, "#0f0908");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Recessed dark oak wainscoting verticals
  for (let x = 80; x < W; x += 180) {
    ctx.fillStyle = "rgb(0 0 0 / 0.34)";
    ctx.fillRect(x, 0, 4, H);
    ctx.fillStyle = "rgb(255 205 130 / 0.05)";
    ctx.fillRect(x + 4, 0, 2, H);
  }

  // Overhead warm brass gallery-lamp illumination cones
  for (const lx of [W * 0.25, W * 0.5, W * 0.75]) {
    const lamp = ctx.createRadialGradient(lx, 40, 20, lx, H * 0.42, W * 0.36);
    lamp.addColorStop(0, "rgb(255 194 98 / 0.22)");
    lamp.addColorStop(0.55, "rgb(247 147 26 / 0.09)");
    lamp.addColorStop(1, "rgb(247 147 26 / 0)");
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, W, H);
  }

  // Carved header frieze "THE STACKS" with filigree rules
  ctx.textAlign = "center";
  ctx.font = '600 30px "Cinzel", Georgia, serif';
  ctx.letterSpacing = "20px";
  ctx.fillStyle = "rgb(235 192 108 / 0.94)";
  ctx.shadowColor = "rgb(247 147 26 / 0.5)";
  ctx.shadowBlur = 18;
  ctx.fillText("THE STACKS", W / 2 + 10, 96);
  ctx.shadowBlur = 0;

  ctx.strokeStyle = "rgb(217 164 65 / 0.38)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W * 0.26, 86);
  ctx.lineTo(W * 0.38, 86);
  ctx.moveTo(W * 0.62, 86);
  ctx.lineTo(W * 0.74, 86);
  ctx.stroke();

  const withCovers = books.filter((b) => b.cover);
  const cols = 9;
  const rows = 2;
  const bw = 152;
  const bh = 228;
  const gap = 46;
  const rowH = bh + 98;
  const x0 = (W - (cols * bw + (cols - 1) * gap)) / 2;
  const imgs = await Promise.all(withCovers.slice(0, cols * rows).map((b) => loadImage(b.cover!)));

  for (let r = 0; r < rows; r++) {
    const shelfY = 176 + r * rowH + bh;

    // Soft warm backlight glow behind each row of books
    const rowGlow = ctx.createLinearGradient(0, shelfY - bh - 20, 0, shelfY);
    rowGlow.addColorStop(0, "rgb(255 186 90 / 0.06)");
    rowGlow.addColorStop(1, "rgb(0 0 0 / 0.38)");
    ctx.fillStyle = rowGlow;
    ctx.fillRect(x0 - 44, shelfY - bh - 16, W - 2 * (x0 - 44), bh + 16);

    for (let i = 0; i < cols; i++) {
      const img = imgs[r * cols + i];
      if (!img) continue;
      const x = x0 + i * (bw + gap);

      // Grounded drop shadow
      ctx.shadowColor = "rgb(0 0 0 / 0.78)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(img, x, shelfY - bh, bw, bh);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Subtle bookbinding spine crease + studio rim light
      const sheen = ctx.createLinearGradient(x, shelfY - bh, x + 20, shelfY - bh);
      sheen.addColorStop(0, "rgb(0 0 0 / 0.38)");
      sheen.addColorStop(0.35, "rgb(255 240 200 / 0.14)");
      sheen.addColorStop(1, "rgb(0 0 0 / 0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(x, shelfY - bh, 20, bh);

      ctx.strokeStyle = "rgb(255 230 180 / 0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, shelfY - bh + 0.5, bw - 1, bh - 1);
    }

    // Sculpted dark oak shelf plank with lit bevel lip + brass trim + cast shadow below
    const sx = x0 - 48;
    const sw = W - 2 * sx;
    const cast = ctx.createLinearGradient(0, shelfY + 18, 0, shelfY + 56);
    cast.addColorStop(0, "rgb(0 0 0 / 0.72)");
    cast.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.fillStyle = cast;
    ctx.fillRect(sx, shelfY + 18, sw, 38);

    const plank = ctx.createLinearGradient(0, shelfY, 0, shelfY + 20);
    plank.addColorStop(0, "#754c29");
    plank.addColorStop(0.18, "#472b18");
    plank.addColorStop(0.85, "#26150b");
    plank.addColorStop(1, "#120a06");
    ctx.fillStyle = plank;
    ctx.fillRect(sx, shelfY, sw, 20);

    // Subtle inlaid antique-brass trim line along the shelf face
    ctx.fillStyle = "rgb(217 164 65 / 0.35)";
    ctx.fillRect(sx, shelfY + 1, sw, 1.5);
  }

  // Deep atmospheric vignette around outer edges
  const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.6);
  edge.addColorStop(0, "rgb(11 9 13 / 0)");
  edge.addColorStop(1, "rgb(8 6 10 / 0.92)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  return c;
}

// ---------- loader & disposal ----------

export type HallTextures = Awaited<ReturnType<typeof loadHallTextures>>;

export async function loadHallTextures() {
  const [
    bookcaseImg,
    stoneFloorImg,
    runnerImg,
    roseWindowImg,
    stoneWallImg,
    bookCoverImg,
  ] = await Promise.all([
    loadImage(texUrl("bookcase.webp")),
    loadImage(texUrl("stone-floor.webp")),
    loadImage(texUrl("runner.webp")),
    loadImage(texUrl("rose-window.webp")),
    loadImage(texUrl("stone-wall.webp")),
    loadImage(texUrl("book-cover.webp")),
  ]);

  // Paint the floating inscription (awaits Cinzel webfont) & 18-cover sanctum wall in the
  // background so the main 3D cathedral hall mounts immediately!
  const [placeholder] = canvas(16, 16);
  const inscriptionTex = makeTexture(placeholder);
  const coverWallTex = makeTexture(placeholder);
  let disposed = false;
  inscriptionCanvas().then((c) => {
    if (disposed) return;
    inscriptionTex.image = c;
    inscriptionTex.needsUpdate = true;
  });
  coverWallCanvas().then((c) => {
    if (disposed) return;
    coverWallTex.image = c;
    coverWallTex.needsUpdate = true;
  });

  const fallback = (color: string) => {
    const [c, ctx] = canvas(16, 16);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 16, 16);
    return c;
  };

  const bookcase = makeTexture(bookcaseImg ?? fallback("#2b1b12"), { wrap: true });
  const bookcaseBump = makeTexture(bookcaseImg ? deriveBumpCanvas(bookcaseImg, 512, 1.5) : fallback("#808080"), {
    wrap: true,
    srgb: false,
  });

  const stoneFloor = makeTexture(stoneFloorImg ?? fallback("#231d21"), { repeatX: 4, repeatY: 11, wrap: true });
  const stoneFloorBump = makeTexture(stoneFloorImg ? deriveBumpCanvas(stoneFloorImg, 512, 1.8) : fallback("#808080"), {
    repeatX: 4,
    repeatY: 11,
    wrap: true,
    srgb: false,
  });

  const runner = makeTexture(runnerImg ?? fallback("#561519"), { repeatX: 1, repeatY: 6.5, wrap: true });
  const runnerBump = makeTexture(runnerImg ? deriveBumpCanvas(runnerImg, 384, 1.35) : fallback("#808080"), {
    repeatX: 1,
    repeatY: 6.5,
    wrap: true,
    srgb: false,
  });

  const stoneWall = makeTexture(stoneWallImg ?? fallback("#1c1518"), { repeatX: 3, repeatY: 3, wrap: true });
  const stoneWallBump = makeTexture(stoneWallImg ? deriveBumpCanvas(stoneWallImg, 512, 1.65) : fallback("#808080"), {
    repeatX: 3,
    repeatY: 3,
    wrap: true,
    srgb: false,
  });

  const vaultStone = makeTexture(stoneWallImg ?? fallback("#181216"), { repeatX: 6, repeatY: 10, wrap: true });
  const vaultStoneBump = makeTexture(stoneWallImg ? deriveBumpCanvas(stoneWallImg, 512, 1.6) : fallback("#808080"), {
    repeatX: 6,
    repeatY: 10,
    wrap: true,
    srgb: false,
  });

  const roseWindow = makeTexture(roseWindowImg ? roseWindowCanvas(roseWindowImg) : fallback("#f7931a"));
  const bookCover = makeTexture(bookCoverImg ?? fallback("#7d6c5d"));
  const bookCoverBump = makeTexture(bookCoverImg ? deriveBumpCanvas(bookCoverImg, 384, 1.7) : fallback("#808080"), {
    srgb: false,
  });

  const pages = makeTexture(parchmentPageCanvas());
  const roseHalo = makeTexture(
    radialCanvas(256, [
      [0, "rgb(255 215 130 / 0.72)"],
      [0.32, "rgb(247 147 26 / 0.32)"],
      [0.65, "rgb(217 110 20 / 0.08)"],
      [1, "rgb(0 0 0 / 0)"],
    ]),
  );
  const floorPool = makeTexture(
    radialCanvas(256, [
      [0, "rgb(255 190 95 / 0.42)"],
      [0.45, "rgb(247 147 26 / 0.16)"],
      [0.78, "rgb(247 147 26 / 0.03)"],
      [1, "rgb(0 0 0 / 0)"],
    ]),
  );
  const candleGlow = makeTexture(
    radialCanvas(256, [
      [0, "rgb(255 210 128 / 0.56)"],
      [0.24, "rgb(255 162 64 / 0.22)"],
      [0.52, "rgb(247 128 30 / 0.06)"],
      [0.78, "rgb(0 0 0 / 0)"],
    ]),
  );

  return {
    bookcase,
    bookcaseBump,
    stoneFloor,
    stoneFloorBump,
    runner,
    runnerBump,
    stoneWall,
    stoneWallBump,
    vaultStone,
    vaultStoneBump,
    roseWindow,
    roseHalo,
    floorPool,
    candleGlow,
    bookCover,
    bookCoverBump,
    pages,
    inscription: inscriptionTex,
    coverWall: coverWallTex,
    _markDisposed: () => {
      disposed = true;
    },
  };
}

export function disposeHallTextures(t: HallTextures) {
  t._markDisposed();
  Object.values(t).forEach((v) => {
    if (v instanceof THREE.Texture) v.dispose();
  });
}
