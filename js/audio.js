// Procedural Web Audio API SFX + Hype 8-Bit Arcade Soundtrack + Ambient Crowd Layer
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.ambientGain = null;
    this.muted = false;
    this.musicMuted = false;
    this._noiseBuf = null;
    this._longNoiseBuf = null;

    // 124 BPM 8-bit sequencer state
    this.musicPlaying = false;
    this._musicTimer = null;
    this._step = 0;
    this._intensity = 0; // 0 normal, 1 hype/slow-mo/fire
    this._ambientNode = null;
    this._ambientFilter = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.56;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.0;
      this.sfxGain.connect(this.master);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.52;
      this.musicGain.connect(this.master);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.musicMuted ? 0 : 0.085;
      this.ambientGain.connect(this.master);

      // Short noise buffer (0.6s) for SFX
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.6);
      this._noiseBuf = this.ctx.createBuffer(1, len, sr);
      const d = this._noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      // Looping 3.0s pink-ish noise buffer for ambient arena crowd layer
      const lLen = Math.floor(sr * 3.0);
      this._longNoiseBuf = this.ctx.createBuffer(1, lLen, sr);
      const ld = this._longNoiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < lLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        ld[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.04) * 1.4));
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.56, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  toggleMusic() {
    this.musicMuted = !this.musicMuted;
    if (this.ctx && this.lofiGain) {
      this.lofiGain.gain.setTargetAtTime(this.musicMuted || !this.lofiActive ? 0 : 0.55, this.ctx.currentTime, 0.08);
    }
    if (this.ctx && this.musicGain && this.ambientGain) {
      const t = this.ctx.currentTime;
      this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.52, t, 0.04);
      this.ambientGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.085, t, 0.04);
    }
    return this.musicMuted;
  }

  setMusicIntensity(level) {
    this._intensity = Math.max(0, Math.min(1, level));
    if (this.ctx && this._ambientFilter && this.ambientGain && !this.musicMuted) {
      const t = this.ctx.currentTime;
      this._ambientFilter.frequency.setTargetAtTime(620 + this._intensity * 650, t, 0.15);
      this.ambientGain.gain.setTargetAtTime(0.085 + this._intensity * 0.075, t, 0.15);
    }
  }

  // Chill lo-fi menu beat (Web Audio generated). Loops on a lookahead scheduler so it stays seamless.
  startMenuMusic() {
    this.unlock();
    if (!this.ctx) return;
    if (!this.lofiGain) {
      this.lofiGain = this.ctx.createGain();
      this.lofiGain.gain.value = 0;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2400;
      this.lofiGain.connect(lp);
      lp.connect(this.master);
    }
    const t0 = this.ctx.currentTime;
    this.lofiGain.gain.cancelScheduledValues(t0);
    this.lofiGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.55, t0, 0.6);
    this.lofiActive = true;
    if (this._lofiTimer) return;
    const bpm = 76;
    const beat = 60 / bpm;
    this._lofiStep = 0;
    this._lofiNext = t0 + 0.08;
    // ii-V-I-vi style jazzy chords (Fmaj7, Em7, Dm7, Cmaj7) in a low register
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    const bass = [87.31, 82.41, 73.42, 65.41];
    const scheduleStep = (step, t) => {
      const bar = Math.floor(step / 8) % 4;
      const inBar = step % 8;
      const out = this.lofiGain;
      if (inBar === 0 || inBar === 5) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(bass[bar] * (inBar === 5 ? 1.5 : 1), t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + beat * 1.6);
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + beat * 1.7);
      }
      if (inBar === 0 || inBar === 6) {
        chords[bar].forEach((f, i) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = "triangle";
          o.frequency.value = f;
          o.detune.value = (i % 2 ? 6 : -6);
          const st = t + i * 0.018;
          g.gain.setValueAtTime(0.0001, st);
          g.gain.exponentialRampToValueAtTime(0.11, st + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, st + beat * 1.9);
          o.connect(g); g.connect(out);
          o.start(st); o.stop(st + beat * 2);
        });
      }
      // soft kick on beats 1 and 3, rim on 2 and 4 (eighth-note grid: 0,4 and 2,6)
      if (inBar === 0 || inBar === 4) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(120, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
        g.gain.setValueAtTime(0.55, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + 0.3);
      }
      if ((inBar === 2 || inBar === 6) && this._noiseBuf) {
        const n = this.ctx.createBufferSource();
        n.buffer = this._noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = "bandpass"; bp.frequency.value = 1800; bp.Q.value = 1.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        n.connect(bp); bp.connect(g); g.connect(out);
        n.start(t); n.stop(t + 0.1);
      }
      if (this._noiseBuf) {
        const n = this.ctx.createBufferSource();
        n.buffer = this._noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = "highpass"; hp.frequency.value = 6500;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(inBar % 2 ? 0.05 : 0.03, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        n.connect(hp); hp.connect(g); g.connect(out);
        n.start(t); n.stop(t + 0.05);
      }
    };
    const eighth = beat / 2;
    this._lofiTimer = setInterval(() => {
      if (!this.ctx) return;
      while (this._lofiNext < this.ctx.currentTime + 0.25) {
        if (this.lofiActive && this.ctx.state === "running") scheduleStep(this._lofiStep, this._lofiNext);
        this._lofiStep++;
        this._lofiNext += eighth;
      }
    }, 60);
  }

  stopMenuMusic(fade = 1.2) {
    this.lofiActive = false;
    if (this.ctx && this.lofiGain) {
      const t = this.ctx.currentTime;
      this.lofiGain.gain.cancelScheduledValues(t);
      this.lofiGain.gain.setTargetAtTime(0, t, fade / 3);
    }
  }

  startMusic() {
    this.stopMenuMusic(1.4);
    this.unlock();
    if (!this.ctx) return;

    // Start ambient arena crowd murmur loop
    if (!this._ambientNode && this._longNoiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._longNoiseBuf;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 650;
      bp.Q.value = 0.65;
      src.connect(bp);
      bp.connect(this.ambientGain);
      src.start();
      this._ambientNode = src;
      this._ambientFilter = bp;
    }

    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this._step = 0;

    // 124 BPM -> 16th note = 60 / 124 / 4 = 0.12097s (~121ms)
    // 144 BPM high-paced retro hype -> 16th note = 104ms
    const stepMs = 104;
    const bassNotes = [
      110, 0, 110, 130.81, 146.83, 0, 130.81, 110,
      98,  0, 98,  110,    130.81, 0, 146.83, 164.81,
      110, 0, 110, 130.81, 146.83, 164.81, 196, 164.81,
      146.83, 0, 130.81, 0, 110, 0, 98, 110,
    ];
    const leadNotes = [
      440, 0, 523.25, 0, 587.33, 659.25, 587.33, 523.25,
      440, 0, 392,    0, 440,    523.25, 0,      587.33,
      659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 440,
      587.33, 523.25, 440, 392, 440, 0, 0, 0,
    ];
    const chordRoots = [220, 196, 220, 293.66];

    this._musicTimer = setInterval(() => {
      if (!this.musicPlaying || !this.ctx || this.ctx.state !== "running" || this.muted || this.musicMuted) return;
      const t = this.ctx.currentTime + 0.015;
      const s = this._step % 32;
      this._step++;

      // 1. Punchy 8-bit Kick on 0, 4, 8, 10, 12 (per 16 steps)
      const s16 = s % 16;
      if (s16 === 0 || s16 === 4 || s16 === 8 || s16 === 10 || s16 === 12) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(145, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.12);
      }

      // 2. Crisp Chiptune Snare on 4, 12
      if ((s16 === 4 || s16 === 12) && this._noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 1400;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.musicGain);
        src.start(t);
        src.stop(t + 0.09);
      }

      // 3. Hi-hat groove on off-beats
      if ((s % 2 === 1 || (this._intensity > 0.4 && s % 2 === 0)) && this._noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 6200;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(s % 2 === 1 ? 0.065 : 0.035, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.musicGain);
        src.start(t);
        src.stop(t + 0.035);
      }

      // 4. Funky 8-bit Bassline (triangle + saw punch)
      const bf = bassNotes[s];
      if (bf > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(bf, t);
        g.gain.setValueAtTime(0.26, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.115);
      }

      // 5. Arcade Square Lead Melody (boosted octave shimmer during hype!)
      const lf = leadNotes[s];
      if (lf > 0) {
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2400 + this._intensity * 1600;
        const g = this.ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(lf * (this._intensity > 0.7 ? 1.0 : 1.0), t);
        g.gain.setValueAtTime(0.08 + this._intensity * 0.04, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.11);
      }

      // 6. Synth-Funk Chord Stabs every 8 steps
      if (s % 8 === 0) {
        const root = chordRoots[Math.floor(s / 8) % chordRoots.length];
        [root, root * 1.25, root * 1.5].forEach((freq) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.032, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + 0.20);
        });
      }
    }, stepMs);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === "running";
  }

  playBounce(strength = 0.78) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.62, Math.max(0.14, strength * 0.52));
    // Punchy hardwood body thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(195 + strength * 55, t);
    osc.frequency.exponentialRampToValueAtTime(56, t + 0.085);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.1);
    // Crisp leather-on-hardwood slap transient
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = "square";
    pop.frequency.setValueAtTime(420 + strength * 120, t);
    pop.frequency.exponentialRampToValueAtTime(120, t + 0.025);
    pg.gain.setValueAtTime(vol * 0.32, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
    pop.connect(pg);
    pg.connect(this.sfxGain);
    pop.start(t);
    pop.stop(t + 0.032);
  }

  playSneakerSqueak(intensity = 0.8) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    const base = 2400 + Math.random() * 650;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + 0.035);
    osc.frequency.exponentialRampToValueAtTime(base * 0.88, t + 0.095);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09 * intensity, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playSlap() {
    if (!this._ready() || !this._noiseBuf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1850, t);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.36, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.10);
  }

  playCallForPass() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Double hand-clap chirp!
    [0, 0.075].forEach((off) => {
      if (this._noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 2100;
        bp.Q.value = 1.8;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.055);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.sfxGain);
        src.start(t + off);
        src.stop(t + off + 0.06);
      }
    });
  }

  playSpecialActivate() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const notes = [330, 440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      const st = t + idx * 0.038;
      osc.frequency.setValueAtTime(f, st);
      osc.frequency.exponentialRampToValueAtTime(f * 1.08, st + 0.22);
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.27);
    });
  }

  playCrowdGasp() {
    if (!this._ready() || !this._noiseBuf) return;
    const t = this.ctx.currentTime;
    // Unified crowd inhale gasp ("OHHHH!")
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.exponentialRampToValueAtTime(1650, t + 0.34);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.55);

    // Subtle vocal formant swell
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.32);
    og.gain.setValueAtTime(0.01, t);
    og.gain.linearRampToValueAtTime(0.09, t + 0.20);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.48);
  }

  swellCrowd(amount = 0.18) {
    if (!this.ctx || !this.ambientGain || this.musicMuted) return;
    const t = this.ctx.currentTime;
    const base = 0.085 + (this._intensity || 0) * 0.075;
    this.ambientGain.gain.cancelScheduledValues(t);
    this.ambientGain.gain.setTargetAtTime(Math.min(0.42, base + amount), t, 0.05);
    this.ambientGain.gain.setTargetAtTime(base, t + 1.4, 0.45);
  }

  playCrowdCheer(massive = false) {
    if (!this._ready() || !this._longNoiseBuf) return;
    const t = this.ctx.currentTime;
    const dur = massive ? 1.85 : 0.95;
    const peak = massive ? 0.52 : 0.28;

    // Layer 1: Wide stadium roar
    const src = this.ctx.createBufferSource();
    src.buffer = this._longNoiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.linearRampToValueAtTime(massive ? 1850 : 1450, t + 0.28);
    bp.frequency.linearRampToValueAtTime(1100, t + dur);
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.05);

    // Layer 2: Arena air-horn / hype fanfare chord on massive fire dunk!
    if (massive) {
      [293.66, 369.99, 440, 587.33].forEach((f) => {
        const osc = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, t);
        og.gain.setValueAtTime(0.06, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(og);
        og.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    }
  }

  playCheer() {
    this.playCrowdCheer(false);
  }

  playSwish() {
    if (!this._ready() || !this._noiseBuf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2900, t);
    bp.frequency.exponentialRampToValueAtTime(950, t + 0.24);
    bp.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.30);
  }

  playRimClank(strength = 0.6) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const freqs = [310, 690, 1280];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f + Math.random() * 25, t);
      g.gain.setValueAtTime((0.18 / (idx + 1)) * strength, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playBackboard() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.11);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playDunkBoom() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.38);
    g.gain.setValueAtTime(0.68, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.46);

    // Fire whoosh crackle layered on dunk boom!
    if (this._noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(380, t + 0.35);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.40);
    }

    this.playRimClank(1.0);
  }

  playComboSwoosh() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.14);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playSlowMoEnter() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.28);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  playPass() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.08);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.10);
  }

  playWhistle() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2750, t);
    osc.frequency.linearRampToValueAtTime(2920, t + 0.08);
    osc.frequency.linearRampToValueAtTime(2680, t + 0.22);
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  playBuzzer() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [118, 177].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.72);
    });
  }

  // Item 9: Rich layered retro 8-bit SFX (menu clicks, card flips, tip-off whistle,
  // score jingle, block swat, buff activate, victory fanfare)
  playMenuClick() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.055);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.07);
  }

  playCardFlip() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [392, 587.33].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + idx * 0.032);
      g.gain.setValueAtTime(0.11, t + idx * 0.032);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.032 + 0.075);
      osc.connect(g); g.connect(this.master);
      osc.start(t + idx * 0.032); osc.stop(t + idx * 0.032 + 0.08);
    });
  }

  playTipOffWhistle() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2650, t);
    osc.frequency.linearRampToValueAtTime(2880, t + 0.12);
    osc.frequency.linearRampToValueAtTime(2720, t + 0.42);
    lfo.frequency.setValueAtTime(34, t);
    lfoGain.gain.setValueAtTime(95, t);
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.03);
    g.gain.setValueAtTime(0.13, t + 0.34);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(g); g.connect(this.master);
    osc.start(t); lfo.start(t);
    osc.stop(t + 0.5); lfo.stop(t + 0.5);
  }

  playScoreJingle(isBig = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const notes = isBig ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      const st = t + idx * 0.055;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.095, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
      osc.connect(g); g.connect(this.master);
      osc.start(st); osc.stop(st + 0.17);
    });
  }

  playBlockSwat() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.12);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.15);
  }

  playBuffActivate() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      const st = t + idx * 0.045;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.085, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      osc.connect(g); g.connect(this.master);
      osc.start(st); osc.stop(st + 0.15);
    });
  }

  playVictoryFanfare() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const melody = [
      [523.25, 0.0, 0.14],
      [659.25, 0.14, 0.14],
      [783.99, 0.28, 0.14],
      [1046.5, 0.44, 0.36],
      [783.99, 0.82, 0.14],
      [1046.5, 0.98, 0.55],
    ];
    melody.forEach(([f, off, dur]) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(f, t + off);
      g.gain.setValueAtTime(0.11, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      osc.connect(g); g.connect(this.master);
      osc.start(t + off); osc.stop(t + off + dur + 0.02);
    });
  }

  playAnkleBreakerBoom() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Heavy cinematic sub-bass BOOM
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(150, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.38);
    sg.gain.setValueAtTime(0.68, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    sub.connect(sg); sg.connect(this.sfxGain);
    sub.start(t); sub.stop(t + 0.46);

    // 8-bit punch crunch
    if (this._noiseBuf) {
      const n = this.ctx.createBufferSource();
      n.buffer = this._noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1800, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.28);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.45, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      n.connect(lp); lp.connect(ng); ng.connect(this.sfxGain);
      n.start(t); n.stop(t + 0.32);
    }

    // Hype descending synth sting
    const st = this.ctx.createOscillator();
    const stg = this.ctx.createGain();
    st.type = "sawtooth";
    st.frequency.setValueAtTime(520, t);
    st.frequency.exponentialRampToValueAtTime(92, t + 0.24);
    stg.gain.setValueAtTime(0.18, t);
    stg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    st.connect(stg); stg.connect(this.sfxGain);
    st.start(t); st.stop(t + 0.28);
  }
}
