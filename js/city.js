/**
 * Parko — Lightweight Evening Tbilisi Street (Vake–Saburtalo vibe).
 * Uses MeshLambertMaterial / MeshBasicMaterial, zero real-time shadows,
 * zero dynamic PointLights, and soft additive halo sprites/pools for streetlamps.
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { COLORS, PARKING_BAYS, WORLD } from "./settings.js";

/** Helper: deterministic hash so city layout stays consistent across reloads */
function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Procedural asphalt albedo texture with subtle wear and lane lines */
function createAsphaltTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = COLORS.asphalt;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(seeded(i * 1.3) * 256);
    const y = Math.floor(seeded(i * 2.7) * 256);
    const shade = 30 + Math.floor(seeded(i * 4.1) * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer parking-lane separator lines
  ctx.fillStyle = "rgba(232, 238, 245, 0.58)";
  ctx.fillRect(46, 0, 3, 256);
  ctx.fillRect(207, 0, 3, 256);

  // Center double-dashed warm Tbilisi road divider
  ctx.fillStyle = "rgba(245, 198, 92, 0.8)";
  ctx.fillRect(124, 14, 2, 54);
  ctx.fillRect(124, 142, 2, 54);
  ctx.fillRect(129, 14, 2, 54);
  ctx.fillRect(129, 142, 2, 54);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, WORLD.roadLength / 16);
  return tex;
}

/** Procedural Tbilisi sidewalk tile texture */
function createSidewalkTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = COLORS.sidewalk;
  ctx.fillRect(0, 0, 128, 128);

  const tile = 32;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const n = seeded(row * 13 + col * 7);
      const base = 88 + Math.floor(n * 18);
      ctx.fillStyle = `rgb(${base + 4}, ${base}, ${base - 2})`;
      ctx.fillRect(col * tile + 1, row * tile + 1, tile - 2, tile - 2);
    }
  }

  ctx.strokeStyle = "rgba(26, 24, 28, 0.42)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, WORLD.roadLength / 8);
  return tex;
}

/** Procedural evening apartment facade with warm lit windows & ground-floor shops */
function createFacadeTexture(palette, floors, cols, seedOffset) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, 128, 256);

  const groundH = 44;
  const upperH = 256 - groundH;
  const floorH = upperH / floors;

  ctx.fillStyle = palette.trim;
  ctx.fillRect(0, 0, 128, 6);
  ctx.fillRect(0, 256 - groundH - 4, 128, 5);

  for (let f = 0; f < floors; f++) {
    const yTop = f * floorH + 7;
    ctx.fillStyle = "rgba(40, 32, 28, 0.16)";
    ctx.fillRect(0, yTop + floorH - 2, 128, 2);

    for (let c = 0; c < cols; c++) {
      const cellW = 128 / cols;
      const wx = c * cellW + cellW * 0.2;
      const ww = cellW * 0.6;
      const wy = yTop + floorH * 0.2;
      const wh = floorH * 0.58;

      const litRoll = seeded(seedOffset + f * 17 + c * 31);
      ctx.fillStyle = palette.trim;
      ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

      if (litRoll > 0.36) {
        ctx.fillStyle = litRoll > 0.78 ? "#ffd78e" : "#dfa25f";
      } else {
        ctx.fillStyle = "#263149";
      }
      ctx.fillRect(wx, wy, ww, wh);
    }
  }

  // Ground-floor glowing storefront windows
  ctx.fillStyle = "#3a3132";
  ctx.fillRect(0, 256 - groundH, 128, groundH);
  for (let s = 0; s < 2; s++) {
    const sx = 9 + s * 62;
    ctx.fillStyle = "#f2be6b";
    ctx.fillRect(sx, 256 - groundH + 9, 48, 30);
    ctx.strokeStyle = "#231e21";
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, 256 - groundH + 9, 48, 30);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural dusk sky dome texture */
function createSkyDome() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, COLORS.skyZenith);
  grad.addColorStop(0.32, COLORS.skyMid);
  grad.addColorStop(0.52, COLORS.skyHorizon);
  grad.addColorStop(0.62, "#2f2439");
  grad.addColorStop(1.0, "#151829");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const glow = ctx.createRadialGradient(128, 129, 4, 128, 129, 64);
  glow.addColorStop(0, "rgba(255, 192, 130, 0.52)");
  glow.addColorStop(0.45, "rgba(232, 122, 98, 0.18)");
  glow.addColorStop(1, "rgba(232, 122, 98, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 70, 256, 120);

  for (let i = 0; i < 60; i++) {
    const x = seeded(i * 3.1) * 256;
    const y = seeded(i * 7.3) * 95;
    const r = 0.5 + seeded(i * 11.7) * 0.9;
    ctx.fillStyle = `rgba(248, 250, 255, ${0.3 + seeded(i * 13.9) * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  return new THREE.Mesh(
    new THREE.SphereGeometry(240, 20, 12),
    new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
}

/** Soft radial glow texture reused for streetlamp halos, ground pools, and contact shadows */
function createRadialGlowTexture(innerRgba, outerRgba) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** "P" decal canvas texture for parking bays */
function createParkingPTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 4;
  ctx.strokeRect(9, 9, 46, 46);

  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.font = "700 34px Space Grotesk, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("P", 32, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Distant Mtatsminda hillside silhouettes & iconic Tbilisi TV tower */
function createMtatsmindaBackdrop() {
  const group = new THREE.Group();
  const ridgeMat = new THREE.MeshBasicMaterial({ color: 0x201d35 });

  const hills = [
    { x: -65, z: -145, rx: 68, ry: 28, rz: 36 },
    { x: 10, z: -162, rx: 86, ry: 38, rz: 44 },
    { x: 85, z: -140, rx: 62, ry: 26, rz: 34 },
  ];
  for (const h of hills) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), ridgeMat);
    mesh.scale.set(h.rx, h.ry, h.rz);
    mesh.position.set(h.x, -4, h.z);
    group.add(mesh);
  }

  const tower = new THREE.Group();
  tower.position.set(-14, 30, -155);

  const steelMat = new THREE.MeshBasicMaterial({ color: 0x3a3f5c });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.2, 34, 6), steelMat);
  mast.position.y = 17;
  tower.add(mast);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xd99438 });
  const lowerRing = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 2.9, 1.4, 8), ringMat);
  lowerRing.position.y = 16;
  tower.add(lowerRing);

  const upperRing = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.1, 1.1, 8), ringMat);
  upperRing.position.y = 26;
  tower.add(upperRing);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.8, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff5a5a })
  );
  beacon.position.y = 35;
  tower.add(beacon);

  group.add(tower);
  return group;
}

/** Shared lightweight materials & geometries for parked cars */
function createParkedCar(colorHex, isSuv, shared) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });

  const width = isSuv ? 1.92 : 1.78;
  const length = isSuv ? 4.45 : 4.15;
  const bodyH = isSuv ? 0.88 : 0.72;
  const cabinH = isSuv ? 0.74 : 0.58;
  const cabinL = isSuv ? 2.65 : 2.1;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), bodyMat);
  chassis.position.y = 0.34 + bodyH / 2;
  car.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.18, cabinH, cabinL),
    shared.glassMat
  );
  cabin.position.set(0, 0.34 + bodyH + cabinH / 2 - 0.05, isSuv ? -0.25 : -0.1);
  car.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.24, 0.1, cabinL - 0.24),
    bodyMat
  );
  roof.position.set(0, 0.34 + bodyH + cabinH - 0.04, isSuv ? -0.25 : -0.1);
  car.add(roof);

  const wheelCoords = [
    [-width / 2 + 0.05, 0.34, length / 2 - 0.82],
    [width / 2 - 0.05, 0.34, length / 2 - 0.82],
    [-width / 2 + 0.05, 0.34, -length / 2 + 0.82],
    [width / 2 - 0.05, 0.34, -length / 2 + 0.82],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const tire = new THREE.Mesh(shared.wheelGeo, shared.tireMat);
    tire.position.set(wx, wy, wz);
    car.add(tire);
  }

  for (const lx of [-width / 2 + 0.34, width / 2 - 0.34]) {
    const hl = new THREE.Mesh(shared.lightGeo, shared.headMat);
    hl.position.set(lx, 0.72, -length / 2 - 0.01);
    car.add(hl);
    const tl = new THREE.Mesh(shared.lightGeo, shared.tailMat);
    tl.position.set(lx, 0.74, length / 2 + 0.01);
    car.add(tl);
  }

  return car;
}

/** Lightweight streetlamp with bulb + halo sprite + ground glow circle (zero PointLights!) */
function createStreetlamp(poleMat, bulbMat, poolMat, haloMat, side) {
  const lamp = new THREE.Group();

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.0, 6), poleMat);
  shaft.position.y = 3.0;
  lamp.add(shaft);

  const inward = -side;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.1), poleMat);
  arm.position.set(inward * 0.85, 5.95, 0);
  lamp.add(arm);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.26), bulbMat);
  bulb.position.set(inward * 1.65, 5.84, 0);
  lamp.add(bulb);

  // Soft glowing halo sprite around bulb
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(inward * 1.65, 5.8, 0);
  halo.scale.set(2.8, 2.8, 1);
  lamp.add(halo);

  // Soft warm amber light circle on the asphalt
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(inward * 2.1, -WORLD.sidewalkHeight + 0.025, 0);
  lamp.add(pool);

  return lamp;
}

/** Lightweight Chavchavadze-style Plane Tree */
function createPlaneTree(seedVal, trunkMat, planterMat, leafMats) {
  const tree = new THREE.Group();
  const scale = 0.88 + seeded(seedVal) * 0.3;
  const leafMat = leafMats[Math.floor(seeded(seedVal + 5) * leafMats.length)];

  const planter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.5), planterMat);
  planter.position.y = 0.08;
  tree.add(planter);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.6 * scale, 6), trunkMat);
  trunk.position.y = 1.3 * scale;
  tree.add(trunk);

  const crownMain = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55 * scale, 0), leafMat);
  crownMain.position.set(0, 3.1 * scale, 0);
  tree.add(crownMain);

  const crownSide = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0 * scale, 0), leafMat);
  crownSide.position.set(0.65, 2.75 * scale, 0.28);
  tree.add(crownSide);

  return tree;
}

/** Lightweight Tbilisi mid-rise building with balconies and ground-floor awning */
function createBuilding(width, height, depth, palette, seedVal, facadeCache) {
  const bldg = new THREE.Group();
  const floors = Math.max(4, Math.min(7, Math.round(height / 3.4)));
  const cols = Math.max(3, Math.round(width / 3.2));
  const styleKey = `${palette.wall}_${floors}_${cols}`;

  let facadeMat = facadeCache.get(styleKey);
  if (!facadeMat) {
    const tex = createFacadeTexture(palette, floors, cols, seedVal);
    facadeMat = new THREE.MeshLambertMaterial({ map: tex });
    facadeCache.set(styleKey, facadeMat);
  }
  const sideMat = new THREE.MeshLambertMaterial({ color: palette.wall });
  const roofMat = new THREE.MeshBasicMaterial({ color: 0x2e3140 });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]
  );
  body.position.y = height / 2;
  bldg.add(body);

  const awningMat = new THREE.MeshLambertMaterial({ color: palette.awning });
  for (const dir of [-1, 1]) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, depth * 0.72), awningMat);
    awning.position.set(dir * (width / 2 + 0.52), 3.3, 0);
    awning.rotation.z = dir * -0.22;
    bldg.add(awning);
  }

  const balcMat = new THREE.MeshLambertMaterial({ color: palette.trim });
  const balcFloors = Math.min(floors - 1, 2);
  for (let f = 1; f <= balcFloors; f++) {
    const by = 4.6 + f * 3.4;
    if (by > height - 1.5) continue;
    for (const dir of [-1, 1]) {
      const balc = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.68, depth * 0.34), balcMat);
      balc.position.set(dir * (width / 2 + 0.35), by, (seeded(seedVal + f) - 0.5) * depth * 0.2);
      bldg.add(balc);
    }
  }

  return bldg;
}

/**
 * Builds the lightweight evening Tbilisi scene and returns a controller object.
 */
export function buildCity(scene) {
  const cityGroup = new THREE.Group();
  const bayControllers = new Map();
  const parkedCars = [];

  // 1. Evening sky dome + Mtatsminda hills & TV tower
  cityGroup.add(createSkyDome());
  cityGroup.add(createMtatsmindaBackdrop());

  // 2. Extended dark evening ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.groundSize, WORLD.groundSize),
    new THREE.MeshBasicMaterial({ color: 0x1e2230 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  cityGroup.add(ground);

  // 3. Main Vake–Saburtalo asphalt avenue
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.roadWidth, WORLD.roadLength),
    new THREE.MeshLambertMaterial({ map: createAsphaltTexture() })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  cityGroup.add(road);

  // Crosswalk stripes near ends
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xdbe4ee });
  for (const cz of [40, -68]) {
    for (let sx = -WORLD.drivingHalfWidth; sx <= WORLD.drivingHalfWidth; sx += 1.4) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 3.2), stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(sx, 0.015, cz);
      cityGroup.add(stripe);
    }
  }

  // 4. Sidewalks + curbs
  const sidewalkMat = new THREE.MeshLambertMaterial({ map: createSidewalkTexture() });
  const curbMat = new THREE.MeshLambertMaterial({ color: COLORS.curb });
  for (const side of [-1, 1]) {
    const swX = side * (WORLD.roadWidth / 2 + WORLD.sidewalkWidth / 2);
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD.sidewalkWidth, WORLD.sidewalkHeight, WORLD.roadLength),
      sidewalkMat
    );
    sw.position.set(swX, WORLD.sidewalkHeight / 2, 0);
    cityGroup.add(sw);

    const curbX = side * (WORLD.roadWidth / 2 + WORLD.curbWidth / 2);
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD.curbWidth, WORLD.sidewalkHeight + 0.03, WORLD.roadLength),
      curbMat
    );
    curb.position.set(curbX, (WORLD.sidewalkHeight + 0.03) / 2, 0);
    cityGroup.add(curb);
  }

  // 5. Lightweight streetlamps (0 dynamic PointLights — glowing sprites + pools instead!)
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x2b3242 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: COLORS.lampBulbHex });
  const lampGlowTex = createRadialGlowTexture(
    "rgba(255, 202, 114, 0.85)",
    "rgba(255, 152, 62, 0)"
  );
  const poolMat = new THREE.MeshBasicMaterial({
    map: lampGlowTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloMat = new THREE.SpriteMaterial({
    map: lampGlowTex,
    color: 0xffd180,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  for (const side of [-1, 1]) {
    const lampX = side * (WORLD.roadWidth / 2 + 0.95);
    for (let z = -66; z <= 52; z += WORLD.lampSpacing) {
      const lamp = createStreetlamp(poleMat, bulbMat, poolMat, haloMat, side);
      lamp.position.set(lampX, WORLD.sidewalkHeight, z + (side === 1 ? 8 : 0));
      cityGroup.add(lamp);
    }
  }

  // 6. Plane trees along sidewalks (shared materials)
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b5848 });
  const planterMat = new THREE.MeshLambertMaterial({ color: 0x52525b });
  const leafMats = [
    new THREE.MeshLambertMaterial({ color: 0x3d5c3a }),
    new THREE.MeshLambertMaterial({ color: 0x4b6e3f }),
    new THREE.MeshLambertMaterial({ color: 0x2f4d35 }),
  ];
  let treeSeed = 1;
  for (const side of [-1, 1]) {
    const treeX = side * (WORLD.roadWidth / 2 + 3.25);
    for (let z = -62; z <= 48; z += WORLD.treeSpacing) {
      const tree = createPlaneTree(treeSeed++, trunkMat, planterMat, leafMats);
      tree.position.set(treeX, WORLD.sidewalkHeight, z + (side === 1 ? 5 : 0));
      cityGroup.add(tree);
    }
  }

  // 7. Mid-rise Tbilisi buildings (cached facade materials to minimize texture uploads)
  const facadeCache = new Map();
  let bSeed = 10;
  for (const side of [-1, 1]) {
    let cursorZ = -78;
    while (cursorZ < 68) {
      const depth = 13 + seeded(bSeed) * 6;
      const width = 10 + seeded(bSeed + 3) * 4;
      const height = 14 + seeded(bSeed + 7) * 14;
      const palette = COLORS.buildingPalettes[bSeed % COLORS.buildingPalettes.length];

      const bldg = createBuilding(width, height, depth, palette, bSeed * 19, facadeCache);
      const bx = side * (WORLD.roadWidth / 2 + WORLD.sidewalkWidth + width / 2 + 0.6);
      bldg.position.set(bx, 0, cursorZ + depth / 2);
      cityGroup.add(bldg);

      cursorZ += depth + 3.5;
      bSeed += 1;
    }
  }

  // 8. Parking bays + LED curb sensor bollards + parked cars with fake dark contact blobs
  const pTex = createParkingPTexture();
  const contactShadowTex = createRadialGlowTexture(
    "rgba(4, 8, 18, 0.78)",
    "rgba(4, 8, 18, 0)"
  );
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const pDecalMat = new THREE.MeshBasicMaterial({
    map: pTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const bollardPostMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

  const parkedShared = {
    glassMat: new THREE.MeshBasicMaterial({ color: 0x18253d }),
    tireMat: new THREE.MeshBasicMaterial({ color: 0x14171e }),
    headMat: new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
    tailMat: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    wheelGeo: new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8).rotateZ(Math.PI / 2),
    lightGeo: new THREE.BoxGeometry(0.34, 0.14, 0.06),
  };
  const parkedColors = [0x3b82f6, 0xe2e8f0, 0x475569, 0x991b1b, 0x1e293b, 0x64748b, 0xd97706];

  PARKING_BAYS.forEach((bay, index) => {
    const bayGroup = new THREE.Group();
    bayGroup.position.set(bay.x, 0, bay.z);

    const padMat = new THREE.MeshBasicMaterial({
      color: COLORS.occupiedRed,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(bay.width - 0.16, bay.length - 0.18),
      padMat
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.025;
    bayGroup.add(pad);

    const borderMat = new THREE.MeshBasicMaterial({
      color: COLORS.occupiedRed,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const edges = [
      { w: bay.width, h: 0.12, x: 0, z: bay.length / 2 },
      { w: bay.width, h: 0.12, x: 0, z: -bay.length / 2 },
      { w: 0.12, h: bay.length, x: -bay.width / 2, z: 0 },
      { w: 0.12, h: bay.length, x: bay.width / 2, z: 0 },
    ];
    for (const e of edges) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(e.w, e.h), borderMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(e.x, 0.032, e.z);
      bayGroup.add(strip);
    }

    const pDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), pDecalMat);
    pDecal.rotation.x = -Math.PI / 2;
    pDecal.position.y = 0.036;
    bayGroup.add(pDecal);

    const bollard = new THREE.Group();
    bollard.position.set(bay.side * (bay.width / 2 + 0.55), WORLD.sidewalkHeight, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.72, 6), bollardPostMat);
    stem.position.y = 0.36;
    bollard.add(stem);

    const ledMat = new THREE.MeshBasicMaterial({ color: COLORS.occupiedRed });
    const ledCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 6), ledMat);
    ledCap.position.y = 0.76;
    bollard.add(ledCap);
    bayGroup.add(bollard);

    const isSuv = index % 4 === 1;
    const car = createParkedCar(parkedColors[index % parkedColors.length], isSuv, parkedShared);
    car.rotation.y = bay.side === -1 ? Math.PI : 0;

    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.1), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.04;
    car.add(shadowPlane);

    bayGroup.add(car);
    parkedCars.push({ id: bay.id, mesh: car });
    cityGroup.add(bayGroup);

    bayControllers.set(bay.id, {
      meta: bay,
      group: bayGroup,
      padMat,
      borderMat,
      ledMat,
      car,
      state: bay.initialState,
    });
  });

  scene.add(cityGroup);

  function setBayState(id, state) {
    const ctrl = bayControllers.get(id);
    if (!ctrl) return;
    ctrl.state = state;

    let colorHex = COLORS.occupiedRed;
    let padOpacity = 0.3;
    let showCar = true;

    if (state === "free") {
      colorHex = COLORS.parkoGreen;
      padOpacity = 0.42;
      showCar = false;
    } else if (state === "target") {
      colorHex = COLORS.parkoGreenBright;
      padOpacity = 0.56;
      showCar = false;
    } else if (state === "reserved") {
      colorHex = COLORS.reservedAmber;
      padOpacity = 0.38;
      showCar = false;
    }

    ctrl.padMat.color.setHex(colorHex);
    ctrl.padMat.opacity = padOpacity;
    ctrl.borderMat.color.setHex(colorHex);
    ctrl.ledMat.color.setHex(colorHex);
    ctrl.car.visible = showCar;
  }

  function update(elapsed) {
    for (const ctrl of bayControllers.values()) {
      if (ctrl.state === "free" || ctrl.state === "target") {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
        ctrl.padMat.opacity = ctrl.state === "target" ? 0.4 + wave * 0.28 : 0.26 + wave * 0.18;
      }
    }
  }

  return {
    group: cityGroup,
    bays: bayControllers,
    parkedCars,
    setBayState,
    update,
  };
}
