import * as THREE from "../vendor/three.module.js?v=d70974d-1798460891";
import { COURT } from "./arena.js?v=d70974d-1798460891";

export const BALL_R = 0.145 * 1.68; // ~1.68x larger, still fits the rim
export const SCORE_R = COURT.RIM_R * 1.6; // forgiving scoring radius
export const GRAVITY = -21.5;

export class BasketballPhysics {
  constructor(scene, ballTemplate, sound, arena) {
    this.scene = scene;
    this.sound = sound;
    this.arena = arena;

    this.group = new THREE.Group();
    this.mesh = ballTemplate.clone(true);
    this.mesh.scale.setScalar(1.68);
    this.mesh.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.color && m.color.getHex() < 0x222222) return; // keep existing black seam/outline
        if (m.color) m.color.setHex(0xf97316); // bright orange ball
      });
    });
    this.group.add(this.mesh);
    this.ballOutline = null;

    this.floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.05, 40),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false })
    );
    this.floorRing.rotation.x = -Math.PI / 2;
    this.floorRing.position.y = 0.025;
    scene.add(this.floorRing);
    this.floorRingGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.40, 1.12, 40),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, side: THREE.DoubleSide, transparent: true, opacity: 0.38, depthWrite: false })
    );
    this.floorRingGlow.rotation.x = -Math.PI / 2;
    this.floorRingGlow.position.y = 0.02;
    scene.add(this.floorRingGlow);
    scene.add(this.group);

    // 3D Fire Ball Aura & Rising Flame Particles (Item 12: Ball ignites into roaring fire on dunk!)
    this.fireCore = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R * 1.65, 14, 12),
      new THREE.MeshBasicMaterial({
        color: 0xff7b00,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.group.add(this.fireCore);

    this.fireOuter = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R * 2.25, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.group.add(this.fireOuter);

    this.fireParticles = [];
    const flameGeo = new THREE.ConeGeometry(0.15, 0.48, 7);
    const flameColors = [0xff4500, 0xff7b00, 0xffb703, 0xfff3b0];
    for (let i = 0; i < 18; i++) {
      const fm = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({
          color: flameColors[i % flameColors.length],
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      scene.add(fm);
      this.fireParticles.push({
        mesh: fm,
        phase: (i / 18) * Math.PI * 2,
        angle: (i * 2.39996),
        radius: 0.08 + (i % 4) * 0.045,
        speed: 3.4 + (i % 3) * 1.2,
      });
    }
    this.fireTimer = 0;

    // Ball ground shadow
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 16),
      new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.014;
    scene.add(sh);
    this.shadow = sh;

    // Glowing trail spheres for charged shots, dunks, specials & combos!
    this.trailCount = 16;
    this.trailMeshes = [];
    this.trailHistory = [];
    for (let i = 0; i < this.trailCount; i++) {
      const t = 1 - i / this.trailCount;
      const tm = new THREE.Mesh(
        new THREE.SphereGeometry(BALL_R * (0.28 + t * 0.65), 10, 8),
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

    // Shockwave ring for dunks & specials!
    this.shockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.48, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff7b00,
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
    this.holder = null;
    this.lastShooter = null;
    this.shotTeam = null;
    this.shotPoints = 2;
    this.isShotInFlight = false;
    this.isPassInFlight = false;
    this.passTarget = null;
    this.scoredThisFlight = false;
    this.wasDunkFlight = false;
    this.prevY = 1.5;
    this.squash = 0;
    this.pickupLockout = 0;
    this.lastBounceSfx = 0;
  }

  get isOnFire() {
    return this.fireTimer > 0.01;
  }

  setFire(duration = 1.8) {
    this.fireTimer = Math.max(this.fireTimer, duration);
    this.setTrail(duration, 0xff5a00);
  }

  setTrail(duration, hexColor = 0x38bdf8) {
    this.trailActive = Math.max(this.trailActive, duration);
    this.trailColor.setHex(hexColor);
  }

  triggerShockwave(pos, hexColor = 0x38bdf8) {
    this.shockRing.position.set(pos.x, pos.y, pos.z);
    this.shockRing.material.color.setHex(hexColor);
    this.shockTimer = 0.52;
  }

  // Knock ball loose on defender poke / strip!
  knockLoose(fromBot, pushX, pushZ) {
    this.holder = null;
    this.isShotInFlight = false;
    this.isPassInFlight = false;
    this.passTarget = null;
    this.wasDunkFlight = false;
    this.pickupLockout = 0.30;
    const len = Math.hypot(pushX, pushZ) || 1;
    this.vel.set(
      (pushX / len) * (5.2 + Math.random() * 2.2),
      3.8 + Math.random() * 1.4,
      (pushZ / len) * (5.2 + Math.random() * 2.2)
    );
    this.angVel.set(14, 16, -12);
    this.setTrail(0.45, 0xfacc15);
    this.sound.playSlap();
    if (this.arena && this.arena.spawnHitSparks) {
      this.arena.spawnHitSparks(this.pos.x, this.pos.y, this.pos.z, 0xfacc15, 12);
    }
  }

  // Solve ballistic velocity to reach target hoop with clean high arc
  launchShot(shooter, targetRimPos, accuracyError = 0, isThree = false, isPerfect = false, trailHex = null) {
    // Accept a rim-side name ("right"/"left") OR a Vector3. A string used to throw
    // on .clone(), which dropped the ball out of the shooter's hands.
    if (typeof targetRimPos === "string") {
      const side = targetRimPos === "left" ? "left" : "right";
      targetRimPos = this.arena.hoops[side].rimPos;
    }
    if (!targetRimPos || typeof targetRimPos.clone !== "function") {
      targetRimPos = this.arena.hoops.right.rimPos;
    }
    this.holder = null;
    this.lastShooter = shooter;
    this.shotTeam = shooter.team;
    this.shotPoints = isThree ? 3 : 2;
    this.isShotInFlight = true;
    this.isPassInFlight = false;
    this.passTarget = null;
    this.scoredThisFlight = false;
    this.wasDunkFlight = false;
    this.pickupLockout = 0.35;

    const start = this.pos.clone();
    const aim = targetRimPos.clone();
    if (!isPerfect && Math.abs(accuracyError) > 0.001) {
      const dirToRim = new THREE.Vector3(aim.x - start.x, 0, aim.z - start.z).normalize();
      const side = new THREE.Vector3(-dirToRim.z, 0, dirToRim.x);
      aim.addScaledVector(dirToRim, accuracyError * 0.34);
      aim.addScaledVector(side, (Math.random() - 0.5) * Math.abs(accuracyError) * 0.22);
    }

    const dist = Math.hypot(aim.x - start.x, aim.z - start.z);
    const peakY = Math.max(start.y + 1.3, COURT.RIM_Y + 1.45 + Math.min(1.8, dist * 0.15));
    const g = -GRAVITY;
    const vy = Math.sqrt(2 * g * Math.max(0.4, peakY - start.y));
    const tUp = vy / g;
    const tDown = Math.sqrt(2 * Math.max(0.15, peakY - aim.y) / g);
    const T = Math.max(0.42, tUp + tDown);

    this.vel.set(
      (aim.x - start.x) / T,
      vy,
      (aim.z - start.z) / T
    );

    const horiz = new THREE.Vector3(this.vel.x, 0, this.vel.z).normalize();
    this.angVel.set(-horiz.z * 16, 0, horiz.x * 16);

    const tCol = trailHex != null ? trailHex : (isPerfect ? 0x38bdf8 : 0xfb923c);
    this.setTrail(T + 0.35, tCol);
  }

  launchPass(passer, targetBot) {
    this.holder = null;
    this.lastShooter = passer;
    this.isShotInFlight = false;
    this.isPassInFlight = true;
    this.passTarget = targetBot;
    this.wasDunkFlight = false;
    this.pickupLockout = 0.14;

    const start = this.pos.clone();
    const targetPos = targetBot.pos.clone().add(new THREE.Vector3(0, 1.15, 0));
    targetPos.addScaledVector(targetBot.vel, 0.20);
    const dist = start.distanceTo(targetPos);
    const T = Math.max(0.14, Math.min(0.44, dist / 24.0));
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

  slamDunk(dunker, rimSide, igniteFire = true) {
    const hoop = this.arena.hoops[rimSide];
    this.holder = null;
    this.lastShooter = dunker;
    this.shotTeam = dunker.team;
    this.shotPoints = 2;
    this.isShotInFlight = true;
    this.isPassInFlight = false;
    this.scoredThisFlight = false;
    this.wasDunkFlight = true;
    this.pickupLockout = 0.55;

    this.pos.set(hoop.rimPos.x, hoop.rimPos.y + 0.18, hoop.rimPos.z);
    this.vel.set(0, -11.5, 0);
    this.angVel.set(18, 0, 18);
    this.arena.triggerRimFlex(rimSide, 0.65);
    hoop.net.triggerSwish(0, 0);
    if (igniteFire) {
      this.setFire(2.1);
      this.triggerShockwave(hoop.rimPos, 0xff6a00);
      if (this.arena.spawnHitSparks) {
        this.arena.spawnHitSparks(hoop.rimPos.x, hoop.rimPos.y, hoop.rimPos.z, 0xff7b00, 16);
      }
    } else {
      this.triggerShockwave(hoop.rimPos, dunker.team === "blue" ? 0x38bdf8 : 0xf97316);
      this.setTrail(0.55, 0xfacc15);
    }
    this.sound.playDunkBoom();
  }

  update(dt, onScoreCallback) {
    if (this.pickupLockout > 0) this.pickupLockout = Math.max(0, this.pickupLockout - dt);
    if (this.lastBounceSfx > 0) this.lastBounceSfx = Math.max(0, this.lastBounceSfx - dt);

    // Squash-and-stretch recovery
    if (this.squash > 0.001) {
      this.squash = Math.max(0, this.squash - dt * 5.5);
      const sy = 1 - this.squash * 0.24;
      const sxz = 1 + this.squash * 0.14;
      this.mesh.scale.set(sxz, sy, sxz);
    } else {
      this.mesh.scale.setScalar(1.68);
    }


    // Shockwave ring
    if (this.shockTimer > 0) {
      this.shockTimer = Math.max(0, this.shockTimer - dt);
      const p = 1 - this.shockTimer / 0.52;
      this.shockRing.scale.setScalar(1 + p * 7.8);
      this.shockRing.material.opacity = (1 - p) * 0.9;
    } else {
      this.shockRing.material.opacity = 0;
    }

    // Held by a player
    if (this.holder) {
      this.mesh.rotation.x += this.angVel.x * dt;
      this.mesh.rotation.y += this.angVel.y * dt;
      this.mesh.rotation.z += this.angVel.z * dt;
      this.group.position.copy(this.pos);
      this._updateShadowTrailAndFire(dt);
      return;
    }

    // Free-flight physics with 3 substeps
    const subSteps = 3;
    const sdt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.prevY = this.pos.y;
      // Exact constant-acceleration step (velocity Verlet). Semi-implicit Euler dropped
      // the ball early, so aimed shots landed short of the rim and hit the front iron.
      this.pos.addScaledVector(this.vel, sdt);
      this.pos.y += 0.5 * GRAVITY * sdt * sdt;
      this.vel.y += GRAVITY * sdt;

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

      // Soft court containment
      const maxX = COURT.HALF_W + 0.8;
      const maxZ = COURT.HALF_D + 0.8;
      if (this.pos.x > maxX) { this.pos.x = maxX; this.vel.x = -Math.abs(this.vel.x) * 0.65; }
      if (this.pos.x < -maxX) { this.pos.x = -maxX; this.vel.x = Math.abs(this.vel.x) * 0.65; }
      if (this.pos.z > maxZ) { this.pos.z = maxZ; this.vel.z = -Math.abs(this.vel.z) * 0.65; }
      if (this.pos.z < -maxZ) { this.pos.z = -maxZ; this.vel.z = Math.abs(this.vel.z) * 0.65; }

      // Backboard & Rim Collisions
      for (const side of ["right", "left"]) {
        const hoop = this.arena.hoops[side];
        const sign = side === "right" ? 1 : -1;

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

        const rx = this.pos.x - hoop.rimPos.x;
        const ry = this.pos.y - hoop.rimPos.y;
        const rz = this.pos.z - hoop.rimPos.z;
        const horizDist = Math.hypot(rx, rz);

        if (Math.abs(ry) < 0.35 && horizDist < COURT.RIM_R + BALL_R + 0.06) {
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
              // Forgiving rim: a ball dropping onto the iron keeps less bounce and is
              // funnelled toward the hoop center instead of kicking back out.
              const dropping = this.vel.y < 0.5 && cy > -0.35;
              const e = dropping ? 0.22 : 0.56;
              this.vel.x -= (1 + e) * vn * cx;
              this.vel.y -= (1 + e) * vn * cy;
              this.vel.z -= (1 + e) * vn * cz;
              this.arena.triggerRimFlex(side, Math.min(0.28, Math.abs(vn) * 0.035));
              if (this.lastBounceSfx <= 0) {
                this.sound.playRimClank(Math.min(1, Math.abs(vn) / 8));
                this.lastBounceSfx = 0.10;
              }
              if (dropping) {
                const hx = hoop.rimPos.x - this.pos.x;
                const hz = hoop.rimPos.z - this.pos.z;
                const hl = Math.hypot(hx, hz);
                if (hl > 0.001) {
                  this.vel.x += (hx / hl) * 2.6;
                  this.vel.z += (hz / hl) * 2.6;
                }
                // Cancel outward horizontal speed so the ball falls in, not away.
                const outward = this.vel.x * nx + this.vel.z * nz;
                if (outward > 0) {
                  this.vel.x -= outward * nx;
                  this.vel.z -= outward * nz;
                }
                if (this.vel.y > -1.0) this.vel.y = -1.8;
              }
            }
          }
        }

        // Soft funnel: a descending ball near the rim is drawn toward the hoop center.
        if (this.isShotInFlight && this.vel.y < 0 && ry < 0.7 && ry > -0.45 && horizDist > 0.01 && horizDist < SCORE_R + BALL_R) {
          const pull = Math.min(horizDist, 7.0 * sdt);
          this.pos.x -= (rx / horizDist) * pull;
          this.pos.z -= (rz / horizDist) * pull;
          const radial = (this.vel.x * rx + this.vel.z * rz) / horizDist;
          if (radial > 0) {
            this.vel.x -= (rx / horizDist) * radial * 0.6;
            this.vel.z -= (rz / horizDist) * radial * 0.6;
          }
        }

        // Score Detection
        if (!this.scoredThisFlight && this.prevY >= hoop.rimPos.y - 0.05 && this.pos.y < hoop.rimPos.y - 0.05) {
          // Bigger scoring box: count a make when the ball descends through rim height
          // anywhere within about 1.6x the rim radius.
          const sdx = this.pos.x - hoop.rimPos.x;
          const sdz = this.pos.z - hoop.rimPos.z;
          if (Math.hypot(sdx, sdz) < SCORE_R && this.vel.y < 0) {
            this.scoredThisFlight = true;
            this.isShotInFlight = false;
            hoop.net.triggerSwish(this.vel.x, this.vel.z);
            this.sound.playSwish();
            const isFireDunk = this.wasDunkFlight || this.fireTimer > 0.1;
            this.sound.playCrowdCheer(isFireDunk);
            this.arena.triggerCheer(isFireDunk);
            this.vel.x *= 0.35;
            this.vel.z *= 0.35;
            this.vel.y = Math.max(this.vel.y, -4.5);
            if (onScoreCallback) {
              const scoringTeam = side === "right" ? "blue" : "orange";
              onScoreCallback(scoringTeam, this.shotPoints, side, isFireDunk);
            }
          }
        }
      }
    }

    this.mesh.rotation.x += this.angVel.x * dt;
    this.mesh.rotation.y += this.angVel.y * dt;
    this.mesh.rotation.z += this.angVel.z * dt;
    this.group.position.copy(this.pos);
    this._updateShadowTrailAndFire(dt);
  }

  _updateShadowTrailAndFire(dt) {
    this.shadow.position.set(this.pos.x, 0.014, this.pos.z);
    if (this.floorRing) {
      this.floorRing.position.set(this.pos.x, 0.028, this.pos.z);
      this.floorRingGlow.position.set(this.pos.x, 0.022, this.pos.z);
      const pulse = 1 + Math.sin(performance.now() * 0.007) * 0.08;
      this.floorRing.scale.setScalar(pulse);
      this.floorRingGlow.scale.setScalar(pulse * 1.05);
    }
    const s = Math.max(0.35, 1 - this.pos.y * 0.14);
    this.shadow.scale.setScalar(s);
    this.shadow.material.opacity = 0.34 * s;

    // 3D Fire Ball flames & glow!
    if (this.fireTimer > 0) {
      this.fireTimer = Math.max(0, this.fireTimer - dt);
      const intensity = Math.min(1, this.fireTimer * 1.4);
      const flicker = 0.88 + Math.sin(performance.now() * 0.045) * 0.16;
      this.fireCore.material.opacity = 0.68 * intensity;
      this.fireCore.scale.setScalar(flicker);
      this.fireOuter.material.opacity = 0.38 * intensity;
      this.fireOuter.scale.setScalar(1.0 + (1 - flicker) * 0.35);

      const nowSec = performance.now() * 0.001;
      for (let i = 0; i < this.fireParticles.length; i++) {
        const fp = this.fireParticles[i];
        const cycle = (nowSec * fp.speed + fp.phase) % 1;
        const ang = fp.angle + nowSec * 4.5;
        const r = fp.radius * (1 - cycle * 0.5);
        fp.mesh.position.set(
          this.pos.x + Math.cos(ang) * r,
          this.pos.y + cycle * 0.55 - 0.05,
          this.pos.z + Math.sin(ang) * r
        );
        fp.mesh.scale.setScalar((1 - cycle * 0.65) * 1.15);
        fp.mesh.material.opacity = (1 - cycle) * 0.88 * intensity;
      }
    } else {
      this.fireCore.material.opacity = 0;
      this.fireOuter.material.opacity = 0;
      for (let i = 0; i < this.fireParticles.length; i++) {
        this.fireParticles[i].mesh.material.opacity = 0;
      }
    }

    // Glowing ball trail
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
        tm.material.opacity = fade * 0.55;
      }
    } else {
      for (let i = 0; i < this.trailCount; i++) {
        this.trailMeshes[i].material.opacity = 0;
        this.trailHistory[i].copy(this.pos);
      }
    }
  }
}
