import * as THREE from "../vendor/three.module.js?v=d70974d-1798460891";

function mat(color, opacity = 0.85) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function ring(inner, outer, color, opacity = 0.85) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 36), mat(color, opacity));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function bolt(color) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.55);
  shape.lineTo(0.16, 0.12);
  shape.lineTo(0.02, 0.12);
  shape.lineTo(0.18, -0.55);
  shape.lineTo(-0.16, -0.02);
  shape.lineTo(-0.02, -0.02);
  shape.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(color, 0.95));
}

export class PowerFx {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.active = false;
    this.preview = false;
    this.id = "";
    this.time = 0;
    this.follow = null;
    this.parts = [];
  }

  clear() {
    while (this.group.children.length) {
      const c = this.group.children.pop();
      c.traverse?.((o) => {
        if (o.geometry) o.geometry.dispose?.();
      });
    }
    this.parts = [];
  }

  show(id, bot, preview = false) {
    this.clear();
    this.id = id || "lightning_dash";
    this.follow = bot;
    this.preview = preview;
    this.active = true;
    this.time = 0;
    this.group.visible = true;
    this._build(this.id);
  }

  hide() {
    this.active = false;
    this.preview = false;
    this.group.visible = false;
  }

  _build(id) {
    const alias = {
      super_speed: "lightning_dash",
      fire_shot: "inferno_cross",
      super_jump: "meteor_dunk",
      forward_teleport: "blink_spin",
      ground_pound: "shockwave_slam",
      time_freeze: "zero_g_sniper",
      magnet_ball: "venom_steal",
      clone_decoy: "blink_spin",
      gravity_pull: "gravity_well",
      ghost: "blink_spin",
      thunder_clap: "lightning_dash",
      ice_trail: "zero_g_sniper",
      orbit_shield: "shockwave_slam",
      rocket_pass: "inferno_cross",
      mirror_step: "blink_spin",
    };
    id = alias[id] || id;
    const g = this.group;
    if (id === "lightning_dash") {
      const ground = ring(0.7, 1.15, 0x22d3ee, 0.9);
      ground.position.y = 0.04;
      g.add(ground);
      this.parts.push({ mesh: ground, kind: "spin", speed: 2.2 });
      for (let i = 0; i < 6; i++) {
        const b = bolt(0x67e8f9);
        const a = (i / 6) * Math.PI * 2;
        b.position.set(Math.cos(a) * 0.85, 1.15, Math.sin(a) * 0.85);
        b.rotation.y = -a;
        g.add(b);
        this.parts.push({ mesh: b, kind: "crackle", phase: i });
      }
    } else if (id === "zero_g_sniper") {
      [0.55, 0.95, 1.35].forEach((r, i) => {
        const rr = ring(r, r + 0.08, i === 1 ? 0xf472b6 : 0x22d3ee, 0.8);
        rr.position.y = 1.3 + i * 0.15;
        rr.rotation.x = Math.PI / 2.4;
        g.add(rr);
        this.parts.push({ mesh: rr, kind: "spin", speed: 1.4 + i });
      });
      const trail = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 28, Math.PI * 1.4), mat(0xf472b6, 0.85));
      trail.position.y = 1.6;
      g.add(trail);
      this.parts.push({ mesh: trail, kind: "spin", speed: -2.4 });
    } else if (id === "meteor_dunk") {
      const aura = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), mat(0xff6a00, 0.28));
      aura.position.y = 1.2;
      g.add(aura);
      this.parts.push({ mesh: aura, kind: "pulse" });
      const shock = ring(1.1, 1.7, 0xf97316, 0.85);
      shock.position.y = 0.05;
      g.add(shock);
      this.parts.push({ mesh: shock, kind: "expand" });
      for (let i = 0; i < 8; i++) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 6), mat(i % 2 ? 0xfacc15 : 0xef4444, 0.85));
        const a = (i / 8) * Math.PI * 2;
        flame.position.set(Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7);
        g.add(flame);
        this.parts.push({ mesh: flame, kind: "flicker", phase: i });
      }
    } else if (id === "blink_spin") {
      for (let i = 0; i < 3; i++) {
        const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 4, 8), mat(0x818cf8, 0.28));
        ghost.position.set((i - 1) * 0.7, 1.15, -0.35 - i * 0.15);
        g.add(ghost);
        this.parts.push({ mesh: ghost, kind: "ghost", phase: i });
      }
      const vortex = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 8, 32), mat(0x6366f1, 0.8));
      vortex.rotation.x = Math.PI / 2;
      vortex.position.y = 0.2;
      g.add(vortex);
      this.parts.push({ mesh: vortex, kind: "spin", speed: 3.2 });
    } else if (id === "shockwave_slam") {
      for (let i = 0; i < 3; i++) {
        const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.85 + i * 0.28, 0.055, 8, 36), mat(0xfacc15, 0.9));
        orbit.rotation.x = Math.PI / 2 + i * 0.45;
        orbit.position.y = 1.05;
        g.add(orbit);
        this.parts.push({ mesh: orbit, kind: "spin", speed: 1.6 + i * 0.7 });
      }
    } else if (id === "inferno_cross") {
      for (let i = 0; i < 3; i++) {
        const corona = ring(0.7 + i * 0.32, 0.86 + i * 0.32, i % 2 ? 0xfde047 : 0xfb923c, 0.85);
        corona.position.y = 0.08 + i * 0.02;
        g.add(corona);
        this.parts.push({ mesh: corona, kind: "pulse", phase: i });
      }
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mat(0xfff7c2, 0.7));
      sun.position.y = 2.35;
      g.add(sun);
      this.parts.push({ mesh: sun, kind: "pulse" });
    } else if (id === "venom_steal") {
      for (let i = 0; i < 5; i++) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 1.8, 8), mat(i % 2 ? 0xef4444 : 0xf97316, 0.7));
        const a = (i / 5) * Math.PI * 2;
        pillar.position.set(Math.cos(a) * 1.05, 0.9, Math.sin(a) * 1.05);
        g.add(pillar);
        this.parts.push({ mesh: pillar, kind: "flicker", phase: i });
      }
      const burst = ring(0.4, 1.3, 0xef4444, 0.75);
      burst.position.y = 0.05;
      g.add(burst);
      this.parts.push({ mesh: burst, kind: "expand" });
    } else if (id === "skyline_leap") {
      for (let i = 0; i < 4; i++) {
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.045, 6, 28, Math.PI * 1.2), mat(0x34d399, 0.9));
        ribbon.position.y = 0.6 + i * 0.35;
        ribbon.rotation.x = 0.6;
        ribbon.rotation.z = i * 0.7;
        g.add(ribbon);
        this.parts.push({ mesh: ribbon, kind: "spin", speed: 2.5 + i * 0.3 });
      }
    } else if (id === "starburst_fade") {
      for (let i = 0; i < 6; i++) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat(0xfda4af, 0.85));
        const a = (i / 6) * Math.PI * 2;
        crystal.position.set(Math.cos(a) * 1.0, 1.1 + (i % 2) * 0.4, Math.sin(a) * 1.0);
        g.add(crystal);
        this.parts.push({ mesh: crystal, kind: "orbit", phase: a, radius: 1.0 });
      }
      const frost = ring(0.8, 1.45, 0xe0f2fe, 0.7);
      frost.position.y = 0.04;
      g.add(frost);
      this.parts.push({ mesh: frost, kind: "pulse" });
    } else {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.25, 18, 14), mat(0xa855f7, 0.22));
      sphere.position.y = 1.15;
      g.add(sphere);
      this.parts.push({ mesh: sphere, kind: "pulse" });
      for (let i = 0; i < 3; i++) {
        const gr = new THREE.Mesh(new THREE.TorusGeometry(0.8 + i * 0.3, 0.05, 8, 32), mat(0xd8b4fe, 0.85));
        gr.rotation.x = Math.PI / 2 + i * 0.5;
        gr.position.y = 1.1;
        g.add(gr);
        this.parts.push({ mesh: gr, kind: "spin", speed: 1.2 + i });
      }
    }
  }

  update(dt) {
    if (!this.active || !this.follow) return;
    this.time += dt;
    const bot = this.follow;
    this.group.position.set(bot.pos.x, bot.y || 0, bot.pos.z);
    this.group.scale.setScalar(this.preview ? (window.innerHeight > window.innerWidth * 1.05 ? 0.5 : 1.05) : 1.85);
    this.group.visible = true;
    for (const p of this.parts) {
      if (p.kind === "spin") p.mesh.rotation.z += dt * p.speed;
      else if (p.kind === "crackle") {
        p.mesh.visible = Math.sin(this.time * 18 + p.phase) > -0.2;
        p.mesh.scale.setScalar(0.85 + Math.abs(Math.sin(this.time * 14 + p.phase)) * 0.4);
      } else if (p.kind === "pulse") {
        p.mesh.scale.setScalar(1 + Math.sin(this.time * 4 + (p.phase || 0)) * 0.12);
      } else if (p.kind === "expand") {
        const k = 1 + (this.time % 1.2) * 0.55;
        p.mesh.scale.setScalar(k);
        p.mesh.material.opacity = Math.max(0.15, 0.9 - (this.time % 1.2) * 0.6);
      } else if (p.kind === "flicker") {
        p.mesh.scale.y = 0.8 + Math.abs(Math.sin(this.time * 9 + p.phase)) * 0.5;
      } else if (p.kind === "ghost") {
        p.mesh.position.x = Math.sin(this.time * 3 + p.phase) * 0.9;
        p.mesh.rotation.y += dt * 2;
      } else if (p.kind === "orbit") {
        const a = p.phase + this.time * 1.8;
        p.mesh.position.x = Math.cos(a) * p.radius;
        p.mesh.position.z = Math.sin(a) * p.radius;
        p.mesh.rotation.y += dt * 2;
      }
    }
  }

  isVisible() {
    return this.active && this.group.visible && this.group.children.length > 0;
  }
}
