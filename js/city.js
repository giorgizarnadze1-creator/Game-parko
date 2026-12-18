/**
 * Parko — Procedural evening Tbilisi street (Vake–Saburtalo vibe).
 * Builds sky dome, distant Mtatsminda ridge & TV tower, avenue road, sidewalks,
 * mid-rise apartments with warm evening windows & awnings, streetlamps, trees,
 * parking bays (red/green/target states), and parked placeholder cars.
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { COLORS, PARKING_BAYS, WORLD } from "./settings.js";

/** Helper: small deterministic hash so city layout never jumps randomly between reloads */
function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Procedural asphalt albedo texture with subtle wear and center dashed lines */
function createAsphaltTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = COLORS.asphalt;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle mineral speckle
  for (let i = 0; i < 4800; i++) {
    const x = Math.floor(seeded(i * 1.3) * 512);
    const y = Math.floor(seeded(i * 2.7) * 512);
    const shade = 28 + Math.floor(seeded(i * 4.1) * 28);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Faint driving lane tire wear
  const wear = [168, 212, 300, 344];
  for (const wx of wear) {
    const grad = ctx.createLinearGradient(wx - 16, 0, wx + 16, 0);
    grad.addColorStop(0, "rgba(10,14,24,0)");
    grad.addColorStop(0.5, "rgba(10,14,24,0.22)");
    grad.addColorStop(1, "rgba(10,14,24,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(wx - 16, 0, 32, 512);
  }

  // Outer parking-lane separator lines
  ctx.fillStyle = "rgba(232, 238, 245, 0.55)";
  ctx.fillRect(92, 0, 5, 512);
  ctx.fillRect(415, 0, 5, 512);

  // Center double-dashed warm Tbilisi road divider
  ctx.fillStyle = "rgba(245, 198, 92, 0.78)";
  ctx.fillRect(250, 28, 4, 108);
  ctx.fillRect(250, 284, 4, 108);
  ctx.fillRect(258, 28, 4, 108);
  ctx.fillRect(258, 284, 4, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, WORLD.roadLength / 16);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Procedural Tbilisi sidewalk tile texture */
function createSidewalkTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = COLORS.sidewalk;
  ctx.fillRect(0, 0, 256, 256);

  const tileW = 64;
  const tileH = 64;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const n = seeded(row * 13 + col * 7);
      const base = 86 + Math.floor(n * 18);
      ctx.fillStyle = `rgb(${base + 4}, ${base}, ${base - 2})`;
      ctx.fillRect(col * tileW + 2, row * tileH + 2, tileW - 4, tileH - 4);
    }
  }

  ctx.strokeStyle = "rgba(26, 24, 28, 0.45)";
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, WORLD.roadLength / 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Procedural evening apartment facade with warm lit windows & ground-floor shops */
function createFacadeTexture(palette, floors, cols, seedOffset, maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  // Plaster wall base
  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle horizontal floor cornices
  const groundH = 88;
  const upperH = 512 - groundH;
  const floorH = upperH / floors;

  ctx.fillStyle = palette.trim;
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 512 - groundH - 8, 256, 10);

  for (let f = 0; f < floors; f++) {
    const yTop = f * floorH + 14;
    ctx.fillStyle = "rgba(40, 32, 28, 0.14)";
    ctx.fillRect(0, yTop + floorH - 4, 256, 3);

    for (let c = 0; c < cols; c++) {
      const cellW = 256 / cols;
      const wx = c * cellW + cellW * 0.2;
      const ww = cellW * 0.6;
      const wy = yTop + floorH * 0.2;
      const wh = floorH * 0.58;

      const litRoll = seeded(seedOffset + f * 17 + c * 31);
      // Window frame
      ctx.fillStyle = palette.trim;
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      if (litRoll > 0.36) {
        // Warm Tbilisi evening apartment window glow
        const warmGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (litRoll > 0.78) {
          warmGrad.addColorStop(0, "#ffe4ad");
          warmGrad.addColorStop(1, "#f2b25c");
        } else {
          warmGrad.addColorStop(0, "#f6c989");
          warmGrad.addColorStop(1, "#b87442");
        }
        ctx.fillStyle = warmGrad;
      } else {
        // Cool evening dark glass
        ctx.fillStyle = "#263149";
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Window cross mullions
      ctx.fillStyle = "rgba(38, 30, 26, 0.55)";
      ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh * 0.45, ww, 2.5);
    }
  }

  // Ground-floor storefront windows (cafes, bakeries, pharmacies)
  ctx.fillStyle = "#3a3132";
  ctx.fillRect(0, 512 - groundH, 256, groundH);
  for (let s = 0; s < 2; s++) {
    const sx = 18 + s * 124;
    const sw = 96;
    const sy = 512 - groundH + 18;
    const sh = 62;
    const shopGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    shopGrad.addColorStop(0, "#ffd996");
    shopGrad.addColorStop(1, "#c87b3d");
    ctx.fillStyle = shopGrad;
    ctx.fillRect(sx, sy, sw, sh);

    ctx.strokeStyle = "#231e21";
    ctx.lineWidth = 4;
    ctx.strokeRect(sx, sy, sw, sh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Procedural dusk sky dome texture with subtle stars and rose-amber Tbilisi horizon */
function createSkyDome() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, COLORS.skyZenith);
  grad.addColorStop(0.32, COLORS.skyMid);
  grad.addColorStop(0.52, COLORS.skyHorizon);
  grad.addColorStop(0.62, "#2f2439");
  grad.addColorStop(1.0, "#151829");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle sunset glow disc low toward the western/northern horizon
  const glow = ctx.createRadialGradient(256, 258, 8, 256, 258, 120);
  glow.addColorStop(0, "rgba(255, 192, 130, 0.55)");
  glow.addColorStop(0.45, "rgba(232, 122, 98, 0.2)");
  glow.addColorStop(1, "rgba(232, 122, 98, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 140, 512, 240);

  // Delicate early evening stars near zenith
  for (let i = 0; i < 120; i++) {
    const x = seeded(i * 3.1) * 512;
    const y = seeded(i * 7.3) * 190;
    const r = 0.6 + seeded(i * 11.7) * 1.1;
    const alpha = 0.25 + seeded(i * 13.9) * 0.55;
    ctx.fillStyle = `rgba(248, 250, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const skyGeo = new THREE.SphereGeometry(240, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

/** Soft radial glow texture used beneath streetlamps and contact shadows */
function createRadialGlowTexture(innerRgba, outerRgba) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Composite "P" decal canvas texture for parking bays */
function createParkingPTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 7;
  ctx.strokeRect(18, 18, 92, 92);

  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.font = "700 68px Space Grotesk, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("P", 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Distant Mtatsminda hillside silhouettes & iconic Tbilisi TV tower */
function createMtatsmindaBackdrop() {
  const group = new THREE.Group();

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x222038,
    roughness: 0.95,
    metalness: 0.0,
  });

  // Layered rolling hills behind the north end of the avenue
  const hills = [
    { x: -65, z: -145, rx: 68, ry: 28, rz: 36 },
    { x: 10, z: -162, rx: 86, ry: 38, rz: 44 },
    { x: 85, z: -140, rx: 62, ry: 26, rz: 34 },
  ];

  for (const h of hills) {
    const geo = new THREE.SphereGeometry(1, 20, 14);
    const mesh = new THREE.Mesh(geo, ridgeMat);
    mesh.scale.set(h.rx, h.ry, h.rz);
    mesh.position.set(h.x, -4, h.z);
    group.add(mesh);
  }

  // Stylized Tbilisi TV Tower silhouette on the central peak
  const tower = new THREE.Group();
  tower.position.set(-14, 30, -155);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f5c,
    roughness: 0.5,
    metalness: 0.6,
  });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.2, 34, 8), steelMat);
  mast.position.y = 17;
  tower.add(mast);

  // Two signature observation / platform rings
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.4,
    metalness: 0.7,
  });
  const lowerRing = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 2.9, 1.4, 12), ringMat);
  lowerRing.position.y = 16;
  tower.add(lowerRing);

  const upperRing = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.1, 1.1, 12), ringMat);
  upperRing.position.y = 26;
  tower.add(upperRing);

  // Red beacon on top
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff5a5a })
  );
  beacon.position.y = 35;
  tower.add(beacon);

  group.add(tower);
  return group;
}

/** Composite parked car placeholder (6–8 parts, grounded at y = 0) */
function createParkedCar(colorHex, isSuv = false) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.58,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    roughness: 0.12,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x191b22,
    roughness: 0.9,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.88,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const width = isSuv ? 1.92 : 1.78;
  const length = isSuv ? 4.45 : 4.15;
  const bodyH = isSuv ? 0.88 : 0.72;
  const cabinH = isSuv ? 0.74 : 0.58;
  const cabinL = isSuv ? 2.65 : 2.1;

  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), bodyMat);
  chassis.position.y = 0.34 + bodyH / 2;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, cabinH, cabinL), glassMat);
  cabin.position.set(0, 0.34 + bodyH + cabinH / 2 - 0.05, isSuv ? -0.25 : -0.1);
  cabin.castShadow = true;
  car.add(cabin);

  // Painted roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.1, cabinL - 0.24), bodyMat);
  roof.position.set(0, 0.34 + bodyH + cabinH - 0.04, isSuv ? -0.25 : -0.1);
  car.add(roof);

  // Four wheels
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.28, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const wheelCoords = [
    [-width / 2 + 0.05, 0.34, length / 2 - 0.82],
    [width / 2 - 0.05, 0.34, length / 2 - 0.82],
    [-width / 2 + 0.05, 0.34, -length / 2 + 0.82],
    [width / 2 - 0.05, 0.34, -length / 2 + 0.82],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, wy, wz);
    car.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, wy, wz);
    car.add(rim);
  }

  // Headlights (-Z front) and taillights (+Z rear)
  const lightGeo = new THREE.BoxGeometry(0.34, 0.14, 0.06);
  for (const lx of [-width / 2 + 0.34, width / 2 - 0.34]) {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(lx, 0.72, -length / 2 - 0.01);
    car.add(hl);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(lx, 0.74, length / 2 + 0.01);
    car.add(tl);
  }

  return car;
}

/** Composite Tbilisi evening streetlamp with soft amber pool glow */
function createStreetlamp(glowTexture, side) {
  const lamp = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x2a3140,
    roughness: 0.42,
    metalness: 0.78,
  });

  // Ground base collar
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 10), poleMat);
  base.position.y = 0.275;
  base.castShadow = true;
  lamp.add(base);

  // Tall shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 5.8, 10), poleMat);
  shaft.position.y = 3.2;
  shaft.castShadow = true;
  lamp.add(shaft);

  // Overhang arm reaching toward the road (-side * X)
  const inward = -side;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.1), poleMat);
  arm.position.set(inward * 0.85, 6.02, 0);
  lamp.add(arm);

  // Lamp housing
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.34), poleMat);
  head.position.set(inward * 1.65, 5.95, 0);
  lamp.add(head);

  // Glowing bulb diffuser
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.06, 0.24),
    new THREE.MeshBasicMaterial({ color: COLORS.lampBulbHex })
  );
  bulb.position.set(inward * 1.65, 5.86, 0);
  lamp.add(bulb);

  // Soft amber light pool decal on the street
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 7.2),
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(inward * 2.1, -WORLD.sidewalkHeight + 0.03, 0);
  lamp.add(pool);

  return lamp;
}

/** Composite Chavchavadze-style Plane Tree (Platanus) */
function createPlaneTree(seedVal) {
  const tree = new THREE.Group();
  const scale = 0.88 + seeded(seedVal) * 0.32;

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b5848,
    roughness: 0.92,
    metalness: 0.0,
  });
  const planterMat = new THREE.MeshStandardMaterial({
    color: 0x52525b,
    roughness: 0.85,
  });
  const leafPalette = [0x3d5c3a, 0x4b6e3f, 0x2f4d35];
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafPalette[Math.floor(seeded(seedVal + 5) * leafPalette.length)],
    roughness: 0.82,
    metalness: 0.0,
  });

  // Low stone planter rim flush on sidewalk
  const planter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.5), planterMat);
  planter.position.y = 0.08;
  planter.receiveShadow = true;
  tree.add(planter);

  // Trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 2.7 * scale, 8), trunkMat);
  trunk.position.y = 1.35 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  // Clustered asymmetric foliage canopy
  const puffs = [
    { x: 0, y: 3.1 * scale, z: 0, r: 1.45 * scale },
    { x: 0.72, y: 2.65 * scale, z: 0.35, r: 0.95 * scale },
    { x: -0.68, y: 2.7 * scale, z: -0.4, r: 1.02 * scale },
    { x: 0.2, y: 3.7 * scale, z: -0.25, r: 0.92 * scale },
  ];
  for (const p of puffs) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 1), leafMat);
    crown.position.set(p.x, p.y, p.z);
    crown.castShadow = true;
    tree.add(crown);
  }

  return tree;
}

/** Composite Tbilisi mid-rise building with balconies and ground-floor awning */
function createBuilding(width, height, depth, palette, seedVal, maxAnisotropy) {
  const bldg = new THREE.Group();
  const floors = Math.max(4, Math.min(7, Math.round(height / 3.4)));
  const cols = Math.max(3, Math.round(width / 3.2));

  const facadeTex = createFacadeTexture(palette, floors, cols, seedVal, maxAnisotropy);
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: palette.wall,
    roughness: 0.85,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x333642,
    roughness: 0.9,
  });

  // Main tower volume
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]
  );
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  bldg.add(body);

  // Roof parapet trim
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.36, 0.55, depth + 0.36),
    sideMat
  );
  parapet.position.y = height + 0.275;
  bldg.add(parapet);

  // Ground-floor awning facing the avenue (both +X / -X faces handled cleanly)
  const awningMat = new THREE.MeshStandardMaterial({
    color: palette.awning,
    roughness: 0.65,
    metalness: 0.05,
  });
  for (const dir of [-1, 1]) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, depth * 0.72), awningMat);
    awning.position.set(dir * (width / 2 + 0.52), 3.3, 0);
    awning.rotation.z = dir * -0.22;
    bldg.add(awning);
  }

  // Stylized Tbilisi balconies protruding toward the street
  const balcMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    roughness: 0.78,
  });
  const balcFloors = Math.min(floors - 1, 3);
  for (let f = 1; f <= balcFloors; f++) {
    const by = 4.2 + f * 3.1;
    if (by > height - 1.5) continue;
    for (const dir of [-1, 1]) {
      const balc = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, depth * 0.36), balcMat);
      balc.position.set(dir * (width / 2 + 0.35), by, (seeded(seedVal + f) - 0.5) * depth * 0.22);
      balc.castShadow = true;
      bldg.add(balc);
    }
  }

  return bldg;
}

/**
 * Builds the entire evening Tbilisi scene and returns a controller object
 * so later steps can flip parking bay states and animate glow pulses.
 */
export function buildCity(scene, maxAnisotropy) {
  const cityGroup = new THREE.Group();
  const bayControllers = new Map();
  const parkedCars = [];

  // 1. Evening sky dome + Mtatsminda hills & Tbilisi TV Tower
  cityGroup.add(createSkyDome());
  cityGroup.add(createMtatsmindaBackdrop());

  // 2. Extended dark evening ground plane so the world never drops into void
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1e2230,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.groundSize, WORLD.groundSize),
    groundMat
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  cityGroup.add(ground);

  // 3. Main Vake–Saburtalo asphalt avenue
  const roadTex = createAsphaltTexture(maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.78,
    metalness: 0.06,
  });
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.roadWidth, WORLD.roadLength),
    roadMat
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  road.receiveShadow = true;
  cityGroup.add(road);

  // Crosswalk stripes near the south/north ends for authentic city framing
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const cz of [40, -68]) {
    for (let sx = -WORLD.drivingHalfWidth; sx <= WORLD.drivingHalfWidth; sx += 1.4) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 3.2), stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(sx, 0.015, cz);
      cityGroup.add(stripe);
    }
  }

  // 4. Elevated sidewalks + curbs along both sides
  const sidewalkTex = createSidewalkTexture(maxAnisotropy);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: COLORS.curb,
    roughness: 0.84,
  });

  for (const side of [-1, 1]) {
    const swX = side * (WORLD.roadWidth / 2 + WORLD.sidewalkWidth / 2);
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD.sidewalkWidth, WORLD.sidewalkHeight, WORLD.roadLength),
      sidewalkMat
    );
    sw.position.set(swX, WORLD.sidewalkHeight / 2, 0);
    sw.receiveShadow = true;
    cityGroup.add(sw);

    const curbX = side * (WORLD.roadWidth / 2 + WORLD.curbWidth / 2);
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD.curbWidth, WORLD.sidewalkHeight + 0.03, WORLD.roadLength),
      curbMat
    );
    curb.position.set(curbX, (WORLD.sidewalkHeight + 0.03) / 2, 0);
    curb.receiveShadow = true;
    cityGroup.add(curb);
  }

  // 5. Tbilisi streetlamps with warm amber ground pools
  const lampGlowTex = createRadialGlowTexture(
    "rgba(255, 198, 108, 0.85)",
    "rgba(255, 152, 62, 0)"
  );
  const heroLightPositions = [-22, 12];
  for (const side of [-1, 1]) {
    const lampX = side * (WORLD.roadWidth / 2 + 0.95);
    for (let z = -66; z <= 52; z += WORLD.lampSpacing) {
      const lamp = createStreetlamp(lampGlowTex, side);
      lamp.position.set(lampX, WORLD.sidewalkHeight, z + (side === 1 ? 8 : 0));
      cityGroup.add(lamp);
    }
  }
  // Keep real dynamic PointLights low in count (2 warm pools) for crisp frame rates
  for (const lz of heroLightPositions) {
    const pt = new THREE.PointLight(COLORS.lampGlowHex, 14, 24, 1.8);
    pt.position.set(lz > 0 ? -4.2 : 4.2, 5.2, lz);
    cityGroup.add(pt);
  }

  // 6. Plane trees along sidewalks
  let treeSeed = 1;
  for (const side of [-1, 1]) {
    const treeX = side * (WORLD.roadWidth / 2 + 3.25);
    for (let z = -62; z <= 48; z += WORLD.treeSpacing) {
      const tree = createPlaneTree(treeSeed++);
      tree.position.set(treeX, WORLD.sidewalkHeight, z + (side === 1 ? 5 : 0));
      cityGroup.add(tree);
    }
  }

  // 7. Tbilisi mid-rise buildings lining both sides of the avenue
  let bSeed = 10;
  for (const side of [-1, 1]) {
    let cursorZ = -78;
    while (cursorZ < 68) {
      const depth = 13 + seeded(bSeed) * 6;
      const width = 10 + seeded(bSeed + 3) * 4;
      const height = 14 + seeded(bSeed + 7) * 14;
      const palette = COLORS.buildingPalettes[bSeed % COLORS.buildingPalettes.length];

      const bldg = createBuilding(width, height, depth, palette, bSeed * 19, maxAnisotropy);
      const bx = side * (WORLD.roadWidth / 2 + WORLD.sidewalkWidth + width / 2 + 0.6);
      bldg.position.set(bx, 0, cursorZ + depth / 2);
      cityGroup.add(bldg);

      cursorZ += depth + 3.5;
      bSeed += 1;
    }
  }

  // 8. Parking bays + LED curb sensor bollards + placeholder parked cars
  const pTex = createParkingPTexture(maxAnisotropy);
  const contactShadowTex = createRadialGlowTexture(
    "rgba(4, 8, 18, 0.75)",
    "rgba(4, 8, 18, 0)"
  );
  const parkedColors = [0x3b82f6, 0xe2e8f0, 0x475569, 0x991b1b, 0x1e293b, 0x64748b, 0xd97706];

  PARKING_BAYS.forEach((bay, index) => {
    const bayGroup = new THREE.Group();
    bayGroup.position.set(bay.x, 0, bay.z);

    // Subtle colored glowing surface pad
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

    // Crisp painted border rectangle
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

    // "P" ground decal
    const pDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({
        map: pTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    pDecal.rotation.x = -Math.PI / 2;
    pDecal.position.y = 0.036;
    bayGroup.add(pDecal);

    // Smart Parko sensor bollard on the sidewalk curb beside each bay
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.7,
    });
    const bollard = new THREE.Group();
    const bollardX = bay.side * (bay.width / 2 + 0.55);
    bollard.position.set(bollardX, WORLD.sidewalkHeight, 0);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.72, 10), postMat);
    stem.position.y = 0.36;
    bollard.add(stem);

    const ledMat = new THREE.MeshBasicMaterial({ color: COLORS.occupiedRed });
    const ledCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 10), ledMat);
    ledCap.position.y = 0.76;
    bollard.add(ledCap);

    bayGroup.add(bollard);

    // Placeholder parked car inside occupied bays for Step 1 visual richness
    const isSuv = index % 4 === 1;
    const car = createParkedCar(parkedColors[index % parkedColors.length], isSuv);
    car.rotation.y = bay.side === -1 ? Math.PI : 0; // Parked facing flow of traffic
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.1),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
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

  /** Updates a parking bay's visual state: 'occupied' | 'free' | 'target' | 'reserved' */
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

  /** Subtle breathing pulse on free/target bays inside the animation loop */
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
