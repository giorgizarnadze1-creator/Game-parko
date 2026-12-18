/**
 * Parko — Lightweight Player Open-Top EV Convertible, Driver Loader, Controls & Radar Pulse.
 * Uses MeshLambertMaterial / MeshBasicMaterial (no expensive physical clearcoat or shadows)
 * while keeping crisp evening styling and the `./assets/character.glb` seat slot.
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";
import { playHorn, playRadarPulse, unlockAudio } from "./audio.js";
import { ASSETS, COLORS, PLAYER, WORLD } from "./settings.js";

/** Soft dark contact shadow blob beneath the EV */
function createContactShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 6, 32, 32, 30);
  grad.addColorStop(0, "rgba(4, 8, 18, 0.82)");
  grad.addColorStop(0.65, "rgba(4, 8, 18, 0.36)");
  grad.addColorStop(1, "rgba(4, 8, 18, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Stylized seated placeholder driver shown until `./assets/character.glb` is added */
function createPlaceholderDriver() {
  const driver = new THREE.Group();
  driver.name = "placeholder-driver";

  const jacketMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const accentMat = new THREE.MeshLambertMaterial({ color: COLORS.parkoGreen });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6bfa0 });
  const hairMat = new THREE.MeshLambertMaterial({ color: 0x261c18 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.24), jacketMat);
  torso.position.set(0, 0.28, 0.04);
  torso.rotation.x = -0.14;
  driver.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.26), accentMat);
  collar.position.set(0, 0.51, 0.02);
  collar.rotation.x = -0.14;
  driver.add(collar);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), skinMat);
  head.position.set(0, 0.73, 0.01);
  driver.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 0.75, 0.02);
  driver.add(hair);

  for (const sx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.44, 6), jacketMat);
    arm.position.set(sx, 0.36, -0.16);
    arm.rotation.x = Math.PI / 2 + 0.16;
    arm.rotation.z = sx < 0 ? -0.18 : 0.18;
    driver.add(arm);
  }

  return driver;
}

/** Loads `./assets/character.glb` into the driver's seat anchor with graceful fallback */
function loadDriverCharacter(seatAnchor, placeholder) {
  const loader = new GLTFLoader();
  loader.load(
    ASSETS.characterModelPath,
    (gltf) => {
      const model = gltf.scene;
      model.name = "parko-custom-driver";

      const rawBox = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      rawBox.getSize(size);
      rawBox.getCenter(center);

      const targetHeight = 1.08;
      const scale = size.y > 0.001 ? targetHeight / size.y : 1;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -rawBox.min.y * scale, -center.z * scale);
      model.rotation.y = Math.PI;

      seatAnchor.remove(placeholder);
      seatAnchor.add(model);
    },
    undefined,
    () => {
      console.info(
        `[Parko] Placeholder driver active. Drop your 3D model at "${ASSETS.characterModelPath}" to replace it.`
      );
    }
  );
}

/** Builds a lightweight wheel (tire + rim + emerald hub) */
function createWheel(tireMat, rimMat, accentMat) {
  const wheel = new THREE.Group();

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12).rotateZ(Math.PI / 2),
    tireMat
  );
  wheel.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.265, 8).rotateZ(Math.PI / 2),
    rimMat
  );
  wheel.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.28, 6).rotateZ(Math.PI / 2),
    accentMat
  );
  wheel.add(hub);

  return wheel;
}

/** Builds the modern compact open-top EV convertible (facing -Z forward) */
function buildConvertibleEV() {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // Fast Lambert & Basic materials (crisp evening colors, minimal shader cost)
  const paintMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const emeraldMat = new THREE.MeshLambertMaterial({ color: COLORS.parkoGreen });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x1a2234 });
  const interiorMat = new THREE.MeshLambertMaterial({ color: 0x242c3d });
  const seatMat = new THREE.MeshLambertMaterial({ color: 0x3a4354 });
  const aluminumMat = new THREE.MeshLambertMaterial({ color: 0xdbe4ee });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const tireMat = new THREE.MeshBasicMaterial({ color: 0x14171e });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });

  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 4.18), trimMat);
  floorPan.position.set(0, 0.35, 0);
  bodyTilt.add(floorPan);

  for (const side of [-1, 1]) {
    const skirtStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.95), emeraldMat);
    skirtStripe.position.set(side * 0.9, 0.34, 0.02);
    bodyTilt.add(skirtStripe);
  }

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.44, 1.38), paintMat);
  hood.position.set(0, 0.65, -1.42);
  bodyTilt.add(hood);

  const noseBumper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.3, 0.28), trimMat);
  noseBumper.position.set(0, 0.42, -2.08);
  bodyTilt.add(noseBumper);

  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 1.06), paintMat);
  rearDeck.position.set(0, 0.68, 1.56);
  bodyTilt.add(rearDeck);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.26), emeraldMat);
  spoiler.position.set(0, 0.98, 2.02);
  spoiler.rotation.x = 0.14;
  bodyTilt.add(spoiler);

  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 1.88), paintMat);
    door.position.set(side * 0.82, 0.66, 0.16);
    bodyTilt.add(door);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.14), emeraldMat);
    mirror.position.set(side * 1.0, 0.9, -0.58);
    bodyTilt.add(mirror);
  }

  const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.86), interiorMat);
  tubFloor.position.set(0, 0.44, 0.18);
  bodyTilt.add(tubFloor);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.5), trimMat);
  consoleBox.position.set(0, 0.56, 0.05);
  bodyTilt.add(consoleBox);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.16),
    new THREE.MeshBasicMaterial({ color: COLORS.parkoGreenBright })
  );
  screen.position.set(0, 0.82, -0.66);
  screen.rotation.x = -0.35;
  screen.rotation.y = Math.PI;
  bodyTilt.add(screen);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 0.34), trimMat);
  dash.position.set(0, 0.72, -0.76);
  bodyTilt.add(dash);

  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-0.36, 0.86, -0.52);
  steeringPivot.rotation.x = 0.45;
  steeringPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), trimMat));
  steeringPivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.03), aluminumMat));
  bodyTilt.add(steeringPivot);

  for (const sx of [-0.36, 0.36]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), seatMat);
    cushion.position.set(sx, 0.52, 0.18);
    bodyTilt.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.12), seatMat);
    backrest.position.set(sx, 0.78, 0.42);
    backrest.rotation.x = -0.18;
    bodyTilt.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), emeraldMat);
    headrest.position.set(sx, 1.1, 0.48);
    bodyTilt.add(headrest);
  }

  for (const sx of [-0.36, 0.36]) {
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.032, 6, 10, Math.PI),
      aluminumMat
    );
    hoop.position.set(sx, 0.96, 0.96);
    bodyTilt.add(hoop);
  }

  const windshieldGroup = new THREE.Group();
  windshieldGroup.position.set(0, 1.04, -0.82);
  windshieldGroup.rotation.x = 0.58;
  windshieldGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.56, 0.04), glassMat));
  for (const px of [-0.8, 0.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), aluminumMat);
    pillar.position.x = px;
    windshieldGroup.add(pillar);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.055, 0.06), aluminumMat);
  topBar.position.y = 0.28;
  windshieldGroup.add(topBar);
  bodyTilt.add(windshieldGroup);

  const drlBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.04), drlMat);
  drlBar.position.set(0, 0.72, -2.12);
  bodyTilt.add(drlBar);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffeeb8,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const hx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), headMat);
    hl.position.set(hx, 0.62, -2.12);
    bodyTilt.add(hl);

    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8.2), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(hx * 0.9, 0.03, -6.1);
    root.add(beam);
  }

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.09, 0.05), tailMat);
  tailBar.position.set(0, 0.74, 2.1);
  bodyTilt.add(tailBar);

  const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.06), brakeMat);
  brakeBar.position.set(0, 0.74, 2.105);
  brakeBar.visible = false;
  bodyTilt.add(brakeBar);

  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), emeraldMat);
  fin.position.set(0.55, 1.02, 1.65);
  bodyTilt.add(fin);

  const wheelMeshes = [];
  const frontPivots = [];
  const wheelPositions = [
    { x: -0.88, z: -1.32, front: true },
    { x: 0.88, z: -1.32, front: true },
    { x: -0.88, z: 1.32, front: false },
    { x: 0.88, z: 1.32, front: false },
  ];

  for (const wp of wheelPositions) {
    const wheel = createWheel(tireMat, rimMat, emeraldMat);
    if (wp.front) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, 0.35, wp.z);
      pivot.add(wheel);
      root.add(pivot);
      frontPivots.push(pivot);
    } else {
      wheel.position.set(wp.x, 0.35, wp.z);
      root.add(wheel);
    }
    wheelMeshes.push(wheel);
  }

  // Contact shadow grounding blob
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.75, 5.2),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // Driver's seat anchor — `./assets/character.glb` loads straight into this spot!
  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(-0.36, 0.52, 0.16);
  const placeholder = createPlaceholderDriver();
  seatAnchor.add(placeholder);
  bodyTilt.add(seatAnchor);
  loadDriverCharacter(seatAnchor, placeholder);

  // Expanding 3D Radar Pulse ring (Space)
  const radarRing = new THREE.Mesh(
    new THREE.RingGeometry(0.84, 1.0, 28),
    new THREE.MeshBasicMaterial({
      color: COLORS.bluetoothBlue,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  radarRing.rotation.x = -Math.PI / 2;
  radarRing.position.y = 0.06;
  radarRing.visible = false;
  root.add(radarRing);

  return {
    root,
    bodyTilt,
    steeringPivot,
    brakeBar,
    wheelMeshes,
    frontPivots,
    radarRing,
  };
}

export function createPlayer(scene, { onRadarPulse } = {}) {
  const ev = buildConvertibleEV();
  ev.root.position.set(PLAYER.spawnX, 0, PLAYER.spawnZ);
  ev.root.rotation.y = PLAYER.spawnHeading;
  scene.add(ev.root);

  let speed = 0;
  let heading = PLAYER.spawnHeading;
  let steerAngle = 0;
  let wheelSpin = 0;
  let pitchAngle = 0;
  let rollAngle = 0;
  let isBraking = false;

  let radarTimer = 0;
  let radarCooldown = 0;
  let radarActive = false;

  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
  };

  function handleKeyDown(e) {
    unlockAudio();
    const code = e.code;
    if (code === "KeyW" || code === "ArrowUp") keys.forward = true;
    if (code === "KeyS" || code === "ArrowDown") keys.backward = true;
    if (code === "KeyA" || code === "ArrowLeft") keys.left = true;
    if (code === "KeyD" || code === "ArrowRight") keys.right = true;
    if (code === "Space") {
      e.preventDefault();
      if (!e.repeat) triggerRadarAndHorn();
    }
  }

  function handleKeyUp(e) {
    const code = e.code;
    if (code === "KeyW" || code === "ArrowUp") keys.forward = false;
    if (code === "KeyS" || code === "ArrowDown") keys.backward = false;
    if (code === "KeyA" || code === "ArrowLeft") keys.left = false;
    if (code === "KeyD" || code === "ArrowRight") keys.right = false;
  }

  function handleBlur() {
    keys.forward = false;
    keys.backward = false;
    keys.left = false;
    keys.right = false;
  }

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleBlur);

  function triggerRadarAndHorn() {
    unlockAudio();
    playHorn();
    if (radarCooldown > 0) return false;

    playRadarPulse();
    radarActive = true;
    radarTimer = 0;
    radarCooldown = PLAYER.radarCooldown;
    ev.radarRing.visible = true;
    ev.radarRing.scale.setScalar(1);
    ev.radarRing.material.opacity = 0.85;

    if (typeof onRadarPulse === "function") {
      onRadarPulse(ev.root.position, PLAYER.radarMaxRadius);
    }
    return true;
  }

  function reset(x = PLAYER.spawnX, z = PLAYER.spawnZ, rot = PLAYER.spawnHeading) {
    ev.root.position.set(x, 0, z);
    heading = rot;
    ev.root.rotation.y = heading;
    speed = 0;
    steerAngle = 0;
    pitchAngle = 0;
    rollAngle = 0;
    radarActive = false;
    ev.radarRing.visible = false;
  }

  function update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    const throttle = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
    isBraking =
      (keys.backward && speed > 0.6) || (keys.forward && speed < -0.6);

    if (throttle > 0) {
      speed += (speed < 0 ? PLAYER.brakeForce : PLAYER.accel) * clampedDt;
    } else if (throttle < 0) {
      speed -= (speed > 0 ? PLAYER.brakeForce : PLAYER.accel * 0.65) * clampedDt;
    } else {
      const drop = PLAYER.drag * clampedDt;
      if (Math.abs(speed) <= drop) speed = 0;
      else speed -= Math.sign(speed) * drop;
    }

    speed = THREE.MathUtils.clamp(speed, -PLAYER.maxReverseSpeed, PLAYER.maxSpeed);

    const steerInput = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    steerAngle = THREE.MathUtils.damp(steerAngle, steerInput * 0.52, 12, clampedDt);

    if (Math.abs(speed) > 0.12) {
      const speedFactor = THREE.MathUtils.clamp(Math.abs(speed) / 6.5, 0.32, 1.0);
      const direction = speed >= 0 ? 1 : -1;
      heading += steerInput * PLAYER.steerSpeed * speedFactor * direction * clampedDt;
    }

    ev.root.position.x += -Math.sin(heading) * speed * clampedDt;
    ev.root.position.z += -Math.cos(heading) * speed * clampedDt;

    const maxRoadX = WORLD.roadWidth / 2 - PLAYER.halfWidth - 0.18;
    const minZ = -WORLD.roadLength / 2 + 12;
    const maxZ = WORLD.roadLength / 2 - 22;

    if (ev.root.position.x > maxRoadX) {
      ev.root.position.x = maxRoadX;
      speed *= 0.85;
    } else if (ev.root.position.x < -maxRoadX) {
      ev.root.position.x = -maxRoadX;
      speed *= 0.85;
    }

    if (ev.root.position.z < minZ) {
      ev.root.position.z = minZ;
      speed *= 0.5;
    } else if (ev.root.position.z > maxZ) {
      ev.root.position.z = maxZ;
      speed *= 0.5;
    }

    ev.root.rotation.y = heading;

    wheelSpin -= (speed / 0.35) * clampedDt;
    for (const w of ev.wheelMeshes) w.rotation.x = wheelSpin;
    for (const p of ev.frontPivots) p.rotation.y = steerAngle;
    ev.steeringPivot.rotation.z = steerAngle * 2.2;

    const targetPitch = throttle * -0.022 * (1 - Math.abs(speed) / (PLAYER.maxSpeed * 1.4));
    const targetRoll = -steerInput * THREE.MathUtils.clamp(Math.abs(speed) / 14, 0, 1) * 0.045;
    pitchAngle = THREE.MathUtils.damp(pitchAngle, targetPitch, 9, clampedDt);
    rollAngle = THREE.MathUtils.damp(rollAngle, targetRoll, 9, clampedDt);
    ev.bodyTilt.rotation.x = pitchAngle;
    ev.bodyTilt.rotation.z = rollAngle;
    ev.brakeBar.visible = isBraking || speed < -0.2;

    if (radarCooldown > 0) radarCooldown = Math.max(0, radarCooldown - clampedDt);
    if (radarActive) {
      radarTimer += clampedDt;
      const progress = radarTimer / PLAYER.radarDuration;
      if (progress >= 1) {
        radarActive = false;
        ev.radarRing.visible = false;
      } else {
        const eased = 1 - Math.pow(1 - progress, 2.2);
        ev.radarRing.scale.setScalar(1.5 + eased * PLAYER.radarMaxRadius);
        ev.radarRing.material.opacity = (1 - progress) * 0.8;
        ev.radarRing.material.color.setHex(
          progress < 0.45 ? COLORS.bluetoothBlue : COLORS.parkoGreenBright
        );
      }
    }
  }

  function dispose() {
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    window.removeEventListener("blur", handleBlur);
  }

  return {
    mesh: ev.root,
    get position() {
      return ev.root.position;
    },
    get heading() {
      return heading;
    },
    get speed() {
      return speed;
    },
    get speedKmh() {
      return Math.round(Math.abs(speed) * PLAYER.kmhFactor);
    },
    setSpeed(newSpeed) {
      speed = newSpeed;
    },
    triggerRadarAndHorn,
    reset,
    update,
    dispose,
  };
}
