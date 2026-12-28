import * as THREE from "../vendor/three.module.js?v=gfx-1798461483";
import { EffectComposer } from "../vendor/postprocessing/EffectComposer.js?v=gfx-1798461483";
import { RenderPass } from "../vendor/postprocessing/RenderPass.js?v=gfx-1798461483";
import { UnrealBloomPass } from "../vendor/postprocessing/UnrealBloomPass.js?v=gfx-1798461483";
import { OutputPass } from "../vendor/postprocessing/OutputPass.js?v=gfx-1798461483";
import { ShaderPass } from "../vendor/postprocessing/ShaderPass.js?v=gfx-1798461483";

// Graphics upgrade pass: quality tier, procedural instancing, PBR maps,
// planar floor reflection, selective emissive bloom, volumetric shafts, color grading.

export function detectGraphicsTier() {
  let mode = null;
  try { mode = localStorage.getItem("bb-device-mode"); } catch (e) {}
  if (!mode && typeof document !== "undefined" && document.body) mode = document.body.dataset.device || null;
  if (mode === "mobile") return "low";
  if (mode === "computer") return "high";
  const coarse = (navigator.maxTouchPoints || 0) > 0 || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  return coarse || Math.min(window.innerWidth, window.innerHeight) < 700 ? "low" : "high";
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(size, draw, srgb) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Height field -> tangent-space normal map.
function normalFromHeight(size, heightFn, strength) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = heightFn(x / size, y / size);
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len) * 0.5 * 255 + 127;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function makePbrMaps(tier) {
  const S = tier === "high" ? 256 : 128;
  const woodGrain = (u, v) => {
    const plank = Math.floor(v * 12);
    const seam = Math.abs(((v * 12) % 1) - 0.5) > 0.47 ? -0.6 : 0;
    const g = Math.sin((u * 40 + plank * 3.1) * Math.PI * 2 + vnoise(u * 6, v * 30) * 6) * 0.5 + 0.5;
    return g * 0.35 + vnoise(u * 18, v * 90) * 0.4 + seam;
  };
  const woodNormal = normalFromHeight(S, woodGrain, 0.7);
  const woodRough = canvasTexture(S, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const g = woodGrain(x / s, y / s);
      const r = 70 + g * 90;
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = r;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, false);
  woodNormal.repeat.set(3, 2);
  woodRough.repeat.set(3, 2);

  const brushed = (u, v) => vnoise(u * 4, v * 160) * 0.7 + vnoise(u * 2, v * 60) * 0.3;
  const metalNormal = normalFromHeight(S, brushed, 1.2);
  const metalRough = canvasTexture(S, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const r = 60 + brushed(x / s, y / s) * 70;
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = r;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, false);

  const concrete = (u, v) => vnoise(u * 24, v * 24) * 0.6 + vnoise(u * 70, v * 70) * 0.4;
  const standNormal = normalFromHeight(S, concrete, 1.6);
  const standRough = canvasTexture(S, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const r = 170 + concrete(x / s, y / s) * 70;
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = r;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, false);
  standNormal.repeat.set(6, 2);
  standRough.repeat.set(6, 2);

  const glassNormal = normalFromHeight(S, (u, v) => vnoise(u * 3, v * 3) * 0.5 + Math.sin(u * 60) * 0.02, 0.4);
  return { woodNormal, woodRough, metalNormal, metalRough, standNormal, standRough, glassNormal };
}

function applyPbr(scene, arena, maps) {
  const floor = scene.getObjectByName("courtFloor");
  if (floor && floor.material) {
    const m = floor.material;
    m.normalMap = maps.woodNormal;
    m.normalScale = new THREE.Vector2(0.22, 0.22);
    m.roughness = 0.62;
    m.metalness = 0.04;
    m.needsUpdate = true;
  }
  const standColors = new Set([0x1a2744, 0x223256, 0x141f38, 0x16223b, 0x334155]);
  scene.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return;
    if (o.name === "courtFloor") return;
    const hex = o.material.color ? o.material.color.getHex() : -1;
    if (standColors.has(hex)) {
      o.material.normalMap = maps.standNormal;
      o.material.normalScale = new THREE.Vector2(0.5, 0.5);
      o.material.roughnessMap = maps.standRough;
      o.material.roughness = 0.9;
      o.material.metalness = 0.02;
      o.material.needsUpdate = true;
    }
  });
  const upgradeHoops = () => {
    scene.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mn = o.material.name || "";
      if (mn === "RimMat" && !o.userData.pbr) {
        o.userData.pbr = true;
        const m = o.material;
        m.metalness = 0.85;
        m.roughness = 0.32;
        m.roughnessMap = maps.metalRough;
        m.normalMap = maps.metalNormal;
        m.normalScale = new THREE.Vector2(0.25, 0.25);
        m.needsUpdate = true;
      } else if (mn === "PoleMat" && !o.userData.pbr) {
        o.userData.pbr = true;
        o.material.metalness = 0.8;
        o.material.roughness = 0.38;
        o.material.roughnessMap = maps.metalRough;
        o.material.needsUpdate = true;
      } else if (mn === "GlassMat" && !o.userData.pbr) {
        o.userData.pbr = true;
        const old = o.material;
        const glass = new THREE.MeshPhysicalMaterial({
          color: old.color ? old.color.clone() : new THREE.Color(0xd9f0ff),
          metalness: 0.0,
          roughness: 0.06,
          transmission: 0.0,
          transparent: true,
          opacity: 0.42,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          reflectivity: 0.9,
          normalMap: maps.glassNormal,
          normalScale: new THREE.Vector2(0.08, 0.08),
          side: THREE.DoubleSide,
        });
        glass.name = "GlassMat";
        o.material = glass;
      }
    });
  };
  if (arena && arena.hoopReady && arena.hoopReady.then) arena.hoopReady.then(upgradeHoops);
  else upgradeHoops();
}

// ---------- Planar reflection (three.js Reflector approach) ----------
class FloorReflector extends THREE.Mesh {
  constructor(geometry, opts) {
    super(geometry);
    this.isReflector = true;
    const scope = this;
    const textureWidth = opts.textureWidth || 512;
    const textureHeight = opts.textureHeight || 512;
    const clipBias = 0.003;
    const reflectorPlane = new THREE.Plane();
    const normal = new THREE.Vector3();
    const reflectorWorldPosition = new THREE.Vector3();
    const cameraWorldPosition = new THREE.Vector3();
    const rotationMatrix = new THREE.Matrix4();
    const lookAtPosition = new THREE.Vector3(0, 0, -1);
    const clipPlane = new THREE.Vector4();
    const view = new THREE.Vector3();
    const target = new THREE.Vector3();
    const q = new THREE.Vector4();
    const textureMatrix = new THREE.Matrix4();
    const virtualCamera = new THREE.PerspectiveCamera();
    const renderTarget = new THREE.WebGLRenderTarget(textureWidth, textureHeight, { samples: 0, type: THREE.HalfFloatType });
    const material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: renderTarget.texture },
        textureMatrix: { value: textureMatrix },
        opacity: { value: opts.opacity },
        tint: { value: new THREE.Color(opts.color || 0xbfd4ff) },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 vUvR;
        varying vec3 vWorld;
        void main() {
          vUvR = textureMatrix * vec4(position, 1.0);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float opacity;
        uniform vec3 tint;
        varying vec4 vUvR;
        varying vec3 vWorld;
        void main() {
          vec4 refl = texture2DProj(tDiffuse, vUvR);
          // Fade reflection toward the sidelines so the painted floor stays readable.
          float edge = 1.0 - smoothstep(9.0, 13.5, abs(vWorld.z));
          float a = opacity * edge;
          gl_FragColor = vec4(refl.rgb * tint, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.material = material;
    this.renderTarget = renderTarget;
    this.onBeforeRender = function (renderer, scene, camera) {
      scope.userData.frame = (scope.userData.frame || 0) + 1;
      if (scope.userData.frame % 2 === 0 && scope.userData.rendered) return;
      scope.userData.rendered = true;
      reflectorWorldPosition.setFromMatrixPosition(scope.matrixWorld);
      cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
      rotationMatrix.extractRotation(scope.matrixWorld);
      normal.set(0, 0, 1);
      normal.applyMatrix4(rotationMatrix);
      view.subVectors(reflectorWorldPosition, cameraWorldPosition);
      if (view.dot(normal) > 0) return;
      view.reflect(normal).negate();
      view.add(reflectorWorldPosition);
      rotationMatrix.extractRotation(camera.matrixWorld);
      lookAtPosition.set(0, 0, -1);
      lookAtPosition.applyMatrix4(rotationMatrix);
      lookAtPosition.add(cameraWorldPosition);
      target.subVectors(reflectorWorldPosition, lookAtPosition);
      target.reflect(normal).negate();
      target.add(reflectorWorldPosition);
      virtualCamera.position.copy(view);
      virtualCamera.up.set(0, 1, 0);
      virtualCamera.up.applyMatrix4(rotationMatrix);
      virtualCamera.up.reflect(normal);
      virtualCamera.lookAt(target);
      virtualCamera.far = camera.far;
      virtualCamera.updateMatrixWorld();
      virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
      textureMatrix.set(0.5, 0.0, 0.0, 0.5, 0.0, 0.5, 0.0, 0.5, 0.0, 0.0, 0.5, 0.5, 0.0, 0.0, 0.0, 1.0);
      textureMatrix.multiply(virtualCamera.projectionMatrix);
      textureMatrix.multiply(virtualCamera.matrixWorldInverse);
      textureMatrix.multiply(scope.matrixWorld);
      reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
      reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
      clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
      const projectionMatrix = virtualCamera.projectionMatrix;
      q.x = (Math.sign(clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
      q.y = (Math.sign(clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
      q.z = -1.0;
      q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];
      clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
      projectionMatrix.elements[2] = clipPlane.x;
      projectionMatrix.elements[6] = clipPlane.y;
      projectionMatrix.elements[10] = clipPlane.z + 1.0 - clipBias;
      projectionMatrix.elements[14] = clipPlane.w;
      const currentRenderTarget = renderer.getRenderTarget();
      const currentXrEnabled = renderer.xr.enabled;
      const currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;
      scope.visible = false;
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, virtualCamera);
      renderer.xr.enabled = currentXrEnabled;
      renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
      renderer.setRenderTarget(currentRenderTarget);
      const vp = camera.viewport;
      if (vp !== undefined) renderer.state.viewport(vp);
      scope.visible = true;
    };
  }
}

// ---------- Procedural instancing ----------
function addInstances(scene, tier) {
  const rand = rng(20261228);
  const group = new THREE.Group();
  group.name = "gfxInstances";
  scene.add(group);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const low = tier === "low";
  let flickTick = 0;

  // Seats on the stand tiers (far sideline 4 tiers, baseline 3 tiers each side)
  const seatPos = [];
  for (let t = 0; t < 4; t++) {
    const z = -16.4 - t * 2.15;
    const y = 0.85 + t * 1.25 + 0.6;
    for (let x = -27; x <= 27; x += low ? 1.7 : 0.95) {
      if (Math.abs(x) < 0.8 || Math.abs(Math.abs(x) - 13.8) < 0.8) continue;
      seatPos.push([x, y, z + 0.35, 0]);
    }
  }
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const x = side * (25.8 + t * 2.15);
      const y = 0.95 + t * 1.25 + 0.6;
      for (let z = -17; z <= 15; z += low ? 1.8 : 1.0) seatPos.push([x - side * 0.35, y, z, side < 0 ? Math.PI / 2 : -Math.PI / 2]);
    }
  }
  const seatGeo = new THREE.BoxGeometry(0.62, 0.5, 0.5);
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
  const seats = new THREE.InstancedMesh(seatGeo, seatMat, seatPos.length);
  seats.name = "instancedSeats";
  const seatPalette = [0x1d4ed8, 0x1e40af, 0x2563eb, 0x0f766e, 0xb45309, 0x334155];
  seatPos.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.rotation.set(0, p[3], 0);
    const s = 0.9 + rand() * 0.2;
    dummy.scale.set(s, 0.85 + rand() * 0.3, s);
    dummy.updateMatrix();
    seats.setMatrixAt(i, dummy.matrix);
    col.setHex(seatPalette[Math.floor(rand() * seatPalette.length)]);
    col.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    seats.setColorAt(i, col);
  });
  seats.instanceMatrix.needsUpdate = true;
  if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
  group.add(seats);

  // Stadium light fixtures: lamp heads on the four corner rigs, instanced with slight variation
  const towers = [[-28, -23.2], [28, -23.2], [-28, 15.6], [28, 15.6]];
  const perTower = low ? 4 : 8;
  const lampGeo = new THREE.BoxGeometry(0.62, 0.5, 0.3);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff1c2, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.2 });
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, towers.length * perTower);
  lamps.name = "instancedStadiumLights";
  lamps.userData.bloom = true;
  let li = 0;
  towers.forEach(([tx, tz]) => {
    const yaw = Math.atan2(-tx, -tz);
    for (let k = 0; k < perTower; k++) {
      const cols = perTower / 2;
      const cx = ((k % cols) - (cols - 1) / 2) * 0.78;
      const cy = (Math.floor(k / cols) - 0.5) * 0.62;
      const ox = Math.cos(yaw) * cx;
      const oz = -Math.sin(yaw) * cx;
      dummy.position.set(tx * 0.965 + ox, 16.2 + cy, tz * 0.965 + oz);
      dummy.rotation.set(-0.35, yaw, 0);
      dummy.scale.setScalar(0.9 + rand() * 0.25);
      dummy.updateMatrix();
      lamps.setMatrixAt(li, dummy.matrix);
      col.setHSL(0.12 + rand() * 0.04, 0.6, 0.85 + rand() * 0.1);
      lamps.setColorAt(li, col);
      li++;
    }
  });
  lamps.instanceMatrix.needsUpdate = true;
  group.add(lamps);

  // City buildings and windows around the arena (replace the flat skyline boxes)
  const oldSky = scene.getObjectByName("citySkyline");
  if (oldSky) oldSky.visible = false;
  const NB = low ? 30 : 56;
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.15 });
  const buildings = new THREE.InstancedMesh(bGeo, bMat, NB);
  buildings.name = "instancedCityBuildings";
  const winGeo = new THREE.PlaneGeometry(0.5, 0.75);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
  const windows = [];
  for (let i = 0; i < NB; i++) {
    const ang = (i / NB) * Math.PI * 2 + rand() * 0.05;
    const rad = 76 + rand() * 10;
    const w = 3 + rand() * 4.5;
    const d = 3 + rand() * 3;
    const h = 7 + rand() * 20;
    const x = Math.sin(ang) * rad, z = Math.cos(ang) * rad;
    dummy.position.set(x, h * 0.5 - 2, z);
    dummy.rotation.set(0, ang + Math.PI, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    buildings.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.62 + rand() * 0.05, 0.35, 0.06 + rand() * 0.05);
    buildings.setColorAt(i, col);
    const cols = Math.max(2, Math.floor(w / 1.3));
    const rows = Math.max(2, Math.floor(h / 2.0));
    const fx = -Math.sin(ang), fz = -Math.cos(ang); // toward arena
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rand() < 0.35) continue;
        const lx = (c - (cols - 1) / 2) * (w / cols);
        const wx = x + fx * (d * 0.5 + 0.05) + Math.cos(ang) * lx;
        const wz = z + fz * (d * 0.5 + 0.05) - Math.sin(ang) * lx;
        windows.push({ x: wx, y: 0.2 + r * 1.9, z: wz, yaw: ang + Math.PI, phase: rand() * Math.PI * 2, warm: rand() < 0.6 });
      }
    }
  }
  buildings.instanceMatrix.needsUpdate = true;
  group.add(buildings);
  const winInst = new THREE.InstancedMesh(winGeo, winMat, Math.max(1, windows.length));
  winInst.name = "instancedCityWindows";
  winInst.userData.bloom = true;
  windows.forEach((wd, i) => {
    dummy.position.set(wd.x, wd.y, wd.z);
    dummy.rotation.set(0, wd.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    winInst.setMatrixAt(i, dummy.matrix);
    col.setHex(wd.warm ? 0xffd98a : 0x9cc8ff);
    winInst.setColorAt(i, col);
  });
  winInst.instanceMatrix.needsUpdate = true;
  group.add(winInst);

  // Exterior skyline: replace many individual window meshes with one instanced mesh
  const extCity = scene.getObjectByName("exteriorCitySkyline");
  if (extCity) {
    const wins = extCity.children.filter((c) => c.isMesh && c.geometry && c.geometry.type === "PlaneGeometry");
    if (wins.length) {
      const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.8), new THREE.MeshBasicMaterial({ color: 0xffffff }), wins.length);
      inst.name = "instancedExteriorWindows";
      inst.userData.bloom = true;
      extCity.updateMatrixWorld(true);
      wins.forEach((wn, i) => {
        wn.updateMatrix();
        inst.setMatrixAt(i, wn.matrix);
        inst.setColorAt(i, wn.material.color);
        wn.visible = false;
      });
      inst.instanceMatrix.needsUpdate = true;
      extCity.add(inst);
    }
  }

  // Crowd variation: slight per-spectator scale and body tint offsets
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.parent === group) return;
    if (!o.parent || o.parent.type !== "Group") return;
  });

  return {
    group,
    windows,
    winInst,
    update(time) {
      // Window flicker with per-window animation offsets (throttled to save CPU)
      flickTick++;
      if (flickTick % 6 !== 0) return;
      if (!winInst.instanceColor) return;
      const step = low ? 3 : 1;
      for (let i = 0; i < windows.length; i += step) {
        const wd = windows[i];
        const f = 0.72 + 0.28 * Math.sin(time * (0.6 + (i % 5) * 0.17) + wd.phase);
        col.setHex(wd.warm ? 0xffd98a : 0x9cc8ff).multiplyScalar(f * 1.25);
        winInst.setColorAt(i, col);
      }
      winInst.instanceColor.needsUpdate = true;
    },
  };
}

function varyCrowd(scene) {
  // Procedural scale/color variation is applied on top of the existing crowd instances
  // by tinting body instances; animation offsets already vary by seat angle.
  const rand = rng(77);
  scene.traverse((o) => {
    if (!o.isInstancedMesh) return;
    if (!(o.geometry && o.geometry.type === "CylinderGeometry")) return;
    if (o.userData.varied) return;
    const p = o.geometry.parameters || {};
    if (Math.abs((p.height || 0) - 0.64) > 0.001) return;
    o.userData.varied = true;
    const c = new THREE.Color();
    for (let i = 0; i < o.count; i++) {
      c.setHSL(0.62, 0.25, 0.05 + rand() * 0.08);
      o.setColorAt(i, c);
    }
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
  });
}

// ---------- Volumetric shafts ----------
function addShafts(scene, tier) {
  const shafts = new THREE.Group();
  shafts.name = "volumetricShafts";
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe6b8) },
      uOpacity: { value: tier === "high" ? 0.16 : 0.11 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUvS;
      varying vec3 vNS;
      varying vec3 vVS;
      void main() {
        vUvS = uv;
        vNS = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vVS = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUvS;
      varying vec3 vNS;
      varying vec3 vVS;
      void main() {
        float facing = abs(dot(normalize(vNS), normalize(vVS)));
        float soft = pow(facing, 1.6);
        float along = smoothstep(0.0, 0.25, vUvS.y) * (1.0 - smoothstep(0.55, 1.0, vUvS.y) * 0.85);
        float shimmer = 0.9 + 0.1 * sin(uTime * 0.8 + vUvS.x * 18.0);
        float a = uOpacity * soft * along * shimmer;
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const towers = [[-28, -23.2], [28, -23.2], [-28, 15.6], [28, 15.6]];
  const geo = new THREE.ConeGeometry(7.5, 1, 24, 1, true);
  towers.forEach(([tx, tz], idx) => {
    const apex = new THREE.Vector3(tx * 0.965, 16.0, tz * 0.965);
    const base = new THREE.Vector3(tx * 0.18, 0.0, tz * 0.12);
    const dir = new THREE.Vector3().subVectors(apex, base);
    const len = dir.length();
    const cone = new THREE.Mesh(geo, mat);
    cone.scale.set(1, len, 1);
    cone.position.copy(apex).add(base).multiplyScalar(0.5);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    cone.name = "lightShaft";
    cone.renderOrder = 5;
    if (tier === "low" && idx > 1) cone.visible = true;
    shafts.add(cone);
  });
  // Overhead rig shafts above the court
  [[-12, 0], [0, 0], [12, 0]].forEach(([sx, sz]) => {
    const apex = new THREE.Vector3(sx, 22, sz + 2);
    const base = new THREE.Vector3(sx, 0, sz);
    const dir = new THREE.Vector3().subVectors(apex, base);
    const len = dir.length();
    const cone = new THREE.Mesh(geo, mat);
    cone.scale.set(0.75, len, 0.75);
    cone.position.copy(apex).add(base).multiplyScalar(0.5);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    cone.name = "lightShaft";
    cone.renderOrder = 5;
    shafts.add(cone);
  });
  scene.add(shafts);
  return { shafts, mat };
}

// ---------- Selective bloom + grading ----------
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uLift: { value: new THREE.Vector3(-0.015, 0.0, 0.025) },
    uGamma: { value: new THREE.Vector3(1.0, 1.0, 1.02) },
    uGain: { value: new THREE.Vector3(1.05, 1.0, 0.94) },
    uSat: { value: 1.08 },
    uContrast: { value: 1.06 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;
    uniform float uSat;
    uniform float uContrast;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Teal shadows, warm orange highlights (night arena look)
      vec3 shadowTint = vec3(0.86, 0.98, 1.08);
      vec3 highTint = vec3(1.07, 0.99, 0.88);
      col *= mix(shadowTint, highTint, smoothstep(0.12, 0.8, l));
      col = col * uGain + uLift * (1.0 - col);
      col = pow(max(col, 0.0), 1.0 / uGamma);
      col = (col - 0.5) * uContrast + 0.5;
      float g = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(g), col, uSat);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

const AddBloomShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    uStrength: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tBloom;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 bloom = texture2D(tBloom, vUv).rgb;
      gl_FragColor = vec4(base.rgb + bloom * uStrength, base.a);
    }`,
};

export function createGraphicsPipeline(renderer, scene, camera, tier) {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const bloomScale = tier === "high" ? 0.5 : 0.35;
  const bloomComposer = new EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  const bloomCam = camera.clone();
  bloomCam.layers.set(1);
  bloomComposer.addPass(new RenderPass(scene, bloomCam));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x * bloomScale, size.y * bloomScale), tier === "high" ? 1.15 : 0.9, 0.55, 0.0);
  bloomComposer.addPass(bloomPass);
  bloomComposer.setPixelRatio(pr * bloomScale);
  bloomComposer.setSize(size.x, size.y);

  const finalComposer = new EffectComposer(renderer);
  finalComposer.addPass(new RenderPass(scene, camera));
  const addPass = new ShaderPass(AddBloomShader);
  addPass.uniforms.tBloom.value = bloomComposer.readBuffer.texture;
  addPass.uniforms.uStrength.value = tier === "high" ? 0.85 : 0.7;
  addPass.needsSwap = true;
  finalComposer.addPass(addPass);
  finalComposer.addPass(new OutputPass());
  finalComposer.addPass(new ShaderPass(GradeShader));

  let frame = 0;

  function markBloom() {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      let bloom = !!(o.userData && (o.userData.bloom || o.userData.bloomRoot));
      if (!bloom) {
        const n = (o.name || "") + " " + ((o.material && o.material.name) || "");
        if (/scarf|ribbon/i.test(n)) bloom = true;
      }
      if (!bloom) {
        let p = o.parent;
        while (p) {
          if ((p.userData && p.userData.bloomRoot) || /ribbon/i.test(p.name || "")) { bloom = true; break; }
          p = p.parent;
        }
      }
      if (bloom) { o.userData.bloom = true; o.layers.enable(1); }
    });
  }

  return {
    bloomComposer,
    finalComposer,
    setSize(w, h) {
      finalComposer.setSize(w, h);
      bloomComposer.setSize(w, h);
    },
    render() {
      frame++;
      if (frame % 30 === 1) markBloom();
      // Selective bloom: render only layer 1 (emissive sources) into the bloom composer.
      bloomCam.copy(camera);
      bloomCam.layers.set(1);
      const bg = scene.background;
      const fog = scene.fog;
      scene.background = null;
      scene.fog = null;
      const clear = renderer.getClearColor(new THREE.Color());
      renderer.setClearColor(0x000000, 1);
      bloomComposer.render();
      renderer.setClearColor(clear, 1);
      scene.background = bg;
      scene.fog = fog;
      addPass.uniforms.tBloom.value = bloomPass.renderTargetsHorizontal[0].texture;
      finalComposer.render();
    },
  };
}

export function installGraphics(scene, arena, renderer) {
  const tier = detectGraphicsTier();
  scene.userData.gfxTier = tier;
  if (tier === "low") renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  else renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const maps = makePbrMaps(tier);
  applyPbr(scene, arena, maps);
  const inst = addInstances(scene, tier);
  varyCrowd(scene);
  const shafts = addShafts(scene, tier);

  let reflector = null;
  if (tier === "high") {
    const floor = scene.getObjectByName("courtFloor");
    const w = floor ? floor.geometry.parameters.width : 47;
    const d = floor ? floor.geometry.parameters.height : 28;
    reflector = new FloorReflector(new THREE.PlaneGeometry(w, d), { textureWidth: 512, textureHeight: 512, opacity: 0.2 });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = 0.006;
    reflector.name = "courtReflector";
    scene.add(reflector);
    if (floor && floor.material) {
      floor.material.roughness = 0.7;
      floor.material.metalness = 0.0;
    }
  }

  // Mark known emissive sources
  scene.traverse((o) => {
    const n = o.name || "";
    if (/ribbon/i.test(n)) o.userData.bloom = true;
  });

  const clock = { t: 0 };
  return {
    tier,
    reflector,
    update(dt) {
      clock.t += dt;
      // Instances, shafts and the floor reflector live on the scene, so hide them
      // while the exterior cutscene hides the arena.
      const ext = !!(arena && arena.exteriorGroup && arena.exteriorGroup.visible);
      inst.group.visible = !ext;
      shafts.shafts.visible = !ext;
      if (reflector) reflector.visible = !ext;
      inst.update(clock.t);
      shafts.mat.uniforms.uTime.value = clock.t;
    },
  };
}
