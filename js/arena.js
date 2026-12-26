import * as THREE from "../vendor/three.module.js";

export const COURT = {
  W: 28,
  D: 15,
  HALF_W: 14,
  HALF_D: 7.5,
  RIM_Y: 3.05,
  RIM_R: 0.255,
  HOOP_X: 12.65,        // Right hoop at +12.65, Left hoop at -12.65
  BACKBOARD_X: 13.02,   // Glass backboard face at ±13.02
  THREE_PT_R: 6.75,
};

function makeHardwoodTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext("2d");

  // Warm stylized pro hardwood planks
  ctx.fillStyle = "#d69b56";
  ctx.fillRect(0, 0, c.width, c.height);

  const plankH = 24;
  const tones = ["#d99e58", "#d2944d", "#dfa662", "#cb8b45", "#e2ad6b", "#cf914b"];
  for (let row = 0; row < Math.ceil(c.height / plankH); row++) {
    let x = -((row * 97) % 180);
    while (x < c.width) {
      const w = 130 + ((row * 37 + x * 13) % 110);
      ctx.fillStyle = tones[(row * 5 + Math.floor(x / 80)) % tones.length];
      ctx.fillRect(x, row * plankH, w - 1, plankH - 1);
      // Subtle wood grain line
      ctx.fillStyle = "rgba(95, 52, 16, 0.08)";
      ctx.fillRect(x, row * plankH + plankH * 0.45, w - 1, 2);
      x += w;
    }
    ctx.fillStyle = "rgba(85, 45, 14, 0.14)";
    ctx.fillRect(0, row * plankH, c.width, 1);
  }

  // Coordinate mapping: world X in [-14, 14] -> px [64, 1984], world Z in [-7.5, 7.5] -> py [48, 976]
  const padX = 64, padY = 48;
  const cw = c.width - padX * 2;
  const ch = c.height - padY * 2;
  const wx = (x) => padX + ((x + COURT.HALF_W) / COURT.W) * cw;
  const wz = (z) => padY + ((z + COURT.HALF_D) / COURT.D) * ch;
  const sx = cw / COURT.W;
  const sz = ch / COURT.D;

  // Outer dark apron border
  ctx.fillStyle = "#162038";
  ctx.fillRect(0, 0, c.width, padY);
  ctx.fillRect(0, c.height - padY, c.width, padY);
  ctx.fillRect(0, 0, padX, c.height);
  ctx.fillRect(c.width - padX, 0, padX, c.height);

  // Subtle colored paint keys (Blue left home paint, Orange right paint)
  // Left key: X from -14 to -8.2, Z from -2.45 to +2.45
  ctx.fillStyle = "rgba(28, 126, 240, 0.82)";
  ctx.fillRect(wx(-14), wz(-2.45), 5.8 * sx, 4.9 * sz);
  // Right key: X from +8.2 to +14, Z from -2.45 to +2.45
  ctx.fillStyle = "rgba(242, 98, 34, 0.82)";
  ctx.fillRect(wx(8.2), wz(-2.45), 5.8 * sx, 4.9 * sz);

  // Center court stylized circle & BASKETBOTS emblem
  const cx = wx(0), cy = wz(0);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 2.25 * sx, 0, Math.PI * 2);
  ctx.fillStyle = "#131c33";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  // Inner accent ring
  ctx.beginPath();
  ctx.arc(cx, cy, 1.85 * sx, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#38bdf8";
  ctx.stroke();

  // Stylized stickman head emblem at center court!
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 54, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#0a0d14";
  ctx.stroke();
  // Eye slit
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy - 8);
  ctx.lineTo(cx + 26, cy - 8);
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0a0d14";
  ctx.stroke();
  // Scarf accent under emblem
  ctx.beginPath();
  ctx.roundRect(cx - 38, cy + 38, 76, 20, 10);
  ctx.fillStyle = "#2294ff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#0a0d14";
  ctx.stroke();
  ctx.restore();

  // Crisp white court lines
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;

  // Perimeter
  ctx.strokeRect(wx(-14), wz(-7.5), COURT.W * sx, COURT.D * sz);
  // Half-court line
  ctx.beginPath();
  ctx.moveTo(wx(0), wz(-7.5));
  ctx.lineTo(wx(0), wz(7.5));
  ctx.stroke();

  // Paint outlines + Free throw circles + Restricted arcs + 3-Point Arcs
  for (const dir of [-1, 1]) {
    const baseX = dir * 14;
    const ftX = dir * 8.2;
    const hoopX = dir * COURT.HOOP_X;

    // Key outline
    const leftEdge = Math.min(baseX, ftX);
    ctx.strokeRect(wx(leftEdge), wz(-2.45), 5.8 * sx, 4.9 * sz);

    // Free-throw circle
    ctx.beginPath();
    ctx.arc(wx(ftX), wz(0), 1.8 * sx, 0, Math.PI * 2);
    ctx.stroke();

    // Restricted area arc
    ctx.beginPath();
    if (dir === -1) {
      ctx.arc(wx(hoopX), wz(0), 1.25 * sx, -Math.PI * 0.5, Math.PI * 0.5);
    } else {
      ctx.arc(wx(hoopX), wz(0), 1.25 * sx, Math.PI * 0.5, Math.PI * 1.5);
    }
    ctx.stroke();

    // 3-Point Arc
    ctx.beginPath();
    const cornerZ = 6.2;
    const arcHalf = Math.asin(Math.min(0.99, cornerZ / COURT.THREE_PT_R));
    if (dir === -1) {
      const cornerEndX = hoopX + Math.cos(arcHalf) * COURT.THREE_PT_R;
      ctx.moveTo(wx(-14), wz(-cornerZ));
      ctx.lineTo(wx(cornerEndX), wz(-cornerZ));
      ctx.arc(wx(hoopX), wz(0), COURT.THREE_PT_R * sx, -arcHalf, arcHalf);
      ctx.lineTo(wx(-14), wz(cornerZ));
    } else {
      const cornerEndX = hoopX - Math.cos(arcHalf) * COURT.THREE_PT_R;
      ctx.moveTo(wx(14), wz(-cornerZ));
      ctx.lineTo(wx(cornerEndX), wz(-cornerZ));
      ctx.arc(wx(hoopX), wz(0), COURT.THREE_PT_R * sx, Math.PI + arcHalf, Math.PI - arcHalf, true);
      ctx.lineTo(wx(14), wz(cornerZ));
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRibbonTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, c.width, 0);
  grad.addColorStop(0, "#0b1936");
  grad.addColorStop(0.25, "#153a8a");
  grad.addColorStop(0.5, "#0b1936");
  grad.addColorStop(0.75, "#9c350d");
  grad.addColorStop(1, "#0b1936");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(0, 0, c.width, 6);
  ctx.fillStyle = "#fb923c";
  ctx.fillRect(0, c.height - 6, c.width, 6);

  ctx.font = "900 38px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f8fafc";
  ctx.fillText("★  A WORLD OF BASKETBOTS   •   5v5 ARENA   •   GAME SCIENTISTS  ★", 36, c.height / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Create an animated vertex-mesh net attached beneath each rim
function createDynamicNet(rimWorldPos) {
  const segsR = 14;
  const segsH = 7;
  const height = 0.44;
  const topR = COURT.RIM_R - 0.015;
  const botR = 0.145;

  const geo = new THREE.CylinderGeometry(topR, botR, height, segsR, segsH, true);
  // Shift so top of cylinder is at y = 0, extending downward to -height
  geo.translate(0, -height * 0.5, 0);

  const basePositions = new Float32Array(geo.attributes.position.array);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    wireframe: true,
    transparent: true,
    opacity: 0.92,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(rimWorldPos);

  return {
    mesh,
    basePositions,
    swishTimer: 0,
    swishDir: new THREE.Vector2(0, 0),
    triggerSwish(vx = 0, vz = 0) {
      this.swishTimer = 0.72;
      const len = Math.hypot(vx, vz);
      if (len > 0.01) {
        this.swishDir.set(vx / len, vz / len);
      } else {
        this.swishDir.set(0, 0);
      }
    },
    update(dt) {
      if (this.swishTimer <= 0) return;
      this.swishTimer = Math.max(0, this.swishTimer - dt);
      const t = 0.72 - this.swishTimer;
      const amp = (this.swishTimer / 0.72);
      const pos = this.mesh.geometry.attributes.position;
      const arr = pos.array;
      const base = this.basePositions;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        // Normalized depth down net (0 at rim, 1 at bottom)
        const d = Math.min(1, Math.max(0, -by / height));
        const wave = Math.sin(t * 24 - d * 5.2) * amp * d;
        const flare = 1 + wave * 0.34;
        arr[i * 3] = bx * flare + this.swishDir.x * wave * 0.09;
        arr[i * 3 + 1] = by + Math.abs(wave) * 0.055;
        arr[i * 3 + 2] = bz * flare + this.swishDir.y * wave * 0.09;
      }
      pos.needsUpdate = true;
    },
  };
}

export function buildArena(scene, gltfLoader) {
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  // 1. Lighting: High-contrast warm key + cool stadium fill + crisp hemisphere
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x26324d, 0.92);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
  keyLight.position.set(8, 22, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 55;
  keyLight.shadow.camera.left = -18;
  keyLight.shadow.camera.right = 18;
  keyLight.shadow.camera.top = 13;
  keyLight.shadow.camera.bottom = -13;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLightBlue = new THREE.DirectionalLight(0x52b6ff, 0.65);
  rimLightBlue.position.set(-16, 12, -10);
  scene.add(rimLightBlue);

  const rimLightWarm = new THREE.DirectionalLight(0xff9b54, 0.55);
  rimLightWarm.position.set(16, 11, -10);
  scene.add(rimLightWarm);

  // 2. Hardwood Court Floor
  const courtTex = makeHardwoodTexture();
  const courtGeo = new THREE.PlaneGeometry(COURT.W + 2.2, COURT.D + 1.6);
  const courtMat = new THREE.MeshStandardMaterial({
    map: courtTex,
    roughness: 0.32,
    metalness: 0.05,
  });
  const courtMesh = new THREE.Mesh(courtGeo, courtMat);
  courtMesh.rotation.x = -Math.PI / 2;
  courtMesh.receiveShadow = true;
  arenaGroup.add(courtMesh);

  // Outer arena dark floor
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 56),
    new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.85, metalness: 0.1 })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.03;
  arenaGroup.add(outerFloor);

  // 3. Glowing LED Ribbon Boards around perimeter
  const ribbonTex = makeRibbonTexture();
  const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
  const backRibbon = new THREE.Mesh(new THREE.PlaneGeometry(34, 1.05), ribbonMat);
  backRibbon.position.set(0, 0.65, -9.8);
  arenaGroup.add(backRibbon);

  const leftRibbon = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.05), ribbonMat);
  leftRibbon.position.set(-17.4, 0.65, 0);
  leftRibbon.rotation.y = Math.PI / 2;
  arenaGroup.add(leftRibbon);

  const rightRibbon = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.05), ribbonMat);
  rightRibbon.position.set(17.4, 0.65, 0);
  rightRibbon.rotation.y = -Math.PI / 2;
  arenaGroup.add(rightRibbon);

  // 4. Stylized Stadium Seating Tiers + Instanced Cheering Crowd
  const tierMat = new THREE.MeshStandardMaterial({ color: 0x131b31, roughness: 0.78 });
  for (let t = 0; t < 4; t++) {
    const z = -11.4 - t * 1.9;
    const y = 1.2 + t * 1.25;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(38 + t * 2, 1.15, 1.8), tierMat);
    tier.position.set(0, y, z);
    arenaGroup.add(tier);
  }
  // Side tiers (left & right behind hoops)
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.15, 23 + t * 2), tierMat);
      tier.position.set(side * (19.0 + t * 1.9), 1.2 + t * 1.25, -1);
      arenaGroup.add(tier);
    }
  }

  // 4b. 3D Cel-Shaded Stickman Spectators (instanced heads, torsos, colored scarves & raised arms!)
  const crowdGroup = new THREE.Group();
  arenaGroup.add(crowdGroup);

  const crowdEntries = [];
  const scarfPalette = [0x1d9bf0, 0x06b6d4, 0xf97316, 0xef4444, 0xeab308, 0x10b981, 0xa855f7, 0xf43f5e, 0x3b82f6];
  // Back bleachers (4 tiers)
  for (let t = 0; t < 4; t++) {
    const z = -11.15 - t * 1.9;
    const y = 1.80 + t * 1.25;
    for (let x = -17.0; x <= 17.0; x += 1.25) {
      if ((Math.abs(Math.round(x * 7 + t * 13)) % 5) === 0) continue;
      crowdEntries.push({
        x: x + (t % 2) * 0.42,
        y,
        z,
        rotY: 0,
        color: scarfPalette[(Math.abs(Math.round(x * 3)) + t * 2) % scarfPalette.length],
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  // Courtside front-row stickman fans along sideline!
  for (let x = -14.5; x <= 14.5; x += 1.65) {
    if (Math.abs(x) < 1.2) continue;
    crowdEntries.push({
      x,
      y: 0.45,
      z: -9.1,
      rotY: 0,
      color: scarfPalette[Math.abs(Math.round(x * 5)) % scarfPalette.length],
      phase: Math.random() * Math.PI * 2,
    });
  }

  const N_CROWD = crowdEntries.length;
  const headInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.21, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    N_CROWD
  );
  const headOutlineInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.BackSide }),
    N_CROWD
  );
  const bodyInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.56, 8),
    new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.3 }),
    N_CROWD
  );
  const scarfInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.16, 0.065, 6, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    N_CROWD
  );
  const leftArmInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.46, 6),
    new THREE.MeshBasicMaterial({ color: 0x0b0e14 }),
    N_CROWD
  );
  const rightArmInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.46, 6),
    new THREE.MeshBasicMaterial({ color: 0x0b0e14 }),
    N_CROWD
  );

  const cDummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  crowdEntries.forEach((e, i) => {
    cColor.setHex(e.color);
    scarfInst.setColorAt(i, cColor);
  });
  if (scarfInst.instanceColor) scarfInst.instanceColor.needsUpdate = true;

  crowdGroup.add(headInst, headOutlineInst, bodyInst, scarfInst, leftArmInst, rightArmInst);

  let crowdState = "idle"; // "idle" | "gasp" | "cheer"
  let crowdCheerBoost = 0;
  let crowdRise = 0; // 0 seated/normal -> 1 standing & gasping in unison!

  function updateCrowdInstances(time) {
    const targetRise = crowdState === "gasp" ? 1.0 : (crowdCheerBoost > 0 ? 0.95 : 0.0);
    crowdRise += (targetRise - crowdRise) * 0.16;

    for (let i = 0; i < N_CROWD; i++) {
      const e = crowdEntries[i];
      const hop = crowdCheerBoost > 0
        ? Math.abs(Math.sin(time * 13 + e.phase)) * 0.34 * Math.min(1, crowdCheerBoost)
        : (crowdState === "gasp" ? 0.36 : Math.sin(time * 2.6 + e.phase) * 0.04);
      const leanZ = crowdState === "gasp" ? 0.24 : 0;
      const baseY = e.y + crowdRise * 0.24 + hop;

      // Torso
      cDummy.position.set(e.x, baseY, e.z + leanZ);
      cDummy.rotation.set(crowdState === "gasp" ? 0.22 : 0, e.rotY, 0);
      cDummy.scale.set(1, 1, 1);
      cDummy.updateMatrix();
      bodyInst.setMatrixAt(i, cDummy.matrix);

      // Head + bold cel outline
      cDummy.position.set(e.x, baseY + 0.46, e.z + leanZ + (crowdState === "gasp" ? 0.08 : 0));
      cDummy.rotation.set(0, 0, 0);
      cDummy.updateMatrix();
      headInst.setMatrixAt(i, cDummy.matrix);
      headOutlineInst.setMatrixAt(i, cDummy.matrix);

      // Vibrant scarf collar
      cDummy.position.set(e.x, baseY + 0.24, e.z + leanZ);
      cDummy.rotation.set(Math.PI / 2, 0, 0);
      cDummy.updateMatrix();
      scarfInst.setMatrixAt(i, cDummy.matrix);

      // Arms (throw straight up in unison during gasp or cheer!)
      const armUp = crowdState === "gasp"
        ? 2.75
        : (crowdCheerBoost > 0 ? 2.5 + Math.sin(time * 18 + e.phase) * 0.45 : 0.35 + Math.sin(time * 2.5 + e.phase) * 0.15);
      const armY = baseY + 0.16 + (armUp > 1.5 ? 0.18 : 0);

      cDummy.position.set(e.x - 0.22, armY, e.z + leanZ);
      cDummy.rotation.set(0, 0, armUp);
      cDummy.updateMatrix();
      leftArmInst.setMatrixAt(i, cDummy.matrix);

      cDummy.position.set(e.x + 0.22, armY, e.z + leanZ);
      cDummy.rotation.set(0, 0, -armUp);
      cDummy.updateMatrix();
      rightArmInst.setMatrixAt(i, cDummy.matrix);
    }
    headInst.instanceMatrix.needsUpdate = true;
    headOutlineInst.instanceMatrix.needsUpdate = true;
    bodyInst.instanceMatrix.needsUpdate = true;
    scarfInst.instanceMatrix.needsUpdate = true;
    leftArmInst.instanceMatrix.needsUpdate = true;
    rightArmInst.instanceMatrix.needsUpdate = true;
  }
  updateCrowdInstances(0);

  // 4c. Live 4-Sided Suspended 3D Arena Jumbotron (scores, player close-up portrait & replay flashes!)
  const jumboCanvas = document.createElement("canvas");
  jumboCanvas.width = 512;
  jumboCanvas.height = 256;
  const jctx = jumboCanvas.getContext("2d");
  const jumboTex = new THREE.CanvasTexture(jumboCanvas);
  jumboTex.colorSpace = THREE.SRGBColorSpace;

  const jumboState = {
    blue: 0,
    orange: 0,
    clock: "2:00",
    banner: "5V5 LIVE",
    bannerColor: "#38bdf8",
    bannerTimer: 0,
    replayFlash: 0,
    featured: { name: "BLUE BOLT", scarfCss: "#1d9bf0", headStyle: "classic", team: "blue" },
  };

  function renderJumbotron() {
    const w = 512, h = 256;
    // Deep stadium LED screen background
    const bg = jctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b142c");
    bg.addColorStop(1, "#050914");
    jctx.fillStyle = bg;
    jctx.fillRect(0, 0, w, h);

    // Subtle scanlines
    jctx.fillStyle = "rgba(56, 189, 248, 0.05)";
    for (let y = 0; y < h; y += 6) jctx.fillRect(0, y, w, 2);

    // Glowing neon border
    jctx.strokeStyle = jumboState.bannerTimer > 0 ? jumboState.bannerColor : "#38bdf8";
    jctx.lineWidth = 8;
    jctx.strokeRect(6, 6, w - 12, h - 12);

    // Top Header Bar
    jctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    jctx.fillRect(10, 10, w - 20, 40);
    jctx.fillStyle = "#facc15";
    jctx.font = "900 20px Impact, sans-serif";
    jctx.textAlign = "left";
    jctx.fillText("BASKETBOTS ARENA", 24, 37);
    jctx.fillStyle = "#e2e8f0";
    jctx.font = "900 22px monospace";
    jctx.textAlign = "right";
    jctx.fillText(jumboState.clock, w - 24, 38);

    // Left Box: LIVE SCOREBOARD
    jctx.fillStyle = "rgba(29, 155, 240, 0.22)";
    jctx.fillRect(20, 62, 132, 94);
    jctx.fillStyle = "#38bdf8";
    jctx.font = "900 18px sans-serif";
    jctx.textAlign = "center";
    jctx.fillText("BLUE", 86, 86);
    jctx.fillStyle = "#ffffff";
    jctx.font = "900 54px Impact, sans-serif";
    jctx.fillText(String(jumboState.blue), 86, 142);

    jctx.fillStyle = "rgba(249, 115, 22, 0.22)";
    jctx.fillRect(162, 62, 132, 94);
    jctx.fillStyle = "#fb923c";
    jctx.font = "900 18px sans-serif";
    jctx.fillText("ORANGE", 228, 86);
    jctx.fillStyle = "#ffffff";
    jctx.font = "900 54px Impact, sans-serif";
    jctx.fillText(String(jumboState.orange), 228, 142);

    // Right Box: PLAYER CLOSE-UP PORTRAIT (stickman head + scarf + accessory!)
    const px = 310, py = 62, pw = 182, ph = 114;
    jctx.fillStyle = "#111b36";
    jctx.fillRect(px, py, pw, ph);
    jctx.strokeStyle = jumboState.featured.scarfCss || "#38bdf8";
    jctx.lineWidth = 4;
    jctx.strokeRect(px, py, pw, ph);

    // Draw stylized cel-shaded stickman close-up inside portrait
    const cx = px + pw * 0.5;
    const cy = py + 54;
    // Shoulders
    jctx.fillStyle = "#0b0e14";
    jctx.beginPath();
    jctx.arc(cx, py + ph + 10, 44, Math.PI, 0);
    jctx.fill();
    // Vibrant scarf wrap
    jctx.fillStyle = jumboState.featured.scarfCss || "#1d9bf0";
    jctx.fillRect(cx - 32, cy + 20, 64, 18);
    jctx.fillRect(cx + 12, cy + 32, 16, 22);
    // White spherical head + bold outline
    jctx.beginPath();
    jctx.arc(cx, cy, 26, 0, Math.PI * 2);
    jctx.fillStyle = "#f8fafc";
    jctx.fill();
    jctx.lineWidth = 5;
    jctx.strokeStyle = "#090d16";
    jctx.stroke();

    // Head style details
    const hs = jumboState.featured.headStyle || "classic";
    if (hs === "visor") {
      jctx.fillStyle = "#090d16";
      jctx.fillRect(cx - 20, cy - 8, 40, 13);
      jctx.fillStyle = "#38bdf8";
      jctx.fillRect(cx - 17, cy - 5, 34, 7);
    } else if (hs === "headband") {
      jctx.fillStyle = jumboState.featured.scarfCss || "#1d9bf0";
      jctx.fillRect(cx - 24, cy - 18, 48, 9);
      jctx.fillStyle = "#090d16";
      jctx.fillRect(cx - 12, cy - 1, 24, 4);
    } else if (hs === "stars") {
      jctx.fillStyle = "#facc15";
      jctx.font = "900 18px sans-serif";
      jctx.fillText("★ ★", cx, cy + 6);
    } else {
      jctx.fillStyle = "#090d16";
      jctx.fillRect(cx - 13, cy - 2, 26, 5);
    }

    // Player Name plate
    jctx.fillStyle = "rgba(9, 13, 22, 0.85)";
    jctx.fillRect(px + 2, py + ph - 22, pw - 4, 20);
    jctx.fillStyle = "#ffffff";
    jctx.font = "900 13px sans-serif";
    jctx.fillText(jumboState.featured.name || "BLUE BOLT", cx, py + ph - 7);

    // Bottom Hype / Replay Banner
    jctx.fillStyle = jumboState.bannerTimer > 0 ? jumboState.bannerColor : "#1e293b";
    jctx.fillRect(20, 186, w - 40, 52);
    jctx.fillStyle = jumboState.bannerTimer > 0 ? "#090d16" : "#38bdf8";
    jctx.font = "900 28px Impact, sans-serif";
    jctx.textAlign = "center";
    jctx.fillText(jumboState.banner, w * 0.5, 222);

    // Replay flash strobe overlay
    if (jumboState.replayFlash > 0) {
      jctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.65, jumboState.replayFlash * 0.8)})`;
      jctx.fillRect(0, 0, w, h);
    }
    jumboTex.needsUpdate = true;
  }

  const jumboGroup = new THREE.Group();
  // Positioned high above back court so it's clearly visible in gameplay cam without blocking action!
  jumboGroup.position.set(0, 5.55, -11.4);
  jumboGroup.rotation.x = 0.14;
  arenaGroup.add(jumboGroup);

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 });
  const jumboHousing = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.1, 2.8), housingMat);
  jumboGroup.add(jumboHousing);

  // Glowing top & bottom LED accent trim
  const trimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(6.75, 0.14, 2.95), trimMat);
  topTrim.position.y = 1.56;
  const botTrim = new THREE.Mesh(new THREE.BoxGeometry(6.75, 0.14, 2.95), trimMat);
  botTrim.position.y = -1.56;
  jumboGroup.add(topTrim, botTrim);

  // 4-sided screen faces (front, back, left, right)
  const screenMat = new THREE.MeshBasicMaterial({ map: jumboTex });
  const frontScr = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 2.75), screenMat);
  frontScr.position.set(0, 0, 1.42);
  const backScr = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 2.75), screenMat);
  backScr.position.set(0, 0, -1.42);
  backScr.rotation.y = Math.PI;
  const leftScr = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.55), screenMat);
  leftScr.position.set(-3.32, 0, 0);
  leftScr.rotation.y = -Math.PI / 2;
  const rightScr = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.55), screenMat);
  rightScr.position.set(3.32, 0, 0);
  rightScr.rotation.y = Math.PI / 2;
  jumboGroup.add(frontScr, backScr, leftScr, rightScr);

  // Support truss cables up to arena rafters
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
  [-2.6, 2.6].forEach((cx) => {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.5, 8), cableMat);
    cable.position.set(cx, 5.2, 0);
    jumboGroup.add(cable);
  });
  renderJumbotron();

  // 4d. Pooled Court Dust / Scuff Puffs & Hit Sparks Particles (Items 5 & 15)
  const particles = [];
  const partGeo = new THREE.SphereGeometry(0.11, 6, 5);
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(
      partGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    );
    m.visible = false;
    arenaGroup.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.35, grow: 1.5 });
  }
  let partCursor = 0;

  function spawnParticles(x, y, z, count, colorHex, speed, maxLife, grow = 1.6) {
    for (let i = 0; i < count; i++) {
      const p = particles[partCursor % particles.length];
      partCursor++;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
      p.mesh.scale.setScalar(0.65 + Math.random() * 0.45);
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.opacity = 0.85;
      const a = Math.random() * Math.PI * 2;
      p.vel.set(Math.cos(a) * speed * (0.5 + Math.random()), speed * (0.35 + Math.random() * 0.65), Math.sin(a) * speed * (0.5 + Math.random()));
      p.life = maxLife;
      p.maxLife = maxLife;
      p.grow = grow;
    }
  }

  // 5. Overhead Stadium Spotlight Cones (subtle additive volumetric glow!)
  const coneGeo = new THREE.ConeGeometry(5.6, 13.5, 20, 1, true);
  const coneMatBlue = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coneMatOrange = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spotCoords = [
    [-9.5, 11.5, -5.5, coneMatBlue],
    [9.5, 11.5, -5.5, coneMatOrange],
    [0, 12.2, -3.0, coneMatBlue],
  ];
  spotCoords.forEach(([x, y, z, m]) => {
    const cone = new THREE.Mesh(coneGeo, m);
    cone.position.set(x, y, z);
    arenaGroup.add(cone);
  });

  // 6. Hoops (Right hoop at X=+12.65 facing -X, Left hoop at X=-12.65 facing +X)
  const hoops = {
    right: {
      rimPos: new THREE.Vector3(COURT.HOOP_X, COURT.RIM_Y, 0),
      backboardX: COURT.BACKBOARD_X,
      net: null,
      rimGroup: null,
      rimFlex: 0,
    },
    left: {
      rimPos: new THREE.Vector3(-COURT.HOOP_X, COURT.RIM_Y, 0),
      backboardX: -COURT.BACKBOARD_X,
      net: null,
      rimGroup: null,
      rimFlex: 0,
    },
  };

  hoops.right.net = createDynamicNet(hoops.right.rimPos);
  hoops.left.net = createDynamicNet(hoops.left.rimPos);
  arenaGroup.add(hoops.right.net.mesh);
  arenaGroup.add(hoops.left.net.mesh);

  const hoopReady = new Promise((resolve) => {
    gltfLoader.load(
      "./assets/hoop.glb",
      (gltf) => {
        const template = gltf.scene;
        template.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        const rightHoop = template.clone(true);
        rightHoop.position.set(COURT.HOOP_X + 1.25, 0, 0);
        rightHoop.rotation.y = -Math.PI / 2;
        arenaGroup.add(rightHoop);
        hoops.right.rimGroup = rightHoop.getObjectByName("RimGroup") || null;

        const leftHoop = template.clone(true);
        leftHoop.position.set(-COURT.HOOP_X - 1.25, 0, 0);
        leftHoop.rotation.y = Math.PI / 2;
        arenaGroup.add(leftHoop);
        hoops.left.rimGroup = leftHoop.getObjectByName("RimGroup") || null;

        resolve(true);
      },
      undefined,
      () => resolve(false)
    );
  });

  let elapsed = 0;
  let jumboRedrawAccum = 0;

  return {
    hoops,
    hoopReady,
    jumbotron: jumboGroup,
    getCrowdCount: () => N_CROWD,
    getCrowdState: () => crowdState,
    setCrowdState(st) {
      crowdState = st;
    },
    triggerCheer(massive = false) {
      crowdCheerBoost = massive ? 2.6 : 1.5;
      crowdState = "cheer";
    },
    triggerRimFlex(side, strength = 0.28) {
      const h = hoops[side];
      if (h) h.rimFlex = Math.max(h.rimFlex, strength);
    },
    spawnCourtDust(x, z, count = 6) {
      spawnParticles(x, 0.08, z, count, 0xe2e8f0, 1.8, 0.36, 2.2);
    },
    spawnHitSparks(x, y, z, colorHex = 0xfacc15, count = 10) {
      spawnParticles(x, y, z, count, colorHex, 4.2, 0.32, 0.6);
    },
    updateJumbotron({ blue, orange, clock, banner, bannerColor, featured, replayFlash }) {
      if (blue != null) jumboState.blue = blue;
      if (orange != null) jumboState.orange = orange;
      if (clock != null) jumboState.clock = clock;
      if (featured) jumboState.featured = featured;
      if (banner) {
        jumboState.banner = banner;
        jumboState.bannerColor = bannerColor || "#38bdf8";
        jumboState.bannerTimer = 2.4;
      }
      if (replayFlash) {
        jumboState.replayFlash = 0.65;
      }
      renderJumbotron();
    },
    update(dt) {
      elapsed += dt;
      ribbonTex.offset.x = (ribbonTex.offset.x + dt * 0.08) % 1;

      // Update dynamic swish nets & rim spring-flex
      for (const side of ["left", "right"]) {
        const h = hoops[side];
        h.net.update(dt);
        if (h.rimFlex > 0.001) {
          h.rimFlex = Math.max(0, h.rimFlex - dt * 1.15);
          if (h.rimGroup) {
            h.rimGroup.rotation.x = Math.sin(elapsed * 44) * h.rimFlex * 0.72;
          }
        } else if (h.rimGroup) {
          h.rimGroup.rotation.x = 0;
        }
      }

      // Crowd cheering/gasping animation
      if (crowdCheerBoost > 0) {
        crowdCheerBoost = Math.max(0, crowdCheerBoost - dt);
        if (crowdCheerBoost <= 0 && crowdState === "cheer") crowdState = "idle";
      }
      updateCrowdInstances(elapsed);

      // Jumbotron replay flash & banner decay
      let needsJumboRedraw = false;
      if (jumboState.replayFlash > 0) {
        jumboState.replayFlash = Math.max(0, jumboState.replayFlash - dt * 1.6);
        needsJumboRedraw = true;
      }
      if (jumboState.bannerTimer > 0) {
        jumboState.bannerTimer = Math.max(0, jumboState.bannerTimer - dt);
        if (jumboState.bannerTimer <= 0) {
          jumboState.banner = "5V5 LIVE";
          jumboState.bannerColor = "#38bdf8";
          needsJumboRedraw = true;
        }
      }
      jumboRedrawAccum += dt;
      if (needsJumboRedraw && jumboRedrawAccum > 0.05) {
        jumboRedrawAccum = 0;
        renderJumbotron();
      }

      // Update pooled court dust & hit spark particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.life > 0) {
          p.life = Math.max(0, p.life - dt);
          const ratio = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= 4.5 * dt;
          if (p.mesh.position.y < 0.04) p.mesh.position.y = 0.04;
          p.mesh.scale.setScalar(0.6 + (1 - ratio) * p.grow);
          p.mesh.material.opacity = ratio * 0.8;
          if (p.life <= 0) p.mesh.visible = false;
        }
      }
    },
  };
}
