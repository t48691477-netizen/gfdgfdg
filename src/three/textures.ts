import * as THREE from 'three';

export type BiomeKind = 'leaf' | 'sand' | 'snow' | 'ember' | 'void' | 'gold' | 'stone';

export interface ProceduralTextureSet {
  groundMap: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  sparkMap: THREE.CanvasTexture;
  mistMap: THREE.CanvasTexture;
  decalScorch: THREE.CanvasTexture;
  decalCrack: THREE.CanvasTexture;
  decalFrost: THREE.CanvasTexture;
  decalFoot: THREE.CanvasTexture;
  dispose: () => void;
}

function seededNoise(x: number, y: number, seed: number): number {
  let n = Math.imul(x * 374761393 + y * 668265263, 1274126177) ^ seed;
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createGroundTextures(kind: BiomeKind, maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  // Neutral high-value albedo so vertex colors carry true biome hue cleanly
  ctxCol.fillStyle = '#dcdcdc';
  ctxCol.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, size, size);

  // Soft seamless macro patches for organic tonal breakup (zero grid seams via wrap offsets)
  for (let i = 0; i < 65; i++) {
    const px = seededNoise(i, 1, 701) * size;
    const py = seededNoise(i, 2, 701) * size;
    const rad = 26 + seededNoise(i, 3, 701) * 58;
    const hi = seededNoise(i, 4, 701) > 0.45;
    const colA = hi ? 'rgba(255,255,255,0.065)' : 'rgba(135,140,150,0.07)';
    const bmpA = hi ? 'rgba(200,200,200,0.11)' : 'rgba(72,72,72,0.11)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (px + ox < -rad || px + ox > size + rad || py + oy < -rad || py + oy > size + rad) continue;
        ctxCol.fillStyle = colA;
        ctxCol.beginPath();
        ctxCol.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ctxCol.fill();
        ctxBmp.fillStyle = bmpA;
        ctxBmp.beginPath();
        ctxBmp.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ctxBmp.fill();
      }
    }
  }

  if (kind === 'sand') {
    // Wind-rippled desert dunes + quartz mineral glints
    for (let y = 0; y < size; y += 2) {
      const wv = Math.sin((y / size) * Math.PI * 16) * 14 + Math.cos((y / size) * Math.PI * 6) * 7;
      const lum = Math.round(218 + wv);
      const bmp = Math.round(128 + wv * 2.4);
      ctxCol.fillStyle = `rgba(${lum},${lum - 2},${lum - 6},0.48)`;
      ctxCol.fillRect(0, y, size, 2);
      ctxBmp.fillStyle = `rgba(${bmp},${bmp},${bmp},0.62)`;
      ctxBmp.fillRect(0, y, size, 2);
    }
    for (let i = 0; i < 3600; i++) {
      const x = Math.floor(seededNoise(i, 1, 17) * size);
      const y = Math.floor(seededNoise(i, 2, 17) * size);
      const r = seededNoise(i, 3, 17);
      const v = r > 0.72 ? 255 : r > 0.35 ? 228 : 178;
      ctxCol.fillStyle = `rgba(${v},${v},${v},0.26)`;
      ctxCol.fillRect(x, y, 2, 2);
      const bv = r > 0.5 ? 176 : 92;
      ctxBmp.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
      ctxBmp.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'snow') {
    // Crisp wind-packed snow drifts & crystalline frost sparkle
    for (let i = 0; i < 1600; i++) {
      const x = seededNoise(i, 1, 31) * size;
      const y = seededNoise(i, 2, 31) * size;
      const w = 18 + seededNoise(i, 3, 31) * 44;
      const h = 4 + seededNoise(i, 4, 31) * 10;
      const hi = seededNoise(i, 5, 31) > 0.45;
      ctxCol.fillStyle = hi ? 'rgba(255,255,255,0.2)' : 'rgba(176,204,238,0.16)';
      ctxCol.fillRect(x, y, w, h);
      ctxBmp.fillStyle = hi ? 'rgba(198,198,198,0.24)' : 'rgba(90,90,90,0.24)';
      ctxBmp.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 900; i++) {
      const x = seededNoise(i, 1, 131) * size;
      const y = seededNoise(i, 2, 131) * size;
      ctxCol.fillStyle = 'rgba(255,255,255,0.45)';
      ctxCol.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'ember') {
    // Cracked volcanic basalt with faint magma fissures
    ctxCol.fillStyle = 'rgba(202,202,202,0.55)';
    ctxCol.fillRect(0, 0, size, size);
    for (let i = 0; i < 950; i++) {
      const x = seededNoise(i, 1, 53) * size;
      const y = seededNoise(i, 2, 53) * size;
      const s = 6 + seededNoise(i, 3, 53) * 22;
      const shade = 158 + Math.floor(seededNoise(i, 4, 53) * 70);
      ctxCol.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
      ctxCol.fillRect(x, y, s, s * 0.78);
      ctxBmp.fillStyle = `rgba(${shade - 18},${shade - 18},${shade - 18},0.48)`;
      ctxBmp.fillRect(x, y, s, s * 0.78);
    }
    ctxCol.lineWidth = 2.2;
    ctxBmp.lineWidth = 3.2;
    for (let c = 0; c < 34; c++) {
      let cx = seededNoise(c, 1, 91) * size;
      let cy = seededNoise(c, 2, 91) * size;
      const hot = c % 3 === 0;
      ctxCol.strokeStyle = hot ? 'rgba(255,155,95,0.42)' : 'rgba(65,55,55,0.48)';
      ctxBmp.strokeStyle = 'rgba(20,20,20,0.8)';
      ctxCol.beginPath();
      ctxBmp.beginPath();
      ctxCol.moveTo(cx, cy);
      ctxBmp.moveTo(cx, cy);
      for (let st = 0; st < 6; st++) {
        cx += (seededNoise(c, st * 2 + 3, 91) - 0.5) * 64;
        cy += (seededNoise(c, st * 2 + 4, 91) - 0.5) * 64;
        ctxCol.lineTo(cx, cy);
        ctxBmp.lineTo(cx, cy);
      }
      ctxCol.stroke();
      ctxBmp.stroke();
    }
  } else if (kind === 'void' || kind === 'stone' || kind === 'gold') {
    // Carved weathered stone slabs & mineral speckle (organic irregular clusters)
    for (let i = 0; i < 2400; i++) {
      const x = seededNoise(i, 1, 77) * size;
      const y = seededNoise(i, 2, 77) * size;
      const rad = 2 + seededNoise(i, 3, 77) * 11;
      const v = 175 + Math.floor(seededNoise(i, 4, 77) * 68);
      ctxCol.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctxCol.beginPath();
      ctxCol.arc(x, y, rad, 0, Math.PI * 2);
      ctxCol.fill();
      const bv = 86 + Math.floor(seededNoise(i, 5, 77) * 96);
      ctxBmp.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
      ctxBmp.beginPath();
      ctxBmp.arc(x, y, rad, 0, Math.PI * 2);
      ctxBmp.fill();
    }
  } else {
    // Lush meadow grass tuft clusters, clover flecks & moss grain (zero square tiles!)
    for (let i = 0; i < 4200; i++) {
      const x = seededNoise(i, 1, 11) * size;
      const y = seededNoise(i, 2, 11) * size;
      const len = 4 + seededNoise(i, 3, 11) * 10;
      const ang = (seededNoise(i, 4, 11) - 0.5) * 0.82;
      const v = 180 + Math.floor(seededNoise(i, 5, 11) * 72);
      ctxCol.strokeStyle = `rgba(${v},${v},${v},0.28)`;
      ctxCol.lineWidth = 1.7;
      ctxCol.beginPath();
      ctxCol.moveTo(x, y);
      ctxCol.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
      ctxCol.stroke();
      const bv = 98 + Math.floor(seededNoise(i, 5, 11) * 94);
      ctxBmp.strokeStyle = `rgba(${bv},${bv},${bv},0.38)`;
      ctxBmp.lineWidth = 2.0;
      ctxBmp.beginPath();
      ctxBmp.moveTo(x, y);
      ctxBmp.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
      ctxBmp.stroke();
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(cBmp);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { map, bump };
}

export function createWallTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  ctxCol.fillStyle = '#cfcfcf';
  ctxCol.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = '#7c7c7c';
  ctxBmp.fillRect(0, 0, size, size);

  const rows = 5;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const offX = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offX;
      const by = r * rowH;
      const shade = 200 + Math.floor(seededNoise(r * 7 + c, r, 41) * 46);
      ctxCol.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctxCol.fillRect(bx + 4, by + 4, colW - 8, rowH - 8);

      // Chiseled highlight top/left + deep shadow bottom/right
      ctxCol.fillStyle = 'rgba(255,255,255,0.28)';
      ctxCol.fillRect(bx + 4, by + 4, colW - 8, 5);
      ctxCol.fillRect(bx + 4, by + 4, 4, rowH - 8);
      ctxCol.fillStyle = 'rgba(28,30,42,0.42)';
      ctxCol.fillRect(bx, by, colW, 4);
      ctxCol.fillRect(bx, by, 4, rowH);

      const bVal = 154 + Math.floor(seededNoise(r * 7 + c, r, 42) * 52);
      ctxBmp.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxBmp.fillRect(bx + 6, by + 6, colW - 12, rowH - 12);
      ctxBmp.fillStyle = '#2d2d2d';
      ctxBmp.fillRect(bx, by, colW, 6);
      ctxBmp.fillRect(bx, by, 6, rowH);
    }
  }

  for (let i = 0; i < 1800; i++) {
    const x = seededNoise(i, 1, 99) * size;
    const y = seededNoise(i, 2, 99) * size;
    const v = seededNoise(i, 3, 99) > 0.5 ? 255 : 140;
    ctxCol.fillStyle = `rgba(${v},${v},${v},0.12)`;
    ctxCol.fillRect(x, y, 3, 3);
    const bv = seededNoise(i, 4, 99) > 0.5 ? 195 : 110;
    ctxBmp.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    ctxBmp.fillRect(x, y, 3, 3);
  }

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(cBmp);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { map, bump };
}

export function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#d4b48c';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.18) * 16 + Math.cos(y * 0.05) * 8 + seededNoise(y, 1, 13) * 10;
    const v = Math.max(120, Math.min(242, Math.round(196 + wave)));
    ctx.fillStyle = `rgb(${v},${Math.round(v * 0.84)},${Math.round(v * 0.64)})`;
    ctx.fillRect(0, y, size, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const gr = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(4,6,14,0.68)');
  gr.addColorStop(0.55, 'rgba(4,6,14,0.34)');
  gr.addColorStop(1, 'rgba(4,6,14,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size, size);
  const gr = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMistTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const gr = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.42)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  gr.addColorStop(0.8, 'rgba(255,255,255,0.06)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScorchDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const gr = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx - 6);
  gr.addColorStop(0, 'rgba(10,8,10,0.92)');
  gr.addColorStop(0.32, 'rgba(22,16,14,0.82)');
  gr.addColorStop(0.62, 'rgba(34,24,18,0.46)');
  gr.addColorStop(1, 'rgba(18,14,12,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 6, 0, Math.PI * 2);
  ctx.fill();

  // Soot rays & glowing crater rim cracks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + seededNoise(i, 1, 501) * 0.25;
    const len = cx * (0.45 + seededNoise(i, 2, 501) * 0.45);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,115,40,0.26)' : 'rgba(12,10,12,0.58)';
    ctx.lineWidth = i % 3 === 0 ? 2 : 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 10, cx + Math.sin(a) * 10);
    ctx.lineTo(cx + Math.cos(a) * len, cx + Math.sin(a) * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrackDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const gr = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx * 0.85);
  gr.addColorStop(0, 'rgba(16,18,24,0.68)');
  gr.addColorStop(0.45, 'rgba(22,24,30,0.26)');
  gr.addColorStop(1, 'rgba(20,20,24,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 11; i++) {
    let ang = (i / 11) * Math.PI * 2 + seededNoise(i, 1, 613) * 0.3;
    let x = cx;
    let y = cx;
    ctx.strokeStyle = 'rgba(12,14,22,0.88)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      ang += (seededNoise(i, s + 2, 613) - 0.5) * 0.65;
      const step = 16 + seededNoise(i, s + 8, 613) * 14;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,140,0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFrostDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const gr = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx * 0.88);
  gr.addColorStop(0, 'rgba(185,244,255,0.82)');
  gr.addColorStop(0.45, 'rgba(115,220,255,0.52)');
  gr.addColorStop(0.8, 'rgba(95,195,255,0.16)');
  gr.addColorStop(1, 'rgba(95,195,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(240,252,255,0.75)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = cx * 0.72;
    ctx.beginPath();
    ctx.moveTo(cx, cx);
    ctx.lineTo(cx + Math.cos(a) * len, cx + Math.sin(a) * len);
    const bx = cx + Math.cos(a) * len * 0.55;
    const by = cx + Math.sin(a) * len * 0.55;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.65) * 24, by + Math.sin(a + 0.65) * 24);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.65) * 24, by + Math.sin(a - 0.65) * 24);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFootDecalTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = 'rgba(20,24,34,0.42)';
  // Stylized left/right boot tread outline
  const drawSole = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.ellipse(ox, oy - 10, 14, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ox, oy + 20, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawSole(42, 64);
  drawSole(86, 56);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextureSet(kind: BiomeKind, maxAniso: number): ProceduralTextureSet {
  const ground = createGroundTextures(kind, maxAniso);
  const wall = createWallTextures(maxAniso);
  const woodMap = createWoodTexture(maxAniso);
  const shadowMap = createContactShadowTexture();
  const sparkMap = createSparkTexture();
  const mistMap = createMistTexture();
  const decalScorch = createScorchDecalTexture();
  const decalCrack = createCrackDecalTexture();
  const decalFrost = createFrostDecalTexture();
  const decalFoot = createFootDecalTexture();
  return {
    groundMap: ground.map,
    groundBump: ground.bump,
    wallMap: wall.map,
    wallBump: wall.bump,
    woodMap,
    shadowMap,
    sparkMap,
    mistMap,
    decalScorch,
    decalCrack,
    decalFrost,
    decalFoot,
    dispose: () => {
      ground.map.dispose();
      ground.bump.dispose();
      wall.map.dispose();
      wall.bump.dispose();
      woodMap.dispose();
      shadowMap.dispose();
      sparkMap.dispose();
      mistMap.dispose();
      decalScorch.dispose();
      decalCrack.dispose();
      decalFrost.dispose();
      decalFoot.dispose();
    },
  };
}
