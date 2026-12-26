/* ==========================================================================
   VEXIL // 97 — 2D/2.5D PSX Vertical Shoot-'Em-Up Engine
   Native framebuffer: 320 x 240 (4:3 PlayStation era resolution)
   Runs cleanly inside the WebGL CRT + PSX post-processing shader.
   ========================================================================== */

(() => {
  'use strict';

  const W = 320;
  const H = 240;

  // Palette definitions per sector (deep orbital colors — never muddy pure black)
  const SECTORS = [
    {
      name: 'ORBITAL DOCK',
      sky: ['#0b1024', '#131b38', '#1d2648'],
      trench: '#1b2238',
      panel: '#28314d',
      panelHi: '#394669',
      rail: '#536285',
      stripe: '#ff9633',
      beacon: '#38f2c4',
      cloud: '#243154',
      tint: [0.22, 0.95, 0.77],
    },
    {
      name: 'RUST CANYON',
      sky: ['#1c0f1b', '#2e1820', '#442423'],
      trench: '#28191e',
      panel: '#3b2527',
      panelHi: '#563634',
      rail: '#754b42',
      stripe: '#ffb84d',
      beacon: '#5ce1e6',
      cloud: '#4a2926',
      tint: [1.0, 0.52, 0.22],
    },
    {
      name: 'SIGNAL CORE',
      sky: ['#130b24', '#23133b', '#36194a'],
      trench: '#1e132e',
      panel: '#2f1e45',
      panelHi: '#462c63',
      rail: '#69458c',
      stripe: '#38f2c4',
      beacon: '#ff3e7f',
      cloud: '#381e52',
      tint: [1.0, 0.24, 0.5],
    },
  ];

  // ========================================================================
  // 2.5D Low-Poly PSX Meshes
  // ========================================================================
  const PLAYER_MESH = {
    verts: [
      [0, -13, 0],     // 0: nose tip
      [-4, -2, -2],    // 1: cockpit L
      [4, -2, -2],     // 2: cockpit R
      [0, -4, -5],     // 3: canopy peak
      [-13, 8, 2],     // 4: wingtip L
      [13, 8, 2],      // 5: wingtip R
      [-6, 9, -1],     // 6: engine pod L
      [6, 9, -1],      // 7: engine pod R
      [0, 10, 2],      // 8: tail center
      [0, 2, 4],       // 9: belly keel
      [-10, 2, 1],     // 10: mid wing L
      [10, 2, 1],      // 11: mid wing R
    ],
    faces: [
      // Wings
      { i: [1, 10, 4, 6], c: '#b8c4d9', stroke: '#4d5c78' },
      { i: [2, 7, 5, 11], c: '#b8c4d9', stroke: '#4d5c78' },
      // Wingtip accent stripes
      { i: [10, 4, 6], c: '#ff7b29' },
      { i: [11, 5, 7], c: '#ff7b29' },
      // Nose & fuselage
      { i: [0, 1, 3], c: '#e8eef5', stroke: '#5a6a87' },
      { i: [0, 3, 2], c: '#d8e2ee', stroke: '#5a6a87' },
      { i: [1, 6, 8, 3], c: '#cbd6e6' },
      { i: [2, 3, 8, 7], c: '#b6c4da' },
      // Canopy glass
      { i: [0, 3, 1], c: '#38f2c4', emissive: true },
      { i: [0, 2, 3], c: '#27c7a0', emissive: true },
      // Engine nozzle glow
      { i: [6, 8, 7, 9], c: '#3b4761' },
    ],
  };

  const SCOUT_MESH = {
    verts: [
      [0, 10, 0],     // 0: nose (downward)
      [-9, -6, 1],    // 1: L wing
      [9, -6, 1],     // 2: R wing
      [0, -4, -5],    // 3: top ridge
      [0, -9, 1],     // 4: rear
      [0, -1, 4],     // 5: bottom
    ],
    faces: [
      { i: [0, 1, 3], c: '#ff5268', stroke: '#5c1a2a' },
      { i: [0, 3, 2], c: '#e03e5a', stroke: '#5c1a2a' },
      { i: [1, 4, 3], c: '#545d75' },
      { i: [2, 3, 4], c: '#444c63' },
      { i: [0, 2, 5], c: '#ff9633', emissive: true },
      { i: [0, 5, 1], c: '#ff7b29', emissive: true },
    ],
  };

  const SLICER_MESH = {
    verts: [
      [0, 13, 0],      // 0: sharp nose
      [-11, -3, -1],   // 1: swept tip L
      [11, -3, -1],    // 2: swept tip R
      [-4, -10, 1],    // 3: rear L
      [4, -10, 1],     // 4: rear R
      [0, -2, -5],     // 5: spine
    ],
    faces: [
      { i: [0, 1, 5], c: '#7d6cff', stroke: '#2c2261' },
      { i: [0, 5, 2], c: '#6353e8', stroke: '#2c2261' },
      { i: [1, 3, 5], c: '#3ce6ff' },
      { i: [2, 5, 4], c: '#29bcd9' },
      { i: [3, 4, 5], c: '#303959' },
    ],
  };

  const BARGE_MESH = {
    verts: [
      [-11, -9, -3], [11, -9, -3], [14, 0, -2], [10, 9, -2],
      [-10, 9, -2], [-14, 0, -2],
      [0, 0, -8],    // 6: top turret dome
      [-11, -9, 4], [11, -9, 4], [10, 9, 4], [-10, 9, 4],
    ],
    faces: [
      { i: [0, 1, 6], c: '#7c8aa3', stroke: '#313a4d' },
      { i: [1, 2, 6], c: '#687691', stroke: '#313a4d' },
      { i: [2, 3, 6], c: '#ff9d3b', stroke: '#693a12' },
      { i: [3, 4, 6], c: '#54617a', stroke: '#283040' },
      { i: [4, 5, 6], c: '#ff9d3b', stroke: '#693a12' },
      { i: [5, 0, 6], c: '#687691', stroke: '#313a4d' },
      { i: [3, 9, 10, 4], c: '#394359' },
    ],
  };

  const VAULT_MESH = {
    verts: [
      [0, -10, 0], [9, -4, 0], [9, 4, 0], [0, 10, 0], [-9, 4, 0], [-9, -4, 0],
      [0, 0, -6], [0, 0, 6],
    ],
    faces: [
      { i: [0, 1, 6], c: '#f2b144', stroke: '#5e3d11' },
      { i: [1, 2, 6], c: '#d99530', stroke: '#5e3d11' },
      { i: [2, 3, 6], c: '#f2b144', stroke: '#5e3d11' },
      { i: [3, 4, 6], c: '#c48323', stroke: '#5e3d11' },
      { i: [4, 5, 6], c: '#38f2c4', emissive: true },
      { i: [5, 0, 6], c: '#29cf9f', emissive: true },
    ],
  };

  const BOSS_BODY_MESH = {
    verts: [
      [-26, -14, -4], [26, -14, -4], [32, 0, -2], [20, 18, -2],
      [-20, 18, -2], [-32, 0, -2],
      [-12, -4, -11], [12, -4, -11], [10, 10, -11], [-10, 10, -11],
      [0, 22, -4], // 10: central prow
    ],
    faces: [
      { i: [0, 1, 7, 6], c: '#8f9cb5', stroke: '#2c3447' },
      { i: [1, 2, 7], c: '#6f7e99', stroke: '#2c3447' },
      { i: [2, 3, 8, 7], c: '#5b6882', stroke: '#2c3447' },
      { i: [5, 0, 6], c: '#7d8ba6', stroke: '#2c3447' },
      { i: [4, 5, 6, 9], c: '#5b6882', stroke: '#2c3447' },
      { i: [6, 7, 8, 9], c: '#ff7b29', stroke: '#59290d' },
      { i: [9, 8, 10], c: '#ff3e7f', emissive: true },
      { i: [4, 9, 10], c: '#48546e', stroke: '#222836' },
      { i: [8, 3, 10], c: '#48546e', stroke: '#222836' },
    ],
  };

  const BOSS_WING_MESH = {
    verts: [
      [-14, -10, -3], [14, -10, -3], [18, 6, -2], [0, 14, -4], [-18, 6, -2],
      [0, 0, -8],
    ],
    faces: [
      { i: [0, 1, 5], c: '#7f8ea8', stroke: '#2b3242' },
      { i: [1, 2, 5], c: '#63718c', stroke: '#2b3242' },
      { i: [2, 3, 5], c: '#ff9633', stroke: '#5e340e' },
      { i: [3, 4, 5], c: '#ff9633', stroke: '#5e340e' },
      { i: [4, 0, 5], c: '#63718c', stroke: '#2b3242' },
    ],
  };

  // ========================================================================
  // Main Game Controller
  // ========================================================================
  class VexilGame {
    constructor(lowCanvas, crtPipeline, audio, uiHooks = {}) {
      this.canvas = lowCanvas;
      this.ctx = lowCanvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.crt = crtPipeline;
      this.audio = audio;
      this.uiHooks = uiHooks;

      this.state = 'title'; // 'boot' | 'title' | 'playing' | 'paused' | 'gameover'
      this.powerTimer = 0;
      this.time = 0;
      this.lastFrame = performance.now();
      this.accumulator = 0;
      this.fixedDt = 1 / 60;

      // High score persistence
      this.highScore = 0;
      try {
        this.highScore = parseInt(localStorage.getItem('vexil97_hi') || '0', 10) || 0;
      } catch (_) {}

      // Input state
      this.keys = {};
      this.autoFire = true;
      this.pointer = { active: false, x: W / 2, y: H - 40, lastX: 0, lastY: 0 };

      // Camera & juice
      this.shake = 0;
      this.hitstop = 0;
      this.flash = 0;
      this.glitch = 0;
      this.empWave = null;
      this.scrollY = 0;

      // Background layers
      this.stars = [];
      this.clouds = [];
      this.props = [];
      this._initBackdrop();

      // Gameplay entities
      this.resetRunState();
      this._bindEvents();

      // Kick off subtle CRT power-on animation on first load!
      this.crt.params.power = 0.04;
      this.booting = true;
      this.bootProgress = 0.04;

      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    _initBackdrop() {
      this.stars = [];
      for (let i = 0; i < 64; i++) {
        this.stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          speed: 0.22 + Math.random() * 0.85,
          size: Math.random() > 0.82 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          col: Math.random() > 0.7 ? '#9be8ff' : Math.random() > 0.5 ? '#ffe7c4' : '#cbd4ff',
        });
      }
      this.clouds = [];
      for (let i = 0; i < 10; i++) {
        this.clouds.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 18 + Math.random() * 24,
          speed: 0.35 + Math.random() * 0.5,
        });
      }
      this.props = [];
      for (let i = 0; i < 14; i++) {
        this.props.push({
          side: i % 2 === 0 ? -1 : 1,
          y: i * 22,
          kind: i % 3,
          offset: Math.random() * 14,
        });
      }
    }

    resetRunState() {
      this.score = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.grazeCount = 0;
      this.wave = 1;
      this.sectorIndex = 0;
      this.waveTimer = 0;
      this.waveSpawned = 0;
      this.spawnCooldown = 0.6;
      this.warningTimer = 0;
      this.kills = 0;
      this.boss = null;

      this.player = {
        x: W / 2,
        y: H - 38,
        vx: 0,
        vy: 0,
        roll: 0,
        hp: 4,
        maxHp: 4,
        tier: 1,       // 1..3
        emp: 2,        // max 3
        empCharge: 0,  // 0..100 fills 1 EMP charge
        invuln: 0,
        fireCd: 0,
        missileCd: 0,
        thruster: 0,
        focus: false,
      };

      this.playerBullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.pickups = [];
      this.particles = [];
      this.popups = [];
      this.shockwaves = [];
      this.trail = [];
      this.empWave = null;
      this.shake = 0;
      this.flash = 0;
      this.hitstop = 0;
    }

    startGame() {
      this.audio.unlock();
      if (this.bootProgress < 0.9) {
        this.bootProgress = 1;
        this.crt.params.power = 1;
      }
      this.audio.playPowerOn();
      this.audio.setMode('stage');
      this.resetRunState();
      this.state = 'playing';
      this.glitch = 0.42;
      this.flash = 0.16;
      this.spawnPopup(W / 2, H / 2 - 22, 'LAUNCH!', '#38f2c4', 2);
      this._emitState();
    }

    togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.audio.setMode('paused');
        this._emitState();
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.audio.setMode(this.boss ? 'boss' : 'stage');
        this._emitState();
      }
    }

    triggerEMP() {
      if (this.state !== 'playing') return;
      const p = this.player;
      if (p.emp <= 0 || this.empWave) return;

      p.emp--;
      p.invuln = Math.max(p.invuln, 1.35);
      this.empWave = { x: p.x, y: p.y, r: 8, maxR: 340 };
      this.hitstop = 0.08;
      this.shake = 9;
      this.flash = 0.45;
      this.glitch = 0.95;
      this.audio.playEMP();

      // Convert all active enemy bullets into score chips!
      for (const b of this.enemyBullets) {
        this.pickups.push({
          x: b.x, y: b.y, vx: (Math.random() - 0.5) * 20, vy: -35, type: 'chip', life: 6, magnet: true,
        });
        this.spawnBurst(b.x, b.y, '#38f2c4', 2, 42);
      }
      this.enemyBullets.length = 0;

      // Damage all visible enemies
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.hp -= 16;
        e.hitFlash = 0.2;
        if (e.hp <= 0) this._killEnemy(i);
      }

      if (this.boss) {
        this.boss.hp -= 38;
        this.boss.hitFlash = 0.22;
        for (const wing of this.boss.wings) {
          if (wing.alive) {
            wing.hp -= 20;
            wing.hitFlash = 0.2;
            if (wing.hp <= 0) this._destroyBossWing(wing);
          }
        }
      }

      this.spawnPopup(p.x, p.y - 20, 'EMP OVERLOAD', '#38f2c4', 1);
    }

    triggerPowerPulse() {
      this.audio.unlock();
      this.audio.playPowerOn();
      this.bootProgress = 0.02;
      this.booting = true;
      this.glitch = 0.6;
    }

    _emitState() {
      if (this.uiHooks.onStateChange) {
        this.uiHooks.onStateChange(this.state, {
          score: this.score,
          highScore: this.highScore,
          sector: this.sectorIndex + 1,
          wave: this.wave,
          autoFire: this.autoFire,
        });
      }
    }

    _bindEvents() {
      window.addEventListener('keydown', (e) => {
        const k = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) {
          e.preventDefault();
        }
        this.keys[k] = true;

        if (k === 'Enter' || k === 'Space') {
          if (this.state === 'title' || this.state === 'gameover') {
            this.startGame();
          }
        }
        if (k === 'KeyX' || k === 'KeyE') {
          this.triggerEMP();
        }
        if (k === 'KeyP' || k === 'Escape') {
          this.togglePause();
        }
        if (k === 'KeyM') {
          const muted = this.audio.toggleMute();
          if (this.uiHooks.onMuteChange) this.uiHooks.onMuteChange(muted);
        }
        if (k === 'KeyF') {
          this.autoFire = !this.autoFire;
          this.spawnPopup(this.player.x, this.player.y - 16, this.autoFire ? 'AUTO ON' : 'AUTO OFF', '#ffe7c4', 1);
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Pointer drag control directly on the CRT display canvas
      const target = this.crt.displayCanvas;
      const toGameCoord = (clientX, clientY) => {
        const rect = target.getBoundingClientRect();
        const nx = (clientX - rect.left) / Math.max(1, rect.width);
        const ny = (clientY - rect.top) / Math.max(1, rect.height);
        return [
          Math.max(12, Math.min(W - 12, nx * W)),
          Math.max(18, Math.min(H - 14, ny * H)),
        ];
      };

      target.addEventListener('pointerdown', (e) => {
        this.audio.unlock();
        if (e.button === 2) {
          this.triggerEMP();
          return;
        }
        if (this.state === 'title' || this.state === 'gameover') {
          this.startGame();
          return;
        }
        const [gx, gy] = toGameCoord(e.clientX, e.clientY);
        this.pointer.active = true;
        this.pointer.lastX = gx;
        this.pointer.lastY = gy;
        target.setPointerCapture?.(e.pointerId);
      });

      target.addEventListener('pointermove', (e) => {
        if (!this.pointer.active || this.state !== 'playing') return;
        const [gx, gy] = toGameCoord(e.clientX, e.clientY);
        const dx = gx - this.pointer.lastX;
        const dy = gy - this.pointer.lastY;
        this.player.x = Math.max(14, Math.min(W - 14, this.player.x + dx * 1.12));
        this.player.y = Math.max(24, Math.min(H - 14, this.player.y + dy * 1.12));
        this.player.roll = Math.max(-0.52, Math.min(0.52, dx * 0.14));
        this.pointer.lastX = gx;
        this.pointer.lastY = gy;
      });

      const endPtr = () => { this.pointer.active = false; };
      target.addEventListener('pointerup', endPtr);
      target.addEventListener('pointercancel', endPtr);
      target.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // ======================================================================
    // Main Fixed-Timestep Loop
    // ======================================================================
    _loop(now) {
      const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;

      // Smooth CRT warmup boot animation
      if (this.booting) {
        this.bootProgress += rawDt * 1.65;
        if (this.bootProgress >= 1) {
          this.bootProgress = 1;
          this.booting = false;
        }
        this.crt.params.power = this.bootProgress;
      }

      if (this.state !== 'paused') {
        this.accumulator += rawDt;
        while (this.accumulator >= this.fixedDt) {
          this.update(this.fixedDt);
          this.accumulator -= this.fixedDt;
        }
      }

      // Feed live glitch spike & sector tint to CRT shader
      this.crt.params.glitch = Math.min(1.0, this.glitch);
      this.crt.params.tint = SECTORS[this.sectorIndex].tint;
      if (this.uiHooks.onAmbientTint) {
        this.uiHooks.onAmbientTint(SECTORS[this.sectorIndex].tint);
      }

      this.render();
      this.crt.render(now);

      requestAnimationFrame(this._loop);
    }

    update(dt) {
      this.time += dt;

      // Decay juice effects even during brief hitstop
      this.glitch = Math.max(0, this.glitch - dt * 2.8);
      this.flash = Math.max(0, this.flash - dt * 2.4);
      this.shake = Math.max(0, this.shake - dt * 26);

      if (this.hitstop > 0) {
        this.hitstop -= dt;
        return;
      }

      const speedMult = this.boss ? 0.65 : this.state === 'playing' ? 1.0 : 0.72;
      this.scrollY += 54 * speedMult * dt;

      // Update backdrop stars & clouds
      for (const s of this.stars) {
        s.y += s.speed * 58 * speedMult * dt;
        if (s.y > H + 2) {
          s.y = -2;
          s.x = Math.random() * W;
        }
      }
      for (const c of this.clouds) {
        c.y += c.speed * 42 * speedMult * dt;
        if (c.y > H + c.r) {
          c.y = -c.r;
          c.x = Math.random() * W;
        }
      }
      for (const pr of this.props) {
        pr.y += 54 * speedMult * dt;
        if (pr.y > H + 24) pr.y -= (14 * 22);
      }

      // Title screen AI attract flyover
      if (this.state === 'title') {
        this._updateAttractMode(dt);
        this._updateEntities(dt, true);
        return;
      }

      if (this.state === 'gameover') {
        this._updateEntities(dt, true);
        return;
      }

      // Combo decay
      if (this.combo > 1) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = 1;
          this.comboTimer = 0;
        }
      }

      this._updatePlayer(dt);
      this._updateWaves(dt);
      this._updateBoss(dt);
      this._updateEntities(dt, false);

      // EMP wave expansion
      if (this.empWave) {
        this.empWave.r += 460 * dt;
        if (this.empWave.r >= this.empWave.maxR) {
          this.empWave = null;
        }
      }

      // Live HUD hook occasionally for score sync
      if (this.score > this.highScore) {
        this.highScore = this.score;
        try {
          localStorage.setItem('vexil97_hi', String(this.highScore));
        } catch (_) {}
      }
    }

    _updateAttractMode(dt) {
      const p = this.player;
      const targetX = W / 2 + Math.sin(this.time * 0.9) * 72 + Math.cos(this.time * 0.43) * 28;
      const targetY = H - 46 + Math.sin(this.time * 1.4) * 14;
      const dx = targetX - p.x;
      p.x += dx * dt * 2.5;
      p.y += (targetY - p.y) * dt * 2.5;
      p.roll += ((dx * 0.015) - p.roll) * dt * 6;
      p.thruster += dt;

      // Occasional distant enemy drone in attract mode
      if (this.enemies.length < 3 && Math.random() < dt * 1.1) {
        this.spawnEnemy(Math.random() > 0.7 ? 'slicer' : 'scout', 48 + Math.random() * (W - 96), -18, 'sine');
      }
      if (Math.random() < dt * 4.5) {
        this.playerBullets.push({ x: p.x - 5, y: p.y - 8, vx: 0, vy: -290, dmg: 1, col: '#38f2c4' });
        this.playerBullets.push({ x: p.x + 5, y: p.y - 8, vx: 0, vy: -290, dmg: 1, col: '#38f2c4' });
      }
    }

    _updatePlayer(dt) {
      const p = this.player;
      p.thruster += dt;
      if (p.invuln > 0) p.invuln -= dt;
      if (p.fireCd > 0) p.fireCd -= dt;
      if (p.missileCd > 0) p.missileCd -= dt;

      const focus = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyC']);
      p.focus = focus;
      const moveSpeed = focus ? 86 : 158;

      let mx = 0, my = 0;
      if (this.keys['ArrowLeft'] || this.keys['KeyA']) mx -= 1;
      if (this.keys['ArrowRight'] || this.keys['KeyD']) mx += 1;
      if (this.keys['ArrowUp'] || this.keys['KeyW']) my -= 1;
      if (this.keys['ArrowDown'] || this.keys['KeyS']) my += 1;

      if (mx !== 0 && my !== 0) {
        mx *= 0.7071;
        my *= 0.7071;
      }

      if (mx !== 0 || my !== 0) {
        p.vx = mx * moveSpeed;
        p.vy = my * moveSpeed;
        p.x = Math.max(14, Math.min(W - 14, p.x + p.vx * dt));
        p.y = Math.max(24, Math.min(H - 14, p.y + p.vy * dt));
      } else {
        p.vx = 0;
        p.vy = 0;
      }

      const targetRoll = mx * 0.45;
      p.roll += (targetRoll - p.roll) * Math.min(1, dt * 11);

      // Wingtip contrail ribbon
      if (Math.random() < 0.85) {
        this.trail.push({ x: p.x - 10, y: p.y + 7, life: 0.22 });
        this.trail.push({ x: p.x + 10, y: p.y + 7, life: 0.22 });
      }

      const wantFire = this.autoFire || this.pointer.active || this.keys['Space'] || this.keys['KeyZ'];
      if (wantFire && p.fireCd <= 0) {
        this._firePlayerWeapons();
      }
    }

    _firePlayerWeapons() {
      const p = this.player;
      const spreadScale = p.focus ? 0.35 : 1.0;

      if (p.tier === 1) {
        p.fireCd = 0.095;
        this.playerBullets.push(
          { x: p.x - 5, y: p.y - 8, vx: 0, vy: -320, dmg: 1, col: '#5ce1e6' },
          { x: p.x + 5, y: p.y - 8, vx: 0, vy: -320, dmg: 1, col: '#5ce1e6' }
        );
      } else if (p.tier === 2) {
        p.fireCd = 0.088;
        this.playerBullets.push(
          { x: p.x, y: p.y - 12, vx: 0, vy: -345, dmg: 1.3, col: '#fff1d0', w: 3 },
          { x: p.x - 7, y: p.y - 6, vx: -48 * spreadScale, vy: -315, dmg: 1, col: '#38f2c4' },
          { x: p.x + 7, y: p.y - 6, vx: 48 * spreadScale, vy: -315, dmg: 1, col: '#38f2c4' }
        );
      } else {
        p.fireCd = 0.08;
        this.playerBullets.push(
          { x: p.x - 3, y: p.y - 13, vx: 0, vy: -370, dmg: 1.5, col: '#fff1d0', w: 3 },
          { x: p.x + 3, y: p.y - 13, vx: 0, vy: -370, dmg: 1.5, col: '#fff1d0', w: 3 },
          { x: p.x - 9, y: p.y - 5, vx: -72 * spreadScale, vy: -310, dmg: 1.1, col: '#38f2c4' },
          { x: p.x + 9, y: p.y - 5, vx: 72 * spreadScale, vy: -310, dmg: 1.1, col: '#38f2c4' }
        );
        // Homing micro-missiles!
        if (p.missileCd <= 0) {
          p.missileCd = 0.36;
          this.playerBullets.push(
            { x: p.x - 11, y: p.y + 2, vx: -75, vy: -120, dmg: 2.2, col: '#ff9633', homing: true, life: 2.5 },
            { x: p.x + 11, y: p.y + 2, vx: 75, vy: -120, dmg: 2.2, col: '#ff9633', homing: true, life: 2.5 }
          );
        }
      }
      this.audio.playShot(p.tier);
    }

    // ======================================================================
    // Wave Director & Sector Progression
    // ======================================================================
    _updateWaves(dt) {
      if (this.warningTimer > 0) {
        this.warningTimer -= dt;
        if (this.warningTimer <= 0) {
          this._spawnBoss();
        }
        return;
      }

      if (this.boss) return;

      this.waveTimer += dt;
      this.spawnCooldown -= dt;

      // Every 3rd wave ends with AEGIS-04 Boss!
      const isBossWave = this.wave % 3 === 0;
      if (isBossWave && this.waveSpawned >= 6 && this.enemies.length === 0) {
        this.warningTimer = 2.6;
        this.glitch = 0.55;
        this.audio.playWarning();
        this.audio.setMode('boss');
        return;
      }

      const maxPerWave = 9 + this.wave * 2;
      if (this.spawnCooldown <= 0 && this.waveSpawned < maxPerWave) {
        const roll = Math.random();
        if (this.waveSpawned === Math.floor(maxPerWave * 0.55)) {
          // Guaranteed Vault cargo pod carrying powerup
          this.spawnEnemy('vault', 70 + Math.random() * (W - 140), -18, 'straight');
          this.waveSpawned++;
          this.spawnCooldown = 1.65;
        } else if (roll < 0.48) {
          // V-formation scouts
          const baseX = 56 + Math.random() * (W - 112);
          const pattern = Math.random() > 0.5 ? 'sine' : 'v';
          const count = 3 + (this.wave >= 2 ? 1 : 0);
          for (let i = 0; i < count; i++) {
            const ox = (i - (count - 1) / 2) * 26;
            const oy = -18 - Math.abs(i - (count - 1) / 2) * 16;
            this.spawnEnemy('scout', Math.max(24, Math.min(W - 24, baseX + ox)), oy, pattern);
          }
          this.waveSpawned += 2;
          this.spawnCooldown = Math.max(1.05, 1.85 - this.wave * 0.08);
        } else if (roll < 0.78) {
          // Fast slicer pair
          const side = Math.random() > 0.5 ? 1 : -1;
          this.spawnEnemy('slicer', side > 0 ? 52 : W - 52, -20, 'dive', side);
          if (this.wave >= 2) {
            this.spawnEnemy('slicer', side > 0 ? W - 52 : 52, -46, 'dive', -side);
          }
          this.waveSpawned += 2;
          this.spawnCooldown = 1.45;
        } else {
          // Heavy octagonal gun barge
          this.spawnEnemy('barge', 64 + Math.random() * (W - 128), -24, 'hover');
          this.waveSpawned += 2;
          this.spawnCooldown = 1.9;
        }
      }

      if (!isBossWave && this.waveSpawned >= maxPerWave && this.enemies.length === 0) {
        this.wave++;
        this.waveSpawned = 0;
        this.waveTimer = 0;
        this.spawnPopup(W / 2, H / 2 - 26, `WAVE 0${this.wave}`, '#ffe7c4', 2);
        this.audio.playPickup('chip');
        this._emitState();
      }
    }

    spawnEnemy(type, x, y, pattern = 'sine', dir = 1) {
      const hpScale = 1 + (this.wave - 1) * 0.22;
      const specs = {
        scout:  { hp: 2.2 * hpScale, r: 9,  score: 120, fireCd: 1.0 + Math.random() * 0.8 },
        slicer: { hp: 3.5 * hpScale, r: 10, score: 220, fireCd: 0.75 + Math.random() * 0.4 },
        barge:  { hp: 11 * hpScale,  r: 14, score: 480, fireCd: 0.9 },
        vault:  { hp: 9 * hpScale,   r: 11, score: 350, fireCd: 99 },
      };
      const sp = specs[type];
      this.enemies.push({
        type, x, y,
        baseX: x,
        vx: 0, vy: type === 'barge' ? 42 : type === 'slicer' ? 88 : 56,
        hp: sp.hp, maxHp: sp.hp,
        r: sp.r, score: sp.score,
        pattern, dir,
        age: 0,
        fireCd: sp.fireCd,
        hitFlash: 0,
        seed: Math.random() * 99,
      });
    }

    _spawnBoss() {
      const tier = Math.floor(this.wave / 3);
      const maxHp = 180 + tier * 95;
      this.boss = {
        x: W / 2,
        y: -48,
        targetY: 50,
        hp: maxHp,
        maxHp,
        phase: 0,
        age: 0,
        patternTimer: 0,
        beamCharge: 0,
        beamActive: 0,
        hitFlash: 0,
        seed: 7,
        wings: [
          { ox: -36, oy: 4, hp: 48 + tier * 18, maxHp: 48 + tier * 18, alive: true, fireCd: 0.8, hitFlash: 0 },
          { ox:  36, oy: 4, hp: 48 + tier * 18, maxHp: 48 + tier * 18, alive: true, fireCd: 1.1, hitFlash: 0 },
        ],
      };
      this.spawnPopup(W / 2, 74, 'AEGIS-04', '#ff3e7f', 2);
      this.glitch = 0.65;
    }

    _updateBoss(dt) {
      const b = this.boss;
      if (!b) return;
      b.age += dt;
      if (b.hitFlash > 0) b.hitFlash -= dt;

      // Entry descent
      if (b.y < b.targetY) {
        b.y += 42 * dt;
        return;
      }

      // Dramatic lateral hover
      const enraged = b.hp < b.maxHp * 0.45;
      b.x = W / 2 + Math.sin(b.age * (enraged ? 1.15 : 0.7)) * 66;
      b.y = b.targetY + Math.sin(b.age * 1.9) * 5;

      // Update destructible wing turrets
      for (const wing of b.wings) {
        if (!wing.alive) continue;
        if (wing.hitFlash > 0) wing.hitFlash -= dt;
        wing.fireCd -= dt;
        if (wing.fireCd <= 0) {
          const wx = b.x + wing.ox;
          const wy = b.y + wing.oy + 8;
          const angle = Math.atan2(this.player.y - wy, this.player.x - wx);
          const count = enraged ? 3 : 2;
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.24;
            this.enemyBullets.push({
              x: wx, y: wy,
              vx: Math.cos(angle + spread) * 96,
              vy: Math.sin(angle + spread) * 96,
              r: 3, col: '#ff9633',
            });
          }
          wing.fireCd = enraged ? 1.25 : 1.75;
        }
      }

      // Central core pattern cycles
      b.patternTimer += dt;
      if (b.beamActive > 0) {
        b.beamActive -= dt;
        // Beam collision check
        if (Math.abs(this.player.x - b.x) < 12 && this.player.y > b.y + 12) {
          this._damagePlayer();
        }
      } else if (b.beamCharge > 0) {
        b.beamCharge -= dt;
        if (b.beamCharge <= 0) {
          b.beamActive = 1.15;
          this.shake = 5;
          this.glitch = 0.35;
          this.audio.playExplosion('med');
        }
      } else {
        // Spiral radial ring
        const interval = enraged ? 0.52 : 0.78;
        if (Math.floor(b.patternTimer / interval) !== Math.floor((b.patternTimer - dt) / interval)) {
          const spokes = enraged ? 10 : 8;
          const rot = b.age * 1.45;
          for (let i = 0; i < spokes; i++) {
            const a = rot + (i / spokes) * Math.PI * 2;
            this.enemyBullets.push({
              x: b.x, y: b.y + 14,
              vx: Math.cos(a) * (enraged ? 86 : 74),
              vy: Math.sin(a) * (enraged ? 86 : 74),
              r: 3, col: '#ff3e7f',
            });
          }
        }
        // Trigger sweeping beam telegraph every ~7 seconds
        if (b.patternTimer > 6.5) {
          b.patternTimer = 0;
          b.beamCharge = 1.25;
          this.spawnPopup(b.x, b.y + 28, 'BEAM!', '#ff3e7f', 1);
        }
      }

      if (b.hp <= 0) {
        this._defeatBoss();
      }
    }

    _destroyBossWing(wing) {
      if (!wing.alive) return;
      wing.alive = false;
      const wx = this.boss.x + wing.ox;
      const wy = this.boss.y + wing.oy;
      this.score += 1200 * this.combo;
      this.shake = 6;
      this.hitstop = 0.05;
      this.glitch = 0.5;
      this.audio.playExplosion('med');
      this.spawnBurst(wx, wy, '#ff9633', 18, 95);
      this.shockwaves.push({ x: wx, y: wy, r: 4, maxR: 34, col: '#fff1d0' });
      this.pickups.push({ x: wx, y: wy, vx: 0, vy: 28, type: 'pwr', life: 9 });
      this.spawnPopup(wx, wy - 8, '+1200', '#ffe7c4', 1);
    }

    _defeatBoss() {
      const b = this.boss;
      this.boss = null;
      this.score += 5000 * this.combo;
      this.combo = Math.min(8, this.combo + 2);
      this.comboTimer = 4.5;
      this.hitstop = 0.14;
      this.shake = 12;
      this.flash = 0.6;
      this.glitch = 1.0;
      this.audio.playExplosion('boss');
      this.audio.setMode('stage');

      // Cancel bullets into chips!
      for (const eb of this.enemyBullets) {
        this.pickups.push({ x: eb.x, y: eb.y, vx: 0, vy: -30, type: 'chip', life: 6, magnet: true });
      }
      this.enemyBullets.length = 0;

      // Cascading PSX explosions
      for (let i = 0; i < 6; i++) {
        const ox = (Math.random() - 0.5) * 60;
        const oy = (Math.random() - 0.5) * 32;
        this.spawnBurst(b.x + ox, b.y + oy, i % 2 ? '#ff9633' : '#fff1d0', 14, 120);
        this.shockwaves.push({ x: b.x + ox, y: b.y + oy, r: 4, maxR: 48, col: i % 2 ? '#38f2c4' : '#ff3e7f' });
      }
      this.pickups.push({ x: b.x - 14, y: b.y, vx: -14, vy: 22, type: 'hp', life: 10 });
      this.pickups.push({ x: b.x + 14, y: b.y, vx: 14, vy: 22, type: 'emp', life: 10 });

      // Advance sector & wave!
      this.wave++;
      this.waveSpawned = 0;
      this.waveTimer = 0;
      this.sectorIndex = (this.sectorIndex + 1) % SECTORS.length;
      this.spawnPopup(W / 2, H / 2 - 24, 'SECTOR CLEAR!', '#38f2c4', 2);
      this.spawnPopup(W / 2, H / 2 - 4, SECTORS[this.sectorIndex].name, '#ffe7c4', 1);
      this._emitState();
    }

    // ======================================================================
    // Entity Simulation & Collisions
    // ======================================================================
    _updateEntities(dt, attractOnly) {
      const p = this.player;

      // Player bullets
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const bl = this.playerBullets[i];
        if (bl.homing) {
          bl.life -= dt;
          if (bl.life <= 0) { this.playerBullets.splice(i, 1); continue; }
          let target = this.boss || this.enemies[0];
          let bestD = 9999;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - bl.x, e.y - bl.y);
            if (d < bestD) { bestD = d; target = e; }
          }
          if (target) {
            const ang = Math.atan2(target.y - bl.y, target.x - bl.x);
            bl.vx += Math.cos(ang) * 680 * dt;
            bl.vy += Math.sin(ang) * 680 * dt;
            const sp = Math.hypot(bl.vx, bl.vy);
            if (sp > 230) { bl.vx = (bl.vx / sp) * 230; bl.vy = (bl.vy / sp) * 230; }
          }
          if (Math.random() < 0.7) {
            this.particles.push({ x: bl.x, y: bl.y, vx: 0, vy: 20, life: 0.18, maxLife: 0.18, col: '#ff9633', size: 2 });
          }
        }
        bl.x += bl.vx * dt;
        bl.y += bl.vy * dt;
        if (bl.y < -12 || bl.y > H + 12 || bl.x < -12 || bl.x > W + 12) {
          this.playerBullets.splice(i, 1);
          continue;
        }

        // Hit enemies
        let consumed = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(bl.x - e.x, bl.y - e.y) < e.r + 3) {
            e.hp -= bl.dmg;
            e.hitFlash = 0.08;
            this.spawnBurst(bl.x, bl.y, '#fff1d0', 2, 48);
            if (!attractOnly) this.audio.playHit();
            if (e.hp <= 0) this._killEnemy(j, attractOnly);
            consumed = true;
            break;
          }
        }
        if (consumed) { this.playerBullets.splice(i, 1); continue; }

        // Hit boss & wings
        if (this.boss && !attractOnly) {
          for (const wing of this.boss.wings) {
            if (!wing.alive) continue;
            const wx = this.boss.x + wing.ox;
            const wy = this.boss.y + wing.oy;
            if (Math.hypot(bl.x - wx, bl.y - wy) < 16) {
              wing.hp -= bl.dmg;
              wing.hitFlash = 0.07;
              this.spawnBurst(bl.x, bl.y, '#ffe7c4', 2, 45);
              this.audio.playHit();
              if (wing.hp <= 0) this._destroyBossWing(wing);
              consumed = true;
              break;
            }
          }
          if (!consumed && Math.hypot(bl.x - this.boss.x, bl.y - this.boss.y) < 25) {
            this.boss.hp -= bl.dmg;
            this.boss.hitFlash = 0.06;
            this.spawnBurst(bl.x, bl.y, '#fff1d0', 2, 48);
            this.audio.playHit();
            consumed = true;
          }
          if (consumed) this.playerBullets.splice(i, 1);
        }
      }

      // Enemies
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.age += dt;
        if (e.hitFlash > 0) e.hitFlash -= dt;

        if (e.pattern === 'sine') {
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.age * 3.1 + e.seed) * 28;
        } else if (e.pattern === 'v') {
          e.y += e.vy * dt;
          e.x += Math.sin(e.age * 1.8) * 18 * dt;
        } else if (e.pattern === 'dive') {
          e.y += e.vy * dt;
          e.x += Math.cos(e.age * 2.4) * 52 * e.dir * dt;
        } else if (e.pattern === 'hover') {
          if (e.y < 54 + (e.seed % 34)) e.y += 42 * dt;
          else e.x += Math.sin(e.age * 1.4) * 28 * dt;
          if (e.age > 9.5) e.y -= 65 * dt;
        } else {
          e.y += 38 * dt;
        }

        // Enemy fire
        if (!attractOnly && e.y > 10 && e.y < H - 45) {
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            if (e.type === 'scout') {
              this.enemyBullets.push({
                x: e.x, y: e.y + 6, vx: Math.cos(ang) * 86, vy: Math.sin(ang) * 86, r: 3, col: '#ff3e7f',
              });
              e.fireCd = 2.0;
            } else if (e.type === 'slicer') {
              this.enemyBullets.push(
                { x: e.x, y: e.y + 8, vx: Math.cos(ang - 0.14) * 110, vy: Math.sin(ang - 0.14) * 110, r: 3, col: '#3ef7ff' },
                { x: e.x, y: e.y + 8, vx: Math.cos(ang + 0.14) * 110, vy: Math.sin(ang + 0.14) * 110, r: 3, col: '#3ef7ff' }
              );
              e.fireCd = 1.6;
            } else if (e.type === 'barge') {
              for (let k = -2; k <= 2; k++) {
                const a = ang + k * 0.24;
                this.enemyBullets.push({
                  x: e.x, y: e.y + 8, vx: Math.cos(a) * 82, vy: Math.sin(a) * 82, r: 3, col: '#ff9633',
                });
              }
              e.fireCd = 1.85;
            }
          }
        }

        // Direct hull collision
        if (!attractOnly && Math.hypot(e.x - p.x, e.y - p.y) < e.r + 3) {
          this._damagePlayer();
          this._killEnemy(i);
          continue;
        }

        if (e.y > H + 32 || e.y < -80) {
          this.enemies.splice(i, 1);
        }
      }

      // Enemy bullets + Graze detection
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -12 || b.x > W + 12 || b.y < -12 || b.y > H + 12) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
        if (!attractOnly) {
          const dist = Math.hypot(b.x - p.x, b.y - p.y);
          if (dist < b.r + 2.5) {
            this.enemyBullets.splice(i, 1);
            this._damagePlayer();
            continue;
          }
          // Graze bonus! Passing close charges EMP and bumps combo
          if (!b.grazed && dist < 17 && p.invuln <= 0) {
            b.grazed = true;
            this.grazeCount++;
            this.score += 40 * this.combo;
            p.empCharge += 7;
            if (p.empCharge >= 100 && p.emp < 3) {
              p.empCharge -= 100;
              p.emp++;
              this.spawnPopup(p.x, p.y - 18, '+1 EMP!', '#38f2c4', 1);
              this.audio.playPickup('emp');
            }
            this.audio.playGraze();
            this.spawnBurst((b.x + p.x) * 0.5, (b.y + p.y) * 0.5, '#5ce1e6', 3, 55);
          }
        }
      }

      // Pickups
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        pk.life -= dt;
        if (pk.magnet || Math.hypot(p.x - pk.x, p.y - pk.y) < 42) {
          const ang = Math.atan2(p.y - pk.y, p.x - pk.x);
          pk.vx = Math.cos(ang) * 195;
          pk.vy = Math.sin(ang) * 195;
        } else {
          pk.vy = Math.min(48, pk.vy + 45 * dt);
        }
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;

        if (!attractOnly && Math.hypot(p.x - pk.x, p.y - pk.y) < 13) {
          if (pk.type === 'chip') {
            this.score += 100 * this.combo;
            p.empCharge += 3;
            this.audio.playPickup('chip');
          } else if (pk.type === 'pwr') {
            if (p.tier < 3) {
              p.tier++;
              this.spawnPopup(p.x, p.y - 16, `PWR LV${p.tier}`, '#ff9633', 1);
            } else {
              this.score += 1000 * this.combo;
              this.spawnPopup(p.x, p.y - 16, 'MAX +1000', '#ffe7c4', 1);
            }
            this.audio.playPickup('pwr');
          } else if (pk.type === 'emp') {
            p.emp = Math.min(3, p.emp + 1);
            this.spawnPopup(p.x, p.y - 16, 'EMP +1', '#38f2c4', 1);
            this.audio.playPickup('emp');
          } else if (pk.type === 'hp') {
            p.hp = Math.min(p.maxHp, p.hp + 1);
            this.spawnPopup(p.x, p.y - 16, 'REPAIR', '#38f2c4', 1);
            this.audio.playPickup('hp');
          }
          this.pickups.splice(i, 1);
          continue;
        }

        if (pk.y > H + 16 || pk.life <= 0) {
          this.pickups.splice(i, 1);
        }
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.96;
        pt.vy *= 0.96;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // Shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.r += 115 * dt;
        if (sw.r >= sw.maxR) this.shockwaves.splice(i, 1);
      }

      // Wing trails
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        this.trail[i].y += 58 * dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }

      // Popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.life -= dt;
        pp.y -= 18 * dt;
        if (pp.life <= 0) this.popups.splice(i, 1);
      }
    }

    _killEnemy(idx, silent = false) {
      const e = this.enemies[idx];
      this.enemies.splice(idx, 1);

      const isHeavy = e.type === 'barge' || e.type === 'vault';
      this.spawnBurst(e.x, e.y, isHeavy ? '#ff9633' : '#ff5268', isHeavy ? 14 : 8, isHeavy ? 95 : 70);
      this.spawnBurst(e.x, e.y, '#fff1d0', 4, 48);
      this.shockwaves.push({ x: e.x, y: e.y, r: 3, maxR: isHeavy ? 28 : 16, col: isHeavy ? '#ffe7c4' : '#ff9633' });

      if (silent) return;

      this.kills++;
      this.combo = Math.min(8, this.combo + 1);
      this.comboTimer = 3.2;
      const pts = e.score * this.combo;
      this.score += pts;
      this.shake = Math.max(this.shake, isHeavy ? 4.5 : 1.8);
      this.audio.playExplosion(isHeavy ? 'med' : 'small');

      if (e.type === 'vault') {
        const dropType = this.player.tier < 3 ? 'pwr' : this.player.hp < this.player.maxHp ? 'hp' : 'emp';
        this.pickups.push({ x: e.x, y: e.y, vx: 0, vy: -22, type: dropType, life: 9 });
      } else if (Math.random() < (isHeavy ? 0.85 : 0.35)) {
        this.pickups.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 18, vy: -26, type: 'chip', life: 6 });
      }
      if (isHeavy) {
        this.spawnPopup(e.x, e.y - 6, `+${pts}`, '#ffe7c4', 1);
      }
    }

    _damagePlayer() {
      const p = this.player;
      if (p.invuln > 0 || this.state !== 'playing') return;

      p.hp--;
      p.invuln = 2.0;
      this.combo = 1;
      this.comboTimer = 0;
      this.hitstop = 0.09;
      this.shake = 10;
      this.flash = 0.45;
      this.glitch = 1.0;
      this.audio.playPlayerHit();
      this.spawnBurst(p.x, p.y, '#ff3e7f', 16, 110);
      this.shockwaves.push({ x: p.x, y: p.y, r: 4, maxR: 36, col: '#ff3e7f' });

      // Clear very close bullets for fairness
      this.enemyBullets = this.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 54);

      if (p.hp <= 0) {
        this.state = 'gameover';
        this.audio.setMode('off');
        this.spawnBurst(p.x, p.y, '#fff1d0', 28, 130);
        this.spawnBurst(p.x, p.y, '#ff9633', 20, 95);
        this._emitState();
      }
    }

    spawnBurst(x, y, col, count, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (0.3 + Math.random() * 0.7) * speed;
        const maxLife = 0.18 + Math.random() * 0.28;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          col,
          life: maxLife,
          maxLife,
          size: Math.random() > 0.6 ? 2 : 1,
        });
      }
    }

    spawnPopup(x, y, text, col = '#fff1d0', scale = 1) {
      this.popups.push({ x, y, text, col, scale, life: 1.05 });
    }

    // ======================================================================
    // Rendering (Native 320x240 PSX Framebuffer)
    // ======================================================================
    render() {
      const ctx = this.ctx;
      const sec = SECTORS[this.sectorIndex];
      const psxJitter = (this.crt.params.psx || 0.5) * 0.85;

      ctx.save();
      if (this.shake > 0.1) {
        ctx.translate(
          Math.round((Math.random() - 0.5) * this.shake * 1.4),
          Math.round((Math.random() - 0.5) * this.shake * 1.4)
        );
      }

      // 1. Dithered PSX deep orbital sky
      PSX.drawDitherGradient(ctx, 0, 0, W, H, sec.sky);

      // 2. Twinkling stars
      for (const s of this.stars) {
        const twinkle = 0.65 + 0.35 * Math.sin(this.time * 4 + s.phase);
        if (twinkle < 0.48) continue;
        ctx.fillStyle = s.col;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      }

      // 3. PSX 2.5D Orbital Megastructure Trench Floor
      this._renderTrench(ctx, sec, psxJitter);

      // 4. Dithered mid-layer atmospheric clouds
      for (const c of this.clouds) {
        PSX.drawDitherDisc(ctx, c.x, c.y, c.r, sec.cloud, 0.25);
      }

      // 5. Wingtip trails
      for (const t of this.trail) {
        ctx.fillStyle = t.life > 0.11 ? '#5ce1e6' : '#2a6f82';
        ctx.fillRect(Math.round(t.x), Math.round(t.y), 1, 2);
      }

      // 6. Player bullets (drawn underneath enemy bullets for crystal readability)
      for (const bl of this.playerBullets) {
        const w = bl.w || 2;
        ctx.fillStyle = bl.col;
        ctx.fillRect(Math.round(bl.x - w / 2), Math.round(bl.y - 5), w, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(bl.x), Math.round(bl.y - 4), 1, 5);
      }

      // 7. Pickups
      for (const pk of this.pickups) {
        const px = Math.round(pk.x);
        const py = Math.round(pk.y);
        const pulse = Math.sin(this.time * 10) > 0;
        if (pk.type === 'chip') {
          ctx.fillStyle = pulse ? '#fff1d0' : '#ff9633';
          ctx.fillRect(px - 2, py - 2, 4, 4);
          ctx.fillStyle = '#ff7b29';
          ctx.fillRect(px - 1, py - 1, 2, 2);
        } else {
          const c = pk.type === 'pwr' ? '#ff9633' : pk.type === 'emp' ? '#38f2c4' : '#5ce1e6';
          ctx.fillStyle = '#12182b';
          ctx.fillRect(px - 6, py - 5, 12, 10);
          ctx.strokeStyle = pulse ? '#fff1d0' : c;
          ctx.strokeRect(px - 6.5, py - 5.5, 13, 11);
          const lbl = pk.type === 'pwr' ? 'P' : pk.type === 'emp' ? 'E' : '+';
          PSX.drawText(ctx, lbl, px, py - 2, c, 1, 'center');
        }
      }

      // 8. Enemies (low-poly 2.5D faceted PSX meshes!)
      for (const e of this.enemies) {
        const flashW = e.hitFlash > 0;
        if (e.type === 'scout') {
          const wobble = Math.sin(e.age * 5) * 0.25;
          PSX.drawMesh3D(ctx, SCOUT_MESH, e.x, e.y, 0.2, wobble, Math.sin(e.age * 2) * 0.14, 1.0, psxJitter * 0.45, e.seed, flashW);
        } else if (e.type === 'slicer') {
          PSX.drawMesh3D(ctx, SLICER_MESH, e.x, e.y, 0.15, e.dir * 0.35, 0, 1.0, psxJitter * 0.5, e.seed, flashW);
        } else if (e.type === 'barge') {
          PSX.drawMesh3D(ctx, BARGE_MESH, e.x, e.y, 0.1, Math.sin(e.age * 1.6) * 0.14, 0, 1.05, psxJitter * 0.55, e.seed, flashW);
        } else if (e.type === 'vault') {
          PSX.drawMesh3D(ctx, VAULT_MESH, e.x, e.y, 0.2, e.age * 1.8, e.age * 0.7, 1.0, psxJitter * 0.4, e.seed, flashW);
        }
      }

      // 9. Boss (AEGIS-04 Dreadnought)
      if (this.boss) {
        this._renderBoss(ctx, psxJitter);
      }

      // 10. Player ship (VX-09)
      if (this.state !== 'gameover') {
        const p = this.player;
        const blink = p.invuln > 0 && Math.floor(this.time * 18) % 2 === 0;
        if (!blink) {
          // Thruster glow plume
          const flameH = 7 + Math.sin(p.thruster * 42) * 3;
          PSX.drawPoly(ctx, [
            [p.x - 4, p.y + 8],
            [p.x + 4, p.y + 8],
            [p.x, p.y + 8 + flameH],
          ], '#38f2c4');
          PSX.drawPoly(ctx, [
            [p.x - 2, p.y + 8],
            [p.x + 2, p.y + 8],
            [p.x, p.y + 6 + flameH * 0.65],
          ], '#fff8df');

          // Low-poly faceted hull with banking roll
          PSX.drawMesh3D(ctx, PLAYER_MESH, p.x, p.y, 0.08, p.roll, 0, 1.0, psxJitter * 0.3, 1, false);

          // Tiny glowing core hitbox indicator (brighter during Focus)
          if (p.focus || this.state === 'playing') {
            const cr = p.focus ? 2.5 : 1.5;
            ctx.fillStyle = p.focus ? '#38f2c4' : 'rgba(56,242,196,0.55)';
            ctx.beginPath();
            ctx.arc(Math.round(p.x), Math.round(p.y), cr, 0, Math.PI * 2);
            ctx.fill();
            if (p.focus) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
            }
          }
        }
      }

      // 11. Shockwaves & EMP Ring
      for (const sw of this.shockwaves) {
        ctx.strokeStyle = sw.col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.r), 0, Math.PI * 2);
        ctx.stroke();
      }
      if (this.empWave) {
        ctx.strokeStyle = '#38f2c4';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(Math.round(this.empWave.x), Math.round(this.empWave.y), Math.round(this.empWave.r), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fff8df';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.round(this.empWave.x), Math.round(this.empWave.y), Math.max(1, Math.round(this.empWave.r - 5)), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 12. Particles (crisp pixel bursts)
      for (const pt of this.particles) {
        ctx.fillStyle = pt.life / pt.maxLife > 0.45 ? pt.col : '#665b6e';
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }

      // 13. Enemy Bullets (TOP LAYER for unbeatable clarity!)
      const bPulse = Math.sin(this.time * 18) > 0;
      for (const b of this.enemyBullets) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        const r = b.r || 3;
        ctx.fillStyle = b.col;
        ctx.beginPath();
        ctx.arc(bx, by, r + (bPulse ? 0.5 : 0), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff8e7';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
      }

      // 14. Floating Pixel Popups
      for (const pp of this.popups) {
        PSX.drawText(ctx, pp.text, pp.x, pp.y, pp.col, pp.scale, 'center', '#0c1020');
      }

      // 15. Hit / EMP screen flash overlay
      if (this.flash > 0.02) {
        ctx.fillStyle = `rgba(255, 244, 214, ${Math.min(0.65, this.flash)})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();

      // 16. Diegetic Crisp Arcade HUD / Overlays
      if (this.state === 'title') {
        this._renderTitleOverlay(ctx);
      } else if (this.state === 'playing' || this.state === 'paused') {
        this._renderHUD(ctx, sec);
        if (this.warningTimer > 0) this._renderBossWarning(ctx);
        if (this.state === 'paused') this._renderPauseOverlay(ctx);
      } else if (this.state === 'gameover') {
        this._renderHUD(ctx, sec);
        this._renderGameOverOverlay(ctx);
      }
    }

    _renderTrench(ctx, sec, psxJitter) {
      // Side structural trench rails (perspective parallax corridors)
      const railW = 28;
      const scroll = this.scrollY % 32;

      // Subtle central deck grid lines
      ctx.fillStyle = sec.trench;
      ctx.fillRect(0, 0, railW, H);
      ctx.fillRect(W - railW, 0, railW, H);

      // Center recessed steel seam lines
      ctx.fillStyle = sec.panel;
      for (let y = -32; y < H + 32; y += 32) {
        const sy = Math.round(y + scroll);
        // Subtle deck cross-girders
        ctx.fillRect(railW, sy, W - railW * 2, 2);
        // Left & right armored wall blocks
        ctx.fillStyle = sec.panel;
        ctx.fillRect(0, sy, railW - 3, 28);
        ctx.fillRect(W - railW + 3, sy, railW - 3, 28);
        ctx.fillStyle = sec.panelHi;
        ctx.fillRect(2, sy + 2, railW - 8, 4);
        ctx.fillRect(W - railW + 6, sy + 2, railW - 8, 4);
        // Caution stripes every other panel
        if (Math.floor((this.scrollY - y) / 32) % 3 === 0) {
          ctx.fillStyle = sec.stripe;
          ctx.fillRect(railW - 5, sy + 8, 3, 12);
          ctx.fillRect(W - railW + 2, sy + 8, 3, 12);
        }
        // Subtle horizontal floor seams
        ctx.fillStyle = sec.panel;
      }

      // Faint vertical trench lanes
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(88, 0, 1, H);
      ctx.fillRect(160, 0, 1, H);
      ctx.fillRect(232, 0, 1, H);

      // Edge rails
      ctx.fillStyle = sec.rail;
      ctx.fillRect(railW - 1, 0, 2, H);
      ctx.fillRect(W - railW - 1, 0, 2, H);

      // Blinking side beacons
      const blinkOn = Math.floor(this.time * 4) % 2 === 0;
      for (const pr of this.props) {
        const py = Math.round(pr.y);
        const px = pr.side < 0 ? 11 : W - 13;
        if (pr.kind === 0 && blinkOn) {
          ctx.fillStyle = sec.beacon;
          ctx.fillRect(px, py, 3, 3);
        } else if (pr.kind === 1) {
          // Low-poly side pipe / turret silhouette
          PSX.drawPoly(ctx, [
            [pr.side < 0 ? 0 : W, py],
            [pr.side < 0 ? 22 : W - 22, py + 4],
            [pr.side < 0 ? 16 : W - 16, py + 12],
            [pr.side < 0 ? 0 : W, py + 14],
          ], sec.panelHi, sec.rail, psxJitter * 0.25, py);
        }
      }
    }

    _renderBoss(ctx, psxJitter) {
      const b = this.boss;

      // Sweeping plasma beam telegraph or active beam
      if (b.beamCharge > 0) {
        const flick = Math.floor(this.time * 24) % 2 === 0;
        ctx.fillStyle = flick ? 'rgba(255,62,127,0.45)' : 'rgba(255,241,208,0.28)';
        ctx.fillRect(Math.round(b.x - 10), Math.round(b.y + 16), 20, H - b.y);
        ctx.fillStyle = '#ff3e7f';
        ctx.fillRect(Math.round(b.x - 1), Math.round(b.y + 16), 2, H - b.y);
      } else if (b.beamActive > 0) {
        ctx.fillStyle = '#ff3e7f';
        ctx.fillRect(Math.round(b.x - 13), Math.round(b.y + 16), 26, H - b.y);
        ctx.fillStyle = '#fff8df';
        ctx.fillRect(Math.round(b.x - 7), Math.round(b.y + 16), 14, H - b.y);
      }

      // Connecting struts to wing pods
      ctx.fillStyle = '#3b455c';
      for (const wing of b.wings) {
        if (!wing.alive) continue;
        ctx.fillRect(Math.round(Math.min(b.x, b.x + wing.ox)), Math.round(b.y - 2), Math.abs(wing.ox), 6);
        PSX.drawMesh3D(
          ctx, BOSS_WING_MESH, b.x + wing.ox, b.y + wing.oy,
          0.1, Math.sin(b.age * 2) * 0.1, 0, 0.92, psxJitter * 0.45, 3, wing.hitFlash > 0
        );
      }

      // Main armored Dreadnought hull
      PSX.drawMesh3D(
        ctx, BOSS_BODY_MESH, b.x, b.y,
        0.08, Math.sin(b.age * 1.1) * 0.08, 0, 1.0, psxJitter * 0.5, b.seed, b.hitFlash > 0
      );

      // Pulsing core eye
      const pulse = 3.5 + Math.sin(this.time * 12) * 1.2;
      ctx.fillStyle = '#fff8df';
      ctx.beginPath();
      ctx.arc(Math.round(b.x), Math.round(b.y + 8), pulse, 0, Math.PI * 2);
      ctx.fill();

      // Boss HP bar across top of screen
      const bw = 180;
      const bx = Math.round((W - bw) / 2);
      const by = 22;
      const ratio = Math.max(0, b.hp / b.maxHp);
      ctx.fillStyle = '#120e1f';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = ratio > 0.35 ? '#ff3e7f' : '#ff9633';
      ctx.fillRect(bx, by, Math.round(bw * ratio), 5);
      PSX.drawText(ctx, 'AEGIS-04', W / 2, by - 7, '#ff3e7f', 1, 'center', '#0c0916');
    }

    _renderBossWarning(ctx) {
      const flash = Math.floor(this.time * 10) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(255,46,98,0.28)' : 'rgba(20,8,20,0.45)';
      ctx.fillRect(0, H / 2 - 22, W, 44);
      ctx.fillStyle = '#ff3e7f';
      ctx.fillRect(0, H / 2 - 22, W, 2);
      ctx.fillRect(0, H / 2 + 20, W, 2);
      PSX.drawText(ctx, 'WARNING', W / 2, H / 2 - 12, flash ? '#fff8df' : '#ff3e7f', 2, 'center', '#1c0612');
      PSX.drawText(ctx, 'AEGIS-04 APPROACHING', W / 2, H / 2 + 8, '#ff9633', 1, 'center', '#1c0612');
    }

    _renderHUD(ctx, sec) {
      // NTSC CRT overscan safe-zone margins so HUD stays razor-sharp inside barrel curve
      const lx = 16;
      const rx = W - 16;
      const ty = 11;
      const by = H - 19;

      // Top minimal bar
      PSX.drawText(ctx, `SCORE ${String(this.score).padStart(7, '0')}`, lx, ty, '#fff1d0', 1, 'left', '#0b0e1e');
      PSX.drawText(ctx, `HI ${String(this.highScore).padStart(7, '0')}`, rx, ty, '#c6d5eb', 1, 'right', '#0b0e1e');

      // Combo badge
      if (this.combo > 1) {
        const cx = lx, cy = ty + 10;
        PSX.drawText(ctx, `x${this.combo}`, cx, cy, '#38f2c4', 1, 'left', '#0b0e1e');
        const fill = Math.max(0, Math.min(1, this.comboTimer / 3.2));
        ctx.fillStyle = '#1b2438';
        ctx.fillRect(cx + 16, cy + 1, 28, 3);
        ctx.fillStyle = '#38f2c4';
        ctx.fillRect(cx + 16, cy + 1, Math.round(28 * fill), 3);
      }

      // Sector / Wave tag (top center when no boss)
      if (!this.boss) {
        PSX.drawText(ctx, `S${this.sectorIndex + 1}-W${this.wave}`, W / 2, ty, sec.beacon, 1, 'center', '#0b0e1e');
      }

      // Bottom left: Hull integrity pips
      const p = this.player;
      PSX.drawText(ctx, 'HULL', lx, by, '#c8d7eb', 1, 'left', '#0b0e1e');
      for (let i = 0; i < p.maxHp; i++) {
        ctx.fillStyle = i < p.hp ? (p.hp === 1 ? '#ff3e7f' : '#38f2c4') : '#232e47';
        ctx.fillRect(lx + 26 + i * 9, by, 7, 5);
      }

      // Bottom right: Weapon tier & EMP pips
      PSX.drawText(ctx, `LV${p.tier}`, rx - 74, by, '#ff9633', 1, 'right', '#0b0e1e');
      PSX.drawText(ctx, 'EMP', rx - 38, by, '#5ce1e6', 1, 'right', '#0b0e1e');
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < p.emp ? '#5ce1e6' : '#232e47';
        ctx.fillRect(rx - 33 + i * 11, by, 9, 5);
      }
      // Subtle EMP charge micro-bar
      ctx.fillStyle = '#1b2438';
      ctx.fillRect(rx - 33, by + 7, 31, 2);
      ctx.fillStyle = '#ff9633';
      ctx.fillRect(rx - 33, by + 7, Math.round(31 * (p.empCharge / 100)), 2);
    }

    _renderTitleOverlay(ctx) {
      // Soft atmospheric scrim for crisp title pop
      ctx.fillStyle = 'rgba(10, 14, 28, 0.34)';
      ctx.fillRect(0, 0, W, H);

      // Top micro-telemetry header
      PSX.drawText(ctx, 'NTSC-J 60HZ // PX-970', 10, 8, '#7b8ead', 1, 'left');
      PSX.drawText(ctx, `HI ${String(this.highScore).padStart(7, '0')}`, W - 10, 8, '#ff9633', 1, 'right');

      // Hero title emblem with PSX drop shadow
      const titleY = 58 + Math.round(Math.sin(this.time * 2.2) * 2);
      PSX.drawText(ctx, 'VEXIL', W / 2, titleY, '#ff7b29', 4, 'center', '#1b0d1f', 2);
      PSX.drawText(ctx, 'VEXIL', W / 2, titleY - 1, '#fff1d0', 4, 'center', null, 2);

      // Accent rule + subtitle
      ctx.fillStyle = '#38f2c4';
      ctx.fillRect(W / 2 - 64, titleY + 26, 128, 2);
      PSX.drawText(ctx, '// 97 ZERO ORBIT', W / 2, titleY + 33, '#38f2c4', 1, 'center', '#0c1020');

      // Blinking arcade prompt
      const blink = Math.floor(this.time * 2.8) % 2 === 0;
      if (blink) {
        PSX.drawText(ctx, 'PRESS START / SPACE', W / 2, 162, '#fff1d0', 1, 'center', '#0b0e1e');
      }

      // Bottom arcade credit line
      PSX.drawText(ctx, 'WASD/DRAG : MOVE  X : EMP', W / 2, H - 22, '#9eb0cf', 1, 'center', '#0b0e1e');
      PSX.drawText(ctx, '(C) 2026 AAYJAYZEE', W / 2, H - 11, '#7588a8', 1, 'center');
    }

    _renderPauseOverlay(ctx) {
      ctx.fillStyle = 'rgba(8, 12, 24, 0.62)';
      ctx.fillRect(0, 0, W, H);
      PSX.drawText(ctx, 'PAUSED', W / 2, H / 2 - 14, '#fff1d0', 3, 'center', '#0c1020');
      PSX.drawText(ctx, 'PRESS P TO RESUME', W / 2, H / 2 + 16, '#38f2c4', 1, 'center');
    }

    _renderGameOverOverlay(ctx) {
      ctx.fillStyle = 'rgba(18, 8, 20, 0.64)';
      ctx.fillRect(0, 0, W, H);
      PSX.drawText(ctx, 'SIGNAL LOST', W / 2, 68, '#ff3e7f', 2, 'center', '#14050e');
      PSX.drawText(ctx, `SCORE ${String(this.score).padStart(7, '0')}`, W / 2, 102, '#fff1d0', 1, 'center');
      PSX.drawText(ctx, `HIGH  ${String(this.highScore).padStart(7, '0')}`, W / 2, 114, '#ff9633', 1, 'center');
      PSX.drawText(ctx, `WAVE ${this.wave}  KILLS ${this.kills}  GRAZE ${this.grazeCount}`, W / 2, 128, '#9eb0cf', 1, 'center');

      if (Math.floor(this.time * 3) % 2 === 0) {
        PSX.drawText(ctx, 'PRESS SPACE / TAP TO RETRY', W / 2, 162, '#38f2c4', 1, 'center');
      }
    }
  }

  window.VexilGame = VexilGame;
})();
