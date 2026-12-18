/**
 * Parko — Central settings and world layout constants.
 * Change values here to tune the Tbilisi street, colors, camera, and future gameplay.
 */

export const ASSETS = {
  // Placeholder path ready for your uploaded .glb driver character in Step 2.
  characterModelPath: "./assets/character.glb",
};

export const STORAGE_KEYS = {
  bestScore: "parko_best_score_v1",
  parkPoints: "parko_points_v1",
};

export const WORLD = {
  // Avenue runs along the Z axis (-Z is forward toward Mtatsminda/horizon)
  roadLength: 170,
  roadWidth: 16.0,
  drivingHalfWidth: 4.8, // Center driving lanes before parking bays
  sidewalkWidth: 5.2,
  sidewalkHeight: 0.18,
  curbWidth: 0.28,
  bayWidth: 2.5,
  bayLength: 5.4,
  lampSpacing: 22,
  treeSpacing: 16,
  groundSize: 420,
};

export const COLORS = {
  // Dusk sky & fog (warm rose-amber horizon fading to deep Tbilisi indigo)
  skyZenith: "#0d162c",
  skyMid: "#2c2b4e",
  skyHorizon: "#864e56",
  fogHex: 0x3b314c,

  // Lighting
  keyLightHex: 0xffc792, // Warm sunset/evening key
  hemiSkyHex: 0x6b82b8, // Cool twilight sky fill
  hemiGroundHex: 0x3a2c24, // Warm asphalt bounce
  rimLightHex: 0x89a9ff,
  lampBulbHex: 0xffd58a,
  lampGlowHex: 0xffaa4c,

  // Parko semantic colors
  parkoGreen: 0x22c55e,
  parkoGreenBright: 0x4ade80,
  occupiedRed: 0xef4444,
  bluetoothBlue: 0x38bdf8,
  promoGold: 0xf59e0b,
  reservedAmber: 0xfbbf24,

  // City materials
  asphalt: "#262b38",
  sidewalk: "#5e5a5a",
  curb: 0x77716e,
  buildingPalettes: [
    { wall: "#d7c3a8", trim: "#9e886c", awning: 0x1e4d3b }, // Vake limestone
    { wall: "#c78d73", trim: "#8c5743", awning: 0x6b2832 }, // Tbilisi terracotta
    { wall: "#d6ceb9", trim: "#8e887a", awning: 0x2b3e55 }, // Saburtalo plaster
    { wall: "#b89f8d", trim: "#735f52", awning: 0x4a3525 }, // Old-meets-new beige
  ],
};

export const CAMERA_START = {
  fov: 52,
  near: 0.3,
  far: 500,
  position: [0, 6.2, 42.5],
  target: [0, 1.3, 26],
};

export const PLAYER = {
  spawnX: 0,
  spawnZ: 30,
  spawnHeading: 0, // 0 faces -Z (north toward Mtatsminda)
  maxSpeed: 18, // ~65 km/h
  maxReverseSpeed: 6.5, // ~23 km/h
  accel: 13.5,
  brakeForce: 22.0,
  drag: 4.8,
  steerSpeed: 2.35, // rad/sec at comfortable cruising speed
  kmhFactor: 3.6,
  halfWidth: 0.96,
  halfLength: 2.18,
  radarMaxRadius: 34,
  radarDuration: 1.2,
  radarCooldown: 1.5,
};

export const CHASE_CAMERA = {
  backDistance: 9.8,
  height: 4.8,
  lookAhead: 6.2,
  lookHeight: 1.25,
  posDamp: 6.2,
  lookDamp: 8.5,
};

/**
 * Curbside parallel parking bays along both sides of the avenue.
 * `side: -1` is west (left), `side: +1` is east (right).
 */
export const PARKING_BAYS = buildParkingBayLayout();

function buildParkingBayLayout() {
  const bays = [];
  const xOffset = WORLD.roadWidth / 2 - WORLD.bayWidth / 2 - 0.15;
  const zPositions = [28, 16, 4, -8, -20, -32, -44, -56];
  let id = 1;

  for (const z of zPositions) {
    // Left (west) sidewalk bays
    bays.push({
      id: `W${id}`,
      x: -xOffset,
      z,
      side: -1,
      width: WORLD.bayWidth,
      length: WORLD.bayLength,
      initialState: "occupied",
    });
    // Right (east) sidewalk bays
    bays.push({
      id: `E${id}`,
      x: xOffset,
      z: z - 3, // Slight natural stagger along opposite curb
      side: 1,
      width: WORLD.bayWidth,
      length: WORLD.bayLength,
      initialState: "occupied",
    });
    id += 1;
  }

  return bays;
}
