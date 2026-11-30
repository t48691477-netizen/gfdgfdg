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
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  // Neutral high-value albedo so vertex colors carry true biome hue without muddy darkening
  ctxCol.fillStyle = '#dcdcdc';
  ctxCol.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, size, size);

  if (kind === 'sand') {
    // Wind-rippled desert dunes + mineral speckles
    for (let y = 0; y < size; y += 2) {
      const wv = Math.sin((y / size) * Math.PI * 10) * 14 + Math.cos((y / size) * Math.PI * 4) * 6;
      const lum = Math.round(216 + wv);
      const bmp = Math.round(128 + wv * 2.1);
      ctxCol.fillStyle = `rgb(${lum},${lum - 2},${lum - 5})`;
      ctxCol.fillRect(0, y, size, 2);
      ctxBmp.fillStyle = `rgb(${bmp},${bmp},${bmp})`;
      ctxBmp.fillRect(0, y, size, 2);
    }
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(seededNoise(i, 1, 17) * size);
      const y = Math.floor(seededNoise(i, 2, 17) * size);
      const r = seededNoise(i, 3, 17);
      const v = r > 0.5 ? 245 : 186;
      ctxCol.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctxCol.fillRect(x, y, 2, 2);
      const bv = r > 0.5 ? 168 : 96;
      ctxBmp.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      ctxBmp.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'snow') {
    // Crisp wind-packed snow drifts and subtle ice sparkle
    for (let i = 0; i < 900; i++) {
      const x = seededNoise(i, 1, 31) * size;
      const y = seededNoise(i, 2, 31) * size;
      const w = 14 + seededNoise(i, 3, 31) * 34;
      const h = 4 + seededNoise(i, 4, 31) * 8;
      const hi = seededNoise(i, 5, 31) > 0.5;
      ctxCol.fillStyle = hi ? 'rgba(255,255,255,0.16)' : 'rgba(180,205,235,0.14)';
      ctxCol.fillRect(x, y, w, h);
      ctxBmp.fillStyle = hi ? 'rgba(190,190,190,0.22)' : 'rgba(95,95,95,0.22)';
      ctxBmp.fillRect(x, y, w, h);
    }
  } else if (kind === 'ember') {
    // Cracked volcanic stone
    ctxCol.fillStyle = '#cfcfcf';
    ctxCol.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = seededNoise(i, 1, 53) * size;
      const y = seededNoise(i, 2, 53) * size;
      const s = 6 + seededNoise(i, 3, 53) * 18;
      const shade = 165 + Math.floor(seededNoise(i, 4, 53) * 65);
      ctxCol.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
      ctxCol.fillRect(x, y, s, s * 0.8);
      ctxBmp.fillStyle = `rgba(${shade - 20},${shade - 20},${shade - 20},0.45)`;
      ctxBmp.fillRect(x, y, s, s * 0.8);
    }
    ctxCol.strokeStyle = 'rgba(70,60,60,0.45)';
    ctxBmp.strokeStyle = 'rgba(25,25,25,0.75)';
    ctxCol.lineWidth = 2;
    ctxBmp.lineWidth = 2.5;
    for (let c = 0; c < 18; c++) {
      let cx = seededNoise(c, 1, 91) * size;
      let cy = seededNoise(c, 2, 91) * size;
      ctxCol.beginPath();
      ctxBmp.beginPath();
      ctxCol.moveTo(cx, cy);
      ctxBmp.moveTo(cx, cy);
      for (let st = 0; st < 5; st++) {
        cx += (seededNoise(c, st * 2 + 3, 91) - 0.5) * 44;
        cy += (seededNoise(c, st * 2 + 4, 91) - 0.5) * 44;
        ctxCol.lineTo(cx, cy);
        ctxBmp.lineTo(cx, cy);
      }
      ctxCol.stroke();
      ctxBmp.stroke();
    }
  } else if (kind === 'void' || kind === 'stone' || kind === 'gold') {
    // Organic weathered stone & fine mineral grain (non-grid)
    for (let i = 0; i < 1200; i++) {
      const x = seededNoise(i, 1, 77) * size;
      const y = seededNoise(i, 2, 77) * size;
      const rad = 2 + seededNoise(i, 3, 77) * 9;
      const v = 178 + Math.floor(seededNoise(i, 4, 77) * 62);
      ctxCol.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctxCol.beginPath();
      ctxCol.arc(x, y, rad, 0, Math.PI * 2);
      ctxCol.fill();
      const bv = 90 + Math.floor(seededNoise(i, 5, 77) * 90);
      ctxBmp.fillStyle = `rgba(${bv},${bv},${bv},0.32)`;
      ctxBmp.beginPath();
      ctxBmp.arc(x, y, rad, 0, Math.PI * 2);
      ctxBmp.fill();
    }
  } else {
    // Lush organic meadow grass & mossy flecks (zero squares!)
    for (let i = 0; i < 2000; i++) {
      const x = seededNoise(i, 1, 11) * size;
      const y = seededNoise(i, 2, 11) * size;
      const len = 3 + seededNoise(i, 3, 11) * 7;
      const ang = (seededNoise(i, 4, 11) - 0.5) * 0.7;
      const v = 185 + Math.floor(seededNoise(i, 5, 11) * 65);
      ctxCol.strokeStyle = `rgba(${v},${v},${v},0.28)`;
      ctxCol.lineWidth = 1.6;
      ctxCol.beginPath();
      ctxCol.moveTo(x, y);
      ctxCol.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
      ctxCol.stroke();
      const bv = 105 + Math.floor(seededNoise(i, 5, 11) * 85);
      ctxBmp.strokeStyle = `rgba(${bv},${bv},${bv},0.35)`;
      ctxBmp.lineWidth = 1.8;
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
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  ctxCol.fillStyle = '#dcdcdc';
  ctxCol.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = '#909090';
  ctxBmp.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 2;
    const colW = size / cols;
    const offX = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offX;
      const by = r * rowH;
      const shade = 205 + Math.floor(seededNoise(r * 7 + c, r, 41) * 42);
      ctxCol.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctxCol.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      // Mortar bevel
      ctxCol.fillStyle = 'rgba(255,255,255,0.22)';
      ctxCol.fillRect(bx + 3, by + 3, colW - 6, 3);
      ctxCol.fillStyle = 'rgba(40,40,45,0.38)';
      ctxCol.fillRect(bx, by, colW, 3);
      ctxCol.fillRect(bx, by, 3, rowH);

      const bVal = 155 + Math.floor(seededNoise(r * 7 + c, r, 42) * 45);
      ctxBmp.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxBmp.fillRect(bx + 4, by + 4, colW - 8, rowH - 8);
      ctxBmp.fillStyle = '#383838';
      ctxBmp.fillRect(bx, by, colW, 4);
      ctxBmp.fillRect(bx, by, 4, rowH);
    }
  }

  for (let i = 0; i < 600; i++) {
    const x = seededNoise(i, 1, 99) * size;
    const y = seededNoise(i, 2, 99) * size;
    const v = seededNoise(i, 3, 99) > 0.5 ? 255 : 150;
    ctxCol.fillStyle = `rgba(${v},${v},${v},0.12)`;
    ctxCol.fillRect(x, y, 3, 3);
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
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#d4b48c';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.25) * 14 + seededNoise(y, 1, 13) * 10;
    const v = Math.max(120, Math.min(240, Math.round(196 + wave)));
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

export function createProceduralTextureSet(kind: BiomeKind, maxAniso: number): ProceduralTextureSet {
  const ground = createGroundTextures(kind, maxAniso);
  const wall = createWallTextures(maxAniso);
  const woodMap = createWoodTexture(maxAniso);
  const shadowMap = createContactShadowTexture();
  const sparkMap = createSparkTexture();
  return {
    groundMap: ground.map,
    groundBump: ground.bump,
    wallMap: wall.map,
    wallBump: wall.bump,
    woodMap,
    shadowMap,
    sparkMap,
    dispose: () => {
      ground.map.dispose();
      ground.bump.dispose();
      wall.map.dispose();
      wall.bump.dispose();
      woodMap.dispose();
      shadowMap.dispose();
      sparkMap.dispose();
    },
  };
}
