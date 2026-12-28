import * as THREE from "../vendor/three.module.js?v=d70974d-1798460891";

// Even bigger 44m x 26m court for huge 5v5 spacing.
export const COURT = {
  W: 44,
  D: 26,
  HALF_W: 22,
  HALF_D: 13,
  RIM_Y: 3.05,
  RIM_R: 0.275,
  HOOP_X: 19.6,
  BACKBOARD_X: 20.05,
  THREE_PT_R: 8.6,
};

function makeHardwoodTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#d99f59";
  ctx.fillRect(0, 0, c.width, c.height);

  const plankH = 22;
  const tones = ["#dca35e", "#d4964f", "#e3ac68", "#ce8f48", "#e5b272", "#d2934d"];
  for (let row = 0; row < Math.ceil(c.height / plankH); row++) {
    let x = -((row * 97) % 180);
    while (x < c.width) {
      const w = 130 + ((row * 37 + x * 13) % 110);
      ctx.fillStyle = tones[(row * 5 + Math.floor(x / 80)) % tones.length];
      ctx.fillRect(x, row * plankH, w - 1, plankH - 1);
      ctx.fillStyle = "rgba(95, 52, 16, 0.08)";
      ctx.fillRect(x, row * plankH + plankH * 0.45, w - 1, 2);
      x += w;
    }
    ctx.fillStyle = "rgba(85, 45, 14, 0.14)";
    ctx.fillRect(0, row * plankH, c.width, 1);
  }

  const padX = 56, padY = 44;
  const cw = c.width - padX * 2;
  const ch = c.height - padY * 2;
  const wx = (x) => padX + ((x + COURT.HALF_W) / COURT.W) * cw;
  const wz = (z) => padY + ((z + COURT.HALF_D) / COURT.D) * ch;
  const sx = cw / COURT.W;
  const sz = ch / COURT.D;

  // Bold cel-shaded navy outer apron border
  ctx.fillStyle = "#111b33";
  ctx.fillRect(0, 0, c.width, padY);
  ctx.fillRect(0, c.height - padY, c.width, padY);
  ctx.fillRect(0, 0, padX, c.height);
  ctx.fillRect(c.width - padX, 0, padX, c.height);

  // Crisp black cel outline inside apron
  ctx.strokeStyle = "#060911";
  ctx.lineWidth = 10;
  ctx.strokeRect(padX - 4, padY - 4, cw + 8, ch + 8);

  // Colored paint keys (Cobalt Comets left blue, Solar Strikers right orange)
  ctx.fillStyle = "rgba(26, 132, 246, 0.86)";
  ctx.fillRect(wx(-COURT.HALF_W), wz(-2.7), 6.4 * sx, 5.4 * sz);
  ctx.fillStyle = "rgba(244, 102, 34, 0.86)";
  ctx.fillRect(wx(COURT.HALF_W - 6.4), wz(-2.7), 6.4 * sx, 5.4 * sz);

  // Center court stylized circle & BASKETBOTS emblem
  const cx = wx(0), cy = wz(0);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 2.55 * sx, 0, Math.PI * 2);
  ctx.fillStyle = "#131e38";
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 2.1 * sx, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#38bdf8";
  ctx.stroke();

  // Iconic stickman head emblem at center court
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 52, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#0a0d14";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 25, cy - 8);
  ctx.lineTo(cx + 25, cy - 8);
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0a0d14";
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(cx - 38, cy + 36, 76, 18, 9);
  ctx.fillStyle = "#2294ff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#0a0d14";
  ctx.stroke();
  ctx.restore();

  // Crisp white court lines
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.strokeRect(wx(-COURT.HALF_W), wz(-COURT.HALF_D), COURT.W * sx, COURT.D * sz);

  // Half-court line
  ctx.beginPath();
  ctx.moveTo(wx(0), wz(-COURT.HALF_D));
  ctx.lineTo(wx(0), wz(COURT.HALF_D));
  ctx.stroke();

  // Key outlines & free-throw circles
  ctx.strokeRect(wx(-COURT.HALF_W), wz(-2.7), 6.4 * sx, 5.4 * sz);
  ctx.strokeRect(wx(COURT.HALF_W - 6.4), wz(-2.7), 6.4 * sx, 5.4 * sz);

  ctx.beginPath();
  ctx.arc(wx(-COURT.HALF_W + 6.4), wz(0), 2.1 * sx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wx(COURT.HALF_W - 6.4), wz(0), 2.1 * sx, 0, Math.PI * 2);
  ctx.stroke();

  // 3-point arcs
  ctx.beginPath();
  ctx.arc(wx(-COURT.HOOP_X), wz(0), COURT.THREE_PT_R * sx, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wx(COURT.HOOP_X), wz(0), COURT.THREE_PT_R * sx, Math.PI * 0.56, Math.PI * 1.44);
  ctx.stroke();

  // Night arena grade: pull the hardwood down to a dim, cool evening tone
  ctx.fillStyle = "rgba(5, 8, 24, 0.82)";
  ctx.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRibbonTexture(text = " A WORLD OF BASKETBOTS    COBALT COMETS vs SOLAR STRIKERS    GAME SCIENTISTS    ") {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, c.width, 0);
  grad.addColorStop(0, "#0b1936");
  grad.addColorStop(0.25, "#0f2e64");
  grad.addColorStop(0.5, "#111b36");
  grad.addColorStop(0.75, "#5c210e");
  grad.addColorStop(1, "#0b1936");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(0, 0, c.width, 7);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(0, c.height - 7, c.width, 7);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 34px system-ui, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 22, c.height / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makeBoardTexture(title, sub, bg = "#0f1e3d", accent = "#38bdf8") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = "#060911";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = accent;
  ctx.fillRect(10, 10, 492, 10);
  ctx.fillRect(10, 108, 492, 10);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px system-ui, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 256, 56);
  ctx.fillStyle = accent;
  ctx.font = "800 20px system-ui, Segoe UI, sans-serif";
  ctx.fillText(sub, 256, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d");
  // Item 19: Vibrant open-air cel-shaded stadium sky (rich sky blue to crisp golden-sunset horizon!)
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#020617");
  grad.addColorStop(0.38, "#071433");
  grad.addColorStop(0.68, "#0b1f4a");
  grad.addColorStop(0.86, "#16325f");
  grad.addColorStop(1.0, "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);
  for (let i = 0; i < 90; i++) {
    const sx = Math.random() * 64;
    const sy = Math.random() * 300;
    ctx.fillStyle = i % 5 === 0 ? "#fde68a" : "#e2e8f0";
    ctx.fillRect(sx, sy, 1.2, 1.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDynamicNet(rimWorldPos) {
  const radialSegs = 14;
  const heightSegs = 6;
  const netLen = 0.56;
  const topR = COURT.RIM_R - 0.015;
  const botR = COURT.RIM_R * 0.56;

  const geo = new THREE.BufferGeometry();
  const basePos = [];
  const positions = [];
  const indices = [];

  for (let y = 0; y <= heightSegs; y++) {
    const v = y / heightSegs;
    const r = topR * (1 - v) + botR * v + Math.sin(v * Math.PI) * 0.015;
    const py = -v * netLen;
    for (let x = 0; x <= radialSegs; x++) {
      const a = (x / radialSegs) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      basePos.push(px, py, pz);
      positions.push(px, py, pz);
    }
  }
  const stride = radialSegs + 1;
  for (let y = 0; y < heightSegs; y++) {
    for (let x = 0; x < radialSegs; x++) {
      const a = y * stride + x;
      const b = a + 1;
      const c = (y + 1) * stride + x;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

  const mat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    wireframe: true,
    transparent: true,
    opacity: 0.92,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(rimWorldPos);

  let swishEnergy = 0;
  let swishPhase = 0;
  let swishDirX = 0;
  let swishDirZ = 0;

  return {
    mesh,
    triggerSwish(vx, vz) {
      swishEnergy = 1.0;
      swishPhase = 0;
      const mag = Math.hypot(vx, vz) || 1;
      swishDirX = (vx / mag) * 0.12;
      swishDirZ = (vz / mag) * 0.12;
    },
    update(dt) {
      if (swishEnergy <= 0.001) return;
      swishPhase += dt * 15;
      swishEnergy = Math.max(0, swishEnergy - dt * 1.45);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = basePos[i * 3];
        const by = basePos[i * 3 + 1];
        const bz = basePos[i * 3 + 2];
        const v = Math.abs(by) / netLen;
        const flare = Math.sin(swishPhase - v * 3.8) * swishEnergy * v * 0.14;
        const lift = Math.max(0, Math.sin(swishPhase - v * 2.2)) * swishEnergy * v * 0.14;
        pos.setXYZ(
          i,
          bx * (1 + flare * 2.4) + swishDirX * swishEnergy * v,
          by + lift,
          bz * (1 + flare * 2.4) + swishDirZ * swishEnergy * v
        );
      }
      pos.needsUpdate = true;
    },
  };
}

function addCelOutlineBox(parent, w, h, d, color, pos, outlineThick = 0.08) {
  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.08 })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const outline = new THREE.Mesh(
    new THREE.BoxGeometry(w + outlineThick, h + outlineThick, d + outlineThick),
    new THREE.MeshBasicMaterial({ color: 0x070a12, side: THREE.BackSide })
  );
  grp.add(mesh, outline);
  parent.add(grp);
  return grp;
}

export function buildArena(scene, gltfLoader) {
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  // Item 19: Open-air vibrant cel-shaded sky dome!
  const skyTex = makeSkyTexture();
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(115, 28, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // Late-night city skyline with flickering window lights
  const skyline = new THREE.Group();
  skyline.name = "citySkyline";
  const bldgMat = new THREE.MeshBasicMaterial({ color: 0x0b1224 });
  const winMats = [];
  for (let i = 0; i < 28; i++) {
    const w = 3.2 + (i % 4) * 1.1;
    const h = 8 + ((i * 7) % 16);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3.2), bldgMat);
    const ang = (i / 28) * Math.PI * 2;
    b.position.set(Math.sin(ang) * 78, h * 0.5 - 2, Math.cos(ang) * 78);
    b.lookAt(0, h * 0.5, 0);
    skyline.add(b);
    const wins = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.72, h * 0.62),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xfde68a : 0x93c5fd, transparent: true, opacity: 0.85 })
    );
    wins.position.copy(b.position);
    wins.position.y += 0.4;
    wins.lookAt(0, wins.position.y, 0);
    wins.translateZ(1.7);
    skyline.add(wins);
    winMats.push(wins.material);
  }
  scene.add(skyline);


  // Bright warm stylized sun disc in upper sky
  const sunMesh = new THREE.Mesh(
    new THREE.CircleGeometry(6.8, 28),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
  );
  sunMesh.position.set(-28, 36, -68);
  sunMesh.lookAt(0, 4, 0);
  scene.add(sunMesh);

  // Item 19: LARGE, PUFFY, BOLD BLACK-OUTLINED CEL-SHADED 3D CLOUDS actively drifting across the sky!
  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);
  const clouds = [];
  const cloudWhiteMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, fog: false });
  const cloudShadeMat = new THREE.MeshBasicMaterial({ color: 0x64748b, fog: false });
  const cloudOutlineMat = new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.BackSide, fog: false });

  function createCelCloud(scale = 1.0) {
    const cg = new THREE.Group();
    const puffs = [
      [0, 0.35, 0, 2.3],
      [-2.1, -0.05, 0.2, 1.75],
      [2.1, -0.05, -0.15, 1.8],
      [-0.95, 0.85, -0.2, 1.55],
      [1.05, 0.78, 0.15, 1.5],
      [0, -0.35, 0.1, 1.65],
    ];
    puffs.forEach(([px, py, pz, r], idx) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(r, 14, 10),
        idx === puffs.length - 1 ? cloudShadeMat : cloudWhiteMat
      );
      m.position.set(px, py, pz);
      const out = new THREE.Mesh(new THREE.SphereGeometry(r + 0.19, 14, 10), cloudOutlineMat);
      out.position.set(px, py, pz);
      cg.add(m, out);
    });
    cg.scale.setScalar(scale);
    return cg;
  }

  const cloudSpecs = [
    [-34, 15.5, -36, 1.25, 1.55],
    [-12, 17.5, -42, 1.45, 1.25],
    [14, 15.8, -38, 1.35, 1.65],
    [36, 18.2, -45, 1.50, 1.15],
    [-46, 19.0, -52, 1.65, 1.05],
    [2, 21.5, -56, 1.75, 0.95],
    [48, 16.8, -34, 1.30, 1.40],
    [-22, 14.5, -28, 1.05, 1.75],
    [26, 14.8, -30, 1.10, 1.60],
    [-40, 16.5, 4, 1.30, 1.20],
    [40, 16.5, 6, 1.30, 1.25],
  ];
  cloudSpecs.forEach(([x, y, z, sc, spd]) => {
    const cMesh = createCelCloud(sc);
    cMesh.position.set(x, y, z);
    cloudGroup.add(cMesh);
    clouds.push({ mesh: cMesh, speed: spd, baseY: y, phase: Math.random() * Math.PI * 2 });
  });

  // 1. Lighting: Crisp bright open-air daylight + warm sun key + cool arena fill
  const hemi = new THREE.HemisphereLight(0x93b4e6, 0x1e293b, 0.42);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xdbe7ff, 0.62);
  keyLight.position.set(10, 26, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 70;
  keyLight.shadow.camera.left = -24;
  keyLight.shadow.camera.right = 24;
  keyLight.shadow.camera.top = 16;
  keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLightBlue = new THREE.DirectionalLight(0x60a5fa, 0.58);
  rimLightBlue.position.set(-20, 14, -14);
  scene.add(rimLightBlue);

  const rimLightWarm = new THREE.DirectionalLight(0xfb923c, 0.52);
  rimLightWarm.position.set(20, 13, -14);
  scene.add(rimLightWarm);

  // 2. Hardwood Court Floor (36m x 20m + apron)
  const courtTex = makeHardwoodTexture();
  const courtMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.W + 3.2, COURT.D + 2.4),
    new THREE.MeshStandardMaterial({ map: courtTex, color: 0x1b2336, roughness: 0.92, metalness: 0.0 })
  );
  courtMesh.rotation.x = -Math.PI / 2;
  courtMesh.receiveShadow = true;
  courtMesh.name = "courtFloor";
  arenaGroup.add(courtMesh);

  // Night arena: overhead spotlights throwing warm pools onto the dimmed floor
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = 256; poolCanvas.height = 256;
  const pctx = poolCanvas.getContext("2d");
  const pg = pctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  pg.addColorStop(0, "rgba(255, 236, 190, 0.95)");
  pg.addColorStop(0.45, "rgba(255, 214, 150, 0.55)");
  pg.addColorStop(0.8, "rgba(255, 200, 130, 0.16)");
  pg.addColorStop(1, "rgba(255, 200, 130, 0)");
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 256, 256);
  const poolTex = new THREE.CanvasTexture(poolCanvas);
  poolTex.colorSpace = THREE.SRGBColorSpace;
  const poolGroup = new THREE.Group();
  poolGroup.name = "spotlightPools";
  [[-13, 0, 11], [0, 0, 13], [13, 0, 11], [-7, -5, 8], [7, -5, 8], [-16, 6, 7], [16, 6, 7]].forEach(([px, pz, pr]) => {
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(pr, 40),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(px, 0.012, pz);
    poolGroup.add(pool);
  });
  arenaGroup.add(poolGroup);
  [[-12, 0], [0, 0], [12, 0]].forEach(([sx, sz]) => {
    const spot = new THREE.SpotLight(0xfff1d6, 10, 48, 0.62, 0.55, 1.2);
    spot.position.set(sx, 22, sz + 2);
    spot.target.position.set(sx, 0, sz);
    scene.add(spot);
    scene.add(spot.target);
  });

  // Full stadium concourse apron floor (NO empty void!)
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 110),
    new THREE.MeshStandardMaterial({ color: 0x16223b, roughness: 0.82, metalness: 0.08 })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.04;
  arenaGroup.add(outerFloor);

  // 3. Item 18: Courtside Boards, Team Benches, Scorer's Table & Announcers Broadcast Desk (Beat 2!)
  const boardTex1 = makeBoardTexture("WORLD OF BASKETBOTS", "COBALT COMETS  vs  SOLAR STRIKERS", "#0f1c38", "#38bdf8");
  const boardTex2 = makeBoardTexture("GAME SCIENTISTS", "OPEN-AIR CHAMPIONSHIP ARENA", "#17142e", "#f97316");
  const boardMat1 = new THREE.MeshBasicMaterial({ map: boardTex1 });
  const boardMat2 = new THREE.MeshBasicMaterial({ map: boardTex2 });

  // Courtside ad boards along far sideline & baselines
  [-11.5, 0, 11.5].forEach((bx, idx) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.05, 0.35), idx % 2 === 0 ? boardMat1 : boardMat2);
    b.position.set(bx * 1.15, 0.55, -14.5);
    arenaGroup.add(b);
  });
  for (const side of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.05, 12.0), side < 0 ? boardMat1 : boardMat2);
    b.position.set(side * 24.1, 0.55, 0);
    arenaGroup.add(b);
  }

  // Blue & Orange Team Benches along far sideline flanks
  addCelOutlineBox(arenaGroup, 5.4, 0.45, 0.85, 0x1d4ed8, [-15.5, 0.28, -13.7], 0.06);
  addCelOutlineBox(arenaGroup, 5.4, 0.45, 0.85, 0xc2410c, [15.5, 0.28, -13.7], 0.06);

  // Item 23 Beat 2: Courtside Announcers Broadcast Desk with 2 cel-shaded stickman announcers!
  const announcerGroup = new THREE.Group();
  announcerGroup.position.set(0, 0, -13.6);
  arenaGroup.add(announcerGroup);

  addCelOutlineBox(announcerGroup, 5.2, 1.05, 1.15, 0x1e293b, [0, 0.53, 0], 0.08);
  const deskFront = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 0.86),
    new THREE.MeshBasicMaterial({ map: makeBoardTexture("BASKETBOTS LIVE", "COURTSIDE BROADCAST DESK", "#0f172a", "#facc15") })
  );
  deskFront.position.set(0, 0.54, 0.62);
  announcerGroup.add(deskFront);

  // Two stylized cel-shaded stickman announcers behind the desk with headsets & mics!
  const announcerRefs = [];
  [-1.15, 1.15].forEach((ax, idx) => {
    const ag = new THREE.Group();
    ag.position.set(ax, 1.02, -0.25);
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.62, 10),
      new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.3 })
    );
    torso.position.y = 0.25;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    head.position.y = 0.82;
    const headOut = new THREE.Mesh(new THREE.SphereGeometry(0.355, 16, 12), new THREE.MeshBasicMaterial({ color: 0x060911, side: THREE.BackSide }));
    headOut.position.y = 0.82;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.05), new THREE.MeshBasicMaterial({ color: 0x060911 }));
    eye.position.set(0, 0.82, 0.31);
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.08, 8, 16),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x38bdf8 : 0xf97316 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.52;
    // Broadcast headset band + ear cups + mic boom
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.032, 8, 18, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    band.position.y = 0.84;
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    mic.position.set(0.18, 0.65, 0.30);
    mic.rotation.set(0.5, 0, -0.45);
    // Waving/gesturing arms
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.48, 8), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }));
    armL.position.set(-0.26, 0.36, 0.14);
    armL.rotation.set(-0.6, 0, 0.35);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.48, 8), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }));
    armR.position.set(0.26, 0.36, 0.14);
    armR.rotation.set(-0.6, 0, -0.35);
    ag.add(torso, head, headOut, eye, scarf, band, mic, armL, armR);
    announcerGroup.add(ag);
    announcerRefs.push({ group: ag, head, armL, armR, phase: idx * 2.1 });
  });

  // 4. Glowing Wrap-Around LED Ribbon Boards
  const ribbonTex = makeRibbonTexture();
  const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
  const backRibbon = new THREE.Mesh(new THREE.PlaneGeometry(44, 1.15), ribbonMat);
  backRibbon.name = "backRibbon";
  backRibbon.position.set(0, 5.6, -22.0);
  arenaGroup.add(backRibbon);

  const leftRibbon = new THREE.Mesh(new THREE.PlaneGeometry(28, 1.15), ribbonMat);
  leftRibbon.name = "sideRibbon";
  leftRibbon.position.set(-29.6, 4.8, 0);
  leftRibbon.rotation.y = Math.PI / 2;
  arenaGroup.add(leftRibbon);

  const rightRibbon = new THREE.Mesh(new THREE.PlaneGeometry(28, 1.15), ribbonMat);
  rightRibbon.name = "sideRibbon";
  rightRibbon.position.set(29.6, 4.8, 0);
  rightRibbon.rotation.y = -Math.PI / 2;
  arenaGroup.add(rightRibbon);

  // 5. Item 18: Full Wrap-Around Cel-Shaded Stadium Stands, Railings, Stair Aisles, Concourse Walls & Banners!
  const railCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const railGoldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const stairMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });

  // Far sideline 4-tier wrap-around stands (bold cel-outlined tiers!)
  for (let t = 0; t < 4; t++) {
    const z = -16.4 - t * 2.15;
    const y = 0.85 + t * 1.25;
    addCelOutlineBox(arenaGroup, 56 + t * 2.6, 1.15, 1.95, t % 2 === 0 ? 0x1a2744 : 0x223256, [0, y, z], 0.08);
    // Glowing front accent rail on each tier
    const rail = new THREE.Mesh(new THREE.BoxGeometry(56 + t * 2.6, 0.1, 0.08), t === 0 ? railCyanMat : railGoldMat);
    rail.position.set(0, y + 0.62, z + 0.94);
    arenaGroup.add(rail);
  }
  // Stair aisles slicing through back stands
  [-12, 0, 12].forEach((sx) => {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.18, 7.2), stairMat);
    stair.position.set(sx * 1.15, 0.22, -19.2);
    stair.rotation.x = -0.18;
    stair.name = "stairAisle";
    arenaGroup.add(stair);
  });

  // Concourse wall behind far stands with lit upper-deck arches + championship banners!
  addCelOutlineBox(arenaGroup, 70, 4.2, 0.9, 0x141f38, [0, 7.8, -25.2], 0.12);
  const archGlowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  for (let ax = -22; ax <= 22; ax += 5.5) {
    const arch = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.75), archGlowMat);
    arch.position.set(ax * 1.2, 7.8, -24.7);
    arenaGroup.add(arch);
  }
  // Hanging championship banners along upper concourse
  const bannerColors = [0x0ea5e9, 0xf97316, 0xfacc15, 0x8b5cf6, 0x10b981, 0x38bdf8, 0xf43f5e];
  [-18, -12, -6, 0, 6, 12, 18].forEach((bx, i) => {
    const ban = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.8),
      new THREE.MeshBasicMaterial({ color: bannerColors[i % bannerColors.length], side: THREE.DoubleSide })
    );
    ban.position.set(bx * 1.2, 7.9, -24.4);
    const banOut = new THREE.Mesh(
      new THREE.PlaneGeometry(2.26, 2.96),
      new THREE.MeshBasicMaterial({ color: 0x060911, side: THREE.DoubleSide })
    );
    banOut.position.set(bx * 1.2, 7.9, -24.46);
    arenaGroup.add(banOut, ban);
  });

  // Left & Right baseline stands (3 tiers each) + concourse end walls
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const x = side * (25.8 + t * 2.15);
      const y = 0.95 + t * 1.25;
      addCelOutlineBox(arenaGroup, 1.95, 1.15, 34 + t * 2.6, t % 2 === 0 ? 0x1a2744 : 0x223256, [x, y, -1.0], 0.08);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 34 + t * 2.6), side < 0 ? railCyanMat : railGoldMat);
      rail.position.set(x - side * 0.94, y + 0.62, -1.0);
      arenaGroup.add(rail);
    }
    addCelOutlineBox(arenaGroup, 0.9, 3.8, 44, 0x141f38, [side * 32.2, 6.6, -1.0], 0.12);
  }

  // Low near-sideline terrace wall (keeps +Z background rich when camera rotates, never blocks court!)
  addCelOutlineBox(arenaGroup, 56, 0.85, 1.6, 0x16223b, [0, 0.42, 15.8], 0.06);

  // Open-air corner steel stadium light towers + visible spotlight fixtures + subtle volumetric cones!
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const coneGeo = new THREE.ConeGeometry(6.8, 16.5, 18, 1, true);
  const coneMatBlue = new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.038, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const coneMatWarm = new THREE.MeshBasicMaterial({
    color: 0xfb923c, transparent: true, opacity: 0.038, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  [
    [-28, -23.2, coneMatBlue],
    [28, -23.2, coneMatWarm],
    [-28, 15.6, coneMatBlue],
    [28, 15.6, coneMatWarm],
  ].forEach(([tx, tz, cMat]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 16.5, 8), trussMat);
    pole.position.set(tx, 8.2, tz);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 0.65), trussMat);
    bar.position.set(tx, 16.2, tz);
    bar.lookAt(0, 2, 0);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.65), lampMat);
    glow.position.set(tx * 0.97, 16.2, tz * 0.97);
    glow.lookAt(0, 2, 0);
    const cone = new THREE.Mesh(coneGeo, cMat);
    cone.position.set(tx * 0.55, 9.5, tz * 0.45);
    arenaGroup.add(pole, bar, glow, cone);
  });

  // 6. UPSCALED HIGH-DETAIL CEL-SHADED STICKMAN CROWD (matching on-court BasketBots!)
  const crowdGroup = new THREE.Group();
  arenaGroup.add(crowdGroup);

  const crowdEntries = [];
  const scarfPalette = [0x1d9bf0, 0x06b6d4, 0xf97316, 0xef4444, 0xeab308, 0x10b981, 0xa855f7, 0xf43f5e, 0x3b82f6];
  // Far sideline 4 tiers
  for (let t = 0; t < 4; t++) {
    const z = -16.2 - t * 2.15;
    const y = 1.62 + t * 1.25;
    for (let x = -26.0; x <= 26.0; x += 1.55) {
      if (Math.abs(x + (t % 2) * 0.35) < 2.6 || Math.abs(x) < 2.3 || Math.abs(Math.abs(x) - 12.0) < 1.1) continue; // leave stair aisles open (center aisle behind broadcast desk stays clear)
      if ((Math.abs(Math.round(x * 7 + t * 13)) % 6) === 0) continue;
      crowdEntries.push({
        x: x + (t % 2) * 0.35,
        y,
        z,
        dirX: 0,
        dirZ: 1,
        rotY: 0,
        color: scarfPalette[(Math.abs(Math.round(x * 3)) + t * 2) % scarfPalette.length],
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  // Baseline left & right bleachers
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const x = side * (25.6 + t * 2.15);
      const y = 1.72 + t * 1.25;
      for (let z = -14.0; z <= 12.0; z += 1.85) {
        if ((Math.abs(Math.round(z * 5 + t * 7)) % 5) === 0) continue;
        crowdEntries.push({
          x,
          y,
          z,
          dirX: -side,
          dirZ: 0,
          rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
          color: scarfPalette[(Math.abs(Math.round(z * 3)) + t) % scarfPalette.length],
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  const N_CROWD = crowdEntries.length;
  // Upscaled 1.5x cel-shaded BasketBot spectators with white spherical heads, bold outlines, horizontal eye slits, chunky scarves & white orb hands!
  const headInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.31, 14, 10), new THREE.MeshBasicMaterial({ color: 0xf8fafc }), N_CROWD);
  const headOutlineInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.348, 14, 10), new THREE.MeshBasicMaterial({ color: 0x060911, side: THREE.BackSide }), N_CROWD);
  const eyeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.055, 0.055), new THREE.MeshBasicMaterial({ color: 0x060911 }), N_CROWD);
  const bodyInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.105, 0.64, 8), new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.28 }), N_CROWD);
  const scarfInst = new THREE.InstancedMesh(new THREE.TorusGeometry(0.22, 0.085, 8, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }), N_CROWD);
  const leftArmInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.56, 6), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }), N_CROWD);
  const rightArmInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.56, 6), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }), N_CROWD);
  const leftHandInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf8fafc }), N_CROWD);
  const rightHandInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf8fafc }), N_CROWD);

  const cDummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  crowdEntries.forEach((e, i) => {
    cColor.setHex(e.color);
    scarfInst.setColorAt(i, cColor);
  });
  if (scarfInst.instanceColor) scarfInst.instanceColor.needsUpdate = true;

  crowdGroup.add(headInst, headOutlineInst, eyeInst, bodyInst, scarfInst, leftArmInst, rightArmInst, leftHandInst, rightHandInst);

  let crowdState = "idle"; // "idle" | "gasp" | "cheer"
  let crowdCheerBoost = 0;
  let crowdRise = 0;
  let lastAvgJump = 0;
  let lastWaveSample = 0;
  let lastArmSample = 0;

  function updateCrowdInstances(time) {
    const targetRise = crowdState === "gasp" ? 1.0 : (crowdCheerBoost > 0 ? 1.0 : 0.0);
    crowdRise += (targetRise - crowdRise) * 0.18;

    let jumpSum = 0;
    for (let i = 0; i < N_CROWD; i++) {
      const e = crowdEntries[i];
      const seatAngle = Math.atan2(e.x, e.z + 0.001);
      const stadiumWave = Math.sin(time * 2.4 - seatAngle * 2.0);
      const beat = Math.sin(time * (144 / 60) * Math.PI * 2 * 0.25 + seatAngle);
      const wave = stadiumWave;
      const hop = crowdCheerBoost > 0
        ? (0.42 + Math.max(0, stadiumWave) * 0.72) * Math.min(1, crowdCheerBoost * 0.85)
        : (crowdState === "gasp" ? 0.22 + Math.max(0, stadiumWave) * 0.16 : Math.max(0, stadiumWave) * 0.38 + beat * 0.05);
      jumpSum += hop;

      const leanAmt = crowdCheerBoost > 0 ? 0.28 : (crowdState === "gasp" ? 0.46 : Math.max(0, stadiumWave) * 0.06);
      const px = e.x + e.dirX * leanAmt;
      const pz = e.z + e.dirZ * leanAmt;
      const baseY = e.y + crowdRise * 0.28 + hop;

      // Torso leaning toward court on cheer/gasp
      cDummy.position.set(px, baseY, pz);
      cDummy.rotation.set(crowdCheerBoost > 0 ? 0.26 : (crowdState === "gasp" ? 0.22 : 0), e.rotY, 0);
      cDummy.scale.set(1, 1, 1);
      cDummy.updateMatrix();
      bodyInst.setMatrixAt(i, cDummy.matrix);

      // Oversized white cel head + bold black outline
      const headBob = Math.sin(time * (144 / 60) * Math.PI + seatAngle) * 0.045;
      const headY = baseY + 0.58 + headBob;
      cDummy.position.set(px, headY, pz);
      cDummy.rotation.set(0, e.rotY, 0);
      cDummy.updateMatrix();
      headInst.setMatrixAt(i, cDummy.matrix);
      headOutlineInst.setMatrixAt(i, cDummy.matrix);

      // Horizontal black eye slit facing the court
      cDummy.position.set(px + e.dirX * 0.30, headY, pz + e.dirZ * 0.30);
      cDummy.rotation.set(0, e.rotY, 0);
      cDummy.updateMatrix();
      eyeInst.setMatrixAt(i, cDummy.matrix);

      // Chunky colorful scarf collar
      cDummy.position.set(px, baseY + 0.28, pz);
      cDummy.rotation.set(Math.PI / 2, Math.sin(time * 3.2 + seatAngle) * 0.18, e.rotY);
      cDummy.updateMatrix();
      scarfInst.setMatrixAt(i, cDummy.matrix);

      // Arms + white orb hands throwing high in unison on cheer or gasp!
      const armWave = Math.sin(time * 3.4 - seatAngle * 2.0);
      const armUp = crowdState === "gasp"
        ? 2.15 + armWave * 0.18
        : (crowdCheerBoost > 0 ? 2.45 + Math.sin(time * 8.5 - seatAngle) * 0.38 : 0.55 + armWave * 0.42 + Math.max(0, stadiumWave) * 0.35);
      const armY = baseY + 0.22 + (armUp > 1.5 ? 0.24 : 0);
      const sideX = Math.cos(e.rotY);
      const sideZ = -Math.sin(e.rotY);

      cDummy.position.set(px - sideX * 0.28, armY, pz - sideZ * 0.28);
      cDummy.rotation.set(0, e.rotY, armUp);
      cDummy.scale.set(1.35, 1.7, 1.35);
      cDummy.updateMatrix();
      leftArmInst.setMatrixAt(i, cDummy.matrix);

      cDummy.position.set(px + sideX * 0.28, armY, pz + sideZ * 0.28);
      cDummy.rotation.set(0, e.rotY, -armUp);
      cDummy.scale.set(1.35, 1.7, 1.35);
      cDummy.updateMatrix();
      rightArmInst.setMatrixAt(i, cDummy.matrix);

      const handOffY = armUp > 1.5 ? 0.28 : -0.22;
      cDummy.position.set(px - sideX * 0.36, armY + handOffY, pz - sideZ * 0.36);
      cDummy.rotation.set(0, 0, 0);
      cDummy.updateMatrix();
      leftHandInst.setMatrixAt(i, cDummy.matrix);

      cDummy.position.set(px + sideX * 0.36, armY + handOffY, pz + sideZ * 0.36);
      cDummy.updateMatrix();
      rightHandInst.setMatrixAt(i, cDummy.matrix);
    }
    lastAvgJump = jumpSum / Math.max(1, N_CROWD);
    lastWaveSample = Math.sin(time * 2.4);
    lastArmSample = Math.sin(time * 3.4);
    headInst.instanceMatrix.needsUpdate = true;
    headOutlineInst.instanceMatrix.needsUpdate = true;
    eyeInst.instanceMatrix.needsUpdate = true;
    bodyInst.instanceMatrix.needsUpdate = true;
    scarfInst.instanceMatrix.needsUpdate = true;
    leftArmInst.instanceMatrix.needsUpdate = true;
    rightArmInst.instanceMatrix.needsUpdate = true;
    leftHandInst.instanceMatrix.needsUpdate = true;
    rightHandInst.instanceMatrix.needsUpdate = true;
  }
  updateCrowdInstances(0);

  // 7. Item 10: Colossal cel-shaded championship stadium exterior for Beat 1.
  const exteriorGroup = new THREE.Group();
  exteriorGroup.position.set(0, 0, -82);
  exteriorGroup.visible = false;
  scene.add(exteriorGroup);

  const ink = new THREE.MeshBasicMaterial({ color: 0x060911, side: THREE.BackSide });
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(46, 40), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.01;
  exteriorGroup.add(plaza);

  // Grand stepped entrance plaza and wide stairs
  for (let s = 0; s < 5; s++) {
    addCelOutlineBox(exteriorGroup, 28 - s * 1.6, 0.42, 2.4, s % 2 ? 0xe2e8f0 : 0xcbd5e1, [0, 0.22 + s * 0.42, 34 - s * 2.1], 0.08);
  }

  // Massive bowl
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 29, 16, 32),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 })
  );
  bowl.position.y = 9.2;
  const bowlOut = new THREE.Mesh(new THREE.CylinderGeometry(26.7, 29.7, 16.6, 32), ink);
  bowlOut.position.y = 9.2;
  exteriorGroup.add(bowl, bowlOut);

  // Vertical structural ribs / buttresses
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.15, 15.2, 1.5), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
    rib.position.set(Math.sin(a) * 28.2, 8.4, Math.cos(a) * 28.2);
    rib.rotation.y = a;
    const ribOut = new THREE.Mesh(new THREE.BoxGeometry(1.35, 15.5, 1.7), ink);
    ribOut.position.copy(rib.position);
    ribOut.rotation.y = a;
    exteriorGroup.add(ribOut, rib);
  }

  // Two tiers of recessed concourse windows
  const winMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const winWarm = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  for (let tier = 0; tier < 2; tier++) {
    const wy = 6.2 + tier * 4.4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.12;
      if (Math.cos(a) > 0.78) continue;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.7, 0.35), tier === 0 ? winMat : winWarm);
      win.position.set(Math.sin(a) * 27.6, wy, Math.cos(a) * 27.6);
      win.rotation.y = a;
      const winOut = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.95, 0.28), ink);
      winOut.position.copy(win.position);
      winOut.rotation.y = a;
      exteriorGroup.add(winOut, win);
    }
  }

  // Sweeping cantilevered upper roof ring + trusses
  const roof = new THREE.Mesh(new THREE.TorusGeometry(27.4, 1.35, 10, 40), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 }));
  roof.rotation.x = Math.PI / 2;
  roof.position.y = 17.6;
  const roof2 = new THREE.Mesh(new THREE.TorusGeometry(28.2, 0.55, 8, 40), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  roof2.rotation.x = Math.PI / 2;
  roof2.position.y = 16.4;
  exteriorGroup.add(roof, roof2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 6.2), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    truss.position.set(Math.sin(a) * 24.2, 17.2, Math.cos(a) * 24.2);
    truss.rotation.y = a;
    truss.rotation.x = -0.25;
    exteriorGroup.add(truss);
  }

  // Tall arched glass entrance atrium with warm interior glow
  addCelOutlineBox(exteriorGroup, 16.5, 11.5, 5.2, 0x1e293b, [0, 6.4, 27.2], 0.22);
  const atrium = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 8.2), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  atrium.position.set(0, 5.6, 29.9);
  const archTop = new THREE.Mesh(new THREE.CircleGeometry(6.2, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  archTop.position.set(0, 9.7, 29.92);
  exteriorGroup.add(atrium, archTop);

  const marquee = new THREE.Mesh(
    new THREE.PlaneGeometry(15.6, 3.4),
    new THREE.MeshBasicMaterial({ map: makeBoardTexture("BASKETBOTS ARENA", "COBALT COMETS  vs  SOLAR STRIKERS", "#0b132b", "#facc15") })
  );
  marquee.position.set(0, 13.4, 30.05);
  addCelOutlineBox(exteriorGroup, 16.2, 3.8, 0.55, 0x0f172a, [0, 13.4, 29.7], 0.16);
  exteriorGroup.add(marquee);

  // Towering floodlight pylons
  [[-24, 30], [24, 30], [-30, 8], [30, 8]].forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 24, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    pole.position.set(px, 12, pz);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 0.8), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
    lamp.position.set(px, 24.2, pz);
    lamp.lookAt(0, 10, -82);
    exteriorGroup.add(pole, lamp);
  });

  // Fluttering team banners
  const pennants = [];
  [-16, -11, 11, 16].forEach((px, idx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 11, 8), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    pole.position.set(px, 5.5, 33.5);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.7),
      new THREE.MeshBasicMaterial({ color: idx < 2 ? 0x0ea5e9 : 0xf97316, side: THREE.DoubleSide })
    );
    flag.position.set(px + 1.7, 9.6, 33.5);
    exteriorGroup.add(pole, flag);
    pennants.push({ flag, baseX: px + 1.7, phase: idx * 1.4 });
  });

  // Late-night moon with soft halo and craters, placed in the Beat 1 sky (replaces the daytime sun)
  const extSun = new THREE.Group();
  extSun.name = "exteriorMoon";
  extSun.position.set(16, 24, 28);
  const moonHalo = new THREE.Mesh(new THREE.CircleGeometry(7.2, 32), new THREE.MeshBasicMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.16, fog: false, depthWrite: false }));
  moonHalo.position.z = -0.3;
  const moonHalo2 = new THREE.Mesh(new THREE.CircleGeometry(5.6, 32), new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
  moonHalo2.position.z = -0.2;
  const sunCore = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32), new THREE.MeshBasicMaterial({ color: 0xf1f5f9, fog: false }));
  extSun.add(moonHalo, moonHalo2, sunCore);
  [[-1.3, 1.2, 0.9], [1.4, -0.6, 1.2], [0.2, -2.0, 0.6], [1.0, 2.0, 0.55], [-2.2, -1.0, 0.5]].forEach(([cx, cy, cr]) => {
    const crater = new THREE.Mesh(new THREE.CircleGeometry(cr, 20), new THREE.MeshBasicMaterial({ color: 0xcbd5e1, fog: false }));
    crater.position.set(cx, cy, 0.05);
    extSun.add(crater);
  });
  extSun.lookAt(0, 8, 48);
  exteriorGroup.add(extSun);

  // Lit late-night city skyline rising behind the stadium exterior
  const extCity = new THREE.Group();
  extCity.name = "exteriorCitySkyline";
  for (let i = 0; i < 22; i++) {
    const w = 4 + (i % 3) * 1.6;
    const h = 10 + ((i * 5) % 14);
    const side = i < 11 ? -1 : 1;
    const x = side * (33 + (i % 11) * 5.2);
    const z = -8 - (i % 3) * 7;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), new THREE.MeshBasicMaterial({ color: 0x0a1124 }));
    b.position.set(x, h * 0.5 - 1, z);
    extCity.add(b);
    const cols = Math.max(2, Math.floor(w / 1.4));
    const rows = Math.max(3, Math.floor(h / 2.2));
    for (let cxi = 0; cxi < cols; cxi++) {
      for (let ryi = 0; ryi < rows; ryi++) {
        if ((i * 7 + cxi * 3 + ryi * 5) % 4 === 0) continue;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.8), new THREE.MeshBasicMaterial({ color: (i + ryi) % 3 === 0 ? 0x93c5fd : 0xfde68a, fog: false }));
        win.position.set(x - w * 0.5 + 0.9 + cxi * 1.3, 1.2 + ryi * 2.0, z + 2.05);
        extCity.add(win);
      }
    }
  }
  exteriorGroup.add(extCity);

  // Big drifting clouds behind and above the stadium roof
  const extClouds = [];
  [[-36, 26, 8, 1.8], [-18, 30, -6, 2.0], [22, 29, -4, 1.7], [38, 25, 6, 1.6], [6, 33, -10, 2.2]].forEach(([x, y, z, sc], i) => {
    const c = createCelCloud(sc);
    c.position.set(x, y, z);
    exteriorGroup.add(c);
    extClouds.push({ mesh: c, speed: 0.7 + i * 0.12, baseX: x });
  });

  // 8. Pooled Court Dust / Sparks / Confetti Particles!
  const particles = [];
  const partGeo = new THREE.SphereGeometry(0.11, 6, 5);
  for (let i = 0; i < 96; i++) {
    const m = new THREE.Mesh(
      partGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    );
    m.visible = false;
    arenaGroup.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.4, grow: 1.5, grav: 4.5 });
  }
  let partCursor = 0;

  function spawnParticles(x, y, z, count, colorHex, speed, maxLife, grow = 1.6, grav = 4.5) {
    for (let i = 0; i < count; i++) {
      const p = particles[partCursor % particles.length];
      partCursor++;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.35, y, z + (Math.random() - 0.5) * 0.35);
      p.mesh.scale.setScalar(0.7 + Math.random() * 0.5);
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.opacity = 0.92;
      const a = Math.random() * Math.PI * 2;
      p.vel.set(Math.cos(a) * speed * (0.5 + Math.random()), speed * (0.4 + Math.random() * 0.7), Math.sin(a) * speed * (0.5 + Math.random()));
      p.life = maxLife;
      p.maxLife = maxLife;
      p.grow = grow;
      p.grav = grav;
    }
  }

  function spawnConfettiBurst(centerX = 0, centerZ = 0, count = 42) {
    const confettiColors = [0x38bdf8, 0xf97316, 0xfacc15, 0x22c55e, 0xa855f7, 0xf43f5e, 0xffffff];
    for (let i = 0; i < count; i++) {
      const p = particles[partCursor % particles.length];
      partCursor++;
      p.mesh.visible = true;
      p.mesh.position.set(
        centerX + (Math.random() - 0.5) * 18,
        5.5 + Math.random() * 5.0,
        centerZ + (Math.random() - 0.5) * 12
      );
      p.mesh.scale.set(1.2, 0.5, 1.2);
      p.mesh.material.color.setHex(confettiColors[i % confettiColors.length]);
      p.mesh.material.opacity = 1.0;
      p.vel.set((Math.random() - 0.5) * 3.8, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3.8);
      p.life = 2.6 + Math.random() * 1.1;
      p.maxLife = p.life;
      p.grow = 0.1;
      p.grav = 2.6;
    }
  }

  // 9. Hoops (Right hoop at +COURT.HOOP_X facing -X, Left hoop at -COURT.HOOP_X facing +X)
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

  return {
    hoops,
    hoopReady,
    exteriorGroup,
    announcerGroup,
    getCloudCount: () => clouds.length,
    getCrowdCount: () => N_CROWD,
    getCrowdState: () => crowdState,
    getCrowdMetrics: () => ({ state: crowdState, cheerBoost: crowdCheerBoost, rise: crowdRise, avgJumpY: lastAvgJump, wave: lastWaveSample, arm: lastArmSample }),
    setExteriorVisible(vis) {
      exteriorGroup.visible = vis;
      arenaGroup.visible = !vis;
    },
    setCrowdState(st) {
      crowdState = st;
    },
    triggerCheer(massive = false) {
      crowdCheerBoost = massive ? 4.2 : 3.0;
      crowdState = "cheer";
      spawnConfettiBurst(0, -2, massive ? 56 : 32);
    },
    spawnConfettiBurst,
    triggerRimFlex(side, strength = 0.28) {
      const h = hoops[side];
      if (h) h.rimFlex = Math.max(h.rimFlex, strength);
    },
    spawnCourtDust(x, z, count = 6) {
      spawnParticles(x, 0.08, z, count, 0xe2e8f0, 2.0, 0.36, 2.2, 3.8);
    },
    spawnHitSparks(x, y, z, colorHex = 0xfacc15, count = 12) {
      spawnParticles(x, y, z, count, colorHex, 5.2, 0.48, 0.9, 6.0);
    },
    update(dt) {
      elapsed += dt;
      ribbonTex.offset.x += dt * 0.14;
      if (typeof winMats !== "undefined") {
        winMats.forEach((m, i) => {
          m.opacity = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(elapsed * (1.3 + (i % 5) * 0.35) + i));
        });
      }

      // Item 19: Actively drift cel-shaded clouds across the bright open sky!
      for (const c of clouds) {
        c.mesh.position.x += c.speed * dt;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.7 + c.phase) * 0.32;
        if (c.mesh.position.x > 62) c.mesh.position.x = -62;
      }

      // Animate exterior pennants when exterior building is visible
      if (exteriorGroup.visible) {
        for (const p of pennants) {
          p.flag.rotation.y = Math.sin(elapsed * 5.5 + p.phase) * 0.28;
        }
        for (const c of extClouds) {
          c.mesh.position.x += c.speed * dt;
          if (c.mesh.position.x > 40) c.mesh.position.x = -40;
        }
      }

      // Animate courtside announcers gesturing enthusiastically!
      for (const a of announcerRefs) {
        a.head.rotation.y = Math.sin(elapsed * 3.2 + a.phase) * 0.22;
        a.armL.rotation.x = -0.65 + Math.sin(elapsed * 5.5 + a.phase) * 0.28;
        a.armR.rotation.x = -0.65 + Math.cos(elapsed * 5.5 + a.phase) * 0.28;
      }

      for (const side of ["left", "right"]) {
        const h = hoops[side];
        h.net.update(dt);
        if (h.rimFlex > 0.001) {
          h.rimFlex = Math.max(0, h.rimFlex - dt * 1.15);
          if (h.rimGroup) h.rimGroup.rotation.x = Math.sin(elapsed * 44) * h.rimFlex * 0.72;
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

      // Update pooled particles (dust, hit sparks, confetti)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.life > 0) {
          p.life = Math.max(0, p.life - dt);
          const ratio = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= p.grav * dt;
          if (p.mesh.position.y < 0.05) {
            p.mesh.position.y = 0.05;
            p.vel.multiplyScalar(0.5);
          }
          if (p.grow > 0.2) p.mesh.scale.setScalar(0.6 + (1 - ratio) * p.grow);
          p.mesh.material.opacity = Math.min(1, ratio * 1.3);
          if (p.life <= 0) p.mesh.visible = false;
        }
      }
    },
  };
}
