import * as THREE from "../vendor/three.module.js";

// 3-step nearest-filtered toon gradient map for crisp cel shading
export function createToonGradient() {
  const data = new Uint8Array([
    118, 118, 128, 255,
    198, 198, 206, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const TEAM_PALETTES = {
  // Blue team: 5 distinct vibrant blue/cyan/indigo scarf shades
  blue: [
    { name: "GIO",    role: "PG", scarf: 0x1d9bf0 }, // Iconic electric sky blue
    { name: "BOLT",   role: "SG", scarf: 0x06b6d4 }, // Vivid cyan-teal
    { name: "NOVA",   role: "SF", scarf: 0x3b82f6 }, // Royal cobalt
    { name: "PULSE",  role: "PF", scarf: 0x6366f1 }, // Electric indigo
    { name: "TITAN",  role: "C",  scarf: 0x0ea5e9 }, // Deep sky
  ],
  // Orange/Red team: 5 distinct vibrant orange/red/amber scarf shades
  orange: [
    { name: "BLAZE",  role: "PG", scarf: 0xf97316 }, // Fiery tangerine
    { name: "SPARK",  role: "SG", scarf: 0xef4444 }, // Crimson red
    { name: "VORTEX", role: "SF", scarf: 0xf59e0b }, // Golden amber
    { name: "FLARE",  role: "PF", scarf: 0xf43f5e }, // Coral rose-red
    { name: "APEX",   role: "C",  scarf: 0xea580c }, // Burnt orange
  ],
};

function styleStickmanClone(root, scarfHex, gradientMap) {
  const scarfMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(scarfHex),
    gradientMap,
  });
  const headMat = new THREE.MeshToonMaterial({
    color: 0xf9fafb,
    gradientMap,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.22,
    metalness: 0.18,
  });
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x080a0f,
    side: THREE.FrontSide,
  });

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const matName = obj.material ? obj.material.name || "" : "";
    const objName = obj.name || "";
    if (matName.includes("Outline") || objName.includes("Outline") || matName.includes("Eye") || objName.includes("Eye")) {
      obj.material = outlineMat;
      obj.castShadow = false;
      obj.receiveShadow = false;
    } else if (matName.includes("Scarf") || objName.includes("Scarf")) {
      obj.material = scarfMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    } else if (matName.includes("Head") || matName.includes("HandWhite") || objName.includes("HeadSphere") || objName.includes("RightHandOrb")) {
      obj.material = headMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    } else {
      obj.material = bodyMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });
}

export function styleBasketball(ballScene, gradientMap) {
  const orangeMat = new THREE.MeshToonMaterial({
    color: 0xf96a14,
    gradientMap,
  });
  const blackMat = new THREE.MeshBasicMaterial({
    color: 0x0a0c10,
    side: THREE.FrontSide,
  });

  ballScene.traverse((obj) => {
    if (!obj.isMesh) return;
    const n = (obj.name || "") + " " + (obj.material?.name || "");
    if (n.includes("Seam") || n.includes("Outline")) {
      obj.material = blackMat;
      obj.castShadow = false;
    } else {
      obj.material = orangeMat;
      obj.castShadow = true;
    }
  });
}

export async function loadModels(gltfLoader) {
  const gradientMap = createToonGradient();
  const [stickGltf, ballGltf] = await Promise.all([
    gltfLoader.loadAsync("./assets/stickman.glb"),
    gltfLoader.loadAsync("./assets/basketball.glb"),
  ]);
  styleBasketball(ballGltf.scene, gradientMap);
  return {
    stickmanTemplate: stickGltf.scene,
    ballTemplate: ballGltf.scene,
    gradientMap,
  };
}

export class StickmanBot {
  constructor({ id, team, index, info, template, gradientMap, isHuman = false }) {
    this.id = id;
    this.team = team; // "blue" | "orange"
    this.index = index;
    this.name = info.name;
    this.role = info.role;
    this.scarfHex = info.scarf;
    this.isHuman = isHuman;

    this.group = new THREE.Group();
    this.model = template.clone(true);
    styleStickmanClone(this.model, info.scarf, gradientMap);
    this.group.add(this.model);

    // Grab named joint pivots from Blender glTF export
    this.hips = this.model.getObjectByName("Hips");
    this.torso = this.model.getObjectByName("Torso");
    this.head = this.model.getObjectByName("Head");
    this.scarf = this.model.getObjectByName("Scarf");
    this.leftArm = this.model.getObjectByName("LeftArm");
    this.rightArm = this.model.getObjectByName("RightArm");
    this.leftHand = this.model.getObjectByName("LeftHand");
    this.rightHand = this.model.getObjectByName("RightHand");
    this.leftLeg = this.model.getObjectByName("LeftLeg");
    this.rightLeg = this.model.getObjectByName("RightLeg");

    this.baseHipsY = this.hips ? this.hips.position.y : 0.78;

    // Ground contact shadow
    const shadowGeo = new THREE.CircleGeometry(0.38, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x05070c,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.015;
    this.group.add(this.shadowDisc);

    // Active player / team floor ring
    const ringGeo = new THREE.RingGeometry(0.42, 0.56, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: team === "blue" ? 0x38bdf8 : 0xfb923c,
      transparent: true,
      opacity: isHuman ? 0.92 : 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.022;
    this.group.add(this.ringMesh);

    // Physics & gameplay state
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.y = 0;
    this.vy = 0;
    this.onGround = true;

    // Animation state
    this.stridePhase = Math.random() * Math.PI * 2;
    this.dribblePhase = 0;
    this.animMode = "idle"; // idle | menuSpin | run | dribble | combo | jumpShot | dunkWindup | dunkSlam | block | steal | celebrate
    this.comboType = null;  // "crossover" | "behindBack" | "spin360"
    this.comboTimer = 0;
    this.comboDuration = 0.42;
    this.comboSpinExtraYaw = 0;
    this.actionTimer = 0;
    this.dribbleHand = 1;   // +1 right, -1 left
    this.stealCooldown = 0;
    this.stunTimer = 0;     // ankle-broken brief stun on defenders!

    // Temp vectors
    this._handWorld = new THREE.Vector3();
  }

  setControlled(active) {
    this.isHuman = active;
    this.ringMesh.material.opacity = active ? 0.95 : 0.22;
    this.ringMesh.material.color.setHex(active ? 0x38bdf8 : (this.team === "blue" ? 0x1d4ed8 : 0xfb923c));
    this.ringMesh.scale.setScalar(active ? 1.15 : 0.85);
  }

  getRightHandWorldPos(out = this._handWorld) {
    this.group.updateMatrixWorld(true);
    if (this.rightHand) {
      this.rightHand.getWorldPosition(out);
      return out;
    }
    return out.copy(this.pos).add(new THREE.Vector3(0.25, 1.1, 0.25));
  }

  getLeftHandWorldPos(out = this._handWorld) {
    this.group.updateMatrixWorld(true);
    if (this.leftHand) {
      this.leftHand.getWorldPosition(out);
      return out;
    }
    return out.copy(this.pos).add(new THREE.Vector3(-0.25, 1.1, 0.25));
  }

  triggerCombo(type) {
    this.comboType = type;
    this.comboDuration = type === "spin360" ? 0.48 : 0.36;
    this.comboTimer = this.comboDuration;
    this.dribbleHand *= -1;
  }

  updateAnimation(dt, hasBall, isChargingShot, isDunking, dunkPhase) {
    const speed = Math.hypot(this.vel.x, this.vel.z);

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      const p = 1 - this.comboTimer / this.comboDuration;
      if (this.comboType === "spin360") {
        this.comboSpinExtraYaw = p * Math.PI * 2;
      } else {
        this.comboSpinExtraYaw = 0;
      }
      if (this.comboTimer <= 0) {
        this.comboType = null;
        this.comboSpinExtraYaw = 0;
      }
    } else {
      this.comboSpinExtraYaw = 0;
    }

    if (this.actionTimer > 0) this.actionTimer = Math.max(0, this.actionTimer - dt);
    if (this.stealCooldown > 0) this.stealCooldown = Math.max(0, this.stealCooldown - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);

    // Sync world transform
    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.model.position.y = this.y;
    this.model.rotation.y = this.yaw + this.comboSpinExtraYaw;

    // Shadow shrinks softly when jumping
    const sScale = Math.max(0.45, 1 - this.y * 0.18);
    this.shadowDisc.scale.setScalar(sScale);
    this.shadowDisc.material.opacity = 0.36 * sScale;

    if (!this.hips || !this.torso || !this.leftArm || !this.rightArm || !this.leftLeg || !this.rightLeg) {
      return;
    }

    // MENU HERO POSE: Raised right arm spinning basketball on fingertip!
    if (this.animMode === "menuSpin") {
      this.stridePhase += dt * 2.2;
      const breath = Math.sin(this.stridePhase) * 0.02;
      this.hips.position.y = this.baseHipsY + breath;
      this.torso.rotation.set(0.03, -0.18, -0.05);
      this.head.rotation.set(-0.08, 0.18, 0.04);
      // Right arm extended cleanly out to the side & up so the spinning 3D basketball
      // sits visibly on top of the white orb hand, completely clear of the head!
      this.rightArm.rotation.set(-0.35, 0, 2.25 + Math.sin(this.stridePhase * 1.3) * 0.04);
      // Left arm relaxed athletic pose
      this.leftArm.rotation.set(-0.18, 0, -0.35 + Math.sin(this.stridePhase) * 0.04);
      // Confident staggered athletic stance
      this.leftLeg.rotation.set(-0.14, 0, 0.10);
      this.rightLeg.rotation.set(0.14, 0, -0.10);
      if (this.scarf) {
        this.scarf.rotation.z = Math.sin(this.stridePhase * 1.4) * 0.09;
        this.scarf.rotation.x = Math.cos(this.stridePhase * 1.1) * 0.05;
      }
      return;
    }

    // DUNK ANIMATION (windup -> slam!)
    if (isDunking) {
      this.hips.position.y = this.baseHipsY;
      if (dunkPhase < 0.72) {
        // Cocked back overhead high-flying tomahawk windup!
        this.torso.rotation.set(-0.28, 0, 0);
        this.head.rotation.set(0.15, 0, 0);
        this.rightArm.rotation.set(-Math.PI * 1.12, 0, -0.18);
        this.leftArm.rotation.set(-Math.PI * 0.65, 0, 0.35);
        this.leftLeg.rotation.set(0.55, 0, 0.08);
        this.rightLeg.rotation.set(-0.45, 0, -0.08);
      } else {
        // Slam follow-through!
        this.torso.rotation.set(0.32, 0, 0);
        this.head.rotation.set(-0.10, 0, 0);
        this.rightArm.rotation.set(-Math.PI * 0.42, 0, -0.10);
        this.leftArm.rotation.set(0.35, 0, 0.35);
        this.leftLeg.rotation.set(0.25, 0, 0.08);
        this.rightLeg.rotation.set(0.20, 0, -0.08);
      }
      if (this.scarf) this.scarf.rotation.x = 0.45;
      return;
    }

    // CHARGING JUMP SHOT POSE
    if (isChargingShot) {
      this.hips.position.y = this.baseHipsY - 0.06;
      this.torso.rotation.set(-0.08, 0, 0);
      this.head.rotation.set(-0.20, 0, 0);
      this.rightArm.rotation.set(-Math.PI * 0.82, 0, -0.16);
      this.leftArm.rotation.set(-Math.PI * 0.76, 0, 0.22);
      this.leftLeg.rotation.set(-0.22, 0, 0.06);
      this.rightLeg.rotation.set(0.20, 0, -0.06);
      if (this.scarf) this.scarf.rotation.x = 0.12;
      return;
    }

    // AIRBORNE JUMP / BLOCK / RELEASE
    if (!this.onGround) {
      this.hips.position.y = this.baseHipsY;
      this.torso.rotation.set(-0.05, 0, 0);
      this.head.rotation.set(-0.12, 0, 0);
      this.rightArm.rotation.set(-Math.PI * 0.92, 0, -0.12);
      this.leftArm.rotation.set(-Math.PI * 0.80, 0, 0.18);
      this.leftLeg.rotation.set(0.24, 0, 0.06);
      this.rightLeg.rotation.set(-0.18, 0, -0.06);
      if (this.scarf) this.scarf.rotation.x = 0.35;
      return;
    }

    // RUNNING & DRIBBLING STRIDE
    const moveRatio = Math.min(1, speed / 7.5);
    this.stridePhase += dt * (2.6 + moveRatio * 10.5);
    this.dribblePhase += dt * (5.2 + moveRatio * 4.0);

    const legSwing = Math.sin(this.stridePhase) * 0.82 * moveRatio;
    const bob = Math.abs(Math.cos(this.stridePhase)) * 0.065 * moveRatio;

    this.hips.position.y = this.baseHipsY + bob - (this.stunTimer > 0 ? 0.14 : 0);
    this.leftLeg.rotation.set(legSwing, 0, 0.06);
    this.rightLeg.rotation.set(-legSwing, 0, -0.06);

    // Athletic forward lean when sprinting or crossing over
    const leanX = 0.10 + moveRatio * 0.24 + (this.comboTimer > 0 ? 0.14 : 0);
    const swayZ = this.comboType === "crossover" ? Math.sin((1 - this.comboTimer / this.comboDuration) * Math.PI) * 0.34 * this.dribbleHand : 0;
    this.torso.rotation.set(leanX, 0, swayZ);
    this.head.rotation.set(-leanX * 0.55, 0, -swayZ * 0.4);

    if (hasBall) {
      const pump = Math.sin(this.dribblePhase) * 0.32;
      if (this.dribbleHand >= 0) {
        this.rightArm.rotation.set(-0.62 + pump, 0, -0.22);
        this.leftArm.rotation.set(-0.42 - legSwing * 0.35, 0, 0.28);
      } else {
        this.leftArm.rotation.set(-0.62 + pump, 0, 0.22);
        this.rightArm.rotation.set(-0.42 + legSwing * 0.35, 0, -0.28);
      }
    } else if (this.animMode === "steal" && this.actionTimer > 0) {
      this.rightArm.rotation.set(-1.35, 0, -0.15);
      this.leftArm.rotation.set(0.3, 0, 0.25);
    } else if (this.animMode === "celebrate" && this.actionTimer > 0) {
      this.rightArm.rotation.set(-Math.PI * 0.92, 0, -0.35);
      this.leftArm.rotation.set(-Math.PI * 0.92, 0, 0.35);
    } else {
      this.leftArm.rotation.set(-legSwing * 0.72 - 0.15, 0, 0.14);
      this.rightArm.rotation.set(legSwing * 0.72 - 0.15, 0, -0.14);
    }

    // Dynamic scarf flutter trailing with velocity!
    if (this.scarf) {
      this.scarf.rotation.x = 0.08 + moveRatio * 0.38 + Math.sin(this.stridePhase * 1.5) * 0.08;
      this.scarf.rotation.z = Math.cos(this.stridePhase) * 0.10 * moveRatio;
    }
  }
}
