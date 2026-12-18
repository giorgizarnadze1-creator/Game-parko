/**
 * Parko — Optimized Entry Point (smooth FPS on both desktop and software WebGL).
 * Runs a lean renderer: no shadow maps, no PMREM environment map, pixelRatio <= 1,
 * 1 HemisphereLight + 1 DirectionalLight, and direct requestAnimationFrame loop.
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

import { buildCity } from "./city.js";
import { createPlayer } from "./player.js";
import { CAMERA_START, CHASE_CAMERA, COLORS, PARKING_BAYS } from "./settings.js";

const container = document.getElementById("canvas-container");

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = false;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.fogHex);
scene.fog = new THREE.FogExp2(COLORS.fogHex, 0.0085);
scene.environment = null;

// Camera (smooth chase camera follows player EV)
const camera = new THREE.PerspectiveCamera(
  CAMERA_START.fov,
  window.innerWidth / window.innerHeight,
  CAMERA_START.near,
  CAMERA_START.far
);
camera.position.set(...CAMERA_START.position);

// Pre-allocated camera helpers (zero GC inside animation loop)
const _desiredCamPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(...CAMERA_START.target);

// Lightweight 2-light evening Tbilisi rig (1 HemisphereLight + 1 DirectionalLight)
const hemiLight = new THREE.HemisphereLight(
  COLORS.hemiSkyHex,
  COLORS.hemiGroundHex,
  1.15
);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(COLORS.keyLightHex, 1.45);
keyLight.position.set(-22, 34, -18);
keyLight.castShadow = false;
scene.add(keyLight);

// Build lightweight evening Tbilisi street
const city = buildCity(scene);

// Keep radar-scanned bays flashing briefly in blue/green
const radarHighlightTimers = new Map();

const player = createPlayer(scene, {
  onRadarPulse(origin, maxRadius) {
    for (const ctrl of city.bays.values()) {
      const dist = Math.hypot(ctrl.meta.x - origin.x, ctrl.meta.z - origin.z);
      if (dist <= maxRadius) {
        radarHighlightTimers.set(ctrl.meta.id, 1.15);
      }
    }
  },
});

// Snap chase camera cleanly behind player spawn on frame 0
_currentLook.set(
  player.position.x,
  CHASE_CAMERA.lookHeight,
  player.position.z - CHASE_CAMERA.lookAhead
);
camera.position.set(
  player.position.x,
  CHASE_CAMERA.height,
  player.position.z + CHASE_CAMERA.backDistance
);
camera.lookAt(_currentLook);

// UI bindings (Step 2 dock)
const speedValueEl = document.getElementById("speed-value");
const radarBtn = document.getElementById("radar-btn");
if (radarBtn) {
  radarBtn.addEventListener("click", () => player.triggerRadarAndHorn());
}

let previewGreen = false;
const toggleBaysBtn = document.getElementById("toggle-bays-btn");
if (toggleBaysBtn) {
  toggleBaysBtn.addEventListener("click", () => {
    previewGreen = !previewGreen;
    PARKING_BAYS.forEach((bay, idx) => {
      if (previewGreen) {
        if (idx === 3) city.setBayState(bay.id, "target");
        else if (idx % 3 === 0) city.setBayState(bay.id, "free");
        else city.setBayState(bay.id, "occupied");
      } else {
        city.setBayState(bay.id, "occupied");
      }
    });
    toggleBaysBtn.textContent = previewGreen ? "წითელი ადგილები" : "ადგილების ფერი";
  });
}

// Responsive resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function updateChaseCamera(dt) {
  const h = player.heading;
  const sinH = Math.sin(h);
  const cosH = Math.cos(h);
  const speedBoost = Math.min(Math.abs(player.speed) * 0.12, 1.8);

  _desiredCamPos.set(
    player.position.x + sinH * (CHASE_CAMERA.backDistance + speedBoost),
    CHASE_CAMERA.height + speedBoost * 0.18,
    player.position.z + cosH * (CHASE_CAMERA.backDistance + speedBoost)
  );
  _desiredLook.set(
    player.position.x - sinH * CHASE_CAMERA.lookAhead,
    CHASE_CAMERA.lookHeight,
    player.position.z - cosH * CHASE_CAMERA.lookAhead
  );

  camera.position.x = THREE.MathUtils.damp(
    camera.position.x,
    _desiredCamPos.x,
    CHASE_CAMERA.posDamp,
    dt
  );
  camera.position.y = THREE.MathUtils.damp(
    camera.position.y,
    _desiredCamPos.y,
    CHASE_CAMERA.posDamp,
    dt
  );
  camera.position.z = THREE.MathUtils.damp(
    camera.position.z,
    _desiredCamPos.z,
    CHASE_CAMERA.posDamp,
    dt
  );

  _currentLook.x = THREE.MathUtils.damp(
    _currentLook.x,
    _desiredLook.x,
    CHASE_CAMERA.lookDamp,
    dt
  );
  _currentLook.y = THREE.MathUtils.damp(
    _currentLook.y,
    _desiredLook.y,
    CHASE_CAMERA.lookDamp,
    dt
  );
  _currentLook.z = THREE.MathUtils.damp(
    _currentLook.z,
    _desiredLook.z,
    CHASE_CAMERA.lookDamp,
    dt
  );

  camera.lookAt(_currentLook);
}

function updateRadarHighlights(dt) {
  for (const [id, remaining] of radarHighlightTimers.entries()) {
    const ctrl = city.bays.get(id);
    if (!ctrl) {
      radarHighlightTimers.delete(id);
      continue;
    }
    const next = remaining - dt;
    if (next <= 0) {
      radarHighlightTimers.delete(id);
      const colorHex =
        ctrl.state === "free"
          ? COLORS.parkoGreen
          : ctrl.state === "target"
            ? COLORS.parkoGreenBright
            : ctrl.state === "reserved"
              ? COLORS.reservedAmber
              : COLORS.occupiedRed;
      ctrl.ledMat.color.setHex(colorHex);
      ctrl.borderMat.color.setHex(colorHex);
    } else {
      radarHighlightTimers.set(id, next);
      ctrl.ledMat.color.setHex(COLORS.bluetoothBlue);
      ctrl.borderMat.color.setHex(
        ctrl.state === "free" || ctrl.state === "target"
          ? COLORS.parkoGreenBright
          : COLORS.bluetoothBlue
      );
    }
  }
}

// Clean, unthrottled requestAnimationFrame loop
const clock = new THREE.Clock();
let frameId = 0;
let lastDisplayedSpeed = -1;

function animate() {
  frameId = requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  player.update(dt);
  updateChaseCamera(dt);
  updateRadarHighlights(dt);
  city.update(elapsed);

  const kmh = player.speedKmh;
  if (speedValueEl && kmh !== lastDisplayedSpeed) {
    lastDisplayedSpeed = kmh;
    speedValueEl.textContent = String(kmh);
  }

  renderer.render(scene, camera);
}

animate();

window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(frameId);
  player.dispose();
  renderer.dispose();
});
