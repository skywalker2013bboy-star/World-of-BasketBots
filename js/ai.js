import * as THREE from "../vendor/three.module.js";
import { COURT } from "./arena.js";

// Offensive 5-out / motion spacing anchors (relative to attacking +X; mirror for -X)
const OFFENSE_SPOTS = [
  { x: 4.5,  z: 0.0 },   // PG top of key
  { x: 8.6,  z: -5.4 },  // SG left wing / corner
  { x: 8.6,  z: 5.4 },   // SF right wing / corner
  { x: 10.6, z: -2.7 },  // PF high-low dunker spot
  { x: 10.8, z: 2.5 },   // C low block / paint
];

const DEFENSE_SPOTS = [
  { x: -5.0,  z: 0.0 },
  { x: -8.2,  z: -3.8 },
  { x: -8.2,  z: 3.8 },
  { x: -10.5, z: -1.8 },
  { x: -10.5, z: 1.8 },
];

export class BasketballAI {
  constructor() {
    this.decisionTimer = 0;
    this.aiShotTimers = new Map();
    this._tmp = new THREE.Vector3();
  }

  resetTimers() {
    this.aiShotTimers.clear();
  }

  updateBot(bot, dt, ctx) {
    const { bots, ball, onAIShoot, onAIPass, onAIDunk, onAIBlock } = ctx;
    if (bot.isHuman || bot.stunTimer > 0) {
      if (bot.stunTimer > 0) {
        bot.vel.multiplyScalar(0.86);
      }
      return;
    }

    const attackDir = bot.team === "blue" ? 1 : -1;
    const attackHoopX = attackDir * COURT.HOOP_X;
    const defendHoopX = -attackDir * COURT.HOOP_X;
    const holder = ball.holder;
    const teamHasBall = holder && holder.team === bot.team;
    const isBallHandler = holder === bot;

    let targetX = bot.pos.x;
    let targetZ = bot.pos.z;
    let maxSpeed = 6.2;

    // 1. LOOSE BALL / REBOUND CHASE (closest 2 bots per team chase ball)
    if (!holder && !ball.isPassInFlight) {
      const distToBall = Math.hypot(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
      if (distToBall < 7.5 || bot.index >= 3) {
        targetX = ball.pos.x;
        targetZ = ball.pos.z;
        maxSpeed = 7.2;
      } else {
        const spot = DEFENSE_SPOTS[bot.index];
        targetX = spot.x * attackDir;
        targetZ = spot.z;
      }
      this._steer(bot, targetX, targetZ, maxSpeed, dt);
      return;
    }

    // 2. AI BALL HANDLER (dribble up court, combo, drive/dunk, pass or shoot!)
    if (isBallHandler) {
      let holdT = (this.aiShotTimers.get(bot.id) || 0) + dt;
      this.aiShotTimers.set(bot.id, holdT);

      const distToHoop = Math.hypot(attackHoopX - bot.pos.x, 0 - bot.pos.z);
      // Drive toward hoop or 3pt line
      targetX = attackHoopX - attackDir * (bot.index >= 3 ? 2.1 : 5.4);
      targetZ = Math.sin(holdT * 1.4 + bot.index) * 2.6;
      maxSpeed = 6.6;

      // Occasional stylish crossover
      if (bot.comboTimer <= 0 && holdT > 0.9 && Math.random() < dt * 0.45) {
        bot.triggerCombo(Math.random() < 0.5 ? "crossover" : "spin360");
      }

      // Close enough to dunk!
      if (distToHoop < 3.4 && holdT > 0.7 && bot.onGround) {
        this.aiShotTimers.set(bot.id, 0);
        onAIDunk(bot);
        return;
      }

      // Shoot when in range and held > 1.3s
      if (distToHoop < 8.4 && holdT > 1.35 && Math.random() < dt * 1.25) {
        this.aiShotTimers.set(bot.id, 0);
        onAIShoot(bot);
        return;
      }

      // Or pass to an open teammate closer to the basket
      if (holdT > 1.2 && Math.random() < dt * 0.95) {
        const mates = bots.filter((b) => b.team === bot.team && b !== bot);
        mates.sort((a, b) => Math.abs(attackHoopX - a.pos.x) - Math.abs(attackHoopX - b.pos.x));
        if (mates[0]) {
          this.aiShotTimers.set(bot.id, 0);
          onAIPass(bot, mates[0]);
          return;
        }
      }

      this._steer(bot, targetX, targetZ, maxSpeed, dt);
      bot.yaw = Math.atan2(attackHoopX - bot.pos.x, 0 - bot.pos.z);
      return;
    }

    // 3. OFF-BALL OFFENSE: Dynamic spacing + basket cuts!
    if (teamHasBall) {
      const spot = OFFENSE_SPOTS[bot.index];
      const cutWave = Math.sin(performance.now() * 0.0011 + bot.index * 1.7);
      targetX = spot.x * attackDir + (cutWave > 0.55 ? attackDir * 1.6 : 0);
      targetZ = spot.z + Math.cos(performance.now() * 0.0009 + bot.index) * 0.9;
      maxSpeed = 6.3;
      this._steer(bot, targetX, targetZ, maxSpeed, dt);
      // Face the ball so ready for pass
      bot.yaw = Math.atan2(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
      return;
    }

    // 4. DEFENSE: Man-to-man guarding + help defense + shot contest!
    const opponent = bots.find((b) => b.team !== bot.team && b.index === bot.index);
    if (opponent) {
      // Position between opponent and our defended hoop
      const dx = defendHoopX - opponent.pos.x;
      const dz = 0 - opponent.pos.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      const guardDist = opponent === holder ? 1.35 : 2.1;
      targetX = opponent.pos.x + (dx / d) * guardDist;
      targetZ = opponent.pos.z + (dz / d) * guardDist;
      maxSpeed = opponent === holder ? 6.6 : 6.0;

      // Jump to contest if guarding shooter!
      if (opponent === holder && ball.isShotInFlight && bot.onGround && Math.random() < dt * 4) {
        onAIBlock(bot);
      }
    } else {
      const spot = DEFENSE_SPOTS[bot.index];
      targetX = spot.x * attackDir;
      targetZ = spot.z;
    }

    this._steer(bot, targetX, targetZ, maxSpeed, dt);
    if (holder) {
      bot.yaw = Math.atan2(holder.pos.x - bot.pos.x, holder.pos.z - bot.pos.z);
    }
  }

  _steer(bot, tx, tz, maxSpeed, dt) {
    // Clamp inside court
    tx = Math.max(-COURT.HALF_W + 0.8, Math.min(COURT.HALF_W - 0.8, tx));
    tz = Math.max(-COURT.HALF_D + 0.8, Math.min(COURT.HALF_D - 0.8, tz));

    const dx = tx - bot.pos.x;
    const dz = tz - bot.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.25) {
      const desiredSpeed = Math.min(maxSpeed, dist * 3.5);
      const vx = (dx / dist) * desiredSpeed;
      const vz = (dz / dist) * desiredSpeed;
      bot.vel.x += (vx - bot.vel.x) * Math.min(1, dt * 8.5);
      bot.vel.z += (vz - bot.vel.z) * Math.min(1, dt * 8.5);
      if (desiredSpeed > 0.6) {
        const targetYaw = Math.atan2(bot.vel.x, bot.vel.z);
        let diff = targetYaw - bot.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bot.yaw += diff * Math.min(1, dt * 11);
      }
    } else {
      bot.vel.x *= Math.max(0, 1 - dt * 10);
      bot.vel.z *= Math.max(0, 1 - dt * 10);
    }
  }
}
