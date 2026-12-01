import * as THREE from 'three';

export interface AnimState {
  pitch: number;
  roll: number;
  twist: number;
  phase: number;
  spd: number;
  fwdSpd?: number;
  strafeSpd?: number;
  idleT: number;
  atk: number;
  atkDir: number;
}

export interface OrbitEntry {
  mesh: THREE.Object3D;
  baseY: number;
  phaseOffset: number;
}

export interface FighterRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  legsGroup: THREE.Group;
  legsYawSmooth: number;
  headGroup: THREE.Group;
  armLGroup: THREE.Group;
  armRGroup: THREE.Group;
  legLGroup: THREE.Group;
  legRGroup: THREE.Group;
  capeGroup: THREE.Group | null;
  weaponMount: THREE.Group;
  orbits: OrbitEntry[];
  tintMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  allLitMaterials: THREE.MeshStandardMaterial[];
  baseEmissive: THREE.Color[];
  baseEmissiveIntensity: number[];
  shieldMesh: THREE.Mesh;
  teamRing: THREE.Mesh;
  auraDisc: THREE.Mesh;
  crownMesh: THREE.Group;
  skinId: string;
  isBoss: boolean;
  currentWeapon: string | null;
  weaponGroup: THREE.Group | null;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

const RGB = (r: number, g: number, b: number): number =>
  ((Math.max(0, Math.min(255, r | 0)) << 16) |
    (Math.max(0, Math.min(255, g | 0)) << 8) |
    Math.max(0, Math.min(255, b | 0))) >>>
  0;

function scaleRgb(c: [number, number, number], k: number): [number, number, number] {
  return [
    Math.min(255, Math.max(0, Math.round(c[0] * k))),
    Math.min(255, Math.max(0, Math.round(c[1] * k))),
    Math.min(255, Math.max(0, Math.round(c[2] * k))),
  ];
}

export function getBevelBoxGeo(w: number, h: number, d: number, bevel = 0.05): THREE.BufferGeometry {
  const key = `bb:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${bevel.toFixed(3)}`;
  let g = geoCache.get(key);
  if (g) return g;
  const b = Math.min(bevel, w * 0.28, h * 0.28, d * 0.28);
  const iw = Math.max(0.01, w - b * 2);
  const ih = Math.max(0.01, h - b * 2);
  const id = Math.max(0.01, d - b * 2);
  const shape = new THREE.Shape();
  const hw = iw * 0.5;
  const hh = ih * 0.5;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  g = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.center();
  g.computeVertexNormals();
  geoCache.set(key, g);
  return g;
}

export function getBoxGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const key = `bx:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    geoCache.set(key, g);
  }
  return g;
}

export function getCylGeo(rt: number, rb: number, h: number, seg = 12): THREE.BufferGeometry {
  const key = `cy:${rt.toFixed(3)}:${rb.toFixed(3)}:${h.toFixed(3)}:${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg);
    geoCache.set(key, g);
  }
  return g;
}

export function getSphereGeo(r: number, ws = 14, hs = 10): THREE.BufferGeometry {
  const key = `sp:${r.toFixed(3)}:${ws}:${hs}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.SphereGeometry(r, ws, hs);
    geoCache.set(key, g);
  }
  return g;
}

export function getConeGeo(r: number, h: number, seg = 10): THREE.BufferGeometry {
  const key = `cn:${r.toFixed(3)}:${h.toFixed(3)}:${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.ConeGeometry(r, h, seg);
    geoCache.set(key, g);
  }
  return g;
}

export function getOctaGeo(r: number, sy = 1.4): THREE.BufferGeometry {
  const key = `oc:${r.toFixed(3)}:${sy.toFixed(3)}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.OctahedronGeometry(r, 0);
    g.scale(1, sy, 1);
    geoCache.set(key, g);
  }
  return g;
}

function getTorusGeo(r: number, tube: number, rs = 8, ts = 18): THREE.BufferGeometry {
  const key = `tr:${r.toFixed(3)}:${tube.toFixed(3)}:${rs}:${ts}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.TorusGeometry(r, tube, rs, ts);
    geoCache.set(key, g);
  }
  return g;
}

function getLatheGeo(key: string, pts: Array<[number, number]>, seg = 16): THREE.BufferGeometry {
  const fullKey = `lt:${key}:${seg}`;
  let g = geoCache.get(fullKey);
  if (!g) {
    const v2 = pts.map(([x, y]) => new THREE.Vector2(x, y));
    g = new THREE.LatheGeometry(v2, seg);
    g.computeVertexNormals();
    geoCache.set(fullKey, g);
  }
  return g;
}

function getExtrudeShapeGeo(
  key: string,
  buildShape: (s: THREE.Shape) => void,
  depth: number,
  bevel = 0.015,
  center = true,
): THREE.BufferGeometry {
  const fullKey = `ex:${key}:${depth.toFixed(3)}:${bevel.toFixed(3)}:${center ? 1 : 0}`;
  let g = geoCache.get(fullKey);
  if (!g) {
    const s = new THREE.Shape();
    buildShape(s);
    g = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 8,
    });
    if (center) g.center();
    g.computeVertexNormals();
    geoCache.set(fullKey, g);
  }
  return g;
}

function getTubeGeo(
  key: string,
  pts: Array<[number, number, number]>,
  radius: number,
  tSeg = 14,
  rSeg = 7,
): THREE.BufferGeometry {
  const fullKey = `tb:${key}:${radius.toFixed(3)}:${tSeg}:${rSeg}`;
  let g = geoCache.get(fullKey);
  if (!g) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    g = new THREE.TubeGeometry(curve, tSeg, radius, rSeg, false);
    g.computeVertexNormals();
    geoCache.set(fullKey, g);
  }
  return g;
}

function getSharedMat(
  rgb: [number, number, number],
  opts: {
    roughness?: number;
    metalness?: number;
    emissive?: [number, number, number] | null;
    emissiveIntensity?: number;
    clearcoat?: number;
    flatShading?: boolean;
    transparent?: boolean;
    opacity?: number;
  } = {},
): THREE.MeshStandardMaterial {
  const r = opts.roughness ?? 0.55;
  const m = opts.metalness ?? 0.08;
  const e = opts.emissive ? RGB(opts.emissive[0], opts.emissive[1], opts.emissive[2]) : 0;
  const ei = opts.emissiveIntensity ?? 0;
  const cc = opts.clearcoat ?? 0;
  const fs = opts.flatShading ? 1 : 0;
  const op = opts.opacity ?? 1;
  const key = `${RGB(rgb[0], rgb[1], rgb[2])}_${r.toFixed(2)}_${m.toFixed(2)}_${e}_${ei.toFixed(2)}_${cc.toFixed(2)}_${fs}_${op.toFixed(2)}`;
  let mat = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (mat) return mat;

  if (cc > 0) {
    mat = new THREE.MeshPhysicalMaterial({
      color: RGB(rgb[0], rgb[1], rgb[2]),
      roughness: r,
      metalness: m,
      clearcoat: cc,
      clearcoatRoughness: 0.14,
      ior: 1.5,
      flatShading: !!opts.flatShading,
      emissive: e,
      emissiveIntensity: ei,
      transparent: !!opts.transparent,
      opacity: op,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      color: RGB(rgb[0], rgb[1], rgb[2]),
      roughness: r,
      metalness: m,
      flatShading: !!opts.flatShading,
      emissive: e,
      emissiveIntensity: ei,
      transparent: !!opts.transparent,
      opacity: op,
    });
  }
  matCache.set(key, mat);
  return mat;
}

const C_GOLD: [number, number, number] = [248, 198, 66];
const C_STEEL: [number, number, number] = [208, 218, 232];
const C_DARK_IRON: [number, number, number] = [52, 56, 68];
const C_WOOD: [number, number, number] = [126, 80, 44];
const C_OAK: [number, number, number] = [156, 102, 56];
const C_LEATHER: [number, number, number] = [88, 52, 34];
const C_WHITE: [number, number, number] = [242, 245, 252];
const C_RED: [number, number, number] = [220, 58, 68];
const C_GREEN: [number, number, number] = [58, 152, 74];

function mWhiteMat(): THREE.MeshStandardMaterial {
  return getSharedMat(C_WHITE, { roughness: 0.45 });
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Expressive stylized character face with crisp brows, glossy iris eyes, catchlights & optional visor/blush
function addStylizedFace(
  parent: THREE.Object3D,
  zFront: number,
  y: number,
  eyeDx: number,
  sc = 1,
  glowRgb: [number, number, number] | null = null,
  opts: { mouth?: boolean; blush?: boolean; browTilt?: number; visor?: [number, number, number] | null } = {},
): void {
  const hasMouth = opts.mouth ?? true;
  const hasBlush = opts.blush ?? false;
  const browTilt = opts.browTilt ?? 0.14;

  const browMat = getSharedMat([30, 26, 42], { roughness: 0.55 });
  const scleraMat = getSharedMat([252, 253, 255], { roughness: 0.14, clearcoat: 0.95 });
  const pupilMat = getSharedMat([18, 20, 34], { roughness: 0.12, clearcoat: 0.8 });
  const irisMat = glowRgb
    ? getSharedMat(glowRgb, { roughness: 0.18, emissive: glowRgb, emissiveIntensity: 1.65 })
    : getSharedMat([66, 138, 232], { roughness: 0.2, clearcoat: 0.85, emissive: [35, 90, 180], emissiveIntensity: 0.3 });
  const sparkMat = getSharedMat([255, 255, 255], { emissive: [255, 255, 255], emissiveIntensity: 1.1 });

  if (opts.visor) {
    addPart(
      parent,
      getBevelBoxGeo(eyeDx * 2.55, 0.24 * sc, 0.05 * sc, 0.02 * sc),
      getSharedMat(opts.visor, {
        roughness: 0.12,
        metalness: 0.3,
        clearcoat: 1.0,
        emissive: scaleRgb(opts.visor, 0.55),
        emissiveIntensity: 0.75,
      }),
      0,
      y + 0.01 * sc,
      zFront + 0.004 * sc,
      0,
      0,
      0,
      false,
    );
  }

  const ew = 0.165 * sc;
  const eh = 0.215 * sc;
  const ed = 0.046 * sc;

  for (const sx of [-1, 1]) {
    if (!glowRgb) {
      // Stylized outer socket rim for comic crispness
      addPart(parent, getBevelBoxGeo(ew + 0.026 * sc, eh + 0.026 * sc, ed * 0.7, 0.015 * sc), browMat, sx * eyeDx, y, zFront - 0.005 * sc, 0, 0, 0, false);
      // Glossy sclera
      addPart(parent, getBevelBoxGeo(ew, eh, ed, 0.024 * sc), scleraMat, sx * eyeDx, y, zFront + 0.004 * sc, 0, 0, 0, false);
      // Colored iris
      addPart(parent, getBevelBoxGeo(ew * 0.68, eh * 0.72, ed * 0.6, 0.014 * sc), irisMat, sx * eyeDx, y - 0.008 * sc, zFront + ed * 0.36, 0, 0, 0, false);
      // Dark pupil
      addPart(parent, getBoxGeo(ew * 0.38, eh * 0.44, ed * 0.5), pupilMat, sx * eyeDx, y - 0.01 * sc, zFront + ed * 0.52, 0, 0, 0, false);
      // Primary + secondary anime eye catchlights
      addPart(parent, getSphereGeo(0.022 * sc, 6, 5), sparkMat, sx * eyeDx + 0.026 * sc, y + 0.044 * sc, zFront + ed * 0.72, 0, 0, 0, false);
      addPart(parent, getSphereGeo(0.012 * sc, 6, 5), sparkMat, sx * eyeDx - 0.022 * sc, y - 0.036 * sc, zFront + ed * 0.7, 0, 0, 0, false);
    } else {
      // Glowing stylized eyes (Shadow / Boss)
      addPart(parent, getBevelBoxGeo(ew * 1.18, eh * 0.72, ed, 0.018 * sc), irisMat, sx * eyeDx, y, zFront + 0.006 * sc, 0, 0, sx * -0.14, false);
    }

    // Expressive angled brow ridge
    addPart(
      parent,
      getBevelBoxGeo(ew * 1.16, 0.044 * sc, 0.042 * sc, 0.01 * sc),
      browMat,
      sx * eyeDx,
      y + eh * 0.63,
      zFront + 0.018 * sc,
      0,
      0,
      sx * -browTilt,
      false,
    );
  }

  if (hasMouth) {
    // Stylized confident smirk / mouth with subtle tooth highlight
    addPart(
      parent,
      getBevelBoxGeo(0.19 * sc, 0.038 * sc, 0.032 * sc, 0.01 * sc),
      getSharedMat([42, 22, 34], { roughness: 0.5 }),
      0,
      y - 0.19 * sc,
      zFront + 0.008 * sc,
      0,
      0,
      0.04,
      false,
    );
  }

  if (hasBlush) {
    const blushMat = getSharedMat([255, 118, 156], { roughness: 0.65, emissive: [220, 60, 100], emissiveIntensity: 0.14 });
    for (const sx of [-1, 1]) {
      addPart(
        parent,
        getBevelBoxGeo(0.115 * sc, 0.052 * sc, 0.022 * sc, 0.015 * sc),
        blushMat,
        sx * (eyeDx + 0.11 * sc),
        y - 0.125 * sc,
        zFront + 0.005 * sc,
        0,
        0,
        0,
        false,
      );
    }
  }
}

// ================= REALISTIC WEAPONS, PICKUPS & TURRET =================
export function buildWeaponGroup(key: string): THREE.Group {
  const g = new THREE.Group();
  const mGold = getSharedMat(C_GOLD, { roughness: 0.24, metalness: 0.88, clearcoat: 0.25 });
  const mSteel = getSharedMat(C_STEEL, { roughness: 0.22, metalness: 0.9, clearcoat: 0.2 });
  const mBladeEdge = getSharedMat([236, 242, 250], { roughness: 0.14, metalness: 0.95 });
  const mDark = getSharedMat(C_DARK_IRON, { roughness: 0.44, metalness: 0.68 });
  const mWood = getSharedMat(C_WOOD, { roughness: 0.82, metalness: 0.04 });
  const mLeather = getSharedMat(C_LEATHER, { roughness: 0.72, metalness: 0.05 });

  if (key === 'sword') {
    // Tapered double-edged Extrude blade + central fuller + crossguard + lathe grip + pommel jewel
    const bladeGeo = getExtrudeShapeGeo(
      'sw_blade',
      (s) => {
        s.moveTo(-0.072, 0);
        s.lineTo(0.072, 0);
        s.lineTo(0.055, 0.72);
        s.lineTo(0, 0.94);
        s.lineTo(-0.055, 0.72);
        s.closePath();
      },
      0.026,
      0.012,
      false,
    );
    const blade = addPart(g, bladeGeo, mSteel, 0, 0, 0.06, Math.PI * 0.5, 0, 0);
    blade.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.5);
    // Glowing fuller channel
    addPart(
      g,
      getBoxGeo(0.036, 0.046, 0.66),
      getSharedMat([115, 222, 255], { roughness: 0.18, emissive: [85, 205, 255], emissiveIntensity: 1.25 }),
      0,
      0,
      0.42,
    );
    // Swept crossguard
    addPart(g, getBevelBoxGeo(0.08, 0.46, 0.09, 0.02), mGold, 0, 0, 0.04, 0, 0, Math.PI * 0.5);
    addPart(g, getSphereGeo(0.052, 10, 8), mGold, 0.24, 0, 0.04);
    addPart(g, getSphereGeo(0.052, 10, 8), mGold, -0.24, 0, 0.04);
    // Ribbed leather grip
    const gripGeo = getLatheGeo('sw_grip', [
      [0.048, -0.15],
      [0.036, -0.07],
      [0.045, 0],
      [0.036, 0.07],
      [0.048, 0.15],
    ], 12);
    addPart(g, gripGeo, mLeather, 0, 0, -0.15, Math.PI * 0.5, 0, 0);
    // Faceted pommel + sapphire inset
    addPart(g, getOctaGeo(0.072, 0.85), mGold, 0, 0, -0.34);
    addPart(g, getSphereGeo(0.038, 8, 6), getSharedMat([80, 195, 255], { emissive: [60, 175, 255], emissiveIntensity: 1.1 }), 0, 0.045, 0.04);
  } else if (key === 'bat') {
    // Realistic Lathe turned hardwood bat with flared knob, leather grip wrap & studded steel band
    const batGeo = getLatheGeo('bat_body', [
      [0.055, -0.38],
      [0.036, -0.34],
      [0.04, -0.04],
      [0.068, 0.18],
      [0.105, 0.42],
      [0.115, 0.62],
      [0.09, 0.69],
      [0.0, 0.71],
    ], 16);
    addPart(g, batGeo, getSharedMat([208, 154, 92], { roughness: 0.64, clearcoat: 0.22 }), 0, 0, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.045, 0.045, 0.28, 12), mLeather, 0, 0, -0.2, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.116, 0.112, 0.09, 14), mDark, 0, 0, 0.55, Math.PI * 0.5, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(g, getConeGeo(0.025, 0.07, 5), mSteel, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.55, 0, 0, a - Math.PI * 0.5);
    }
  } else if (key === 'knife') {
    // Tactical clip-point Bowie knife with spine fuller, brass guard & dark wood grip
    const kBlade = getExtrudeShapeGeo(
      'knife_blade',
      (s) => {
        s.moveTo(-0.05, 0);
        s.lineTo(0.06, 0);
        s.lineTo(0.068, 0.34);
        s.lineTo(0.015, 0.54);
        s.lineTo(-0.045, 0.42);
        s.closePath();
      },
      0.018,
      0.008,
      false,
    );
    addPart(g, kBlade, mBladeEdge, 0, 0.02, 0.02, Math.PI * 0.5, 0, Math.PI * 0.5);
    addPart(g, getBevelBoxGeo(0.055, 0.18, 0.048, 0.01), mGold, 0, 0.01, 0.01);
    addPart(g, getBevelBoxGeo(0.048, 0.088, 0.26, 0.014), mWood, 0, -0.01, -0.14);
    addPart(g, getCylGeo(0.03, 0.03, 0.055, 8), mGold, 0, -0.01, -0.26, 0, 0, Math.PI * 0.5);
  } else if (key === 'axe') {
    // Forged bearded battle axe with iron shaft socket, curved crescent blade & pommel spike
    addPart(g, getCylGeo(0.038, 0.045, 0.96, 12), mWood, 0, 0, 0.04, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.052, 0.048, 0.26, 10), mLeather, 0, 0, -0.26, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.062, 0.058, 0.1, 10), mGold, 0, 0, -0.42, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.11, 0.16, 0.18, 0.02), mDark, 0, 0, 0.4);
    const axeHead = getExtrudeShapeGeo(
      'axe_blade',
      (s) => {
        s.moveTo(0, -0.1);
        s.lineTo(0.24, -0.28);
        s.quadraticCurveTo(0.36, 0, 0.24, 0.34);
        s.lineTo(0, 0.12);
        s.closePath();
      },
      0.034,
      0.014,
      false,
    );
    addPart(g, axeHead, mSteel, -0.017, 0.06, 0.36, 0, -Math.PI * 0.5, 0);
    addPart(g, getConeGeo(0.045, 0.16, 6), mSteel, 0, -0.14, 0.4, Math.PI, 0, 0);
  } else if (key === 'hammer') {
    // Heavy war maul: chamfered steel head, brass runic bands, back spike & leather handle
    addPart(g, getCylGeo(0.042, 0.048, 1.0, 12), mWood, 0, 0, 0.0, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.055, 0.055, 0.28, 10), mLeather, 0, 0, -0.3, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.5, 0.3, 0.34, 0.045), mDark, 0, 0, 0.42);
    addPart(g, getCylGeo(0.15, 0.17, 0.07, 8), mSteel, 0.28, 0, 0.42, 0, 0, -Math.PI * 0.5);
    addPart(g, getCylGeo(0.15, 0.17, 0.07, 8), mSteel, -0.28, 0, 0.42, 0, 0, Math.PI * 0.5);
    addPart(g, getBevelBoxGeo(0.52, 0.24, 0.08, 0.018), mGold, 0, 0, 0.56);
    addPart(g, getBevelBoxGeo(0.52, 0.24, 0.08, 0.018), mGold, 0, 0, 0.28);
    addPart(g, getConeGeo(0.065, 0.2, 6), mSteel, 0, 0, 0.62, Math.PI * 0.5, 0, 0);
  } else if (key === 'spear') {
    // Halberd/wing-spear with ash pole, bronze socket, winged lugs & tapered leaf blade
    addPart(g, getCylGeo(0.032, 0.036, 1.28, 10), mWood, 0, 0, 0.02, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.056, 0.052, 0.14, 10), mGold, 0, 0, 0.58, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.28, 0.05, 0.07, 0.012), mGold, 0, 0, 0.62);
    const spearTip = getExtrudeShapeGeo(
      'spear_tip',
      (s) => {
        s.moveTo(-0.085, 0);
        s.lineTo(0.085, 0);
        s.lineTo(0.06, 0.16);
        s.lineTo(0, 0.44);
        s.lineTo(-0.06, 0.16);
        s.closePath();
      },
      0.024,
      0.01,
      false,
    );
    addPart(g, spearTip, mBladeEdge, 0, -0.012, 0.64, Math.PI * 0.5, 0, 0);
    addPart(g, getConeGeo(0.065, 0.18, 6), getSharedMat(C_RED, { roughness: 0.78 }), 0, -0.07, 0.5, -0.4, 0, 0);
  } else if (key === 'pick') {
    // Forged steel pickaxe with crescent curved spike + chisel adze + brass ferrule
    addPart(g, getCylGeo(0.04, 0.044, 0.9, 10), mWood, 0, 0, 0.04, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.14, 0.14, 0.16, 0.02), mGold, 0, 0, 0.4);
    const pickArc = getExtrudeShapeGeo(
      'pick_arc',
      (s) => {
        s.moveTo(-0.4, -0.08);
        s.quadraticCurveTo(0, 0.12, 0.4, -0.08);
        s.lineTo(0.32, -0.01);
        s.quadraticCurveTo(0, 0.04, -0.32, -0.01);
        s.closePath();
      },
      0.056,
      0.014,
      true,
    );
    addPart(g, pickArc, mSteel, 0, 0, 0.4, Math.PI * 0.5, 0, 0);
  } else if (key === 'gun') {
    // Realistic heavy tactical handgun: machined slide, perforated barrel shroud, reflex optic, laser rail & walnut grip
    addPart(g, getBevelBoxGeo(0.105, 0.11, 0.56, 0.016), mDark, 0, 0.02, 0.14);
    addPart(g, getBevelBoxGeo(0.095, 0.078, 0.5, 0.014), mSteel, 0, 0.09, 0.18);
    // Reflex red-dot optic housing
    addPart(g, getBevelBoxGeo(0.075, 0.058, 0.11, 0.01), mDark, 0, 0.15, 0.08);
    addPart(g, getBoxGeo(0.036, 0.028, 0.02), getSharedMat([255, 80, 90], { emissive: [255, 55, 70], emissiveIntensity: 1.8 }), 0, 0.152, 0.11, 0, 0, 0, false);
    // Barrel, underbarrel laser module & gold compensator muzzle
    addPart(g, getCylGeo(0.034, 0.034, 0.44, 12), mDark, 0, 0.06, 0.44, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.062, 0.052, 0.16, 0.01), mDark, 0, -0.025, 0.36);
    addPart(g, getCylGeo(0.046, 0.046, 0.065, 12), mGold, 0, 0.06, 0.61, Math.PI * 0.5, 0, 0);
    // Trigger guard + flared mag base
    addPart(g, getBoxGeo(0.036, 0.08, 0.14), mDark, 0, -0.06, 0.1);
    addPart(g, getBevelBoxGeo(0.088, 0.25, 0.12, 0.02), mLeather, 0, -0.11, -0.06, -0.24, 0, 0);
    addPart(g, getBevelBoxGeo(0.096, 0.045, 0.13, 0.01), mGold, 0, -0.23, -0.09, -0.24, 0, 0);
    // Glowing tritium front sight
    addPart(g, getBoxGeo(0.026, 0.038, 0.04), getSharedMat([110, 255, 160], { emissive: [80, 255, 140], emissiveIntensity: 1.5 }), 0, 0.135, 0.42);
  } else if (key === 'bow') {
    // Realistic laminated recurve bow (TubeGeometry limbs + carved riser + taut string + gold pockets)
    const bowCurve = getTubeGeo(
      'bow_recurve',
      [
        [0, -0.56, -0.16],
        [0, -0.36, 0.02],
        [0, -0.12, 0.08],
        [0, 0, 0.1],
        [0, 0.12, 0.08],
        [0, 0.36, 0.02],
        [0, 0.56, -0.16],
      ],
      0.032,
      20,
      8,
    );
    addPart(g, bowCurve, mWood, 0, 0, 0);
    addPart(g, getBevelBoxGeo(0.072, 0.24, 0.082, 0.015), mLeather, 0, 0, 0.1);
    addPart(g, getCylGeo(0.046, 0.046, 0.06, 8), mGold, 0, 0.15, 0.08);
    addPart(g, getCylGeo(0.046, 0.046, 0.06, 8), mGold, 0, -0.15, 0.08);
    addPart(
      g,
      getCylGeo(0.007, 0.007, 1.08, 6),
      getSharedMat(C_WHITE, { emissive: [180, 225, 255], emissiveIntensity: 0.45 }),
      0,
      0,
      -0.16,
    );
    // Nocked arrow on rest
    addPart(g, getCylGeo(0.014, 0.014, 0.58, 6), mWood, 0, 0.02, 0.12, Math.PI * 0.5, 0, 0);
    addPart(g, getConeGeo(0.038, 0.12, 5), mSteel, 0, 0.02, 0.44, Math.PI * 0.5, 0, 0);
  } else if (key === 'boom') {
    // Aerodynamic airfoil V-boomerang with brass centerpiece & painted tips
    const bmMat = getSharedMat([212, 134, 52], { roughness: 0.52, clearcoat: 0.25 });
    const tipMat = getSharedMat([235, 72, 58], { roughness: 0.45 });
    addPart(g, getBevelBoxGeo(0.11, 0.048, 0.58, 0.014), bmMat, -0.16, 0, 0.05, 0, 0.66, 0);
    addPart(g, getBevelBoxGeo(0.11, 0.048, 0.58, 0.014), bmMat, 0.16, 0, 0.05, 0, -0.66, 0);
    addPart(g, getBevelBoxGeo(0.115, 0.052, 0.14, 0.012), tipMat, -0.32, 0, 0.25, 0, 0.66, 0);
    addPart(g, getBevelBoxGeo(0.115, 0.052, 0.14, 0.012), tipMat, 0.32, 0, 0.25, 0, -0.66, 0);
    addPart(g, getBevelBoxGeo(0.14, 0.06, 0.16, 0.015), mGold, 0, 0, -0.12);
  } else if (key === 'staff') {
    // Arcane battle-staff: carved ebony shaft, ornate gold claw cradle, floating crystal & orbit ring
    addPart(g, getCylGeo(0.034, 0.038, 1.08, 10), getSharedMat([84, 50, 108], { roughness: 0.58 }), 0, 0, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.068, 0.048, 0.14, 10), mGold, 0, 0, 0.48, Math.PI * 0.5, 0, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(g, getBevelBoxGeo(0.03, 0.03, 0.22, 0.008), mGold, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.62, Math.sin(a) * 0.3, -Math.cos(a) * 0.3, 0);
    }
    addPart(
      g,
      getOctaGeo(0.135, 1.4),
      getSharedMat([188, 128, 255], {
        roughness: 0.1,
        clearcoat: 1,
        emissive: [165, 90, 255],
        emissiveIntensity: 1.55,
      }),
      0,
      0,
      0.7,
    );
    addPart(g, getTorusGeo(0.18, 0.018, 6, 16), mGold, 0, 0, 0.7);
  } else if (key === 'dyn') {
    // Bound dynamite bundle with blackened straps, curved braided fuse & burning spark
    const dynMat = getSharedMat(C_RED, { roughness: 0.55 });
    for (const [dx, dz] of [
      [-0.065, 0],
      [0.065, 0],
      [0, 0.075],
      [0, -0.075],
    ]) {
      addPart(g, getCylGeo(0.054, 0.054, 0.54, 10), dynMat, dx, 0, dz);
    }
    addPart(g, getCylGeo(0.135, 0.135, 0.06, 12), mDark, 0, 0.12, 0);
    addPart(g, getCylGeo(0.135, 0.135, 0.06, 12), mDark, 0, -0.12, 0);
    const fuseGeo = getTubeGeo('dyn_fuse', [[0, 0.26, 0], [0.04, 0.35, 0.02], [0.09, 0.38, -0.02]], 0.015, 8, 6);
    addPart(g, fuseGeo, getSharedMat([195, 175, 130], { roughness: 0.9 }), 0, 0, 0);
    addPart(g, getSphereGeo(0.055, 8, 6), getSharedMat([255, 215, 75], { emissive: [255, 155, 35], emissiveIntensity: 2.0 }), 0.09, 0.38, -0.02);
  } else if (key === 'disc') {
    // Razor energy chakram with 6 serrated steel teeth, plasma ring & central grip
    addPart(g, getTorusGeo(0.24, 0.048, 8, 22), mSteel, 0, 0, 0, Math.PI * 0.5, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(g, getConeGeo(0.055, 0.14, 4), mBladeEdge, Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, Math.PI * 0.5, -a + Math.PI * 0.5, 0);
    }
    addPart(
      g,
      getTorusGeo(0.16, 0.026, 8, 20),
      getSharedMat([85, 225, 255], { emissive: [60, 205, 255], emissiveIntensity: 1.45 }),
      0,
      0,
      0,
      Math.PI * 0.5,
      0,
      0,
    );
    addPart(g, getCylGeo(0.09, 0.09, 0.07, 12), mDark, 0, 0, 0);
  } else if (key === 'crown') {
    // Royal Golden Crown pickup
    const crMat = getSharedMat([255, 215, 65], { roughness: 0.18, metalness: 0.92, emissive: [220, 160, 25], emissiveIntensity: 0.45 });
    const rubMat = getSharedMat([255, 62, 92], { emissive: [255, 45, 78], emissiveIntensity: 1.25 });
    addPart(g, getCylGeo(0.34, 0.29, 0.16, 8), crMat, 0, -0.02, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(g, getConeGeo(0.065, 0.22, 4), crMat, Math.cos(a) * 0.27, 0.14, Math.sin(a) * 0.27);
    }
    addPart(g, getOctaGeo(0.08, 1.25), rubMat, 0, 0.02, 0.33);
    addPart(g, getOctaGeo(0.11, 1.3), getSharedMat([95, 225, 255], { emissive: [75, 210, 255], emissiveIntensity: 1.25 }), 0, 0.18, 0);
  } else if (key === 'arrow') {
    addPart(g, getCylGeo(0.018, 0.018, 0.76, 8), mWood, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getConeGeo(0.052, 0.18, 6), mSteel, 0, 0, 0.42, Math.PI * 0.5, 0, 0);
    addPart(g, getBoxGeo(0.1, 0.016, 0.15), getSharedMat(C_RED, { roughness: 0.7 }), 0, 0, -0.32);
    addPart(g, getBoxGeo(0.016, 0.1, 0.15), getSharedMat(C_RED, { roughness: 0.7 }), 0, 0, -0.32);
  } else if (key === 'bolt') {
    addPart(g, getOctaGeo(0.14, 1.3), getSharedMat([220, 160, 255], { emissive: [185, 100, 255], emissiveIntensity: 1.75 }), 0, 0, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getTorusGeo(0.16, 0.022, 6, 12), getSharedMat([165, 225, 255], { emissive: [130, 200, 255], emissiveIntensity: 1.2 }), 0, 0, 0);
  } else if (key === 'coin') {
    addPart(g, getTorusGeo(0.28, 0.045, 8, 20), mGold, 0, 0, 0);
    addPart(
      g,
      getCylGeo(0.26, 0.26, 0.06, 18),
      getSharedMat([255, 226, 105], { roughness: 0.18, metalness: 0.9, emissive: [120, 80, 10], emissiveIntensity: 0.35 }),
      0,
      0,
      0,
      Math.PI * 0.5,
      0,
      0,
    );
    addPart(g, getOctaGeo(0.11, 0.4), mGold, 0, 0, 0.02);
  } else if (key === 'token') {
    addPart(g, getCylGeo(0.36, 0.36, 0.1, 8), mGold, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getTorusGeo(0.31, 0.035, 6, 8), mDark, 0, 0, 0);
    addPart(g, getOctaGeo(0.15, 0.65), getSharedMat([255, 95, 118], { emissive: [255, 55, 88], emissiveIntensity: 1.0 }), 0, 0, 0.03);
  } else if (key === 'gem') {
    const gemGeo = getLatheGeo('brilliant_gem', [
      [0, -0.38],
      [0.28, 0.06],
      [0.18, 0.28],
      [0, 0.28],
    ], 8);
    addPart(
      g,
      gemGeo,
      getSharedMat([85, 218, 255], {
        roughness: 0.08,
        clearcoat: 1,
        flatShading: true,
        emissive: [45, 165, 235],
        emissiveIntensity: 0.9,
      }),
      0,
      0.04,
      0,
    );
  } else if (key === 'heal') {
    addPart(g, getBevelBoxGeo(0.54, 0.38, 0.5, 0.05), mWhiteMat(), 0, 0, 0);
    addPart(g, getBevelBoxGeo(0.24, 0.06, 0.08, 0.015), mSteel, 0, 0.21, 0);
    const medMat = getSharedMat(C_RED, { roughness: 0.35, emissive: [180, 30, 40], emissiveIntensity: 0.5 });
    addPart(g, getBoxGeo(0.32, 0.06, 0.11), medMat, 0, 0.01, 0.24);
    addPart(g, getBoxGeo(0.11, 0.28, 0.06), medMat, 0, 0.01, 0.24);
  } else if (key === 'ammo') {
    addPart(g, getBevelBoxGeo(0.58, 0.36, 0.42, 0.04), getSharedMat([82, 102, 62], { roughness: 0.72 }), 0, 0, 0);
    addPart(g, getBevelBoxGeo(0.6, 0.09, 0.44, 0.02), getSharedMat([64, 78, 48], { roughness: 0.65 }), 0, 0.18, 0);
    addPart(g, getBoxGeo(0.14, 0.16, 0.04), mGold, 0, 0.08, 0.22);
    for (const bx of [-0.14, 0, 0.14]) {
      addPart(g, getCylGeo(0.032, 0.032, 0.14, 8), mGold, bx, 0.25, 0.06);
    }
  } else if (key === 'energy') {
    addPart(g, getOctaGeo(0.23, 1.45), getSharedMat([255, 235, 85], { emissive: [255, 210, 50], emissiveIntensity: 1.3 }), 0, 0.06, 0);
    addPart(g, getTorusGeo(0.28, 0.025, 6, 16), mGold, 0, 0.06, 0, Math.PI * 0.35, 0, 0);
    addPart(g, getCylGeo(0.18, 0.22, 0.1, 8), mDark, 0, -0.34, 0);
  } else if (key === 'rage') {
    addPart(g, getConeGeo(0.26, 0.56, 8), getSharedMat([255, 115, 42], { emissive: [255, 85, 20], emissiveIntensity: 1.1 }), 0, 0, 0);
    addPart(g, getConeGeo(0.15, 0.34, 8), getSharedMat([255, 225, 95], { emissive: [255, 200, 60], emissiveIntensity: 1.3 }), 0, 0.22, 0);
  } else if (key === 'shield') {
    addPart(g, getCylGeo(0.36, 0.36, 0.1, 6), getSharedMat([85, 205, 248], { roughness: 0.22, metalness: 0.6, emissive: [45, 160, 220], emissiveIntensity: 0.7 }), 0, 0, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.2, 0.2, 0.13, 6), mWhiteMat(), 0, 0, 0, Math.PI * 0.5, 0, 0);
  } else if (key === 'magnet') {
    const uCurve = getTubeGeo('magnet_u', [[-0.16, -0.2, 0], [-0.16, 0.12, 0], [0, 0.26, 0], [0.16, 0.12, 0], [0.16, -0.2, 0]], 0.068, 16, 8);
    addPart(g, uCurve, getSharedMat(C_RED, { roughness: 0.42 }), 0, 0.02, 0);
    addPart(g, getCylGeo(0.072, 0.072, 0.12, 10), mSteel, -0.16, -0.22, 0);
    addPart(g, getCylGeo(0.072, 0.072, 0.12, 10), mSteel, 0.16, -0.22, 0);
  } else if (key === 'exit') {
    addPart(g, getBevelBoxGeo(1.38, 2.08, 0.24, 0.04), mDark, 0, 1.04, 0);
    addPart(g, getBevelBoxGeo(1.18, 1.88, 0.26, 0.02), mGold, 0, 1.04, 0);
    addPart(
      g,
      getBevelBoxGeo(0.92, 1.66, 0.1, 0.02),
      getSharedMat([80, 175, 255], { emissive: [90, 210, 255], emissiveIntensity: 1.55, roughness: 0.15 }),
      0,
      0.98,
      0.08,
    );
    addPart(g, getSphereGeo(0.11, 10, 8), mGold, 0.34, 0.95, 0.17);
  } else if (key === 'turret') {
    // Tripod armored sentry gun with heat-shroud barrel, ammo drum & glowing optic lens
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      addPart(g, getBevelBoxGeo(0.14, 0.34, 0.14, 0.02), mDark, Math.cos(a) * 0.38, 0.16, Math.sin(a) * 0.38, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      addPart(g, getCylGeo(0.1, 0.12, 0.06, 8), mGold, Math.cos(a) * 0.48, 0.03, Math.sin(a) * 0.48);
    }
    addPart(g, getCylGeo(0.24, 0.32, 0.22, 12), mGold, 0, 0.28, 0);
    addPart(g, getBevelBoxGeo(0.4, 0.32, 0.42, 0.05), getSharedMat([84, 98, 124], { roughness: 0.36, metalness: 0.72 }), 0, 0.54, 0);
    addPart(g, getCylGeo(0.065, 0.065, 0.62, 12), mSteel, 0, 0.54, 0.4, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.082, 0.082, 0.14, 12), mDark, 0, 0.54, 0.64, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.18, 0.22, 0.22, 0.03), getSharedMat([84, 105, 62], { roughness: 0.65 }), -0.26, 0.52, 0.02);
    addPart(g, getSphereGeo(0.09, 10, 8), getSharedMat([90, 235, 255], { emissive: [75, 225, 255], emissiveIntensity: 1.6 }), 0, 0.74, 0.12);
  } else {
    // Armored brawler gauntlet fallback
    addPart(g, getBevelBoxGeo(0.24, 0.2, 0.26, 0.06), getSharedMat([230, 185, 146], { roughness: 0.62 }), 0, 0, 0.04);
    addPart(g, getBevelBoxGeo(0.26, 0.09, 0.1, 0.02), mGold, 0, 0.04, 0.15);
  }
  return g;
}

// ================= REALISTIC BARREL-VAULTED TREASURE CHEST & AIRDROP CRATE =================
export function buildChestGroup(): { group: THREE.Group; flashMats: THREE.MeshStandardMaterial[]; baseEmissive: THREE.Color[] } {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: RGB(138, 84, 42), roughness: 0.8, metalness: 0.04 });
  const lidMat = new THREE.MeshStandardMaterial({ color: RGB(168, 106, 52), roughness: 0.74, metalness: 0.06 });
  const ironMat = new THREE.MeshStandardMaterial({ color: RGB(64, 68, 84), roughness: 0.44, metalness: 0.76 });
  const goldMat = new THREE.MeshStandardMaterial({ color: RGB(255, 208, 72), roughness: 0.2, metalness: 0.9 });
  const gemMat = getSharedMat([255, 65, 95], {
    roughness: 0.1,
    clearcoat: 1,
    emissive: [255, 45, 75],
    emissiveIntensity: 1.35,
  });

  // Lower hardwood chest box with recessed trim base & corner brackets
  addPart(g, getBevelBoxGeo(1.42, 0.12, 1.04, 0.03), ironMat, 0, 0.06, 0);
  addPart(g, getBevelBoxGeo(1.36, 0.56, 0.98, 0.05), woodMat, 0, 0.38, 0);
  for (const [cx, cz] of [
    [-0.64, -0.45],
    [0.64, -0.45],
    [-0.64, 0.45],
    [0.64, 0.45],
  ]) {
    addPart(g, getBevelBoxGeo(0.14, 0.56, 0.14, 0.02), ironMat, cx, 0.38, cz);
  }
  // Vaulted barrel lid (half-cylinder rotated along X)
  addPart(g, getCylGeo(0.5, 0.5, 1.38, 14), lidMat, 0, 0.68, 0, 0, 0, Math.PI * 0.5);
  // Hammered brass reinforcing straps & golden lid studs
  addPart(g, getCylGeo(0.528, 0.528, 0.13, 14), goldMat, -0.46, 0.68, 0, 0, 0, Math.PI * 0.5);
  addPart(g, getCylGeo(0.528, 0.528, 0.13, 14), goldMat, 0.46, 0.68, 0, 0, 0, Math.PI * 0.5);
  addPart(g, getBevelBoxGeo(0.13, 0.64, 1.03, 0.02), goldMat, -0.46, 0.36, 0);
  addPart(g, getBevelBoxGeo(0.13, 0.64, 1.03, 0.02), goldMat, 0.46, 0.36, 0);
  addPart(g, getBoxGeo(1.44, 0.075, 1.06), ironMat, 0, 0.66, 0);
  // Side carry drop-rings
  addPart(g, getTorusGeo(0.12, 0.024, 6, 12), goldMat, -0.71, 0.42, 0, 0, Math.PI * 0.5, 0);
  addPart(g, getTorusGeo(0.12, 0.024, 6, 12), goldMat, 0.71, 0.42, 0, 0, Math.PI * 0.5, 0);
  // Front lock hasp + glowing ruby core
  addPart(g, getBevelBoxGeo(0.24, 0.28, 0.12, 0.03), goldMat, 0, 0.64, 0.54);
  addPart(g, getOctaGeo(0.095, 1.2), gemMat, 0, 0.65, 0.61);

  const flashMats = [woodMat, lidMat, ironMat, goldMat];
  const baseEmissive = flashMats.map((m) => m.emissive.clone());
  return { group: g, flashMats, baseEmissive };
}

export function buildAirdropCrateGroup(): { group: THREE.Group; flashMats: THREE.MeshStandardMaterial[]; baseEmissive: THREE.Color[] } {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: RGB(42, 54, 86), roughness: 0.35, metalness: 0.76 });
  const goldMat = new THREE.MeshStandardMaterial({ color: RGB(255, 212, 68), roughness: 0.2, metalness: 0.92, emissive: RGB(120, 75, 10), emissiveIntensity: 0.32 });
  const glowMat = getSharedMat([95, 235, 255], { roughness: 0.1, clearcoat: 1, emissive: [65, 220, 255], emissiveIntensity: 1.6 });

  addPart(g, getBevelBoxGeo(1.48, 0.18, 1.18, 0.04), goldMat, 0, 0.09, 0);
  addPart(g, getBevelBoxGeo(1.36, 0.84, 1.06, 0.06), hullMat, 0, 0.56, 0);
  addPart(g, getBevelBoxGeo(1.46, 0.2, 1.16, 0.04), goldMat, 0, 1.02, 0);
  addPart(g, getBoxGeo(1.42, 0.1, 1.12), glowMat, 0, 0.58, 0);
  addPart(g, getOctaGeo(0.2, 1.35), glowMat, 0, 1.26, 0);

  const flashMats = [hullMat, goldMat];
  const baseEmissive = flashMats.map((m) => m.emissive.clone());
  return { group: g, flashMats, baseEmissive };
}

// ================= REALISTIC ENVIRONMENT PROPS (21 DECOS) =================
export function buildDecoGroup(type: string): THREE.Group {
  const g = new THREE.Group();
  const mWood = getSharedMat(C_WOOD, { roughness: 0.88 });
  const mOak = getSharedMat(C_OAK, { roughness: 0.82 });
  const mDark = getSharedMat(C_DARK_IRON, { roughness: 0.52, metalness: 0.55 });
  const mGold = getSharedMat(C_GOLD, { roughness: 0.26, metalness: 0.84 });
  const mWhite = mWhiteMat();

  if (type === 'tree') {
    // Organic flared root trunk + mossy root stones + 4 tiered pine canopies
    const trunkGeo = getLatheGeo('pine_trunk', [
      [0.28, 0],
      [0.22, 0.18],
      [0.17, 0.65],
      [0.13, 1.35],
    ], 10);
    addPart(g, trunkGeo, mWood, 0, 0, 0);
    const mossStone = getSharedMat([84, 118, 86], { roughness: 0.9, flatShading: true });
    addPart(g, new THREE.DodecahedronGeometry(0.17, 0), mossStone, 0.22, 0.09, 0.12, 0.2, 0.6, 0);
    addPart(g, new THREE.DodecahedronGeometry(0.14, 0), mossStone, -0.2, 0.08, -0.1, 0.4, 0.1, 0);
    const f1 = getSharedMat([38, 114, 54], { roughness: 0.86, flatShading: true });
    const f2 = getSharedMat([52, 146, 68], { roughness: 0.84, flatShading: true });
    const f3 = getSharedMat([72, 174, 88], { roughness: 0.8, flatShading: true });
    addPart(g, getConeGeo(1.16, 1.45, 10), f1, 0, 1.48, 0);
    addPart(g, getConeGeo(0.92, 1.22, 10), f2, 0.04, 2.18, -0.02);
    addPart(g, getConeGeo(0.68, 1.0, 9), f2, -0.03, 2.8, 0.03);
    addPart(g, getConeGeo(0.42, 0.72, 8), f3, 0, 3.3, 0);
  } else if (type === 'palm') {
    // Curved segmented trunk with bark rings, coconut cluster & arching Tube/Extrude fronds
    const trunkMat = getSharedMat([164, 122, 70], { roughness: 0.88 });
    for (let k = 0; k < 5; k++) {
      addPart(
        g,
        getCylGeo(0.15 - k * 0.014, 0.18 - k * 0.014, 0.54, 9),
        trunkMat,
        Math.sin(k * 0.28) * 0.12,
        0.26 + k * 0.46,
        0,
        0,
        0,
        -k * 0.06,
      );
    }
    const cocoMat = getSharedMat([92, 60, 34], { roughness: 0.75 });
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2;
      addPart(g, getSphereGeo(0.13, 8, 7), cocoMat, 0.16 + Math.cos(a) * 0.12, 2.24, Math.sin(a) * 0.12);
    }
    const frondMat = getSharedMat([58, 162, 70], { roughness: 0.72 });
    const frondGeo = getExtrudeShapeGeo(
      'palm_frond',
      (s) => {
        s.moveTo(0, -0.05);
        s.quadraticCurveTo(0.45, 0.16, 0.95, 0.04);
        s.lineTo(1.22, -0.14);
        s.quadraticCurveTo(0.6, -0.08, 0, -0.12);
        s.closePath();
      },
      0.22,
      0.008,
      false,
    );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const fm = addPart(g, frondGeo, frondMat, 0.18, 2.38, 0, 0, a, 0);
      fm.rotation.order = 'YXZ';
      fm.rotation.set(0.14, a, -0.12);
    }
  } else if (type === 'rock') {
    // Layered granite outcrop cluster with mineral quartz veins
    const r1 = getSharedMat([118, 124, 138], { roughness: 0.9, flatShading: true });
    const r2 = getSharedMat([96, 102, 118], { roughness: 0.92, flatShading: true });
    const r3 = getSharedMat([140, 146, 160], { roughness: 0.85, flatShading: true });
    const vein = getSharedMat([125, 215, 245], { roughness: 0.2, clearcoat: 0.9, emissive: [55, 135, 195], emissiveIntensity: 0.45, flatShading: true });
    addPart(g, new THREE.DodecahedronGeometry(0.76, 0), r1, 0, 0.4, 0, 0.25, 0.5, 0.12);
    addPart(g, new THREE.DodecahedronGeometry(0.46, 0), r2, 0.44, 0.24, 0.26, 0.6, 1.1, 0.3);
    addPart(g, new THREE.DodecahedronGeometry(0.36, 0), r3, -0.4, 0.2, -0.22, 0.1, 0.8, 0.4);
    addPart(g, getOctaGeo(0.14, 1.65), vein, 0.18, 0.72, -0.08, 0.2, 0.3, -0.25);
  } else if (type === 'cactus') {
    // Fluted saguaro cactus with curved elbow arms + desert flower on top
    const cac = getSharedMat([62, 152, 82], { roughness: 0.78 });
    addPart(g, getCylGeo(0.22, 0.25, 1.78, 12), cac, 0, 0.89, 0);
    addPart(g, getSphereGeo(0.22, 12, 8), cac, 0, 1.78, 0);
    const armR = getTubeGeo('cac_arm_r', [[0.18, 0.98, 0], [0.48, 1.0, 0], [0.54, 1.38, 0]], 0.12, 10, 8);
    const armL = getTubeGeo('cac_arm_l', [[-0.18, 0.76, 0], [-0.46, 0.78, 0], [-0.5, 1.14, 0]], 0.11, 10, 8);
    addPart(g, armR, cac, 0, 0, 0);
    addPart(g, armL, cac, 0, 0, 0);
    addPart(g, getSphereGeo(0.12, 8, 6), cac, 0.54, 1.38, 0);
    addPart(g, getSphereGeo(0.11, 8, 6), cac, -0.5, 1.14, 0);
    addPart(g, getConeGeo(0.11, 0.12, 6), getSharedMat([250, 110, 155], { roughness: 0.5 }), 0, 2.04, 0);
  } else if (type === 'tent') {
    // Canvas campaign pavilion with timber ridge pole, pennant flag & warm lantern glow
    const canvasMat = getSharedMat([212, 82, 70], { roughness: 0.86, flatShading: true });
    const trimMat = getSharedMat([235, 214, 175], { roughness: 0.88 });
    addPart(g, getConeGeo(1.18, 1.54, 4), canvasMat, 0, 0.77, 0, 0, Math.PI * 0.25, 0);
    addPart(g, getConeGeo(0.32, 0.36, 4), trimMat, 0, 1.44, 0, 0, Math.PI * 0.25, 0);
    addPart(g, getCylGeo(0.04, 0.04, 0.44, 6), mWood, 0, 1.72, 0);
    addPart(g, getBevelBoxGeo(0.32, 0.16, 0.03, 0.008), getSharedMat([255, 206, 68], { roughness: 0.4 }), 0.17, 1.84, 0);
    addPart(g, getBoxGeo(0.42, 0.68, 0.08), getSharedMat([28, 22, 24], { roughness: 0.95 }), 0, 0.34, 0.72, -0.35, 0, 0);
    addPart(g, getSphereGeo(0.1, 8, 6), getSharedMat([255, 200, 90], { emissive: [255, 165, 50], emissiveIntensity: 1.1 }), 0, 0.45, 0.58, 0, 0, 0, false);
  } else if (type === 'statue') {
    // Weathered stepped marble plinth + armored warrior monolith with shield, laurel trim & upright stone blade
    const baseStone = getSharedMat([116, 122, 138], { roughness: 0.88 });
    const marble = getSharedMat([184, 190, 204], { roughness: 0.68 });
    addPart(g, getBevelBoxGeo(1.06, 0.22, 1.06, 0.04), baseStone, 0, 0.11, 0);
    addPart(g, getBevelBoxGeo(0.84, 0.24, 0.84, 0.04), baseStone, 0, 0.34, 0);
    addPart(g, getBevelBoxGeo(0.56, 1.06, 0.44, 0.05), marble, 0, 0.98, 0);
    addPart(g, getBevelBoxGeo(0.86, 0.22, 0.32, 0.04), marble, 0, 1.32, 0);
    addPart(g, getBevelBoxGeo(0.42, 0.42, 0.42, 0.06), marble, 0, 1.74, 0);
    addPart(g, getBevelBoxGeo(0.12, 0.28, 0.38, 0.02), mGold, 0, 2.02, -0.02);
    addPart(g, getCylGeo(0.28, 0.28, 0.07, 8), mGold, 0, 1.06, 0.25, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.08, 0.95, 0.04, 0.01), marble, 0.46, 0.92, 0.18);
  } else if (type === 'barrel') {
    // Coopered Lathe oak barrel with bilged curve, 3 iron hoops & brass tap spigot
    const barrelGeo = getLatheGeo('oak_barrel', [
      [0.34, 0],
      [0.41, 0.22],
      [0.45, 0.48],
      [0.41, 0.74],
      [0.34, 0.94],
      [0.3, 0.94],
      [0.3, 0.88],
      [0.0, 0.88],
    ], 16);
    addPart(g, barrelGeo, mWood, 0, 0, 0);
    addPart(g, getTorusGeo(0.415, 0.026, 6, 16), mDark, 0, 0.22, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getTorusGeo(0.448, 0.026, 6, 16), mDark, 0, 0.48, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getTorusGeo(0.415, 0.026, 6, 16), mDark, 0, 0.74, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.04, 0.05, 0.14, 8), mGold, 0, 0.3, 0.45, Math.PI * 0.5, 0, 0);
  } else if (type === 'fence') {
    // Timber posts with chamfered caps, twin cross-rails & diagonal brace
    addPart(g, getBevelBoxGeo(0.16, 0.92, 0.16, 0.025), mWood, -0.78, 0.46, 0);
    addPart(g, getBevelBoxGeo(0.16, 0.92, 0.16, 0.025), mWood, 0.78, 0.46, 0);
    addPart(g, getBevelBoxGeo(1.86, 0.12, 0.08, 0.02), mOak, 0, 0.66, 0);
    addPart(g, getBevelBoxGeo(1.86, 0.12, 0.08, 0.02), mOak, 0, 0.3, 0);
    addPart(g, getBevelBoxGeo(1.4, 0.08, 0.06, 0.015), mOak, 0, 0.48, 0, 0, 0, 0.24);
  } else if (type === 'snow') {
    // Detailed snowman with scarf, twig arms, coal buttons, carrot nose & top hat
    addPart(g, getSphereGeo(0.48, 14, 10), mWhite, 0, 0.38, 0);
    addPart(g, getSphereGeo(0.36, 14, 10), mWhite, 0, 0.96, 0);
    addPart(g, getSphereGeo(0.26, 14, 10), mWhite, 0, 1.44, 0);
    addPart(g, getTorusGeo(0.25, 0.06, 7, 14), getSharedMat(C_RED, { roughness: 0.75 }), 0, 1.2, 0, Math.PI * 0.5, 0, 0);
    addPart(g, getBevelBoxGeo(0.1, 0.28, 0.05, 0.015), getSharedMat(C_RED, { roughness: 0.75 }), 0.14, 1.08, 0.24, -0.2, 0, -0.15);
    addPart(g, getConeGeo(0.055, 0.28, 7), getSharedMat([255, 134, 38], { roughness: 0.55 }), 0, 1.44, 0.31, Math.PI * 0.5, 0, 0);
    addPart(g, getCylGeo(0.32, 0.32, 0.05, 12), mDark, 0, 1.68, 0);
    addPart(g, getCylGeo(0.21, 0.23, 0.26, 12), mDark, 0, 1.82, 0);
    addPart(g, getCylGeo(0.025, 0.025, 0.64, 6), mWood, 0.44, 1.04, 0, 0, 0, -1.1);
    addPart(g, getCylGeo(0.025, 0.025, 0.64, 6), mWood, -0.44, 1.04, 0, 0, 0, 1.1);
  } else if (type === 'house') {
    // Timber-framed cottage with stone plinth, X-beams, pitched roof eaves, chimney & glowing windows
    const stonePlinth = getSharedMat([116, 120, 132], { roughness: 0.88 });
    const plaster = getSharedMat([226, 204, 168], { roughness: 0.84 });
    const roofTile = getSharedMat([174, 58, 50], { roughness: 0.76, flatShading: true });
    addPart(g, getBevelBoxGeo(1.86, 0.22, 1.86, 0.04), stonePlinth, 0, 0.11, 0);
    addPart(g, getBevelBoxGeo(1.76, 1.14, 1.76, 0.04), plaster, 0, 0.72, 0);
    for (const [bx, bz] of [
      [-0.84, -0.84],
      [0.84, -0.84],
      [0.84, 0.84],
      [-0.84, 0.84],
    ]) {
      addPart(g, getBoxGeo(0.14, 1.18, 0.14), mWood, bx, 0.72, bz);
    }
    // Timber horizontal frieze & side X-beams
    addPart(g, getBoxGeo(1.82, 0.12, 1.82), mWood, 0, 1.24, 0);
    addPart(g, getConeGeo(1.66, 1.12, 4), roofTile, 0, 1.8, 0, 0, Math.PI * 0.25, 0);
    addPart(g, getBevelBoxGeo(0.28, 0.56, 0.28, 0.02), stonePlinth, -0.5, 2.08, -0.44);
    addPart(g, getBevelBoxGeo(0.34, 0.08, 0.34, 0.015), mDark, -0.5, 2.38, -0.44);
    addPart(g, getBevelBoxGeo(0.46, 0.74, 0.08, 0.02), mWood, 0, 0.44, 0.9);
    addPart(g, getSphereGeo(0.045, 6, 5), mGold, 0.14, 0.44, 0.95);
    const winGlow = getSharedMat([255, 224, 126], { emissive: [255, 190, 75], emissiveIntensity: 1.15 });
    for (const wx of [-0.5, 0.5]) {
      addPart(g, getBevelBoxGeo(0.36, 0.34, 0.06, 0.015), mWood, wx, 0.84, 0.89);
      addPart(g, getBoxGeo(0.26, 0.24, 0.07), winGlow, wx, 0.84, 0.9);
    }
  } else if (type === 'bush') {
    const b1 = getSharedMat([42, 126, 62], { roughness: 0.86 });
    const b2 = getSharedMat([64, 162, 82], { roughness: 0.82 });
    const berry = getSharedMat(C_RED, { roughness: 0.38 });
    addPart(g, getSphereGeo(0.54, 11, 8), b1, 0, 0.34, 0);
    addPart(g, getSphereGeo(0.38, 10, 8), b2, 0.34, 0.28, 0.16);
    addPart(g, getSphereGeo(0.34, 10, 8), b2, -0.32, 0.26, -0.14);
    addPart(g, getSphereGeo(0.28, 9, 7), b2, 0.06, 0.56, -0.08);
    addPart(g, getSphereGeo(0.06, 6, 5), berry, 0.22, 0.5, 0.34);
    addPart(g, getSphereGeo(0.06, 6, 5), berry, -0.26, 0.44, 0.24);
  } else if (type === 'flower') {
    addPart(g, getCylGeo(0.028, 0.036, 0.42, 6), getSharedMat(C_GREEN, { roughness: 0.8 }), 0, 0.21, 0);
    const petalMat = getSharedMat([246, 106, 174], { roughness: 0.5 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addPart(g, getSphereGeo(0.085, 7, 6), petalMat, Math.cos(a) * 0.13, 0.44, Math.sin(a) * 0.13);
    }
    addPart(g, getSphereGeo(0.08, 8, 6), mGold, 0, 0.47, 0);
  } else if (type === 'mush') {
    const stemGeo = getLatheGeo('mush_stem', [[0.14, 0], [0.1, 0.18], [0.09, 0.34], [0, 0.36]], 10);
    const capGeo = getLatheGeo('mush_cap', [[0, 0.54], [0.22, 0.52], [0.36, 0.4], [0.38, 0.32], [0.12, 0.32]], 12);
    addPart(g, stemGeo, mWhite, 0, 0, 0);
    addPart(g, capGeo, getSharedMat(C_RED, { roughness: 0.46, clearcoat: 0.25 }), 0, 0.02, 0);
    addPart(g, getSphereGeo(0.055, 6, 5), mWhite, 0.14, 0.44, 0.14);
    addPart(g, getSphereGeo(0.048, 6, 5), mWhite, -0.16, 0.42, -0.06);
  } else if (type === 'lamp') {
    // Cast-iron pedestal lantern with glass cage & glowing core
    addPart(g, getCylGeo(0.14, 0.2, 0.2, 8), mDark, 0, 0.1, 0);
    addPart(g, getCylGeo(0.055, 0.085, 1.38, 8), mDark, 0, 0.8, 0);
    addPart(g, getBevelBoxGeo(0.34, 0.06, 0.34, 0.02), mDark, 0, 1.4, 0);
    addPart(g, getConeGeo(0.28, 0.2, 4), mDark, 0, 1.82, 0, 0, Math.PI * 0.25, 0);
    addPart(
      g,
      getBevelBoxGeo(0.24, 0.28, 0.24, 0.03),
      getSharedMat([255, 228, 125], {
        roughness: 0.18,
        emissive: [255, 195, 75],
        emissiveIntensity: 1.9,
      }),
      0,
      1.57,
      0,
      0,
      0,
      0,
      false,
    );
  } else if (type === 'sign') {
    addPart(g, getBevelBoxGeo(0.11, 0.96, 0.11, 0.02), mWood, 0, 0.48, 0);
    addPart(g, getBevelBoxGeo(0.76, 0.4, 0.08, 0.02), mOak, 0, 0.86, 0.03);
    addPart(g, getBoxGeo(0.78, 0.06, 0.1), mDark, 0, 0.86, 0.03);
  } else if (type === 'crystal') {
    // Geode rock cradle + 5 angled quartz spires with clearcoat
    addPart(g, new THREE.DodecahedronGeometry(0.45, 0), getSharedMat([84, 86, 108], { roughness: 0.88, flatShading: true }), 0, 0.14, 0);
    const cryMat = getSharedMat([150, 105, 255], {
      roughness: 0.1,
      clearcoat: 1,
      emissive: [120, 70, 235],
      emissiveIntensity: 1.05,
      flatShading: true,
    });
    addPart(g, getOctaGeo(0.34, 1.95), cryMat, 0, 0.68, 0);
    addPart(g, getOctaGeo(0.2, 1.75), cryMat, 0.34, 0.42, 0.12, 0.22, 0, -0.36);
    addPart(g, getOctaGeo(0.17, 1.6), cryMat, -0.28, 0.36, -0.14, -0.2, 0, 0.32);
    addPart(g, getOctaGeo(0.15, 1.45), cryMat, -0.12, 0.32, 0.28, 0.3, 0, 0.15);
  } else if (type === 'bones') {
    for (const rotY of [0.76, -0.76]) {
      const sub = new THREE.Group();
      addPart(sub, getCylGeo(0.042, 0.042, 0.56, 8), mWhite, 0, 0, 0, 0, 0, Math.PI * 0.5);
      addPart(sub, getSphereGeo(0.065, 7, 6), mWhite, 0.28, 0, 0.03);
      addPart(sub, getSphereGeo(0.065, 7, 6), mWhite, 0.28, 0, -0.03);
      addPart(sub, getSphereGeo(0.065, 7, 6), mWhite, -0.28, 0, 0.03);
      addPart(sub, getSphereGeo(0.065, 7, 6), mWhite, -0.28, 0, -0.03);
      sub.position.set(0, rotY > 0 ? 0.05 : 0.11, 0);
      sub.rotation.y = rotY;
      g.add(sub);
    }
  } else if (type === 'skull') {
    addPart(g, getBevelBoxGeo(0.36, 0.3, 0.36, 0.08), mWhite, 0, 0.22, 0);
    addPart(g, getBevelBoxGeo(0.24, 0.12, 0.2, 0.03), mWhite, 0, 0.07, 0.08);
    addPart(g, getBoxGeo(0.08, 0.08, 0.05), mDark, -0.08, 0.22, 0.18);
    addPart(g, getBoxGeo(0.08, 0.08, 0.05), mDark, 0.08, 0.22, 0.18);
  } else if (type === 'pumpkin') {
    const pMat = getSharedMat([240, 122, 34], { roughness: 0.55 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(g, getSphereGeo(0.28, 10, 8), pMat, Math.cos(a) * 0.14, 0.28, Math.sin(a) * 0.14);
    }
    addPart(g, getCylGeo(0.04, 0.065, 0.22, 6), getSharedMat(C_GREEN, { roughness: 0.75 }), 0, 0.6, 0, 0, 0, 0.18);
    const glow = getSharedMat([255, 220, 75], { emissive: [255, 165, 30], emissiveIntensity: 1.55 });
    addPart(g, getBoxGeo(0.075, 0.075, 0.05), glow, -0.12, 0.32, 0.39);
    addPart(g, getBoxGeo(0.075, 0.075, 0.05), glow, 0.12, 0.32, 0.39);
  } else if (type === 'fire') {
    // River-stone fire ring + charred firewood + glowing ember coal bed + layered flames
    const stone = getSharedMat([104, 108, 122], { roughness: 0.9, flatShading: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPart(g, new THREE.DodecahedronGeometry(0.14, 0), stone, Math.cos(a) * 0.42, 0.09, Math.sin(a) * 0.42, a, 0.5, 0);
    }
    addPart(g, getCylGeo(0.065, 0.07, 0.68, 8), mWood, 0, 0.08, 0, 0, 0.5, Math.PI * 0.48);
    addPart(g, getCylGeo(0.065, 0.07, 0.68, 8), mWood, 0, 0.1, 0, 0, -0.5, Math.PI * 0.48);
    addPart(g, getCylGeo(0.24, 0.26, 0.08, 10), getSharedMat([255, 95, 25], { emissive: [255, 70, 15], emissiveIntensity: 1.3 }), 0, 0.05, 0);
    addPart(g, getConeGeo(0.26, 0.64, 7), getSharedMat([255, 120, 35], { emissive: [255, 95, 20], emissiveIntensity: 1.65 }), 0, 0.38, 0, 0, 0, 0, false);
    addPart(g, getConeGeo(0.15, 0.44, 6), getSharedMat([255, 232, 95], { emissive: [255, 205, 70], emissiveIntensity: 1.95 }), 0, 0.56, 0, 0, 0, 0, false);
  }
  return g;
}

// ================= STYLIZED HEROIC CHARACTER RIGS =================
export function buildFighterRig(
  skinId: string,
  colorRgb: [number, number, number],
  isBoss: boolean,
): FighterRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  const legsGroup = new THREE.Group();
  root.add(bodyTilt, legsGroup);

  const headGroup = new THREE.Group();
  const armLGroup = new THREE.Group();
  const armRGroup = new THREE.Group();
  const legLGroup = new THREE.Group();
  const legRGroup = new THREE.Group();
  const weaponMount = new THREE.Group();
  bodyTilt.add(headGroup, armLGroup, armRGroup);
  legsGroup.add(legLGroup, legRGroup);

  const tintMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];
  const allLitMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissive: THREE.Color[] = [];
  const baseEmissiveIntensity: number[] = [];

  const regTint = (mat: THREE.MeshStandardMaterial) => {
    tintMaterials.push(mat);
    baseColors.push(mat.color.clone());
    allLitMaterials.push(mat);
    baseEmissive.push(mat.emissive.clone());
    baseEmissiveIntensity.push(mat.emissiveIntensity);
    return mat;
  };
  const regLit = (mat: THREE.MeshStandardMaterial) => {
    allLitMaterials.push(mat);
    baseEmissive.push(mat.emissive.clone());
    baseEmissiveIntensity.push(mat.emissiveIntensity);
    return mat;
  };

  const c = isBoss ? ([116, 68, 152] as [number, number, number]) : colorRgb;
  const isGem = skinId === 'diamond' || skinId === 'crystal';
  const mainEmissive = scaleRgb(c, 0.14);

  // Stylized satin PBR character shader with crisp clearcoat + subtle rim vibrancy
  const mainMat = regTint(
    isGem
      ? new THREE.MeshPhysicalMaterial({
          color: RGB(c[0], c[1], c[2]),
          roughness: 0.14,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          flatShading: true,
          emissive: RGB(mainEmissive[0], mainEmissive[1], mainEmissive[2]),
          emissiveIntensity: 0.35,
        })
      : new THREE.MeshPhysicalMaterial({
          color: RGB(c[0], c[1], c[2]),
          roughness: 0.36,
          metalness: skinId === 'tower' || skinId === 'cylinder' ? 0.32 : 0.12,
          clearcoat: 0.32,
          clearcoatRoughness: 0.28,
          emissive: RGB(mainEmissive[0], mainEmissive[1], mainEmissive[2]),
          emissiveIntensity: 0.22,
        }),
  );

  const darkTrim = regLit(
    new THREE.MeshStandardMaterial({ color: RGB(38, 36, 52), roughness: 0.56, metalness: 0.28 }),
  );
  const accentCol = scaleRgb(c, 1.28);
  const accentMat = regLit(
    new THREE.MeshPhysicalMaterial({
      color: RGB(accentCol[0], accentCol[1], accentCol[2]),
      roughness: 0.3,
      metalness: 0.34,
      clearcoat: 0.42,
    }),
  );
  const goldMat = regLit(
    new THREE.MeshStandardMaterial({ color: RGB(255, 206, 68), roughness: 0.22, metalness: 0.88 }),
  );

  const orbits: OrbitEntry[] = [];
  let capeGroup: THREE.Group | null = null;

  // Stylized heroic gauntlets, angled flared shoulder pauldrons & chunky hero boots with sole trim
  const buildStylizedLimbs = (
    ySh: number,
    armSpread: number,
    yFoot: number,
    legSpread: number,
    limbSc: number,
    bootRgb: [number, number, number],
    padMat: THREE.Material,
  ) => {
    const bootMat = regLit(
      new THREE.MeshPhysicalMaterial({
        color: RGB(bootRgb[0], bootRgb[1], bootRgb[2]),
        roughness: 0.48,
        metalness: 0.18,
        clearcoat: 0.28,
      }),
    );
    const legUpperMat = regLit(
      new THREE.MeshStandardMaterial({
        color: RGB(scaleRgb(bootRgb, 0.78)[0], scaleRgb(bootRgb, 0.78)[1], scaleRgb(bootRgb, 0.78)[2]),
        roughness: 0.65,
      }),
    );

    armLGroup.position.set(-armSpread, 0.18, 0);
    armRGroup.position.set(armSpread, 0.18, 0);
    const armDy = ySh - 0.18;
    for (const [grp, side] of [
      [armLGroup, -1],
      [armRGroup, 1],
    ] as const) {
      // Swept stylized shoulder pauldron + trim stud
      addPart(
        grp,
        getBevelBoxGeo(0.29 * limbSc, 0.22 * limbSc, 0.32 * limbSc, 0.06 * limbSc),
        padMat,
        side * 0.02 * limbSc,
        armDy,
        0,
        0,
        0,
        side * -0.14,
      );
      addPart(grp, getSphereGeo(0.055 * limbSc, 7, 5), goldMat, side * 0.11 * limbSc, armDy + 0.04 * limbSc, 0);
      // Tapered stylized sleeve + armored elbow plate
      addPart(
        grp,
        getCylGeo(0.085 * limbSc, 0.11 * limbSc, 0.26 * limbSc, 10),
        mainMat,
        0,
        armDy - 0.17 * limbSc,
        0.04 * limbSc,
      );
      addPart(grp, getBevelBoxGeo(0.14 * limbSc, 0.1 * limbSc, 0.14 * limbSc, 0.02 * limbSc), darkTrim, 0, armDy - 0.18 * limbSc, -0.05 * limbSc);
      // Chunky heroic gauntlet + cuff band
      addPart(
        grp,
        getBevelBoxGeo(0.23 * limbSc, 0.2 * limbSc, 0.26 * limbSc, 0.055 * limbSc),
        padMat,
        0,
        armDy - 0.31 * limbSc,
        0.16 * limbSc,
      );
      addPart(
        grp,
        getBoxGeo(0.24 * limbSc, 0.05 * limbSc, 0.18 * limbSc),
        darkTrim,
        0,
        armDy - 0.22 * limbSc,
        0.11 * limbSc,
      );
      if (side === 1) {
        weaponMount.position.set(0.02 * limbSc, armDy - 0.28 * limbSc, 0.3 * limbSc);
        grp.add(weaponMount);
      }
    }

    legLGroup.position.set(-legSpread, -0.2, 0);
    legRGroup.position.set(legSpread, -0.2, 0);
    const legDy = yFoot + 0.2;
    for (const grp of [legLGroup, legRGroup]) {
      addPart(grp, getCylGeo(0.11 * limbSc, 0.13 * limbSc, 0.18 * limbSc, 10), legUpperMat, 0, legDy + 0.1 * limbSc, 0);
      addPart(grp, getBevelBoxGeo(0.16 * limbSc, 0.09 * limbSc, 0.12 * limbSc, 0.02 * limbSc), padMat, 0, legDy + 0.12 * limbSc, 0.11 * limbSc);
      addPart(grp, getBevelBoxGeo(0.27 * limbSc, 0.14 * limbSc, 0.37 * limbSc, 0.045 * limbSc), bootMat, 0, legDy, 0.05 * limbSc);
      // Stylized boot cuff + glowing/colored toe cap
      addPart(grp, getBoxGeo(0.28 * limbSc, 0.045 * limbSc, 0.11 * limbSc), padMat, 0, legDy - 0.04 * limbSc, 0.2 * limbSc);
      addPart(grp, getBoxGeo(0.29 * limbSc, 0.036 * limbSc, 0.38 * limbSc), darkTrim, 0, legDy - 0.065 * limbSc, 0.05 * limbSc);
    }
  };

  if (isBoss) {
    // Dread Warlord — Stylized oversized spiked shoulder lord with curved horns & furnace core ribs
    addPart(bodyTilt, getBevelBoxGeo(0.98, 0.8, 0.96, 0.14), mainMat, 0, 0.1, 0);
    addPart(bodyTilt, getBevelBoxGeo(1.04, 0.14, 1.02, 0.025), darkTrim, 0, -0.1, 0);
    addPart(bodyTilt, getBevelBoxGeo(0.28, 0.22, 0.14, 0.03), goldMat, 0, -0.1, 0.49);
    // Glowing furnace chest core + armored rib plates
    addPart(
      bodyTilt,
      getOctaGeo(0.17, 1.15),
      getSharedMat([255, 110, 45], { emissive: [255, 80, 20], emissiveIntensity: 2.0 }),
      0,
      0.1,
      0.5,
    );
    addPart(bodyTilt, getBevelBoxGeo(0.62, 0.07, 0.08, 0.015), darkTrim, 0, 0.22, 0.49);
    addPart(bodyTilt, getBevelBoxGeo(0.56, 0.07, 0.08, 0.015), darkTrim, 0, 0.0, 0.49);
    // Stylized horned iron war-helm + curved Tube horns + spiked crown
    addPart(headGroup, getBevelBoxGeo(1.06, 0.24, 1.04, 0.07), darkTrim, 0, 0.56, 0);
    addPart(headGroup, getCylGeo(0.22, 0.26, 0.18, 6), goldMat, 0, 0.74, 0);
    const hornL = getTubeGeo('boss_horn_l', [[-0.28, 0.64, 0], [-0.54, 0.86, 0.06], [-0.46, 1.18, 0.18]], 0.1, 10, 7);
    const hornR = getTubeGeo('boss_horn_r', [[0.28, 0.64, 0], [0.54, 0.86, 0.06], [0.46, 1.18, 0.18]], 0.1, 10, 7);
    addPart(headGroup, hornL, mWhiteMat(), 0, 0, 0);
    addPart(headGroup, hornR, mWhiteMat(), 0, 0, 0);
    addStylizedFace(bodyTilt, 0.5, 0.18, 0.2, 0.96, [255, 72, 62], { mouth: false, browTilt: 0.28 });

    capeGroup = new THREE.Group();
    capeGroup.position.set(0, 0.24, -0.52);
    addPart(capeGroup, getBevelBoxGeo(0.96, 1.06, 0.08, 0.02), getSharedMat([140, 26, 48], { roughness: 0.85 }), 0, -0.4, 0);
    bodyTilt.add(capeGroup);

    buildStylizedLimbs(0.2, 0.66, -0.45, 0.24, 1.04, [66, 52, 64], goldMat);
    const orbMat = getSharedMat([255, 120, 50], { emissive: [255, 95, 30], emissiveIntensity: 1.65 });
    const o1 = addPart(bodyTilt, getOctaGeo(0.15, 1.5), orbMat, -0.84, 0.64, 0);
    const o2 = addPart(bodyTilt, getOctaGeo(0.15, 1.5), orbMat, 0.84, 0.64, 0);
    orbits.push({ mesh: o1, baseY: 0.64, phaseOffset: 0 }, { mesh: o2, baseY: 0.64, phaseOffset: 1.8 });
  } else if (skinId === 'pyramid') {
    // Stylized Sun Pharaoh with nemes headdress wings + solar chest crest
    addPart(bodyTilt, getConeGeo(0.7, 1.02, 4), mainMat, 0, 0.08, 0, 0, Math.PI * 0.25, 0);
    addPart(bodyTilt, getBevelBoxGeo(1.08, 0.14, 1.08, 0.03), darkTrim, 0, -0.36, 0);
    addPart(bodyTilt, getBevelBoxGeo(1.04, 0.08, 1.04, 0.02), goldMat, 0, -0.26, 0);
    addPart(headGroup, getCylGeo(0.16, 0.3, 0.16, 4), goldMat, 0, 0.4, 0, 0, Math.PI * 0.25, 0);
    addPart(headGroup, getBevelBoxGeo(0.16, 0.36, 0.28, 0.03), goldMat, -0.38, 0.28, 0.04, 0, 0, 0.26);
    addPart(headGroup, getBevelBoxGeo(0.16, 0.36, 0.28, 0.03), goldMat, 0.38, 0.28, 0.04, 0, 0, -0.26);
    addPart(headGroup, getTorusGeo(0.22, 0.025, 6, 16), goldMat, 0, 0.72, 0);
    addPart(headGroup, getSphereGeo(0.115, 10, 8), getSharedMat([255, 245, 185], { emissive: [255, 225, 120], emissiveIntensity: 1.5 }), 0, 0.72, 0);
    addStylizedFace(bodyTilt, 0.37, 0.08, 0.16, 0.78, null, { mouth: true, browTilt: 0.16 });
    buildStylizedLimbs(0.05, 0.56, -0.43, 0.21, 0.88, scaleRgb(c, 0.52), goldMat);
  } else if (skinId === 'prism') {
    // Stylized Astral Prism Sentinel
    addPart(bodyTilt, getCylGeo(0.62, 0.66, 0.88, 3), mainMat, 0, 0.09, 0, 0, Math.PI, 0);
    addPart(bodyTilt, getCylGeo(0.68, 0.68, 0.12, 3), darkTrim, 0, -0.27, 0, 0, Math.PI, 0);
    addPart(headGroup, getCylGeo(0.46, 0.46, 0.09, 3), goldMat, 0, 0.56, 0, 0, Math.PI, 0);
    addPart(headGroup, getTorusGeo(0.24, 0.022, 6, 16), getSharedMat([255, 175, 235], { emissive: [255, 130, 220], emissiveIntensity: 1.1 }), 0, 0.72, 0, Math.PI * 0.42, 0, 0);
    addPart(headGroup, getOctaGeo(0.11, 1.3), getSharedMat([255, 210, 245], { emissive: [255, 150, 230], emissiveIntensity: 1.5 }), 0, 0.74, 0);
    addStylizedFace(bodyTilt, 0.34, 0.17, 0.2, 0.9, null, { mouth: true, blush: true });
    buildStylizedLimbs(0.12, 0.62, -0.43, 0.22, 0.9, [65, 50, 95], accentMat);
  } else if (skinId === 'diamond') {
    // Stylized Faceted Crystal Hero
    addPart(bodyTilt, getOctaGeo(0.6, 1.28), mainMat, 0, 0.1, 0);
    addPart(headGroup, getConeGeo(0.24, 0.32, 4), getSharedMat(accentCol, { emissive: accentCol, emissiveIntensity: 0.75, clearcoat: 1 }), 0, 0.86, 0);
    addPart(headGroup, getTorusGeo(0.32, 0.025, 6, 12), goldMat, 0, 0.66, 0, Math.PI * 0.5, 0, 0);
    const orbMat = getSharedMat(accentCol, { emissive: accentCol, emissiveIntensity: 1.15, clearcoat: 1 });
    const o1 = addPart(bodyTilt, getOctaGeo(0.14, 1.5), orbMat, -0.66, 0.26, 0.08);
    const o2 = addPart(bodyTilt, getOctaGeo(0.14, 1.5), orbMat, 0.66, 0.26, -0.08);
    orbits.push({ mesh: o1, baseY: 0.26, phaseOffset: 0 }, { mesh: o2, baseY: 0.26, phaseOffset: 1.8 });
    addStylizedFace(bodyTilt, 0.45, 0.12, 0.16, 0.78, null, { mouth: true, browTilt: 0.18 });
    buildStylizedLimbs(0.12, 0.58, -0.58, 0.22, 0.86, [35, 95, 128], accentMat);
  } else if (skinId === 'hex') {
    // Stylized Paladin / Alchemist with belt potion flasks
    addPart(bodyTilt, getCylGeo(0.55, 0.57, 0.88, 6), mainMat, 0, 0.09, 0);
    addPart(headGroup, getCylGeo(0.6, 0.6, 0.12, 6), darkTrim, 0, 0.5, 0);
    addPart(headGroup, getCylGeo(0.24, 0.34, 0.2, 6), accentMat, 0, 0.64, 0);
    addPart(headGroup, getBevelBoxGeo(0.1, 0.22, 0.14, 0.02), goldMat, -0.44, 0.62, 0, 0, 0, 0.28);
    addPart(headGroup, getBevelBoxGeo(0.1, 0.22, 0.14, 0.02), goldMat, 0.44, 0.62, 0, 0, 0, -0.28);
    addPart(bodyTilt, getCylGeo(0.6, 0.6, 0.11, 6), darkTrim, 0, -0.28, 0);
    addPart(bodyTilt, getSphereGeo(0.09, 8, 6), getSharedMat([110, 245, 175], { emissive: [75, 225, 140], emissiveIntensity: 0.9 }), -0.48, -0.24, 0.32);
    addPart(bodyTilt, getSphereGeo(0.09, 8, 6), getSharedMat([255, 115, 155], { emissive: [225, 70, 120], emissiveIntensity: 0.9 }), 0.48, -0.24, 0.32);
    addPart(bodyTilt, getOctaGeo(0.13, 1.15), getSharedMat([130, 255, 175], { emissive: [95, 245, 155], emissiveIntensity: 1.4 }), 0, 0.02, 0.51);
    addStylizedFace(bodyTilt, 0.49, 0.17, 0.18, 0.9, null, { mouth: true, blush: true });
    buildStylizedLimbs(0.16, 0.62, -0.43, 0.22, 0.92, [46, 44, 58], accentMat);
  } else if (skinId === 'cylinder') {
    // Stylized Heavy Juggernaut / Steam Pilot
    addPart(bodyTilt, getCylGeo(0.51, 0.53, 0.88, 16), mainMat, 0, 0.09, 0);
    addPart(bodyTilt, getCylGeo(0.55, 0.55, 0.11, 16), darkTrim, 0, 0.36, 0);
    addPart(bodyTilt, getCylGeo(0.55, 0.55, 0.11, 16), darkTrim, 0, -0.22, 0);
    // Exhaust pack
    addPart(bodyTilt, getBevelBoxGeo(0.48, 0.44, 0.24, 0.05), darkTrim, 0, 0.1, -0.52);
    addPart(bodyTilt, getCylGeo(0.06, 0.07, 0.28, 8), goldMat, -0.14, 0.42, -0.52);
    addPart(bodyTilt, getCylGeo(0.06, 0.07, 0.28, 8), goldMat, 0.14, 0.42, -0.52);
    addPart(headGroup, getCylGeo(0.44, 0.46, 0.09, 14), getSharedMat([225, 105, 40], { roughness: 0.38, clearcoat: 0.4 }), 0, 0.54, 0);
    addPart(headGroup, getSphereGeo(0.09, 8, 6), goldMat, 0, 0.63, 0);
    addStylizedFace(bodyTilt, 0.51, 0.1, 0.17, 0.86, null, { mouth: true, visor: [255, 180, 70] });
    buildStylizedLimbs(0.18, 0.6, -0.43, 0.22, 0.95, [70, 74, 86], darkTrim);
  } else if (skinId === 'tower') {
    // Stylized Fortress Bastion
    addPart(bodyTilt, getBevelBoxGeo(0.76, 1.46, 0.76, 0.09), mainMat, 0, 0.11, 0);
    addPart(bodyTilt, getBevelBoxGeo(0.82, 0.14, 0.82, 0.03), darkTrim, 0, -0.3, 0);
    addPart(headGroup, getBevelBoxGeo(0.92, 0.15, 0.92, 0.04), darkTrim, 0, 0.82, 0);
    for (const [bx, bz] of [
      [-0.33, -0.33],
      [0.33, -0.33],
      [0.33, 0.33],
      [-0.33, 0.33],
    ]) {
      addPart(headGroup, getBevelBoxGeo(0.21, 0.24, 0.21, 0.03), accentMat, bx, 0.97, bz);
    }
    addPart(bodyTilt, getBevelBoxGeo(0.34, 0.34, 0.09, 0.03), goldMat, 0, 0.05, 0.39);
    addStylizedFace(bodyTilt, 0.39, 0.32, 0.14, 0.82, null, { mouth: true, browTilt: 0.2 });
    buildStylizedLimbs(0.26, 0.54, -0.74, 0.2, 1.0, [78, 82, 98], accentMat);
  } else if (skinId === 'cone') {
    // Stylized Pyromancer Wizard with wide hat brim + floating fire crystal
    addPart(bodyTilt, getConeGeo(0.58, 1.08, 14), mainMat, 0, 0.18, 0);
    addPart(bodyTilt, getCylGeo(0.6, 0.6, 0.12, 14), darkTrim, 0, -0.3, 0);
    addPart(bodyTilt, getTorusGeo(0.56, 0.05, 7, 16), goldMat, 0, -0.18, 0, Math.PI * 0.5, 0, 0);
    addPart(headGroup, getCylGeo(0.56, 0.62, 0.05, 14), darkTrim, 0, 0.42, 0);
    addPart(headGroup, getTorusGeo(0.2, 0.024, 6, 14), goldMat, 0, 0.72, 0, Math.PI * 0.5, 0, 0);
    addPart(headGroup, getSphereGeo(0.11, 10, 8), getSharedMat([255, 215, 90], { emissive: [255, 190, 60], emissiveIntensity: 1.5 }), 0, 0.84, 0);
    addStylizedFace(bodyTilt, 0.33, 0.08, 0.1, 0.58, null, { mouth: false, browTilt: 0.22 });
    buildStylizedLimbs(0.02, 0.54, -0.43, 0.21, 0.86, [48, 45, 56], getSharedMat([255, 160, 75], { roughness: 0.4 }));
  } else if (skinId === 'crystal') {
    // Stylized Arcane Crystal Elemental
    addPart(bodyTilt, getOctaGeo(0.56, 1.48), mainMat, 0, 0.12, 0);
    addPart(headGroup, getSphereGeo(0.12, 10, 8), getSharedMat(accentCol, { emissive: accentCol, emissiveIntensity: 1.45 }), 0, 0.94, 0);
    const orbMat = getSharedMat(accentCol, { emissive: accentCol, emissiveIntensity: 1.15, clearcoat: 1 });
    const o1 = addPart(bodyTilt, getOctaGeo(0.14, 1.5), orbMat, 0.6, 0.24, 0.1);
    const o2 = addPart(bodyTilt, getOctaGeo(0.12, 1.4), orbMat, -0.58, -0.02, -0.12);
    const o3 = addPart(bodyTilt, getOctaGeo(0.11, 1.4), orbMat, 0, 0.28, -0.58);
    orbits.push(
      { mesh: o1, baseY: 0.24, phaseOffset: 0 },
      { mesh: o2, baseY: -0.02, phaseOffset: 1.6 },
      { mesh: o3, baseY: 0.28, phaseOffset: 3.2 },
    );
    addStylizedFace(bodyTilt, 0.38, 0.2, 0.12, 0.68, null, { mouth: false, browTilt: 0.18 });
    buildStylizedLimbs(0.14, 0.56, -0.65, 0.21, 0.84, scaleRgb(c, 0.65), accentMat);
  } else if (skinId === 'disc') {
    // Stylized Cyber-Saucer Hover Ace
    addPart(bodyTilt, getCylGeo(0.68, 0.68, 0.38, 20), mainMat, 0, 0.12, 0);
    addPart(bodyTilt, getTorusGeo(0.68, 0.048, 8, 22), getSharedMat([85, 220, 255], { emissive: [60, 195, 255], emissiveIntensity: 0.9 }), 0, 0.06, 0, Math.PI * 0.5, 0, 0);
    addPart(
      headGroup,
      getSphereGeo(0.32, 16, 12),
      getSharedMat([165, 230, 255], { roughness: 0.08, clearcoat: 1, emissive: [75, 165, 225], emissiveIntensity: 0.45 }),
      0,
      0.34,
      0,
    );
    addPart(headGroup, getCylGeo(0.03, 0.03, 0.22, 6), darkTrim, 0, 0.66, 0);
    addPart(headGroup, getSphereGeo(0.06, 8, 6), goldMat, 0, 0.78, 0);
    addStylizedFace(bodyTilt, 0.66, 0.12, 0.18, 0.56, null, { mouth: false, visor: [90, 235, 255] });
    buildStylizedLimbs(0.12, 0.68, -0.26, 0.26, 0.78, [48, 45, 58], getSharedMat([120, 225, 255], { emissive: [75, 200, 240], emissiveIntensity: 0.65 }));
  } else if (skinId === 'penta') {
    // Stylized Star-Ranger
    addPart(bodyTilt, getCylGeo(0.57, 0.59, 0.88, 5), mainMat, 0, 0.09, 0);
    addPart(bodyTilt, getCylGeo(0.62, 0.62, 0.11, 5), darkTrim, 0, -0.28, 0);
    addPart(bodyTilt, getOctaGeo(0.13, 0.55), goldMat, 0, -0.02, 0.53);
    addPart(headGroup, getCylGeo(0.26, 0.26, 0.1, 10), goldMat, 0, 0.55, 0);
    addPart(headGroup, getCylGeo(0.15, 0.15, 0.11, 10), getSharedMat([255, 235, 140], { emissive: [255, 215, 95], emissiveIntensity: 1.3 }), 0, 0.6, 0);
    addStylizedFace(bodyTilt, 0.47, 0.18, 0.16, 0.92, null, { mouth: true, blush: true });
    buildStylizedLimbs(0.15, 0.6, -0.43, 0.22, 0.9, [48, 86, 62], goldMat);
  } else if (skinId === 'shadow') {
    // Stylized Phantom Ronin Assassin with crossed twin katana hilts & scarf
    addPart(bodyTilt, getBevelBoxGeo(0.94, 0.78, 0.94, 0.13), mainMat, 0, 0.09, 0);
    addPart(bodyTilt, getTorusGeo(0.46, 0.09, 7, 16), getSharedMat([84, 52, 148], { roughness: 0.82 }), 0, 0.44, 0, Math.PI * 0.5, 0, 0);
    addPart(headGroup, getConeGeo(0.72, 0.44, 4), darkTrim, 0, 0.68, 0, 0, Math.PI * 0.25, 0);
    // Crossed katana sheaths on back
    addPart(bodyTilt, getCylGeo(0.032, 0.036, 0.95, 8), darkTrim, 0, 0.2, -0.48, 0, 0, 0.68);
    addPart(bodyTilt, getCylGeo(0.032, 0.036, 0.95, 8), darkTrim, 0, 0.2, -0.48, 0, 0, -0.68);
    addPart(bodyTilt, getCylGeo(0.045, 0.045, 0.06, 8), goldMat, 0.34, 0.58, -0.48, 0, 0, -0.68);
    addPart(bodyTilt, getCylGeo(0.045, 0.045, 0.06, 8), goldMat, -0.34, 0.58, -0.48, 0, 0, 0.68);
    capeGroup = new THREE.Group();
    capeGroup.position.set(0, 0.22, -0.5);
    addPart(capeGroup, getBevelBoxGeo(0.86, 0.88, 0.07, 0.02), getSharedMat([56, 38, 102], { roughness: 0.88 }), 0, -0.34, 0);
    bodyTilt.add(capeGroup);
    const orbMat = getSharedMat([165, 110, 255], { emissive: [140, 85, 255], emissiveIntensity: 1.65 });
    const o1 = addPart(bodyTilt, getSphereGeo(0.09, 10, 8), orbMat, -0.7, 0.34, 0);
    const o2 = addPart(bodyTilt, getSphereGeo(0.075, 10, 8), orbMat, 0.7, 0.5, 0.1);
    orbits.push({ mesh: o1, baseY: 0.34, phaseOffset: 0 }, { mesh: o2, baseY: 0.5, phaseOffset: 2.1 });
    addStylizedFace(bodyTilt, 0.49, 0.15, 0.18, 0.98, [195, 130, 255], { mouth: false, browTilt: 0.24 });
    buildStylizedLimbs(0.16, 0.6, -0.43, 0.22, 0.95, [32, 26, 56], getSharedMat([120, 82, 195], { roughness: 0.4 }));
  } else if (skinId === 'king') {
    // Stylized Royal Monarch with ermine-trimmed crimson mantle & jeweled crown
    addPart(bodyTilt, getCylGeo(0.57, 0.57, 0.94, 8), mainMat, 0, 0.1, 0);
    addPart(bodyTilt, getCylGeo(0.61, 0.61, 0.11, 8), goldMat, 0, -0.2, 0);
    addPart(bodyTilt, getTorusGeo(0.52, 0.08, 7, 16), mWhiteMat(), 0, 0.48, 0, Math.PI * 0.5, 0, 0);
    addPart(headGroup, getCylGeo(0.54, 0.5, 0.18, 8), goldMat, 0, 0.68, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addPart(headGroup, getConeGeo(0.075, 0.26, 4), goldMat, Math.cos(a) * 0.4, 0.88, Math.sin(a) * 0.4);
    }
    addPart(headGroup, getOctaGeo(0.08, 1.1), getSharedMat(C_RED, { emissive: C_RED, emissiveIntensity: 1.35 }), 0, 0.68, 0.54);
    capeGroup = new THREE.Group();
    capeGroup.position.set(0, 0.24, -0.54);
    addPart(capeGroup, getBevelBoxGeo(0.98, 1.06, 0.08, 0.02), getSharedMat([172, 28, 42], { roughness: 0.85 }), 0, -0.4, 0);
    bodyTilt.add(capeGroup);
    addStylizedFace(bodyTilt, 0.54, 0.2, 0.18, 0.9, null, { mouth: true, browTilt: 0.12 });
    buildStylizedLimbs(0.2, 0.64, -0.5, 0.23, 0.98, [85, 58, 36], goldMat);
  } else {
    // 'cube' default stylized heroic brawler
    addPart(bodyTilt, getBevelBoxGeo(0.96, 0.8, 0.96, 0.14), mainMat, 0, 0.09, 0);
    addPart(bodyTilt, getBevelBoxGeo(1.01, 0.11, 1.01, 0.02), darkTrim, 0, -0.14, 0);
    addPart(bodyTilt, getBevelBoxGeo(0.2, 0.12, 0.06, 0.015), goldMat, 0, -0.14, 0.51);
    // Stylized jetpack / reactor core on back
    addPart(bodyTilt, getBevelBoxGeo(0.48, 0.38, 0.24, 0.05), darkTrim, 0, 0.08, -0.49);
    addPart(bodyTilt, getSphereGeo(0.08, 8, 6), getSharedMat([110, 225, 255], { emissive: [80, 210, 255], emissiveIntensity: 1.5 }), 0, 0.1, -0.61);
    // Heroic brow crest + glowing orb antenna
    addPart(headGroup, getBevelBoxGeo(0.94, 0.13, 0.98, 0.04), darkTrim, 0, 0.5, 0);
    addPart(headGroup, getBevelBoxGeo(0.32, 0.1, 0.18, 0.02), goldMat, 0, 0.54, 0.44);
    addPart(headGroup, getCylGeo(0.04, 0.05, 0.18, 8), darkTrim, 0, 0.62, 0);
    addPart(headGroup, getSphereGeo(0.1, 10, 8), goldMat, 0, 0.75, 0);
    addStylizedFace(bodyTilt, 0.49, 0.16, 0.19, 1.0, null, { mouth: true, blush: true, browTilt: 0.14 });
    buildStylizedLimbs(0.16, 0.6, -0.42, 0.22, 1.0, [48, 45, 58], accentMat);
  }

  // Energy Shield bubble + Team Ring + Aura Buff Disc
  const shieldMesh = new THREE.Mesh(
    getSphereGeo(1.06, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x7bdff2,
      transparent: true,
      opacity: 0.26,
      wireframe: false,
      depthWrite: false,
    }),
  );
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const teamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.84, 24),
    new THREE.MeshBasicMaterial({ color: 0x4ea6ff, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
  );
  teamRing.rotation.x = -Math.PI * 0.5;
  teamRing.visible = false;
  root.add(teamRing);

  const auraDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.25, 24),
    new THREE.MeshBasicMaterial({ color: 0xff7830, side: THREE.DoubleSide, transparent: true, opacity: 0.38, depthWrite: false }),
  );
  auraDisc.rotation.x = -Math.PI * 0.5;
  auraDisc.visible = false;
  root.add(auraDisc);

  // Wearable Golden Crown for Crown Hunt mode
  const crownMesh = buildWeaponGroup('crown');
  crownMesh.position.set(0, 1.12, 0);
  crownMesh.scale.setScalar(0.95);
  crownMesh.visible = false;
  headGroup.add(crownMesh);

  return {
    root,
    bodyTilt,
    legsGroup,
    legsYawSmooth: 0,
    headGroup,
    armLGroup,
    armRGroup,
    legLGroup,
    legRGroup,
    capeGroup,
    weaponMount,
    orbits,
    tintMaterials,
    baseColors,
    allLitMaterials,
    baseEmissive,
    baseEmissiveIntensity,
    shieldMesh,
    teamRing,
    auraDisc,
    crownMesh,
    skinId,
    isBoss,
    currentWeapon: null,
    weaponGroup: null,
  };
}

const _tmpTintColor = new THREE.Color();
const _flashColor = new THREE.Color(1, 0.96, 0.94);

export function animateFighterRig(
  rig: FighterRig,
  anim: AnimState,
  flash: number,
  tintRgb: [number, number, number] | null,
  weaponKey: string | null,
  weaponAngleDelta: number,
): void {
  const spd = Math.max(0, Math.min(1.4, anim.spd || 0));
  const ph = anim.phase || 0;
  const idleT = anim.idleT || 0;
  const atk = anim.atk || 0;
  const sSin = Math.sin(ph);
  const cCos = Math.cos(ph);

  // Local travel direction: +Z is character forward (+fwdSpd), -X is game Right (+strafeSpd)
  const fwd = anim.fwdSpd !== undefined ? anim.fwdSpd : spd;
  const str = anim.strafeSpd !== undefined ? anim.strafeSpd : 0;
  const moveMag = Math.hypot(fwd, str);
  const hasDir = moveMag > 0.04;
  const dirX = hasDir ? -str / moveMag : 0;
  const dirZ = hasDir ? fwd / moveMag : 1;

  // Athletic pelvis yaw turn into strafe direction while keeping upper torso aimed forward
  let targetLegsYaw = 0;
  if (hasDir && spd > 0.04) {
    if (dirZ >= -0.25) {
      targetLegsYaw = Math.max(-0.72, Math.min(0.72, Math.atan2(dirX, Math.max(0.22, dirZ))));
    } else {
      targetLegsYaw = Math.max(-0.62, Math.min(0.62, Math.atan2(-dirX, Math.max(0.26, -dirZ))));
    }
    targetLegsYaw *= Math.min(1, spd * 2.2);
  }
  rig.legsYawSmooth += (targetLegsYaw - rig.legsYawSmooth) * 0.24;
  const hipYaw = rig.legsYawSmooth;
  rig.legsGroup.rotation.y = hipYaw;

  // Body lean & twist (legsGroup is independent of bodyTilt so legs stay planted!)
  rig.bodyTilt.rotation.set(anim.pitch || 0, (anim.twist || 0) - hipYaw * 0.25, -(anim.roll || 0));

  // Project travel vector into legsGroup local XZ
  const cy = Math.cos(hipYaw);
  const sy = Math.sin(hipYaw);
  const locX = dirX * cy - dirZ * sy;
  const locZ = dirX * sy + dirZ * cy;

  // Directional opposing leg stride + swing-phase vertical foot lift (zero moonwalk / ice-skating)
  const effSpd = Math.min(1.2, Math.max(spd, moveMag * 0.85));
  const strideAmp = 0.66 * effSpd;
  const stepZ = sSin * strideAmp * locZ;
  const stepX = sSin * strideAmp * locX;

  rig.legLGroup.rotation.x = -stepZ;
  rig.legRGroup.rotation.x = stepZ;
  rig.legLGroup.rotation.z = stepX > 0 ? stepX * 0.52 : stepX * 0.86;
  rig.legRGroup.rotation.z = -stepX < 0 ? -stepX * 0.52 : -stepX * 0.86;

  const liftAmp = 0.13 * Math.min(1, effSpd);
  rig.legLGroup.position.y = -0.2 + Math.max(0, cCos) * liftAmp;
  rig.legRGroup.position.y = -0.2 + Math.max(0, -cCos) * liftAmp;

  // Arms in true opposition to legs + lateral balance on strafe
  const armSign = Math.abs(locZ) >= 0.22 ? Math.sign(locZ) : 0.7;
  const armSw = sSin * 0.54 * effSpd * armSign;
  rig.armLGroup.rotation.x = armSw - Math.abs(atk) * 0.24;
  rig.armRGroup.rotation.x = -armSw + atk * 1.15;
  rig.armLGroup.rotation.z = -stepX * 0.22;
  rig.armRGroup.rotation.z = stepX * 0.22;
  rig.armRGroup.rotation.y = atk ? atk * 0.24 * (anim.atkDir || 1) : 0;

  // Head subtle squash/bob
  rig.headGroup.position.y = Math.sin(idleT * 2.4) * 0.016 + Math.abs(cCos) * 0.024 * effSpd;
  rig.headGroup.rotation.x = -(anim.pitch || 0) * 0.28;

  // Cape flutter
  if (rig.capeGroup) {
    rig.capeGroup.rotation.x = 0.22 * spd + Math.sin(idleT * 3.8 + ph * 2) * (0.04 + 0.07 * spd);
  }

  // Orbiting crystals / spheres & wearable crown spin
  if (rig.crownMesh.visible) {
    rig.crownMesh.rotation.y = idleT * 1.9;
    rig.crownMesh.position.y = 1.12 + Math.sin(idleT * 4.2) * 0.05;
  }
  for (let i = 0; i < rig.orbits.length; i++) {
    const o = rig.orbits[i];
    o.mesh.position.y = o.baseY + Math.sin(idleT * 3.1 + o.phaseOffset) * 0.085;
    o.mesh.rotation.y = idleT * 1.4;
  }

  // Weapon swap in armR socket
  if (rig.currentWeapon !== weaponKey) {
    if (rig.weaponGroup) {
      rig.weaponMount.remove(rig.weaponGroup);
      rig.weaponGroup = null;
    }
    rig.currentWeapon = weaponKey;
    if (weaponKey) {
      rig.weaponGroup = buildWeaponGroup(weaponKey);
      rig.weaponGroup.scale.setScalar(0.85);
      rig.weaponMount.add(rig.weaponGroup);
    }
  }
  if (rig.weaponGroup) {
    rig.weaponGroup.rotation.y = weaponAngleDelta;
  }

  // Status tint on main body materials
  if (tintRgb) {
    _tmpTintColor.setRGB(tintRgb[0] / 255, tintRgb[1] / 255, tintRgb[2] / 255);
    for (let i = 0; i < rig.tintMaterials.length; i++) {
      rig.tintMaterials[i].color.copy(_tmpTintColor);
    }
  } else {
    for (let i = 0; i < rig.tintMaterials.length; i++) {
      rig.tintMaterials[i].color.copy(rig.baseColors[i]);
    }
  }

  // Hit flash via emissive pulse (zero material allocation)
  const fAmt = flash > 0.01 ? Math.min(1, flash) : 0;
  for (let i = 0; i < rig.allLitMaterials.length; i++) {
    const m = rig.allLitMaterials[i];
    if (fAmt > 0) {
      m.emissive.copy(rig.baseEmissive[i]).lerp(_flashColor, fAmt);
      m.emissiveIntensity = rig.baseEmissiveIntensity[i] + fAmt * 1.4;
    } else {
      m.emissive.copy(rig.baseEmissive[i]);
      m.emissiveIntensity = rig.baseEmissiveIntensity[i];
    }
  }
}
