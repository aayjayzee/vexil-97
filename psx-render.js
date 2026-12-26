/* ==========================================================================
   VEXIL // 97 — Low-Res PSX Software Renderer Helpers (320 x 240)
   Provides:
   - Vertex snapping / GTE wobble jitter
   - 2.5D faceted polygon projection with directional flat shading
   - Pre-baked Bayer 4x4 ordered dither patterns
   - Crisp built-in 5x7 arcade bitmap pixel font (zero external font deps)
   ========================================================================== */

const PSX = (() => {
  // 4x4 Bayer threshold matrix (0..15)
  const BAYER4 = [
    [0,  8,  2,  10],
    [12, 4,  14, 6],
    [3,  11, 1,  9],
    [15, 7,  13, 5],
  ];

  // Crisp 3x5 / 5x5 arcade pixel glyphs (uppercase, digits, punctuation)
  const FONT = {
    'A': ['01110','10001','11111','10001','10001'],
    'B': ['11110','10001','11110','10001','11110'],
    'C': ['01111','10000','10000','10000','01111'],
    'D': ['11110','10001','10001','10001','11110'],
    'E': ['11111','10000','11110','10000','11111'],
    'F': ['11111','10000','11110','10000','10000'],
    'G': ['01111','10000','10111','10001','01111'],
    'H': ['10001','10001','11111','10001','10001'],
    'I': ['111','010','010','010','111'],
    'J': ['00111','00010','00010','10010','01100'],
    'K': ['10001','10010','11100','10010','10001'],
    'L': ['10000','10000','10000','10000','11111'],
    'M': ['10001','11011','10101','10001','10001'],
    'N': ['10001','11001','10101','10011','10001'],
    'O': ['01110','10001','10001','10001','01110'],
    'P': ['11110','10001','11110','10000','10000'],
    'Q': ['01110','10001','10101','10010','01101'],
    'R': ['11110','10001','11110','10010','10001'],
    'S': ['01111','10000','01110','00001','11110'],
    'T': ['11111','00100','00100','00100','00100'],
    'U': ['10001','10001','10001','10001','01110'],
    'V': ['10001','10001','10001','01010','00100'],
    'W': ['10001','10001','10101','11011','10001'],
    'X': ['10001','01010','00100','01010','10001'],
    'Y': ['10001','01010','00100','00100','00100'],
    'Z': ['11111','00010','00100','01000','11111'],
    '0': ['01110','10011','10101','11001','01110'],
    '1': ['010','110','010','010','111'],
    '2': ['11110','00001','01110','10000','11111'],
    '3': ['11110','00001','01110','00001','11110'],
    '4': ['10010','10010','11111','00010','00010'],
    '5': ['11111','10000','11110','00001','11110'],
    '6': ['01111','10000','11110','10001','01110'],
    '7': ['11111','00001','00010','00100','00100'],
    '8': ['01110','10001','01110','10001','01110'],
    '9': ['01110','10001','01111','00001','11110'],
    ':': ['0','1','0','1','0'],
    '.': ['0','0','0','0','1'],
    ',': ['0','0','0','1','1'],
    '-': ['000','000','111','000','000'],
    '+': ['000','010','111','010','000'],
    '/': ['001','001','010','100','100'],
    '!': ['1','1','1','0','1'],
    '?': ['1110','0001','0110','0000','0100'],
    '[': ['11','10','10','10','11'],
    ']': ['11','01','01','01','11'],
    '%': ['1001','0010','0100','1001','0000'],
    '×': ['000','101','010','101','000'],
    'x': ['000','101','010','101','000'],
    ' ': ['00','00','00','00','00'],
    '>': ['100','010','001','010','100'],
    '<': ['001','010','100','010','001'],
    '_': ['000','000','000','000','111'],
    '=': ['000','111','000','111','000'],
  };

  function snap(v, grid = 1) {
    return Math.round(v / grid) * grid;
  }

  // Subtle PS1 GTE fixed-point vertex jitter
  function jitter(v, amount, seed) {
    if (amount <= 0) return Math.round(v);
    const w = Math.sin(seed * 12.9898) * 43758.5453;
    const j = (w - Math.floor(w) - 0.5) * 2.0 * amount;
    return Math.round(v + j);
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function shadeColor(rgb, factor) {
    const r = Math.max(0, Math.min(255, Math.round(rgb[0] * factor)));
    const g = Math.max(0, Math.min(255, Math.round(rgb[1] * factor)));
    const b = Math.max(0, Math.min(255, Math.round(rgb[2] * factor)));
    return `rgb(${r},${g},${b})`;
  }

  // Create a cached 4x4 Bayer dithered band pattern for PSX-style skies/smoke/shadows
  const patternCache = new Map();
  function getDitherPattern(ctx, colorHex, density01) {
    const level = Math.max(0, Math.min(16, Math.round(density01 * 16)));
    const key = `${colorHex}_${level}`;
    if (patternCache.has(key)) return patternCache.get(key);

    const pCanvas = document.createElement('canvas');
    pCanvas.width = 4;
    pCanvas.height = 4;
    const pCtx = pCanvas.getContext('2d');
    pCtx.fillStyle = colorHex;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (BAYER4[y][x] < level) {
          pCtx.fillRect(x, y, 1, 1);
        }
      }
    }
    const pat = ctx.createPattern(pCanvas, 'repeat');
    patternCache.set(key, pat);
    return pat;
  }

  // Draw a faceted PSX polygon with snapped vertices & optional stroke
  function drawPoly(ctx, pts, fill, stroke = null, jitterAmt = 0.0, seed = 0) {
    if (pts.length < 3) return;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = jitter(pts[i][0], jitterAmt, seed + i * 3.17);
      const y = jitter(pts[i][1], jitterAmt, seed + i * 7.31 + 1.9);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Rotate a 3D point around Y (roll) and X (pitch) and Z (yaw)
  function projectPoint(pt, rx, ry, rz, cx, cy, scale = 1, fov = 140) {
    let [x, y, z] = pt;

    // Yaw (Z)
    if (rz) {
      const c = Math.cos(rz), s = Math.sin(rz);
      const nx = x * c - y * s;
      const ny = x * s + y * c;
      x = nx; y = ny;
    }
    // Roll (Y)
    if (ry) {
      const c = Math.cos(ry), s = Math.sin(ry);
      const nx = x * c + z * s;
      const nz = -x * s + z * c;
      x = nx; z = nz;
    }
    // Pitch (X)
    if (rx) {
      const c = Math.cos(rx), s = Math.sin(rx);
      const ny = y * c - z * s;
      const nz = y * s + z * c;
      y = ny; z = nz;
    }

    const persp = fov / Math.max(24, fov + z);
    return {
      x: cx + x * scale * persp,
      y: cy + y * scale * persp,
      z,
    };
  }

  // Render a flat-shaded low-poly 3D mesh with painter's sort & PSX vertex snapping
  function drawMesh3D(ctx, mesh, cx, cy, rx, ry, rz, scale, jitterAmt, seed, flashWhite = false, outline = null) {
    const verts = mesh.verts.map((v) => projectPoint(v, rx, ry, rz, cx, cy, scale));
    const lightDir = [-0.45, -0.65, -0.61]; // Top-left key light

    const drawList = [];
    for (let i = 0; i < mesh.faces.length; i++) {
      const f = mesh.faces[i];
      const idx = f.i;
      const p0 = verts[idx[0]];
      const p1 = verts[idx[1]];
      const p2 = verts[idx[2]];

      // 2D cross product for simple back-face culling if enabled
      const ax = p1.x - p0.x, ay = p1.y - p0.y;
      const bx = p2.x - p0.x, by = p2.y - p0.y;
      const cross = ax * by - ay * bx;
      if (f.cull && cross <= 0) continue;

      // Average depth
      let zAvg = 0;
      for (const k of idx) zAvg += verts[k].z;
      zAvg /= idx.length;

      // Pseudo surface normal from projected + depth
      const vx1 = p1.x - p0.x, vy1 = p1.y - p0.y, vz1 = p1.z - p0.z;
      const vx2 = p2.x - p0.x, vy2 = p2.y - p0.y, vz2 = p2.z - p0.z;
      let nx = vy1 * vz2 - vz1 * vy2;
      let ny = vz1 * vx2 - vx1 * vz2;
      let nz = vx1 * vy2 - vy1 * vx2;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      // Keep normal facing camera for double-sided faces
      if (nz > 0) { nx = -nx; ny = -ny; nz = -nz; }

      const dot = Math.max(0, nx * lightDir[0] + ny * lightDir[1] + nz * lightDir[2]);
      const shade = f.emissive ? 1.0 : 0.42 + dot * 0.72;
      const fill = flashWhite
        ? '#fff8df'
        : shadeColor(f.rgb || hexToRgb(f.c), shade);

      drawList.push({
        z: zAvg,
        pts: idx.map((k) => [verts[k].x, verts[k].y]),
        fill,
        stroke: outline || (flashWhite ? '#ffffff' : f.stroke || null),
      });
    }

    drawList.sort((a, b) => b.z - a.z);
    for (let i = 0; i < drawList.length; i++) {
      drawPoly(ctx, drawList[i].pts, drawList[i].fill, drawList[i].stroke, jitterAmt, seed + i * 2.1);
    }
  }

  function measureText(text, scale = 1, spacing = 1) {
    const s = String(text).toUpperCase();
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      const g = FONT[s[i]] || FONT[' '];
      w += (g[0].length + spacing) * scale;
    }
    return Math.max(0, w - spacing * scale);
  }

  function drawText(ctx, text, x, y, color = '#fff1d0', scale = 1, align = 'left', shadowColor = null, spacing = 1) {
    const s = String(text).toUpperCase();
    const totalW = measureText(s, scale, spacing);
    let ox = Math.round(x);
    if (align === 'center') ox = Math.round(x - totalW / 2);
    else if (align === 'right') ox = Math.round(x - totalW);
    const oy = Math.round(y);

    if (shadowColor) {
      drawText(ctx, s, ox + scale, oy + scale, shadowColor, scale, 'left', null, spacing);
    }

    ctx.fillStyle = color;
    let cx = ox;
    for (let i = 0; i < s.length; i++) {
      const g = FONT[s[i]] || FONT[' '];
      for (let r = 0; r < g.length; r++) {
        const row = g[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '1') {
            ctx.fillRect(cx + c * scale, oy + r * scale, scale, scale);
          }
        }
      }
      cx += (g[0].length + spacing) * scale;
    }
  }

  // Draw a crisp dithered vertical gradient band
  function drawDitherGradient(ctx, x, y, w, h, colors, bandStep = 10) {
    const count = colors.length;
    if (count < 2) {
      ctx.fillStyle = colors[0] || '#000';
      ctx.fillRect(x, y, w, h);
      return;
    }
    const segH = h / (count - 1);
    for (let i = 0; i < count - 1; i++) {
      const sy = Math.floor(y + i * segH);
      const ey = Math.ceil(y + (i + 1) * segH);
      ctx.fillStyle = colors[i];
      ctx.fillRect(x, sy, w, ey - sy);

      // Dithered transition strips
      const steps = [0.25, 0.5, 0.75];
      const stripH = Math.max(2, Math.floor((ey - sy) / (steps.length + 2)));
      for (let s = 0; s < steps.length; s++) {
        ctx.fillStyle = getDitherPattern(ctx, colors[i + 1], steps[s]);
        ctx.fillRect(x, ey - (steps.length - s) * stripH, w, stripH);
      }
    }
  }

  // Dithered circle (PSX smoke puff / halo)
  function drawDitherDisc(ctx, cx, cy, r, colorHex, density01) {
    ctx.fillStyle = getDitherPattern(ctx, colorHex, density01);
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(cy), Math.max(1, Math.round(r)), 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    snap,
    jitter,
    hexToRgb,
    shadeColor,
    getDitherPattern,
    drawPoly,
    drawMesh3D,
    drawText,
    measureText,
    drawDitherGradient,
    drawDitherDisc,
  };
})();
