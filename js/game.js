import * as THREE from "../vendor/three.module.js";
import { GLTFLoader } from "../vendor/loaders/GLTFLoader.js";
import { SoundEngine } from "./audio.js";
import { buildArena, COURT } from "./arena.js";
import { loadModels, StickmanBot, TEAM_PALETTES } from "./stickman.js";
import { BasketballPhysics, BALL_R, GRAVITY } from "./physics.js";
import { BasketballAI } from "./ai.js";

const GAME_DURATION = 120; // 2:00 crisp arcade match
const SHOT_CLOCK_MAX = 24;
const CHARGE_TIME_LIMIT = 1.15; // real-time seconds before auto-release

class BasketBotsGame {
  constructor() {
    this.sound = new SoundEngine();
    this.ai = new BasketballAI();

    // Game state: "menu" | "playing" | "scored" | "gameover"
    this.state = "menu";
    this.score = { blue: 0, orange: 0 };
    this.gameClock = GAME_DURATION;
    this.shotClock = SHOT_CLOCK_MAX;
    this.scoredPauseTimer = 0;
    this.nextInboundTeam = "blue";

    // Time scale & camera juice
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;
    this.camShake = 0;
    this.menuOrbitAngle = 0;

    // Input state
    this.keys = new Set();
    this.padDir = { x: 0, z: 0 };
    this.padButtons = { shoot: false, sprint: false };
    this.comboCycle = 0;

    // Slow-mo Shot / Dunk charge state
    this.charge = {
      active: false,
      isDunk: false,
      elapsedReal: 0,
      value: 0,       // 0..1 charge fill
      dunkProgress: 0,
      dunkStartPos: new THREE.Vector3(),
      dunkTargetRim: new THREE.Vector3(),
      dunkSide: "right",
      dunkSlammed: false,
    };

    this.bots = [];
    this.humanBot = null;
    this.heroBot = null;
    this.calloutTimer = 0;

    this._initUI();
    this._initRenderer();
    this._bindInputs();
    this._boot();
  }

  _initUI() {
    // Mount Game Scientists GamePad UI Framework
    this.pad = window.GSGamepadUI.mount("#gsgp-host");
    this.viewport = this.pad.screen;

    // Build tactile handheld buttons inside GSGamepadUI slots
    this._buildGamepadDeck();

    // DOM overlays inside the screen overlay slot
    this.elMenu = document.getElementById("bb-menu");
    this.elHud = document.getElementById("bb-hud");
    this.elScoreBlue = document.getElementById("bb-score-blue");
    this.elScoreOrange = document.getElementById("bb-score-orange");
    this.elClock = document.getElementById("bb-clock");
    this.elShotClock = document.getElementById("bb-shotclock");
    this.elCallout = document.getElementById("bb-callout");
    this.elChargeWrap = document.getElementById("bb-charge-wrap");
    this.elChargeArc = document.getElementById("bb-charge-arc");
    this.elTimerArc = document.getElementById("bb-timer-arc");
    this.elChargeLabel = document.getElementById("bb-charge-label");
    this.elGameOver = document.getElementById("bb-gameover");
    this.elWinnerTitle = document.getElementById("bb-winner-title");
    this.elFinalScore = document.getElementById("bb-final-score");

    document.getElementById("bb-play-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.startMatch();
    });
    document.getElementById("bb-rematch-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.startMatch();
    });
  }

  _buildGamepadDeck() {
    // Left slot: 4-way D-pad
    const dpad = document.createElement("div");
    dpad.className = "bb-dpad";
    const dirs = [
      { cls: "up",    lbl: "▲", dx: 0, dz: -1 },
      { cls: "down",  lbl: "▼", dx: 0, dz: 1  },
      { cls: "left",  lbl: "◀", dx: -1, dz: 0 },
      { cls: "right", lbl: "▶", dx: 1, dz: 0  },
    ];
    const activeDirs = new Set();
    const recomputePad = () => {
      let x = 0, z = 0;
      activeDirs.forEach((d) => { x += d.dx; z += d.dz; });
      this.padDir.x = Math.max(-1, Math.min(1, x));
      this.padDir.z = Math.max(-1, Math.min(1, z));
    };
    dirs.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gsgp-btn bb-dpad-btn bb-dpad-" + d.cls;
      btn.textContent = d.lbl;
      btn.setAttribute("aria-label", d.cls);
      const down = () => { this.sound.unlock(); btn.classList.add("down"); activeDirs.add(d); recomputePad(); };
      const up = () => { btn.classList.remove("down"); activeDirs.delete(d); recomputePad(); };
      btn.addEventListener("pointerdown", (e) => { try { btn.setPointerCapture(e.pointerId); } catch (_) {} down(); });
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("lostpointercapture", up);
      dpad.appendChild(btn);
    });
    const center = document.createElement("div");
    center.className = "bb-dpad-center";
    dpad.appendChild(center);
    this.pad.addToSlot("left", dpad);

    // Right slot: 4 tactile arcade buttons (SHOOT, PASS, COMBO, SPRINT)
    const ab = document.createElement("div");
    ab.className = "bb-ab-cluster";
    const mkAct = (cls, label, onDown, onUp) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gsgp-btn bb-act-btn " + cls;
      b.textContent = label;
      const down = () => { this.sound.unlock(); b.classList.add("down"); onDown && onDown(); };
      const up = () => { if (!b.classList.contains("down")) return; b.classList.remove("down"); onUp && onUp(); };
      b.addEventListener("pointerdown", (e) => { try { b.setPointerCapture(e.pointerId); } catch (_) {} down(); });
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
      b.addEventListener("lostpointercapture", up);
      ab.appendChild(b);
    };
    mkAct("bb-btn-shoot", "SHOOT",
      () => { this.padButtons.shoot = true; this.handleShootDown(); },
      () => { this.padButtons.shoot = false; this.handleShootUp(); }
    );
    mkAct("bb-btn-pass", "PASS", () => this.handlePassOrSwitch());
    mkAct("bb-btn-combo", "SPIN", () => this.handleComboOrSteal());
    mkAct("bb-btn-sprint", "RUN",
      () => { this.padButtons.sprint = true; },
      () => { this.padButtons.sprint = false; }
    );
    this.pad.addToSlot("right", ab);

    // Bottom slot: minimal AUDIO & MENU pills
    this.btnAudio = this.pad.addButton("bottom", {
      label: "SFX ON",
      className: "bb-pill-btn",
      onClick: () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        this.btnAudio.textContent = muted ? "SFX OFF" : "SFX ON";
      },
    });
    this.pad.addButton("bottom", {
      label: "MENU",
      className: "bb-pill-btn",
      onClick: () => {
        if (this.state !== "menu") this.returnToMenu();
      },
    });
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1224);
    this.scene.fog = new THREE.FogExp2(0x0b1224, 0.0155);

    this.camera = new THREE.PerspectiveCamera(46, 16 / 10, 0.1, 120);
    this.camera.position.set(0, 10.5, 16.5);
    this.camLookAt = new THREE.Vector3(0, 1.5, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.renderer.domElement.id = "bb-canvas";
    this.pad.setScreen(this.renderer.domElement);

    const resize = () => {
      const rect = this.viewport.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    window.addEventListener("resize", resize);
    new ResizeObserver(resize).observe(this.viewport);
    resize();
  }

  _bindInputs() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(code)) {
        e.preventDefault();
      }
      this.sound.unlock();
      if (this.keys.has(code)) return;
      this.keys.add(code);

      if (this.state === "menu" && (code === "Enter" || code === "Space")) {
        this.startMatch();
        return;
      }
      if (this.state === "gameover" && (code === "Enter" || code === "Space")) {
        this.startMatch();
        return;
      }
      if (this.state !== "playing") return;

      if (code === "Space") this.handleShootDown();
      else if (code === "KeyE" || code === "KeyX" || code === "Tab") this.handlePassOrSwitch();
      else if (code === "KeyC" || code === "KeyQ") this.handleCombo();
      else if (code === "KeyF") this.handleSteal();
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space") {
        this.handleShootUp();
      }
    });
  }

  async _boot() {
    const loader = new GLTFLoader();
    this.arena = buildArena(this.scene, loader);
    const { stickmanTemplate, ballTemplate, gradientMap } = await loadModels(loader);
    await this.arena.hoopReady;

    this.ball = new BasketballPhysics(this.scene, ballTemplate, this.sound, this.arena);

    // Spawn 10 unique cel-shaded stickman bots (5 Blue vs 5 Orange)
    this.bots = [];
    TEAM_PALETTES.blue.forEach((info, i) => {
      const bot = new StickmanBot({
        id: "blue_" + i,
        team: "blue",
        index: i,
        info,
        template: stickmanTemplate,
        gradientMap,
        isHuman: i === 0,
      });
      this.scene.add(bot.group);
      this.bots.push(bot);
    });
    TEAM_PALETTES.orange.forEach((info, i) => {
      const bot = new StickmanBot({
        id: "orange_" + i,
        team: "orange",
        index: i,
        info,
        template: stickmanTemplate,
        gradientMap,
        isHuman: false,
      });
      this.scene.add(bot.group);
      this.bots.push(bot);
    });

    this.humanBot = this.bots[0];
    this.heroBot = this.bots[0];

    this._setupMenuScene();

    // Expose lightweight test/debug hook for QA verification
    window.__BASKETBOTS__ = {
      getState: () => ({
        state: this.state,
        score: { ...this.score },
        gameClock: this.gameClock,
        timeScale: this.timeScale,
        chargeActive: this.charge.active,
        chargeIsDunk: this.charge.isDunk,
        chargeValue: this.charge.value,
        holder: this.ball.holder ? this.ball.holder.id : null,
        botCount: this.bots.length,
        ballRotY: this.ball.mesh.rotation.y,
      }),
      startMatch: () => this.startMatch(),
      positionForDunk: () => {
        if (this.state !== "playing") this.startMatch();
        this.ball.holder = this.humanBot;
        this.humanBot.pos.set(COURT.HOOP_X - 3.0, 0, 0.2);
        this.humanBot.vel.set(7.5, 0, 0);
        this.humanBot.yaw = Math.PI / 2;
      },
      triggerShootDown: () => this.handleShootDown(),
      triggerShootUp: () => this.handleShootUp(),
      triggerCombo: () => this.handleCombo(),
    };

    this._lastTime = performance.now();
    requestAnimationFrame((now) => this._loop(now));
  }

  _setupMenuScene() {
    this.state = "menu";
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;
    this._cancelCharge();

    this.elMenu.classList.remove("hidden");
    this.elHud.classList.add("hidden");
    this.elGameOver.classList.add("hidden");

    // Place hero stickman front-and-center spinning the 3D basketball on fingertip!
    this.bots.forEach((b, idx) => {
      if (idx === 0) {
        b.group.visible = true;
        b.pos.set(0, 0, 0);
        b.vel.set(0, 0, 0);
        b.y = 0;
        b.vy = 0;
        b.yaw = 0.22;
        b.animMode = "menuSpin";
        b.ringMesh.visible = true;
      } else {
        // Hide other bots during hero menu showcase for crisp composition
        b.group.visible = false;
      }
    });

    this.ball.holder = this.heroBot;
    this.ball.angVel.set(0.6, 13.5, 0.2); // Crisp visible 3D seam spin!
  }

  returnToMenu() {
    this._setupMenuScene();
  }

  startMatch() {
    this.score.blue = 0;
    this.score.orange = 0;
    this.gameClock = GAME_DURATION;
    this.shotClock = SHOT_CLOCK_MAX;
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;
    this._cancelCharge();
    this.ai.resetTimers();

    this.bots.forEach((b) => {
      b.group.visible = true;
      b.animMode = "idle";
      b.comboTimer = 0;
      b.stunTimer = 0;
    });

    this._resetCourtPositions("blue");
    this.state = "playing";
    this.ball.mesh.scale.setScalar(1);
    this.elMenu.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this.elHud.classList.remove("hidden");
    this._updateScoreHud();
    this.sound.playWhistle();
    this._showCallout("TIP-OFF! 5v5", "#38bdf8");
  }

  _resetCourtPositions(possessionTeam) {
    const blueStarts = [
      [-2.2, 0.0], [-4.8, -3.6], [-4.8, 3.6], [-7.5, -2.0], [-7.5, 2.0],
    ];
    const orangeStarts = [
      [2.2, 0.0], [4.8, -3.6], [4.8, 3.6], [7.5, -2.0], [7.5, 2.0],
    ];
    this.bots.forEach((b) => {
      const arr = b.team === "blue" ? blueStarts : orangeStarts;
      const p = arr[b.index];
      b.pos.set(p[0], 0, p[1]);
      b.vel.set(0, 0, 0);
      b.y = 0;
      b.vy = 0;
      b.onGround = true;
      b.yaw = b.team === "blue" ? Math.PI / 2 : -Math.PI / 2;
      b.animMode = "idle";
      b.comboTimer = 0;
    });

    this._setHumanBot(this.bots[0]);
    const starter = possessionTeam === "blue" ? this.bots[0] : this.bots[5];
    this.ball.holder = starter;
    this.ball.isShotInFlight = false;
    this.ball.isPassInFlight = false;
    this.ball.scoredThisFlight = false;
    this.ball.pickupLockout = 0;
    this.shotClock = SHOT_CLOCK_MAX;
  }

  _setHumanBot(bot) {
    this.bots.forEach((b) => b.setControlled(b === bot));
    this.humanBot = bot;
  }

  _showCallout(text, color = "#38bdf8") {
    this.elCallout.textContent = text;
    this.elCallout.style.color = color;
    this.elCallout.classList.remove("hidden");
    this.elCallout.classList.remove("pop");
    void this.elCallout.offsetWidth;
    this.elCallout.classList.add("pop");
    this.calloutTimer = 1.45;
  }

  _updateScoreHud() {
    this.elScoreBlue.textContent = String(this.score.blue);
    this.elScoreOrange.textContent = String(this.score.orange);
    const secs = Math.max(0, Math.ceil(this.gameClock));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    this.elClock.textContent = m + ":" + (s < 10 ? "0" + s : s);
    this.elShotClock.textContent = ":" + String(Math.max(0, Math.ceil(this.shotClock))).padStart(2, "0");
  }

  // =========================================================================
  // PLAYER ACTIONS: Slow-Mo Charged Shot, Run-Up Slow-Mo Dunk, Combos, Pass
  // =========================================================================
  handleShootDown() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;

    // On defense or off-ball: vertical block jump!
    if (this.ball.holder !== hb) {
      if (hb.onGround) {
        hb.vy = 8.4;
        hb.onGround = false;
        hb.animMode = "block";
      }
      return;
    }

    if (this.charge.active) return;

    // Check if inside dunk zone & moving toward right hoop (+X) -> RUN-UP DUNK!
    const hoop = this.arena.hoops.right;
    const distToHoop = Math.hypot(hoop.rimPos.x - hb.pos.x, hoop.rimPos.z - hb.pos.z);
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.padButtons.sprint;
    const movingTowardHoop = hb.vel.x > 1.8 || (sprinting && distToHoop < 5.0);

    const isDunk = distToHoop < 4.8 && (sprinting || movingTowardHoop || distToHoop < 3.1);

    this.charge.active = true;
    this.charge.isDunk = isDunk;
    this.charge.elapsedReal = 0;
    this.charge.value = 0;
    this.charge.dunkProgress = 0;
    this.charge.dunkSlammed = false;
    this.charge.dunkSide = "right";
    this.charge.dunkStartPos.copy(hb.pos);
    this.charge.dunkTargetRim.copy(hoop.rimPos);

    // Face the hoop immediately
    hb.yaw = Math.atan2(hoop.rimPos.x - hb.pos.x, hoop.rimPos.z - hb.pos.z);

    // Trigger cinematic slow-mo!
    this.targetTimeScale = isDunk ? 0.22 : 0.25;
    this.sound.playSlowMoEnter();

    if (isDunk) {
      hb.onGround = false;
      this.elChargeLabel.textContent = "DUNK!";
      this._showCallout("SLOW-MO DUNK!", "#facc15");
    } else {
      this.elChargeLabel.textContent = "SHOT";
    }
    this.elChargeWrap.classList.remove("hidden");
  }

  handleShootUp() {
    if (!this.charge.active) return;
    this._releaseCharge();
  }

  _cancelCharge() {
    this.charge.active = false;
    this.charge.isDunk = false;
    this.targetTimeScale = 1.0;
    this.timeScale = 1.0;
    if (this.elChargeWrap) this.elChargeWrap.classList.add("hidden");
  }

  _releaseCharge() {
    const hb = this.humanBot;
    const val = this.charge.value;
    const isDunk = this.charge.isDunk;

    // ALWAYS restore timeScale cleanly!
    this.charge.active = false;
    this.targetTimeScale = 1.0;
    this.elChargeWrap.classList.add("hidden");

    if (this.ball.holder !== hb) return;

    // Sweet spot is [0.58, 0.84]
    const inGreen = val >= 0.58 && val <= 0.84;
    const err = inGreen ? 0 : (val < 0.58 ? (val - 0.58) * 1.4 : (val - 0.84) * 1.8);

    if (isDunk) {
      // Complete slam at the rim!
      const rim = this.arena.hoops.right.rimPos;
      hb.pos.x = rim.x - 0.65;
      hb.pos.z = rim.z;
      hb.y = Math.max(hb.y, 1.45);
      hb.vy = -1.5;
      this.ball.slamDunk(hb, "right");
      this.camShake = 0.55;
      this._showCallout(inGreen ? "MONSTER DUNK! +2" : "SLAM DUNK! +2", "#facc15");
      return;
    }

    // Jump shot launch!
    hb.vy = 6.2;
    hb.onGround = false;
    const rimPos = this.arena.hoops.right.rimPos;
    const dist = Math.hypot(rimPos.x - hb.pos.x, rimPos.z - hb.pos.z);
    const isThree = dist >= COURT.THREE_PT_R - 0.15;

    this.ball.pos.set(hb.pos.x, hb.y + 1.95, hb.pos.z);
    this.ball.launchShot(hb, rimPos, err, isThree, inGreen);
    if (inGreen) {
      this._showCallout(isThree ? "PERFECT 3PT!" : "GREEN RELEASE!", "#4ade80");
    } else if (val < 0.58) {
      this._showCallout("EARLY RELEASE", "#fb923c");
    } else {
      this._showCallout("LATE RELEASE", "#f87171");
    }
  }

  handleCombo() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder !== hb || this.charge.active || !hb.onGround) return;

    const moves = [
      { type: "crossover",  label: "CROSSOVER!" },
      { type: "behindBack", label: "BEHIND THE BACK!" },
      { type: "spin360",    label: "360° SPIN MOVE!" },
    ];
    const m = moves[this.comboCycle % moves.length];
    this.comboCycle++;
    hb.triggerCombo(m.type);
    this.sound.playComboSwoosh();
    this.ball.setTrail(0.42, 0x38bdf8);

    // Burst speed boost along facing / move direction!
    const fx = Math.sin(hb.yaw);
    const fz = Math.cos(hb.yaw);
    hb.vel.x += fx * 5.2;
    hb.vel.z += fz * 5.2;

    // Ankle-break nearby defenders!
    this.bots.forEach((b) => {
      if (b.team !== hb.team) {
        const d = Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z);
        if (d < 2.4) {
          b.stunTimer = 0.75;
        }
      }
    });

    this._showCallout(m.label, "#38bdf8");
  }

  handleComboOrSteal() {
    if (this.ball.holder === this.humanBot) this.handleCombo();
    else this.handleSteal();
  }

  handleSteal() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder === hb || hb.stealCooldown > 0) return;

    hb.stealCooldown = 0.55;
    hb.animMode = "steal";
    hb.actionTimer = 0.28;
    // Small lunge forward
    hb.vel.x += Math.sin(hb.yaw) * 4.5;
    hb.vel.z += Math.cos(hb.yaw) * 4.5;

    const holder = this.ball.holder;
    if (holder && holder.team !== hb.team) {
      const d = Math.hypot(holder.pos.x - hb.pos.x, holder.pos.z - hb.pos.z);
      if (d < 1.85) {
        this.ball.holder = hb;
        this.shotClock = SHOT_CLOCK_MAX;
        this.sound.playComboSwoosh();
        this._showCallout("STEAL!", "#4ade80");
      }
    }
  }

  handlePassOrSwitch() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;

    if (this.ball.holder === hb && !this.charge.active) {
      // Find best blue teammate (prefer forward / open)
      const mates = this.bots.filter((b) => b.team === "blue" && b !== hb);
      mates.sort((a, b) => {
        const da = Math.hypot(a.pos.x - hb.pos.x, a.pos.z - hb.pos.z);
        const db = Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z);
        const scoreA = a.pos.x * 0.45 - da * 0.35;
        const scoreB = b.pos.x * 0.45 - db * 0.35;
        return scoreB - scoreA;
      });
      if (mates[0]) {
        this.ball.launchPass(hb, mates[0]);
        this._setHumanBot(mates[0]);
      }
    } else {
      // Switch to closest Blue defender to the ball!
      const blues = this.bots.filter((b) => b.team === "blue");
      blues.sort((a, b) => {
        const da = Math.hypot(a.pos.x - this.ball.pos.x, a.pos.z - this.ball.pos.z);
        const db = Math.hypot(b.pos.x - this.ball.pos.x, b.pos.z - this.ball.pos.z);
        return da - db;
      });
      const next = blues[0] === hb && blues[1] ? blues[1] : blues[0];
      if (next) this._setHumanBot(next);
    }
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const realDt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;

    // Smoothly interpolate timeScale
    this.timeScale += (this.targetTimeScale - this.timeScale) * Math.min(1, realDt * 12);
    const dt = realDt * this.timeScale;

    if (this.calloutTimer > 0) {
      this.calloutTimer -= realDt;
      if (this.calloutTimer <= 0) this.elCallout.classList.add("hidden");
    }

    if (this.state === "menu") {
      this._updateMenu(realDt);
    } else if (this.state === "playing") {
      this._updatePlaying(dt, realDt);
    } else if (this.state === "scored") {
      this._updateScored(dt, realDt);
    } else if (this.state === "gameover") {
      this.arena.update(realDt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _updateMenu(dt) {
    this.arena.update(dt);
    this.menuOrbitAngle += dt * 0.36;

    // Hero stickman spinning basketball on raised right hand!
    this.heroBot.updateAnimation(dt, true, false, false, 0);
    const tipPos = this.heroBot.getRightHandWorldPos();
    this.ball.pos.set(tipPos.x, tipPos.y + BALL_R + 0.09, tipPos.z);
    this.ball.mesh.scale.setScalar(1.22);
    this.ball.update(dt);
    this.ball.mesh.scale.setScalar(1.22);

    // Smooth cinematic showcase framing showing full stickman + spinning ball above PLAY button
    const camR = 4.95;
    this.camera.position.set(
      Math.sin(this.menuOrbitAngle) * 1.15,
      1.68 + Math.sin(this.menuOrbitAngle * 0.7) * 0.10,
      camR
    );
    this.camera.lookAt(0.08, 0.98, 0);
  }

  _updateScored(dt, realDt) {
    this.arena.update(dt);
    this.ball.update(dt);
    this.bots.forEach((b) => {
      b.vel.multiplyScalar(0.9);
      b.updateAnimation(dt, false, false, false, 0);
    });
    this.scoredPauseTimer -= realDt;
    if (this.scoredPauseTimer <= 0) {
      this._resetCourtPositions(this.nextInboundTeam);
      this.state = "playing";
      this._updateScoreHud();
    }
    this._updateGameplayCamera(realDt);
  }

  _updatePlaying(dt, realDt) {
    this.arena.update(dt);

    // Update game clock & shot clock (scaled by timeScale so slow-mo feels fair!)
    this.gameClock -= dt;
    this.shotClock -= dt;
    if (this.gameClock <= 0) {
      this.gameClock = 0;
      this._finishMatch();
      return;
    }
    if (this.shotClock <= 0) {
      // Shot clock violation -> turnover
      const nextTeam = this.ball.holder && this.ball.holder.team === "blue" ? "orange" : "blue";
      this.sound.playBuzzer();
      this._showCallout("SHOT CLOCK VIOLATION", "#f87171");
      this._resetCourtPositions(nextTeam);
    }
    this._updateScoreHud();

    // Update Slow-Mo Charge Meter & Dunk Flight!
    if (this.charge.active) {
      this.charge.elapsedReal += realDt;
      const tNorm = Math.min(1, this.charge.elapsedReal / CHARGE_TIME_LIMIT);
      this.charge.value = Math.min(1, this.charge.elapsedReal / (CHARGE_TIME_LIMIT * 0.92));

      // Update SVG radial charge ring (circumference = 2 * PI * 42 = 263.89)
      const C = 263.89;
      this.elChargeArc.style.strokeDashoffset = String(C * (1 - this.charge.value));
      const inGreen = this.charge.value >= 0.58 && this.charge.value <= 0.84;
      this.elChargeArc.style.stroke = inGreen ? "#4ade80" : (this.charge.value > 0.84 ? "#f87171" : "#38bdf8");

      // Outer countdown timer ring (circumference = 2 * PI * 50 = 314.16)
      const CT = 314.16;
      this.elTimerArc.style.strokeDashoffset = String(CT * tNorm);

      // If dunking: fly hero along a dramatic parabolic leap toward the rim!
      if (this.charge.isDunk) {
        this.charge.dunkProgress = Math.min(0.82, tNorm * 0.95);
        const p = this.charge.dunkProgress;
        const rim = this.charge.dunkTargetRim;
        const start = this.charge.dunkStartPos;
        const targetX = rim.x - 0.62;
        const targetZ = rim.z;
        this.humanBot.pos.x = THREE.MathUtils.lerp(start.x, targetX, p);
        this.humanBot.pos.z = THREE.MathUtils.lerp(start.z, targetZ, p);
        this.humanBot.y = Math.sin(p * Math.PI * 0.72) * 1.95;
      }

      // Auto-release if limited timer expires!
      if (this.charge.elapsedReal >= CHARGE_TIME_LIMIT) {
        this._releaseCharge();
      }
    }

    // Update Human Input Movement
    this._updateHumanMovement(dt);

    // Update AI bots
    const aiCtx = {
      bots: this.bots,
      ball: this.ball,
      onAIShoot: (bot) => {
        const side = bot.team === "blue" ? "right" : "left";
        const rimPos = this.arena.hoops[side].rimPos;
        const dist = Math.hypot(rimPos.x - bot.pos.x, rimPos.z - bot.pos.z);
        const isThree = dist >= COURT.THREE_PT_R - 0.15;
        const err = (Math.random() - 0.5) * 0.95;
        bot.vy = 5.8;
        bot.onGround = false;
        this.ball.pos.set(bot.pos.x, bot.y + 1.95, bot.pos.z);
        this.ball.launchShot(bot, rimPos, err, isThree, Math.abs(err) < 0.18);
      },
      onAIPass: (passer, target) => {
        this.ball.launchPass(passer, target);
      },
      onAIDunk: (bot) => {
        const side = bot.team === "blue" ? "right" : "left";
        bot.vy = 7.4;
        bot.onGround = false;
        this.ball.slamDunk(bot, side);
        this.camShake = 0.35;
      },
      onAIBlock: (bot) => {
        bot.vy = 7.8;
        bot.onGround = false;
      },
    };
    this.bots.forEach((b) => this.ai.updateBot(b, dt, aiCtx));

    // Integrate Bot Physics & Separation
    this._integrateBots(dt);

    // Update Ball Position when Held (synced to dribbling hand or overhead dunk/shot!)
    if (this.ball.holder) {
      const h = this.ball.holder;
      const isCharging = this.charge.active && h === this.humanBot;
      const isDunk = isCharging && this.charge.isDunk;

      if (isDunk || isCharging) {
        const hp = h.getRightHandWorldPos();
        this.ball.pos.set(hp.x, hp.y + 0.14, hp.z);
        this.ball.angVel.set(2, 10, 2);
      } else {
        // Bouncy procedural dribble synced with stickman hand!
        const hp = h.dribbleHand >= 0 ? h.getRightHandWorldPos() : h.getLeftHandWorldPos();
        const bounceWave = Math.abs(Math.sin(h.dribblePhase * 0.5));
        const dribbleY = BALL_R + bounceWave * Math.max(0.45, hp.y - BALL_R);
        if (bounceWave < 0.08 && this.ball.lastBounceSfx <= 0) {
          this.sound.playBounce(0.42);
          this.ball.squash = 0.45;
          this.ball.lastBounceSfx = 0.18;
        }
        const sideOff = h.dribbleHand * 0.28;
        const fwdOff = 0.32;
        const fx = Math.sin(h.yaw);
        const fz = Math.cos(h.yaw);
        const rx = fz;
        const rz = -fx;
        this.ball.pos.set(
          h.pos.x + fx * fwdOff + rx * sideOff,
          dribbleY,
          h.pos.z + fz * fwdOff + rz * sideOff
        );
        this.ball.angVel.set(6, 5, 4);
      }
    }

    // Step Ball Physics & Score Detection
    this.ball.update(dt, (scoringTeam, pts, hoopSide) => {
      this._onScore(scoringTeam, pts, hoopSide);
    });

    // Ball Pickup / Rebound / Pass Catch / Block Detection
    if (!this.ball.holder && this.ball.pickupLockout <= 0) {
      for (const b of this.bots) {
        const dx = this.ball.pos.x - b.pos.x;
        const dz = this.ball.pos.z - b.pos.z;
        const dy = this.ball.pos.y - (b.y + 1.15);
        const dist = Math.hypot(dx, dz);

        if (this.ball.isPassInFlight && this.ball.passTarget === b && dist < 1.15 && Math.abs(dy) < 1.2) {
          this.ball.holder = b;
          this.ball.isPassInFlight = false;
          if (b.team === "blue") this._setHumanBot(b);
          break;
        }

        if (this.ball.isShotInFlight && !b.onGround && b !== this.ball.lastShooter && b.team !== this.ball.shotTeam) {
          if (dist < 0.85 && Math.abs(this.ball.pos.y - (b.y + 1.85)) < 0.75 && this.ball.vel.y > -2) {
            this.ball.vel.x = -this.ball.vel.x * 0.7 + (Math.random() - 0.5) * 4;
            this.ball.vel.y = 3.5;
            this.ball.vel.z += (Math.random() - 0.5) * 4;
            this.ball.isShotInFlight = false;
            this.ball.pickupLockout = 0.25;
            this.sound.playBackboard();
            this._showCallout("BLOCKED!", "#facc15");
            break;
          }
        }

        if (!this.ball.isShotInFlight && dist < 0.85 && this.ball.pos.y < b.y + 2.1) {
          const prevTeam = this.ball.shotTeam;
          this.ball.holder = b;
          this.ball.isPassInFlight = false;
          if (prevTeam && prevTeam !== b.team) {
            this.shotClock = SHOT_CLOCK_MAX;
          }
          if (b.team === "blue") this._setHumanBot(b);
          break;
        }
      }
    }

    // Animate all 10 bots
    this.bots.forEach((b) => {
      const hasBall = this.ball.holder === b;
      const isCh = this.charge.active && b === this.humanBot && !this.charge.isDunk;
      const isDk = this.charge.active && b === this.humanBot && this.charge.isDunk;
      b.updateAnimation(dt, hasBall, isCh, isDk, this.charge.dunkProgress);
    });

    this._updateGameplayCamera(realDt);
  }

  _updateHumanMovement(dt) {
    const hb = this.humanBot;
    if (this.charge.active) {
      if (!this.charge.isDunk) {
        hb.vel.multiplyScalar(0.82);
      }
      return;
    }

    let ix = this.padDir.x;
    let iz = this.padDir.z;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;

    const len = Math.hypot(ix, iz);
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.padButtons.sprint;
    const maxSpeed = sprinting ? 9.4 : 7.0;

    if (len > 0.05) {
      ix /= len;
      iz /= len;
      hb.vel.x += (ix * maxSpeed - hb.vel.x) * Math.min(1, dt * 12);
      hb.vel.z += (iz * maxSpeed - hb.vel.z) * Math.min(1, dt * 12);
      const targetYaw = Math.atan2(ix, iz);
      let diff = targetYaw - hb.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      hb.yaw += diff * Math.min(1, dt * 14);
    } else {
      hb.vel.x *= Math.max(0, 1 - dt * 11);
      hb.vel.z *= Math.max(0, 1 - dt * 11);
    }
  }

  _integrateBots(dt) {
    for (const b of this.bots) {
      if (!(this.charge.active && this.charge.isDunk && b === this.humanBot)) {
        b.pos.x += b.vel.x * dt;
        b.pos.z += b.vel.z * dt;
        if (!b.onGround || b.y > 0) {
          b.vy += GRAVITY * dt;
          b.y += b.vy * dt;
          if (b.y <= 0) {
            b.y = 0;
            b.vy = 0;
            b.onGround = true;
          }
        }
      }

      b.pos.x = Math.max(-COURT.HALF_W + 0.6, Math.min(COURT.HALF_W - 0.6, b.pos.x));
      b.pos.z = Math.max(-COURT.HALF_D + 0.6, Math.min(COURT.HALF_D - 0.6, b.pos.z));
    }

    for (let i = 0; i < this.bots.length; i++) {
      for (let j = i + 1; j < this.bots.length; j++) {
        const a = this.bots[i], b = this.bots[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = 0.92;
        if (d < minD && d > 0.001) {
          const push = (minD - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          a.pos.x -= nx * push;
          a.pos.z -= nz * push;
          b.pos.x += nx * push;
          b.pos.z += nz * push;
        }
      }
    }
  }

  _onScore(scoringTeam, pts, hoopSide) {
    if (this.state !== "playing") return;
    this.score[scoringTeam] += pts;
    this._updateScoreHud();
    this.state = "scored";
    this.scoredPauseTimer = 1.65;
    this.nextInboundTeam = scoringTeam === "blue" ? "orange" : "blue";

    this.bots.forEach((b) => {
      if (b.team === scoringTeam) {
        b.animMode = "celebrate";
        b.actionTimer = 1.5;
      }
    });

    const label = (scoringTeam === "blue" ? "BLUE" : "ORANGE") + " +" + pts + "!";
    this._showCallout(label, scoringTeam === "blue" ? "#38bdf8" : "#fb923c");
  }

  _finishMatch() {
    this._cancelCharge();
    this.state = "gameover";
    this.sound.playBuzzer();
    this.elHud.classList.add("hidden");
    this.elGameOver.classList.remove("hidden");

    if (this.score.blue > this.score.orange) {
      this.elWinnerTitle.textContent = "BLUE TEAM WINS!";
      this.elWinnerTitle.style.color = "#38bdf8";
    } else if (this.score.orange > this.score.blue) {
      this.elWinnerTitle.textContent = "ORANGE TEAM WINS!";
      this.elWinnerTitle.style.color = "#fb923c";
    } else {
      this.elWinnerTitle.textContent = "OVERTIME DRAW!";
      this.elWinnerTitle.style.color = "#facc15";
    }
    this.elFinalScore.textContent = `BLUE ${this.score.blue}  —  ${this.score.orange} ORANGE`;
  }

  _updateGameplayCamera(realDt) {
    const focusX = this.ball.pos.x * 0.65 + this.humanBot.pos.x * 0.35;
    const focusZ = this.ball.pos.z * 0.45 + this.humanBot.pos.z * 0.25;

    let desiredPos;
    let desiredLook;

    if (this.charge.active) {
      const hb = this.humanBot;
      desiredPos = new THREE.Vector3(hb.pos.x - 3.6, hb.y + 3.4, hb.pos.z + 6.4);
      desiredLook = new THREE.Vector3(
        (hb.pos.x + COURT.HOOP_X) * 0.5,
        hb.y + 1.8,
        hb.pos.z * 0.5
      );
    } else {
      desiredPos = new THREE.Vector3(
        THREE.MathUtils.clamp(focusX * 0.82, -9.5, 9.5),
        9.4,
        14.8 + THREE.MathUtils.clamp(focusZ * 0.28, -2.0, 2.2)
      );
      desiredLook = new THREE.Vector3(
        THREE.MathUtils.clamp(focusX * 0.92, -11.5, 11.5),
        1.45,
        THREE.MathUtils.clamp(focusZ * 0.55, -3.5, 3.5)
      );
    }

    this.camera.position.lerp(desiredPos, Math.min(1, realDt * 6.5));
    this.camLookAt.lerp(desiredLook, Math.min(1, realDt * 8.5));

    if (this.camShake > 0.001) {
      this.camShake = Math.max(0, this.camShake - realDt * 1.8);
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.8;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.8;
    }

    this.camera.lookAt(this.camLookAt);
  }
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", () => new BasketBotsGame());
} else {
  new BasketBotsGame();
}
