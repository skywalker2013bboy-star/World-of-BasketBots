import * as THREE from "../vendor/three.module.js";
import { COURT } from "./arena.js";

const PLAY_SETS = {
  "fiveOut": [
    {
      "x": 4.2,
      "z": 0
    },
    {
      "x": 7.4,
      "z": -5.8
    },
    {
      "x": 7.4,
      "z": 5.8
    },
    {
      "x": 11.4,
      "z": -6.3
    },
    {
      "x": 11.4,
      "z": 6.3
    }
  ],
  "wingCut": [
    {
      "x": 4.8,
      "z": -1.8
    },
    {
      "x": 10.6,
      "z": -1.4
    },
    {
      "x": 8.2,
      "z": 5.9
    },
    {
      "x": 11.2,
      "z": -6.1
    },
    {
      "x": 9.8,
      "z": 2.8
    }
  ],
  "screenRoll": [
    {
      "x": 5,
      "z": 0
    },
    {
      "x": 11.3,
      "z": -6.2
    },
    {
      "x": 11.3,
      "z": 6.2
    },
    {
      "x": 7.8,
      "z": -4.8
    },
    {
      "x": 6.6,
      "z": 1.5
    }
  ],
  "fastBreak": [
    {
      "x": 5.6,
      "z": 0
    },
    {
      "x": 9.5,
      "z": -5.6
    },
    {
      "x": 9.5,
      "z": 5.6
    },
    {
      "x": 10.8,
      "z": -2.4
    },
    {
      "x": 10.8,
      "z": 2.4
    }
  ]
};
const PLAY_NAMES = ["fiveOut","wingCut","screenRoll","fastBreak"];
const DEFENSE_SPOTS = [
  {
    "x": -5,
    "z": 0
  },
  {
    "x": -8.2,
    "z": -4.2
  },
  {
    "x": -8.2,
    "z": 4.2
  },
  {
    "x": -10.4,
    "z": -2.1
  },
  {
    "x": -10.4,
    "z": 2.1
  }
];

export class BasketballAI {
  constructor() {
    this.playIndex = 0;
    this.playTimer = 0;
    this.aiShotTimers = new Map();
    this.screenRollPhase = 0;
  }

  resetTimers() {
    this.aiShotTimers.clear();
    this.playTimer = 0;
    this.screenRollPhase = 0;
  }

  cyclePlay() {
    this.playIndex = (this.playIndex + 1) % PLAY_NAMES.length;
    this.playTimer = 0;
    this.screenRollPhase = 0;
  }

  getCurrentPlayName() {
    return PLAY_NAMES[this.playIndex];
  }

  updateGlobal(dt) {
    this.playTimer += dt;
    this.screenRollPhase += dt;
    if (this.playTimer > 6.5) {
      this.cyclePlay();
    }
  }

  updateBot(bot, dt, ctx) {
    const { bots, ball, onAIShoot, onAIPass, onAIDunk, onAIBlock, onAIStealAttempt } = ctx;
    if (bot.isHuman || bot.stunTimer > 0 || bot.slipTimer > 0 || bot.shockTimer > 0) {
      if (bot.stunTimer > 0 || bot.slipTimer > 0) {
        bot.vel.multiplyScalar(0.86);
      } else if (bot.shockTimer > 0) {
        bot.vel.multiplyScalar(0.75);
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
    let maxSpeed = 6.2 + ((bot.stats?.speed || 85) - 80) * 0.045;

    // 1. LOOSE BALL / REBOUND CHASE (closest 2 bots per team scramble for loose ball!)
    if (!holder && !ball.isPassInFlight) {
      const distToBall = Math.hypot(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
      if (distToBall < 8.5 || bot.index >= 3) {
        targetX = ball.pos.x;
        targetZ = ball.pos.z;
        maxSpeed = 7.6;
      } else {
        const spot = DEFENSE_SPOTS[bot.index];
        targetX = spot.x * attackDir;
        targetZ = spot.z;
      }
      this._steer(bot, targetX, targetZ, maxSpeed, dt);
      return;
    }

    // 2. AI BALL HANDLER (drive, combo, dunk, kick-out pass to open spacer, or shoot!)
    if (isBallHandler) {
      let holdT = (this.aiShotTimers.get(bot.id) || 0) + dt;
      this.aiShotTimers.set(bot.id, holdT);

      const distToHoop = Math.hypot(attackHoopX - bot.pos.x, 0 - bot.pos.z);
      targetX = attackHoopX - attackDir * (bot.index >= 3 ? 2.2 : 5.2);
      targetZ = Math.sin(holdT * 1.35 + bot.index) * 2.8;
      maxSpeed = 6.8;

      // Occasional stylish dribble combo
      if (bot.comboTimer <= 0 && holdT > 0.85 && Math.random() < dt * 0.48) {
        const types = ["crossover", "behindBack", "betweenLegs"];
        bot.triggerCombo(types[Math.floor(Math.random() * types.length)]);
      }

      // Close enough to dunk!
      if (distToHoop < 3.4 && holdT > 0.7 && bot.onGround) {
        this.aiShotTimers.set(bot.id, 0);
        onAIDunk(bot);
        return;
      }

      // Shoot when in range and held > 1.35s
      if (distToHoop < 8.5 && holdT > 1.35 && Math.random() < dt * 1.2) {
        this.aiShotTimers.set(bot.id, 0);
        onAIShoot(bot);
        return;
      }

      // Pass to an open teammate (prefer human teammate if open, or forward cutter!)
      if (holdT > 1.1 && Math.random() < dt * 0.95) {
        const mates = bots.filter((b) => b.team === bot.team && b !== bot);
        mates.sort((a, b) => {
          const sa = Math.abs(attackHoopX - a.pos.x) - (a.isHuman ? 2.2 : 0);
          const sb = Math.abs(attackHoopX - b.pos.x) - (b.isHuman ? 2.2 : 0);
          return sa - sb;
        });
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

    // 3. OFF-BALL OFFENSE: Dynamic 5v5 Play Sets, Cuts, Screens & Lane Spacing!
    if (teamHasBall) {
      const playKey = PLAY_NAMES[this.playIndex];
      const set = PLAY_SETS[playKey];
      const spot = set[bot.index] || set[0];

      // Fast-break detection: if ball is still in backcourt, sprint forward into lanes!
      const inBackcourt = (holder.pos.x * attackDir) < -1.0;
      if (inBackcourt) {
        const fbSpot = PLAY_SETS.fastBreak[bot.index];
        targetX = fbSpot.x * attackDir;
        targetZ = fbSpot.z;
        maxSpeed = 7.5;
      } else if (playKey === "screenRoll" && bot.index === 4) {
        // Center sets a high-post screen near the ball-handler's defender, then rolls to the basket!
        if (this.screenRollPhase < 3.0) {
          // Find ball-handler's nearest defender
          let nearestDef = null;
          let bestD = 99;
          for (const other of bots) {
            if (other.team !== bot.team) {
              const d = Math.hypot(other.pos.x - holder.pos.x, other.pos.z - holder.pos.z);
              if (d < bestD) { bestD = d; nearestDef = other; }
            }
          }
          if (nearestDef) {
            targetX = nearestDef.pos.x - attackDir * 0.6;
            targetZ = nearestDef.pos.z + (holder.pos.z >= 0 ? -1.15 : 1.15);
          } else {
            targetX = spot.x * attackDir;
            targetZ = spot.z;
          }
        } else {
          // Roll hard to the rim!
          targetX = attackHoopX - attackDir * 1.9;
          targetZ = (holder.pos.z >= 0 ? -1.1 : 1.1);
          maxSpeed = 7.4;
        }
      } else {
        // Dynamic off-ball relocation & timed cuts so bots never clump!
        const cutWave = Math.sin(performance.now() * 0.0012 + bot.index * 1.9);
        const isCutting = (playKey === "wingCut" && bot.index === 1) || (cutWave > 0.72 && bot.index >= 2);
        if (isCutting) {
          targetX = attackHoopX - attackDir * 2.4;
          targetZ = (bot.index % 2 === 0 ? 1.8 : -1.8);
          maxSpeed = 7.2;
        } else {
          targetX = spot.x * attackDir;
          targetZ = spot.z + Math.cos(performance.now() * 0.0009 + bot.index) * 0.65;
        }
      }

      // Anti-clumping spacing repulsion from ball-handler (unless setting a screen!)
      const isScreener = playKey === "screenRoll" && bot.index === 4 && this.screenRollPhase < 3.0;
      if (!isScreener && holder) {
        const dhx = targetX - holder.pos.x;
        const dhz = targetZ - holder.pos.z;
        const dh = Math.hypot(dhx, dhz);
        if (dh < 3.8) {
          const push = (3.8 - dh) * 0.85;
          targetZ += (bot.pos.z >= holder.pos.z ? 1 : -1) * push;
          targetX += attackDir * 0.8;
        }
      }

      this._steer(bot, targetX, targetZ, maxSpeed, dt);
      bot.yaw = Math.atan2(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
      return;
    }

    // 4. DEFENSE: Man-to-man positioning, rim contest & timed reach-in ball-poke steals!
    const opponent = bots.find((b) => b.team !== bot.team && b.index === bot.index);
    if (opponent) {
      const toHoopX = defendHoopX - opponent.pos.x;
      const toHoopZ = 0 - opponent.pos.z;
      const len = Math.hypot(toHoopX, toHoopZ) || 1;
      const guardDist = opponent === holder ? 1.25 : 1.95;
      targetX = opponent.pos.x + (toHoopX / len) * guardDist;
      targetZ = opponent.pos.z + (toHoopZ / len) * guardDist;
      maxSpeed = opponent === holder ? 6.65 : 6.1;

      // Jump to contest shots when ball is launched nearby!
      if (ball.isShotInFlight && bot.onGround && Math.hypot(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z) < 2.6) {
        if (Math.random() < dt * 2.4) {
          onAIBlock(bot);
        }
      }

      // Reach-in poke/strip attempt against close ball-handler (fair cooldown, combos beat reach-ins!)
      if (opponent === holder && onAIStealAttempt && bot.stealCooldown <= 0 && holder.comboTimer <= 0 && holder.specialTimer <= 0) {
        const distToHolder = Math.hypot(holder.pos.x - bot.pos.x, holder.pos.z - bot.pos.z);
        if (distToHolder < 1.55 && Math.random() < dt * 0.62) {
          onAIStealAttempt(bot, holder);
        }
      }
    } else {
      const spot = DEFENSE_SPOTS[bot.index];
      targetX = spot.x * attackDir;
      targetZ = spot.z;
    }

    this._steer(bot, targetX, targetZ, maxSpeed, dt);
    bot.yaw = Math.atan2(ball.pos.x - bot.pos.x, ball.pos.z - bot.pos.z);
  }

  _steer(bot, tx, tz, maxSpeed, dt) {
    tx = Math.max(-COURT.HALF_W + 0.9, Math.min(COURT.HALF_W - 0.9, tx));
    tz = Math.max(-COURT.HALF_D + 0.9, Math.min(COURT.HALF_D - 0.9, tz));
    const dx = tx - bot.pos.x;
    const dz = tz - bot.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.22) {
      const desiredSpd = Math.min(maxSpeed, dist * 3.8);
      const vx = (dx / dist) * desiredSpd;
      const vz = (dz / dist) * desiredSpd;
      // High-grip ground traction so AI never ice-skates
      const grip = Math.min(1, dt * 11.5);
      bot.vel.x += (vx - bot.vel.x) * grip;
      bot.vel.z += (vz - bot.vel.z) * grip;
      bot.yaw = Math.atan2(vx, vz);
    } else {
      bot.vel.multiplyScalar(Math.max(0, 1 - dt * 12));
    }
  }
}
