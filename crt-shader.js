/* ==========================================================================
   VEXIL // 97 — WebGL CRT + PSX Post-Processing Shader
   Pure WebGL 1.0 (GLSL ES 1.00) compatible for universal hardware support.
   Features:
   - Barrel bulge curvature with rounded superellipse glass mask
   - Dynamic glass specular reflection & recessed bezel shadow
   - Ordered Bayer 4x4 dithering + 15-bit PSX RGB555 color quantization
   - Scanlines with beam bloom (bright pixels widen scanline aperture)
   - Trinitron-style RGB aperture grille shadow mask (DPR-aware)
   - Multi-tap phosphor halation bloom
   - Radial chromatic aberration & hit/EMP glitch sync tearing
   - Analog TV snow noise, rolling hum bar, subtle VHS jitter
   - Authentic CRT tube power-on warmup expansion
   ========================================================================== */

class CRTShaderPipeline {
  constructor(displayCanvas, sourceCanvas) {
    this.displayCanvas = displayCanvas;
    this.sourceCanvas = sourceCanvas;
    this.enabled = true;
    this.gl = null;
    this.program = null;
    this.texture = null;
    this.uniforms = {};
    this.startTime = performance.now();

    // Fixed authentic vintage CRT television calibration
    this.params = {
      curve: 0.68,      // Classic bulging CRT glass dome
      crt: 0.72,        // Warm scanlines + RGB aperture grille
      noise: 0.42,      // Analog RF snow + rolling hum bar + ghosting
      psx: 0.68,        // Ordered Bayer 4x4 dithering + 15-bit PSX color
      glitch: 0.0,      // Dynamic transient spike (damage / EMP / boss)
      power: 1.0,       // CRT warmup state (0 = off, 1 = fully lit)
      bloom: 0.64,      // Phosphor halation glow
      tint: [0.22, 0.95, 0.77], // Live ambient bounce reflection
    };

    this._initWebGL();
  }

  _initWebGL() {
    const opts = {
      alpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    };
    const gl =
      this.displayCanvas.getContext('webgl', opts) ||
      this.displayCanvas.getContext('experimental-webgl', opts);

    if (!gl) {
      this.enabled = false;
      this.ctx2d = this.displayCanvas.getContext('2d');
      return;
    }

    const vertSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        vUv.y = 1.0 - vUv.y;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;

    const fragSrc = `
      precision highp float;

      varying vec2 vUv;

      uniform sampler2D uTex;
      uniform vec2 uResolution;
      uniform vec2 uSourceRes;
      uniform float uTime;
      uniform float uCurve;
      uniform float uCrt;
      uniform float uNoise;
      uniform float uPsx;
      uniform float uGlitch;
      uniform float uPower;
      uniform float uBloom;

      // Fast deterministic hash for grain & scanline jitter
      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float hash1(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      // GLSL ES 1.00 compatible 4x4 Bayer matrix (-0.5..0.5)
      float bayer2(vec2 a) {
        a = floor(a);
        return fract(a.x * 0.5 + a.y * a.y * 0.75);
      }

      float bayer4(vec2 a) {
        return (bayer2(a * 0.5) * 0.25 + bayer2(a)) - 0.5;
      }

      // Curved CRT barrel mapping (slightly pulls corners in for authentic bulge)
      vec2 barrelDistort(vec2 uv, float amount) {
        vec2 c = uv - 0.5;
        float k = amount * 0.28;
        // Scale down slightly so warped edges reveal the rounded bezel nicely
        float scale = 1.0 + amount * 0.055;
        c *= scale;
        float r2 = dot(c * vec2(1.0, 0.92), c * vec2(1.0, 0.92));
        vec2 warped = c * (1.0 + k * r2 + (k * 0.35) * r2 * r2);
        return warped + 0.5;
      }

      // Rounded superellipse tube glass SDF
      float tubeMask(vec2 uv, float cornerRadius) {
        vec2 q = abs(uv - 0.5) * 2.0;
        vec2 d = q - (vec2(1.0) - cornerRadius);
        vec2 outside = max(d, 0.0);
        float dist = length(outside) + min(max(d.x, d.y), 0.0) - cornerRadius;
        return dist;
      }

      // Quantize RGB with ordered Bayer dithering (PSX RGB555 vibe)
      vec3 psxQuantize(vec3 col, vec2 srcCoord, float strength) {
        if (strength <= 0.01) return col;
        float dither = bayer4(srcCoord);
        float levels = mix(64.0, 22.0, strength); // 22 levels feels crisp & authentically PS1
        vec3 dithered = col + dither * (1.0 / levels) * (0.85 * strength);
        vec3 q = floor(clamp(dithered, 0.0, 1.0) * levels + 0.5) / levels;
        return mix(col, q, strength * 0.88);
      }

      // Sample source with crisp near-pixel sharpness + subtle horizontal bleed
      vec3 sampleCRT(vec2 uv, float chroma) {
        // Subtle pixel-edge antialiasing to mimic analog DAC bandwidth without losing PSX crunch
        vec2 texel = 1.0 / uSourceRes;
        vec2 p = uv * uSourceRes;
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec2 snapped = (floor(p) + mix(f, step(0.5, f), 0.25)) * texel;

        vec2 dir = (uv - 0.5);
        vec2 off = dir * chroma;

        float r = texture2D(uTex, clamp(snapped + off, 0.001, 0.999)).r;
        float g = texture2D(uTex, clamp(snapped, 0.001, 0.999)).g;
        float b = texture2D(uTex, clamp(snapped - off * 1.15, 0.001, 0.999)).b;
        return vec3(r, g, b);
      }

      // Multi-tap phosphor halation bloom
      vec3 sampleBloom(vec2 uv) {
        vec2 texel = 1.0 / uSourceRes;
        vec3 sum = vec3(0.0);
        // Tight cross + diagonal taps (fast and warm)
        sum += texture2D(uTex, clamp(uv + vec2( texel.x * 1.5, 0.0), 0.0, 1.0)).rgb * 0.16;
        sum += texture2D(uTex, clamp(uv + vec2(-texel.x * 1.5, 0.0), 0.0, 1.0)).rgb * 0.16;
        sum += texture2D(uTex, clamp(uv + vec2(0.0,  texel.y * 1.5), 0.0, 1.0)).rgb * 0.14;
        sum += texture2D(uTex, clamp(uv + vec2(0.0, -texel.y * 1.5), 0.0, 1.0)).rgb * 0.14;

        sum += texture2D(uTex, clamp(uv + vec2( texel.x * 3.0,  texel.y * 2.5), 0.0, 1.0)).rgb * 0.09;
        sum += texture2D(uTex, clamp(uv + vec2(-texel.x * 3.0,  texel.y * 2.5), 0.0, 1.0)).rgb * 0.09;
        sum += texture2D(uTex, clamp(uv + vec2( texel.x * 3.0, -texel.y * 2.5), 0.0, 1.0)).rgb * 0.09;
        sum += texture2D(uTex, clamp(uv + vec2(-texel.x * 3.0, -texel.y * 2.5), 0.0, 1.0)).rgb * 0.09;

        // Soft highlight threshold so bloom pops on lasers, sparks & HUD
        vec3 bright = max(sum - vec3(0.18), vec3(0.0));
        return bright * 1.35;
      }

      void main() {
        vec2 rawUv = vUv;

        // Apply CRT power-on collapse / expansion
        float pwr = clamp(uPower, 0.0, 1.0);
        vec2 powerUv = rawUv - 0.5;
        float hOpen = smoothstep(0.0, 0.36, pwr);
        float vOpen = smoothstep(0.28, 0.92, pwr);
        float beamFlash = (1.0 - smoothstep(0.25, 0.95, pwr)) * step(0.01, pwr);
        powerUv.x /= max(hOpen, 0.002);
        powerUv.y /= max(vOpen, 0.002);
        powerUv += 0.5;

        // Barrel bulge distortion
        vec2 uv = barrelDistort(rawUv, uCurve);
        vec2 sampleUv = barrelDistort(powerUv, uCurve);

        // Glass tube mask (uses rawUv curvature for solid frame)
        float radius = mix(0.035, 0.14, uCurve);
        float maskDist = tubeMask(uv, radius);
        float inside = 1.0 - smoothstep(-0.008, 0.012, maskDist);

        // Outside glass = deep recessed bezel shadow
        if (inside < 0.002) {
          vec3 bezel = vec3(0.025, 0.028, 0.036);
          float rimGlow = exp(-max(maskDist, 0.0) * 52.0) * 0.08 * pwr;
          gl_FragColor = vec4(bezel + vec3(0.18, 0.24, 0.28) * rimGlow, 1.0);
          return;
        }

        // Composite horizontal sync jitter & glitch tearing
        float row = floor(sampleUv.y * uSourceRes.y);
        float jitterBand = step(0.985, hash1(floor(uTime * 16.0) + floor(row * 0.12)));
        float glitchWave = sin(sampleUv.y * 42.0 + uTime * 38.0) * uGlitch * 0.014;
        float tearSlice = step(0.76, hash1(floor(uTime * 28.0) + floor(row * 0.06))) * uGlitch * 0.045;
        float signFlip = hash1(floor(uTime * 24.0) + row) * 2.0 - 1.0;

        float xJitter = 0.0;
        xJitter += (hash1(uTime * 19.0 + row) - 0.5) * 0.004 * uNoise * jitterBand;
        xJitter += glitchWave + tearSlice * signFlip;

        // Subtle composite color wobble near screen corners
        sampleUv.x += xJitter;

        // Chromatic aberration stronger near edges + glitch spike
        float edgeDist = length((uv - 0.5) * 2.0);
        float chroma = (0.0014 + edgeDist * edgeDist * 0.0038) * (0.4 + 0.6 * uCrt) + uGlitch * 0.014;

        // Power-on cutoff outside beam line
        float inBeam =
          step(0.0, sampleUv.x) * step(sampleUv.x, 1.0) *
          step(0.0, sampleUv.y) * step(sampleUv.y, 1.0);

        vec3 col = sampleCRT(sampleUv, chroma);
        vec3 bloom = sampleBloom(sampleUv) * (0.45 + uBloom * 0.9);

        // Add subtle analog signal smear (rightward ghost)
        vec3 ghost = texture2D(uTex, clamp(sampleUv - vec2(0.0045, 0.0), 0.0, 1.0)).rgb;
        col = mix(col, col + ghost * 0.14, uNoise * 0.45);

        // Combine base + phosphor bloom before masking
        vec3 lit = col + bloom * 0.72;

        // PSX 15-bit quantization + Bayer 4x4 ordered dithering
        vec2 srcCoord = sampleUv * uSourceRes;
        lit = psxQuantize(lit, srcCoord, uPsx);

        // Authentic CRT beam scanlines (bright pixels swell the beam!)
        float scanPhase = sampleUv.y * uSourceRes.y * 3.14159265;
        float scanSin = abs(sin(scanPhase));
        float luma = dot(lit, vec3(0.299, 0.587, 0.114));
        float beamWidth = mix(0.46, 0.98, clamp(luma * 1.15, 0.0, 1.0));
        float scanline = mix(1.0, mix(0.54, 1.04, pow(scanSin, 1.0 - beamWidth * 0.55)), uCrt);
        lit *= scanline;

        // Trinitron vertical RGB aperture grille (scaled smoothly to display px)
        vec2 px = gl_FragCoord.xy;
        float triad = mod(px.x, 3.0);
        vec3 grille = vec3(1.0);
        if (triad < 1.0)      grille = vec3(1.10, 0.88, 0.90);
        else if (triad < 2.0) grille = vec3(0.88, 1.10, 0.90);
        else                  grille = vec3(0.90, 0.88, 1.12);
        // Slightly fade grille on ultra-bright explosions so highlights stay clean
        float grilleStrength = uCrt * 0.30 * (1.0 - luma * 0.35);
        lit *= mix(vec3(1.0), grille, grilleStrength);

        // Rolling 60Hz hum bar & subtle analog flicker
        float humPos = fract(uTime * 0.085);
        float humDist = abs(fract(uv.y - humPos + 0.5) - 0.5);
        float humBar = smoothstep(0.14, 0.0, humDist) * 0.08 * uNoise;
        lit *= (1.0 + humBar);

        // Animated TV static / composite snow noise
        float grain = hash(px + vec2(uTime * 117.3, uTime * 271.7)) - 0.5;
        float coarse = hash(floor(srcCoord * vec2(0.5, 1.0)) + vec2(floor(uTime * 24.0) * 17.0, 3.0)) - 0.5;
        float snowStrength = uNoise * 0.14 + uGlitch * 0.22;
        lit += vec3(grain * 0.72 + coarse * 0.28) * snowStrength;

        // Rare horizontal VHS/signal static stripe
        float stripeTime = floor(uTime * 10.0);
        float stripeY = hash1(stripeTime * 13.7);
        float stripe = smoothstep(0.012, 0.0, abs(uv.y - stripeY)) * step(0.84, hash1(stripeTime * 5.3));
        lit += vec3(grain * 0.35 + 0.12) * stripe * uNoise * 1.4;

        // Color grading: warm punchy phosphor contrast + deep indigo blacks
        lit = pow(max(lit, vec3(0.0)), vec3(0.95));
        lit += vec3(0.012, 0.016, 0.026) * (1.0 - luma); // tiny glass floor lift
        lit = lit * 1.08;

        // Apply power-on beam mask & hot phosphor flash
        vec3 beamLine = vec3(0.75, 0.98, 0.95) * exp(-abs(rawUv.y - 0.5) * mix(90.0, 4.0, vOpen)) * beamFlash * 2.2;
        lit = lit * inBeam + beamLine * smoothstep(0.0, 0.5, pwr);

        // Curved glass vignette + recessed inner bezel shadow
        float edgeVig = smoothstep(-0.02, 0.14, -maskDist);
        float cornerVig = 1.0 - smoothstep(0.84, 1.62, edgeDist) * (0.24 + 0.22 * uCurve);
        lit *= mix(0.32, 1.0, edgeVig) * cornerVig;

        // Subtle curved glass dome specular reflection (top-left sheen + bottom rim)
        float glassGlow = exp(-pow(length((uv - vec2(0.24, 0.14)) * vec2(1.05, 1.95)), 2.0) * 5.2);
        float glassArc = smoothstep(0.06, 0.0, abs(uv.y - (0.08 + pow(uv.x - 0.32, 2.0) * 0.25))) * smoothstep(0.65, 0.05, uv.x);
        float specStrength = (0.042 + uCurve * 0.045) * (0.55 + 0.45 * pwr);
        lit += vec3(0.82, 0.92, 1.0) * (glassGlow * 0.72 + glassArc * 0.18) * specStrength;

        // Subtle lower-right rim bounce
        float rimBounce = exp(-max(-maskDist, 0.0) * 28.0) * smoothstep(0.2, 1.0, uv.x + uv.y * 0.7);
        lit += vec3(0.18, 0.32, 0.36) * rimBounce * 0.065;

        // Mask cleanly into the rounded glass bezel
        vec3 finalRgb = mix(vec3(0.022, 0.025, 0.032), lit, inside);
        gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), 1.0);
      }
    `;

    const vs = this._compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) {
      this.enabled = false;
      this.ctx2d = this.displayCanvas.getContext('2d');
      return;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('CRT shader link failed:', gl.getProgramInfoLog(prog));
      this.enabled = false;
      this.ctx2d = this.displayCanvas.getContext('2d');
      return;
    }

    this.gl = gl;
    this.program = prog;

    // Fullscreen quad
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Texture from low-res PSX canvas
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.texture = tex;

    // Cache uniform locations
    const names = [
      'uTex', 'uResolution', 'uSourceRes', 'uTime',
      'uCurve', 'uCrt', 'uNoise', 'uPsx', 'uGlitch', 'uPower', 'uBloom'
    ];
    for (const name of names) {
      this.uniforms[name] = gl.getUniformLocation(prog, name);
    }
  }

  _compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  resize() {
    const rect = this.displayCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.displayCanvas.width !== w || this.displayCanvas.height !== h) {
      this.displayCanvas.width = w;
      this.displayCanvas.height = h;
    }
  }

  render(nowMs) {
    this.resize();
    if (!this.enabled || !this.gl) {
      if (this.ctx2d) {
        this.ctx2d.imageSmoothingEnabled = false;
        this.ctx2d.drawImage(
          this.sourceCanvas,
          0, 0,
          this.displayCanvas.width,
          this.displayCanvas.height
        );
      }
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, this.displayCanvas.width, this.displayCanvas.height);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.sourceCanvas
    );

    const t = (nowMs - this.startTime) * 0.001;
    gl.uniform1i(this.uniforms.uTex, 0);
    gl.uniform2f(this.uniforms.uResolution, this.displayCanvas.width, this.displayCanvas.height);
    gl.uniform2f(this.uniforms.uSourceRes, this.sourceCanvas.width, this.sourceCanvas.height);
    gl.uniform1f(this.uniforms.uTime, t);
    gl.uniform1f(this.uniforms.uCurve, this.params.curve);
    gl.uniform1f(this.uniforms.uCrt, this.params.crt);
    gl.uniform1f(this.uniforms.uNoise, this.params.noise);
    gl.uniform1f(this.uniforms.uPsx, this.params.psx);
    gl.uniform1f(this.uniforms.uGlitch, this.params.glitch);
    gl.uniform1f(this.uniforms.uPower, this.params.power);
    gl.uniform1f(this.uniforms.uBloom, this.params.bloom);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
