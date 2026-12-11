import { mulberry32 } from "~/lib/random";

// The hall's dimensions, in px at a 900px-tall viewport (the camera's field of view is set so
// 900px at distance PERSPECTIVE fills the screen height). Same convention as the page: eye at
// the origin, +y DOWN, +z toward the viewer. HallGL flips y for three.js (+y UP).

export const PERSPECTIVE = 900;
export const FOV = (2 * Math.atan(450 / PERSPECTIVE) * 180) / Math.PI;
export const HORIZON = 0.45; // where the vanishing point sits, from the top of the screen

export const HW = 720; // half the hall's width: the shelves stand at x = ±HW
export const FLOOR = 430;
export const SHELF_TOP = -230;
export const SPRING = -170; // where the arches start to curve
export const APEX = -820;
export const STEP = 520; // distance between arches
export const FAR = -2600; // the far wall, with the rose window and the doorway
export const ARCHES = [-120, -640, -1160, -1680, -2200];
const EDGES = [520, ...ARCHES, FAR]; // shelves and floor run in bays between these depths
export const BAYS = EDGES.slice(0, -1).map((zNear, i) => ({ zNear, zFar: EDGES[i + 1] }));
export const HALL_NEAR = EDGES[0];

export const SHELF_H = FLOOR - SHELF_TOP;
export const ARCH_W = HW * 2 + 200;
export const ARCH_TOP = APEX - 80;
export const ARCH_H = FLOOR - ARCH_TOP;

// Rose window center & radius (in page coords, +y down)
export const ROSE = { y: -475, r: 295 } as const;

// How far the camera walks: to the doorway, looking at the wall of covers in the room behind.
export const WALK_DISTANCE = -FAR + 20;

// Fog: atmospheric depth down the cathedral hall.
export const FOG_NEAR = 520;
export const FOG_FAR = 3850;

// ---------- the stacks room, behind the doorway ----------

export const DOOR_TOP = -130;
export const DOOR_HALF_W = 175;
// Sized so that from the doorway (where the walk ends, 860 away) it fills the view.
export const COVER_WALL = { z: -3480, w: 2040, h: 900, y: 36 } as const;

// ---------- the inscription ----------

export const INSCRIPTION = {
  z: -2280,
  y: -15,
  width: 840,
  widthSmall: 400,
  fadeIn: [1880, 1420],
  fadeOut: [560, 260],
} as const;

// ---------- 3D floating candles ----------

export const CANDLE_RADIUS = 8.5;
export const CANDLE_HEIGHTS = [74, 96, 118, 142];

export type CandleSpot = {
  x: number;
  y: number; // page +y down (center of candle body)
  z: number;
  height: number;
  radius: number;
  phase: number;
  bob: number;
  bobAmp: number;
};

// Candles float inside the vaulted arches along both sides of the nave, leaving a clean visual
// corridor for the central rose window and hero title.
const AISLE = 235;
export const CANDLES: CandleSpot[] = (() => {
  const rand = mulberry32(21);
  return Array.from({ length: 48 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (AISLE + rand() * (HW - 150 - AISLE));
    const ceiling = SPRING - (SPRING - APEX) * 0.72 * (1 - (x / HW) ** 2);
    const height = CANDLE_HEIGHTS[Math.floor(rand() * CANDLE_HEIGHTS.length)];
    return {
      x,
      y: ceiling + 125 + rand() * (SPRING + 50 - ceiling - 125),
      z: 260 - rand() * 2700,
      height,
      radius: CANDLE_RADIUS * (0.85 + rand() * 0.32),
      phase: rand() * Math.PI * 2,
      bob: 4.5 + rand() * 4.5,
      bobAmp: 7 + rand() * 7,
    };
  });
})();

// ---------- 3D swooping flying books ----------

// Jewel-toned antique leather tints multiplied over the neutral gold-tooled leather texture
export const BOOK_TINTS = [
  "#a82e2e", // royal oxblood
  "#236b48", // deep emerald
  "#2f4d94", // midnight sapphire
  "#b5701d", // burnished amber
  "#733696", // imperial plum
  "#b34c24", // russet sienna
  "#2e6b78", // antique teal
  "#8c2f52", // burgundy wine
];

export const BOOK_W = 148; // open spread width (each cover is half)
export const BOOK_H = 104; // cover height
export const BOOK_SCALE = 1.28;

export type BookFlight = {
  centerY: number; // base altitude (page +y down, negative is high)
  centerZ: number; // average depth along the nave
  zAmp: number; // depth swoop amplitude
  xAmp: number; // lateral sweep amplitude
  yAmp: number; // vertical arc amplitude
  tint: string;
  flapSpeed: number; // wing-beat frequency (rad/s)
  orbitSpeed: number; // flight loop speed (rad/s)
  phase: number;
  figure8: boolean; // figure-8 vs grand elliptical sweep
  scale: number;
};

export const BOOKS: BookFlight[] = (() => {
  const rand = mulberry32(2009);
  const count = 12;
  return Array.from({ length: count }, (_, i) => {
    const lane = i / (count - 1);
    return {
      centerY: -390 + rand() * 250,
      centerZ: -380 - lane * 1950 + (rand() - 0.5) * 140,
      zAmp: 120 + rand() * 140,
      xAmp: 340 + rand() * 220,
      yAmp: 50 + rand() * 65,
      tint: BOOK_TINTS[i % BOOK_TINTS.length],
      flapSpeed: 3.1 + rand() * 1.3,
      orbitSpeed: (0.14 + rand() * 0.08) * (i % 2 === 0 ? 1 : -1),
      phase: rand() * Math.PI * 2,
      figure8: i % 3 !== 0,
      scale: BOOK_SCALE * (0.86 + rand() * 0.34),
    };
  });
})();
