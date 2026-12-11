import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { MotionValue } from "motion/react";
import { mulberry32 } from "~/lib/random";
import { INSCRIPTION_ASPECT, disposeHallTextures, loadHallTextures, type HallTextures } from "./glTextures";
import { createDustMaterial, createFlameMaterial, createGodRayMaterial } from "./shaders";
import {
  APEX,
  ARCHES,
  BAYS,
  BOOKS,
  BOOK_H,
  BOOK_W,
  CANDLES,
  COVER_WALL,
  DOOR_HALF_W,
  DOOR_TOP,
  FAR,
  FLOOR,
  FOG_FAR,
  FOG_NEAR,
  FOV,
  HALL_NEAR,
  HORIZON,
  HW,
  INSCRIPTION,
  ROSE,
  SHELF_H,
  SHELF_TOP,
  SPRING,
  STEP,
  type BookFlight,
} from "./layout";

// Coordinate helpers: layout.ts uses page coords (+y down); three.js uses +y up.
const Y_FLOOR = -FLOOR; // -430
const Y_SHELF_TOP = -SHELF_TOP; // +230
const Y_SPRING = -SPRING; // +170
const Y_APEX = -APEX; // +820
const Y_DOOR_TOP = -DOOR_TOP; // +130
const Y_ROSE = -ROSE.y; // +475

const BG = "#09070b";
const deg = Math.PI / 180;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type Props = {
  cam: MotionValue<number>;
  small: boolean;
  lookX: MotionValue<number>;
  lookY: MotionValue<number>;
  candleCount: number;
  bookCount: number;
  reduced: boolean;
};

// ---------- Gothic arch math ----------

// Pointed Gothic arch curve point for t in [0, 1] (0 = left spring, 0.5 = apex, 1 = right spring)
function archPoint(t: number, halfW: number, springY: number, apexY: number): [number, number] {
  const h = apexY - springY;
  if (t <= 0.5) {
    const u = t * 2;
    const x0 = -halfW;
    const y0 = springY;
    const x1 = -halfW;
    const y1 = springY + h * 0.56;
    const x2 = -halfW * 0.36;
    const y2 = apexY - h * 0.1;
    const x3 = 0;
    const y3 = apexY;
    const m = 1 - u;
    return [
      m ** 3 * x0 + 3 * m ** 2 * u * x1 + 3 * m * u ** 2 * x2 + u ** 3 * x3,
      m ** 3 * y0 + 3 * m ** 2 * u * y1 + 3 * m * u ** 2 * y2 + u ** 3 * y3,
    ];
  } else {
    const u = (t - 0.5) * 2;
    const x0 = 0;
    const y0 = apexY;
    const x1 = halfW * 0.36;
    const y1 = apexY - h * 0.1;
    const x2 = halfW;
    const y2 = springY + h * 0.56;
    const x3 = halfW;
    const y3 = springY;
    const m = 1 - u;
    return [
      m ** 3 * x0 + 3 * m ** 2 * u * x1 + 3 * m * u ** 2 * x2 + u ** 3 * x3,
      m ** 3 * y0 + 3 * m ** 2 * u * y1 + 3 * m * u ** 2 * y2 + u ** 3 * y3,
    ];
  }
}

function normalizeExtrudeUVs(geo: THREE.BufferGeometry, scale = 420) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / scale, uv.getY(i) / scale);
  }
  uv.needsUpdate = true;
}

// True 3D extruded Gothic stone arch rib spanning the hall
function buildArchRibGeometry() {
  const shape = new THREE.Shape();
  const outerHW = HW + 95;
  const outerApex = Y_APEX + 95;
  const innerHW = HW - 28;
  const innerApex = Y_APEX - 22;

  shape.moveTo(-outerHW, Y_FLOOR);
  shape.lineTo(-outerHW, Y_SPRING);
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    const [x, y] = archPoint(i / steps, outerHW, Y_SPRING, outerApex);
    shape.lineTo(x, y);
  }
  shape.lineTo(outerHW, Y_FLOOR);
  shape.lineTo(innerHW, Y_FLOOR);
  shape.lineTo(innerHW, Y_SPRING);
  for (let i = steps - 1; i >= 0; i--) {
    const [x, y] = archPoint(i / steps, innerHW, Y_SPRING, innerApex);
    shape.lineTo(x, y);
  }
  shape.lineTo(-innerHW, Y_FLOOR);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 54,
    bevelEnabled: true,
    bevelThickness: 8,
    bevelSize: 6,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -27);
  normalizeExtrudeUVs(geo, 380);
  return geo;
}

// Pointed Gothic vaulted ceiling swept along the length of the hall
function buildVaultCeilingGeometry() {
  const segs = 28;
  const zSegs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= zSegs; iz++) {
    const vz = iz / zSegs;
    const z = HALL_NEAR + (FAR - HALL_NEAR) * vz;
    for (let ix = 0; ix <= segs; ix++) {
      const vx = ix / segs;
      const [x, y] = archPoint(vx, HW + 28, Y_SPRING - 10, Y_APEX + 18);
      positions.push(x, y, z);
      uvs.push(vx, vz);
    }
  }

  const stride = segs + 1;
  for (let iz = 0; iz < zSegs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Winding facing inward toward the hall interior
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Diagonal Gothic cross-rib geometry spanning one bay of the vaulted ceiling
function buildDiagonalRibGeometry(zA: number, zB: number, sign: 1 | -1) {
  const zMid = (zA + zB) / 2;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-HW * sign, Y_SPRING + 16, zA),
    new THREE.Vector3(0, Y_APEX + 42, zMid),
    new THREE.Vector3(HW * sign, Y_SPRING + 16, zB),
  );
  return new THREE.TubeGeometry(curve, 24, 15, 7, false);
}

// True 3D far stone wall tracing cleanly around the pointed Gothic doorway + circular Rose Window hole
function buildFarWallGeometry() {
  const w = HW + 120;
  const doorSpringY = Y_DOOR_TOP - 140;
  const dSteps = 18;

  const shape = new THREE.Shape();
  shape.moveTo(-w, Y_FLOOR);
  shape.lineTo(-DOOR_HALF_W, Y_FLOOR);
  shape.lineTo(-DOOR_HALF_W, doorSpringY);
  for (let i = 1; i <= dSteps; i++) {
    const [x, y] = archPoint(i / dSteps, DOOR_HALF_W, doorSpringY, Y_DOOR_TOP);
    shape.lineTo(x, y);
  }
  shape.lineTo(DOOR_HALF_W, Y_FLOOR);
  shape.lineTo(w, Y_FLOOR);
  shape.lineTo(w, Y_APEX + 120);
  shape.lineTo(-w, Y_APEX + 120);
  shape.closePath();

  // Circular Rose Window hole
  const roseHole = new THREE.Path();
  roseHole.absarc(0, Y_ROSE, ROSE.r - 12, 0, Math.PI * 2, false);
  shape.holes.push(roseHole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 74,
    bevelEnabled: true,
    bevelThickness: 8,
    bevelSize: 6,
    bevelSegments: 2,
    curveSegments: 28,
  });
  geo.translate(0, 0, -74);
  normalizeExtrudeUVs(geo, 520);
  return geo;
}

// Sculpted stone molding framing the pointed Gothic doorway
function buildDoorMoldingGeometry() {
  const shape = new THREE.Shape();
  const doorSpringY = Y_DOOR_TOP - 140;
  const oW = DOOR_HALF_W + 30;
  const oTop = Y_DOOR_TOP + 32;
  const iW = DOOR_HALF_W - 2;
  const iTop = Y_DOOR_TOP;
  const steps = 18;

  shape.moveTo(-oW, Y_FLOOR);
  shape.lineTo(-oW, doorSpringY);
  for (let i = 1; i <= steps; i++) {
    const [x, y] = archPoint(i / steps, oW, doorSpringY, oTop);
    shape.lineTo(x, y);
  }
  shape.lineTo(oW, Y_FLOOR);
  shape.lineTo(iW, Y_FLOOR);
  shape.lineTo(iW, doorSpringY);
  for (let i = steps - 1; i >= 0; i--) {
    const [x, y] = archPoint(i / steps, iW, doorSpringY, iTop);
    shape.lineTo(x, y);
  }
  shape.lineTo(-iW, Y_FLOOR);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 26,
    bevelEnabled: true,
    bevelThickness: 6,
    bevelSize: 5,
    bevelSegments: 2,
  });
  normalizeExtrudeUVs(geo, 260);
  return geo;
}

// Sculpted 3D melted beeswax candle taper with vertical subsurface glow gradient via vertex colors
function buildCandleWaxGeometry() {
  const pts = [
    new THREE.Vector2(0.01, -0.5),
    new THREE.Vector2(0.95, -0.5),
    new THREE.Vector2(1.02, -0.44),
    new THREE.Vector2(0.95, -0.1),
    new THREE.Vector2(0.9, 0.25),
    new THREE.Vector2(0.97, 0.42),
    new THREE.Vector2(0.9, 0.5),
    new THREE.Vector2(0.68, 0.48),
    new THREE.Vector2(0.35, 0.43),
    new THREE.Vector2(0.01, 0.44),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cBot = new THREE.Color("#a88c65");
  const cMid = new THREE.Color("#f4e6c8");
  const cTop = new THREE.Color("#fff5d8");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const t = clamp01(pos.getY(i) + 0.5); // 0 at bottom -> 1 at flame top
    if (t < 0.65) tmp.lerpColors(cBot, cMid, t / 0.65);
    else tmp.lerpColors(cMid, cTop, (t - 0.65) / 0.35);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

// Curved parchment page sheet for fluttering 3D flying books (pivots at x = 0)
function buildCurvedPageGeometry(width: number, height: number, archHeight: number, side: 1 | -1) {
  const geo = new THREE.PlaneGeometry(width, height, 6, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i) + width / 2; // 0 at spine -> width at outer edge
    const t = lx / width;
    // Parabolic gentle arch as the open page lifts from the spine
    const z = Math.sin(t * Math.PI) * archHeight + t * t * 3.5;
    pos.setX(i, lx * side);
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- camera & dynamic lighting ----------

function CameraRig({ cam, lookX, lookY }: Pick<Props, "cam" | "lookX" | "lookY">) {
  const { camera, size } = useThree();
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.setViewOffset(size.width, size.height, 0, (0.5 - HORIZON) * size.height, size.width, size.height);
    c.rotation.order = "YXZ";
    c.updateProjectionMatrix();
  }, [camera, size]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const z = -cam.get();
    // Subtle breathing motion on the camera when hovering at entrance
    const breathe = Math.sin(t * 0.65) * 2.5;
    camera.position.set(lookX.get() * 18, breathe - lookY.get() * 10, z);
    camera.rotation.y = lookX.get() * -5.2 * deg;
    camera.rotation.x = lookY.get() * -3.2 * deg;
  });
  return null;
}

const NAVE_LIGHT_Z = [260, -240, -760, -1280, -1800, -2340];

function HallLighting({ cam, reduced }: { cam: MotionValue<number>; reduced: boolean }) {
  const naveLights = useRef<(THREE.PointLight | null)[]>([]);
  const lantern = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const c = cam.get();
    if (lantern.current) {
      lantern.current.position.set(0, 30, -c + 40);
      lantern.current.intensity = reduced ? 1.15 : 1.1 + 0.08 * Math.sin(t * 6.3) * Math.cos(t * 2.7);
    }
    naveLights.current.forEach((l, i) => {
      if (!l) return;
      const flick = reduced ? 1 : 0.93 + 0.07 * Math.sin(t * (6.8 + i * 1.1) + i * 2.3) + 0.04 * Math.cos(t * (3.7 + i * 0.7));
      l.intensity = 1.65 * flick;
    });
  });

  return (
    <>
      {/* Nocturnal cathedral indigo fill above + warm mahogany bounce from below */}
      <hemisphereLight args={["#5e5180", "#613a1c", 0.92]} />
      <ambientLight color="#3a281c" intensity={0.42} />

      {/* Warm golden sunbeam directional key shining down the nave from the Rose Window */}
      <directionalLight position={[0, Y_ROSE + 80, FAR + 60]} color="#ffad4a" intensity={1.05} />

      {/* Moving warm lantern near viewer (decay=0 for pixel-scale world units with smooth distance falloff) */}
      <pointLight ref={lantern} color="#ffd088" intensity={1.15} distance={1150} decay={0} />

      {/* Flickering candle clusters down the length of the cathedral hall */}
      {NAVE_LIGHT_Z.map((z, i) => (
        <pointLight
          key={z}
          ref={(el) => {
            naveLights.current[i] = el;
          }}
          position={[i % 2 === 0 ? -90 : 90, 95, z]}
          color="#ffb347"
          intensity={1.65}
          distance={1350}
          decay={0}
        />
      ))}

      {/* Warm brass glow lighting the far carved stone portal & flanking bookcases */}
      <pointLight position={[0, -60, FAR + 260]} color="#ffba5c" intensity={1.2} distance={1050} decay={0} />

      {/* Gentle warm gallery light inside the inner sanctum */}
      <pointLight position={[0, 120, COVER_WALL.z + 520]} color="#ffc875" intensity={0.7} distance={1400} decay={0} />
    </>
  );
}

// ---------- cathedral architecture ----------

function HallArchitecture({ tex, cam }: { tex: HallTextures; cam: MotionValue<number> }) {
  const archGeo = useMemo(() => buildArchRibGeometry(), []);
  const vaultGeo = useMemo(() => buildVaultCeilingGeometry(), []);
  const farWallGeo = useMemo(() => buildFarWallGeometry(), []);
  const doorMoldingGeo = useMemo(() => buildDoorMoldingGeometry(), []);
  const diagonalRibs = useMemo(
    () =>
      BAYS.flatMap((b) => [
        buildDiagonalRibGeometry(b.zNear, b.zFar, 1),
        buildDiagonalRibGeometry(b.zNear, b.zFar, -1),
      ]),
    [],
  );

  const godRayMat = useMemo(() => createGodRayMaterial(), []);
  const portalVeilMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#0b0709", transparent: true, opacity: 0.92, depthWrite: false, fog: false }),
    [],
  );

  useEffect(() => {
    return () => {
      archGeo.dispose();
      vaultGeo.dispose();
      farWallGeo.dispose();
      doorMoldingGeo.dispose();
      diagonalRibs.forEach((g) => g.dispose());
      godRayMat.dispose();
      portalVeilMat.dispose();
    };
  }, [archGeo, vaultGeo, farWallGeo, doorMoldingGeo, diagonalRibs, godRayMat, portalVeilMat]);

  useFrame(({ clock }) => {
    godRayMat.uniforms.uTime.value = clock.elapsedTime;
    // Shroud the cover wall softly in mystery from afar so the hero title & inscription read
    // cleanly; part the veil dramatically as the visitor approaches the carved stone portal!
    const distToDoor = Math.max(0, -FAR - cam.get());
    portalVeilMat.opacity = clamp01((distToDoor - 520) / 1100) * 0.88;
  });

  const hallLength = HALL_NEAR - FAR;
  const hallCenterZ = (HALL_NEAR + FAR) / 2;

  return (
    <>
      {/* ---------- Cathedral Stone Flagstone Floor ---------- */}
      <mesh position={[0, Y_FLOOR, hallCenterZ]} rotation-x={-90 * deg}>
        <planeGeometry args={[HW * 2 + 120, hallLength]} />
        <meshStandardMaterial
          map={tex.stoneFloor}
          bumpMap={tex.stoneFloorBump}
          bumpScale={5.5}
          roughness={0.46}
          metalness={0.08}
        />
      </mesh>

      {/* Ornate crimson & burnished-gold velvet runner carpet */}
      <mesh position={[0, Y_FLOOR + 2, hallCenterZ]} rotation-x={-90 * deg}>
        <planeGeometry args={[HW * 0.68, hallLength]} />
        <meshStandardMaterial
          map={tex.runner}
          bumpMap={tex.runnerBump}
          bumpScale={2.5}
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>

      {/* Subtle brass edging bars holding the runner down along both borders */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * HW * 0.342, Y_FLOOR + 2.5, hallCenterZ]}>
          <boxGeometry args={[5, 3, hallLength]} />
          <meshStandardMaterial color="#b98a38" roughness={0.35} metalness={0.78} />
        </mesh>
      ))}

      {/* Inner sanctum stone floor behind the portal */}
      <mesh position={[0, Y_FLOOR, (FAR + COVER_WALL.z) / 2]} rotation-x={-90 * deg}>
        <planeGeometry args={[COVER_WALL.w + 120, FAR - COVER_WALL.z + 120]} />
        <meshStandardMaterial
          map={tex.stoneFloor}
          bumpMap={tex.stoneFloorBump}
          bumpScale={5}
          roughness={0.78}
          metalness={0.05}
          color="#564a46"
        />
      </mesh>

      {/* ---------- Pointed Ribbed Vaulted Stone Ceiling ---------- */}
      <mesh geometry={vaultGeo}>
        <meshStandardMaterial
          map={tex.vaultStone}
          bumpMap={tex.vaultStoneBump}
          bumpScale={5.5}
          roughness={0.86}
          metalness={0.04}
          color="#968992"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Gothic quadripartite diagonal cross-ribs + gilded keystone bosses */}
      {diagonalRibs.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshStandardMaterial
            map={tex.stoneWall}
            bumpMap={tex.stoneWallBump}
            bumpScale={4.5}
            roughness={0.78}
            metalness={0.08}
            color="#a6968e"
          />
        </mesh>
      ))}
      {BAYS.map((b, i) => (
        <mesh key={i} position={[0, Y_APEX + 2, (b.zNear + b.zFar) / 2]}>
          <octahedronGeometry args={[24, 1]} />
          <meshStandardMaterial color="#d49e44" roughness={0.34} metalness={0.78} emissive="#5c360a" emissiveIntensity={0.45} />
        </mesh>
      ))}

      {/* ---------- 3D Carved Stone Arches & Fluted Columns ---------- */}
      {ARCHES.map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh geometry={archGeo}>
            <meshStandardMaterial
              map={tex.stoneWall}
              bumpMap={tex.stoneWallBump}
              bumpScale={4.5}
              roughness={0.82}
              metalness={0.06}
              color="#b5a6a0"
            />
          </mesh>
          {/* Carved capitals & antique brass bands at the arch springing line */}
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * (HW - 26), 0, 0]}>
              {/* Stepped capital */}
              <mesh position={[0, Y_SPRING + 6, 0]}>
                <boxGeometry args={[86, 26, 86]} />
                <meshStandardMaterial color="#3c2d2a" roughness={0.62} metalness={0.16} />
              </mesh>
              <mesh position={[0, Y_SPRING - 10, 0]}>
                <boxGeometry args={[76, 8, 76]} />
                <meshStandardMaterial color="#c4923e" roughness={0.35} metalness={0.8} />
              </mesh>
              {/* Grounded stone column plinth */}
              <mesh position={[0, Y_FLOOR + 24, 0]}>
                <boxGeometry args={[88, 48, 88]} />
                <meshStandardMaterial color="#2a2125" roughness={0.78} metalness={0.08} />
              </mesh>
              {/* Warm brass wall sconce bracket on alternating columns */}
              <mesh position={[-side * 44, Y_SPRING - 135, 0]}>
                <boxGeometry args={[24, 10, 14]} />
                <meshStandardMaterial color="#b88432" roughness={0.32} metalness={0.82} />
              </mesh>
              <mesh position={[-side * 52, Y_SPRING - 118, 0]}>
                <cylinderGeometry args={[7, 10, 24, 10]} />
                <meshStandardMaterial color="#f5e2ba" emissive="#ff9f2e" emissiveIntensity={1.6} roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* ---------- 3D Alcoved Carved Oak Bookcase Walls ---------- */}
      {BAYS.map((b, i) => {
        const bayW = b.zNear - b.zFar;
        const bayZ = (b.zNear + b.zFar) / 2;
        const shelfCenterY = (Y_FLOOR + Y_SHELF_TOP) / 2;
        return ([-1, 1] as const).map((side) => (
          <group key={`${i}-${side}`} position={[side * HW, 0, bayZ]} rotation-y={side === -1 ? 90 * deg : -90 * deg}>
            {/* Rich Nano Banana carved Gothic bookcase texture with velvety PBR bump relief */}
            <mesh position={[0, shelfCenterY, 0]}>
              <planeGeometry args={[bayW, SHELF_H]} />
              <meshStandardMaterial
                map={tex.bookcase}
                bumpMap={tex.bookcaseBump}
                bumpScale={3.5}
                roughness={0.72}
                metalness={0.09}
              />
            </mesh>

            {/* Protruding 3D top oak cornice crown molding */}
            <mesh position={[0, Y_SHELF_TOP + 12, 18]}>
              <boxGeometry args={[bayW, 30, 40]} />
              <meshStandardMaterial color="#382214" roughness={0.56} metalness={0.1} />
            </mesh>
            {/* Antique brass crown trim rail */}
            <mesh position={[0, Y_SHELF_TOP - 4, 34]}>
              <boxGeometry args={[bayW, 5, 6]} />
              <meshStandardMaterial color="#c8943c" roughness={0.34} metalness={0.82} />
            </mesh>

            {/* Protruding 3D horizontal oak shelf ledges (aligned with the 5 bookcase rows) */}
            {[0.2, 0.4, 0.6, 0.8].map((frac) => (
              <mesh key={frac} position={[0, Y_FLOOR + SHELF_H * frac, 10]}>
                <boxGeometry args={[bayW - 12, 12, 22]} />
                <meshStandardMaterial color="#3b2415" roughness={0.62} metalness={0.08} />
              </mesh>
            ))}

            {/* Solid carved wooden baseboard plinth */}
            <mesh position={[0, Y_FLOOR + 14, 16]}>
              <boxGeometry args={[bayW, 28, 32]} />
              <meshStandardMaterial color="#27170e" roughness={0.68} metalness={0.08} />
            </mesh>
          </group>
        ));
      })}

      {/* ---------- Far Carved Stone Wall, Portal & Glowing Bitcoin Rose Window ---------- */}
      <group position={[0, 0, FAR]}>
        <mesh geometry={farWallGeo}>
          <meshStandardMaterial
            map={tex.stoneWall}
            bumpMap={tex.stoneWallBump}
            bumpScale={4.5}
            roughness={0.82}
            metalness={0.06}
            color="#a69894"
          />
        </mesh>

        {/* Sculpted Gothic stone doorway arch surround */}
        <mesh geometry={doorMoldingGeo} position={[0, 0, 2]}>
          <meshStandardMaterial
            map={tex.stoneWall}
            bumpMap={tex.stoneWallBump}
            bumpScale={4.5}
            roughness={0.76}
            metalness={0.08}
            color="#c2ac9b"
          />
        </mesh>

        {/* Twin flanking far-wall bookcases */}
        {([-460, 460] as const).map((x) => (
          <group key={x} position={[x, (Y_FLOOR + Y_SHELF_TOP) / 2, 4]}>
            <mesh>
              <planeGeometry args={[460, SHELF_H]} />
              <meshStandardMaterial
                map={tex.bookcase}
                bumpMap={tex.bookcaseBump}
                bumpScale={3.5}
                roughness={0.72}
                metalness={0.09}
              />
            </mesh>
            <mesh position={[0, SHELF_H / 2 + 12, 14]}>
              <boxGeometry args={[470, 28, 34]} />
              <meshStandardMaterial color="#382214" roughness={0.56} metalness={0.1} />
            </mesh>
          </group>
        ))}

        {/* Deep recessed carved stone circular frame around the Rose Window */}
        <mesh position={[0, Y_ROSE, -8]}>
          <torusGeometry args={[ROSE.r - 4, 22, 14, 48]} />
          <meshStandardMaterial color="#332523" roughness={0.65} metalness={0.18} />
        </mesh>
        <mesh position={[0, Y_ROSE, 10]}>
          <torusGeometry args={[ROSE.r + 6, 6, 10, 48]} />
          <meshStandardMaterial color="#c4903a" roughness={0.34} metalness={0.82} />
        </mesh>

        {/* Luminous stained-glass Bitcoin Rose Window (unaffected by fog so it blazes down the nave) */}
        <mesh position={[0, Y_ROSE, -24]}>
          <circleGeometry args={[ROSE.r, 56]} />
          <meshBasicMaterial map={tex.roseWindow} transparent fog={false} toneMapped={false} />
        </mesh>

        {/* Atmospheric golden backlit bloom halo around the Rose Window */}
        <mesh position={[0, Y_ROSE, 18]}>
          <planeGeometry args={[ROSE.r * 3.8, ROSE.r * 3.8]} />
          <meshBasicMaterial
            map={tex.roseHalo}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
            opacity={0.78}
          />
        </mesh>

        {/* Multi-layered custom GLSL volumetric god-rays streaming from the Rose Window */}
        <mesh position={[0, Y_ROSE - 410, 340]} rotation-x={-36 * deg} material={godRayMat}>
          <planeGeometry args={[860, 1280]} />
        </mesh>
        <mesh position={[-90, Y_ROSE - 400, 360]} rotation-x={-36 * deg} rotation-y={16 * deg} material={godRayMat}>
          <planeGeometry args={[700, 1240]} />
        </mesh>
        <mesh position={[90, Y_ROSE - 400, 360]} rotation-x={-36 * deg} rotation-y={-16 * deg} material={godRayMat}>
          <planeGeometry args={[700, 1240]} />
        </mesh>

        {/* Warm sunlight pool cast onto the velvet runner below the Rose Window */}
        <mesh position={[0, Y_FLOOR + 4, 480]} rotation-x={-90 * deg}>
          <planeGeometry args={[1180, 960]} />
          <meshBasicMaterial
            map={tex.floorPool}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
            opacity={0.85}
          />
        </mesh>
      </group>

      {/* ---------- Inner Sanctum Cover Wall behind the Portal ---------- */}
      <mesh position={[0, -COVER_WALL.y, COVER_WALL.z]}>
        <planeGeometry args={[COVER_WALL.w, COVER_WALL.h]} />
        <meshBasicMaterial map={tex.coverWall} fog={false} />
      </mesh>
      {/* Atmospheric mystery veil over the cover wall that parts as you near the doorway */}
      <mesh position={[0, -COVER_WALL.y, COVER_WALL.z + 24]} material={portalVeilMat}>
        <planeGeometry args={[COVER_WALL.w, COVER_WALL.h]} />
      </mesh>
    </>
  );
}

// ---------- 3D sculpted floating candles (instanced for 60fps) ----------

function FloatingCandles({
  tex,
  count,
  cam,
  reduced,
}: {
  tex: HallTextures;
  count: number;
  cam: MotionValue<number>;
  reduced: boolean;
}) {
  const items = useMemo(() => CANDLES.slice(0, count), [count]);
  const waxRef = useRef<THREE.InstancedMesh>(null);
  const flameRef = useRef<THREE.InstancedMesh>(null);
  const glowRefs = useRef<(THREE.Sprite | null)[]>([]);

  const waxGeo = useMemo(() => buildCandleWaxGeometry(), []);
  const flameGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(34, 54);
    g.translate(0, 27, 0); // pivot at base of flame
    const phases = new Float32Array(items.length);
    const scales = new Float32Array(items.length);
    items.forEach((k, i) => {
      phases[i] = k.phase;
      scales[i] = k.radius / 8.5;
    });
    g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
    g.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    return g;
  }, [items]);

  const flameMat = useMemo(() => createFlameMaterial(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    return () => {
      waxGeo.dispose();
      flameGeo.dispose();
      flameMat.dispose();
    };
  }, [waxGeo, flameGeo, flameMat]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const c = cam.get();
    flameMat.uniforms.uTime.value = t;
    flameMat.uniforms.uReduced.value = reduced ? 1 : 0;

    const wax = waxRef.current;
    const flame = flameRef.current;
    if (!wax || !flame) return;

    for (let i = 0; i < items.length; i++) {
      const k = items[i];
      // Smoothly shrink & hide as camera walks underneath
      const shown = 1 - clamp01((k.z + c - 170) / 210);
      const bob = reduced ? 0 : Math.sin((t / k.bob) * Math.PI * 2 + k.phase) * k.bobAmp;
      const cy = -k.y + bob;

      // 3D wax taper
      if (shown <= 0.01) {
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.set(k.x, cy, k.z);
        dummy.rotation.set(0, k.phase, 0);
        dummy.scale.set(k.radius * shown, k.height * shown, k.radius * shown);
      }
      dummy.updateMatrix();
      wax.setMatrixAt(i, dummy.matrix);

      // Flame anchored at top of wax
      if (shown <= 0.01) {
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.set(k.x, cy + k.height * 0.48 * shown, k.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(shown);
      }
      dummy.updateMatrix();
      flame.setMatrixAt(i, dummy.matrix);

      // Additive warm halo around flame
      const glow = glowRefs.current[i];
      if (glow) {
        glow.visible = shown > 0.01;
        if (glow.visible) {
          const flick = reduced ? 1 : 0.92 + 0.09 * Math.sin(t * 8.4 + k.phase * 3) * Math.cos(t * 3.5 + k.phase);
          glow.position.set(k.x, cy + k.height * 0.62, k.z - 2);
          glow.scale.setScalar(225 * (k.radius / 8.5) * flick * shown);
          (glow.material as THREE.SpriteMaterial).opacity = 0.72 * shown * flick;
        }
      }
    }
    wax.instanceMatrix.needsUpdate = true;
    flame.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={waxRef} args={[waxGeo, undefined, items.length]} frustumCulled={false}>
        <meshStandardMaterial
          vertexColors
          emissive="#ffba58"
          emissiveIntensity={0.22}
          roughness={0.56}
          metalness={0.02}
        />
      </instancedMesh>

      <instancedMesh ref={flameRef} args={[flameGeo, flameMat, items.length]} frustumCulled={false} renderOrder={6} />

      {items.map((k, i) => (
        <sprite
          key={i}
          ref={(el) => {
            glowRefs.current[i] = el;
          }}
          position={[k.x, -k.y + k.height * 0.62, k.z - 2]}
          scale={265}
          renderOrder={5}
        >
          <spriteMaterial map={tex.candleGlow} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      ))}
    </>
  );
}

// ---------- 3D GPU floating dust motes ----------

function FloatingDust({ count, reduced }: { count: number; reduced: boolean }) {
  const { gl } = useThree();
  const geo = useMemo(() => {
    const rand = mulberry32(840000);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Concentrate 35% of particles near the rose window god-ray corridor
      const inBeam = i < count * 0.35;
      positions[i * 3] = inBeam ? (rand() - 0.5) * 760 : (rand() - 0.5) * (HW * 1.82);
      positions[i * 3 + 1] = Y_FLOOR + 30 + rand() * (Y_APEX - Y_FLOOR - 140);
      positions[i * 3 + 2] = inBeam ? FAR + 80 + rand() * 1150 : FAR + 80 + rand() * (HALL_NEAR - FAR - 160);
      sizes[i] = 2.6 + rand() * 5.2;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.45 + rand() * 1.15;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    g.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    return g;
  }, [count]);

  const mat = useMemo(() => createDustMaterial(), []);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 2);
    mat.uniforms.uReduced.value = reduced ? 1 : 0;
  });

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={7} />;
}

// ---------- floating gold inscription ----------

function Inscription({ tex, cam, small }: { tex: HallTextures; cam: MotionValue<number>; small: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: tex.inscription, transparent: true, depthWrite: false, fog: false }),
    [tex],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const d = -(INSCRIPTION.z + cam.get());
    const [inFar, inNear] = INSCRIPTION.fadeIn;
    const [outFar, outNear] = INSCRIPTION.fadeOut;
    mat.opacity = clamp01((inFar - d) / (inFar - inNear)) * clamp01((d - outNear) / (outFar - outNear));
    m.visible = mat.opacity > 0.005;
    m.position.y = -INSCRIPTION.y + Math.sin(clock.elapsedTime * 0.75) * 7;
  });

  const w = small ? INSCRIPTION.widthSmall : INSCRIPTION.width;
  return (
    <mesh ref={mesh} position={[0, -INSCRIPTION.y, INSCRIPTION.z]} material={mat} renderOrder={10}>
      <planeGeometry args={[w, w / INSCRIPTION_ASPECT]} />
    </mesh>
  );
}

// ---------- 3D swooping enchanted hardcover books ----------

function flightPosition(b: BookFlight, t: number, target: THREE.Vector3) {
  const a = t * b.orbitSpeed + b.phase;
  const x = Math.sin(a) * b.xAmp;
  const z = b.centerZ + (b.figure8 ? Math.sin(a * 2) * 0.5 : Math.cos(a)) * b.zAmp;
  const y = -b.centerY + Math.sin(a * 1.5 + 0.7) * b.yAmp;
  return target.set(x, y, z);
}

function EnchantedBook({ b, tex, cam }: { b: BookFlight; tex: HallTextures; cam: MotionValue<number> }) {
  const root = useRef<THREE.Group>(null);
  const leftCover = useRef<THREE.Group>(null);
  const rightCover = useRef<THREE.Group>(null);
  const leftPages = useRef<(THREE.Group | null)[]>([]);
  const rightPages = useRef<(THREE.Group | null)[]>([]);

  const halfW = BOOK_W / 2;

  const { leftPageGeo, rightPageGeo, coverMat, spineMat, pageMat } = useMemo(() => {
    const cover = new THREE.MeshStandardMaterial({
      map: tex.bookCover,
      bumpMap: tex.bookCoverBump,
      bumpScale: 6,
      color: new THREE.Color(b.tint),
      roughness: 0.48,
      metalness: 0.24,
      emissive: new THREE.Color(b.tint),
      emissiveIntensity: 0.14,
      transparent: true,
    });
    const spine = new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.tint).multiplyScalar(0.7),
      roughness: 0.44,
      metalness: 0.3,
      transparent: true,
    });
    const page = new THREE.MeshStandardMaterial({
      map: tex.pages,
      roughness: 0.84,
      metalness: 0.02,
      emissive: new THREE.Color("#523a1a"),
      emissiveIntensity: 0.16,
      side: THREE.DoubleSide,
      transparent: true,
    });
    return {
      leftPageGeo: buildCurvedPageGeometry(halfW - 5, BOOK_H - 9, -10, -1),
      rightPageGeo: buildCurvedPageGeometry(halfW - 5, BOOK_H - 9, -10, 1),
      coverMat: cover,
      spineMat: spine,
      pageMat: page,
    };
  }, [b.tint, halfW, tex]);

  useEffect(() => {
    return () => {
      leftPageGeo.dispose();
      rightPageGeo.dispose();
      coverMat.dispose();
      spineMat.dispose();
      pageMat.dispose();
    };
  }, [leftPageGeo, rightPageGeo, coverMat, spineMat, pageMat]);

  const posNow = useMemo(() => new THREE.Vector3(), []);
  const posNext = useMemo(() => new THREE.Vector3(), []);
  const vel = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const g = root.current;
    if (!g || !leftCover.current || !rightCover.current) return;

    const t = clock.elapsedTime;
    flightPosition(b, t, posNow);
    flightPosition(b, t + 0.05, posNext);
    vel.subVectors(posNext, posNow);

    const shown = 1 - clamp01((posNow.z + cam.get() - 260) / 240);
    g.visible = shown > 0.01;
    if (!g.visible) return;

    // Periodic graceful soaring glide modulated over wing-beats
    const glideBlend = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.55 + b.phase));
    const beatPhase = t * b.flapSpeed + b.phase * 2.1;
    const flapWave = Math.sin(beatPhase);
    // Oscillates from graceful downward wing-sweep (-16 deg) to majestic upward V (+44 deg)
    const flapAngle = (14 + 30 * glideBlend * flapWave) * deg;

    // Gentle lift impulse opposite the downstroke
    const liftBob = -flapWave * 7 * glideBlend;
    g.position.set(posNow.x, posNow.y + liftBob, posNow.z);

    // Orient along 3D flight direction with natural aerodynamic banking into turns
    const yaw = Math.atan2(vel.x, vel.z);
    const horiz = Math.hypot(vel.x, vel.z) || 1;
    const climbPitch = -Math.atan2(vel.y, horiz) * 0.65;
    const bank = THREE.MathUtils.clamp(-vel.x * 0.03, -0.48, 0.48);
    g.rotation.set(climbPitch, yaw, bank, "YXZ");

    // Leather covers flap like majestic wings (with inner group tilted +72° around X so spine points forward)
    leftCover.current.rotation.y = -flapAngle;
    rightCover.current.rotation.y = flapAngle;

    // Inner parchment leaves flutter with progressive phase lag behind the leather covers
    for (let p = 0; p < 3; p++) {
      const lag = (p + 1) * 0.34;
      const leafWave = Math.sin(beatPhase - lag);
      const leafAngle = (18 + 26 * glideBlend * leafWave + p * 7) * deg;
      const lp = leftPages.current[p];
      const rp = rightPages.current[p];
      if (lp) lp.rotation.y = -leafAngle;
      if (rp) rp.rotation.y = leafAngle;
    }

    coverMat.opacity = spineMat.opacity = pageMat.opacity = shown;
  });

  return (
    <group ref={root}>
      {/* Tilt +72° around X: +Y (book top/spine) points forward along flight +Z with slight nose-up climb; -Z points UP */}
      <group rotation-x={72 * deg} scale={b.scale}>
        {/* Rounded 3D leather spine along the lower keel */}
        <mesh material={spineMat} position={[0, 0, 2]}>
          <cylinderGeometry args={[6.2, 6.2, BOOK_H + 3, 10, 1, false, -Math.PI * 0.5, Math.PI]} />
        </mesh>

        {/* Left & right thick beveled hardcover wings */}
        <group ref={leftCover}>
          <mesh position={[-halfW / 2, 0, 0]} material={coverMat}>
            <boxGeometry args={[halfW, BOOK_H, 4.4]} />
          </mesh>
        </group>
        <group ref={rightCover}>
          <mesh position={[halfW / 2, 0, 0]} material={coverMat}>
            <boxGeometry args={[halfW, BOOK_H, 4.4]} />
          </mesh>
        </group>

        {/* 6 curved parchment pages fluttering above the covers inside the open spread */}
        {[0, 1, 2].map((p) => (
          <group key={`l-${p}`} ref={(el) => { leftPages.current[p] = el; }} position={[0, 0, -(3 + p * 1.4)]}>
            <mesh geometry={leftPageGeo} material={pageMat} />
          </group>
        ))}
        {[0, 1, 2].map((p) => (
          <group key={`r-${p}`} ref={(el) => { rightPages.current[p] = el; }} position={[0, 0, -(3 + p * 1.4)]}>
            <mesh geometry={rightPageGeo} material={pageMat} />
          </group>
        ))}
      </group>
    </group>
  );
}

// ---------- scene root ----------

export default function HallGL({ cam, small, lookX, lookY, candleCount, bookCount, reduced }: Props) {
  const [tex, setTex] = useState<HallTextures | null>(null);
  const [ready, setReady] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    let loaded: HallTextures | null = null;
    loadHallTextures().then((t) => {
      loaded = t;
      if (alive) setTex(t);
      else disposeHallTextures(t);
    });
    return () => {
      alive = false;
      if (loaded) disposeHallTextures(loaded);
    };
  }, []);

  useEffect(() => {
    if (!tex) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [tex]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="absolute inset-0" style={{ background: BG }}>
      {tex && (
        <div className={`h-full w-full transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}>
          <Canvas
            dpr={[1, 2]}
            gl={{
              antialias: true,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.18,
            }}
            camera={{ fov: FOV, near: 4, far: 6400, position: [0, 0, 0] }}
            frameloop={onScreen ? "always" : "never"}
          >
            <color attach="background" args={[BG]} />
            <fog attach="fog" args={[BG, FOG_NEAR, FOG_FAR]} />
            <CameraRig cam={cam} lookX={lookX} lookY={lookY} />
            <HallLighting cam={cam} reduced={reduced} />
            <HallArchitecture tex={tex} cam={cam} />
            <FloatingCandles tex={tex} count={candleCount} cam={cam} reduced={reduced} />
            <FloatingDust count={small ? 180 : 340} reduced={reduced} />
            <Inscription tex={tex} cam={cam} small={small} />
            {!reduced && BOOKS.slice(0, bookCount).map((b, i) => <EnchantedBook key={i} b={b} tex={tex} cam={cam} />)}
          </Canvas>
        </div>
      )}
    </div>
  );
}
