import * as THREE from "../vendor/three.module.js?v=gfx-1798461483";
import { GLTFLoader } from "../vendor/loaders/GLTFLoader.js?v=gfx-1798461483";
import { EffectComposer } from "../vendor/postprocessing/EffectComposer.js?v=gfx-1798461483";
import { RenderPass } from "../vendor/postprocessing/RenderPass.js?v=gfx-1798461483";
import { UnrealBloomPass } from "../vendor/postprocessing/UnrealBloomPass.js?v=gfx-1798461483";
import { OutputPass } from "../vendor/postprocessing/OutputPass.js?v=gfx-1798461483";
import { SoundEngine } from "./audio.js?v=gfx-1798461483";
import { buildArena, COURT } from "./arena.js?v=gfx-1798461483";
import {
  loadModels,
  StickmanBot,
  ROSTER_BOTS,
  TEAM_PALETTES,
  TEAM_NAMES,
  CUSTOM_SCARF_COLORS,
  CUSTOM_ACCENT_COLORS,
  CUSTOM_HEAD_STYLES,
  CUSTOM_ARCHETYPES,
  loadCustomBot,
  saveCustomBot,
  POWER_CATALOG,
} from "./stickman.js?v=gfx-1798461483";
import { BasketballPhysics, GRAVITY } from "./physics.js?v=gfx-1798461483";
import { BasketballAI } from "./ai.js?v=gfx-1798461483";
import { NIM_CONTENT } from "./nim-content.js?v=gfx-1798461483";
import { PowerFx } from "./powerfx.js?v=gfx-1798461483";
import { installGraphics, createGraphicsPipeline } from "./graphics.js?v=gfx-1798461483";

// Item 5 & 8: Longer 5:00 match clock + First to 21 win target!
const GAME_DURATION = 300;
const WIN_TARGET = 21;
const SHOT_CLOCK_MAX = 24;
const CHARGE_TIME_LIMIT = 1.15;

// Per-character powers: each BasketBot has their signature scarf power + 2 matched skills.
// The generic shared TURBO / SNIPER / MAGNET / SPRINGS / WALL bar is gone.
function nimReadout(key, fallback) {
  const own = NIM_CONTENT && NIM_CONTENT.characterPowerReadouts ? NIM_CONTENT.characterPowerReadouts[key] : null;
  const r = own || (NIM_CONTENT && NIM_CONTENT.powerUpReadouts ? NIM_CONTENT.powerUpReadouts[key] : null);
  return r || fallback;
}
function P(id, icon, shortName, name, desc, mods = {}) {
  return {
    id, icon, shortName, name, desc,
    speedMult: mods.speedMult ?? 1,
    greenBonus: mods.greenBonus ?? 0,
    stealBonus: mods.stealBonus ?? 0,
    dunkBonus: mods.dunkBonus ?? 0,
    blockBonus: mods.blockBonus ?? 0,
  };
}

const SVG_ICONS = {
  ball: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#fb923c" stroke="#111827" stroke-width="2"/><path d="M3 12h18M12 3v18M5.5 6.5c3 2 10 2 13 0M5.5 17.5c3-2 10-2 13 0" fill="none" stroke="#111827" stroke-width="1.4"/></svg>',
  pass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h12" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M13 7l6 5-6 5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  call: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l6 4V6L8 10H4z" fill="#fff" stroke="#0f172a" stroke-width="1.2"/><path d="M17 9c1.4 1.2 1.4 4.8 0 6" fill="none" stroke="#fff" stroke-width="1.8"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L5 13h6l-1 9 9-12h-6l0-8z" fill="#fde047" stroke="#111827" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  combo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7c4-4 10-2 10 3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M15 4l3 3-4 1" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M17 17c-4 4-10 2-10-3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M9 20l-3-3 4-1" fill="none" stroke="#fff" stroke-width="2.2"/></svg>',
  sprint: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h10M2 12h13M4 16h9" stroke="#fff7cc" stroke-width="2.2" stroke-linecap="round"/><path d="M15 6l6 6-6 6" fill="none" stroke="#fff7cc" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3z" fill="#6ee7b7" stroke="#064e3b" stroke-width="1.6"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.4 5.4 5.8.6-4.4 3.9 1.3 5.7L12 16.8 6.9 18.6l1.3-5.7L3.8 9l5.8-.6z" fill="#fde047" stroke="#111827" stroke-width="1.2"/></svg>',
  target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#22d3ee" stroke="#111827" stroke-width="1.2"/></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c2 4-2 5 1 8 3-1 4-4 3-6 4 3 5 8 2 12-2 2-8 3-11 0-3-3-2-8 2-11 0 3 1 4 3 3-1-3 0-5 0-6z" fill="#fb923c" stroke="#7c2d12" stroke-width="1.2"/></svg>',
  ring: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="#fde047" stroke-width="3"/><circle cx="12" cy="12" r="3" fill="#facc15"/></svg>',
};
function iconSvg(name) { return SVG_ICONS[name] || SVG_ICONS.star; }
function headTileSvg(id) {
  const face = '<circle cx="12" cy="12" r="8.5" fill="#f8fafc" stroke="#090d16" stroke-width="2"/>';
  if (id === "visor") return `<svg viewBox="0 0 24 24" aria-hidden="true">${face}<rect x="4" y="9" width="16" height="4.5" rx="2" fill="#22d3ee" stroke="#090d16" stroke-width="1.4"/></svg>`;
  if (id === "headband") return `<svg viewBox="0 0 24 24" aria-hidden="true">${face}<path d="M4 8.5h16" stroke="#ef4444" stroke-width="3"/><path d="M7 14h3M14 14h3" stroke="#090d16" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  if (id === "stars") return `<svg viewBox="0 0 24 24" aria-hidden="true">${face}<path d="M8.5 11l.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.2zM15.5 11l.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.2z" fill="#facc15" stroke="#090d16" stroke-width="0.6"/></svg>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${face}<path d="M6.5 12h11" stroke="#090d16" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function iconForPower(id) {
  if (!id) return iconSvg("star");
  if (id.includes("lightning") || id.includes("bolt")) return iconSvg("bolt");
  if (id.includes("sniper") || id.includes("arc") || id.includes("catch")) return iconSvg("target");
  if (id.includes("meteor") || id.includes("inferno") || id.includes("blaze") || id.includes("dunk")) return iconSvg("flame");
  if (id.includes("magnet") || id.includes("gold") || id.includes("gravity") || id.includes("violet")) return iconSvg("ring");
  if (id.includes("steal") || id.includes("viper") || id.includes("defend") || id.includes("orbit")) return iconSvg("shield");
  if (id.includes("speed") || id.includes("thunder") || id.includes("rocket")) return iconSvg("bolt");
  if (id.includes("jump") || id.includes("pound")) return iconSvg("ball");
  if (id.includes("fire")) return iconSvg("flame");
  if (id.includes("teleport") || id.includes("ghost") || id.includes("freeze") || id.includes("ice") || id.includes("decoy") || id.includes("mirror")) return iconSvg("ring");
  if (id.includes("pass")) return iconSvg("pass");
  return iconSvg("star");
}

const CHARACTER_POWERS = {
  lightning_dash: [
    P("lightning_dash", "", "DASH", "LIGHTNING DASH", nimReadout("lightning_dash", "Electric cyan turbo burst and ankle-breaker aura."), { speedMult: 1.28 }),
    P("bolt_cut", "", "CUT", "QUICK CUT", nimReadout("bolt_cut", "Blue Bolt slices a fast off-ball cut and bursts past the first defender."), { speedMult: 1.14 }),
    P("bolt_ankle", "", "ANKLE", "ANKLE SNAP", nimReadout("bolt_ankle", "Blue Bolt's crossover snaps ankles and leaves nearby defenders stumbling."), { speedMult: 1.1 }),
  ],
  zero_g_sniper: [
    P("zero_g_sniper", "", "SNIPER", "ZERO-G SNIPER", nimReadout("zero_g_sniper", "Floating precision shot that drops straight into the net."), { greenBonus: 0.16 }),
    P("cyan_arc", "", "ARC", "PLASMA ARC", nimReadout("cyan_arc", "Cyan Pulse floats a high rainbow arc with a wider green release."), { greenBonus: 0.1 }),
    P("cyan_catch", "", "CATCH", "CATCH AND SHOOT", nimReadout("cyan_catch", "Cyan Pulse squares up instantly off the catch for a clean jumper."), { greenBonus: 0.08, speedMult: 1.06 }),
  ],
  meteor_dunk: [
    P("meteor_dunk", "", "METEOR", "METEOR DUNK", nimReadout("meteor_dunk", "Crashing down with comet force into a fire slam."), { dunkBonus: 2.2 }),
    P("cobalt_rise", "", "RISE", "SKY RISE", nimReadout("cobalt_rise", "Cobalt Sky launches earlier on the drive for a bigger dunk window."), { dunkBonus: 1.4, speedMult: 1.06 }),
    P("cobalt_poster", "", "POSTER", "POSTER SLAM", nimReadout("cobalt_poster", "Cobalt Sky powers through contact and rattles the rim."), { dunkBonus: 1.6 }),
  ],
  blink_spin: [
    P("blink_spin", "", "BLINK", "BLINK SPIN", nimReadout("blink_spin", "Phase-spin past defenders before they react."), { speedMult: 1.16, stealBonus: 0.6 }),
    P("indigo_phase", "", "PHASE", "PHASE STEP", nimReadout("indigo_phase", "Indigo Phantom slips sideways through a tight lane."), { speedMult: 1.12 }),
    P("indigo_rip", "", "RIP", "BALL RIP", nimReadout("indigo_rip", "Indigo Phantom rips the ball on a spin move."), { stealBonus: 1.1 }),
  ],
  shockwave_slam: [
    P("shockwave_slam", "", "SLAM", "SHOCKWAVE SLAM", nimReadout("shockwave_slam", "Golden shockwave knocks back defenders and powers the rim."), { dunkBonus: 1.5, blockBonus: 0.4 }),
    P("gold_magnet", "", "MAGNET", "GOLD MAGNET", nimReadout("gold_magnet", "Gold Titan pulls loose balls and rebounds toward himself."), { stealBonus: 0.8 }),
    P("gold_post", "", "POST", "TITAN POST", nimReadout("gold_post", "Gold Titan seals the paint and finishes through contact."), { dunkBonus: 1.2, blockBonus: 0.35 }),
  ],
  inferno_cross: [
    P("inferno_cross", "", "CROSS", "INFERNO CROSS", nimReadout("inferno_cross", "Blazing double-crossover stumbles every nearby defender."), { speedMult: 1.22 }),
    P("blaze_heat", "", "HEAT", "HEAT CHECK", nimReadout("blaze_heat", "Blaze Runner heats up and attacks the lane at full speed."), { speedMult: 1.14 }),
    P("blaze_burn", "", "BURN", "BURNER DRIVE", nimReadout("blaze_burn", "Blaze Runner burns the closeout with a sudden burst."), { speedMult: 1.18 }),
  ],
  venom_steal: [
    P("venom_steal", "", "VENOM", "VENOM STEAL", nimReadout("venom_steal", "Wide-arc lunge strip plus a turbo breakaway burst."), { stealBonus: 1.3, speedMult: 1.08 }),
    P("viper_poke", "", "POKE", "VIPER POKE", nimReadout("viper_poke", "Crimson Viper pokes the ball loose from a longer reach."), { stealBonus: 1.0 }),
    P("viper_lane", "", "LANE", "LANE JUMP", nimReadout("viper_lane", "Crimson Viper jumps the passing lane and races the other way."), { stealBonus: 0.7, speedMult: 1.12 }),
  ],
  skyline_leap: [
    P("skyline_leap", "", "LEAP", "SKYLINE LEAP", nimReadout("skyline_leap", "Gravity-defying super leap for dunks and blocks."), { dunkBonus: 2.0, blockBonus: 0.55 }),
    P("hawk_block", "", "SWAT", "HAWK SWAT", nimReadout("hawk_block", "Emerald Hawk rises higher to swat shots at the rim."), { blockBonus: 0.9 }),
    P("hawk_alley", "", "ALLEY", "ALLEY OOP", nimReadout("hawk_alley", "Emerald Hawk finishes lobs from deeper in the paint."), { dunkBonus: 1.3 }),
  ],
  starburst_fade: [
    P("starburst_fade", "", "FADE", "STARBURST FADE", nimReadout("starburst_fade", "Unblockable high-arc fadeaway with a hot hand."), { greenBonus: 0.16 }),
    P("rose_step", "", "STEP", "STEP BACK", nimReadout("rose_step", "Rose Nova steps back into a clean shooting pocket."), { greenBonus: 0.1, speedMult: 1.05 }),
    P("rose_heat", "", "HOT", "HOT HAND", nimReadout("rose_heat", "Rose Nova widens the green release when the shot is falling."), { greenBonus: 0.12 }),
  ],
  gravity_well: [
    P("gravity_well", "", "WELL", "GRAVITY WELL", nimReadout("gravity_well", "Magnetic rebound pull plus defender pushback."), { blockBonus: 0.5, dunkBonus: 0.8 }),
    P("violet_board", "", "BOARD", "GLASS CLEAN", nimReadout("violet_board", "Violet Apex owns the glass and pulls rebounds in."), { blockBonus: 0.3 }),
    P("violet_wall", "", "WALL", "PAINT WALL", nimReadout("violet_wall", "Violet Apex plants in the paint and contests everything."), { blockBonus: 0.85 }),
  ],
};

function powersForBot(bot) {
  const id = bot && bot.special && bot.special.id;
  return CHARACTER_POWERS[id] || CHARACTER_POWERS.lightning_dash;
}

// Randomized Pre-Game Trash Talk Pool (10 distinct 3-line exchanges, never repeats back-to-back!)
const TRASH_TALK_POOL = [
  [
    { team: "orange", speaker: "SOLAR STRIKERS", line: "I'm gonna beat you!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "You think you can beat me? Try me on the court!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "I'll break your ankles!" },
  ],
  [
    { team: "blue",   speaker: "COBALT COMETS",  line: "Hope you brought ice for those ankles!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Big talk! Wait till we ignite the rim!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "First to 21 — let's see who's left standing!" },
  ],
  [
    { team: "orange", speaker: "SOLAR STRIKERS", line: "This arena belongs to the Solar Strikers!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Not today! Cobalt Comets run this hardwood!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Guard the three-point line if you can!" },
  ],
  [
    { team: "blue",   speaker: "COBALT COMETS",  line: "Try not to blink — my crossover is lightning fast!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Steal, fast break, fire dunk — that's our game!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Bring everything you've got!" },
  ],
  [
    { team: "orange", speaker: "SOLAR STRIKERS", line: "You guys are gonna be staring at the scoreboard!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Only to watch our lead hit 21!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Tip it up — I'm cooking you on play one!" },
  ],
  [
    { team: "blue",   speaker: "COBALT COMETS",  line: "Our scarves look better AND our jumpers are wetter!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Talk is cheap! Let's settle it in the paint!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Don't jump when I drive, or you're on a poster!" },
  ],
  [
    { team: "orange", speaker: "SOLAR STRIKERS", line: "No easy buckets in our house!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Good — we prefer highlight-reel fire dunks anyway!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Let's go! Show me what you got!" },
  ],
  [
    { team: "blue",   speaker: "COBALT COMETS",  line: "Five-out spacing, crisp passes — you can't stop us!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Man-to-man lockdown! You're not getting past half court!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Watch me spin right past you!" },
  ],
  [
    { team: "orange", speaker: "SOLAR STRIKERS", line: "We didn't come here to play nice!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Neither did we! Crowd's about to go wild!" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Tip-off time — hold onto your sneakers!" },
  ],
  [
    { team: "blue",   speaker: "COBALT COMETS",  line: "Ready to witness a clinic on the hardwood?" },
    { team: "orange", speaker: "SOLAR STRIKERS", line: "Yeah — the clinic WE'RE about to put on!" },
    { team: "blue",   speaker: "COBALT COMETS",  line: "Check the ball and let's play!" },
  ],
];

const LAST_TRASH_KEY = "basketbots_last_trash_idx_v1";

function cleanTrashLine(raw) {
  return String(raw || "").replace(/^(solar\s+\w+|cobalt\s+\w+|final\s+\w+)\s*:\s*/i, "").trim();
}

function pickNextTrashTalk() {
  const pool = (NIM_CONTENT && Array.isArray(NIM_CONTENT.trashTalkExchanges) && NIM_CONTENT.trashTalkExchanges.length > 0)
    ? NIM_CONTENT.trashTalkExchanges
    : TRASH_TALK_POOL.map((ex) => ex.map((x) => x.line));
  let lastIdx = -1;
  try {
    const raw = localStorage.getItem(LAST_TRASH_KEY);
    if (raw != null) lastIdx = parseInt(raw, 10);
  } catch (_) {}
  let idx = Math.floor(Math.random() * pool.length);
  if (idx === lastIdx) idx = (idx + 1) % pool.length;
  try { localStorage.setItem(LAST_TRASH_KEY, String(idx)); } catch (_) {}
  const speakers = [
    { team: "orange", speaker: "SOLAR STRIKERS" },
    { team: "blue",   speaker: "COBALT COMETS" },
    { team: "orange", speaker: "SOLAR STRIKERS" },
  ];
  const rawLines = pool[idx];
  const lines = rawLines.map((txt, i) => ({
    team: speakers[i % 3].team,
    speaker: speakers[i % 3].speaker,
    line: cleanTrashLine(txt),
  }));
  return { idx, lines };
}

class BasketBotsGame {
  constructor() {
    this.sound = new SoundEngine();
    this.ai = new BasketballAI();

    this.state = "menu"; // "menu" | "charselect" | "intro_cutscene" | "playing" | "scored" | "win_cutscene" | "gameover"
    this.score = { blue: 0, orange: 0 };
    this.gameClock = GAME_DURATION;
    this.shotClock = SHOT_CLOCK_MAX;
    this.hype = 0;
    this.powerEffectTimer = 0;
    this.powerEffectId = "";
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;

    // Item 17: Active live Power Buff
    this.activeBuffIndex = 0;
    this.characterPowers = CHARACTER_POWERS.lightning_dash;
    this.activeBuff = this.characterPowers[0];
    this.lastSpokenText = "";

    // Character Select & Custom Creator state
    this.csMode = "roster";
    this.selectedRosterIndex = 0;
    this.customBot = loadCustomBot();

    // Input state
    this.keys = new Set();
    this.padDir = { x: 0, z: 0 };
    this.padButtons = { shoot: false, sprint: false };
    this.forcedAimDir = null; // QA hook for deterministic directional pass testing

    // Shot / Dunk slow-mo charge state
    this.charge = {
      active: false,
      isDunk: false,
      value: 0,
      timeLeft: CHARGE_TIME_LIMIT,
      dunkStartPos: new THREE.Vector3(),
      dunkElapsed: 0,
    };

    // Item 22: Combo Trip Ankle-Breaker Slow-Mo Cutscene state
    this.ankleCutsceneTimer = 0;
    this.ankleFocusPos = new THREE.Vector3();

    // Item 7 & 23: 3-Beat Pre-Game Cutscene state
    this.introTimer = 0;
    this.introBeat = 1;
    this.introTrash = pickNextTrashTalk();
    this.introTrashIdx = -1;
    this.introAnnouncerSpoken = false;
    const intros = NIM_CONTENT?.announcerIntros || [];
    this.introAnnouncerLine = intros.length ? intros[Math.floor(Math.random() * intros.length)] : "LIVE FROM BASKETBOTS ARENA! WE PRESENT THE COBALT COMETS vs THE SOLAR STRIKERS!";

    // Item 6: Win Celebration Cutscene state
    this.winCutsceneTimer = 0;
    this.winningTeam = "blue";

    // Gameplay timing & flair
    this.scoredPauseTimer = 0;
    this.nextInboundTeam = "orange";
    this.calloutTimer = 0;
    this.shotCamTimer = 0;
    this.camShake = 0;
    this.menuTime = 0;
    this.camOrbitPhase = 0;
    this.comboStep = 0;
    this.comboCooldown = 0;
    this.currentPassTarget = null;
    this.lastDribbleSign = 1;
    this.dribbleBounceCount = 0;
    this.speedLineTimer = 0;

    this.camLookAt = new THREE.Vector3(0, 2.0, 0);

    this._initUI();
    this._initRenderer();
    this._bindInputs();
    this._boot();
  }

  _initUI() {
    const host = document.getElementById("bb-host");
    this.canvas = document.createElement("canvas");
    this.canvas.id = "bb-canvas";

    this.pad = window.GSGamepadUI.mount(host, {
      screen: this.canvas,
      led: true,
      pageBackground: true,
    });

    this.elMenu = document.getElementById("bb-menu");
    this.elCharSelect = document.getElementById("bb-charselect");
    this.elIntro = document.getElementById("bb-intro-cutscene");
    this.elIntroBanner = document.getElementById("bb-intro-banner");
    this.elWinCutscene = document.getElementById("bb-win-cutscene");
    this.elWinBanner = document.getElementById("bb-win-banner");
    this.elWinSub = document.getElementById("bb-win-sub");
    this.elHud = document.getElementById("bb-hud");
    this.elGameOver = document.getElementById("bb-gameover");
    this.elScoreboard = document.getElementById("bb-scoreboard");
    this.elScoreBlue = document.getElementById("bb-score-blue");
    this.elScoreOrange = document.getElementById("bb-score-orange");
    this.elClock = document.getElementById("bb-clock");
    this.elShotClock = document.getElementById("bb-shot-clock");
    this.elCallout = document.getElementById("bb-callout");
    this.elSpeedLines = document.getElementById("bb-speedlines");
    this.elChargeWrap = document.getElementById("bb-charge-wrap");
    this.elChargeArc = document.getElementById("bb-charge-arc");
    this.elTimerArc = document.getElementById("bb-timer-arc");
    this.elChargeLabel = document.getElementById("bb-charge-label");
    this.elWinnerTitle = document.getElementById("bb-winner-title");
    this.elFinalScore = document.getElementById("bb-final-score");
    this.elScoreFlash = document.getElementById("bb-score-flash");
    this.elHypeWrap = document.getElementById("bb-hype-wrap");
    this.elHypeFill = document.getElementById("bb-hype-fill");
    this.elActiveName = document.getElementById("bb-active-name");
    this.elSpecialLbl = document.getElementById("bb-special-lbl");
    this.elBuffStrip = document.getElementById("bb-buff-strip");
    this.elBuffDesc = document.getElementById("bb-buff-desc");

    document.getElementById("bb-play-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playMenuClick();
      this.openCharSelect();
    });
    document.getElementById("bb-cs-back").addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playMenuClick();
      this.returnToMenu();
    });
    document.getElementById("bb-tipoff-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playMenuClick();
      this.startIntroCutscene();
    });
    document.getElementById("bb-skip-cutscene-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playMenuClick();
      this.startMatch();
    });
    document.getElementById("bb-rematch-btn").addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playMenuClick();
      this.startIntroCutscene();
    });

    this._initCharSelectUI();
    this._initPowerBuffDiagram();
    this._buildGamepadDeck();
  }

  _initPowerBuffDiagram() {
    this._rebuildCharacterPowers(false);
  }

  _rebuildCharacterPowers(speak = false) {
    const bot = this.humanBot || this.heroBot;
    this.characterPowers = powersForBot(bot);
    if (this.activeBuffIndex >= this.characterPowers.length) this.activeBuffIndex = 0;
    this.activeBuff = this.characterPowers[this.activeBuffIndex] || this.characterPowers[0];
    if (!this.elBuffStrip) return;
    this.elBuffStrip.innerHTML = "";
    this.characterPowers.forEach((buff, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bb-buff-card" + (idx === this.activeBuffIndex ? " active" : "");
      btn.dataset.buffId = buff.id;
      btn.innerHTML = `<span class="bb-buff-icon">${iconForPower(buff.id)}</span><span class="bb-buff-name">${buff.shortName}</span>`;
      btn.title = buff.name;
      btn.addEventListener("click", () => {
        this.sound.unlock();
        this.selectPowerBuff(idx, true);
      });
      this.elBuffStrip.appendChild(btn);
    });
    this._renderActiveBuff();
    if (speak) {
      this.lastSpokenText = this.activeBuff.desc;
    }
  }

  selectPowerBuff(index, speak = true) {
    const powers = this.characterPowers && this.characterPowers.length ? this.characterPowers : CHARACTER_POWERS.lightning_dash;
    this.activeBuffIndex = ((index % powers.length) + powers.length) % powers.length;
    this.activeBuff = powers[this.activeBuffIndex];
    this._renderActiveBuff();
    this.sound.playBuffActivate();
    this._showCallout(`${this.activeBuff.name} ACTIVE!`, "#facc15");
    if (speak) {
      this.lastSpokenText = this.activeBuff.desc;
    }
  }

  _renderActiveBuff() {
    if (!this.elBuffStrip || !this.activeBuff) return;
    const cards = this.elBuffStrip.querySelectorAll(".bb-buff-card");
    cards.forEach((c, idx) => c.classList.toggle("active", idx === this.activeBuffIndex));
    if (this.elBuffDesc) this.elBuffDesc.textContent = `${this.activeBuff.name}: ${this.activeBuff.desc}`;
  }

  _initCharSelectUI() {
    const tabRoster = document.getElementById("bb-tab-roster");
    const tabCustom = document.getElementById("bb-tab-custom");
    document.querySelectorAll(".bb-cf-step").forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = document.getElementById("bb-custom-view");
        if (view) view.dataset.step = btn.dataset.step;
        document.querySelectorAll(".bb-cf-step").forEach((x) => x.classList.toggle("active", x === btn));
        if (this.sound) this.sound.playMenuClick();
      });
    });
    const rosterView = document.getElementById("bb-roster-view");
    const customView = document.getElementById("bb-custom-view");

    const setMode = (mode) => {
      this.csMode = mode;
      tabRoster.classList.toggle("active", mode === "roster");
      tabCustom.classList.toggle("active", mode === "custom");
      rosterView.classList.toggle("hidden", mode !== "roster");
      customView.classList.toggle("hidden", mode !== "custom");
      this.sound.playCardFlip();
      this._renderRosterInfo();
      this._applyPreviewToHero();
    };
    tabRoster.addEventListener("click", () => setMode("roster"));
    tabCustom.addEventListener("click", () => setMode("custom"));

    const grid = document.getElementById("bb-roster-grid");
    grid.innerHTML = "";
    ROSTER_BOTS.forEach((bot, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "bb-roster-card" + (idx === 0 ? " selected" : "");
      card.dataset.index = String(idx);
      card.innerHTML = `
        <span class="bb-roster-swatch" style="background:${bot.scarfCss}">${iconForPower(bot.special.id)}</span>
        <span class="bb-roster-name">${bot.name}</span>
        <span class="bb-roster-role">${bot.role}</span>
      `;
      card.addEventListener("click", () => {
        this.sound.unlock();
        this.sound.playCardFlip();
        this._selectRosterIndex(idx);
      });
      grid.appendChild(card);
    });


    this._layoutRosterWheel();
    const leftBtn = document.getElementById("bb-wheel-left");
    const rightBtn = document.getElementById("bb-wheel-right");
    if (leftBtn) leftBtn.addEventListener("click", () => this._spinRoster(-1));
    if (rightBtn) rightBtn.addEventListener("click", () => this._spinRoster(1));
    const wheelEl = document.getElementById("bb-roster-grid");
    if (wheelEl) {
      wheelEl.addEventListener("wheel", (e) => {
        e.preventDefault();
        this._spinRoster(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1);
      }, { passive: false });
    }

    const nameInput = document.getElementById("bb-cf-name");
    nameInput.value = this.customBot.name || "GIO CUSTOM";
    nameInput.addEventListener("input", () => {
      this.customBot.name = (nameInput.value || "CUSTOM BOT").toUpperCase().slice(0, 14);
      saveCustomBot(this.customBot);
      this._renderRosterInfo();
      this._applyPreviewToHero();
    });

    const scarfWrap = document.getElementById("bb-cf-scarves");
    CUSTOM_SCARF_COLORS.forEach((col, i) => {
      const d = document.createElement("button");
      d.type = "button";
      d.className = "bb-swatch-dot" + (this.customBot.scarf === col.hex ? " active" : "");
      d.style.background = col.css;
      d.title = col.name;
      d.addEventListener("click", () => {
        this.sound.playMenuClick();
        this.customBot.scarf = col.hex;
        this.customBot.scarfCss = col.css;
        this.customBot.specialIndex = i % ROSTER_BOTS.length;
        saveCustomBot(this.customBot);
        scarfWrap.querySelectorAll(".bb-swatch-dot").forEach((x) => x.classList.remove("active"));
        d.classList.add("active");
        this._renderRosterInfo();
        this._applyPreviewToHero();
      });
      scarfWrap.appendChild(d);
    });

    const accWrap = document.getElementById("bb-cf-accents");
    CUSTOM_ACCENT_COLORS.forEach((col) => {
      const d = document.createElement("button");
      d.type = "button";
      d.className = "bb-swatch-dot" + (this.customBot.accent === col.hex ? " active" : "");
      d.style.background = col.css;
      d.title = col.name;
      d.addEventListener("click", () => {
        this.sound.playMenuClick();
        this.customBot.accent = col.hex;
        saveCustomBot(this.customBot);
        accWrap.querySelectorAll(".bb-swatch-dot").forEach((x) => x.classList.remove("active"));
        d.classList.add("active");
        this._applyPreviewToHero();
      });
      accWrap.appendChild(d);
    });

    const headWrap = document.getElementById("bb-cf-heads");
    CUSTOM_HEAD_STYLES.forEach((hs) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-chip" + (this.customBot.headStyle === hs.id ? " active" : "");
      b.innerHTML = `<span class="bb-tile-ico">${headTileSvg(hs.id)}</span><span>${hs.label}</span>`;
      b.addEventListener("click", () => {
        this.sound.playMenuClick();
        this.customBot.headStyle = hs.id;
        saveCustomBot(this.customBot);
        headWrap.querySelectorAll(".bb-chip").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        this._applyPreviewToHero();
      });
      headWrap.appendChild(b);
    });

    const archWrap = document.getElementById("bb-cf-archetypes");
    Object.entries(CUSTOM_ARCHETYPES).forEach(([key, arch]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-chip" + (this.customBot.archetype === key ? " active" : "");
      b.innerHTML = `<span class="bb-tile-ico">${iconSvg(key === "speedster" ? "sprint" : key === "sharpshooter" ? "target" : key === "dunker" ? "ball" : "star")}</span><span>${arch.label}</span>`;
      b.addEventListener("click", () => {
        this.sound.playMenuClick();
        this.customBot.archetype = key;
        saveCustomBot(this.customBot);
        archWrap.querySelectorAll(".bb-chip").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        this._renderRosterInfo();
        this._applyPreviewToHero();
      });
      archWrap.appendChild(b);
    });

    const powerWrap = document.getElementById("bb-cf-powers");
    if (powerWrap && POWER_CATALOG) {
      POWER_CATALOG.forEach((pw) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "bb-chip" + ((this.customBot.powerId || "super_speed") === pw.id ? " active" : "");
        b.innerHTML = `<span class="bb-tile-ico">${iconForPower(pw.id)}</span><span>${pw.name}</span>`;
        b.dataset.power = pw.id;
        b.addEventListener("click", () => {
          this.sound.playMenuClick();
          this.customBot.powerId = pw.id;
          saveCustomBot(this.customBot);
          powerWrap.querySelectorAll(".bb-chip").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          this._renderRosterInfo();
          this._applyPreviewToHero();
        });
        powerWrap.appendChild(b);
      });
    }

    this._renderRosterInfo();
  }

  _renderRosterInfo() {
    const cfg = this._getSelectedPlayerConfig();
    document.getElementById("bb-info-name").textContent = `${cfg.name} (${cfg.role})`;
    document.getElementById("bb-info-special").innerHTML = `${iconForPower(cfg.special.id)}<span>${cfg.special.name}</span>`;
    const nimDesc = NIM_CONTENT && NIM_CONTENT.powerCutscenes && cfg.special && NIM_CONTENT.powerCutscenes[cfg.special.id];
    document.getElementById("bb-info-desc").textContent = (nimDesc && nimDesc.description) || cfg.special.desc;
    const st = cfg.stats;
    document.getElementById("bb-st-spd").style.width = st.speed + "%";
    document.getElementById("bb-st-spd-v").textContent = String(st.speed);
    document.getElementById("bb-st-sht").style.width = st.shot + "%";
    document.getElementById("bb-st-sht-v").textContent = String(st.shot);
    document.getElementById("bb-st-dnk").style.width = st.dunk + "%";
    document.getElementById("bb-st-dnk-v").textContent = String(st.dunk);
    document.getElementById("bb-st-def").style.width = st.def + "%";
    document.getElementById("bb-st-def-v").textContent = String(st.def);
  }

  _getSelectedPlayerConfig() {
    if (this.csMode === "custom") {
      const arch = CUSTOM_ARCHETYPES[this.customBot.archetype] || CUSTOM_ARCHETYPES.dunker;
      const specBot = ROSTER_BOTS[this.customBot.specialIndex || 0] || ROSTER_BOTS[0];
      const picked = (POWER_CATALOG || []).find((p) => p.id === this.customBot.powerId);
      return {
        key: specBot.key,
        name: this.customBot.name || "GIO CUSTOM",
        role: "PG",
        scarf: this.customBot.scarf ?? 0x1d9bf0,
        scarfCss: this.customBot.scarfCss || "#1d9bf0",
        accent: this.customBot.accent ?? 0xf9fafb,
        headStyle: this.customBot.headStyle || "visor",
        stats: arch.stats,
        special: picked || specBot.special,
      };
    }
    const r = ROSTER_BOTS[this.selectedRosterIndex] || ROSTER_BOTS[0];
    return {
      key: r.key,
      name: r.name,
      role: r.role,
      scarf: r.scarf,
      scarfCss: r.scarfCss,
      accent: r.accent,
      headStyle: r.headStyle,
      stats: r.stats,
      special: r.special,
    };
  }


  _selectRosterIndex(idx) {
    const n = ROSTER_BOTS.length;
    this.selectedRosterIndex = ((idx % n) + n) % n;
    this.previewSpin = 1;
    const grid = document.getElementById("bb-roster-grid");
    if (grid) {
      grid.querySelectorAll(".bb-roster-card").forEach((c) => c.classList.toggle("selected", Number(c.dataset.index) === this.selectedRosterIndex));
    }
    this._layoutRosterWheel();
    this._renderRosterInfo();
    this._applyPreviewToHero();
    this._showPreviewPower();
  }

  _spinRoster(dir) {
    if (this.csMode === "custom") return;
    this.sound.playCardFlip();
    this._selectRosterIndex((this.selectedRosterIndex || 0) + dir);
  }

  _layoutRosterWheel() {
    const grid = document.getElementById("bb-roster-grid");
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll(".bb-roster-card"));
    const n = cards.length || 1;
    const sel = this.selectedRosterIndex || 0;
    cards.forEach((card, idx) => {
      let d = idx - sel;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      const x = d * 112;
      const y = Math.abs(d) * 10;
      const scale = d === 0 ? 1.18 : Math.max(0.78, 1 - Math.abs(d) * 0.08);
      const rot = d * 6;
      card.style.transform = "translate(-50%, -50%) translate(" + x + "px, " + y + "px) rotate(" + rot + "deg) scale(" + scale + ")";
      card.style.opacity = Math.abs(d) > 2 ? "0" : String(Math.max(0.55, 1 - Math.abs(d) * 0.16));
      card.style.zIndex = String(20 - Math.abs(d));
      card.style.pointerEvents = Math.abs(d) > 2 ? "none" : "auto";
    });
  }

  _showPreviewPower() {
    if (!this.powerFx || !this.heroBot) return;
    const cfg = this._getSelectedPlayerConfig();
    const id = cfg && cfg.special ? cfg.special.id : "lightning_dash";
    this.powerFx.show(id, this.heroBot, true);
  }

  _applyPreviewToHero() {
    if (!this.heroBot) return;
    this.heroBot.applyCustomization(this._getSelectedPlayerConfig());
  }

  // Item 15: 360° Analog Joystick + 9 Classic Game Boy-Style ROUND Circular Buttons with Crisp Action Text Labels!
  _buildGamepadDeck() {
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

    const maxR = 32;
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
    joyBase.addEventListener("pointerup", (e) => { if (e.pointerId === activePtr) resetStick(); });
    joyBase.addEventListener("pointercancel", resetStick);
    joyBase.addEventListener("lostpointercapture", resetStick);
    this.pad.addToSlot("left", joyBase);

    // 9 Classic Game Boy ROUND circular buttons!
    const ab = document.createElement("div");
    ab.className = "bb-ab-cluster";
    const mkAct = (cls, icon, label, onDown, onUp) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gsgp-btn bb-act-btn " + cls;
      b.innerHTML = `<span class="bb-act-ico" aria-hidden="true">${icon}</span><span class="bb-act-lbl">${label}</span>`;
      b.setAttribute("aria-label", label);
      const down = () => { this.sound.unlock(); b.classList.add("down"); onDown && onDown(); };
      const up = () => { if (!b.classList.contains("down")) return; b.classList.remove("down"); onUp && onUp(); };
      b.addEventListener("pointerdown", (e) => { try { b.setPointerCapture(e.pointerId); } catch (_) {} down(); });
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
      b.addEventListener("lostpointercapture", up);
      ab.appendChild(b);
      return b;
    };

    mkAct("bb-btn-shoot", iconSvg("ball"), "SHOOT",
      () => { this.padButtons.shoot = true; this.handleShootDown(); },
      () => { this.padButtons.shoot = false; this.handleShootUp(); }
    );
    this.btnPass = mkAct("bb-btn-pass", iconSvg("pass"), "PASS", () => this.handlePass());
    this.btnSpecial = mkAct("bb-btn-special", iconSvg("bolt"), "POWER", () => this.handleSpecial());
    this.btnCombo = mkAct("bb-btn-combo", iconSvg("combo"), "DRIBBLE COMBO", () => this.handleCombo());
    mkAct("bb-btn-sprint", iconSvg("sprint"), "SPRINT",
      () => { this.padButtons.sprint = true; },
      () => { this.padButtons.sprint = false; }
    );
    this.btnDefend = mkAct("bb-btn-defend", iconSvg("shield"), "DEFEND", () => this.handleDefend());

    this.pad.addToSlot("right", ab);

    // Bottom slot: SFX, MUSIC & MENU pills
    this.btnAudio = this.pad.addButton("bottom", {
      label: "SFX ON",
      className: "bb-pill-btn",
      onClick: () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        this.btnAudio.textContent = muted ? "SFX OFF" : "SFX ON";
      },
    });
    this.btnMusic = this.pad.addButton("bottom", {
      label: "BGM ON",
      className: "bb-pill-btn",
      onClick: () => {
        this.sound.unlock();
        const m = this.sound.toggleMusic();
        this.btnMusic.textContent = m ? "BGM OFF" : "BGM ON";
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
    this.powerFx = null;
    this.previewSpin = 0;
    this.scene.background = new THREE.Color(0x071433);
    this.scene.fog = new THREE.Fog(0x0b1f4a, 70, 160);

    this.camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.1, 180);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;

    this._resizeRenderer = () => {
      const vp = this.canvas.parentElement;
      if (!vp) return;
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(320, rect.width || vp.clientWidth);
      const h = Math.max(200, rect.height || vp.clientHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.fov = h > w * 1.05 ? 76 : 48;
      if (h > w * 1.05 && this.state === "charselect") this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      if (this.composer) this.composer.setSize(w, h);
    };
    window.addEventListener("resize", this._resizeRenderer);
    if (typeof ResizeObserver !== "undefined" && this.canvas.parentElement) {
      new ResizeObserver(this._resizeRenderer).observe(this.canvas.parentElement);
    }
    setTimeout(this._resizeRenderer, 0);
  }

  _bindInputs() {
    window.addEventListener("keydown", (e) => {
      if (e.repeat && (e.code === "Space" || e.code === "KeyJ")) return;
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
        this.startIntroCutscene();
        return;
      }
      if (this.state === "charselect" && (code === "ArrowLeft" || code === "ArrowRight")) {
        this._spinRoster(code === "ArrowRight" ? 1 : -1);
        return;
      }
      if (this.state === "intro_cutscene" && (code === "Enter" || code === "Space" || code === "Escape")) {
        this.startMatch();
        return;
      }
      if (this.state === "gameover" && (code === "Enter" || code === "Space")) {
        this.startIntroCutscene();
        return;
      }
      if (this.state !== "playing") return;

      if (code === "Space" || code === "KeyJ") this.handleShootDown();
      else if (code === "KeyK" || code === "KeyX") this.handlePass();
      else if (code === "KeyG") this.handleCallForPass();
      else if (code === "KeyL" || code === "KeyC" || code === "KeyQ") this.handleCombo();
      else if (code === "KeyI" || code === "KeyF") this.handleDefend();
      else if (code === "KeyB") this.handleBlockJump();
      else if (code === "Tab") this.handleSwitchOrScreen();
      else if (code === "KeyE" || code === "KeyR" || code === "KeyV") this.handleSpecial();
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space" || e.code === "KeyJ") this.handleShootUp();
    });
  }

  async _boot() {
    const loader = new GLTFLoader();
    this.arena = buildArena(this.scene, loader);
    this.powerFx = new PowerFx(this.scene);
    if (this.powerFx && this.powerFx.group) this.powerFx.group.userData.bloomRoot = true;
    try { this.gfx = installGraphics(this.scene, this.arena, this.renderer); } catch (e) { console.warn("graphics install failed", e); this.gfx = null; }
    const { stickmanTemplate, ballTemplate, gradientMap } = await loadModels(loader);
    this._loadPowerProps(loader);
    await this.arena.hoopReady;

    this.ball = new BasketballPhysics(this.scene, ballTemplate, this.sound, this.arena);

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

    // Comprehensive QA & verification hook covering ALL 23 items!
    window.__BASKETBOTS__ = {
      getState: () => ({
        state: this.state,
        score: { ...this.score },
        winTarget: WIN_TARGET,
        gameClock: this.gameClock,
        timeScale: this.timeScale,
        chargeActive: this.charge.active,
        chargeIsDunk: this.charge.isDunk,
        chargeValue: this.charge.value,
        holder: this.ball.holder ? this.ball.holder.id : null,
        humanBotId: this.humanBot ? this.humanBot.id : null,
        humanBotName: this.humanBot ? this.humanBot.name : null,
        passTargetId: this.currentPassTarget ? this.currentPassTarget.id : null,
        botCount: this.bots.length,
        ballScale: this.ball && this.ball.mesh ? +this.ball.mesh.scale.x.toFixed(2) : 0,
        botScale: this.humanBot && this.humanBot.model ? +this.humanBot.model.scale.x.toFixed(2) : 0,
        courtW: COURT.W,
        courtD: COURT.D,
        ballRotY: this.ball.mesh.rotation.y,
        ballOnFire: this.ball.isOnFire,
        hype: this.hype,
        stamina: this.humanBot ? Math.round(this.humanBot.stamina ?? 100) : 100,
        powerEffectTimer: this.powerEffectTimer || 0,
        powerEffectId: this.powerEffectId || "",
        powerActivatedCount: this.powerActivatedCount || 0,
        speechCalls: window.__speechCalls || 0,
        cloudCount: this.arena.getCloudCount(),
        crowdCount: this.arena.getCrowdCount(),
        crowdState: this.arena.getCrowdState(),
        crowdMetrics: this.arena.getCrowdMetrics(),
        playName: this.ai.getCurrentPlayName(),
        musicPlaying: this.sound.musicPlaying,
        activeBuffId: this.activeBuff.id,
        characterPowerIds: (this.characterPowers || []).map((p) => p.id),
        characterPowerNames: (this.characterPowers || []).map((p) => p.name),
        powerButtonLabel: this.btnSpecial ? (this.btnSpecial.querySelector(".bb-act-lbl")?.textContent || this.btnSpecial.textContent) : null,
        lastSpokenText: this.lastSpokenText,
        introBeat: this.introBeat,
        introTrashIdx: this.introTrash.idx,
        nimGeneratedBy: NIM_CONTENT?.generatedBy || null,
        ankleCutsceneTimer: this.ankleCutsceneTimer,
        dribbleBounceCount: this.dribbleBounceCount,
        shockedCount: this.bots.filter((b) => b.shockTimer > 0).length,
        slippedCount: this.bots.filter((b) => b.slipTimer > 0).length,
        blueSpacing: this._measureTeamSpacing("blue"),
        orangeSpacing: this._measureTeamSpacing("orange"),
        menuHandBallClearance: this._measureMenuBallClearance(),
        selectedRosterIndex: this.selectedRosterIndex || 0,
        previewPose: this.heroBot ? (this.heroBot.previewPose || null) : null,
        powerFxActive: !!(this.powerFx && this.powerFx.isVisible()),
        powerFxId: this.powerFx ? this.powerFx.id : null,
        camPos: { x: +this.camera.position.x.toFixed(2), y: +this.camera.position.y.toFixed(2), z: +this.camera.position.z.toFixed(2) },
      }),
      openCharSelect: () => this.openCharSelect(),
      startIntroCutscene: () => this.startIntroCutscene(),
      setIntroBeat: (beat) => {
        if (this.state !== "intro_cutscene") this.startIntroCutscene();
        if (beat === 1) this.introTimer = 0.3;
        else if (beat === 2) this.introTimer = 2.1;
        else this.introTimer = 4.5;
        this._updateIntroCutscene(0.02);
      },
      startMatch: () => this.startMatch(),
      setAimDir: (x, z) => {
        this.forcedAimDir = (x === 0 && z === 0) ? null : { x, z };
        if (this.ball.holder === this.humanBot) {
          this.currentPassTarget = this.getPassTarget();
          this.bots.forEach((b) => b.setPassTarget(b === this.currentPassTarget));
        }
      },
      getBotPositions: () => this.bots.map((b) => ({ id: b.id, team: b.team, x: +b.pos.x.toFixed(2), z: +b.pos.z.toFixed(2) })),
      ensureHumanHasBall: (spot = null) => {
        if (this.state !== "playing") this.startMatch();
        if (spot) {
          // QA helper: put the human at a known spot with the ball and park the other bots away.
          this.humanBot.pos.set(spot.x, 0, spot.z);
          this.humanBot.vel.set(0, 0, 0);
          for (const b of this.bots) {
            if (b === this.humanBot) continue;
            b.pos.set(-19.5, 0, b.team === "blue" ? 11.5 : -11.5);
            b.vel.set(0, 0, 0);
          }
        }
        this.ball.holder = this.humanBot;
        this.ball.isPassInFlight = false;
        this.ball.isShotInFlight = false;
      },
      triggerPass: () => this.handlePass(),
      triggerQuickShot: () => {
        if (this.state !== "playing") this.startMatch();
        this.ball.holder = this.humanBot;
        this.ball.isPassInFlight = false;
        this.ball.isShotInFlight = false;
        this.handleShootDown();
        this.handleShootUp();
        return {
          holder: this.ball.holder ? this.ball.holder.id : null,
          shotInFlight: this.ball.isShotInFlight,
          ballVy: this.ball.vel.y,
          shotCamTimer: this.shotCamTimer,
          timeScale: this.timeScale,
        };
      },
      getComboCooldown: () => this.comboCooldown || 0,
      triggerCombo: () => this.handleCombo(),
      activatePower: (id) => {
        if (this.state !== "playing") this.startMatch();
        if (id) this.humanBot.special = { ...(this.humanBot.special || {}), id, name: id.replace(/_/g, " ").toUpperCase() };
        this.hype = 100;
        this.handleSpecial();
        return { id: this.powerEffectId, cine: this.powerCineTimer || 0, fx: !!(this.powerFx && this.powerFx.isVisible()) };
      },
      audioState: () => ({ ctx: !!(this.sound && this.sound.ctx), music: !!(this.sound && this.sound.musicPlaying), ambient: !!(this.sound && this.sound._ambientNode) }),
      passDebug: () => ({ holder: this.ball.holder ? { id: this.ball.holder.id, team: this.ball.holder.team } : null, target: this.ball.passTarget ? { id: this.ball.passTarget.id, team: this.ball.passTarget.team } : null, human: this.humanBot ? { id: this.humanBot.id, team: this.humanBot.team } : null }),
      forcePower: () => {
        if (this.state !== "playing") this.startMatch();
        this.hype = 100;
        this.handleSpecial();
        return { active: !!(this.powerFx && this.powerFx.isVisible()), id: this.powerFx ? this.powerFx.id : null };
      },
      humanPos: () => ({ x: this.humanBot.pos.x, z: this.humanBot.pos.z }),
      selectPowerBuff: (idx) => this.selectPowerBuff(idx, true),
      positionForDunk: () => {
        if (this.state !== "playing") this.startMatch();
        this.ball.holder = this.humanBot;
        this.humanBot.pos.set(COURT.HOOP_X - 3.2, 0, 0.2);
        this.humanBot.vel.set(9.0, 0, 0);
        this.humanBot.yaw = Math.PI / 2;
        const def = this.bots.find((b) => b.team === "orange");
        if (def) {
          def.pos.set(COURT.HOOP_X - 1.6, 0, 1.4);
          def.vel.set(0, 0, 0);
        }
      },
      positionForAnkleBreaker: () => {
        if (this.state !== "playing") this.startMatch();
        this.ball.holder = this.humanBot;
        this.comboCooldown = 0;
        this.humanBot.pos.set(3.0, 0, 0);
        this.humanBot.vel.set(7.5, 0, 0);
        const def = this.bots.find((b) => b.team === "orange");
        if (def) {
          def.pos.set(4.5, 0, 0.4);
          def.vel.set(0, 0, 0);
        }
        this.handleCombo();
      },
      triggerWinCutscene: (team = "blue") => {
        if (this.state !== "playing") this.startMatch();
        this.score[team] = WIN_TARGET - 2;
        this._onScore(team, 2, team === "blue" ? "right" : "left", true);
      },
      giveBallToOpponent: () => {
        const opp = this.bots.find((b) => b.team !== this.humanBot.team);
        if (opp) {
          this.ball.holder = opp;
          this.ball.isPassInFlight = false;
          this.ball.isShotInFlight = false;
          this.ball.passTarget = null;
        }
        return this.ball.holder ? { id: this.ball.holder.id, team: this.ball.holder.team } : null;
      },
      giveBallToTeammate: () => {
        const mate = this.bots.find((b) => b.team === "blue" && b !== this.humanBot);
        if (mate) {
          this.ball.holder = mate;
          this.ball.isPassInFlight = false;
          this.ball.isShotInFlight = false;
        }
      },
      triggerCallForPass: () => this.handleCallForPass(),
      fillHypeAndTriggerSpecial: () => {
        this.hype = 100;
        this._updateHypeHud();
        this.handleSpecial();
      },
    };

    this._lastTime = performance.now();
    requestAnimationFrame((now) => this._loop(now));
  }

  _measureTeamSpacing(team) {
    const arr = this.bots.filter((b) => b.team === team);
    let minD = 999, sumD = 0, count = 0;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const d = Math.hypot(arr[i].pos.x - arr[j].pos.x, arr[i].pos.z - arr[j].pos.z);
        if (d < minD) minD = d;
        sumD += d;
        count++;
      }
    }
    return { min: +(minD).toFixed(2), avg: +(sumD / Math.max(1, count)).toFixed(2) };
  }

  _measureMenuBallClearance() {
    if (!this.heroBot || !this.heroBot.head || !this.ball) return 0;
    const headWorld = new THREE.Vector3();
    this.heroBot.head.getWorldPosition(headWorld);
    headWorld.y += 0.34;
    return +(headWorld.distanceTo(this.ball.pos)).toFixed(2);
  }

  _setupMenuScene() {
    this.sound.startMenuMusic();
    this.state = "menu";
    this.arena.setExteriorVisible(false);
    this.elMenu.classList.remove("hidden");
    this.elCharSelect.classList.add("hidden");
    this.elIntro.classList.add("hidden");
    this.elWinCutscene.classList.add("hidden");
    this.elHud.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this.arena.setCrowdState("idle");

    this.bots.forEach((b, i) => {
      b.group.visible = i === 0;
      b.setHudVisible(false);
    });
    this.heroBot.pos.set(0, 0, 0);
    this.heroBot.y = 0;
    this.heroBot.yaw = 0.22;
    this._applyPreviewToHero();
    this.ball.holder = this.heroBot;
    this.ball.setFire(0);
    this.ball.isShotInFlight = false;
    this.ball.isPassInFlight = false;
    this.ball.group.visible = true;
  }

  openCharSelect() {
    this.sound.startMenuMusic();
    this.state = "charselect";
    this.arena.setExteriorVisible(false);
    this.elMenu.classList.add("hidden");
    this.elCharSelect.classList.remove("hidden");
    this.elIntro.classList.add("hidden");
    this.elWinCutscene.classList.add("hidden");
    this.elHud.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this._applyPreviewToHero();
  }

  returnToMenu() {
    this._cancelCharge();
    this._setupMenuScene();
  }

  // Item 7 & 23: 3-Beat Pre-Game Cutscene (Exterior -> Announcers -> Lineup + Randomized Trash Talk -> Tip-Off!)
  startIntroCutscene() {
    this.sound.unlock();
    this.sound.startMusic();
    this.sound.setMusicIntensity(0.45);
    this.state = "intro_cutscene";
    this.introTimer = 0;
    this.introBeat = 1;
    this.introTrash = pickNextTrashTalk();
    this.introTrashIdx = -1;
    this.introAnnouncerSpoken = false;

    this.elMenu.classList.add("hidden");
    this.elCharSelect.classList.add("hidden");
    this.elHud.classList.add("hidden");
    this.elWinCutscene.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this.elIntro.classList.remove("hidden");

    const playerCfg = this._getSelectedPlayerConfig();
    this.bots[0].applyCustomization(playerCfg);
    this.bots.forEach((b) => {
      b.group.visible = true;
      b.setHudVisible(true);
      b.setPassTarget(false);
    });

    // Position both 5v5 squads facing each other across center court for Beat 3!
    const zSlots = [0, -3.2, 3.2, -6.4, 6.4];
    this.bots.forEach((b) => {
      const sign = b.team === "blue" ? -1 : 1;
      b.pos.set(sign * (b.index === 0 ? 1.8 : 3.6), 0, zSlots[b.index]);
      b.vel.set(0, 0, 0);
      b.y = 0;
      b.yaw = b.team === "blue" ? Math.PI / 2 : -Math.PI / 2;
      b.animMode = "idle";
      b.isDefending = false;
    });
    this.ball.holder = this.bots[0];
    this.ball.setFire(0);
    this.ball.pos.set(this.bots[0].pos.x + 0.4, 1.15, this.bots[0].pos.z);

    this.arena.setExteriorVisible(true);
    this.elIntroBanner.innerHTML = `<span class="bb-dialogue-speaker">BASKETBOTS ARENA</span>OPEN-AIR CHAMPIONSHIP STADIUM • FIRST TO ${WIN_TARGET}!`;
  }

  _updateIntroCutscene(dt) {
    this.introTimer += dt;
    const t = this.introTimer;

    if (t < 1.9) {
      // BEAT 1: Exterior Competition Building framed against bright blue sky + moving cel-shaded clouds!
      this.introBeat = 1;
      this.arena.setExteriorVisible(true);
      const p = t / 1.9;
      // Low near the plaza looking UP, then crane upward along the facade toward the roof and sky.
      // Low corner on the plaza looking UP at the whole colossal stadium, then crane upward.
      this.camera.position.set(-20 + p * 8, 1.15 + p * 12.5, -82 + 70 - p * 6);
      this.camera.lookAt(0, 10 + p * 11, -82);
      this.elIntroBanner.innerHTML = `<span class="bb-dialogue-speaker">BASKETBOTS ARENA</span>OPEN-AIR CHAMPIONSHIP STADIUM • FIRST TO ${WIN_TARGET}!`;
    } else if (t < 3.9) {
      // BEAT 2: Smooth transition inside to Courtside Announcers Broadcast Desk!
      this.introBeat = 2;
      this.arena.setExteriorVisible(false);
      const p = (t - 1.9) / 2.0;
      this.camera.position.set(-2.4 + p * 4.8, 2.75, -5.8);
      this.camera.lookAt(0, 1.55, -10.5);
      this.elIntroBanner.innerHTML = `<span class="bb-dialogue-speaker"> COURTSIDE ANNOUNCERS</span>"${this.introAnnouncerLine}"`;
      if (!this.introAnnouncerSpoken) {
        this.introAnnouncerSpoken = true;
      }
    } else if (t < 7.8) {
      // BEAT 3: Both 5v5 squads lined up facing each other + Randomized 3-line Trash-Talk Exchange -> TIP OFF!
      this.introBeat = 3;
      this.arena.setExteriorVisible(false);
      const p = (t - 3.9) / 3.9;
      this.camera.position.set(Math.sin(p * Math.PI) * 3.8, 4.2, 9.6 - p * 1.4);
      this.camera.lookAt(0, 1.35, 0);

      this.bots.forEach((b) => b.updateAnimation(dt, b === this.ball.holder, false, false));
      const hand = this.bots[0].getRightHandWorldPos();
      this.ball.pos.set(hand.x, hand.y + 0.05, hand.z);
      this.ball.group.position.copy(this.ball.pos);

      const lines = this.introTrash.lines;
      if (p < 0.82) {
        const lineIdx = Math.min(lines.length - 1, Math.floor((p / 0.82) * lines.length));
        if (lineIdx !== this.introTrashIdx) {
          this.introTrashIdx = lineIdx;
          const item = lines[lineIdx];
          const col = item.team === "blue" ? "#38bdf8" : "#fb923c";
          this.elIntroBanner.style.borderColor = col;
          this.elIntroBanner.innerHTML = `<span class="bb-dialogue-speaker" style="color:${col}">${item.speaker}</span>"${item.line}"`;
          this.sound.playCardFlip();
        }
      } else {
        this.elIntroBanner.style.borderColor = "#facc15";
        this.elIntroBanner.innerHTML = `<span class="bb-dialogue-speaker" style="color:#facc15"> REFEREE WHISTLE</span>TIP OFF!! FIRST TO ${WIN_TARGET} WINS!`;
      }
    } else {
      this.startMatch();
    }
  }

  startMatch() {
    this.sound.unlock();
    this.sound.startMusic();
    this.sound.setMusicIntensity(0.5);
    this.sound.playTipOffWhistle();

    this.state = "playing";
    this.arena.setExteriorVisible(false);
    if (this.powerFx) this.powerFx.hide();
    this.score.blue = 0;
    this.score.orange = 0;
    this.gameClock = GAME_DURATION;
    this.shotClock = SHOT_CLOCK_MAX;
    this.hype = 0;
    this.timeScale = 1.0;
    this.targetTimeScale = 1.0;
    this.shotCamTimer = 0;
    this.ankleCutsceneTimer = 0;
    this.ai.resetTimers();

    const playerCfg = this._getSelectedPlayerConfig();
    this.bots[0].applyCustomization(playerCfg);

    this.elMenu.classList.add("hidden");
    this.elCharSelect.classList.add("hidden");
    this.elIntro.classList.add("hidden");
    this.elWinCutscene.classList.add("hidden");
    this.elGameOver.classList.add("hidden");
    this.elHud.classList.remove("hidden");

    this.bots.forEach((b) => {
      b.group.visible = true;
      b.setHudVisible(true);
      b.setPassTarget(false);
    });
    this._resetCourtPositions("blue");
    this._updateScoreHud();
    this._updateHypeHud();
    this.arena.setCrowdState("idle");
    this._showCallout(` TIP-OFF! FIRST TO ${WIN_TARGET}!`, "#38bdf8");
  }

  _resetCourtPositions(possessionTeam) {
    // Wide, airy non-overlapping 5-role starting spacing on our 36m x 20m court!
    const blueStarts = [
      [-3.2,  0.0],
      [-8.8, -10.2],
      [-8.8,  10.2],
      [-16.2, -9.0],
      [-16.2,  9.0],
    ];
    const orangeStarts = [
      [3.2,   0.0],
      [8.8,  -10.2],
      [8.8,   10.2],
      [16.2, -9.0],
      [16.2,  9.0],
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
      b.isDefending = false;
      b.comboTimer = 0;
      b.stunTimer = 0;
      b.slipTimer = 0;
      b.shockTimer = 0;
      b.setPassTarget(false);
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
    this.activeBuffIndex = 0;
    this._rebuildCharacterPowers(false);
    this._updateHypeHud();
  }

  _addHype(amount) {
    this.hype = Math.min(100, this.hype + amount);
    this._updateHypeHud();
  }

  _updateHypeHud() {
    if (!this.elHypeFill || !this.humanBot) return;
    const pct = Math.round(this.hype);
    this.elHypeFill.style.width = pct + "%";
    this.elActiveName.textContent = this.humanBot.name;
    const spec = this.humanBot.special;
    this.elSpecialLbl.textContent = pct >= 100 ? `${spec.name} READY!` : `${pct}%`;
    this.elHypeWrap.classList.toggle("bb-hype-ready", pct >= 100);
    if (this.btnSpecial) {
      this.btnSpecial.classList.toggle("ready", pct >= 100);
      const ico = this.btnSpecial.querySelector(".bb-act-ico");
      const lbl = this.btnSpecial.querySelector(".bb-act-lbl");
      if (ico) ico.innerHTML = iconForPower(spec.id);
      if (lbl) lbl.textContent = "POWER";
      const scarf = "#" + (this.humanBot.scarfHex >>> 0).toString(16).padStart(6, "0");
      this.btnSpecial.style.setProperty("--power-color", scarf);
    }
  }

  _updateScoreHud(pop = false) {
    this.elScoreBlue.textContent = String(this.score.blue);
    this.elScoreOrange.textContent = String(this.score.orange);
    const sec = Math.max(0, Math.ceil(this.gameClock));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    this.elClock.textContent = `${m}:${s < 10 ? "0" : ""}${s}`;
    this.elShotClock.textContent = `SC ${Math.max(0, Math.ceil(this.shotClock))}`;
    if (pop && this.elScoreboard) {
      this.elScoreboard.classList.remove("pop");
      void this.elScoreboard.offsetWidth;
      this.elScoreboard.classList.add("pop");
      setTimeout(() => this.elScoreboard.classList.remove("pop"), 450);
    }
  }

  _showCallout(text, color = "#facc15") {
    this.elCallout.textContent = text;
    this.elCallout.style.color = color;
    this.elCallout.style.borderColor = color;
    this.elCallout.classList.add("show");
    this.calloutTimer = 1.45;
  }

  _triggerScoreFlash() {
    this.elScoreFlash.classList.add("flash");
    setTimeout(() => this.elScoreFlash.classList.remove("flash"), 380);
  }

  // Item 4: Intentional Directional Passing Target Selection (NO MORE RANDOM PASSES!)
  getPassTarget() {
    const hb = this.humanBot;
    if (!hb) return null;
    const mates = this.bots.filter((b) => b.team === hb.team && b !== hb);
    if (mates.length === 0) return null;

    let aimX = 0, aimZ = 0;
    if (this.forcedAimDir) {
      aimX = this.forcedAimDir.x;
      aimZ = this.forcedAimDir.z;
    } else {
      aimX = this.padDir.x;
      aimZ = this.padDir.z;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) aimZ -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) aimZ += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) aimX -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) aimX += 1;
    }
    const mag = Math.hypot(aimX, aimZ);
    if (mag > 0.12) {
      aimX /= mag;
      aimZ /= mag;
    } else {
      aimX = Math.sin(hb.yaw);
      aimZ = Math.cos(hb.yaw);
    }

    const opps = this.bots.filter((b) => b.team !== hb.team);
    let best = mates[0];
    let bestScore = -999;

    for (const m of mates) {
      const dx = m.pos.x - hb.pos.x;
      const dz = m.pos.z - hb.pos.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      const nx = dx / dist;
      const nz = dz / dist;
      const dot = aimX * nx + aimZ * nz;

      let score = dot * 14.0;
      if (dot > 0.25) score += 4.5;
      if (dot < 0.0) score -= 7.0;
      score -= dist * 0.06;

      // Penalize if an opponent is standing directly in the passing lane
      for (const opp of opps) {
        const ox = opp.pos.x - hb.pos.x;
        const oz = opp.pos.z - hb.pos.z;
        const proj = ox * nx + oz * nz;
        if (proj > 0.8 && proj < dist - 0.6) {
          const perp = Math.abs(ox * (-nz) + oz * nx);
          if (perp < 1.25) score -= 2.2;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  handlePass() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    const holder = this.ball.holder;
    // Never pass unless the controlled player is holding the ball.
    if (holder !== hb) {
      // Teammate has it: call for the ball. Opponent possession: do nothing.
      if (holder && holder.team === hb.team && holder !== hb) this.handleCallForPass();
      return;
    }
    if (this.ball.holder === hb && !this.charge.active) {
      const target = this.getPassTarget();
      if (target && target.team === hb.team && target !== hb) {
        hb.animMode = "pass";
        hb.actionTimer = 0.26;
        hb.yaw = Math.atan2(target.pos.x - hb.pos.x, target.pos.z - hb.pos.z);
        this.ball.launchPass(hb, target);
        this._setHumanBot(target);
        this._addHype(8);
        this._showCallout(`PASS > ${target.name}`, "#38bdf8");
      }
    }
  }

  handleDefend() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    const holder = this.ball.holder;
    const opponentShot = this.ball.isShotInFlight || (holder && holder.team !== hb.team && (!holder.onGround || holder.animMode === "shoot" || holder.animMode === "dunk" || holder.animMode === "jump"));
    if (opponentShot) {
      this.handleBlockJump();
      return;
    }
    if (holder && holder.team !== hb.team) {
      const dist = Math.hypot(holder.pos.x - hb.pos.x, holder.pos.z - hb.pos.z);
      if (dist < 3.4) {
        this.handleSteal();
        return;
      }
    }
    this.handleSwitchOrScreen();
  }

  _syncOverlayActionLabels() {
    if (!this.btnPass) return;
    const holder = this.ball && this.ball.holder;
    const teammateHasBall = holder && this.humanBot && holder.team === this.humanBot.team && holder !== this.humanBot;
    const ico = this.btnPass.querySelector(".bb-act-ico");
    const lbl = this.btnPass.querySelector(".bb-act-lbl");
    if (ico) ico.innerHTML = teammateHasBall ? iconSvg("call") : iconSvg("pass");
    if (lbl) lbl.textContent = teammateHasBall ? "CALL" : "PASS";
    this.btnPass.setAttribute("aria-label", teammateHasBall ? "CALL" : "PASS");
  }

  handleCallForPass() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    const holder = this.ball.holder;
    if (holder && holder.team === hb.team && holder !== hb) {
      hb.callPulseTimer = 0.6;
      this.sound.playCallForPass();
      this._showCallout("CALL FOR PASS!", "#38bdf8");
      holder.animMode = "pass";
      holder.actionTimer = 0.25;
      this.ball.launchPass(holder, hb);
    }
  }

  handleSwitchOrScreen() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder === hb) {
      this.ai.triggerManualScreen();
      this.sound.playCallForPass();
      this._showCallout(" SCREEN CALLED!", "#38bdf8");
      return;
    }
    const blues = this.bots.filter((b) => b.team === "blue");
    blues.sort((a, b) => {
      const da = Math.hypot(a.pos.x - this.ball.pos.x, a.pos.z - this.ball.pos.z);
      const db = Math.hypot(b.pos.x - this.ball.pos.x, b.pos.z - this.ball.pos.z);
      return da - db;
    });
    const next = blues[0] === hb && blues[1] ? blues[1] : blues[0];
    if (next) {
      this._setHumanBot(next);
      this._showCallout(`SWITCH > ${next.name}`, "#facc15");
    }
  }

  handleBlockJump() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (!hb.onGround) return;
    hb.vy = 8.4 + this.activeBuff.blockBonus * 2.2;
    hb.onGround = false;
    hb.animMode = "block";
    hb.actionTimer = 0.42;
    this.sound.playBlockSwat();
    if (this.ball.isShotInFlight && Math.hypot(this.ball.pos.x - hb.pos.x, this.ball.pos.z - hb.pos.z) < 2.6 + this.activeBuff.blockBonus) {
      this.ball.vel.x = -this.ball.vel.x * 0.7;
      this.ball.vel.y = 4.2;
      this.ball.isShotInFlight = false;
      this.arena.spawnHitSparks(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z, 0x38bdf8, 12);
      this._showCallout(" REJECTED!!", "#38bdf8");
      this._addHype(16);
    }
  }

  handleShootDown() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder !== hb) {
      this.handleBlockJump();
      return;
    }

    const distToRightHoop = Math.hypot(COURT.HOOP_X - hb.pos.x, 0 - hb.pos.z);
    const speed = Math.hypot(hb.vel.x, hb.vel.z);
    const isSprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.padButtons.sprint;
    const dunkReach = 5.4 + this.activeBuff.dunkBonus + (hb.specialTimer > 0 && ["super_jump", "meteor_dunk", "skyline_leap"].includes(hb.special.id) ? 3.2 : 0) + (this.powerEffectTimer > 0 && ["super_jump", "meteor_dunk", "skyline_leap"].includes(this.powerEffectId) ? 4.2 : 0);
    const isDunk = distToRightHoop < dunkReach && (speed > 2.2 || isSprinting || distToRightHoop < 3.4);

    this.charge.active = true;
    this.charge.isDunk = isDunk;
    this.charge.value = 0;
    this.charge.timeLeft = CHARGE_TIME_LIMIT;
    this.charge.dunkStartPos.copy(hb.pos);
    this.charge.dunkElapsed = 0;

    this.targetTimeScale = 0.25;
    this.sound.playSlowMoEnter();
    this.sound.playCrowdGasp();
    this.sound.setMusicIntensity(1.0);
    this.arena.setCrowdState("gasp");

    this.bots.forEach((b) => {
      if (b !== hb) {
        const d = Math.hypot(b.pos.x - hb.pos.x, b.pos.z - hb.pos.z);
        if (d < 10.5) b.triggerShock(hb.pos, 0.85);
      }
    });

    this.elChargeWrap.classList.remove("hidden");
    this.elChargeLabel.textContent = isDunk ? " DUNK" : "SHOT";

    if (isDunk) {
      this.ball.setFire(2.4);
      this._showCallout(" FIRE DUNK CHARGE!", "#ff7b00");
      this.speedLineTimer = 0.85;
    }
  }

  handleShootUp() {
    if (!this.charge.active) return;
    this._releaseCharge();
  }

  _cancelCharge() {
    this.charge.active = false;
    this.targetTimeScale = 1.0;
    this.elChargeWrap.classList.add("hidden");
    if (this.arena) this.arena.setCrowdState("idle");
  }

  _releaseCharge() {
    const hb = this.humanBot;
    const isDunk = this.charge.isDunk;
    const val = this.charge.value;
    this.charge.active = false;
    this.elChargeWrap.classList.add("hidden");

    if (this.ball.holder !== hb) {
      this.targetTimeScale = 1.0;
      this.arena.setCrowdState("idle");
      return;
    }

    const powerShot = this.powerEffectTimer > 0 && ["fire_shot", "zero_g_sniper", "starburst_fade"].includes(this.powerEffectId);
    const greenBonus = this.activeBuff.greenBonus + (hb.specialTimer > 0 && ["zero_g_sniper", "starburst_fade"].includes(hb.special.id) ? 0.16 : 0) + (powerShot ? 0.45 : 0);
    // Quick taps still launch a real high-arc shot, but only a timed green release is perfect.
    const tapped = val < 0.18;
    const inGreen = powerShot || (val >= (0.56 - greenBonus) && val <= (0.86 + greenBonus));
    let quality = inGreen ? 0.99 : Math.max(0.45, 1 - Math.abs(val - 0.72) * 1.15);
    if (tapped) quality = 0.92; // a quick tap is a normal shot, not a badly timed one
    const distHoop = Math.hypot(COURT.HOOP_X - hb.pos.x, 0 - hb.pos.z);
    const isThree = distHoop >= COURT.THREE_PT_R;

    if (isDunk) {
      this.targetTimeScale = 1.0;
      this.shotCamTimer = 1.35;
      this.ball.slamDunk(hb, "right", true);
      hb.y = 1.65;
      hb.vy = -2.2;
      hb.onGround = false;
      this.camShake = 0.85;
      this._addHype(26);
      this._showCallout(" FIRE DUNK SLAM!!", "#ff7b00");
      this.speedLineTimer = 0.6;
    } else {
      hb.animMode = "shoot";
      hb.actionTimer = 0.42;
      hb.vy = 6.2;
      hb.onGround = false;
      hb.yaw = Math.atan2(COURT.HOOP_X - hb.pos.x, 0 - hb.pos.z);

      const rim = this.arena.hoops.right.rimPos;
      // Distance widens the miss spread: close shots forgive, threes punish loose timing.
      const rangeScale = isThree ? 2.3 : (distHoop > 4.6 ? 1.45 : 0.85);
      const tapScale = tapped ? 0.55 : 1.0;
      const accuracyError = inGreen ? (isThree ? 0.05 : 0.02) : ((1 - quality) * 0.85 * rangeScale + (isThree ? 0.22 : distHoop > 4.6 ? 0.10 : 0.04)) * tapScale;
      this.ball.launchShot(hb, rim, accuracyError, isThree, inGreen, (inGreen || isThree || val > 0.7) ? 0xff6a00 : 0xfb923c);
      if (inGreen || isThree || val > 0.55) this.ball.setFire(1.6);
      this.shotCamTimer = 2.4;
      this.targetTimeScale = 1.0;
      this.bots.forEach((b) => {
        if (b !== hb) b.triggerShock(this.ball.pos, 0.9);
      });
      if (inGreen) this._addHype(18);
      this._showCallout(inGreen ? " GREEN RELEASE!" : "JUMP SHOT!", inGreen ? "#4ade80" : "#38bdf8");
    }
  }

  // Item 22: Dribble Combo + Dramatic Ankle-Breaker Slow-Mo Cutscene!
  handleCombo() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    if (this.ball.holder !== hb) {
      this.handleSteal();
      return;
    }
    if (this.comboCooldown > 0) return;
    if ((hb.stamina ?? 100) < 22) {
      this._showCallout("LOW STAMINA", "#fb923c");
      return;
    }
    hb.stamina = Math.max(0, (hb.stamina ?? 100) - 18);
    this.comboCooldown = 1.2;
    if (this.btnCombo) {
      this.btnCombo.classList.add("cooling");
      this.btnCombo.disabled = true;
    }
    const types = ["crossover", "betweenLegs", "behindBack"];
    const labels = ["CROSSOVER!", "BETWEEN THE LEGS!", "BEHIND THE BACK!"];
    const idx = this.comboStep % types.length;
    this.comboStep++;

    hb.triggerCombo(types[idx]);
    this.sound.playComboSwoosh();
    this.sound.playSneakerSqueak(0.95);
    this.arena.spawnCourtDust(hb.pos.x, hb.pos.z, 8);
    this._addHype(11);
    this.speedLineTimer = 0.35;

    // Drive forward toward the hoop and slip past the nearest defender's hip.
    let nearest = null;
    let nearestD = Infinity;
    for (const opp of this.bots) {
      if (opp.team === hb.team) continue;
      const d = Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z);
      if (d < nearestD) { nearestD = d; nearest = opp; }
    }
    const hoopDx = COURT.HOOP_X - hb.pos.x;
    const hoopDz = 0 - hb.pos.z;
    const hoopLen = Math.hypot(hoopDx, hoopDz) || 1;
    const fwdX = hoopDx / hoopLen;
    const fwdZ = hoopDz / hoopLen;
    let sideX = -fwdZ;
    let sideZ = fwdX;
    if (nearest) {
      const relZ = nearest.pos.z - hb.pos.z;
      const relX = nearest.pos.x - hb.pos.x;
      const cross = fwdX * relZ - fwdZ * relX;
      const sign = cross >= 0 ? -1 : 1; // slip to the open hip
      sideX = -fwdZ * sign;
      sideZ = fwdX * sign;
      hb.dribbleHand = sign;
    } else {
      sideX *= hb.dribbleHand;
      sideZ *= hb.dribbleHand;
    }
    const burst = 1.35 * this.activeBuff.speedMult;
    hb.vel.x = (fwdX * 9.2 + sideX * 6.4) * burst;
    hb.vel.z = (fwdZ * 9.2 + sideZ * 6.4) * burst;
    hb.yaw = Math.atan2(hb.vel.x, hb.vel.z);
    // Physically advance past the defender so the combo is a drive, not a standstill.
    const slip = nearest && nearestD < 4.8 ? 1.55 : 1.15;
    hb.pos.x += (fwdX * 1.35 + sideX * 0.85) * slip;
    hb.pos.z += (fwdZ * 1.35 + sideZ * 0.85) * slip;

    // Check nearby defenders -> trigger Item 22 Dramatic Ankle-Breaker Slow-Mo Cutscene!
    let anklesBroken = false;
    let trippedBot = null;
    for (const opp of this.bots) {
      if (opp.team === hb.team) continue;
      const d = Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z);
      if (d < 3.6) {
        opp.triggerSlip(-hb.dribbleHand);
        opp.vel.x += -sideX * 5.2;
        opp.vel.z += -sideZ * 5.2;
        this.arena.spawnCourtDust(opp.pos.x, opp.pos.z, 10);
        this.arena.spawnHitSparks(opp.pos.x, 0.8, opp.pos.z, 0xfacc15, 14);
        this.ball.triggerShockwave(opp.pos, 0xfacc15);
        anklesBroken = true;
        trippedBot = opp;
      }
    }

    if (anklesBroken && trippedBot) {
      this._addHype(20);
      this.sound.playAnkleBreakerBoom();
      this.sound.playCrowdGasp();
      this.camShake = 0.72;
      this.ankleCutsceneTimer = 0.75;
      this.ankleFocusPos.set((hb.pos.x + trippedBot.pos.x) * 0.5, 1.05, (hb.pos.z + trippedBot.pos.z) * 0.5);
      this.targetTimeScale = 0.22;
      this.speedLineTimer = 0.75;
      const abPool = NIM_CONTENT?.ankleBreakerCallouts || ["ANKLE BREAKER!"];
      const abText = abPool[Math.floor(Math.random() * abPool.length)];
      this._showCallout(" " + abText, "#facc15");
    } else {
      this._showCallout(labels[idx], "#a855f7");
    }
  }

  _executeBallPoke(defender, holder) {
    if (holder && ((holder.ghostTimer || 0) > 0 || (holder.shieldTimer || 0) > 0)) return;
    defender.animMode = "steal";
    defender.actionTimer = 0.28;
    defender.stealCooldown = 1.65;
    this.ball.holder = null;
    this.ball.pickupLockout = 0.34;
    const dx = holder.pos.x - defender.pos.x;
    const dz = holder.pos.z - defender.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    this.ball.vel.set((dx / len) * 6.5 + (Math.random() - 0.5) * 2.5, 4.4, (dz / len) * 6.5 + (Math.random() - 0.5) * 2.5);
    holder.stunTimer = 0.38;
    this.sound.playSlap();
    this.arena.spawnHitSparks(this.ball.pos.x, 1.0, this.ball.pos.z, 0xfacc15, 12);
    this._showCallout("STRIPPED! LOOSE BALL!", "#facc15");
  }

  handleSteal() {
    if (this.state !== "playing") return;
    const hb = this.humanBot;
    hb.animMode = "steal";
    hb.actionTimer = 0.28;
    const holder = this.ball.holder;
    const reach = 2.4 + this.activeBuff.stealBonus + (hb.specialTimer > 0 && ["venom_steal", "blink_spin"].includes(hb.special.id) ? 2.4 : 0);
    if (holder && holder.team !== hb.team) {
      const dist = Math.hypot(holder.pos.x - hb.pos.x, holder.pos.z - hb.pos.z);
      if (dist < reach) {
        this._executeBallPoke(hb, holder);
        this._addHype(16);
      } else {
        this.sound.playComboSwoosh();
      }
    }
  }

  // Item 16: Every Power-Up Special displays BOTH Icon/Sign AND Name!
  handleSpecial() {
    if (this.state !== "playing" || this.hype < 100) return;
    const hb = this.humanBot;
    const spec = hb.special;
    this.hype = 0;
    this._updateHypeHud();
    hb.triggerSpecialVisual(5.2);
    this.powerEffectTimer = 5.2;
    this.powerEffectId = spec.id;
    this.powerActivatedCount = (this.powerActivatedCount || 0) + 1;
    if (this.powerFx) this.powerFx.show(spec.id, hb, false);
    this.sound.playSpecialActivate();
    this.camShake = 0.45;
    this.speedLineTimer = 0.85;
    this.ball.triggerShockwave(hb.pos, spec.color || 0xfacc15);
    this.arena.spawnHitSparks(hb.pos.x, 1.2, hb.pos.z, spec.color || 0xfacc15, 18);
    this._showCallout(`${spec.name}!!`, "#facc15");

    const id = spec.id;
    this._activateSignaturePower(id, hb);
    this._startPowerCutscene(spec);
  }

  _activateSignaturePower(id, hb) {
    const fx = Math.sin(hb.yaw);
    const fz = Math.cos(hb.yaw);
    const knock = (radius, force) => {
      for (const opp of this.bots) {
        if (opp === hb) continue;
        const dx = opp.pos.x - hb.pos.x;
        const dz = opp.pos.z - hb.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < radius) {
          opp.vel.x += (dx / d) * force;
          opp.vel.z += (dz / d) * force;
          opp.triggerSlip(1);
          opp.stunTimer = Math.max(opp.stunTimer || 0, 0.7);
        }
      }
    };
    if (id === "super_speed") {
      hb.vel.x += fx * 22;
      hb.vel.z += fz * 22;
      this.dashTimer = 0.9;
      knock(5.2, 15);
    } else if (id === "ground_pound") {
      hb.vy = 10.5;
      hb.onGround = false;
      this.poundPending = true;
    } else if (id === "forward_teleport") {
      this._spawnAfterimage(hb);
      if (this.powerProps && this.powerProps.portal) {
        const portal = this.powerProps.portal.clone(true);
        portal.position.set(hb.pos.x + fx * 7.2, 0, hb.pos.z + fz * 7.2);
        portal.rotation.y = hb.yaw;
        portal.rotation.x = Math.PI / 2;
        portal.scale.setScalar(1.15);
        this.scene.add(portal);
        this.afterimages = this.afterimages || [];
        this.afterimages.push({ mesh: portal, life: 1.1 });
      }
      hb.pos.x = Math.max(-COURT.HALF_W + 1, Math.min(COURT.HALF_W - 1, hb.pos.x + fx * 7.2));
      hb.pos.z = Math.max(-COURT.HALF_D + 1, Math.min(COURT.HALF_D - 1, hb.pos.z + fz * 7.2));
    } else if (id === "ghost") {
      if (this.powerProps && this.powerProps.ghost) {
        const trail = this.powerProps.ghost.clone(true);
        trail.position.set(hb.pos.x - Math.sin(hb.yaw) * 1.2, 0, hb.pos.z - Math.cos(hb.yaw) * 1.2);
        trail.rotation.y = hb.yaw;
        this.scene.add(trail);
        this.afterimages = this.afterimages || [];
        this.afterimages.push({ mesh: trail, life: 1.4 });
      }
      hb.ghostTimer = 5.2;
      this._setGhostVisual(hb, true);
    } else if (id === "super_jump") {
      hb.vy = 15;
      hb.onGround = false;
      this.superJumpTimer = 2.6;
      if (this.ball.holder === hb) this.ball.setFire(2.2);
    } else if (id === "fire_shot") {
      this.ball.setFire(4.5);
      this.fireShotReady = true;
    } else if (id === "time_freeze") {
      for (const opp of this.bots) {
        if (opp.team === hb.team) continue;
        if (Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z) < 8.5) {
          opp.stunTimer = Math.max(opp.stunTimer || 0, 2.8);
          opp.vel.set(0, 0, 0);
        }
      }
    } else if (id === "magnet_ball") {
      const holder = this.ball.holder;
      if (!holder || holder !== hb) {
        if (holder) holder.stunTimer = 0.35;
        this.ball.holder = hb;
        this.ball.isPassInFlight = false;
        this.ball.isShotInFlight = false;
      }
    } else if (id === "clone_decoy") {
      this._spawnDecoy(hb);
    } else if (id === "gravity_pull") {
      for (const opp of this.bots) {
        if (opp.team === hb.team) continue;
        const dx = hb.pos.x - opp.pos.x;
        const dz = hb.pos.z - opp.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 9) {
          opp.vel.x += (dx / d) * 10;
          opp.vel.z += (dz / d) * 10;
        }
      }
      if (!this.ball.holder) {
        this.ball.holder = hb;
        this.ball.isPassInFlight = false;
      }
    } else if (id === "thunder_clap") {
      knock(7.4, 7);
      for (const opp of this.bots) {
        if (opp.team !== hb.team && Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z) < 7.4) {
          opp.stunTimer = Math.max(opp.stunTimer || 0, 1.8);
        }
      }
    } else if (id === "ice_trail") {
      for (const opp of this.bots) {
        if (opp.team !== hb.team && Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z) < 7.5) {
          opp.slipTimer = Math.max(opp.slipTimer || 0, 2.4);
          opp.vel.multiplyScalar(0.3);
        }
      }
    } else if (id === "orbit_shield") {
      hb.shieldTimer = 5.2;
      knock(3.6, 8);
    } else if (id === "rocket_pass") {
      if (this.ball.holder === hb) {
        const target = this.getPassTarget();
        if (target && target.team === hb.team && target !== hb) {
          this.ball.launchPass(hb, target);
          this._setHumanBot(target);
        }
      }
    } else if (id === "mirror_step") {
      this._spawnAfterimage(hb);
      hb.pos.x += -fz * 4.2;
      hb.pos.z += fx * 4.2;
      const holder = this.ball.holder;
      if (holder && holder.team !== hb.team && Math.hypot(holder.pos.x - hb.pos.x, holder.pos.z - hb.pos.z) < 3.4) {
        this.ball.holder = hb;
      }
    }
  }

  _startPowerCutscene(spec) {
    this.powerCineTimer = 1.55;
    if (this.humanBot && this.camera) {
      const hb = this.humanBot;
      this.camera.position.set(
        THREE.MathUtils.clamp(hb.pos.x, -12, 12),
        Math.max(9.2, hb.y + 8.4),
        THREE.MathUtils.clamp(hb.pos.z + 5.4, -4, 6.2)
      );
    }
    this.powerCineName = spec.name || "POWER";
    this.targetTimeScale = 0.32;
    const el = document.getElementById("bb-power-cine");
    if (el) {
      el.classList.remove("hidden");
      const title = el.querySelector(".bb-power-cine-name");
      if (title) title.textContent = spec.name || "POWER";
      let sub = el.querySelector(".bb-power-cine-line");
      if (!sub) {
        sub = document.createElement("div");
        sub.className = "bb-power-cine-line";
        el.appendChild(sub);
      }
      const nimLine = NIM_CONTENT && NIM_CONTENT.powerCutscenes && NIM_CONTENT.powerCutscenes[spec.id];
      sub.textContent = nimLine && nimLine.announcer ? nimLine.announcer : "";
    }
    this.powerCutsceneCount = (this.powerCutsceneCount || 0) + 1;
  }

  _tickPowerCutscene(realDt) {
    if (!(this.powerCineTimer > 0)) return;
    this.powerCineTimer = Math.max(0, this.powerCineTimer - realDt);
    if (this.powerCineTimer <= 0) {
      this.targetTimeScale = 1;
      const el = document.getElementById("bb-power-cine");
      if (el) el.classList.add("hidden");
    }
  }

  _cloneBotVisual(hb, color, opacity) {
    const src = hb.model || hb.group;
    const clone = src.clone(true);
    clone.traverse((o) => {
      if (!o.isMesh) return;
      o.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      if (o.name && /outline/i.test(o.name)) o.visible = false;
    });
    clone.position.set(0, 0, 0);
    const wrap = new THREE.Group();
    wrap.add(clone);
    wrap.rotation.y = hb.group.rotation.y;
    return wrap;
  }


  _loadPowerProps(loader) {
    this.powerProps = {};
    const load = (file, key) => loader.load("assets/" + file, (gltf) => {
      this.powerProps[key] = gltf.scene;
      if (key === "rig" && this.scene) {
        [[-26, -20], [26, -20], [-26, 18], [26, 18]].forEach(([x, z], i) => {
          const rig = gltf.scene.clone(true);
          rig.position.set(x, 0, z);
          rig.rotation.y = Math.atan2(-x, -z);
          rig.name = "stadiumLightRig" + i;
          this.scene.add(rig);
        });
      }
    });
    load("court_crack.glb", "crack");
    load("shockwave_ring.glb", "ring");
    load("teleport_portal.glb", "portal");
    load("ghost_trail.glb", "ghost");
    load("stadium_light_rig.glb", "rig");
  }

  _spawnAfterimage(hb) {
    const ghost = this.powerProps && this.powerProps.ghost && hb.special && hb.special.id === "ghost"
      ? this.powerProps.ghost.clone(true)
      : this._cloneBotVisual(hb, 0xc4b5fd, 0.45);
    ghost.position.set(hb.pos.x, 0, hb.pos.z);
    ghost.rotation.y = hb.group.rotation.y;
    this.scene.add(ghost);
    this.afterimages = this.afterimages || [];
    this.afterimages.push({ mesh: ghost, life: 0.9 });
  }

  _spawnDecoy(hb) {
    if (this.decoy && this.decoy.mesh) this.scene.remove(this.decoy.mesh);
    const decoy = this._cloneBotVisual(hb, hb.scarfHex || 0x10b981, 0.62);
    decoy.position.set(hb.pos.x + 2.4, 0, hb.pos.z - 1.6);
    this.scene.add(decoy);
    this.decoy = { mesh: decoy, life: 4.5 };
  }

  _setGhostVisual(hb, on) {
    if (!hb || !hb.model) return;
    hb.model.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        m.transparent = true;
        m.opacity = on ? 0.38 : 1;
        m.depthWrite = !on;
      });
    });
  }

  _spawnGroundCrack(x, z) {
    let crack;
    if (this.powerProps && this.powerProps.crack) {
      crack = this.powerProps.crack.clone(true);
      crack.position.set(x, 0.02, z);
    } else {
      crack = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 2.8, 16),
        new THREE.MeshBasicMaterial({ color: 0x1c1917, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
      );
      crack.rotation.x = -Math.PI / 2;
      crack.position.set(x, 0.03, z);
    }
    this.scene.add(crack);
    let wave;
    if (this.powerProps && this.powerProps.ring) {
      wave = this.powerProps.ring.clone(true);
      wave.position.set(x, 0.08, z);
    } else {
      wave = new THREE.Mesh(
        new THREE.RingGeometry(0.7, 1.05, 32),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(x, 0.05, z);
    }
    this.scene.add(wave);
    this.groundFx = this.groundFx || [];
    this.groundFx.push({ crack, wave, life: 2.4 });
  }


  _tickAbilityFx(dt) {
    const hb = this.humanBot;
    this._tickPowerCutscene(dt);
    if (this.dashTimer > 0 && hb) {
      this.dashTimer -= dt;
      for (const opp of this.bots) {
        if (opp === hb) continue;
        const d = Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z);
        if (d < 2.3) {
          const dx = opp.pos.x - hb.pos.x;
          const dz = opp.pos.z - hb.pos.z;
          const len = Math.hypot(dx, dz) || 1;
          opp.vel.x += (dx / len) * 16;
          opp.vel.z += (dz / len) * 16;
          opp.triggerSlip(1);
        }
      }
    }
    if (this.poundPending && hb && hb.onGround && hb.vy <= 0) {
      this.poundPending = false;
      this._spawnGroundCrack(hb.pos.x, hb.pos.z);
      this.camShake = 0.7;
      for (const opp of this.bots) {
        if (opp === hb) continue;
        const dx = opp.pos.x - hb.pos.x;
        const dz = opp.pos.z - hb.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 8.5) {
          opp.vel.x += (dx / d) * 16;
          opp.vel.z += (dz / d) * 16;
          opp.vy = 5.5;
          opp.onGround = false;
          opp.triggerSlip(1);
        }
      }
    }
    if (hb && hb.ghostTimer > 0) {
      hb.ghostTimer -= dt;
      if (hb.ghostTimer <= 0) this._setGhostVisual(hb, false);
    }
    if (this.afterimages) {
      for (const a of this.afterimages) {
        a.life -= dt;
        a.mesh.traverse((o) => {
          if (!o.material) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { m.transparent = true; m.opacity = Math.max(0, Math.min(1, a.life * 0.5)); });
        });
        if (a.life <= 0) this.scene.remove(a.mesh);
      }
      this.afterimages = this.afterimages.filter((a) => a.life > 0);
    }
    if (this.decoy) {
      this.decoy.life -= dt;
      this.decoy.mesh.rotation.y += dt * 2;
      if (this.decoy.life <= 0) {
        this.scene.remove(this.decoy.mesh);
        this.decoy = null;
      } else {
        for (const opp of this.bots) {
          if (opp.team === (hb && hb.team)) continue;
          const dx = this.decoy.mesh.position.x - opp.pos.x;
          const dz = this.decoy.mesh.position.z - opp.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 10) {
            opp.vel.x += (dx / d) * 6 * dt * 4;
            opp.vel.z += (dz / d) * 6 * dt * 4;
          }
        }
      }
    }
    if (this.groundFx) {
      for (const g of this.groundFx) {
        g.life -= dt;
        const s = 1 + (2.4 - g.life) * 2.4;
        g.wave.scale.setScalar(Math.min(s, 3.2));
        const fade = (obj, op) => obj.traverse((o) => {
          if (o.material) {
            o.material.transparent = true;
            o.material.opacity = op;
          }
        });
        fade(g.wave, Math.max(0, g.life * 0.4));
        fade(g.crack, Math.max(0, Math.min(0.88, g.life * 0.5)));
        if (g.life <= 0) {
          this.scene.remove(g.crack);
          this.scene.remove(g.wave);
        }
      }
      this.groundFx = this.groundFx.filter((g) => g.life > 0);
    }
    if (this.powerEffectTimer > 0 && hb && this.powerEffectId === "super_jump" && this.ball.holder === hb) {
      const hoopX = hb.team === "blue" ? COURT.HOOP_X : -COURT.HOOP_X;
      if (Math.hypot(hoopX - hb.pos.x, hb.pos.z) < 9.5 && hb.y > 1.2 && !this.charge.active) {
        // keep leap available; dunk range handled elsewhere
      }
    }
  }

  _layoutPortraitNameTags() {
    if (!this._tagLayer) {
      const layer = document.createElement("div");
      layer.id = "bb-portrait-tags";
      layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;";
      document.body.appendChild(layer);
      this._tagLayer = layer;
      this._tagEls = new Map();
    }
    const show = (this.state === "intro_cutscene" || this.state === "playing" || this.state === "scored") && !(this.powerCineTimer > 0);
    this._tagLayer.style.display = show ? "block" : "none";
    if (!show) return;
    const rect = this.canvas.getBoundingClientRect();
    const items = [];
    for (const b of this.bots) {
      if (b.nameTagSprite) b.nameTagSprite.visible = false;
      const wp = new THREE.Vector3();
      b.group.updateMatrixWorld(true);
      if (b.nameTagSprite) b.nameTagSprite.getWorldPosition(wp);
      else wp.set(b.pos.x, 3.05, b.pos.z);
      const ndc = wp.project(this.camera);
      let el = this._tagEls.get(b.id);
      if (!el) {
        el = document.createElement("div");
        el.style.cssText = "position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font:800 11px system-ui,sans-serif;padding:2px 7px;border-radius:999px;border:2px solid #060911;line-height:1.2;";
        this._tagLayer.appendChild(el);
        this._tagEls.set(b.id, el);
      }
      const human = !!b.isHuman;
      el.textContent = b.name;
      el.style.background = human ? "#facc15" : (b.team === "blue" ? "#0284c7" : "#ea580c");
      el.style.color = human ? "#090d16" : "#ffffff";
      el.style.display = ndc.z > 1 ? "none" : "block";
      const w = el.offsetWidth || 70;
      const h = el.offsetHeight || 16;
      let x = rect.left + (ndc.x * 0.5 + 0.5) * rect.width;
      let y = rect.top + (-ndc.y * 0.5 + 0.5) * rect.height;
      x = Math.max(rect.left + w / 2 + 4, Math.min(rect.right - w / 2 - 4, x));
      y = Math.max(rect.top + h / 2 + 46, Math.min(rect.bottom - h / 2 - 4, y));
      items.push({ el, x, y, w, h });
    }
    items.sort((a, b) => a.y - b.y);
    const placed = [];
    for (const it of items) {
      for (let k = 0; k < 8; k++) {
        let hit = false;
        for (const p of placed) {
          if (Math.abs(it.x - p.x) < (it.w + p.w) / 2 + 3 && Math.abs(it.y - p.y) < (it.h + p.h) / 2 + 2) {
            it.y = p.y + (it.h + p.h) / 2 + 3;
            hit = true;
          }
        }
        if (!hit) break;
      }
      it.y = Math.min(rect.bottom - it.h / 2 - 4, it.y);
      placed.push(it);
      it.el.style.left = it.x + "px";
      it.el.style.top = it.y + "px";
    }
  }

  _layoutNameTags() {
    if (!this.camera || !this.bots) return;
    const portrait = window.innerHeight > window.innerWidth * 1.05;
    if (portrait) {
      this._layoutPortraitNameTags();
      return;
    }
    if (this._tagLayer) this._tagLayer.style.display = "none";
    const cineTags = this.powerCineTimer > 0;
    for (const b of this.bots) {
      if (b.nameTagSprite && b.hudVisible !== false) b.nameTagSprite.visible = !cineTags;
    }
    if (cineTags) return;
    const placed = [];
    const tags = [];
    const vFov = (this.camera.fov * Math.PI) / 180;
    const aspect = this.camera.aspect || 1;
    for (const b of this.bots) {
      const spr = b.nameTagSprite;
      if (!spr || !spr.visible) continue;
      spr.scale.set(portrait ? 0.95 : 2.15, portrait ? 0.28 : 0.58, 1);
      spr.position.set(0, 3.05, 0);
      b.group.updateMatrixWorld(true);
      const wp = new THREE.Vector3();
      spr.getWorldPosition(wp);
      const dist = Math.max(0.5, wp.distanceTo(this.camera.position));
      const worldH = 2 * dist * Math.tan(vFov / 2);
      const worldW = worldH * aspect;
      this.camera.updateMatrixWorld(true);
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
      const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
      const ndc0 = wp.clone().project(this.camera);
      const ndcR = wp.clone().addScaledVector(right, spr.scale.x / 2).project(this.camera);
      const ndcU = wp.clone().addScaledVector(up, spr.scale.y / 2).project(this.camera);
      let halfW = Math.max(0.02, Math.abs(ndcR.x - ndc0.x)) * (portrait ? 1.45 : 1.1);
      let halfH = Math.max(0.01, Math.abs(ndcU.y - ndc0.y)) * 1.15;
      if (portrait && halfW > 0.30) {
        const k = 0.30 / halfW;
        spr.scale.x *= k;
        spr.scale.y *= k;
        halfW *= k;
        halfH *= k;
      }
      const ndc = wp.clone().project(this.camera);
      tags.push({ spr, bot: b, ndc, halfW, halfH });
    }
    tags.sort((a, b) => b.ndc.y - a.ndc.y);
    for (const tag of tags) {
      const pad = 0.03;
      const minX = -1 + tag.halfW + pad;
      const maxX = 1 - tag.halfW - pad;
      let x = Math.max(minX, Math.min(maxX, tag.ndc.x));
      let y = Math.max(-0.9 + tag.halfH, Math.min(0.72, tag.ndc.y));
      for (let iter = 0; iter < 8; iter++) {
        let moved = false;
        for (const p of placed) {
          if (Math.abs(x - p.x) < tag.halfW + p.halfW + 0.02 && Math.abs(y - p.y) < tag.halfH + p.halfH + 0.012) {
            y -= tag.halfH + p.halfH + 0.02;
            moved = true;
          }
        }
        if (!moved) break;
      }
      y = Math.max(-0.92, y);
      placed.push({ x, y, halfW: tag.halfW, halfH: tag.halfH });
      if (Math.abs(x - tag.ndc.x) > 0.001 || Math.abs(y - tag.ndc.y) > 0.001) {
        const target = new THREE.Vector3(x, y, tag.ndc.z);
        target.unproject(this.camera);
        const local = tag.bot.group.worldToLocal(target.clone());
        tag.spr.position.copy(local);
      }
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const realDt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;

    this.timeScale += (this.targetTimeScale - this.timeScale) * Math.min(1, realDt * 12);
    const dt = realDt * this.timeScale;

    if (this.calloutTimer > 0) {
      this.calloutTimer -= realDt;
      if (this.calloutTimer <= 0) this.elCallout.classList.remove("show");
    }

    if (this.speedLineTimer > 0) {
      this.speedLineTimer = Math.max(0, this.speedLineTimer - realDt);
      this.elSpeedLines.classList.add("active");
    } else {
      this.elSpeedLines.classList.remove("active");
    }

    if (this.comboCooldown > 0) {
      this.comboCooldown = Math.max(0, this.comboCooldown - realDt);
      if (this.btnCombo) {
        const cooling = this.comboCooldown > 0;
        this.btnCombo.classList.toggle("cooling", cooling);
        this.btnCombo.disabled = cooling;
        this.btnCombo.style.setProperty("--cool", String(Math.max(0, this.comboCooldown / 1.2)));
      }
    }

    if (this.ankleCutsceneTimer > 0) {
      this.ankleCutsceneTimer = Math.max(0, this.ankleCutsceneTimer - realDt);
      if (this.ankleCutsceneTimer <= 0 && !this.charge.active && this.shotCamTimer <= 0) {
        this.targetTimeScale = 1.0;
      }
    }

    if (this.shotCamTimer > 0) {
      this.shotCamTimer = Math.max(0, this.shotCamTimer - realDt);
      if (this.shotCamTimer <= 0 || (!this.ball.isShotInFlight && !this.ball.wasDunkFlight)) {
        this.shotCamTimer = 0;
        if (!this.charge.active && this.ankleCutsceneTimer <= 0) this.targetTimeScale = 1.0;
        if (this.arena.getCrowdState() === "gasp") this.arena.setCrowdState("idle");
      }
    }

    document.body.classList.toggle("bb-playing", this.state === "playing" || this.state === "scored");
    if (this.state === "menu" || this.state === "charselect") {
      this._updateMenu(realDt);
    } else if (this.state === "intro_cutscene") {
      this._updateIntroCutscene(realDt);
    } else if (this.state === "playing") {
      this._updatePlaying(dt, realDt);
    } else if (this.state === "scored") {
      this._updateScored(dt, realDt);
    } else if (this.state === "win_cutscene") {
      this._updateWinCutscene(realDt);
    }

    if (this.powerFx && this.state !== "charselect") this.powerFx.update(realDt);
    this.arena.update(realDt);
    if (this.gfx) this.gfx.update(realDt);
    this._layoutNameTags();
    if (this.scene) {
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      this.scene.traverse((o) => {
        if (o.name === "backRibbon" || o.name === "sideRibbon") o.visible = !portrait;
      });
    }
    if (this._resizeRenderer) {
      const rr = this.canvas.getBoundingClientRect();
      if (Math.abs(rr.width - (this._lastCanvasW || 0)) > 1 || Math.abs(rr.height - (this._lastCanvasH || 0)) > 1) {
        this._lastCanvasW = rr.width; this._lastCanvasH = rr.height;
        this._resizeRenderer();
      }
    }
        if (!this.composer && !this._composerFailed) {
          try {
            const sz = this.renderer.getSize(new THREE.Vector2());
            this.composer = createGraphicsPipeline(this.renderer, this.scene, this.camera, (this.gfx && this.gfx.tier) || "high");
          } catch (e) {
            this._composerFailed = true;
            this.composer = null;
          }
        }
        if (this.composer) this.composer.render();
        else this.renderer.render(this.scene, this.camera);
  }

  // Item 14: Fixed Menu Spinning-Ball Pose — right arm cleanly extended OUT to the side/front,
  // spinning the 3D basketball cleanly on the hand/nub, NEVER overlapping the head!
  _updateMenu(dt) {
    this.menuTime += dt;
    this.heroBot.yaw = 0.22 + Math.sin(this.menuTime * 0.7) * 0.16;
    if (this.state === "charselect") {
      const cfg = this._getSelectedPlayerConfig();
      const key = (cfg && cfg.key) || "blue_bolt";
      if (this.previewSpin > 0) {
        this.previewSpin = Math.max(0, this.previewSpin - dt * 3.6);
        this.heroBot.yaw += Math.sin(this.previewSpin * Math.PI) * 0.42;
      }
      this.heroBot.posePersonality(this.menuTime, key);
      if (this.powerFx && !this.powerFx.active) this._showPreviewPower();
      if (this.powerFx) this.powerFx.update(dt);
    } else {
      this.heroBot.poseMenuSpin(this.menuTime);
      if (this.powerFx && this.powerFx.preview) this.powerFx.hide();
    }

    const hand = this.heroBot.getRightHandWorldPos();
    // Place ball cleanly ON TOP/OUTSIDE of the outstretched white orb hand — far clear of the head!
    this.ball.pos.set(hand.x + 0.10, hand.y + 0.21, hand.z + 0.04);
    this.ball.group.position.copy(this.ball.pos);
    this.ball.mesh.rotation.y += dt * 11.5;
    this.ball.mesh.rotation.x = 0.22;
    this.ball._updateShadowTrailAndFire(dt);

    if (this.state === "charselect") {
      const portraitCs = window.innerHeight > window.innerWidth * 1.05;
      if (portraitCs) {
        // Bot centered horizontally, sitting in the top ~45% of the screen above the bottom sheet.
        this.camera.position.lerp(new THREE.Vector3(0, 2.3, 7.6), Math.min(1, dt * 6));
        this.camLookAt.lerp(new THREE.Vector3(0, -0.55, 0), Math.min(1, dt * 6));
      } else {
        this.camera.position.lerp(new THREE.Vector3(1.35, 2.15, 6.4), Math.min(1, dt * 6));
        this.camLookAt.lerp(new THREE.Vector3(0.85, 1.55, 0), Math.min(1, dt * 6));
      }
    } else {
      this.camera.position.lerp(new THREE.Vector3(0.35, 1.55, 4.6), Math.min(1, dt * 6));
      this.camLookAt.lerp(new THREE.Vector3(0.2, 1.28, 0), Math.min(1, dt * 6));
    }
    this.camera.lookAt(this.camLookAt);
  }

  _updateScored(dt, realDt) {
    this.scoredPauseTimer -= realDt;
    this.ball.update(dt, null);
    for (const b of this.bots) b.updateAnimation(dt, false, false, false);
    this._syncOverlayActionLabels();
    this._updateGameplayCamera(realDt);
    if (this.scoredPauseTimer <= 0) {
      this.state = "playing";
      this._resetCourtPositions(this.nextInboundTeam);
      this._updateScoreHud();
    }
  }

  // Item 6: Win Celebration Cutscene ("WE WON!!" + jumping cheering stickmen + confetti!)
  _updateWinCutscene(realDt) {
    this.winCutsceneTimer -= realDt;
    const angle = this.winCutsceneTimer * 0.6;
    this.camera.position.lerp(new THREE.Vector3(Math.sin(angle) * 7.2, 3.1, 7.6), Math.min(1, realDt * 4));
    this.camLookAt.lerp(new THREE.Vector3(0, 1.35, 0), Math.min(1, realDt * 5));
    this.camera.lookAt(this.camLookAt);

    for (const b of this.bots) {
      b.updateAnimation(realDt, false, false, false);
    }

    if (this.winCutsceneTimer <= 0) {
      this.elWinCutscene.classList.add("hidden");
      this._finishMatch();
    }
  }

  _tickStaminaAndPower(dt) {
    const hb = this.humanBot;
    if (hb) {
      if (this.humanSprinting) hb.stamina = Math.max(0, (hb.stamina ?? 100) - 70 * dt);
      else hb.stamina = Math.min(100, (hb.stamina ?? 100) + 40 * dt);
      this.humanSprinting = false;
    }
    for (const b of this.bots || []) {
      if (b === hb) continue;
      const spd = Math.hypot(b.vel.x, b.vel.z);
      if (spd > 7.6) b.stamina = Math.max(0, (b.stamina ?? 100) - 18 * dt);
      else b.stamina = Math.min(100, (b.stamina ?? 100) + 12 * dt);
      if ((b.stamina ?? 100) < 22 && spd > 6.2) b.vel.multiplyScalar(0.92);
    }
    if (this.state === "playing") {
      this._addHype(11 * dt);
    }
    if (this.powerEffectTimer > 0) {
      this.powerEffectTimer = Math.max(0, this.powerEffectTimer - dt);
      this._applyPowerDuration(dt);
      if (this.powerEffectTimer <= 0) {
        this.powerEffectId = "";
        if (this.powerFx && !this.powerFx.preview) this.powerFx.hide();
      }
    }
    this._updateStaminaHud();
    this._updatePowerButtonCharge();
  }

  _applyPowerDuration(dt) {
    const hb = this.humanBot;
    if (!hb) return;
    const id = this.powerEffectId;
    if (["venom_steal", "blink_spin", "shockwave_slam"].includes(id)) {
      const holder = this.ball.holder;
      if (holder && holder.team !== hb.team) {
        const d = Math.hypot(holder.pos.x - hb.pos.x, holder.pos.z - hb.pos.z);
        if (d < 4.6) {
          holder.stunTimer = 0.4;
          this.ball.holder = hb;
          this.ball.isPassInFlight = false;
        }
      }
    }
    if (["gravity_well", "shockwave_slam", "inferno_cross", "starburst_fade"].includes(id)) {
      for (const opp of this.bots) {
        if (opp.team === hb.team) continue;
        const d = Math.hypot(opp.pos.x - hb.pos.x, opp.pos.z - hb.pos.z);
        if (d < 6.2) {
          opp.vel.multiplyScalar(id === "gravity_well" ? 0.72 : 0.84);
          if (id === "gravity_well") opp.stunTimer = Math.max(opp.stunTimer || 0, 0.12);
        }
      }
    }
    if (["meteor_dunk", "lightning_dash"].includes(id) && this.ball.holder === hb) {
      hb.vel.x += Math.sin(hb.yaw) * 2.2 * dt * 8;
      hb.vel.z += Math.cos(hb.yaw) * 2.2 * dt * 8;
    }
  }

  _updateStaminaHud() {
    const fill = document.getElementById("bb-stamina-fill");
    const lbl = document.getElementById("bb-stamina-lbl");
    if (!fill || !this.humanBot) return;
    const pct = Math.round(this.humanBot.stamina ?? 100);
    fill.style.width = pct + "%";
    fill.classList.toggle("low", pct < 28);
    if (lbl) lbl.textContent = pct + "%";
  }

  _updatePowerButtonCharge() {
    if (!this.btnSpecial) return;
    let bar = this.btnSpecial.querySelector(".bb-power-charge");
    if (!bar) {
      bar = document.createElement("span");
      bar.className = "bb-power-charge";
      bar.innerHTML = "<i></i>";
      this.btnSpecial.appendChild(bar);
    }
    const i = bar.querySelector("i");
    if (i) i.style.width = Math.round(this.hype) + "%";
    this.btnSpecial.style.setProperty("--power-pct", String(Math.round(this.hype)));
  }

  _updatePlaying(dt, realDt) {
    this._tickStaminaAndPower(realDt);
    this._tickAbilityFx(realDt);
    this.gameClock = Math.max(0, this.gameClock - realDt);
    this.shotClock = Math.max(0, this.shotClock - dt);
    this.ai.updateGlobal(dt);

    if (this.gameClock <= 0) {
      this.sound.playBuzzer();
      this._startWinCutscene(this.score.blue >= this.score.orange ? "blue" : "orange");
      return;
    }

    if (this.shotClock <= 0) {
      this.sound.playWhistle();
      this._showCallout("SHOT CLOCK VIOLATION!", "#f97316");
      const next = this.ball.holder && this.ball.holder.team === "blue" ? "orange" : "blue";
      this._resetCourtPositions(next);
    }

    // Slow-mo charge progression
    if (this.charge.active) {
      this.charge.timeLeft -= realDt;
      this.charge.value = Math.min(1, this.charge.value + realDt * 0.92);

      const timerFrac = Math.max(0, this.charge.timeLeft / CHARGE_TIME_LIMIT);
      this.elTimerArc.style.strokeDashoffset = String(314.16 * (1 - timerFrac));
      this.elChargeArc.style.strokeDashoffset = String(263.89 * (1 - this.charge.value));
      const inGreen = this.charge.value >= 0.56 && this.charge.value <= 0.86;
      this.elChargeArc.style.stroke = inGreen ? "#4ade80" : (this.charge.value > 0.86 ? "#f97316" : "#38bdf8");

      if (this.charge.isDunk) {
        this.charge.dunkElapsed += realDt;
        const p = Math.min(1, this.charge.dunkElapsed / 0.85);
        const targetX = COURT.HOOP_X - 0.55;
        this.humanBot.pos.x = THREE.MathUtils.lerp(this.charge.dunkStartPos.x, targetX, p);
        this.humanBot.pos.z = THREE.MathUtils.lerp(this.charge.dunkStartPos.z, 0, p);
        this.humanBot.y = Math.sin(p * Math.PI) * 1.95;
        this.humanBot.yaw = Math.atan2(COURT.HOOP_X - this.humanBot.pos.x, 0 - this.humanBot.pos.z);
        if (p >= 0.96) this._releaseCharge();
      }

      if (this.charge.timeLeft <= 0 && this.charge.active) this._releaseCharge();
    }

    this._updateHumanMovement(dt);

    const aiCtx = {
      bots: this.bots,
      ball: this.ball,
      onAIShoot: (bot) => {
        bot.animMode = "shoot";
        bot.actionTimer = 0.35;
        bot.vy = 5.8;
        bot.onGround = false;
        const rimSide = bot.team === "blue" ? "right" : "left";
        const q = 0.55 + Math.random() * 0.4;
        this.ball.launchShot(bot, rimSide, q, q > 0.85);
      },
      onAIPass: (fromBot, toBot) => {
        if (!toBot || toBot.team !== fromBot.team || toBot === fromBot) return;
        fromBot.animMode = "pass";
        fromBot.actionTimer = 0.25;
        this.ball.launchPass(fromBot, toBot);
      },
      onAIDunk: (bot) => {
        const rimSide = bot.team === "blue" ? "right" : "left";
        bot.y = 1.5;
        bot.vy = -1.5;
        bot.onGround = false;
        this.ball.slamDunk(bot, rimSide, true);
        this.camShake = 0.48;
      },
      onAIBlock: (bot) => {
        bot.vy = 7.4;
        bot.onGround = false;
        bot.animMode = "block";
        bot.actionTimer = 0.38;
      },
      onAIStealAttempt: (defender, holder) => {
        this._executeBallPoke(defender, holder);
      },
    };
    for (const b of this.bots) {
      if (!b.isHuman) this.ai.updateBot(b, dt, aiCtx);
    }

    this._integrateBots(dt);

    // Update live green PASS TARGET indicator on exact aimed teammate!
    if (this.ball.holder === this.humanBot && !this.charge.active) {
      this.currentPassTarget = this.getPassTarget();
    } else {
      this.currentPassTarget = null;
    }
    for (const b of this.bots) {
      b.setPassTarget(b === this.currentPassTarget);
    }

    // Update ball holder / dribbling + Item 21 Crisp Dribble Bounce SFX Synced to Exact Bounce!
    if (this.ball.holder) {
      const h = this.ball.holder;
      const isHumanCharging = this.charge.active && h === this.humanBot;
      const hand = h.dribbleHand >= 0 ? h.getRightHandWorldPos() : h.getLeftHandWorldPos();

      if (isHumanCharging) {
        this.ball.pos.set(hand.x, hand.y + 0.1, hand.z);
        this.ball.angVel.set(4, 14, 2);
      } else {
        const sinD = Math.sin(h.dribblePhase);
        const bounce = Math.abs(sinD);
        // Trigger crisp hardwood bounce SFX right when sinD crosses zero (floor impact!)
        if (h === this.humanBot && Math.sign(sinD) !== 0 && Math.sign(sinD) !== this.lastDribbleSign) {
          this.lastDribbleSign = Math.sign(sinD);
          this.sound.playBounce(0.8);
          this.ball.squash = 0.52;
          this.dribbleBounceCount++;
        }
        const fwdX = Math.sin(h.yaw) * 0.34;
        const fwdZ = Math.cos(h.yaw) * 0.34;
        const sideX = Math.cos(h.yaw) * 0.24 * h.dribbleHand;
        const sideZ = -Math.sin(h.yaw) * 0.24 * h.dribbleHand;
        this.ball.pos.set(
          h.pos.x + fwdX + sideX,
          0.16 + bounce * 0.88 + h.y,
          h.pos.z + fwdZ + sideZ
        );
        this.ball.angVel.set(0, 10, 0);
      }
    }

    this.ball.update(dt, (scoringTeam, pts, hoopSide, isFireDunk) => {
      this._onScore(scoringTeam, pts, hoopSide, isFireDunk);
    });

    // Pickup / catch / block checks when ball is free
    if (!this.ball.holder && this.ball.pickupLockout <= 0) {
      for (const b of this.bots) {
        if (b.stunTimer > 0 || b.slipTimer > 0) continue;
        if (this.ball.isPassInFlight && b === this.ball.lastShooter) continue;
        // A pass in flight can only be caught by its intended teammate.
        if (this.ball.isPassInFlight && this.ball.passTarget && b !== this.ball.passTarget) continue;
        const dx = this.ball.pos.x - b.pos.x;
        const dz = this.ball.pos.z - b.pos.z;
        const horiz = Math.hypot(dx, dz);
        const dy = Math.abs(this.ball.pos.y - (b.y + 1.15));

        if (this.ball.isShotInFlight && !b.onGround && b.team !== this.ball.shotTeam && horiz < 1.1 && dy < 1.1) {
          this.ball.vel.x = -this.ball.vel.x * 0.65;
          this.ball.vel.y = 3.8;
          this.ball.isShotInFlight = false;
          this.sound.playBlockSwat();
          this.arena.spawnHitSparks(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z, 0xfacc15, 10);
          this._showCallout(" BLOCKED!!", "#facc15");
          break;
        }

        const catchR = (this.ball.isPassInFlight && b === this.ball.passTarget) ? 1.85 : 1.15;
        if (horiz < catchR && dy < 1.6 && (!this.ball.isShotInFlight || this.ball.pos.y < 2.25)) {
          const prevTeam = this.ball.shotTeam;
          this.ball.holder = b;
          this.ball.isPassInFlight = false;
          this.ball.isShotInFlight = false;
          this.ball.wasDunkFlight = false;
          this.ball.passTarget = null;
          if (b.team !== prevTeam) this.shotClock = SHOT_CLOCK_MAX;
          if (b.team === "blue") this._setHumanBot(b);
          this.sound.playBounce(0.45);
          break;
        }
      }
    }

    for (const b of this.bots) {
      const hasBall = this.ball.holder === b;
      const isCharging = this.charge.active && b === this.humanBot && !this.charge.isDunk;
      const isDunking = this.charge.active && b === this.humanBot && this.charge.isDunk;
      const dunkP = isDunking ? Math.min(1, this.charge.dunkElapsed / 0.85) : 0;
      b.updateAnimation(dt, hasBall, isCharging, isDunking, dunkP);
    }

    this._updateScoreHud(false);
    this._updateGameplayCamera(realDt);
  }

  // Item 10: Faster, snappier human movement with ground-traction pivots & turbo speed-lines!
  _updateHumanMovement(dt) {
    const hb = this.humanBot;
    if (!hb || (this.charge.active && this.charge.isDunk)) return;
    if (hb.stunTimer > 0 || hb.slipTimer > 0) {
      hb.vel.multiplyScalar(0.84);
      return;
    }

    let ix = this.padDir.x;
    let iz = this.padDir.z;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;

    hb.isDefending = Boolean(this.ball.holder && this.ball.holder.team !== hb.team);

    const mag = Math.hypot(ix, iz);
    if (mag > 0.08) {
      const scale = mag > 1 ? 1 / mag : 1;
      ix *= scale;
      iz *= scale;
      const wantsSprint = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.padButtons.sprint;
      const stamina = hb.stamina ?? 100;
      const sprinting = wantsSprint && stamina > 4;
      this.humanSprinting = sprinting;
      const statBoost = ((hb.stats?.speed || 88) - 85) * 0.055;
      const powerSpeed = this.powerEffectTimer > 0 && ["super_speed", "lightning_dash"].includes(this.powerEffectId) ? 5.2 : 0;
      const specialBoost = (hb.specialTimer > 0 ? 2.1 : 0) + powerSpeed;
      const sprintSpeed = stamina < 28 ? 9.6 : 11.8;
      const speed = ((sprinting ? sprintSpeed : 8.8) + statBoost + specialBoost) * this.activeBuff.speedMult;

      if (sprinting && Math.hypot(hb.vel.x, hb.vel.z) > 9.5) {
        this.speedLineTimer = Math.max(this.speedLineTimer, 0.08);
      }

      const desiredVx = ix * speed;
      const desiredVz = iz * speed;

      const curSpd = Math.hypot(hb.vel.x, hb.vel.z);
      if (curSpd > 3.6 && hb.pivotTimer <= 0) {
        const dot = (hb.vel.x * ix + hb.vel.z * iz) / curSpd;
        if (dot < -0.25) {
          const cross = hb.vel.x * iz - hb.vel.z * ix;
          hb.triggerPivot(cross >= 0 ? 1 : -1);
          this.sound.playSneakerSqueak(0.85);
          this.arena.spawnCourtDust(hb.pos.x, hb.pos.z, 6);
          hb.vel.multiplyScalar(0.86);
        }
      }

      const traction = Math.min(1, dt * 16.5);
      hb.vel.x += (desiredVx - hb.vel.x) * traction;
      hb.vel.z += (desiredVz - hb.vel.z) * traction;
      hb.yaw = Math.atan2(ix, iz);
    } else {
      hb.vel.multiplyScalar(Math.max(0, 1 - dt * 16));
      if (hb.isDefending && this.ball.holder) {
        hb.yaw = Math.atan2(this.ball.holder.pos.x - hb.pos.x, this.ball.holder.pos.z - hb.pos.z);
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
      b.pos.x = Math.max(-COURT.HALF_W + 0.7, Math.min(COURT.HALF_W - 0.7, b.pos.x));
      b.pos.z = Math.max(-COURT.HALF_D + 0.7, Math.min(COURT.HALF_D - 0.7, b.pos.z));
    }

    // Hard anti-stacking separation so bots NEVER walk inside each other
    for (let i = 0; i < this.bots.length; i++) {
      for (let j = i + 1; j < this.bots.length; j++) {
        const a = this.bots[i], b = this.bots[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = a.team === b.team ? 1.85 : 1.25;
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
    this._updateScoreHud(true);

    // Crowd cheering & jumping toward court + confetti + 8-bit score jingle!
    this.arena.triggerCheer(isFireDunk || pts === 3);
    this.sound.playScoreJingle(isFireDunk || pts === 3);
    this.sound.playCrowdCheer(isFireDunk || pts === 3);
    if (this.sound.swellCrowd) this.sound.swellCrowd(isFireDunk ? 0.28 : 0.18);
    this._triggerScoreFlash();

    if (scoringTeam === "blue") this._addHype(22);

    this.bots.forEach((b) => {
      if (b.team === scoringTeam) {
        b.animMode = "celebrate";
        b.actionTimer = 2.2;
      }
    });

    // Item 5 & 6: Check First-to-21 Win Target -> launch full Win Celebration Cutscene!
    if (this.score[scoringTeam] >= WIN_TARGET) {
      this._startWinCutscene(scoringTeam);
      return;
    }

    this.state = "scored";
    this.scoredPauseTimer = isFireDunk ? 2.2 : 1.75;
    this.nextInboundTeam = scoringTeam === "blue" ? "orange" : "blue";

    const label = isFireDunk ? " SWOOSH!" : "SWOOSH!";
    const col = isFireDunk ? "#ff7b00" : "#facc15";
    this._showCallout(label, col);
  }

  // Item 6: Full Win Celebration Cutscene!
  _startWinCutscene(winnerTeam) {
    this._cancelCharge();
    this.state = "win_cutscene";
    this.winningTeam = winnerTeam;
    this.winCutsceneTimer = 3.6;

    this.elHud.classList.add("hidden");
    this.elWinCutscene.classList.remove("hidden");
    const teamName = TEAM_NAMES[winnerTeam];
    const wChants = NIM_CONTENT?.winChants || ["WE WON!!"];
    const wChant = wChants[Math.floor(Math.random() * wChants.length)];
    this.elWinBanner.textContent = winnerTeam === "blue" ? " WE WON!!" : ` ${teamName} WIN!`;
    this.elWinSub.textContent = `${wChant} • COMETS ${this.score.blue} — ${this.score.orange} STRIKERS`;
    this.elWinSub.textContent = `COBALT COMETS ${this.score.blue} — ${this.score.orange} SOLAR STRIKERS`;

    this.arena.triggerCheer(true);
    this.arena.spawnConfettiBurst(0, 0, 72);
    this.sound.playVictoryFanfare();
    this.sound.playCrowdCheer(true);

    // Gather winning stickmen at center court jumping & waving arms!
    let idx = 0;
    this.bots.forEach((b) => {
      if (b.team === winnerTeam) {
        b.pos.set((idx - 2) * 1.9, 0, 0.5);
        b.vel.set(0, 0, 0);
        b.yaw = 0;
        b.animMode = "celebrate";
        b.actionTimer = 4.5;
        idx++;
      } else {
        b.pos.set((b.index - 2) * 2.5, 0, -6.5);
        b.vel.set(0, 0, 0);
        b.animMode = "idle";
      }
    });
  }

  _finishMatch() {
    this._cancelCharge();
    this.state = "gameover";
    this.sound.setMusicIntensity(0.25);
    this.elHud.classList.add("hidden");
    this.elWinCutscene.classList.add("hidden");
    this.elGameOver.classList.remove("hidden");

    const title = this.score.blue > this.score.orange
      ? " COBALT COMETS WIN!"
      : (this.score.orange > this.score.blue ? "SOLAR STRIKERS WIN!" : "TIE GAME!");
    this.elWinnerTitle.textContent = title;
    this.elFinalScore.textContent = `COBALT COMETS ${this.score.blue} — ${this.score.orange} SOLAR STRIKERS`;
  }

  // Item 12: Auto-Rotating Dynamic Camera (smoothly shifts between overhead broadcast & dynamic side/corner angles!)
  _updateGameplayCamera(realDt) {
    this.camOrbitPhase += realDt * 0.42;
    const focusX = this.ball.pos.x * 0.55 + this.humanBot.pos.x * 0.45;
    const focusZ = this.ball.pos.z * 0.45 + this.humanBot.pos.z * 0.35;

    let desiredPos;
    let desiredLook;

    if (this.powerCineTimer > 0 && this.humanBot) {
      const hb = this.humanBot;
      const orbit = (1.55 - this.powerCineTimer) * 0.9;
      desiredPos = new THREE.Vector3(
        THREE.MathUtils.clamp(hb.pos.x + Math.sin(orbit) * 1.6, -12, 12),
        Math.max(9.2, hb.y + 8.4),
        THREE.MathUtils.clamp(hb.pos.z + 5.4, -4, 6.2)
      );
      desiredLook = new THREE.Vector3(hb.pos.x, hb.y + 1.1, hb.pos.z);
    } else if (this.ankleCutsceneTimer > 0) {
      // Item 22: Snappy close-up zoom-in camera punch on the Ankle-Breaker trip!
      desiredPos = new THREE.Vector3(this.ankleFocusPos.x - 2.2, 2.5, this.ankleFocusPos.z + 5.2);
      desiredLook = new THREE.Vector3(this.ankleFocusPos.x, 1.15, this.ankleFocusPos.z);
    } else if (this.charge.active) {
      const hb = this.humanBot;
      desiredPos = new THREE.Vector3(hb.pos.x - 2.8, hb.y + 2.6, hb.pos.z + 6.2);
      desiredLook = new THREE.Vector3((hb.pos.x + COURT.HOOP_X) * 0.52, hb.y + 1.9, hb.pos.z * 0.45);
    } else if (this.shotCamTimer > 0 && (this.ball.isShotInFlight || this.ball.wasDunkFlight)) {
      desiredPos = new THREE.Vector3(this.ball.pos.x - 2.1, Math.max(2.4, this.ball.pos.y + 0.85), this.ball.pos.z + 3.6);
      desiredLook = new THREE.Vector3(this.ball.pos.x, Math.max(1.8, this.ball.pos.y), this.ball.pos.z);
    } else {
      // Closer high overhead / high-corner follow so bigger bots and ball stay readable.
      const corner = 4.2 + Math.sin(this.camOrbitPhase * 0.35) * 0.8;
      desiredPos = new THREE.Vector3(
        THREE.MathUtils.clamp(focusX * 0.78 + corner, -14, 16),
        14.6,
        12.4 + THREE.MathUtils.clamp(focusZ * 0.18, -1.6, 1.8)
      );
      desiredLook = new THREE.Vector3(
        THREE.MathUtils.clamp(focusX, -16, 16),
        1.2,
        THREE.MathUtils.clamp(focusZ, -6, 6)
      );
    }

    this.camera.position.lerp(desiredPos, Math.min(1, realDt * 6.5));
    this.camLookAt.lerp(desiredLook, Math.min(1, realDt * 8.5));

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
