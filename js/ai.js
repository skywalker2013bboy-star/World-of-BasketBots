import { COURT } from "./arena.js?v=d70974d-1798460891";

// Strict non-overlapping 5-role anchors scaled for the expanded 44m x 26m court!
// Pairwise spacing between all 5 roles is 6.5m–16m so teammates NEVER clump.
const PLAY_SETS = {
  fiveOut: [
    { x: 6.8,  z: 0.0  }, // PG: Top of Key
    { x: 10.4, z: -10.6 }, // SG: Left Wing
    { x: 10.4, z: 10.6  }, // SF: Right Wing
    { x: 17.6, z: -10.8 }, // PF: Left Corner
    { x: 17.6, z: 10.8  }, // C:  Right Corner
  ],
  wingCut: [
    { x: 6.4,  z: -2.4 },
    { x: 15.2, z: -2.6 }, // SG slashing backdoor cut
    { x: 11.0, z: 10.6 },
    { x: 17.8, z: -10.8 },
    { x: 16.6, z: 7.4  },
  ],
  screenRoll: [
    { x: 5.6,  z: 0.0  },
    { x: 17.6, z: -10.8 },
    { x: 17.6, z: 10.8  },
    { x: 10.6, z: -9.4 },
    { x: 10.0, z: 2.8  }, // C sets screen / rolls
  ],
  fastBreak: [
    { x: 7.4,  z: 0.0  },
    { x: 13.8, z: -10.2 },
    { x: 13.8, z: 10.2  },
    { x: 17.2, z: -5.4 },
    { x: 17.2, z: 5.4  },
  ],
};
const PLAY_NAMES = ["fiveOut", "wingCut", "screenRoll", "fastBreak"];

const TRANSITION_SPOTS = [
  { x: -6.8,  z: 0.0  },
  { x: -12.0, z: -9.8 },
  { x: -12.0, z: 9.8  },
  { x: -16.6, z: -5.8 },
  { x: -16.6, z: 5.8  },
];

export class BasketballAI {
  constructor() {
    this.playIndex = 0;
    this.playTimer = 0;
    this.aiShotTimers = new Map();
    this.screenRollPhase = 0;
    this.manualScreenTimer = 0;
  }

  resetTimers() {
    this.aiShotTimers.clear();
    this.playTimer = 0;
    this.screenRollPhase = 0;
    this.manualScreenTimer = 0;
  }

  cyclePlay() {
    this.playIndex = (this.playIndex + 1) % PLAY_NAMES.length;
    this.playTimer = 0;
    this.screenRollPhase = 0;
  }

  triggerManualScreen() {
    this.playIndex = PLAY_NAMES.indexOf("screenRoll");
    this.playTimer = 0;
    this.screenRollPhase = 0;
    this.manualScreenTimer = 3.5;
  }

  getCurrentPlayName() {
    return PLAY_NAMES[this.playIndex];
  }

  updateGlobal(dt) {
    this.playTimer += dt;
    this.screenRollPhase += dt;
    if (this.manualScreenTimer > 0) this.manualScreenTimer = Math.max(0, this.manualScreenTimer - dt);
    if (this.playTimer > 7.0 && this.manualScreenTimer <= 0) {
      this.cyclePlay();
    }
  }

  updateBot(bot, dt, ctx) {
    const { bots, ball, onAIShoot, onAIPass, onAIDunk, onAIBlock, onAIStealAttempt } = ctx;
    if (bot.isHuman || bot.stunTimer > 0 || bot.slipTimer > 0 || bot.shockTimer > 0) {
      bot.isDefending = false;
      if (bot.stunTimer > 0 || bot.slipTimer > 0) bot.vel.multiplyScalar(0.84);
      else if (bot.shockTimer > 0) bot.vel.multiplyScalar(0.72);
      return;
    }

    const attackDir = bot.team === "blue" ? 1 : -1;
    const attackHoopX = attackDir * COURT.HOOP_X;
    const defendHoopX = -attackDir * COURT.HOOP_X;
    const holder = ball.holder;
    const teamHasBall = holder && holder.team === bot.team;
    const isBallHandler = holder === bot;

    bot.isDefending = !teamHasBall && !isBallHandler && Boolean(holder);

    let targetX = bot.pos.x;
    let targetZ = bot.pos.z;
    // Item 10: Faster, snappier arcade-hype bot speed!
    let maxSpeed = 8.0 + ((bot.stats?.speed || 88) - 80) * 0.065;

    // 1. LOOSE BALL: ONLY the single closest bot per team chases the ball; others stay spaced!
    if (!holder && !ball.isPassInFlight) {
      let closestId = bot.id;
      let bestDist = Infinity;
      for (const b of bots) {
        if (b.team !== bot.team) continue;
        const d = Math.hypot(ball.pos.x - b.pos.x, ball.pos.z - b.pos.z);
        if (d < bestDist) { bestDist = d; closestId = b.id; }
      }
      if (bot.id === closestId) {
        targetX = ball.pos.x;
        targetZ = ball.pos.z;
        maxSpeed = 9.4;
      } else {
        const spot = TRANSITION_SPOTS[bot.index];
        targetX = spot.x * attackDir;
        targetZ = spot.z;
      }
      this._steerWithSpacing(bot, targetX, targetZ, maxSpeed, dt, bots, false);
      return;
    }

    // 2. AI BALL HANDLER (fast drive, dribble combos, dunk, pass to open spaced teammate, or shoot!)
    if (isBallHandler) {
      let holdT = (this.aiShotTimers.get(bot.id) || 0) + dt;
      this.aiShotTimers.set(bot.id, holdT);

      const distToHoop = Math.hypot(attackHoopX - bot.pos.x, 0 - bot.pos.z);
      targetX = attackHoopX - attackDir * (bot.index >= 3 ? 2.4 : 6.0);
      targetZ = Math.sin(holdT * 1.45 + bot.index) * 3.4;
      maxSpeed = 8.5;

      if (bot.comboTimer <= 0 && holdT > 0.75 && Math.random() < dt * 0.55) {
        const types = ["crossover", "behindBack", "betweenLegs"];
        bot.triggerCombo(types[Math.floor(Math.random() * types.length)]);
      }

      if (distToHoop < 3.8 && holdT > 0.65 && bot.onGround) {
        this.aiShotTimers.set(bot.id, 0);
        onAIDunk(bot);
        return;
      }

      if (distToHoop < 9.5 && holdT > 1.25 && Math.random() < dt * 1.35) {
        this.aiShotTimers.set(bot.id, 0);
        onAIShoot(bot);
        return;
      }

      if (holdT > 1.0 && Math.random() < dt * 1.05) {
        const mates = bots.filter((b) => b.team === bot.team && b !== bot);
        mates.sort((a, b) => {
          const sa = Math.abs(attackHoopX - a.pos.x) - (a.isHuman ? 3.2 : 0);
          const sb = Math.abs(attackHoopX - b.pos.x) - (b.isHuman ? 3.2 : 0);
          return sa - sb;
        });
        if (mates[0]) {
          this.aiShotTimers.set(bot.id, 0);
          onAIPass(bot, mates[0]);
          return;
        }
      }

      this._steerWithSpacing(bot, targetX, targetZ, maxSpeed, dt, bots, false);
      bot.yaw = Math.atan2(attackHoopX - bot.pos.x, 0 - bot.pos.z);
      return;
    }

    // 3. OFF-BALL OFFENSE: Strict Non-Overlapping 5-Role Spacing, Cuts & Screens!
    if (teamHasBall) {
      const playKey = PLAY_NAMES[this.playIndex];
      const set = PLAY_SETS[playKey];
      const spot = set[bot.index] || set[0];
      const isScreener = playKey === "screenRoll" && bot.index === 4 && this.screenRollPhase < 2.8;

      const inBackcourt = (holder.pos.x * attackDir) < -2.0;
      if (inBackcourt) {
        const fbSpot = PLAY_SETS.fastBreak[bot.index];
        targetX = fbSpot.x * attackDir;
        targetZ = fbSpot.z;
        maxSpeed = 9.2;
      } else if (isScreener) {
        // Big man sets a clean pick near ball-handler's defender, then rolls to the rim!
        const def = bots.find((b) => b.team !== bot.team && b.index === holder.index);
        if (def) {
          targetX = def.pos.x - attackDir * 0.7;
          targetZ = def.pos.z + (holder.pos.z >= 0 ? -1.45 : 1.45);
        } else {
          targetX = spot.x * attackDir;
          targetZ = spot.z;
        }
      } else if (playKey === "screenRoll" && bot.index === 4 && this.screenRollPhase >= 2.8) {
        targetX = attackHoopX - attackDir * 2.5;
        targetZ = holder.pos.z >= 0 ? -2.2 : 2.2;
        maxSpeed = 9.0;
      } else {
        targetX = spot.x * attackDir;
        targetZ = spot.z + Math.cos(performance.now() * 0.0008 + bot.index * 1.7) * 0.65;
      }

      this._steerWithSpacing(bot, targetX, targetZ, maxSpeed, dt, bots, !isScreener);
      bot.yaw = Math.atan2(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
      return;
    }

    // 4. DEFENSE: STRICT 1-ON-1 MAN-TO-MAN (orange_i ALWAYS guards blue_i — NEVER swarm the ballhandler!)
    const opponent = bots.find((b) => b.team !== bot.team && b.index === bot.index);
    if (opponent) {
      const toHoopX = defendHoopX - opponent.pos.x;
      const toHoopZ = 0 - opponent.pos.z;
      const len = Math.hypot(toHoopX, toHoopZ) || 1;
      const guardDist = opponent === holder ? 1.55 : 2.25;
      targetX = opponent.pos.x + (toHoopX / len) * guardDist;
      targetZ = opponent.pos.z + (toHoopZ / len) * guardDist;
      maxSpeed = opponent === holder ? 8.3 : 7.8;

      // Vertical block jump on nearby shots!
      if (ball.isShotInFlight && bot.onGround && Math.hypot(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z) < 2.9) {
        if (Math.random() < dt * 2.8) onAIBlock(bot);
      }

      // Primary on-ball defender reach-in poke/strip (fair cooldown, combos beat reach-ins!)
      if (opponent === holder && onAIStealAttempt && bot.stealCooldown <= 0 && holder.comboTimer <= 0 && holder.specialTimer <= 0) {
        const distToHolder = Math.hypot(holder.pos.x - bot.pos.x, holder.pos.z - bot.pos.z);
        if (distToHolder < 1.65 && Math.random() < dt * 0.58) {
          onAIStealAttempt(bot, holder);
        }
      }
    } else {
      const spot = TRANSITION_SPOTS[bot.index];
      targetX = spot.x * attackDir;
      targetZ = spot.z;
    }

    this._steerWithSpacing(bot, targetX, targetZ, maxSpeed, dt, bots, false);
    bot.yaw = Math.atan2(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
  }

  _steerWithSpacing(bot, tx, tz, maxSpeed, dt, bots, strongTeammateSpacing) {
    // Strong anti-clumping repulsion so bots NEVER stack or walk in a group!
    const minMate = strongTeammateSpacing ? 4.8 : 3.2;
    const minOpp = 1.65;
    for (const other of bots) {
      if (other === bot) continue;
      if ((bot.ghostTimer || 0) > 0 || (other.ghostTimer || 0) > 0) continue;
      const sameTeam = other.team === bot.team;
      const minD = sameTeam ? minMate : minOpp;
      const dx = tx - other.pos.x;
      const dz = tz - other.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.001) {
        const push = (minD - d) * (sameTeam ? 0.92 : 0.55);
        tx += (dx / d) * push;
        tz += (dz / d) * push;
      }
    }

    tx = Math.max(-COURT.HALF_W + 1.0, Math.min(COURT.HALF_W - 1.0, tx));
    tz = Math.max(-COURT.HALF_D + 1.0, Math.min(COURT.HALF_D - 1.0, tz));

    const dx = tx - bot.pos.x;
    const dz = tz - bot.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.22) {
      const desiredSpd = Math.min(maxSpeed, dist * 4.2);
      const vx = (dx / dist) * desiredSpd;
      const vz = (dz / dist) * desiredSpd;
      const grip = Math.min(1, dt * 13.0);
      bot.vel.x += (vx - bot.vel.x) * grip;
      bot.vel.z += (vz - bot.vel.z) * grip;
      bot.yaw = Math.atan2(vx, vz);
    } else {
      bot.vel.multiplyScalar(Math.max(0, 1 - dt * 13));
    }
  }
}
