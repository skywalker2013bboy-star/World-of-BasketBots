import * as THREE from "../vendor/three.module.js?v=d70974d-1798460891";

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

export const TEAM_NAMES = {
  blue: "COBALT COMETS",
  orange: "SOLAR STRIKERS",
};

// Item 16: 10 Distinct Scarf-Variant BasketBots — every Power-Up has BOTH a clear Name AND Icon/Sign!
export const ROSTER_BOTS = [
  // COBALT COMETS (BLUE SQUAD 0..4)
  {
    key: "blue_bolt", team: "blue", name: "BLUE BOLT", role: "PG",
    scarf: 0x1d9bf0, scarfCss: "#1d9bf0", accent: 0xf9fafb, headStyle: "classic",
    stats: { speed: 96, shot: 85, dunk: 78, def: 82 },
    special: { id: "super_speed", icon: "", name: "SUPER SPEED", desc: "Dash across the court and knock every defender out of the way", color: 0x38bdf8 }
  },
  {
    key: "cyan_pulse", team: "blue", name: "CYAN PULSE", role: "SG",
    scarf: 0x06b6d4, scarfCss: "#06b6d4", accent: 0x67e8f9, headStyle: "visor",
    stats: { speed: 85, shot: 97, dunk: 75, def: 81 },
    special: { id: "fire_shot", icon: "", name: "FIRE SHOT", desc: "Ignite the ball and drain the next shot from deep", color: 0x22d3ee }
  },
  {
    key: "cobalt_sky", team: "blue", name: "COBALT SKY", role: "SF",
    scarf: 0x3b82f6, scarfCss: "#3b82f6", accent: 0x93c5fd, headStyle: "headband",
    stats: { speed: 90, shot: 82, dunk: 97, def: 85 },
    special: { id: "super_jump", icon: "", name: "SUPER JUMP", desc: "Huge leap that can dunk from far outside the paint", color: 0x60a5fa }
  },
  {
    key: "indigo_phantom", team: "blue", name: "INDIGO PHANTOM", role: "PF",
    scarf: 0x6366f1, scarfCss: "#6366f1", accent: 0xc4b5fd, headStyle: "stars",
    stats: { speed: 87, shot: 81, dunk: 89, def: 95 },
    special: { id: "forward_teleport", icon: "", name: "FORWARD TELEPORT", desc: "Blink ahead and leave a fading afterimage", color: 0x818cf8 }
  },
  {
    key: "gold_titan", team: "blue", name: "GOLD TITAN", role: "C",
    scarf: 0xeab308, scarfCss: "#eab308", accent: 0xfef08a, headStyle: "headband",
    stats: { speed: 78, shot: 77, dunk: 96, def: 97 },
    special: { id: "ground_pound", icon: "", name: "GROUND POUND", desc: "Leap and slam the court, cracking it with a shockwave that knocks players back", color: 0xfacc15 }
  },
  // SOLAR STRIKERS (ORANGE SQUAD 5..9)
  {
    key: "blaze_runner", team: "orange", name: "BLAZE RUNNER", role: "PG",
    scarf: 0xf97316, scarfCss: "#f97316", accent: 0xfdba74, headStyle: "headband",
    stats: { speed: 95, shot: 86, dunk: 81, def: 81 },
    special: { id: "time_freeze", icon: "", name: "TIME FREEZE", desc: "Freeze nearby defenders inside a slow-time zone", color: 0xf97316 }
  },
  {
    key: "crimson_viper", team: "orange", name: "CRIMSON VIPER", role: "SG",
    scarf: 0xef4444, scarfCss: "#ef4444", accent: 0xfca5a5, headStyle: "visor",
    stats: { speed: 91, shot: 89, dunk: 83, def: 94 },
    special: { id: "magnet_ball", icon: "", name: "MAGNET BALL", desc: "Pull the ball to your hands from a wide radius", color: 0xef4444 }
  },
  {
    key: "emerald_hawk", team: "orange", name: "EMERALD HAWK", role: "SF",
    scarf: 0x10b981, scarfCss: "#10b981", accent: 0x6ee7b7, headStyle: "stars",
    stats: { speed: 89, shot: 84, dunk: 95, def: 89 },
    special: { id: "clone_decoy", icon: "", name: "CLONE DECOY", desc: "Drop a decoy clone that draws defenders away", color: 0x10b981 }
  },
  {
    key: "rose_nova", team: "orange", name: "ROSE NOVA", role: "PF",
    scarf: 0xf43f5e, scarfCss: "#f43f5e", accent: 0xfda4af, headStyle: "visor",
    stats: { speed: 86, shot: 96, dunk: 83, def: 84 },
    special: { id: "gravity_pull", icon: "", name: "GRAVITY PULL", desc: "Pull nearby defenders and loose balls toward you", color: 0xf43f5e }
  },
  {
    key: "violet_apex", team: "orange", name: "VIOLET APEX", role: "C",
    scarf: 0xa855f7, scarfCss: "#a855f7", accent: 0xd8b4fe, headStyle: "classic",
    stats: { speed: 80, shot: 80, dunk: 94, def: 96 },
    special: { id: "ghost", icon: "", name: "GHOST", desc: "Turn translucent, pass through defenders, and cannot be stolen from", color: 0xa855f7 }
  },
];

export const TEAM_PALETTES = {
  blue: ROSTER_BOTS.slice(0, 5),
  orange: ROSTER_BOTS.slice(5, 10),
};


export const POWER_CATALOG = [
  { id: "super_speed", name: "SUPER SPEED", desc: "Dash across the court and knock every defender out of the way", color: 0x38bdf8 },
  { id: "ground_pound", name: "GROUND POUND", desc: "Leap and slam the court, cracking it with a shockwave that knocks players back", color: 0xfacc15 },
  { id: "forward_teleport", name: "FORWARD TELEPORT", desc: "Blink ahead and leave a fading afterimage", color: 0x818cf8 },
  { id: "ghost", name: "GHOST", desc: "Turn translucent, pass through defenders, and cannot be stolen from", color: 0xc4b5fd },
  { id: "super_jump", name: "SUPER JUMP", desc: "Huge leap that can dunk from far outside the paint", color: 0x60a5fa },
  { id: "fire_shot", name: "FIRE SHOT", desc: "Ignite the ball and drain the next shot from deep", color: 0xf97316 },
  { id: "time_freeze", name: "TIME FREEZE", desc: "Freeze nearby defenders inside a slow-time zone", color: 0x67e8f9 },
  { id: "magnet_ball", name: "MAGNET BALL", desc: "Pull the ball to your hands from a wide radius", color: 0xef4444 },
  { id: "clone_decoy", name: "CLONE DECOY", desc: "Drop a decoy clone that draws defenders away", color: 0x10b981 },
  { id: "gravity_pull", name: "GRAVITY PULL", desc: "Pull nearby defenders and loose balls toward you", color: 0xf43f5e },
  { id: "thunder_clap", name: "THUNDER CLAP", desc: "Stun every nearby opponent with a thunder burst", color: 0xfde047 },
  { id: "ice_trail", name: "ICE TRAIL", desc: "Freeze the floor so nearby defenders slide and slow down", color: 0xbae6fd },
  { id: "orbit_shield", name: "ORBIT SHIELD", desc: "Orbiting shield blocks steals and bumps defenders away", color: 0x34d399 },
  { id: "rocket_pass", name: "ROCKET PASS", desc: "Fire a rocket-speed pass to the most open teammate", color: 0xfb7185 },
  { id: "mirror_step", name: "MIRROR STEP", desc: "Sidestep through a mirror flash and steal if a defender is close", color: 0xa78bfa },
];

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
  balanced:     { label: "Balanced",     stats: { speed: 88, shot: 88, dunk: 88, def: 88 } },
  speedster:    { label: "Speedster",    stats: { speed: 98, shot: 83, dunk: 81, def: 86 } },
  sharpshooter: { label: "Sharpshooter", stats: { speed: 85, shot: 99, dunk: 75, def: 83 } },
  dunker:       { label: "Sky Dunker",   stats: { speed: 90, shot: 78, dunk: 99, def: 87 } },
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

let _shockTex = null;
function getShockTexture() {
  if (_shockTex) return _shockTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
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

let _passTargetTex = null;
function getPassTargetTexture() {
  if (_passTargetTex) return _passTargetTex;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#16a34a";
  ctx.strokeStyle = "#052e16";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(14, 10, 228, 62, 30);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 32px system-ui, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(" PASS", 128, 42);
  _passTargetTex = new THREE.CanvasTexture(c);
  _passTargetTex.colorSpace = THREE.SRGBColorSpace;
  return _passTargetTex;
}

function makeNameTagTexture(name, team, isHuman) {
  const c = document.createElement("canvas");
  c.width = 360;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);

  const bg = isHuman ? "#facc15" : (team === "blue" ? "#0284c7" : "#ea580c");
  const border = isHuman ? "#090d16" : (team === "blue" ? "#bae6fd" : "#fed7aa");
  const ink = isHuman ? "#090d16" : "#ffffff";

  ctx.fillStyle = bg;
  ctx.strokeStyle = "#060911";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(14, 12, 332, 64, 32);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(19, 17, 322, 54, 27);
  ctx.stroke();

  const tag = isHuman ? "YOU  " + name : name + (team === "blue" ? " - BLUE" : " - OPP");
  ctx.fillStyle = ink;
  ctx.font = "900 26px system-ui, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tag.slice(0, 20), 180, 45);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function styleStickmanClone(root, scarfHex, accentHex, gradientMap) {
  const scarfMat = new THREE.MeshToonMaterial({ color: new THREE.Color(scarfHex), gradientMap });
  const headMat = new THREE.MeshToonMaterial({ color: 0xf9fafb, gradientMap });
  const handMat = new THREE.MeshToonMaterial({ color: new THREE.Color(accentHex || 0xf9fafb), gradientMap });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.24, metalness: 0.14 });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x06080d, side: THREE.FrontSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x06080d });

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const matName = obj.material?.name || "";
    const n = obj.name || "";
    if (matName.includes("Outline") || n.includes("Outline")) {
      obj.material = outlineMat;
      obj.castShadow = false;
    } else if (matName.includes("Eye") || n.includes("Eye")) {
      obj.material = eyeMat;
    } else if (matName.includes("Scarf") || n.includes("Scarf")) {
      obj.material = scarfMat;
      obj.castShadow = true;
    } else if (matName.includes("HandWhite") || n.includes("HandOrb")) {
      obj.material = handMat;
      obj.castShadow = true;
    } else if (matName.includes("Head") || n.includes("HeadSphere")) {
      obj.material = headMat;
      obj.castShadow = true;
    } else {
      obj.material = bodyMat;
      obj.castShadow = true;
    }
    obj.receiveShadow = true;
  });

  return { scarfMat, handMat, bodyMat, outlineMat, headMat };
}

export function styleBasketball(ballScene, gradientMap) {
  const orangeMat = new THREE.MeshToonMaterial({ color: 0xf97316, gradientMap });
  const seamMat = new THREE.MeshBasicMaterial({ color: 0x0a0d14 });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x080a0f, side: THREE.FrontSide });

  ballScene.traverse((obj) => {
    if (!obj.isMesh) return;
    const n = obj.name || "";
    if (n.includes("Outline")) {
      obj.material = outlineMat;
      obj.castShadow = false;
    } else if (n.includes("Seam")) {
      obj.material = seamMat;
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
    this.stats = info.stats || { speed: 88, shot: 86, dunk: 86, def: 86 };
    this.special = info.special || ROSTER_BOTS[0].special;
    this.isHuman = isHuman;
    this.gradientMap = gradientMap;

    this.group = new THREE.Group();
    this.model = template.clone(true);
    this.mats = styleStickmanClone(this.model, this.scarfHex, this.accentHex, gradientMap);
    this.model.scale.setScalar(1.35);
    this.group.add(this.model);

    // Grab articulated bone pivots created in Blender
    this.hips = this.model.getObjectByName("Hips");
    this.torso = this.model.getObjectByName("Torso");
    this.head = this.model.getObjectByName("Head");
    this.scarf = this.model.getObjectByName("ScarfGroup") || this.model.getObjectByName("Scarf") || this.model.getObjectByName("ScarfTail");
    this.eyeSlit = this.model.getObjectByName("EyeSlit");
    this._buildFlowingScarf();
    this.leftArm = this.model.getObjectByName("LeftArm");
    this.rightArm = this.model.getObjectByName("RightArm");
    this.leftLeg = this.model.getObjectByName("LeftLeg");
    this.rightLeg = this.model.getObjectByName("RightLeg");

    this.baseHipsY = this.hips ? this.hips.position.y : 0.78;

    // Item 3: Upgrade all 4 limbs into true multi-joint articulated basketball rigs (knees + elbows + white orb hands!)
    this._buildArticulatedLimbs();

    // Head accessory container (Visor, Headband, Star Eyes)
    this.headAccessoryGroup = new THREE.Group();
    if (this.head) this.head.add(this.headAccessoryGroup);
    this._buildHeadAccessory(this.headStyle);

    // Ground contact shadow
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.4, depthWrite: false });
    this.shadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.48, 22), shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.012;
    this.group.add(this.shadowMesh);

    // Item 1: Bright glowing team floor ring (Gold for controlled bot, Electric Blue for Blue, Fiery Orange for Opp!)
    const ringMat = new THREE.MeshBasicMaterial({
      color: isHuman ? 0xfacc15 : (team === "blue" ? 0x38bdf8 : 0xf97316),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isHuman ? 0.96 : 0.72,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(isHuman ? 0.62 : 0.50, isHuman ? 0.92 : 0.70, 36), ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.02;
    this.group.add(this.ringMesh);

    this.holderHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1.08, 36),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.0, depthWrite: false })
    );
    this.holderHalo.rotation.x = -Math.PI / 2;
    this.holderHalo.position.y = 0.03;
    this.holderHalo.visible = false;
    this.group.add(this.holderHalo);

    // Item 4: Neon Green PASS TARGET floor ring + floating chevron sprite!
    const passRingMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.passTargetMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.92, 32), passRingMat);
    this.passTargetMesh.rotation.x = -Math.PI / 2;
    this.passTargetMesh.position.y = 0.026;
    this.passTargetMesh.visible = false;
    this.group.add(this.passTargetMesh);

    this.passTargetSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: getPassTargetTexture(), transparent: true, depthTest: false })
    );
    this.passTargetSprite.scale.set(1.35, 0.52, 1);
    this.passTargetSprite.position.set(0, 2.88, 0);
    this.passTargetSprite.visible = false;
    this.group.add(this.passTargetSprite);

    // Special Move Aura Ring
    const auraMat = new THREE.MeshBasicMaterial({
      color: this.special.color || 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraMesh = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.94, 32), auraMat);
    this.auraMesh.rotation.x = -Math.PI / 2;
    this.auraMesh.position.y = 0.03;
    this.group.add(this.auraMesh);

    // Item 1: Crisp floating 3D Name & Team Tag Sprite directly above head!
    this.nameTagMat = new THREE.SpriteMaterial({
      map: makeNameTagTexture(this.name, this.team, this.isHuman),
      transparent: true,
      depthTest: false,
    });
    this.nameTagSprite = new THREE.Sprite(this.nameTagMat);
    this.nameTagSprite.scale.set(1.92, 0.52, 1);
    this.nameTagSprite.position.set(0, 3.05, 0);
    this.nameTagSprite.scale.set(2.35, 0.64, 1);
    this.group.add(this.nameTagSprite);

    // Shocked "!" sprite above head during slow-mo!
    this.shockSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: getShockTexture(), transparent: true, depthTest: false })
    );
    this.shockSprite.scale.set(0.72, 0.72, 1);
    this.shockSprite.position.set(0, 2.85, 0);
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
    this.isDefending = false;
    this.stridePhase = Math.random() * Math.PI * 2;
    this.dribblePhase = 0;
    this.dribbleHand = 1; // +1 right, -1 left
    this.comboType = "crossover";
    this.comboTimer = 0;
    this.comboDuration = 0.36;
    this.actionTimer = 0;
    this.stunTimer = 0;
    this.pivotTimer = 0;
    this.pivotSign = 1;
    this.slipTimer = 0;
    this.slipDir = 1;
    this.shockTimer = 0;
    this.shockLookAt = new THREE.Vector3();
    this.specialTimer = 0;
    this.stamina = 100;
    this.stealCooldown = 0;
    this.callPulseTimer = 0;
    this.hudVisible = true;
    this.isPassTarget = false;

    this._worldHand = new THREE.Vector3();
    this._worldLeftHand = new THREE.Vector3();
  }

  _buildArticulatedLimbs() {
    const bodyMat = this.mats.bodyMat;
    const handMat = this.mats.handMat;
    const outMat = this.mats.outlineMat;

    const makeLimbSeg = (r, len) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), bodyMat);
      m.position.y = -len * 0.5;
      m.castShadow = true;
      return m;
    };

    const makeHandOrb = (r) => {
      const g = new THREE.Group();
      const orb = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), handMat);
      orb.castShadow = true;
      const out = new THREE.Mesh(new THREE.SphereGeometry(r + 0.018, 16, 12), new THREE.MeshBasicMaterial({ color: 0x06080d, side: THREE.BackSide }));
      g.add(orb, out);
      return g;
    };

    // Rebuild LeftArm & RightArm with Shoulder -> UpperArm -> Elbow -> Forearm -> White Orb Hand!
    const buildArm = (armPivot, isRight) => {
      if (!armPivot) return { elbow: null, handOrb: null };
      while (armPivot.children.length) armPivot.remove(armPivot.children[0]);
      armPivot.add(makeLimbSeg(0.042, 0.24));
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.25, 0);
      armPivot.add(elbow);
      elbow.add(makeLimbSeg(0.040, 0.24));
      const handOrb = makeHandOrb(isRight ? 0.092 : 0.076);
      handOrb.position.set(0, -0.27, 0);
      elbow.add(handOrb);
      return { elbow, handOrb };
    };

    const lArmRig = buildArm(this.leftArm, false);
    const rArmRig = buildArm(this.rightArm, true);
    this.leftElbow = lArmRig.elbow;
    this.rightElbow = rArmRig.elbow;
    this.leftHandOrb = lArmRig.handOrb;
    this.rightHandOrb = rArmRig.handOrb;

    // Rebuild LeftLeg & RightLeg with Hip -> UpperThigh -> Knee -> LowerShin -> Rounded Pill Foot!
    const buildLeg = (legPivot) => {
      if (!legPivot) return { knee: null };
      while (legPivot.children.length) legPivot.remove(legPivot.children[0]);
      legPivot.add(makeLimbSeg(0.048, 0.34));
      const knee = new THREE.Group();
      knee.position.set(0, -0.36, 0);
      legPivot.add(knee);
      knee.add(makeLimbSeg(0.044, 0.34));
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.14, 6, 10), bodyMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(0, -0.36, 0.065);
      foot.castShadow = true;
      knee.add(foot);
      return { knee };
    };

    this.leftKnee = buildLeg(this.leftLeg).knee;
    this.rightKnee = buildLeg(this.rightLeg).knee;
  }

  _buildFlowingScarf() {
    if (this.scarfFlow) return;
    const anchor = this.scarf || this.torso;
    if (!anchor) return;
    this.scarfFlow = new THREE.Group();
    this.scarfSegs = [];
    const mat = new THREE.MeshToonMaterial({ color: this.scarfHex });
    let parent = this.scarfFlow;
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.32), mat);
      seg.position.set(0, 0, -0.18);
      const pivot = new THREE.Group();
      pivot.add(seg);
      if (i > 0) pivot.position.z = -0.28;
      parent.add(pivot);
      this.scarfSegs.push(pivot);
      parent = pivot;
    }
    this.scarfFlow.position.set(0.06, 0.05, -0.12);
    anchor.add(this.scarfFlow);
  }

  _animateFlowingScarf(time, amp = 0.22) {
    if (!this.scarfSegs) return;
    this.scarfSegs.forEach((seg, i) => {
      seg.rotation.x = Math.sin(time * 4.2 - i * 0.7) * amp;
      seg.rotation.y = Math.cos(time * 3.1 - i * 0.55) * amp * 0.7;
    });
  }

  _applyCleanFace() {
    if (!this.eyeSlit) return;
    // GLB EyeSlit is authored vertical and rotated -90deg about Z to lie horizontal.
    // Keep that authored horizontal orientation; never overwrite it with a small tilt.
    this.eyeSlit.rotation.set(0, 0, -Math.PI / 2);
    this.eyeSlit.scale.set(1, 1, 1);
    const usesEyeLine = this.headStyle === "classic" || this.headStyle === "headband";
    this.eyeSlit.visible = usesEyeLine;
  }

  _buildHeadAccessory(style) {
    while (this.headAccessoryGroup.children.length) {
      this.headAccessoryGroup.remove(this.headAccessoryGroup.children[0]);
    }
    this.headStyle = style || "classic";
    this._applyCleanFace();
    if (style === "visor") {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.11, 0.14),
        new THREE.MeshBasicMaterial({ color: this.scarfHex })
      );
      visor.position.set(0, 0.34, 0.31);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.50, 0.15, 0.11),
        new THREE.MeshBasicMaterial({ color: 0x06080d })
      );
      trim.position.set(0, 0.34, 0.29);
      this.headAccessoryGroup.add(trim, visor);
    } else if (style === "headband") {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.345, 0.044, 8, 24),
        new THREE.MeshBasicMaterial({ color: this.scarfHex })
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.48, 0);
      this.headAccessoryGroup.add(band);
    } else if (style === "stars") {
      const starMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      [-0.10, 0.10].forEach((sx) => {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), starMat);
        star.position.set(sx, 0.34, 0.35);
        this.headAccessoryGroup.add(star);
      });
    }
  }

  refreshNameTag() {
    if (this.nameTagMat.map) this.nameTagMat.map.dispose();
    this.nameTagMat.map = makeNameTagTexture(this.name, this.team, this.isHuman);
    this.nameTagMat.needsUpdate = true;
  }

  setHudVisible(flag) {
    this.hudVisible = flag;
    this.nameTagSprite.visible = flag;
    this.ringMesh.visible = flag;
    if (!flag) {
      this.passTargetMesh.visible = false;
      this.passTargetSprite.visible = false;
    }
  }

  setPassTarget(flag) {
    this.isPassTarget = flag;
    this.passTargetMesh.visible = flag && this.hudVisible;
    this.passTargetSprite.visible = flag && this.hudVisible;
  }

  applyCustomization(cfg) {
    if (cfg.name) this.name = cfg.name;
    if (cfg.scarf != null) {
      this.scarfHex = cfg.scarf;
      this.mats.scarfMat.color.setHex(cfg.scarf);
    }
    if (cfg.accent != null) {
      this.accentHex = cfg.accent;
      this.mats.handMat.color.setHex(cfg.accent);
    }
    if (cfg.headStyle) this._buildHeadAccessory(cfg.headStyle);
    if (cfg.stats) this.stats = { ...cfg.stats };
    if (cfg.special) {
      this.special = cfg.special;
      this.auraMesh.material.color.setHex(cfg.special.color || 0x38bdf8);
    }
    this.refreshNameTag();
  }

  setHuman(flag) {
    this.isHuman = flag;
    this.ringMesh.material.color.setHex(flag ? 0xfacc15 : (this.team === "blue" ? 0x38bdf8 : 0xf97316));
    this.ringMesh.material.opacity = flag ? 0.96 : 0.72;
    this.ringMesh.scale.setScalar(flag ? 1.15 : 1.0);
    this.refreshNameTag();
  }

  triggerCombo(type = "crossover") {
    this.comboType = type;
    this.comboDuration = type === "behindBack" ? 0.42 : 0.36;
    this.comboTimer = this.comboDuration;
    this.dribbleHand *= -1;
    this.animMode = "combo";
  }

  triggerPivot(sign = 1) {
    this.pivotTimer = 0.24;
    this.pivotSign = sign;
  }

  triggerSlip(awayDir = 1) {
    this.slipTimer = 0.85;
    this.slipDir = awayDir;
    this.animMode = "slip";
  }

  triggerShock(focusPos, duration = 0.65) {
    this.shockTimer = Math.max(this.shockTimer, duration);
    if (focusPos) this.shockLookAt.copy(focusPos);
  }

  triggerSpecialVisual(duration = 4.5) {
    this.specialTimer = Math.max(this.specialTimer, duration);
  }

  getRightHandWorldPos() {
    this.group.updateMatrixWorld(true);
    if (this.rightHandOrb) {
      this.rightHandOrb.getWorldPosition(this._worldHand);
      return this._worldHand;
    }
    return this._worldHand.set(this.pos.x, this.y + 1.1, this.pos.z);
  }

  getLeftHandWorldPos() {
    this.group.updateMatrixWorld(true);
    if (this.leftHandOrb) {
      this.leftHandOrb.getWorldPosition(this._worldLeftHand);
      return this._worldLeftHand;
    }
    return this._worldLeftHand.set(this.pos.x, this.y + 1.1, this.pos.z);
  }

  // Item 14: Dedicated Menu Hero Pose — Right arm cleanly extended OUT to the side/front
  // spinning the 3D basketball on the white orb hand, completely clear of the head!

  posePersonality(time, key) {
    this.group.position.set(this.pos.x, this.y, this.pos.z);
    this.group.rotation.set(0, this.yaw, 0);
    if (!this.hips) return;
    const bob = Math.sin(time * 3.2) * 0.035;
    const set = (obj, x, y, z) => { if (obj) obj.rotation.set(x, y, z); };
    this.hips.position.y = this.baseHipsY + bob;
    set(this.torso, 0.05, 0, 0);
    set(this.head, 0, 0, 0);
    set(this.leftLeg, 0, 0, 0.08);
    set(this.rightLeg, 0, 0, -0.08);
    set(this.leftKnee, 0.15, 0, 0);
    set(this.rightKnee, 0.15, 0, 0);
    set(this.leftArm, 0.1, 0, -0.25);
    set(this.rightArm, 0.1, 0, 0.25);
    set(this.leftElbow, -0.3, 0, 0);
    set(this.rightElbow, -0.3, 0, 0);
    this.group.rotation.z = 0;
    this.y = 0;

    if (key === "blue_bolt") {
      this.hips.position.y = this.baseHipsY - 0.28 + bob;
      set(this.torso, 0.55, 0.1, 0);
      set(this.head, -0.25, 0.15, -0.08);
      set(this.leftLeg, -0.7, 0, 0.25);
      set(this.rightLeg, 0.55, 0, -0.2);
      set(this.leftKnee, 1.15, 0, 0);
      set(this.rightKnee, 0.85, 0, 0);
      set(this.leftArm, -0.9, 0, -0.7);
      set(this.rightArm, 0.7, 0, 0.85);
      set(this.leftElbow, -1.1, 0, 0);
      set(this.rightElbow, -0.9, 0, 0);
    } else if (key === "cyan_pulse") {
      this.y = 0.55 + Math.sin(time * 2.4) * 0.06;
      this.hips.position.y = this.baseHipsY;
      set(this.torso, -0.15, 0, 0);
      set(this.head, -0.35, 0, 0);
      set(this.rightArm, -2.35, 0, 1.15);
      set(this.leftArm, -2.15, 0, -1.15);
      set(this.rightElbow, -0.35, 0, 0);
      set(this.leftElbow, -0.2, 0, 0);
      set(this.leftLeg, 0.35, 0, 0.1);
      set(this.rightLeg, -0.25, 0, -0.1);
      set(this.leftKnee, 0.7, 0, 0);
      set(this.rightKnee, 0.45, 0, 0);
    } else if (key === "cobalt_sky") {
      this.y = 0.85 + Math.sin(time * 2.2) * 0.08;
      set(this.torso, -0.2, 0.2, 0);
      set(this.rightArm, -2.8, 0.2, 0.4);
      set(this.leftArm, -1.4, 0, -0.8);
      set(this.rightElbow, -0.2, 0, 0);
      set(this.leftLeg, -0.6, 0, 0.2);
      set(this.rightLeg, 0.8, 0, -0.15);
      set(this.leftKnee, 1.2, 0, 0);
      set(this.rightKnee, 0.3, 0, 0);
      set(this.head, -0.2, 0, 0);
    } else if (key === "indigo_phantom") {
      this.y = 0.42 + Math.sin(time * 1.8) * 0.08;
      this.group.rotation.z = 0.18;
      set(this.torso, 0, 0.3, 0.1);
      set(this.head, 0.05, -0.25, 0.12);
      set(this.leftArm, -0.2, 0.8, -1.15);
      set(this.rightArm, -0.2, -0.8, 1.15);
      set(this.leftElbow, -1.5, 0, 0);
      set(this.rightElbow, -1.5, 0, 0);
      set(this.leftLeg, 0.2, 0, 0.15);
      set(this.rightLeg, -0.15, 0, -0.1);
    } else if (key === "gold_titan") {
      this.hips.position.y = this.baseHipsY - 0.12;
      set(this.leftLeg, 0.1, 0, 0.55);
      set(this.rightLeg, 0.1, 0, -0.55);
      set(this.leftKnee, 0.45, 0, 0);
      set(this.rightKnee, 0.45, 0, 0);
      set(this.leftArm, -0.4, 0, -1.7);
      set(this.rightArm, -0.4, 0, 1.7);
      set(this.leftElbow, -1.7, 0, 0);
      set(this.rightElbow, -1.7, 0, 0);
      set(this.torso, -0.08, 0, 0);
      set(this.head, 0.05, 0, 0);
    } else if (key === "blaze_runner") {
      this.hips.position.y = this.baseHipsY - 0.22 + bob;
      this.group.rotation.z = -0.16;
      set(this.torso, 0.42, -0.35, -0.12);
      set(this.head, -0.1, 0.3, 0);
      set(this.rightArm, 0.9, 0, 0.4);
      set(this.leftArm, 0.4, 0, -0.9);
      set(this.rightElbow, -0.6, 0, 0);
      set(this.leftLeg, -0.45, 0, 0.2);
      set(this.rightLeg, 0.5, 0, -0.25);
      set(this.leftKnee, 0.9, 0, 0);
      set(this.rightKnee, 0.7, 0, 0);
    } else if (key === "crimson_viper") {
      this.y = 0.35;
      set(this.rightArm, -2.9, 0, 0.15);
      set(this.leftArm, 0.3, 0, -0.7);
      set(this.rightElbow, -0.15, 0, 0);
      set(this.torso, -0.12, 0, 0.08);
      set(this.head, -0.4, 0, 0);
      set(this.leftLeg, 0.2, 0, 0.12);
      set(this.rightLeg, -0.55, 0, -0.1);
      set(this.rightKnee, 0.8, 0, 0);
    } else if (key === "emerald_hawk") {
      set(this.leftArm, -0.15, 0, -1.85);
      set(this.rightArm, -0.15, 0, 1.85);
      set(this.leftElbow, -0.15, 0, 0);
      set(this.rightElbow, -0.15, 0, 0);
      set(this.leftLeg, 0.05, 0, 0.42);
      set(this.rightLeg, 0.05, 0, -0.42);
      set(this.torso, 0.08, 0, 0);
      set(this.head, -0.08, 0, 0);
      this.hips.position.y = this.baseHipsY - 0.08;
    } else if (key === "rose_nova") {
      this.group.rotation.z = 0.14;
      set(this.torso, 0.05, -0.25, 0.16);
      set(this.head, 0, 0.2, -0.1);
      set(this.rightArm, -0.15, 0, 1.55);
      set(this.rightElbow, -0.2, 0, 0.1);
      set(this.leftArm, 0.25, 0, -0.45);
      set(this.leftElbow, -0.9, 0, 0);
      set(this.leftLeg, 0.1, 0, 0.18);
      set(this.rightLeg, -0.2, 0, -0.28);
    } else if (key === "violet_apex") {
      this.y = 0.7 + Math.sin(time * 1.6) * 0.1;
      set(this.leftLeg, -0.9, 0, 0.7);
      set(this.rightLeg, -0.9, 0, -0.7);
      set(this.leftKnee, 1.6, 0, 0);
      set(this.rightKnee, 1.6, 0, 0);
      set(this.leftArm, 0.2, 0, -0.9);
      set(this.rightArm, 0.2, 0, 0.9);
      set(this.leftElbow, -1.3, 0, 0);
      set(this.rightElbow, -1.3, 0, 0);
      set(this.torso, 0.05, 0, 0);
      set(this.head, 0.12, 0, 0);
    }

    this.group.position.y = this.y;
    if (this.scarf) {
      this.scarf.rotation.x = 0.2 + Math.sin(time * 3.1) * 0.12;
      this.scarf.rotation.z = Math.cos(time * 2.4) * 0.1;
    }
    this._animateFlowingScarf(time, 0.28);
    this._applyCleanFace();
    this.previewPose = key;
  }

  poseMenuSpin(time) {
    this.group.position.set(this.pos.x, this.y, this.pos.z);
    this.group.rotation.set(0, this.yaw, 0);
    if (!this.hips) return;

    const bob = Math.sin(time * 3.0) * 0.03;
    this.hips.position.y = this.baseHipsY - 0.06 + bob;
    this.torso.rotation.set(0.06, -0.18, -0.05);
    this.head.rotation.set(-0.04, 0.22, 0.04);

    // Wide planted stance: feet clearly apart, not crossed.
    if (this.leftLeg) this.leftLeg.position.x = -0.20;
    if (this.rightLeg) this.rightLeg.position.x = 0.20;
    this.leftLeg.rotation.set(-0.04, 0, -0.55);
    if (this.leftKnee) this.leftKnee.rotation.set(0.18, 0, 0);
    this.rightLeg.rotation.set(0.04, 0, 0.55);
    if (this.rightKnee) this.rightKnee.rotation.set(0.18, 0, 0);

    // Right arm extended cleanly OUT to the right (+X) and slightly forward (+Z), elbow slightly flexed upward!
    // Hand orb ends up at approx (+0.52, 1.38, +0.26) — far clear of the head!
    this.rightArm.rotation.set(-0.28, 0, 1.52 + Math.sin(time * 4.5) * 0.04);
    if (this.rightElbow) this.rightElbow.rotation.set(-0.45, 0, 0.42);

    // Left arm resting cool on hip / balance out to left
    this.leftArm.rotation.set(0.18, 0, -0.52);
    if (this.leftElbow) this.leftElbow.rotation.set(-0.85, 0, 0);

    if (this.scarf) {
      this.scarf.rotation.x = 0.14 + Math.sin(time * 3.4) * 0.08;
      this.scarf.rotation.z = Math.cos(time * 2.8) * 0.08;
    }
  }

  updateAnimation(dt, hasBall, isChargingShot, isDunking, dunkProgress = 0) {
    if (this.holderHalo) {
      this.holderHalo.visible = !!hasBall;
      this.holderHalo.material.opacity = hasBall ? 0.82 + Math.sin(performance.now() * 0.008) * 0.14 : 0;
      this.holderHalo.scale.setScalar(hasBall ? 1.05 + Math.sin(performance.now() * 0.006) * 0.08 : 1);
    }
    this.group.position.set(this.pos.x, this.y, this.pos.z);

    if (this.comboTimer > 0) this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.actionTimer > 0) this.actionTimer = Math.max(0, this.actionTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.pivotTimer > 0) this.pivotTimer = Math.max(0, this.pivotTimer - dt);
    if (this.slipTimer > 0) this.slipTimer = Math.max(0, this.slipTimer - dt);
    if (this.shockTimer > 0) this.shockTimer = Math.max(0, this.shockTimer - dt);
    if (this.specialTimer > 0) this.specialTimer = Math.max(0, this.specialTimer - dt);
    if (this.stealCooldown > 0) this.stealCooldown = Math.max(0, this.stealCooldown - dt);
    if (this.callPulseTimer > 0) this.callPulseTimer = Math.max(0, this.callPulseTimer - dt);

    // Pulse gold ring for controlled bot & neon green ring for pass target
    const tNow = performance.now() * 0.008;
    if (this.callPulseTimer > 0) {
      this.ringMesh.material.color.setHex(0x38bdf8);
      this.ringMesh.scale.setScalar(1.2 + Math.sin(tNow * 3) * 0.25);
    } else if (this.isHuman) {
      this.ringMesh.scale.setScalar(1.12 + Math.sin(tNow) * 0.09);
    }
    if (this.isPassTarget && this.hudVisible) {
      const p = 1.0 + Math.sin(tNow * 1.8) * 0.14;
      this.passTargetMesh.scale.setScalar(p);
      this.passTargetSprite.position.y = 2.88 + Math.sin(tNow * 1.8) * 0.1;
    }

    // Special Move Aura Ring
    if (this.specialTimer > 0) {
      this.auraMesh.material.opacity = 0.58 + Math.sin(tNow * 1.6) * 0.26;
      this.auraMesh.scale.setScalar(1.05 + Math.sin(tNow * 1.8) * 0.16);
      this.auraMesh.rotation.z += dt * 4.5;
    } else {
      this.auraMesh.material.opacity = 0;
    }

    this.shockSprite.visible = this.shockTimer > 0;

    // Spin & yaw handling
    const spinOffset = (this.comboTimer > 0 && this.comboType === "behindBack")
      ? (1 - this.comboTimer / this.comboDuration) * Math.PI * 2 * this.dribbleHand
      : (this.pivotTimer > 0 ? Math.sin((this.pivotTimer / 0.24) * Math.PI) * 0.65 * this.pivotSign : 0);

    if (this.shockTimer > 0) {
      const lookYaw = Math.atan2(this.shockLookAt.x - this.pos.x, this.shockLookAt.z - this.pos.z);
      this.group.rotation.y = lookYaw;
    } else {
      this.group.rotation.y = this.yaw + spinOffset;
    }

    const shadowScale = Math.max(0.45, 1.0 - this.y * 0.16);
    this.shadowMesh.scale.setScalar(shadowScale);
    this.shadowMesh.position.y = 0.012 - this.y;
    this.ringMesh.position.y = 0.02 - this.y;
    if (this.holderHalo) {
      this.holderHalo.position.y = 0.035 - this.y;
    }
    this.passTargetMesh.position.y = 0.026 - this.y;
    this.auraMesh.position.y = 0.03 - this.y;

    if (!this.hips) return;

    const speed = Math.hypot(this.vel.x, this.vel.z);
    const moveRatio = Math.min(1, speed / 9.2);

    // 1. SHOCKED POSE during slow-mo shot/dunk!
    if (this.shockTimer > 0) {
      this.hips.position.y = this.baseHipsY - 0.12;
      this.torso.rotation.set(-0.22, 0, Math.sin(tNow * 3) * 0.06);
      this.head.rotation.set(-0.22, 0, 0);
      this.leftArm.rotation.set(-2.35, 0, 0.35);
      this.rightArm.rotation.set(-2.35, 0, -0.35);
      if (this.leftElbow) this.leftElbow.rotation.set(-1.35, 0, 0);
      if (this.rightElbow) this.rightElbow.rotation.set(-1.35, 0, 0);
      this.leftLeg.rotation.set(-0.35, 0, 0.22);
      this.rightLeg.rotation.set(-0.35, 0, -0.22);
      if (this.leftKnee) this.leftKnee.rotation.set(0.68, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.68, 0, 0);
      return;
    }

    // 2. ANKLE-BREAKER TRIP / STUMBLE POSE (Item 22!)
    if (this.slipTimer > 0) {
      const p = Math.min(1, this.slipTimer / 0.85);
      this.hips.position.y = this.baseHipsY - 0.34 * p;
      this.torso.rotation.set(-0.55 * p, 0, 0.65 * this.slipDir * p);
      this.head.rotation.set(0.28 * p, 0, -0.3 * this.slipDir * p);
      this.leftArm.rotation.set(-1.85, 0, 0.95);
      this.rightArm.rotation.set(-1.45, 0, -0.95);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.3, 0, 0);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.3, 0, 0);
      this.leftLeg.rotation.set(-0.92 * p, 0, 0.42);
      this.rightLeg.rotation.set(0.55 * p, 0, -0.42);
      if (this.leftKnee) this.leftKnee.rotation.set(0.45, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.95, 0, 0);
      return;
    }

    // 3. OVERHEAD TOMAHAWK / TWO-HAND DUNK WINDUP & SLAM!
    if (isDunking) {
      const windup = Math.sin(Math.min(1, dunkProgress) * Math.PI);
      this.hips.position.y = this.baseHipsY + 0.08;
      this.torso.rotation.set(-0.36 * windup + 0.28 * dunkProgress, 0, 0);
      this.head.rotation.set(0.14, 0, 0);
      const armRot = -Math.PI * (0.98 - dunkProgress * 0.48);
      this.rightArm.rotation.set(armRot, 0, -0.22);
      this.leftArm.rotation.set(armRot * 0.85, 0, 0.28);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.45 * (1 - dunkProgress), 0, 0);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.55 * (1 - dunkProgress), 0, 0);
      // Tucked high knees in flight!
      this.leftLeg.rotation.set(-0.85 * windup, 0, 0.16);
      this.rightLeg.rotation.set(-0.62 * windup, 0, -0.16);
      if (this.leftKnee) this.leftKnee.rotation.set(1.25 * windup, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(1.10 * windup, 0, 0);
      if (this.scarf) this.scarf.rotation.x = 0.65;
      return;
    }

    // 4. JUMP-SHOT COIL & HIGH RELEASE FOLLOW-THROUGH!
    if (isChargingShot || (this.animMode === "shoot" && this.actionTimer > 0)) {
      const coiled = isChargingShot;
      this.hips.position.y = this.baseHipsY + (coiled ? -0.18 : 0.06);
      this.torso.rotation.set(coiled ? 0.18 : -0.12, 0, 0);
      this.head.rotation.set(-0.18, 0, 0);
      if (coiled) {
        this.rightArm.rotation.set(-1.95, 0, -0.14);
        if (this.rightElbow) this.rightElbow.rotation.set(-1.35, 0, 0);
        this.leftArm.rotation.set(-1.82, 0, 0.28);
        if (this.leftElbow) this.leftElbow.rotation.set(-1.15, 0, 0);
        this.leftLeg.rotation.set(-0.48, 0, 0.12);
        this.rightLeg.rotation.set(-0.48, 0, -0.12);
        if (this.leftKnee) this.leftKnee.rotation.set(0.95, 0, 0);
        if (this.rightKnee) this.rightKnee.rotation.set(0.95, 0, 0);
      } else {
        // High goose-neck follow-through!
        this.rightArm.rotation.set(-2.65, 0, -0.08);
        if (this.rightElbow) this.rightElbow.rotation.set(-0.15, 0, 0);
        this.leftArm.rotation.set(-1.95, 0, 0.24);
        if (this.leftElbow) this.leftElbow.rotation.set(-0.55, 0, 0);
        this.leftLeg.rotation.set(0.12, 0, 0.08);
        this.rightLeg.rotation.set(0.12, 0, -0.08);
        if (this.leftKnee) this.leftKnee.rotation.set(0.18, 0, 0);
        if (this.rightKnee) this.rightKnee.rotation.set(0.18, 0, 0);
      }
      return;
    }

    // 5. CHEST PASS PUSH!
    if (this.animMode === "pass" && this.actionTimer > 0) {
      this.hips.position.y = this.baseHipsY - 0.1;
      this.torso.rotation.set(0.24, 0, 0);
      this.rightArm.rotation.set(-1.42, 0, -0.18);
      this.leftArm.rotation.set(-1.42, 0, 0.18);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.12, 0, 0);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.12, 0, 0);
      this.leftLeg.rotation.set(-0.35, 0, 0.12);
      this.rightLeg.rotation.set(0.32, 0, -0.12);
      if (this.leftKnee) this.leftKnee.rotation.set(0.55, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.45, 0, 0);
      return;
    }

    // 6. CELEBRATION JUMP (Score / Win Cutscene!)
    if (this.animMode === "celebrate" && this.actionTimer > 0) {
      const hop = Math.abs(Math.sin(tNow * 2.2 + this.index)) * 0.42;
      this.hips.position.y = this.baseHipsY + hop;
      this.torso.rotation.set(-0.12, 0, Math.sin(tNow * 2 + this.index) * 0.12);
      this.rightArm.rotation.set(-2.75, 0, -0.35 + Math.sin(tNow * 3 + this.index) * 0.28);
      this.leftArm.rotation.set(-2.75, 0, 0.35 - Math.sin(tNow * 3 + this.index) * 0.28);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.25, 0, 0);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.25, 0, 0);
      this.leftLeg.rotation.set(-0.28 * hop, 0, 0.18);
      this.rightLeg.rotation.set(-0.28 * hop, 0, -0.18);
      if (this.leftKnee) this.leftKnee.rotation.set(0.55 * hop, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.55 * hop, 0, 0);
      return;
    }

    // 7. BLOCK JUMP!
    if (this.animMode === "block" && this.actionTimer > 0) {
      this.hips.position.y = this.baseHipsY + 0.06;
      this.torso.rotation.set(-0.1, 0, 0);
      this.rightArm.rotation.set(-2.95, 0, -0.18);
      this.leftArm.rotation.set(-2.85, 0, 0.18);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.1, 0, 0);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.1, 0, 0);
      this.leftLeg.rotation.set(0.18, 0, 0.12);
      this.rightLeg.rotation.set(0.18, 0, -0.12);
      if (this.leftKnee) this.leftKnee.rotation.set(0.32, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.32, 0, 0);
      return;
    }

    // 8. VELOCITY-MATCHED BASKETBALL LOCOMOTION (Idle Bounce / Walk / Hustle Jog / Full Sprint / Defensive Slide / Dribble Crouch!)
    const strideLen = 1.15 + Math.min(1.1, speed * 0.08);
    if (speed > 0.35) this.stridePhase += (speed * dt / strideLen) * Math.PI;
    else this.stridePhase += dt * 2.2;
    if (hasBall) this.dribblePhase += dt * (8.5 + speed * 0.7);

    const crouchDrop = this.isDefending ? 0.19 : (hasBall ? 0.14 : (0.04 + moveRatio * 0.06));
    const strideBounce = speed > 0.35 ? Math.abs(Math.sin(this.stridePhase)) * 0.095 * moveRatio : Math.sin(this.stridePhase) * 0.025;
    this.hips.position.y = this.baseHipsY - crouchDrop + strideBounce;

    // Articulated leg stride with real knee flexion!
    if (this.pivotTimer > 0) {
      // Planted foot + snappy twist pivot!
      this.leftLeg.rotation.set(-0.48 * this.pivotSign, 0, 0.24);
      this.rightLeg.rotation.set(0.42 * this.pivotSign, 0, -0.24);
      if (this.leftKnee) this.leftKnee.rotation.set(0.82, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.75, 0, 0);
    } else if (this.comboTimer > 0 && this.comboType === "betweenLegs") {
      // Wide scissor stride for between-the-legs dribble!
      this.leftLeg.rotation.set(-0.78, 0, 0.26);
      this.rightLeg.rotation.set(0.62, 0, -0.26);
      if (this.leftKnee) this.leftKnee.rotation.set(0.95, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.65, 0, 0);
    } else if (this.isDefending && !hasBall) {
      // Wide low bent-knee Defensive Slide Stance!
      const shuffle = Math.sin(this.stridePhase) * 0.24 * Math.max(0.3, moveRatio);
      this.leftLeg.rotation.set(-0.45 + shuffle, 0, 0.34);
      this.rightLeg.rotation.set(-0.45 - shuffle, 0, -0.34);
      if (this.leftKnee) this.leftKnee.rotation.set(0.92, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(0.92, 0, 0);
    } else if (speed > 0.4) {
      // Athletic basketball walk / hustle jog / full sprint with high knee drive!
      const swingAmp = 0.35 + moveRatio * 0.65;
      const lHip = Math.sin(this.stridePhase) * swingAmp - (hasBall ? 0.22 : 0.08);
      const rHip = Math.sin(this.stridePhase + Math.PI) * swingAmp - (hasBall ? 0.22 : 0.08);
      const lKneeBend = Math.max(0.28, (hasBall ? 0.52 : 0.25) + Math.max(0, -Math.cos(this.stridePhase)) * (0.65 + moveRatio * 0.55));
      const rKneeBend = Math.max(0.28, (hasBall ? 0.52 : 0.25) + Math.max(0, Math.cos(this.stridePhase)) * (0.65 + moveRatio * 0.55));
      this.leftLeg.rotation.set(lHip, 0, 0.10);
      this.rightLeg.rotation.set(rHip, 0, -0.10);
      if (this.leftKnee) this.leftKnee.rotation.set(lKneeBend, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(rKneeBend, 0, 0);
    } else {
      // Athletic triple-threat / ready stance (never stiff straight sticks!)
      const bend = hasBall ? 0.62 : 0.36;
      this.leftLeg.rotation.set(-bend * 0.55, 0, 0.16);
      this.rightLeg.rotation.set(-bend * 0.45, 0, -0.16);
      if (this.leftKnee) this.leftKnee.rotation.set(bend, 0, 0);
      if (this.rightKnee) this.rightKnee.rotation.set(bend * 0.92, 0, 0);
    }

    // Torso crouch & lean
    const leanX = (this.isDefending ? 0.28 : (hasBall ? 0.24 : 0.10)) + moveRatio * 0.24 + (this.comboTimer > 0 ? 0.14 : 0);
    const swayZ = (this.comboType === "crossover" && this.comboTimer > 0)
      ? Math.sin((1 - this.comboTimer / this.comboDuration) * Math.PI) * 0.38 * this.dribbleHand
      : (this.pivotTimer > 0 ? 0.22 * this.pivotSign : 0);
    this.torso.rotation.set(leanX, 0, swayZ);
    this.head.rotation.set(-leanX * 0.52, 0, -swayZ * 0.4);

    // Articulated arms with real elbow bend!
    if (hasBall) {
      const pump = Math.sin(this.dribblePhase) * 0.36;
      if (this.dribbleHand >= 0) {
        this.rightArm.rotation.set(-0.55 + pump, 0, -0.26);
        if (this.rightElbow) this.rightElbow.rotation.set(-0.75 - pump * 0.55, 0, 0);
        // Off-arm extended out protecting the ball!
        this.leftArm.rotation.set(-0.52, 0, 0.68);
        if (this.leftElbow) this.leftElbow.rotation.set(-1.05, 0, 0);
      } else {
        this.leftArm.rotation.set(-0.55 + pump, 0, 0.26);
        if (this.leftElbow) this.leftElbow.rotation.set(-0.75 - pump * 0.55, 0, 0);
        this.rightArm.rotation.set(-0.52, 0, -0.68);
        if (this.rightElbow) this.rightElbow.rotation.set(-1.05, 0, 0);
      }
    } else if (this.animMode === "steal" && this.actionTimer > 0) {
      this.rightArm.rotation.set(-1.45, 0, -0.18);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.22, 0, 0);
      this.leftArm.rotation.set(0.3, 0, 0.35);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.8, 0, 0);
    } else if (this.isDefending) {
      // Arms spread wide actively contesting passing & shooting lanes!
      const wave = Math.sin(this.stridePhase) * 0.16;
      this.leftArm.rotation.set(-0.65 + wave, 0, 1.05);
      this.rightArm.rotation.set(-0.65 - wave, 0, -1.05);
      if (this.leftElbow) this.leftElbow.rotation.set(-0.72, 0, 0);
      if (this.rightElbow) this.rightElbow.rotation.set(-0.72, 0, 0);
    } else {
      // Athletic pumping sprint arms with 90-degree bent elbows!
      const armSwing = Math.sin(this.stridePhase) * (0.28 + moveRatio * 0.72);
      this.leftArm.rotation.set(-armSwing - 0.18, 0, 0.16);
      this.rightArm.rotation.set(armSwing - 0.18, 0, -0.16);
      const elbowFlex = -0.65 - moveRatio * 0.65;
      if (this.leftElbow) this.leftElbow.rotation.set(elbowFlex, 0, 0);
      if (this.rightElbow) this.rightElbow.rotation.set(elbowFlex, 0, 0);
    }

    // Dynamic scarf flutter trailing with velocity!
    if (this.scarf) {
      this.scarf.rotation.x = 0.08 + moveRatio * 0.52 + Math.sin(this.stridePhase * 1.5) * 0.1;
      this.scarf.rotation.z = Math.cos(this.stridePhase) * 0.14 * moveRatio;
    }
  }
}
