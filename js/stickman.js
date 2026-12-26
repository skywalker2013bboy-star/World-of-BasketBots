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

// 10 Distinct Scarf-Variant BasketBots — each with their own unique Power-Up Special Move!
export const ROSTER_BOTS = [
  // BLUE SQUAD (0..4)
  {
    key: "blue_bolt", team: "blue", name: "BLUE BOLT", role: "PG",
    scarf: 0x1d9bf0, scarfCss: "#1d9bf0", accent: 0xf9fafb, headStyle: "classic",
    stats: { speed: 95, shot: 84, dunk: 78, def: 82 },
    special: { id: "lightning_dash", name: "LIGHTNING DASH", desc: "Electric cyan turbo burst + ankle-breaker aura", color: 0x38bdf8 }
  },
  {
    key: "cyan_pulse", team: "blue", name: "CYAN PULSE", role: "SG",
    scarf: 0x06b6d4, scarfCss: "#06b6d4", accent: 0x67e8f9, headStyle: "visor",
    stats: { speed: 84, shot: 96, dunk: 74, def: 80 },
    special: { id: "zero_g_sniper", name: "ZERO-G SNIPER", desc: "Widened green sweet-spot + rainbow plasma 3PT", color: 0x22d3ee }
  },
  {
    key: "cobalt_sky", team: "blue", name: "COBALT SKY", role: "SF",
    scarf: 0x3b82f6, scarfCss: "#3b82f6", accent: 0x93c5fd, headStyle: "headband",
    stats: { speed: 88, shot: 82, dunk: 96, def: 84 },
    special: { id: "meteor_dunk", name: "METEOR DUNK", desc: "Super-leap from deep straight into a fire slam!", color: 0x60a5fa }
  },
  {
    key: "indigo_phantom", team: "blue", name: "INDIGO PHANTOM", role: "PF",
    scarf: 0x6366f1, scarfCss: "#6366f1", accent: 0xc4b5fd, headStyle: "stars",
    stats: { speed: 86, shot: 80, dunk: 88, def: 94 },
    special: { id: "blink_spin", name: "BLINK SPIN", desc: "Phase-spin past defenders or magnetic ball-rip", color: 0x818cf8 }
  },
  {
    key: "gold_titan", team: "blue", name: "GOLD TITAN", role: "C",
    scarf: 0xeab308, scarfCss: "#eab308", accent: 0xfef08a, headStyle: "headband",
    stats: { speed: 76, shot: 76, dunk: 95, def: 96 },
    special: { id: "shockwave_slam", name: "SHOCKWAVE SLAM", desc: "Golden shockwave knocks back defenders + rim power", color: 0xfacc15 }
  },
  // ORANGE SQUAD (5..9)
  {
    key: "blaze_runner", team: "orange", name: "BLAZE RUNNER", role: "PG",
    scarf: 0xf97316, scarfCss: "#f97316", accent: 0xfdba74, headStyle: "headband",
    stats: { speed: 94, shot: 85, dunk: 80, def: 80 },
    special: { id: "inferno_cross", name: "INFERNO CROSS", desc: "Blazing double-crossover stumbles all defenders", color: 0xf97316 }
  },
  {
    key: "crimson_viper", team: "orange", name: "CRIMSON VIPER", role: "SG",
    scarf: 0xef4444, scarfCss: "#ef4444", accent: 0xfca5a5, headStyle: "visor",
    stats: { speed: 90, shot: 88, dunk: 82, def: 93 },
    special: { id: "venom_steal", name: "VENOM STEAL", desc: "Wide-arc lunge strip + turbo breakaway burst", color: 0xef4444 }
  },
  {
    key: "emerald_hawk", team: "orange", name: "EMERALD HAWK", role: "SF",
    scarf: 0x10b981, scarfCss: "#10b981", accent: 0x6ee7b7, headStyle: "stars",
    stats: { speed: 88, shot: 84, dunk: 94, def: 88 },
    special: { id: "skyline_leap", name: "SKYLINE LEAP", desc: "Gravity-defying super leap for dunks & blocks", color: 0x10b981 }
  },
  {
    key: "rose_nova", team: "orange", name: "ROSE NOVA", role: "PF",
    scarf: 0xf43f5e, scarfCss: "#f43f5e", accent: 0xfda4af, headStyle: "visor",
    stats: { speed: 85, shot: 95, dunk: 82, def: 83 },
    special: { id: "starburst_fade", name: "STARBURST FADE", desc: "Unblockable high-arc fadeaway with hot hand", color: 0xf43f5e }
  },
  {
    key: "violet_apex", team: "orange", name: "VIOLET APEX", role: "C",
    scarf: 0xa855f7, scarfCss: "#a855f7", accent: 0xd8b4fe, headStyle: "classic",
    stats: { speed: 78, shot: 79, dunk: 93, def: 95 },
    special: { id: "gravity_well", name: "GRAVITY WELL", desc: "Magnetic rebound pull + defender pushback", color: 0xa855f7 }
  },
];

export const TEAM_PALETTES = {
  blue: ROSTER_BOTS.slice(0, 5),
  orange: ROSTER_BOTS.slice(5, 10),
};

export const CUSTOM_SCARF_COLORS = [
  { name: "Sky",     hex: 0x1d9bf0, css: "#1d9bf0" },
  { name: "Cyan",    hex: 0x06b6d4, css: "#06b6d4" },
  { name: "Cobalt",  hex: 0x3b82f6, css: "#3b82f6" },
  { name: "Indigo",  hex: 0x6366f1, css: "#6366f1" },
  { name: "Gold",    hex: 0xeab308, css: "#eab308" },
  { name: "Orange",  hex: 0xf97316, css: "#f97316" },
  { name: "Crimson", hex: 0xef4444, css: "#ef4444" },
  { name: "Emerald", hex: 0x10b981, css: "#10b981" },
  { name: "Rose",    hex: 0xf43f5e, css: "#f43f5e" },
  { name: "Violet",  hex: 0xa855f7, css: "#a855f7" },
];

export const CUSTOM_ACCENT_COLORS = [
  { name: "White",  hex: 0xf9fafb, css: "#f9fafb" },
  { name: "Cyan",   hex: 0x38bdf8, css: "#38bdf8" },
  { name: "Gold",   hex: 0xfacc15, css: "#facc15" },
  { name: "Lime",   hex: 0x4ade80, css: "#4ade80" },
  { name: "Coral",  hex: 0xfb7185, css: "#fb7185" },
  { name: "Violet", hex: 0xc084fc, css: "#c084fc" },
];

export const CUSTOM_HEAD_STYLES = [
  { id: "classic",  label: "Classic" },
  { id: "visor",    label: "Visor" },
  { id: "headband", label: "Headband" },
  { id: "stars",    label: "Star Eyes" },
];

export const CUSTOM_ARCHETYPES = {
  balanced:     { label: "Balanced",     stats: { speed: 86, shot: 86, dunk: 86, def: 86 } },
  speedster:    { label: "Speedster",    stats: { speed: 97, shot: 82, dunk: 80, def: 85 } },
  sharpshooter: { label: "Sharpshooter", stats: { speed: 83, shot: 98, dunk: 74, def: 82 } },
  dunker:       { label: "Sky Dunker",   stats: { speed: 88, shot: 76, dunk: 98, def: 86 } },
};

const CUSTOM_STORAGE_KEY = "basketbots_custom_v1";

export function loadCustomBot() {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    name: "GIO CUSTOM",
    scarf: 0x1d9bf0,
    scarfCss: "#1d9bf0",
    accent: 0x38bdf8,
    headStyle: "visor",
    archetype: "dunker",
    specialIndex: 0,
  };
}

export function saveCustomBot(cfg) {
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(cfg));
  } catch (_) {}
}

// Shared cel-shaded "!" shock pop-up texture
let _shockTex = null;
function getShockTexture() {
  if (_shockTex) return _shockTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  // Comic starburst
  ctx.fillStyle = "#facc15";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 8;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 === 0 ? 54 : 34;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#090d16";
  ctx.font = "900 66px Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("!", 64, 68);
  _shockTex = new THREE.CanvasTexture(c);
  return _shockTex;
}

function styleStickmanClone(root, scarfHex, accentHex, gradientMap) {
  const scarfMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(scarfHex),
    gradientMap,
  });
  const headMat = new THREE.MeshToonMaterial({
    color: 0xf9fafb,
    gradientMap,
  });
  const accentMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(accentHex || 0xf9fafb),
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
    } else if (matName.includes("HandWhite") || objName.includes("RightHandOrb")) {
      obj.material = accentMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    } else if (matName.includes("Head") || objName.includes("HeadSphere")) {
      obj.material = headMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    } else {
      obj.material = bodyMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });

  return { scarfMat, accentMat, headMat, bodyMat };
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
    this.role = info.role || "PG";
    this.scarfHex = info.scarf;
    this.accentHex = info.accent || 0xf9fafb;
    this.headStyle = info.headStyle || "classic";
    this.stats = info.stats || { speed: 85, shot: 85, dunk: 85, def: 85 };
    this.special = info.special || ROSTER_BOTS[0].special;
    this.isHuman = isHuman;
    this.gradientMap = gradientMap;

    this.group = new THREE.Group();
    this.model = template.clone(true);
    this.mats = styleStickmanClone(this.model, this.scarfHex, this.accentHex, gradientMap);
    this.group.add(this.model);

    // Grab articulated bone pivots created in Blender
    this.hips = this.model.getObjectByName("Hips");
    this.torso = this.model.getObjectByName("Torso");
    this.head = this.model.getObjectByName("Head");
    this.scarf = this.model.getObjectByName("ScarfGroup");
    this.leftArm = this.model.getObjectByName("LeftArm");
    this.rightArm = this.model.getObjectByName("RightArm");
    this.leftLeg = this.model.getObjectByName("LeftLeg");
    this.rightLeg = this.model.getObjectByName("RightLeg");
    this.rightHandOrb = this.model.getObjectByName("RightHandOrb");

    this.baseHipsY = this.hips ? this.hips.position.y : 0.88;

    // Head accessory container (Visor, Headband, Star Eyes)
    this.headAccessoryGroup = new THREE.Group();
    if (this.head) this.head.add(this.headAccessoryGroup);
    this._buildHeadAccessory(this.headStyle);

    // Ground contact shadow
    const shadowGeo = new THREE.CircleGeometry(0.46, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x05070c,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.012;
    this.group.add(this.shadowMesh);

    // Floor indicator ring (team color, brighter/gold for controlled human bot)
    const ringGeo = new THREE.RingGeometry(0.44, 0.56, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: team === "blue" ? 0x38bdf8 : 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isHuman ? 0.92 : 0.32,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.018;
    this.group.add(this.ringMesh);

    // Special Move Aura Ring
    const auraGeo = new THREE.RingGeometry(0.58, 0.86, 32);
    const auraMat = new THREE.MeshBasicMaterial({
      color: this.special.color || 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraMesh = new THREE.Mesh(auraGeo, auraMat);
    this.auraMesh.rotation.x = -Math.PI / 2;
    this.auraMesh.position.y = 0.028;
    this.group.add(this.auraMesh);

    // Call-for-pass pulse ring
    this.callPulseTimer = 0;

    // Shocked "!" sprite above head during slow-mo!
    const shockMat = new THREE.SpriteMaterial({
      map: getShockTexture(),
      transparent: true,
      depthTest: false,
    });
    this.shockSprite = new THREE.Sprite(shockMat);
    this.shockSprite.scale.set(0.68, 0.68, 1);
    this.shockSprite.position.set(0, 2.55, 0);
    this.shockSprite.visible = false;
    this.group.add(this.shockSprite);

    // Kinematics & gameplay state
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.prevVel = new THREE.Vector3();
    this.y = 0;
    this.vy = 0;
    this.yaw = 0;
    this.onGround = true;

    // Animation & action state
    this.animMode = "idle";
    this.stridePhase = Math.random() * Math.PI * 2;
    this.dribblePhase = 0;
    this.dribbleHand = 1; // +1 right, -1 left
    this.comboTimer = 0;
    this.comboDuration = 0.42;
    this.comboType = "";
    this.comboWindowTimer = 0; // timing window to chain next dribble move!
    this.comboChain = 0;
    this.actionTimer = 0;
    this.stunTimer = 0;
    this.stealCooldown = 0;

    // Item 15: Plant-and-pivot & Defender slip/ankle-breaker state
    this.pivotTimer = 0;
    this.pivotSign = 1;
    this.slipTimer = 0;
    this.slipDir = 1;

    // Item 10: Shock pose state during slow-mo
    this.shockTimer = 0;
    this.shockFocusPos = new THREE.Vector3();

    // Special Move active timer
    this.specialTimer = 0;

    // Temp vectors
    this._handWorld = new THREE.Vector3();
  }

  _buildHeadAccessory(style) {
    while (this.headAccessoryGroup.children.length > 0) {
      this.headAccessoryGroup.remove(this.headAccessoryGroup.children[0]);
    }
    this.headStyle = style || "classic";
    if (style === "visor") {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.13, 0.22),
        new THREE.MeshToonMaterial({ color: this.accentHex || 0x38bdf8, gradientMap: this.gradientMap })
      );
      visor.position.set(0, 0.04, 0.20);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.18),
        new THREE.MeshBasicMaterial({ color: 0x090d16 })
      );
      rim.position.set(0, 0.04, 0.18);
      this.headAccessoryGroup.add(rim, visor);
    } else if (style === "headband") {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.245, 0.042, 8, 24),
        new THREE.MeshToonMaterial({ color: this.scarfHex, gradientMap: this.gradientMap })
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.14, 0);
      // Trailing headband tail
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.04, 0.26),
        new THREE.MeshToonMaterial({ color: this.scarfHex, gradientMap: this.gradientMap })
      );
      tail.position.set(0.05, 0.12, -0.32);
      tail.rotation.x = -0.25;
      this.headAccessoryGroup.add(band, tail);
    } else if (style === "stars") {
      const starMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      [-0.095, 0.095].forEach((sx) => {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), starMat);
        star.position.set(sx, 0.04, 0.245);
        star.scale.set(1, 1, 0.5);
        this.headAccessoryGroup.add(star);
      });
    }
  }

  applyCustomization(cfg) {
    if (cfg.name) this.name = String(cfg.name).toUpperCase().slice(0, 14);
    if (cfg.scarf != null) {
      this.scarfHex = cfg.scarf;
      if (this.mats && this.mats.scarfMat) {
        this.mats.scarfMat.color.setHex(cfg.scarf);
      }
    }
    if (cfg.accent != null) {
      this.accentHex = cfg.accent;
      if (this.mats && this.mats.accentMat) {
        this.mats.accentMat.color.setHex(cfg.accent);
      }
    }
    if (cfg.headStyle) {
      this._buildHeadAccessory(cfg.headStyle);
    }
    if (cfg.stats) {
      this.stats = { ...cfg.stats };
    }
    if (cfg.special) {
      this.special = cfg.special;
      this.auraMesh.material.color.setHex(cfg.special.color || this.scarfHex);
    }
  }

  setHuman(flag) {
    this.isHuman = flag;
    this.ringMesh.material.opacity = flag ? 0.96 : 0.30;
    this.ringMesh.material.color.setHex(
      flag ? 0x38bdf8 : (this.team === "blue" ? 0x0ea5e9 : 0xf97316)
    );
    this.ringMesh.scale.setScalar(flag ? 1.18 : 0.95);
  }

  triggerCombo(type = "crossover") {
    this.comboType = type;
    this.comboDuration = type === "spin360" ? 0.46 : 0.36;
    this.comboTimer = this.comboDuration;
    this.comboWindowTimer = this.comboDuration + 0.32; // timing window to chain next move!
    this.dribbleHand *= -1;
  }

  triggerPivot(sign = 1) {
    this.pivotTimer = 0.20;
    this.pivotSign = sign >= 0 ? 1 : -1;
  }

  triggerSlip(awayDir = 1) {
    this.slipTimer = 0.78;
    this.stunTimer = Math.max(this.stunTimer, 0.72);
    this.slipDir = awayDir >= 0 ? 1 : -1;
  }

  triggerShock(focusPos, duration = 0.55) {
    this.shockTimer = Math.max(this.shockTimer, duration);
    this.shockFocusPos.copy(focusPos);
  }

  triggerSpecialVisual(duration = 4.2) {
    this.specialTimer = duration;
    this.auraMesh.material.color.setHex(this.special.color || this.scarfHex);
  }

  getRightHandWorldPos() {
    this.group.updateMatrixWorld(true);
    if (this.rightHandOrb) {
      this.rightHandOrb.getWorldPosition(this._handWorld);
      return this._handWorld;
    }
    this._handWorld.set(this.pos.x, this.y + 1.5, this.pos.z);
    return this._handWorld;
  }

  getLeftHandWorldPos() {
    this.group.updateMatrixWorld(true);
    if (this.leftArm) {
      this.leftArm.getWorldPosition(this._handWorld);
      this._handWorld.y -= 0.48;
      return this._handWorld;
    }
    this._handWorld.set(this.pos.x, this.y + 1.2, this.pos.z);
    return this._handWorld;
  }

  updateAnimation(dt, hasBall, isChargingShot, isDunking, dunkProgress = 0) {
    if (this.stealCooldown > 0) this.stealCooldown = Math.max(0, this.stealCooldown - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.actionTimer > 0) this.actionTimer = Math.max(0, this.actionTimer - dt);
    if (this.pivotTimer > 0) this.pivotTimer = Math.max(0, this.pivotTimer - dt);
    if (this.slipTimer > 0) this.slipTimer = Math.max(0, this.slipTimer - dt);
    if (this.shockTimer > 0) this.shockTimer = Math.max(0, this.shockTimer - dt);
    if (this.specialTimer > 0) this.specialTimer = Math.max(0, this.specialTimer - dt);
    if (this.callPulseTimer > 0) this.callPulseTimer = Math.max(0, this.callPulseTimer - dt);
    if (this.comboWindowTimer > 0) {
      this.comboWindowTimer = Math.max(0, this.comboWindowTimer - dt);
      if (this.comboWindowTimer === 0) this.comboChain = 0;
    }

    // Sync world transform
    this.group.position.set(this.pos.x, this.y, this.pos.z);

    // Handle combo spin rotation smoothly
    let spinOffset = 0;
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      const p = 1 - this.comboTimer / this.comboDuration;
      if (this.comboType === "spin360") {
        spinOffset = p * Math.PI * 2;
      } else if (this.comboType === "behindBack") {
        spinOffset = Math.sin(p * Math.PI) * 0.85 * this.dribbleHand;
      } else if (this.comboType === "betweenLegs") {
        spinOffset = Math.sin(p * Math.PI) * 0.55 * this.dribbleHand;
      }
    }

    // Plant-and-pivot crisp torso/root twist
    const pivotTwist = this.pivotTimer > 0 ? Math.sin((this.pivotTimer / 0.20) * Math.PI) * 0.52 * this.pivotSign : 0;
    // Defender wrong-way slip twist
    const slipTwist = this.slipTimer > 0 ? Math.sin((this.slipTimer / 0.78) * Math.PI) * 1.15 * this.slipDir : 0;

    this.model.rotation.y = this.yaw + spinOffset + pivotTwist + slipTwist;

    // Ground shadow stays on floor y=0 regardless of jump height
    this.shadowMesh.position.y = -this.y + 0.012;
    const airScale = Math.max(0.45, 1 - this.y * 0.22);
    this.shadowMesh.scale.setScalar(airScale);
    this.ringMesh.position.y = -this.y + 0.018;

    // Call-for-pass ring pulse
    if (this.callPulseTimer > 0) {
      const p = 1 - this.callPulseTimer / 0.55;
      this.ringMesh.scale.setScalar(1.2 + Math.sin(p * Math.PI) * 0.65);
      this.ringMesh.material.color.setHex(0xfacc15);
    } else if (this.isHuman) {
      this.ringMesh.scale.setScalar(1.18);
      this.ringMesh.material.color.setHex(0x38bdf8);
    }

    // Special Move Aura Ring
    this.auraMesh.position.y = -this.y + 0.028;
    if (this.specialTimer > 0) {
      const pulse = 1 + Math.sin(performance.now() * 0.014) * 0.16;
      this.auraMesh.scale.setScalar(pulse);
      this.auraMesh.material.opacity = Math.min(0.85, this.specialTimer * 0.6);
      this.auraMesh.rotation.z += dt * 4.5;
    } else {
      this.auraMesh.material.opacity = 0;
    }

    // Shocked "!" comic sprite visibility
    if (this.shockTimer > 0 && !isChargingShot && !isDunking) {
      this.shockSprite.visible = true;
      this.shockSprite.position.y = 2.48 + Math.sin(performance.now() * 0.025) * 0.08;
    } else {
      this.shockSprite.visible = false;
    }

    if (!this.hips) return;

    // 1. MENU HERO POSE: Iconic cel-shaded stickman spinning basketball on raised right hand!
    if (this.animMode === "menuSpin") {
      this.stridePhase += dt * 2.2;
      const sway = Math.sin(this.stridePhase) * 0.04;
      this.hips.position.y = this.baseHipsY + Math.sin(this.stridePhase * 2) * 0.02;
      this.torso.rotation.set(0.06, 0.16, -0.05 + sway);
      this.head.rotation.set(-0.08, -0.10, sway * 0.5);
      this.rightArm.rotation.set(-Math.PI * 0.96, 0.12, -0.16);
      this.leftArm.rotation.set(0.28, 0.15, 0.42);
      this.leftLeg.rotation.set(-0.14, 0, 0.16);
      this.rightLeg.rotation.set(0.16, 0, -0.14);
      if (this.scarf) {
        this.scarf.rotation.x = 0.08 + Math.sin(this.stridePhase * 1.6) * 0.06;
        this.scarf.rotation.z = Math.cos(this.stridePhase * 1.4) * 0.08;
      }
      return;
    }

    // 2. SLOW-MO RUN-UP DUNK POSE!
    if (isDunking) {
      const cockBack = Math.sin(Math.min(1, dunkProgress * 1.35) * Math.PI * 0.5);
      this.hips.position.y = this.baseHipsY + 0.08;
      this.torso.rotation.set(0.32 * cockBack, -0.22, -0.12);
      this.head.rotation.set(-0.18, 0.1, 0);
      this.rightArm.rotation.set(-Math.PI * (0.85 + 0.25 * cockBack), 0, -0.26);
      this.leftArm.rotation.set(0.55, 0, 0.65);
      this.leftLeg.rotation.set(-0.62, 0, 0.12);
      this.rightLeg.rotation.set(0.52, 0, -0.10);
      if (this.scarf) this.scarf.rotation.x = 0.52;
      return;
    }

    // 3. SLOW-MO CHARGED JUMP SHOT POSE!
    if (isChargingShot) {
      this.hips.position.y = this.baseHipsY - 0.12;
      this.torso.rotation.set(-0.08, 0.14, 0);
      this.head.rotation.set(-0.22, 0, 0);
      this.rightArm.rotation.set(-Math.PI * 0.78, 0.15, -0.16);
      this.leftArm.rotation.set(-Math.PI * 0.68, -0.2, 0.24);
      this.leftLeg.rotation.set(-0.34, 0, 0.10);
      this.rightLeg.rotation.set(0.24, 0, -0.10);
      if (this.scarf) this.scarf.rotation.x = 0.18;
      return;
    }

    // 4. SHOCKED POSE (nearby players during slow-mo shot/dunk!)
    if (this.shockTimer > 0) {
      // Snap toward shooter!
      const dx = this.shockFocusPos.x - this.pos.x;
      const dz = this.shockFocusPos.z - this.pos.z;
      this.model.rotation.y = Math.atan2(dx, dz);
      const jitter = Math.sin(performance.now() * 0.04) * 0.08;
      this.hips.position.y = this.baseHipsY - 0.10;
      this.torso.rotation.set(-0.22, 0, jitter);
      this.head.rotation.set(-0.32, 0, -jitter);
      // Hands fly up to head / wide-open shock!
      this.rightArm.rotation.set(-Math.PI * 0.88, 0.35, -0.55);
      this.leftArm.rotation.set(-Math.PI * 0.88, -0.35, 0.55);
      this.leftLeg.rotation.set(-0.28, 0, 0.24);
      this.rightLeg.rotation.set(0.24, 0, -0.24);
      if (this.scarf) this.scarf.rotation.x = 0.35;
      return;
    }

    // 5. DEFENDER ANKLE-BREAKER SLIP / WRONG-WAY STUMBLE POSE!
    if (this.slipTimer > 0) {
      const p = this.slipTimer / 0.78;
      const wobble = Math.sin(p * Math.PI * 5) * 0.28;
      this.hips.position.y = this.baseHipsY - 0.24 * Math.sin(p * Math.PI);
      this.torso.rotation.set(-0.32 * p, 0, 0.42 * this.slipDir * p + wobble * 0.3);
      this.head.rotation.set(0.18, 0, -0.35 * this.slipDir * p);
      this.leftArm.rotation.set(-0.9 + wobble, 0, 0.95);
      this.rightArm.rotation.set(-0.9 - wobble, 0, -0.95);
      this.leftLeg.rotation.set(-0.55 * p, 0, 0.38);
      this.rightLeg.rotation.set(0.62 * p, 0, -0.38);
      if (this.scarf) this.scarf.rotation.x = 0.48;
      return;
    }

    // 6. AIRBORNE JUMP / BLOCK / REBOUND POSE
    if (!this.onGround && this.y > 0.12) {
      this.hips.position.y = this.baseHipsY;
      this.torso.rotation.set(-0.08, 0, 0);
      this.rightArm.rotation.set(-Math.PI * 0.88, 0, -0.22);
      this.leftArm.rotation.set(-Math.PI * 0.78, 0, 0.22);
      this.leftLeg.rotation.set(0.25, 0, 0.08);
      this.rightLeg.rotation.set(-0.25, 0, -0.08);
      if (this.scarf) this.scarf.rotation.x = 0.35;
      return;
    }

    // 7. FLUID GROUND-AWARE RUNNING, PLANT-AND-PIVOT, DRIBBLING & COMBOS!
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const moveRatio = Math.min(1, speed / 8.8);
    // Acceleration dot facing -> lean forward on accel, lean back on hard brake!
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const ax = (this.vel.x - this.prevVel.x) / Math.max(0.008, dt);
    const az = (this.vel.z - this.prevVel.z) / Math.max(0.008, dt);
    const fwdAccel = THREE.MathUtils.clamp((ax * fx + az * fz) * 0.014, -0.22, 0.26);
    this.prevVel.copy(this.vel);

    // True ground-coupled stride frequency (zero ice skating when slow/stopped!)
    const strideRate = speed > 0.25 ? (speed * 1.48) : 0.8;
    this.stridePhase += dt * strideRate;
    this.dribblePhase += dt * (4.8 + moveRatio * 4.4);

    const legAmp = speed > 0.25 ? (0.18 + moveRatio * 0.74) : 0.02;
    const legSwing = Math.sin(this.stridePhase) * legAmp;
    const bob = speed > 0.25 ? Math.abs(Math.cos(this.stridePhase)) * 0.075 * moveRatio : Math.sin(this.stridePhase * 2) * 0.012;

    // Plant-and-pivot dip + crouch for between-the-legs combo
    const pivotDip = this.pivotTimer > 0 ? Math.sin((this.pivotTimer / 0.20) * Math.PI) * 0.16 : 0;
    const comboCrouch = (this.comboTimer > 0 && this.comboType === "betweenLegs") ? 0.18 : 0;

    this.hips.position.y = this.baseHipsY + bob - pivotDip - comboCrouch - (this.stunTimer > 0 ? 0.14 : 0);

    if (this.pivotTimer > 0) {
      // Visible planted pivot foot & athletic knee bend!
      this.leftLeg.rotation.set(-0.42 * this.pivotSign, 0, 0.18);
      this.rightLeg.rotation.set(0.45 * this.pivotSign, 0, -0.18);
    } else if (this.comboTimer > 0 && this.comboType === "betweenLegs") {
      // Wide scissor stride for between-the-legs dribble!
      this.leftLeg.rotation.set(-0.68, 0, 0.22);
      this.rightLeg.rotation.set(0.68, 0, -0.22);
    } else {
      this.leftLeg.rotation.set(legSwing, 0, 0.06);
      this.rightLeg.rotation.set(-legSwing, 0, -0.06);
    }

    const leanX = 0.08 + moveRatio * 0.24 + fwdAccel + (this.comboTimer > 0 ? 0.16 : 0);
    const swayZ = (this.comboType === "crossover" && this.comboTimer > 0)
      ? Math.sin((1 - this.comboTimer / this.comboDuration) * Math.PI) * 0.36 * this.dribbleHand
      : (this.pivotTimer > 0 ? 0.22 * this.pivotSign : 0);
    this.torso.rotation.set(leanX, 0, swayZ);
    this.head.rotation.set(-leanX * 0.52, 0, -swayZ * 0.4);

    if (hasBall) {
      const pump = Math.sin(this.dribblePhase) * 0.34;
      if (this.dribbleHand >= 0) {
        this.rightArm.rotation.set(-0.62 + pump, 0, -0.22);
        this.leftArm.rotation.set(-0.42 - legSwing * 0.35, 0, 0.28);
      } else {
        this.leftArm.rotation.set(-0.62 + pump, 0, 0.22);
        this.rightArm.rotation.set(-0.42 + legSwing * 0.35, 0, -0.28);
      }
    } else if (this.animMode === "steal" && this.actionTimer > 0) {
      this.rightArm.rotation.set(-1.38, 0, -0.15);
      this.leftArm.rotation.set(0.3, 0, 0.25);
    } else if (this.animMode === "celebrate" && this.actionTimer > 0) {
      this.rightArm.rotation.set(-Math.PI * 0.92, 0, -0.35);
      this.leftArm.rotation.set(-Math.PI * 0.92, 0, 0.35);
    } else {
      this.leftArm.rotation.set(-legSwing * 0.78 - 0.15, 0, 0.14);
      this.rightArm.rotation.set(legSwing * 0.78 - 0.15, 0, -0.14);
    }

    // Dynamic scarf flutter trailing with velocity!
    if (this.scarf) {
      this.scarf.rotation.x = 0.08 + moveRatio * 0.44 + Math.sin(this.stridePhase * 1.5) * 0.08;
      this.scarf.rotation.z = Math.cos(this.stridePhase) * 0.12 * moveRatio;
    }
  }
}
