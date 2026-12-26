import * as THREE from "../vendor/three.module.js";
import { GLTFLoader } from "../vendor/loaders/GLTFLoader.js";
import { SoundEngine } from "./audio.js";
import { buildArena, COURT } from "./arena.js";
import {
  loadModels,
  StickmanBot,
  ROSTER_BOTS,
  TEAM_PALETTES,
  CUSTOM_SCARF_COLORS,
  CUSTOM_ACCENT_COLORS,
  CUSTOM_HEAD_STYLES,
  CUSTOM_ARCHETYPES,
  loadCustomBot,
  saveCustomBot,
} from "./stickman.js";
import { BasketballPhysics, BALL_R, GRAVITY } from "./physics.js";
import { BasketballAI } from "./ai.js";

const GAME_DURATION = 120; // 2:00 arcade match
const SHOT_CLOCK_MAX = 24;
const CHARGE_TIME_LIMIT = 1.15;

class BasketBotsGame {
  constructor() {
    this.sound = new SoundEngine();
    this.ai = new BasketballAI();

    // Game state: "menu" | "charselect" | "playing" | "scored" | "gameover"
    this.state = "menu";
    this.score = { blue: 0, orange: 0 };
    this.gameClock = GAME_DURATION;
    this.shotClock = SHOT_CLOCK_MAX;
    this.scoredPauseTimer = 0;
    this.nextInboundTeam = "blue";

    // Character Select & Custom Creator state
    this.selectedTab = "roster"; // "roster" | "custom"
    this.selectedRosterIndex = 0;
    this.customConfig = loadCustomBot();

    // Time scale & camera juice
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;
    this.camShake = 0;
    this.menuOrbitAngle = 0;
    this.shotCamTimer = 0; // Slow-mo ball-tracking cam flying over outstretched defenders!

    // Input state
    this.keys = new Set();
    this.padDir = { x: 0, z: 0 };
    this.padButtons = { shoot: false, sprint: false };
    this.comboCycle = 0;

    // Hype / Special Move meter (0..100)
    this.hype = 35;
    this.activeSpecialId = null;

    // Slow-mo Shot / Dunk charge state
    this.charge = {
      active: false,
      isDunk: false,
      elapsedReal: 0,
      value: 0,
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
    this._lastClockSec = -1;
    this._lastFeaturedId = "";
    this._pivotCooldown = 0;

    this._initUI();
    this._initRenderer();
    this._bindInputs();
    this._boot();
  }

  _initUI() {
    this.pad = window.GSGamepadUI.mount("#gsgp-host");
    this.viewport = this.pad.screen;

    this._buildGamepadDeck();

    // Screen overlays
    this.elMenu = document.getElementById("bb-menu");
    this.elCharSelect = document.getElementById("bb-char-select");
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
    this.elHypeHud = document.getElementById("bb-hype-hud");
    this.elHypeFill = document.getElementById("bb-hype-fill");
    this.elActiveName = document.getElementById("bb-active-name");
    this.elSpecialLbl = document.getElementById("bb-special-lbl");
    this.elScoreFlash = document.getElementById("bb-score-flash");
    this.elMusicBtn = document.getElementById("bb-music-btn");

    document.getElementById("bb-play-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.openCharSelect();
    });
    document.getElementById("bb-cs-back").addEventListener("click", () => {
      this._setupMenuScene();
    });
    document.getElementById("bb-tipoff-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.startMatch();
    });
    document.getElementById("bb-rematch-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.startMatch();
    });
    this.elMusicBtn.addEventListener("click", () => {
      this.sound.unlock();
      const muted = this.sound.toggleMusic();
      this.elMusicBtn.classList.toggle("muted", muted);
      this.elMusicBtn.textContent = muted ? "🔇" : "🎵";
    });

    this._initCharSelectUI();
  }

  _initCharSelectUI() {
    const tabRoster = document.getElementById("bb-tab-roster");
    const tabCustom = document.getElementById("bb-tab-custom");
    const rosterPanel = document.getElementById("bb-roster-panel");
    const customPanel = document.getElementById("bb-custom-panel");

    const setTab = (tab) => {
      this.selectedTab = tab;
      tabRoster.classList.toggle("active", tab === "roster");
      tabCustom.classList.toggle("active", tab === "custom");
      rosterPanel.classList.toggle("hidden", tab !== "roster");
      customPanel.classList.toggle("hidden", tab !== "custom");
      this._applyPreviewToHero();
    };
    tabRoster.addEventListener("click", () => setTab("roster"));
    tabCustom.addEventListener("click", () => setTab("custom"));

    // Build all 10 Scarf-Variant Roster chips
    const grid = document.getElementById("bb-roster-grid");
    const chips = [];
    ROSTER_BOTS.forEach((bot, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bb-bot-chip" + (idx === 0 ? " selected" : "");
      btn.dataset.index = String(idx);
      btn.innerHTML = `<span class="bb-swatch-dot" style="background:${bot.scarfCss}"></span><span>${bot.name.split(" ")[0]}</span>`;
      btn.addEventListener("click", () => {
        this.selectedRosterIndex = idx;
        chips.forEach((c, i) => c.classList.toggle("selected", i === idx));
        this._renderRosterInfo();
        this._applyPreviewToHero();
      });
      grid.appendChild(btn);
      chips.push(btn);
    });
    this._renderRosterInfo();

    // Build Custom Character Creator controls
    const nameInput = document.getElementById("bb-cust-name");
    nameInput.value = this.customConfig.name || "GIO CUSTOM";
    nameInput.addEventListener("input", () => {
      this.customConfig.name = nameInput.value.toUpperCase().slice(0, 14) || "CUSTOM BOT";
      saveCustomBot(this.customConfig);
      this._applyPreviewToHero();
    });

    // Head style pills
    const headsWrap = document.getElementById("bb-cust-heads");
    const headBtns = [];
    CUSTOM_HEAD_STYLES.forEach((hs) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-mini-pill" + (this.customConfig.headStyle === hs.id ? " active" : "");
      b.textContent = hs.label;
      b.addEventListener("click", () => {
        this.customConfig.headStyle = hs.id;
        headBtns.forEach((x) => x.classList.toggle("active", x === b));
        saveCustomBot(this.customConfig);
        this._applyPreviewToHero();
      });
      headsWrap.appendChild(b);
      headBtns.push(b);
    });

    // Scarf color swatches (all 10 vibrant cel-shaded colors)
    const scarfWrap = document.getElementById("bb-cust-scarves");
    const scarfBtns = [];
    CUSTOM_SCARF_COLORS.forEach((sc) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-color-swatch" + (this.customConfig.scarf === sc.hex ? " active" : "");
      b.style.background = sc.css;
      b.title = sc.name;
      b.addEventListener("click", () => {
        this.customConfig.scarf = sc.hex;
        this.customConfig.scarfCss = sc.css;
        scarfBtns.forEach((x) => x.classList.toggle("active", x === b));
        saveCustomBot(this.customConfig);
        this._applyPreviewToHero();
      });
      scarfWrap.appendChild(b);
      scarfBtns.push(b);
    });

    // Body Accent swatches
    const accWrap = document.getElementById("bb-cust-accents");
    const accBtns = [];
    CUSTOM_ACCENT_COLORS.forEach((ac) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-color-swatch" + (this.customConfig.accent === ac.hex ? " active" : "");
      b.style.background = ac.css;
      b.title = ac.name;
      b.addEventListener("click", () => {
        this.customConfig.accent = ac.hex;
        accBtns.forEach((x) => x.classList.toggle("active", x === b));
        saveCustomBot(this.customConfig);
        this._applyPreviewToHero();
      });
      accWrap.appendChild(b);
      accBtns.push(b);
    });

    // Archetype pills
    const archWrap = document.getElementById("bb-cust-arch");
    const archBtns = [];
    Object.entries(CUSTOM_ARCHETYPES).forEach(([key, arch]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-mini-pill" + (this.customConfig.archetype === key ? " active" : "");
      b.textContent = arch.label;
      b.addEventListener("click", () => {
        this.customConfig.archetype = key;
        archBtns.forEach((x) => x.classList.toggle("active", x === b));
        saveCustomBot(this.customConfig);
        this._applyPreviewToHero();
      });
      archWrap.appendChild(b);
      archBtns.push(b);
    });

    // Special Move select (all 10 unique specials)
    const specSel = document.getElementById("bb-cust-special");
    ROSTER_BOTS.forEach((bot, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = `${bot.special.name} (${bot.name})`;
      specSel.appendChild(opt);
    });
    specSel.value = String(this.customConfig.specialIndex || 0);
    specSel.addEventListener("change", () => {
      this.customConfig.specialIndex = Number(specSel.value) || 0;
      saveCustomBot(this.customConfig);
      this._applyPreviewToHero();
    });
  }

  _renderRosterInfo() {
    const bot = ROSTER_BOTS[this.selectedRosterIndex] || ROSTER_BOTS[0];
    document.getElementById("bb-cs-name").textContent = bot.name;
    document.getElementById("bb-cs-role").textContent = bot.role;
    document.getElementById("bb-cs-spec-name").textContent = "⚡ " + bot.special.name;
    document.getElementById("bb-cs-spec-desc").textContent = bot.special.desc;

    const statsEl = document.getElementById("bb-cs-stats");
    statsEl.innerHTML = [
      ["SPD", bot.stats.speed],
      ["SHT", bot.stats.shot],
      ["DNK", bot.stats.dunk],
      ["DEF", bot.stats.def],
    ].map(([lbl, val]) =>
      `<div class="bb-stat-row"><span>${lbl}</span><div class="bb-stat-bar"><div class="bb-stat-fill" style="width:${val}%"></div></div><span>${val}</span></div>`
    ).join("");
  }

  _getSelectedPlayerConfig() {
    if (this.selectedTab === "custom") {
      const c = this.customConfig;
      const arch = CUSTOM_ARCHETYPES[c.archetype] || CUSTOM_ARCHETYPES.balanced;
      const specBot = ROSTER_BOTS[c.specialIndex || 0] || ROSTER_BOTS[0];
      return {
        name: (c.name || "CUSTOM BOT").toUpperCase(),
        scarf: c.scarf,
        scarfCss: c.scarfCss || "#1d9bf0",
        accent: c.accent || 0xf9fafb,
        headStyle: c.headStyle || "classic",
        stats: arch.stats,
        special: specBot.special,
      };
    }
    const r = ROSTER_BOTS[this.selectedRosterIndex] || ROSTER_BOTS[0];
    return {
      name: r.name,
      scarf: r.scarf,
      scarfCss: r.scarfCss,
      accent: r.accent,
      headStyle: r.headStyle,
      stats: r.stats,
      special: r.special,
    };
  }

  _applyPreviewToHero() {
    if (!this.heroBot) return;
    this.heroBot.applyCustomization(this._getSelectedPlayerConfig());
  }

  _buildGamepadDeck() {
    // Left slot: 360° VIRTUAL ANALOG JOYSTICK (replaces old D-pad!)
    const joyBase = document.createElement("div");
    joyBase.className = "bb-joystick-base";
    joyBase.id = "bb-joystick";
    joyBase.setAttribute("role", "slider");
    joyBase.setAttribute("aria-label", "Analog Movement Joystick");

    const joyRing = document.createElement("div");
    joyRing.className = "bb-joystick-ring";
    const joyNub = document.createElement("div");
    joyNub.className = "bb-joystick-nub";
    joyBase.appendChild(joyRing);
    joyBase.appendChild(joyNub);

    const maxR = 34; // max pixel travel from center
    let activePtr = null;

    const updateStick = (clientX, clientY) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyNub.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      const nx = dx / maxR;
      const nz = dy / maxR;
      const mag = Math.hypot(nx, nz);
      if (mag < 0.08) {
        this.padDir.x = 0;
        this.padDir.z = 0;
      } else {
        this.padDir.x = nx;
        this.padDir.z = nz;
      }
    };

    const resetStick = () => {
      activePtr = null;
      joyBase.classList.remove("dragging");
      joyNub.style.transform = "translate3d(0, 0, 0)";
      this.padDir.x = 0;
      this.padDir.z = 0;
    };

    joyBase.addEventListener("pointerdown", (e) => {
      this.sound.unlock();
      activePtr = e.pointerId;
      joyBase.classList.add("dragging");
      try { joyBase.setPointerCapture(e.pointerId); } catch (_) {}
      updateStick(e.clientX, e.clientY);
    });
    joyBase.addEventListener("pointermove", (e) => {
      if (activePtr === null || e.pointerId !== activePtr) return;
      updateStick(e.clientX, e.clientY);
    });
    joyBase.addEventListener("pointerup", (e) => {
      if (e.pointerId === activePtr) resetStick();
    });
    joyBase.addEventListener("pointercancel", resetStick);
    joyBase.addEventListener("lostpointercapture", resetStick);

    this.pad.addToSlot("left", joyBase);

    // Right slot: SHOOT, PASS/CALL, COMBO, RUN + glowing SPECIAL button!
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
      return b;
    };
    mkAct("bb-btn-shoot", "SHOOT",
      () => { this.padButtons.shoot = true; this.handleShootDown(); },
      () => { this.padButtons.shoot = false; this.handleShootUp(); }
    );
    mkAct("bb-btn-pass", "PASS", () => this.handlePassOrCallOrSwitch());
    mkAct("bb-btn-combo", "COMBO", () => this.handleComboOrSteal());
    mkAct("bb-btn-sprint", "RUN",
      () => { this.padButtons.sprint = true; },
      () => { this.padButtons.sprint = false; }
    );
    this.btnSpecial = mkAct("bb-btn-special", "⚡ SPECIAL", () => this.handleSpecial());
    this.pad.addToSlot("right", ab);

    // Bottom slot: SFX & MENU pills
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
      // Do not steal typing inside Custom Bot Name input!
      if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "SELECT")) {
        return;
      }
      const code = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(code)) {
        e.preventDefault();
      }
      this.sound.unlock();
      if (this.keys.has(code)) return;
      this.keys.add(code);

      if (this.state === "menu" && (code === "Enter" || code === "Space")) {
        this.openCharSelect();
        return;
      }
      if (this.state === "charselect" && code === "Enter") {
        this.startMatch();
        return;
      }
      if (this.state === "gameover" && (code === "Enter" || code === "Space")) {
        this.startMatch();
        return;
      }
      if (this.state !== "playing") return;

      if (code === "Space") this.handleShootDown();
      else if (code === "KeyE" || code === "KeyX" || code === "Tab") this.handlePassOrCallOrSwitch();
      else if (code === "KeyC" || code === "KeyQ") this.handleCombo();
      else if (code === "KeyF") this.handleSteal();
      else if (code === "KeyR" || code === "KeyV") this.handleSpecial();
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

    // Spawn 10 unique cel-shaded stickman bots (5 Blue vs 5 Orange, all 10 scarf variants!)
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

    // Rich QA & verification hook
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
        humanBotId: this.humanBot ? this.humanBot.id : null,
        humanBotName: this.humanBot ? this.humanBot.name : null,
        botCount: this.bots.length,
        ballRotY: this.ball.mesh.rotation.y,
        ballOnFire: this.ball.isOnFire,
        hype: this.hype,
        crowdCount: this.arena.getCrowdCount(),
        crowdState: this.arena.getCrowdState(),
        hasJumbotron: Boolean(this.arena.jumbotron),
        playName: this.ai.getCurrentPlayName(),
        musicPlaying: this.sound.musicPlaying,
        padDir: { ...this.padDir },
        shockedCount: this.bots.filter((b) => b.shockTimer > 0).length,
        slippedCount: this.bots.filter((b) => b.slipTimer > 0).length,
        teammateSpread: this._measureTeammateSpread(),
      }),
      openCharSelect: () => this.openCharSelect(),
      startMatch: () => this.startMatch(),
      positionForDunk: () => {
        if (this.state !== "playing") this.startMatch();
        this.ball.holder = this.humanBot;
        this.humanBot.pos.set(COURT.HOOP_X - 3.0, 0, 0.2);
        this.humanBot.vel.set(7.5, 0, 0);
        this.humanBot.yaw = Math.PI / 2;
        // Put a defender nearby so shocked pose is dramatically visible!
        const def = this.bots.find((b) => b.team === "orange");
        if (def) {
          def.pos.set(COURT.HOOP_X - 1.5, 0, 1.3);
          def.vel.set(0, 0, 0);
        }
      },
      giveBallToTeammate: () => {
        const mate = this.bots.find((b) => b.team === "blue" && b !== this.humanBot);
        if (mate) {
          this.ball.holder = mate;
          this.ball.isPassInFlight = false;
          this.ball.isShotInFlight = false;
        }
      },
      triggerCallForPass: () => this.handlePassOrCallOrSwitch(),
      triggerEnemyPokeLoose: () => {
        const def = this.bots.find((b) => b.team === "orange");
        if (def && this.ball.holder) {
          this._executeBallPoke(def, this.ball.holder);
        }
      },
      fillHypeAndTriggerSpecial: () => {
        this.hype = 100;
        this._updateHypeHud();
        this.handleSpecial();
      },
      triggerShootDown: () => this.handleShootDown(),
      triggerShootUp: () => this.handleShootUp(),
      triggerCombo: () => this.handleCombo(),
    };

    this._lastTime = performance.now();
    requestAnimationFrame((now) => this._loop(now));
  }

  _measureTeammateSpread() {
    const blues = this.bots.filter((b) => b.team === "blue");
    let minD = 99;
    let sumD = 0;
    let pairs = 0;
    for (let i = 0; i < blues.length; i++) {
      for (let j = i + 1; j < blues.length; j++) {
        const d = Math.hypot(blues[i].pos.x - blues[j].pos.x, blues[i].pos.z - blues[j].pos.z);
        minD = Math.min(minD, d);
        sumD += d;
        pairs++;
      }
    }
    return { min: Number(minD.toFixed(2)), avg: Number((sumD / Math.max(1, pairs)).toFixed(2)) };
  }

  _setupMenuScene() {
    this.state = "menu";
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;
    this.shotCamTimer = 0;
    this._cancelCharge();
    this.sound.stopMusic();

    this.elMenu.classList.remove("hidden");
    this.elCharSelect.classList.add("hidden");
    this.elHud.classList.add("hidden");
    this.elGameOver.classList.add("hidden");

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
        b.group.visible = false;
      }
    });

    this.ball.holder = this.heroBot;
    this.ball.fireTimer = 0;
    this.ball.angVel.set(0.6, 13.5, 0.2);
  }

  openCharSelect() {
    this.state = "charselect";
    this.elMenu.classList.add("hidden");
    this.elCharSelect.classList.remove("hidden");
    this.elHud.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this._applyPreviewToHero();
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
    this.shotCamTimer = 0;
    this.hype = 40;
    this._cancelCharge();
    this.ai.resetTimers();

    // Apply selected / custom BasketBot to blue_0!
    this.bots[0].applyCustomization(this._getSelectedPlayerConfig());

    this.bots.forEach((b) => {
      b.group.visible = true;
      b.animMode = "idle";
      b.comboTimer = 0;
      b.stunTimer = 0;
      b.slipTimer = 0;
      b.shockTimer = 0;
      b.specialTimer = 0;
    });

    this._resetCourtPositions("blue");
    this.state = "playing";
    this.ball.mesh.scale.setScalar(1);
    this.ball.fireTimer = 0;
    this.elMenu.classList.add("hidden");
    this.elCharSelect.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this.elHud.classList.remove("hidden");
    this._updateScoreHud();
    this._updateHypeHud();
    this.arena.setCrowdState("idle");
    this.sound.startMusic();
    this.sound.playWhistle();
    this._showCallout("TIP-OFF! 5V5", "#38bdf8");
    this._syncJumbotron("TIP-OFF! 5V5", "#38bdf8", true);
  }

  _resetCourtPositions(possessionTeam) {
    const blueStarts = [
      [-2.2, 0.0], [-5.2, -4.4], [-5.2, 4.4], [-8.0, -2.5], [-8.0, 2.5],
    ];
    const orangeStarts = [
      [2.2, 0.0], [5.2, -4.4], [5.2, 4.4], [8.0, -2.5], [8.0, 2.5],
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
      b.stunTimer = 0;
      b.slipTimer = 0;
      b.shockTimer = 0;
    });

    const starter = this.bots.find((b) => b.team === possessionTeam && b.index === 0) || this.bots[0];
    this.ball.holder = starter;
    this.ball.isShotInFlight = false;
    this.ball.isPassInFlight = false;
    this.ball.wasDunkFlight = false;
    this.ball.fireTimer = 0;
    this.ball.pos.set(starter.pos.x, 1.1, starter.pos.z);
    this.shotClock = SHOT_CLOCK_MAX;
    this._setHumanBot(this.bots[0]);
  }

  _setHumanBot(bot) {
    if (this.humanBot) this.humanBot.setHuman(false);
    this.humanBot = bot;
    this.humanBot.setHuman(true);
    this._updateHypeHud();
  }

  _addHype(amount) {
    this.hype = Math.min(100, this.hype + amount);
    this._updateHypeHud();
  }

  _updateHypeHud() {
    if (!this.elHypeFill || !this.humanBot) return;
    this.elHypeFill.style.width = `${Math.round(this.hype)}%`;
    this.elActiveName.textContent = this.humanBot.name;
    const ready = this.hype >= 100;
    this.elSpecialLbl.textContent = ready ? `⚡ ${this.humanBot.special.name}!` : `⚡ ${Math.round(this.hype)}%`;
    this.elHypeHud.classList.toggle("ready", ready);
    if (this.btnSpecial) {
      this.btnSpecial.classList.toggle("ready", ready);
    }
  }

  _updateScoreHud() {
    this.elScoreBlue.textContent = String(this.score.blue);
    this.elScoreOrange.textContent = String(this.score.orange);
    const secs = Math.max(0, Math.ceil(this.gameClock));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    const clk = `${m}:${s < 10 ? "0" : ""}${s}`;
    this.elClock.textContent = clk;
    this.elShotClock.textContent = ":" + String(Math.max(0, Math.ceil(this.shotClock))).padStart(2, "0");

    // Update Jumbotron clock & featured player close-up once per second or on ball-handler change
    const feat = this.ball.holder || this.humanBot;
    if (secs !== this._lastClockSec || (feat && feat.id !== this._lastFeaturedId)) {
      this._lastClockSec = secs;
      if (feat) this._lastFeaturedId = feat.id;
      this.arena.updateJumbotron({
        blue: this.score.blue,
        orange: this.score.orange,
        clock: clk,
        featured: feat ? {
          name: feat.name,
          scarfCss: "#" + feat.scarfHex.toString(16).padStart(6, "0"),
          headStyle: feat.headStyle,
          team: feat.team,
        } : undefined,
      });
    }
  }

  _syncJumbotron(banner, bannerColor, replayFlash = false) {
    const feat = this.ball.holder || this.humanBot;
    this.arena.updateJumbotron({
      blue: this.score.blue,
      orange: this.score.orange,
      banner,
      bannerColor,
      replayFlash,
      featured: feat ? {
        name: feat.name,
        scarfCss: "#" + feat.scarfHex.toString(16).padStart(6, "0"),
        headStyle: feat.headStyle,
        team: feat.team,
      } : undefined,
    });
  }

  _showCallout(text, color = "#facc15") {
    this.elCallout.textContent = text;
    this.elCallout.style.color = color;
    this.elCallout.classList.remove("hidden", "pop");
    void this.elCallout.offsetWidth;
    this.elCallout.classList.add("pop");
    this.calloutTimer = 1.15;
  }

  _triggerScoreFlash() {
    if (!this.elScoreFlash) return;
    this.elScoreFlash.classList.add("flash");
    setTimeout(() => this.elScoreFlash.classList.remove("flash"), 280);
  }

  // =========================================================================
  // PLAYER ACTIONS
  // =========================================================================
  handleShootDown() {
    if (this.state !== "playing" || this.charge.active) return;
    const hb = this.humanBot;

    if (this.ball.holder !== hb) {
      if (hb.onGround) {
        hb.vy = hb.specialTimer > 0 && hb.special.id === "skyline_leap" ? 11.2 : 8.2;
        hb.onGround = false;
      }
      return;
    }

    const hoop = this.arena.hoops.right;
    const distToRim = Math.hypot(hoop.rimPos.x - hb.pos.x, hoop.rimPos.z - hb.pos.z);
    const speed = Math.hypot(hb.vel.x, hb.vel.z);
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.padButtons.sprint;
    const isMeteor = hb.specialTimer > 0 && (hb.special.id === "meteor_dunk" || hb.special.id === "skyline_leap");
    const dunkRange = isMeteor ? 7.2 : 4.9;
    const isDunk = (distToRim < dunkRange && (sprinting || speed > 3.2 || distToRim < 3.0 || isMeteor)) && hb.onGround;

    this.charge.active = true;
    this.charge.isDunk = isDunk;
    this.charge.elapsedReal = 0;
    this.charge.value = 0;
    this.charge.dunkProgress = 0;
    this.charge.dunkSlammed = false;
    this.charge.dunkSide = "right";
    this.charge.dunkStartPos.copy(hb.pos);
    this.charge.dunkTargetRim.copy(hoop.rimPos);

    hb.yaw = Math.atan2(hoop.rimPos.x - hb.pos.x, hoop.rimPos.z - hb.pos.z);

    // Cinematic slow-mo + unified crowd GASP + shocked nearby players!
    this.targetTimeScale = isDunk ? 0.22 : 0.26;
    this.sound.playSlowMoEnter();
    this.sound.playCrowdGasp();
    this.sound.setMusicIntensity(1.0);
    this.arena.setCrowdState("gasp");

    // Trigger shocked poses on nearby defenders & teammates!
    this.bots.forEach((b) => {
      if (b !== hb) {
        const d = Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z);
        if (d < 8.5) {
          b.triggerShock(hb.pos, 1.35);
        }
      }
    });

    if (isDunk) {
      hb.onGround = false;
      this.ball.setFire(2.2); // Ignite the basketball into roaring 3D fire on charged dunk!
      this.elChargeLabel.textContent = "FIRE DUNK!";
      this._showCallout("🔥 SLOW-MO FIRE DUNK!", "#ff7b00");
      this._syncJumbotron("🔥 FIRE DUNK INCOMING!", "#ff7b00");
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
    if (this.arena) this.arena.setCrowdState("idle");
    this.sound.setMusicIntensity(0);
  }

  _releaseCharge() {
    const hb = this.humanBot;
    const val = this.charge.value;
    const isDunk = this.charge.isDunk;

    this.charge.active = false;
    this.targetTimeScale = 1.0;
    this.elChargeWrap.classList.add("hidden");
    this.sound.setMusicIntensity(0.3);

    if (this.ball.holder !== hb) {
      this.arena.setCrowdState("idle");
      return;
    }

    // Zero-G Sniper / Starburst Fade widens green release window!
    const sniperBoost = hb.specialTimer > 0 && (hb.special.id === "zero_g_sniper" || hb.special.id === "starburst_fade");
    const minGreen = sniperBoost ? 0.36 : 0.56;
    const maxGreen = sniperBoost ? 0.94 : 0.86;
    const inGreen = val >= minGreen && val <= maxGreen;
    const err = inGreen ? 0 : (val < minGreen ? (val - minGreen) * 1.4 : (val - maxGreen) * 1.8);

    if (isDunk) {
      const rim = this.arena.hoops.right.rimPos;
      hb.pos.x = rim.x - 0.65;
      hb.pos.z = rim.z;
      hb.y = Math.max(hb.y, 1.55);
      hb.vy = -1.5;
      this.ball.slamDunk(hb, "right", true);
      this.camShake = 0.75;
      this._triggerScoreFlash();
      this._addHype(26);
      this._showCallout(inGreen ? "🔥 MONSTER FIRE DUNK! +2" : "🔥 FIRE SLAM! +2", "#ff7b00");
      this._syncJumbotron("🔥 FIRE DUNK!!", "#ff7b00", true);
      return;
    }

    // Jump shot launch -> activate brief slow-mo ball-tracking cam flying over outstretched defenders!
    hb.vy = 6.4;
    hb.onGround = false;
    const rimPos = this.arena.hoops.right.rimPos;
    const dist = Math.hypot(rimPos.x - hb.pos.x, rimPos.z - hb.pos.z);
    const isThree = dist >= COURT.THREE_PT_R - 0.15;

    this.ball.pos.set(hb.pos.x, hb.y + 1.95, hb.pos.z);
    const trailHex = sniperBoost ? 0x22d3ee : null;
    this.ball.launchShot(hb, rimPos, err, isThree, inGreen, trailHex);
    this.shotCamTimer = 0.85; // Ball-tracking cam gliding over defenders!
    this.targetTimeScale = 0.55; // Brief cinematic follow-through slow-mo, restored cleanly when shotCamTimer ends!

    if (inGreen) {
      this._addHype(18);
      this._showCallout(isThree ? "GREEN 3-POINTER!" : "GREEN RELEASE!", "#4ade80");
    } else if (val < minGreen) {
      this._showCallout("EARLY RELEASE", "#fb923c");
    } else {
      this._showCallout("LATE RELEASE", "#f87171");
    }
  }

  handleCombo() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder !== hb || this.charge.active || !hb.onGround) return;

    // Timing window chain!
    const inChainWindow = hb.comboWindowTimer > 0 && hb.comboTimer <= 0.16;
    hb.comboChain = inChainWindow ? Math.min(3, hb.comboChain + 1) : 1;

    const moves = [
      { type: "crossover",   label: "CROSSOVER!" },
      { type: "behindBack",  label: "BEHIND THE BACK!" },
      { type: "betweenLegs", label: "BETWEEN THE LEGS!" },
    ];
    const m = moves[this.comboCycle % moves.length];
    this.comboCycle++;
    hb.triggerCombo(m.type);
    this.sound.playComboSwoosh();
    this.sound.playSneakerSqueak(0.9);
    this.arena.spawnCourtDust(hb.pos.x, hb.pos.z, 6);
    this.ball.setTrail(0.45, hb.comboChain >= 2 ? 0xfacc15 : 0x38bdf8);

    // Burst speed boost along facing direction
    const burst = 5.0 + hb.comboChain * 1.1;
    const fx = Math.sin(hb.yaw);
    const fz = Math.cos(hb.yaw);
    hb.vel.x += fx * burst;
    hb.vel.z += fz * burst;

    // Item 15: Defender slip / wrong-way pivot ankle-breaker!
    let brokeAnkles = false;
    const radius = 2.6 + hb.comboChain * 0.45;
    this.bots.forEach((b) => {
      if (b.team !== hb.team) {
        const d = Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z);
        if (d < radius) {
          const awaySign = (b.pos.z - hb.pos.z) >= 0 ? 1 : -1;
          b.triggerSlip(awaySign);
          b.vel.x += -fx * 2.4;
          b.vel.z += awaySign * 3.2;
          this.arena.spawnCourtDust(b.pos.x, b.pos.z, 8);
          brokeAnkles = true;
        }
      }
    });

    this._addHype(brokeAnkles ? 18 : 10);
    if (brokeAnkles) {
      this._showCallout(`${hb.comboChain}X ANKLE BREAKER!`, "#facc15");
      this._syncJumbotron("ANKLE BREAKER!!", "#facc15");
    } else {
      const prefix = hb.comboChain > 1 ? `${hb.comboChain}X ` : "";
      this._showCallout(prefix + m.label, "#38bdf8");
    }
  }

  handleComboOrSteal() {
    if (this.ball.holder === this.humanBot) this.handleCombo();
    else this.handleSteal();
  }

  _executeBallPoke(defender, holder) {
    defender.stealCooldown = 0.95;
    defender.animMode = "steal";
    defender.actionTimer = 0.28;
    const pushX = (holder.pos.x - defender.pos.x) + (Math.random() - 0.5) * 1.6;
    const pushZ = (holder.pos.z - defender.pos.z) + (Math.random() - 0.5) * 1.6;
    this.ball.knockLoose(holder, pushX, pushZ);
    holder.stunTimer = 0.52;
    this._showCallout("LOOSE BALL!", "#facc15");
    this._syncJumbotron("LOOSE BALL!!", "#facc15");
  }

  handleSteal() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder === hb || hb.stealCooldown > 0) return;

    hb.stealCooldown = 0.55;
    hb.animMode = "steal";
    hb.actionTimer = 0.28;
    hb.vel.x += Math.sin(hb.yaw) * 4.8;
    hb.vel.z += Math.cos(hb.yaw) * 4.8;

    const holder = this.ball.holder;
    if (holder && holder.team !== hb.team) {
      const d = Math.hypot(holder.pos.x - hb.pos.x, holder.pos.z - hb.pos.z);
      const reach = hb.specialTimer > 0 && hb.special.id === "venom_steal" ? 3.2 : 1.95;
      if (d < reach) {
        this._executeBallPoke(hb, holder);
        this._addHype(20);
      }
    }
  }

  // Item 3 & 4: Pass (auto-switch to receiver) OR Call-for-Pass when teammate holds ball!
  handlePassOrCallOrSwitch() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    const holder = this.ball.holder;

    // Case A: Human holds ball -> Pass to best open Blue teammate & IMMEDIATELY switch control!
    if (holder === hb && !this.charge.active) {
      const mates = this.bots.filter((b) => b.team === "blue" && b !== hb);
      mates.sort((a, b) => {
        const da = Math.hypot(a.pos.x - hb.pos.x, a.pos.z - hb.pos.z);
        const db = Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z);
        const scoreA = a.pos.x * 0.5 - da * 0.3;
        const scoreB = b.pos.x * 0.5 - db * 0.3;
        return scoreB - scoreA;
      });
      if (mates[0]) {
        this.ball.launchPass(hb, mates[0]);
        this._setHumanBot(mates[0]);
        this._addHype(8);
      }
      return;
    }

    // Case B: AI Blue teammate holds ball -> CALL FOR PASS!
    if (holder && holder.team === "blue" && holder !== hb) {
      hb.callPulseTimer = 0.55;
      this.sound.playCallForPass();
      this._showCallout("CALL FOR PASS!", "#38bdf8");
      this.ball.launchPass(holder, hb);
      return;
    }

    // Case C: On defense or loose ball -> Switch to closest Blue bot to ball!
    const blues = this.bots.filter((b) => b.team === "blue");
    blues.sort((a, b) => {
      const da = Math.hypot(a.pos.x - this.ball.pos.x, a.pos.z - this.ball.pos.z);
      const db = Math.hypot(b.pos.x - this.ball.pos.x, b.pos.z - this.ball.pos.z);
      return da - db;
    });
    const next = blues[0] === hb && blues[1] ? blues[1] : blues[0];
    if (next) this._setHumanBot(next);
  }

  // Item 7: Per-Player Power-Up Special Moves (all 10 unique specials!)
  handleSpecial() {
    if (this.state !== "playing" || this.hype < 100) return;
    const hb = this.humanBot;
    const spec = hb.special;
    this.hype = 0;
    this._updateHypeHud();

    hb.triggerSpecialVisual(4.8);
    this.sound.playSpecialActivate();
    this.ball.triggerShockwave(hb.pos, spec.color || hb.scarfHex);
    this.arena.spawnHitSparks(hb.pos.x, hb.y + 1.1, hb.pos.z, spec.color || 0xfacc15, 16);
    this._showCallout(`⚡ ${spec.name}!`, "#facc15");
    this._syncJumbotron(`⚡ ${spec.name}!`, "#facc15", true);

    const fx = Math.sin(hb.yaw);
    const fz = Math.cos(hb.yaw);

    switch (spec.id) {
      case "lightning_dash":
      case "inferno_cross":
        hb.vel.x += fx * 11.5;
        hb.vel.z += fz * 11.5;
        this.bots.forEach((b) => {
          if (b.team !== hb.team && Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z) < 4.2) {
            b.triggerSlip(b.pos.z >= hb.pos.z ? 1 : -1);
          }
        });
        break;
      case "meteor_dunk":
      case "skyline_leap":
        if (this.ball.holder === hb) {
          this.ball.setFire(2.6);
          this.handleShootDown();
        } else {
          hb.vy = 11.0;
          hb.onGround = false;
        }
        break;
      case "blink_spin":
        if (this.ball.holder === hb) {
          hb.pos.x = Math.min(COURT.HALF_W - 1.5, hb.pos.x + fx * 3.8);
          hb.pos.z = THREE.MathUtils.clamp(hb.pos.z + fz * 3.8, -COURT.HALF_D + 1, COURT.HALF_D - 1);
          hb.triggerCombo("spin360");
        } else if (this.ball.holder && this.ball.holder.team !== hb.team) {
          this._executeBallPoke(hb, this.ball.holder);
        }
        break;
      case "shockwave_slam":
      case "gravity_well":
        this.bots.forEach((b) => {
          if (b.team !== hb.team) {
            const dx = b.pos.x - hb.pos.x;
            const dz = b.pos.z - hb.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            if (d < 5.5) {
              b.vel.x += (dx / d) * 10;
              b.vel.z += (dz / d) * 10;
              b.triggerSlip(dz >= 0 ? 1 : -1);
            }
          }
        });
        if (!this.ball.holder) {
          this.ball.vel.x = (hb.pos.x - this.ball.pos.x) * 4.5;
          this.ball.vel.z = (hb.pos.z - this.ball.pos.z) * 4.5;
        }
        break;
      case "venom_steal":
        if (this.ball.holder && this.ball.holder.team !== hb.team) {
          this._executeBallPoke(hb, this.ball.holder);
        }
        hb.vel.x += fx * 9.5;
        hb.vel.z += fz * 9.5;
        break;
      case "zero_g_sniper":
      case "starburst_fade":
      default:
        if (this.ball.holder === hb) {
          this.ball.setTrail(1.2, spec.color || 0x22d3ee);
        }
        break;
    }
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const realDt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;

    if (this.shotCamTimer > 0) {
      this.shotCamTimer = Math.max(0, this.shotCamTimer - realDt);
      if (this.shotCamTimer <= 0 && !this.charge.active) {
        this.targetTimeScale = 1.0;
        this.arena.setCrowdState("idle");
      }
    }

    this.timeScale += (this.targetTimeScale - this.timeScale) * Math.min(1, realDt * 12);
    const dt = realDt * this.timeScale;

    if (this.calloutTimer > 0) {
      this.calloutTimer -= realDt;
      if (this.calloutTimer <= 0) this.elCallout.classList.add("hidden");
    }

    if (this.state === "menu" || this.state === "charselect") {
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

    this.heroBot.updateAnimation(dt, true, false, false, 0);
    const tipPos = this.heroBot.getRightHandWorldPos();
    this.ball.pos.set(tipPos.x, tipPos.y + BALL_R + 0.09, tipPos.z);
    this.ball.mesh.scale.setScalar(1.22);
    this.ball.update(dt);
    this.ball.mesh.scale.setScalar(1.22);

    // Shift framing slightly left in Character Select so hero stickman stands prominently on the right!
    const isCS = this.state === "charselect";
    const camR = isCS ? 6.8 : 7.9;
    this.camera.position.set(
      (isCS ? -1.45 : 0) + Math.sin(this.menuOrbitAngle) * (isCS ? 0.55 : 1.15),
      1.68 + Math.sin(this.menuOrbitAngle * 0.7) * 0.10,
      camR
    );
    this.camera.lookAt(isCS ? -1.25 : 0.08, isCS ? 0.72 : 0.36, 0);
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
    this.ai.updateGlobal(dt);

    this.gameClock -= dt;
    this.shotClock -= dt;
    if (this.gameClock <= 0) {
      this.gameClock = 0;
      this._finishMatch();
      return;
    }
    if (this.shotClock <= 0) {
      const nextTeam = this.ball.holder && this.ball.holder.team === "blue" ? "orange" : "blue";
      this.sound.playBuzzer();
      this._showCallout("SHOT CLOCK VIOLATION", "#f87171");
      this._resetCourtPositions(nextTeam);
    }
    this._updateScoreHud();

    // Slow-Mo Charge Meter & Parabolic Dunk Flight
    if (this.charge.active) {
      this.charge.elapsedReal += realDt;
      const tNorm = Math.min(1, this.charge.elapsedReal / CHARGE_TIME_LIMIT);
      this.charge.value = Math.min(1, this.charge.elapsedReal / (CHARGE_TIME_LIMIT * 0.92));

      const C = 263.89;
      this.elChargeArc.style.strokeDashoffset = String(C * (1 - this.charge.value));
      const inGreen = this.charge.value >= 0.56 && this.charge.value <= 0.86;
      this.elChargeArc.style.stroke = inGreen ? "#4ade80" : (this.charge.value > 0.86 ? "#f87171" : "#38bdf8");

      const CT = 314.16;
      this.elTimerArc.style.strokeDashoffset = String(CT * tNorm);

      if (this.charge.isDunk) {
        this.charge.dunkProgress = Math.min(0.82, tNorm * 0.95);
        const p = this.charge.dunkProgress;
        const rim = this.charge.dunkTargetRim;
        const start = this.charge.dunkStartPos;
        this.humanBot.pos.x = THREE.MathUtils.lerp(start.x, rim.x - 0.62, p);
        this.humanBot.pos.z = THREE.MathUtils.lerp(start.z, rim.z, p);
        this.humanBot.y = Math.sin(p * Math.PI * 0.72) * 2.05;
      }

      if (this.charge.elapsedReal >= CHARGE_TIME_LIMIT) {
        this._releaseCharge();
      }
    }

    this._updateHumanMovement(dt);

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
        this.ball.slamDunk(bot, side, true);
        this.camShake = 0.45;
      },
      onAIBlock: (bot) => {
        bot.vy = 7.8;
        bot.onGround = false;
      },
      onAIStealAttempt: (defender, holder) => {
        this._executeBallPoke(defender, holder);
      },
    };
    this.bots.forEach((b) => this.ai.updateBot(b, dt, aiCtx));

    this._integrateBots(dt);

    // Ball position when held
    if (this.ball.holder) {
      const h = this.ball.holder;
      const isCharging = this.charge.active && h === this.humanBot;
      const isDunk = isCharging && this.charge.isDunk;

      if (isDunk || isCharging) {
        const hp = h.getRightHandWorldPos();
        this.ball.pos.set(hp.x + (isDunk ? 0.12 : 0), hp.y + (isDunk ? 0.32 : 0.16), hp.z + (isDunk ? 0.14 : 0));
        this.ball.angVel.set(2, 10, 2);
      } else {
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

    this.ball.update(dt, (scoringTeam, pts, hoopSide, isFireDunk) => {
      this._onScore(scoringTeam, pts, hoopSide, isFireDunk);
    });

    // Ball Pickup / Rebound / Pass Catch / Block
    if (!this.ball.holder && this.ball.pickupLockout <= 0) {
      for (const b of this.bots) {
        const dx = this.ball.pos.x - b.pos.x;
        const dz = this.ball.pos.z - b.pos.z;
        const dy = this.ball.pos.y - (b.y + 1.15);
        const dist = Math.hypot(dx, dz);

        if (this.ball.isPassInFlight && this.ball.passTarget === b && dist < 1.25 && Math.abs(dy) < 1.3) {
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
            this._syncJumbotron("BLOCKED!!", "#facc15");
            break;
          }
        }

        if (!this.ball.isShotInFlight && dist < 0.88 && this.ball.pos.y < b.y + 2.1) {
          const prevTeam = this.ball.shotTeam;
          this.ball.holder = b;
          this.ball.isPassInFlight = false;
          if (prevTeam && prevTeam !== b.team) {
            this.shotClock = SHOT_CLOCK_MAX;
            this.ai.cyclePlay();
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
    if (this._pivotCooldown > 0) this._pivotCooldown = Math.max(0, this._pivotCooldown - dt);
    if (this.charge.active) {
      if (!this.charge.isDunk) hb.vel.multiplyScalar(0.82);
      return;
    }

    // Analog joystick vector + keyboard WASD / Arrows combined cleanly!
    let ix = this.padDir.x;
    let iz = this.padDir.z;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;

    const rawMag = Math.hypot(ix, iz);
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.padButtons.sprint;
    const speedStatBonus = ((hb.stats?.speed || 85) - 85) * 0.06;
    const specBoost = hb.specialTimer > 0 && hb.special.id === "lightning_dash" ? 2.4 : 0;
    const maxSpeed = (sprinting ? 9.5 : 7.1) + speedStatBonus + specBoost;

    if (rawMag > 0.06) {
      const throttle = Math.min(1, rawMag);
      const nx = ix / rawMag;
      const nz = iz / rawMag;

      // Item 15: High-grip Plant-and-Pivot detection on sharp direction reversal!
      const curSpeed = Math.hypot(hb.vel.x, hb.vel.z);
      if (curSpeed > 3.2 && this._pivotCooldown <= 0 && hb.onGround) {
        const dot = (hb.vel.x * nx + hb.vel.z * nz) / curSpeed;
        if (dot < -0.25) {
          const cross = hb.vel.x * nz - hb.vel.z * nx;
          hb.triggerPivot(cross >= 0 ? 1 : -1);
          this.sound.playSneakerSqueak(0.85);
          this.arena.spawnCourtDust(hb.pos.x, hb.pos.z, 6);
          // High-grip snap brake so player pivots cleanly instead of sliding!
          hb.vel.multiplyScalar(0.32);
          this._pivotCooldown = 0.28;
        }
      }

      // Ground-aware traction (crisp acceleration, zero floaty ice-skating!)
      const desiredVx = nx * maxSpeed * throttle;
      const desiredVz = nz * maxSpeed * throttle;
      const grip = Math.min(1, dt * 15.5);
      hb.vel.x += (desiredVx - hb.vel.x) * grip;
      hb.vel.z += (desiredVz - hb.vel.z) * grip;

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - hb.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      hb.yaw += diff * Math.min(1, dt * 16);
    } else {
      // High-friction hardwood stop
      const brake = Math.max(0, 1 - dt * 15);
      hb.vel.x *= brake;
      hb.vel.z *= brake;
      if (Math.hypot(hb.vel.x, hb.vel.z) < 0.08) {
        hb.vel.x = 0;
        hb.vel.z = 0;
      }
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

  _onScore(scoringTeam, pts, hoopSide, isFireDunk = false) {
    if (this.state !== "playing") return;
    this.score[scoringTeam] += pts;
    this.shotCamTimer = 0;
    this.targetTimeScale = 1.0;
    this._updateScoreHud();
    this.state = "scored";
    this.scoredPauseTimer = isFireDunk ? 1.9 : 1.55;
    this.nextInboundTeam = scoringTeam === "blue" ? "orange" : "blue";
    if (scoringTeam === "blue") this._addHype(22);

    this.bots.forEach((b) => {
      if (b.team === scoringTeam) {
        b.animMode = "celebrate";
        b.actionTimer = 1.6;
      }
    });

    this._triggerScoreFlash();
    const label = isFireDunk
      ? `🔥 FIRE DUNK! +${pts}`
      : `${scoringTeam === "blue" ? "BLUE" : "ORANGE"} +${pts}!`;
    const col = isFireDunk ? "#ff7b00" : (scoringTeam === "blue" ? "#38bdf8" : "#fb923c");
    this._showCallout(label, col);
    this._syncJumbotron(isFireDunk ? "🔥 FIRE DUNK!! REPLAY" : (pts === 3 ? "SWISH +3!! REPLAY" : "BUCKET +2!!"), col, true);
  }

  _finishMatch() {
    this._cancelCharge();
    this.state = "gameover";
    this.sound.stopMusic();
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
      // Dramatic low-angle close-up cinematic shot/dunk cam framing shooter, shocked defenders & rim!
      const hb = this.humanBot;
      desiredPos = new THREE.Vector3(hb.pos.x - 2.4, hb.y + 2.45, hb.pos.z + 5.6);
      desiredLook = new THREE.Vector3(
        (hb.pos.x + COURT.HOOP_X) * 0.52,
        hb.y + 1.85,
        hb.pos.z * 0.45
      );
    } else if (this.shotCamTimer > 0 && this.ball.isShotInFlight) {
      // Item 10: Slow-mo ball-tracking cam flying over outstretched defenders toward the rim!
      desiredPos = new THREE.Vector3(
        this.ball.pos.x - 3.4,
        Math.max(3.6, this.ball.pos.y + 1.15),
        this.ball.pos.z + 5.4
      );
      desiredLook = new THREE.Vector3(
        (this.ball.pos.x + COURT.HOOP_X) * 0.5,
        Math.max(2.6, this.ball.pos.y - 0.1),
        this.ball.pos.z * 0.35
      );
    } else {
      desiredPos = new THREE.Vector3(
        THREE.MathUtils.clamp(focusX * 0.82, -9.5, 9.5),
        9.2,
        15.2 + THREE.MathUtils.clamp(focusZ * 0.28, -2.0, 2.2)
      );
      desiredLook = new THREE.Vector3(
        THREE.MathUtils.clamp(focusX * 0.92, -11.5, 11.5),
        1.95,
        THREE.MathUtils.clamp(focusZ * 0.55, -3.5, 3.5)
      );
    }

    this.camera.position.lerp(desiredPos, Math.min(1, realDt * 7.5));
    this.camLookAt.lerp(desiredLook, Math.min(1, realDt * 9.5));

    if (this.camShake > 0.001) {
      this.camShake = Math.max(0, this.camShake - realDt * 1.8);
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.9;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.9;
    }

    this.camera.lookAt(this.camLookAt);
  }
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", () => new BasketBotsGame());
} else {
  new BasketBotsGame();
}
