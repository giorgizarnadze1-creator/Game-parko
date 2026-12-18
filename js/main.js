/**
 * Parko — Step 2 Entry Point.
 * Initializes Three.js renderer, evening Tbilisi street, player open-top EV convertible
 * (with `./assets/character.glb` loader + seated placeholder fallback),
 * smooth damped chase camera, live speed readout, and Radar Pulse feedback.
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js";

import { buildCity } from "./city.js";
import { createPlayer } from "./player.js";
import { CAMERA_START, CHASE_CAMERA, COLORS, PARKING_BAYS } from "./settings.js";

/** Detect software WebGL (SwiftShader/llvmpipe) to pace rendering safely without altering the scene */
const isSoftwareGl = (() => {
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!probe) return true;
  const ext = probe.getExtension("WEBGL_debug_renderer_info");
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
  const gpu = String(probe.getParameter(param));
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

const container = document.getElementById("canvas-container");

const renderer = new THREE.WebGLRenderer({
  antialias: !isSoftwareGl,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.fogHex);
scene.fog = new THREE.FogExp2(COLORS.fogHex, 0.0085);

// Procedural studio reflection map so EV paint, rims, and windows shine naturally
const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
pmremGenerator.dispose();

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

// Warm/cool twilight lighting rig
const hemiLight = new THREE.HemisphereLight(
  COLORS.hemiSkyHex,
  COLORS.hemiGroundHex,
  0.88
);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(COLORS.keyLightHex, 1.6);
keyLight.position.set(-22, 34, -18);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 2048;
keyLight.shadow.mapSize.height = 2048;
keyLight.shadow.camera.near = 4;
keyLight.shadow.camera.far = 130;
keyLight.shadow.camera.left = -45;
keyLight.shadow.camera.right = 45;
keyLight.shadow.camera.top = 55;
keyLight.shadow.camera.bottom = -55;
keyLight.shadow.bias = -0.0005;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(COLORS.rimLightHex, 0.55);
rimLight.position.set(20, 18, 36);
scene.add(rimLight);

// Build evening Tbilisi street
const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
const city = buildCity(scene, maxAnisotropy);

// Keep radar-scanned bays flashing briefly in blue/green
const radarHighlightTimers = new Map();

const player = createPlayer(scene, {
  onRadarPulse(origin, maxRadius) {
    // Highlight nearby parking bay sensors as the radar pulse scans them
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
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Continuous animation loop (paced via GPU fence sync on software WebGL)
const clock = new THREE.Clock();
let frameId = 0;

function afterDraw(cb) {
  const gl = renderer.getContext();
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      frameId = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      frameId = window.setTimeout(cb, 80);
    }
  };
  frameId = window.setTimeout(poll, 5);
}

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
      // Restore LED cap to the bay's semantic color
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

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  player.update(dt);
  updateChaseCamera(dt);
  updateRadarHighlights(dt);
  city.update(elapsed);

  if (speedValueEl) {
    speedValueEl.textContent = String(player.speedKmh);
  }

  renderer.render(scene, camera);

  if (isSoftwareGl) afterDraw(animate);
  else frameId = requestAnimationFrame(animate);
}

if (!isSoftwareGl) {
  renderer.compile(scene, camera);
}
animate();

window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(frameId);
  clearTimeout(frameId);
  player.dispose();
  renderer.dispose();
});
