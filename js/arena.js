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

  // Stylized instanced cheering crowd heads (cel dots in team/arena colors!)
  const crowdGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const crowdMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const crowdPositions = [];
  const crowdColors = [];
  const palette = [0x38bdf8, 0xfb923c, 0xf8fafc, 0x818cf8, 0xf472b6, 0xfacc15, 0x34d399];
  for (let t = 0; t < 4; t++) {
    const z = -11.2 - t * 1.9;
    const y = 2.0 + t * 1.25;
    for (let x = -17.5; x <= 17.5; x += 1.05) {
      if ((Math.abs(Math.round(x * 7 + t * 13)) % 5) === 0) continue;
      crowdPositions.push(new THREE.Vector3(x + ((t % 2) * 0.35), y, z));
      crowdColors.push(new THREE.Color(palette[(Math.abs(Math.round(x * 3)) + t * 2) % palette.length]));
    }
  }
  const crowdInst = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdPositions.length);
  const dummy = new THREE.Object3D();
  crowdPositions.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.updateMatrix();
    crowdInst.setMatrixAt(i, dummy.matrix);
    crowdInst.setColorAt(i, crowdColors[i]);
  });
  crowdInst.instanceMatrix.needsUpdate = true;
  if (crowdInst.instanceColor) crowdInst.instanceColor.needsUpdate = true;
  arenaGroup.add(crowdInst);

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

  // Load hoop.glb from Blender!
  // In hoop.glb (glTF Y-up), rim is at (0, 3.05, +1.25).
  // Rotating by -PI/2 around Y puts rim at (+1.25, 3.05, 0) -> so place Left hoop root at (-13.90, 0, 0) with rotY = +PI/2?
  // Wait: let's check rotation: local (0, 3.05, +1.25):
  // rotY = +PI/2 => x' = +z = +1.25, z' = -x = 0 => rim at rootX + 1.25. So for Left hoop (rim at -12.65), rootX = -13.90, rotY = +PI/2!
  // rotY = -PI/2 => x' = -z = -1.25, z' = +x = 0 => rim at rootX - 1.25. So for Right hoop (rim at +12.65), rootX = +13.90, rotY = -PI/2!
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

  let crowdCheerBoost = 0;
  let elapsed = 0;

  return {
    hoops,
    hoopReady,
    triggerCheer() {
      crowdCheerBoost = 1.6;
    },
    triggerRimFlex(side, strength = 0.28) {
      const h = hoops[side];
      if (h) h.rimFlex = Math.max(h.rimFlex, strength);
    },
    update(dt) {
      elapsed += dt;
      // Scroll LED ribbon banner smoothly
      ribbonTex.offset.x = (ribbonTex.offset.x + dt * 0.08) % 1;

      // Update dynamic swish nets & rim spring-flex
      for (const side of ["left", "right"]) {
        const h = hoops[side];
        h.net.update(dt);
        if (h.rimFlex > 0.001) {
          h.rimFlex = Math.max(0, h.rimFlex - dt * 1.4);
          if (h.rimGroup) {
            h.rimGroup.rotation.x = Math.sin(elapsed * 38) * h.rimFlex * 0.55;
          }
        } else if (h.rimGroup) {
          h.rimGroup.rotation.x = 0;
        }
      }

      // Subtle cheering bounce on crowd
      if (crowdCheerBoost > 0) {
        crowdCheerBoost = Math.max(0, crowdCheerBoost - dt);
        const hop = Math.abs(Math.sin(elapsed * 14)) * 0.22 * Math.min(1, crowdCheerBoost);
        crowdInst.position.y = hop;
      } else {
        crowdInst.position.y = Math.sin(elapsed * 2.4) * 0.03;
      }
    },
  };
}
