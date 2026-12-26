/* ==========================================================================
   VEXIL // 97 — Procedural Web Audio Arcade Synth
   Zero external assets. Late-90s FM/chiptune hybrid SFX + adaptive bass pulse.
   ========================================================================== */

class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.initialized = false;
    this.noiseBuffer = null;

    // Adaptive arpeggio pulse state
    this.musicTimer = null;
    this.step = 0;
    this.mode = 'title'; // 'title' | 'stage' | 'boss' | 'off'
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.32;

    // Warm CRT speaker compressor + gentle high rolloff
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 5400;
    lowpass.Q.value = 0.7;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;

    this.masterGain.connect(lowpass);
    lowpass.connect(comp);
    comp.connect(this.ctx.destination);

    // Pre-generate 1s noise buffer for explosions & static bursts
    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < sampleRate; i++) {
      // Slightly gritty PSX-era crushed noise
      if (i % 2 === 0) last = Math.random() * 2 - 1;
      data[i] = last;
    }

    this.initialized = true;
    this.startMusicLoop();
  }

  setMuted(m) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.32, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMode(mode) {
    this.mode = mode;
  }

  // CRT tube power-on snap + rising degauss hum
  playPowerOn() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    // Snap pop
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1600, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    n.connect(f); f.connect(g); g.connect(this.masterGain);
    n.start(now); n.stop(now + 0.18);

    // Degauss coil sweep
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.65);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.11, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(og); og.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.7);
  }

  playShot(tier = 1) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = tier >= 3 ? 'sawtooth' : 'square';
    const base = tier >= 3 ? 620 : tier === 2 ? 780 : 920;
    const jitter = (Math.random() - 0.5) * 60;
    osc.frequency.setValueAtTime(base + jitter, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.065);

    g.gain.setValueAtTime(tier >= 3 ? 0.085 : 0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playHit() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200 + Math.random() * 250, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playExplosion(size = 'small') {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = size === 'boss' ? 1.15 : size === 'med' ? 0.34 : 0.16;
    const vol = size === 'boss' ? 0.42 : size === 'med' ? 0.24 : 0.14;

    // Noise burst
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(size === 'boss' ? 2400 : 1800, now);
    f.frequency.exponentialRampToValueAtTime(95, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    n.connect(f); f.connect(g); g.connect(this.masterGain);
    n.start(now); n.stop(now + dur + 0.02);

    // Sub punch
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(size === 'boss' ? 120 : 170, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + dur * 0.85);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(vol * 0.85, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    sub.connect(sg); sg.connect(this.masterGain);
    sub.start(now); sub.stop(now + dur);
  }

  playGraze() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1900, now);
    osc.frequency.exponentialRampToValueAtTime(2800, now + 0.035);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.045);
  }

  playPickup(type = 'chip') {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = type === 'pwr'
      ? [523, 659, 784, 1046]
      : type === 'emp'
      ? [440, 587, 880, 1174]
      : type === 'hp'
      ? [392, 523, 659, 784]
      : [987, 1318];

    notes.forEach((freq, i) => {
      const t = now + i * 0.042;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g); g.connect(this.masterGain);
      osc.start(t); osc.stop(t + 0.12);
    });
  }

  playEMP() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    // Massive analog sweep
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.65);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3600, now);
    f.frequency.exponentialRampToValueAtTime(140, now + 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(f); f.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.7);

    // Static burst
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    n.connect(ng); ng.connect(this.masterGain);
    n.start(now); n.stop(now + 0.48);
  }

  playWarning() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.34;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(210, t + 0.22);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g); g.connect(this.masterGain);
      osc.start(t); osc.stop(t + 0.29);
    }
  }

  playPlayerHit() {
    if (!this.initialized || this.muted) return;
    this.playExplosion('med');
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.28);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.31);
  }

  startMusicLoop() {
    if (this.musicTimer) return;
    const tickMs = 138; // ~108.7 BPM driving 16th-note pulse
    const titleBass = [55, 55, 0, 55, 65.4, 0, 73.4, 0];
    const stageBass = [55, 0, 55, 55, 65.4, 0, 49, 0, 55, 0, 55, 82.4, 73.4, 0, 65.4, 61.7];
    const bossBass  = [55, 55, 110, 55, 58.3, 58.3, 116.5, 58.3, 55, 55, 110, 73.4, 65.4, 61.7, 58.3, 49];
    const stageArp  = [440, 0, 523.3, 659.3, 0, 523.3, 440, 0];
    const bossArp   = [440, 523.3, 466.2, 659.3, 587.3, 523.3, 466.2, 440];

    this.musicTimer = setInterval(() => {
      if (!this.initialized || this.muted || !this.ctx || this.ctx.state !== 'running') return;
      if (this.mode === 'off' || this.mode === 'paused') return;

      const now = this.ctx.currentTime;
      const bassSeq = this.mode === 'boss' ? bossBass : this.mode === 'stage' ? stageBass : titleBass;
      const bNote = bassSeq[this.step % bassSeq.length];

      if (bNote > 0) {
        const osc = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = this.mode === 'boss' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(bNote, now);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(this.mode === 'boss' ? 420 : 280, now);
        f.frequency.exponentialRampToValueAtTime(90, now + 0.11);
        g.gain.setValueAtTime(this.mode === 'title' ? 0.055 : 0.085, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(f); f.connect(g); g.connect(this.masterGain);
        osc.start(now); osc.stop(now + 0.13);
      }

      if (this.mode === 'stage' || this.mode === 'boss') {
        // Subtle crisp hi-hat on offbeats
        if (this.step % 2 === 1) {
          const n = this.ctx.createBufferSource();
          n.buffer = this.noiseBuffer;
          const hf = this.ctx.createBiquadFilter();
          hf.type = 'highpass';
          hf.frequency.value = 3400;
          const hg = this.ctx.createGain();
          hg.gain.setValueAtTime(this.mode === 'boss' ? 0.025 : 0.015, now);
          hg.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
          n.connect(hf); hf.connect(hg); hg.connect(this.masterGain);
          n.start(now); n.stop(now + 0.038);
        }

        // Subtle PSX synth arp accent
        if (this.step % 2 === 0) {
          const arpSeq = this.mode === 'boss' ? bossArp : stageArp;
          const aNote = arpSeq[(this.step / 2) % arpSeq.length];
          if (aNote > 0) {
            const ao = this.ctx.createOscillator();
            const ag = this.ctx.createGain();
            ao.type = 'square';
            ao.frequency.setValueAtTime(aNote, now);
            ag.gain.setValueAtTime(this.mode === 'boss' ? 0.022 : 0.012, now);
            ag.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            ao.connect(ag); ag.connect(this.masterGain);
            ao.start(now); ao.stop(now + 0.1);
          }
        }
      }

      this.step++;
    }, tickMs);
  }
}
