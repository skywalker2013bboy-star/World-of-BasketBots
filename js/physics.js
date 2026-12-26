import * as THREE from "../vendor/three.module.js";
import { COURT } from "./arena.js";

export const BALL_R = 0.145;
export const GRAVITY = -21.5;

export class BasketballPhysics {
  constructor(scene, ballTemplate, sound, arena) {
    this.scene = scene;
    this.sound = sound;
    this.arena = arena;

    this.group = new THREE.Group();
    this.mesh = ballTemplate.clone(true);
    this.group.add(this.mesh);
    scene.add(this.group);

    // Ball ground shadow
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 16),
      new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.014;
    scene.add(sh);
    this.shadow = sh;

    // Glowing trail spheres for charged shots, dunks & combos!
    this.trailCount = 14;
    this.trailMeshes = [];
    this.trailHistory = [];
    for (let i = 0; i < this.trailCount; i++) {
      const t = 1 - i / this.trailCount;
      const tm = new THREE.Mesh(
        new THREE.SphereGeometry(BALL_R * (0.28 + t * 0.58), 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      scene.add(tm);
      this.trailMeshes.push(tm);
      this.trailHistory.push(new THREE.Vector3(0, -10, 0));
    }
    this.trailActive = 0;
    this.trailColor = new THREE.Color(0x38bdf8);

    // Shockwave ring for dunks!
    this.shockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.42, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.shockRing.rotation.x = -Math.PI / 2;
    scene.add(this.shockRing);
    this.shockTimer = 0;

    // Core physics state
    this.pos = new THREE.Vector3(0, 1.5, 0);
    this.vel = new THREE.Vector3();
    this.angVel = new THREE.Vector3(0, 8, 0);
    this.holder = null;       // StickmanBot or null
    this.lastShooter = null;
    this.shotTeam = null;
    this.shotPoints = 2;
    this.isShotInFlight = false;
    this.isPassInFlight = false;
    this.passTarget = null;
    this.scoredThisFlight = false;
    this.prevY = 1.5;
    this.squash = 0;
    this.pickupLockout = 0;
    this.lastBounceSfx = 0;
  }

  setTrail(duration, hexColor = 0x38bdf8) {
    this.trailActive = Math.max(this.trailActive, duration);
    this.trailColor.setHex(hexColor);
  }

  triggerShockwave(pos, hexColor = 0x38bdf8) {
    this.shockRing.position.set(pos.x, pos.y, pos.z);
    this.shockRing.material.color.setHex(hexColor);
    this.shockTimer = 0.45;
  }

  // Solve ballistic velocity to reach target hoop with clean high arc
  launchShot(shooter, targetRimPos, accuracyError = 0, isThree = false, isPerfect = false) {
    this.holder = null;
    this.lastShooter = shooter;
    this.shotTeam = shooter.team;
    this.shotPoints = isThree ? 3 : 2;
    this.isShotInFlight = true;
    this.isPassInFlight = false;
    this.passTarget = null;
    this.scoredThisFlight = false;
    this.pickupLockout = 0.35;

    const start = this.pos.clone();
    // Apply slight realistic error offset when not a perfect green release
    const aim = targetRimPos.clone();
    if (!isPerfect && Math.abs(accuracyError) > 0.001) {
      const dirToRim = new THREE.Vector3(aim.x - start.x, 0, aim.z - start.z).normalize();
      const side = new THREE.Vector3(-dirToRim.z, 0, dirToRim.x);
      aim.addScaledVector(dirToRim, accuracyError * 0.34);
      aim.addScaledVector(side, (Math.random() - 0.5) * Math.abs(accuracyError) * 0.22);
    }

    const dist = Math.hypot(aim.x - start.x, aim.z - start.z);
    const peakY = Math.max(start.y + 1.2, COURT.RIM_Y + 1.35 + Math.min(1.6, dist * 0.14));
    const g = -GRAVITY; // positive 21.5
    const vy = Math.sqrt(2 * g * Math.max(0.4, peakY - start.y));
    const tUp = vy / g;
    const tDown = Math.sqrt(2 * Math.max(0.15, peakY - aim.y) / g);
    const T = Math.max(0.42, tUp + tDown);

    this.vel.set(
      (aim.x - start.x) / T,
      vy,
      (aim.z - start.z) / T
    );

    // Crisp backspin around horizontal perpendicular axis!
    const horiz = new THREE.Vector3(this.vel.x, 0, this.vel.z).normalize();
    this.angVel.set(-horiz.z * 16, 0, horiz.x * 16);

    if (isPerfect) {
      this.setTrail(T + 0.35, 0x38bdf8);
    } else {
      this.setTrail(T * 0.75, 0xfb923c);
    }
  }

  launchPass(passer, targetBot) {
    this.holder = null;
    this.lastShooter = passer;
    this.isShotInFlight = false;
    this.isPassInFlight = true;
    this.passTarget = targetBot;
    this.pickupLockout = 0.14;

    const start = this.pos.clone();
    const targetPos = targetBot.pos.clone().add(new THREE.Vector3(0, 1.15, 0));
    // Lead target slightly
    targetPos.addScaledVector(targetBot.vel, 0.22);
    const dist = start.distanceTo(targetPos);
    const T = Math.max(0.18, Math.min(0.55, dist / 16.5));
    const g = -GRAVITY;
    this.vel.set(
      (targetPos.x - start.x) / T,
      (targetPos.y - start.y + 0.5 * g * T * T) / T,
      (targetPos.z - start.z) / T
    );
    this.angVel.set(4, 12, 4);
    this.setTrail(T, passer.team === "blue" ? 0x38bdf8 : 0xfb923c);
    this.sound.playPass();
  }

  slamDunk(dunker, rimSide) {
    const hoop = this.arena.hoops[rimSide];
    this.holder = null;
    this.lastShooter = dunker;
    this.shotTeam = dunker.team;
    this.shotPoints = 2;
    this.isShotInFlight = true;
    this.isPassInFlight = false;
    this.scoredThisFlight = false;
    this.pickupLockout = 0.55;

    this.pos.set(hoop.rimPos.x, hoop.rimPos.y + 0.18, hoop.rimPos.z);
    this.vel.set(0, -10.5, 0);
    this.angVel.set(14, 0, 14);
    this.arena.triggerRimFlex(rimSide, 0.42);
    hoop.net.triggerSwish(0, 0);
    this.triggerShockwave(hoop.rimPos, dunker.team === "blue" ? 0x38bdf8 : 0xf97316);
    this.setTrail(0.55, 0xfacc15);
    this.sound.playDunkBoom();
  }

  update(dt, onScoreCallback) {
    if (this.pickupLockout > 0) this.pickupLockout = Math.max(0, this.pickupLockout - dt);
    if (this.lastBounceSfx > 0) this.lastBounceSfx = Math.max(0, this.lastBounceSfx - dt);

    // Update squash-and-stretch recovery
    if (this.squash > 0.001) {
      this.squash = Math.max(0, this.squash - dt * 5.5);
      const sy = 1 - this.squash * 0.24;
      const sxz = 1 + this.squash * 0.14;
      this.mesh.scale.set(sxz, sy, sxz);
    } else {
      this.mesh.scale.set(1, 1, 1);
    }

    // Update shockwave ring
    if (this.shockTimer > 0) {
      this.shockTimer = Math.max(0, this.shockTimer - dt);
      const p = 1 - this.shockTimer / 0.45;
      this.shockRing.scale.setScalar(1 + p * 6.5);
      this.shockRing.material.opacity = (1 - p) * 0.85;
    } else {
      this.shockRing.material.opacity = 0;
    }

    // If held by a player, position is driven by game loop (dribble / spin / dunk); still spin mesh!
    if (this.holder) {
      this.mesh.rotation.x += this.angVel.x * dt;
      this.mesh.rotation.y += this.angVel.y * dt;
      this.mesh.rotation.z += this.angVel.z * dt;
      this.group.position.copy(this.pos);
      this._updateShadowAndTrail(dt);
      return;
    }

    // Free-flight physics with substeps for rock-solid rim/backboard collision
    const subSteps = 3;
    const sdt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.prevY = this.pos.y;
      this.vel.y += GRAVITY * sdt;
      this.pos.addScaledVector(this.vel, sdt);

      // Floor bounce
      if (this.pos.y < BALL_R) {
        this.pos.y = BALL_R;
        if (this.vel.y < -1.1) {
          const impact = Math.min(1, Math.abs(this.vel.y) / 11);
          this.vel.y = -this.vel.y * 0.74;
          this.vel.x *= 0.88;
          this.vel.z *= 0.88;
          this.squash = Math.min(1, impact * 0.9);
          if (this.lastBounceSfx <= 0) {
            this.sound.playBounce(impact);
            this.lastBounceSfx = 0.08;
          }
        } else {
          this.vel.y = 0;
          this.vel.x *= 0.96;
          this.vel.z *= 0.96;
        }
        this.isPassInFlight = false;
      }

      // Soft court boundary containment so ball never leaves arena
      const maxX = COURT.HALF_W + 0.8;
      const maxZ = COURT.HALF_D + 0.8;
      if (this.pos.x > maxX) { this.pos.x = maxX; this.vel.x = -Math.abs(this.vel.x) * 0.65; }
      if (this.pos.x < -maxX) { this.pos.x = -maxX; this.vel.x = Math.abs(this.vel.x) * 0.65; }
      if (this.pos.z > maxZ) { this.pos.z = maxZ; this.vel.z = -Math.abs(this.vel.z) * 0.65; }
      if (this.pos.z < -maxZ) { this.pos.z = -maxZ; this.vel.z = Math.abs(this.vel.z) * 0.65; }

      // Backboard & Rim Collisions for both hoops
      for (const side of ["right", "left"]) {
        const hoop = this.arena.hoops[side];
        const sign = side === "right" ? 1 : -1;

        // 1. Backboard plane collision (X = ±13.02, Y in [2.82, 3.90], Z in [-0.91, 0.91])
        if (this.pos.y >= 2.75 && this.pos.y <= 3.98 && Math.abs(this.pos.z) <= 0.96) {
          const boardFaceX = sign * (COURT.BACKBOARD_X - 0.04);
          const distToBoard = (this.pos.x - boardFaceX) * sign;
          if (distToBoard > -BALL_R && distToBoard < 0.25 && this.vel.x * sign > 0) {
            this.pos.x = boardFaceX - sign * BALL_R;
            this.vel.x = -this.vel.x * 0.62;
            this.vel.z *= 0.86;
            this.sound.playBackboard();
          }
        }

        // 2. Torus Rim Collision
        const rx = this.pos.x - hoop.rimPos.x;
        const ry = this.pos.y - hoop.rimPos.y;
        const rz = this.pos.z - hoop.rimPos.z;
        const horizDist = Math.hypot(rx, rz);

        if (Math.abs(ry) < 0.35 && horizDist < COURT.RIM_R + BALL_R + 0.06) {
          // Nearest point on the rim circle of radius RIM_R
          const nx = horizDist > 0.0001 ? rx / horizDist : 1;
          const nz = horizDist > 0.0001 ? rz / horizDist : 0;
          const nearestX = hoop.rimPos.x + nx * COURT.RIM_R;
          const nearestY = hoop.rimPos.y;
          const nearestZ = hoop.rimPos.z + nz * COURT.RIM_R;

          const dx = this.pos.x - nearestX;
          const dy = this.pos.y - nearestY;
          const dz = this.pos.z - nearestZ;
          const d = Math.hypot(dx, dy, dz);
          const minDist = BALL_R + 0.018;

          if (d < minDist && d > 0.0001) {
            const cx = dx / d, cy = dy / d, cz = dz / d;
            this.pos.x = nearestX + cx * minDist;
            this.pos.y = nearestY + cy * minDist;
            this.pos.z = nearestZ + cz * minDist;

            const vn = this.vel.x * cx + this.vel.y * cy + this.vel.z * cz;
            if (vn < 0) {
              const e = 0.56;
              this.vel.x -= (1 + e) * vn * cx;
              this.vel.y -= (1 + e) * vn * cy;
              this.vel.z -= (1 + e) * vn * cz;
              this.arena.triggerRimFlex(side, Math.min(0.24, Math.abs(vn) * 0.03));
              if (this.lastBounceSfx <= 0) {
                this.sound.playRimClank(Math.min(1, Math.abs(vn) / 8));
                this.lastBounceSfx = 0.10;
              }
            }
          }
        }

        // 3. Score Detection: ball passes downward through rim plane inside hoop cylinder!
        if (!this.scoredThisFlight && this.prevY >= hoop.rimPos.y - 0.05 && this.pos.y < hoop.rimPos.y - 0.05) {
          if (horizDist < COURT.RIM_R - 0.02 && this.vel.y < 0) {
            this.scoredThisFlight = true;
            this.isShotInFlight = false;
            hoop.net.triggerSwish(this.vel.x, this.vel.z);
            this.sound.playSwish();
            this.sound.playCheer();
            this.arena.triggerCheer();
            // Slow ball slightly as it passes through the net
            this.vel.x *= 0.35;
            this.vel.z *= 0.35;
            this.vel.y = Math.max(this.vel.y, -4.5);
            if (onScoreCallback) {
              const scoringTeam = side === "right" ? "blue" : "orange";
              onScoreCallback(scoringTeam, this.shotPoints, side);
            }
          }
        }
      }
    }

    // Apply visible 3D spin!
    this.mesh.rotation.x += this.angVel.x * dt;
    this.mesh.rotation.y += this.angVel.y * dt;
    this.mesh.rotation.z += this.angVel.z * dt;
    this.group.position.copy(this.pos);
    this._updateShadowAndTrail(dt);
  }

  _updateShadowAndTrail(dt) {
    this.shadow.position.set(this.pos.x, 0.014, this.pos.z);
    const s = Math.max(0.35, 1 - this.pos.y * 0.14);
    this.shadow.scale.setScalar(s);
    this.shadow.material.opacity = 0.34 * s;

    if (this.trailActive > 0) {
      this.trailActive = Math.max(0, this.trailActive - dt);
      for (let i = this.trailCount - 1; i > 0; i--) {
        this.trailHistory[i].copy(this.trailHistory[i - 1]);
      }
      this.trailHistory[0].copy(this.pos);
      for (let i = 0; i < this.trailCount; i++) {
        const tm = this.trailMeshes[i];
        tm.position.copy(this.trailHistory[i]);
        tm.material.color.copy(this.trailColor);
        const fade = (1 - i / this.trailCount) * Math.min(1, this.trailActive * 2.5);
        tm.material.opacity = fade * 0.48;
      }
    } else {
      for (let i = 0; i < this.trailCount; i++) {
        this.trailMeshes[i].material.opacity = 0;
        this.trailHistory[i].copy(this.pos);
      }
    }
  }
}
