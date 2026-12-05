import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BiomeKind, ProceduralTextureSet, createProceduralTextureSet } from './textures';
import {
  AnimState,
  FighterRig,
  animateFighterRig,
  buildAirdropCrateGroup,
  buildChestGroup,
  buildDecoGroup,
  buildFighterRig,
  buildPropGroup,
  buildWeaponGroup,
  getBevelBoxGeo,
  getBoxGeo,
  getConeGeo,
  getCylGeo,
  getSphereGeo,
  sharedShaderTime,
} from './models';

export interface MapLoadPayload {
  gridW: number;
  gridH: number;
  darkMode: boolean;
  ambKind?: string;
  skyTop?: string;
  skyBot?: string;
  horizon?: string;
  floor?: string;
  floorAlt?: string;
  pathCol?: string;
  wall?: [number, number, number];
  wallAlt?: [number, number, number];
  cells?: string[][];
  groundY: (x: number, z: number) => number;
  wallList: Array<{ x: number; z: number; gy: number; col: [number, number, number] | null; alt: boolean }>;
  decos: Array<{ x: number; z: number; t: string; rot: number; gy: number }>;
}

export interface FrameStatePayload {
  W: number;
  H: number;
  dpr: number;
  gfx: string;
  time: number;
  fpv: boolean;
  darkMode: boolean;
  visMult: number;
  state: string;
  activeGameMode: string;
  showRadar?: boolean;
  focal: number;
  cam: { x: number; y: number; z: number };
  cY: number;
  sY: number;
  pitch: number;
  fovKick: number;
  hurtT: number;
  critFlashT?: number;
  speedT: number;
  rageT: number;
  shieldT: number;
  dashDodgeT: number;
  player: {
    x: number;
    y?: number;
    z: number;
    heading: number;
    speed: number;
    fwdSpd?: number;
    strafeSpd?: number;
    bob: number;
    pitch: number;
    roll: number;
    twist: number;
    swing: { t: number; dur: number; dir?: number } | null;
    crownHolder?: boolean;
    blockT?: number;
    parryT?: number;
    chargeFrac?: number;
    ench?: string | null;
  };
  playerSkin: { id: string; color: [number, number, number]; hh: number };
  selWeapon: string | null;
  playerWeaponAnim: { ox: number; oy: number; oz: number; rx: number; ry: number; rz: number; sc: number };
  fpSwayX: number;
  fpSwayY: number;
  pFP: number;
  fireRetT: number;
  aim: {
    show: boolean;
    kind: string;
    range: number;
    arc: number;
    reachMult: number;
    strong: boolean;
    locked: boolean;
    aimOn: boolean;
    curDist: number;
    cdFrac?: number;
    targetPos: [number, number] | null;
  };
  bots: Array<{
    x: number;
    y?: number;
    z: number;
    hx: number;
    hz: number;
    team: number;
    skinId: string;
    skinColor: [number, number, number];
    skinHh: number;
    hp: number;
    max: number;
    flash: number;
    dead: boolean;
    heading: number;
    wind: number;
    weapon: string | null;
    weaponKind?: string;
    shieldT: number;
    walkPhase: number;
    walkSpd: number;
    fwdSpd?: number;
    strafeSpd?: number;
    movePitch: number;
    moveRoll: number;
    strikeT: number;
    strikeDur: number;
    boss?: boolean;
    phase?: number;
    act?: string;
    stage?: number;
    dd?: [number, number];
    hyp?: number;
    stun?: number;
    burnT?: number;
    chillT?: number;
    ench?: string | null;
    crownHolder?: boolean;
  }>;
  remotePlayers: Array<{
    id: string;
    nick: string;
    skinId: string;
    skinColor: [number, number, number];
    skinHh: number;
    x: number;
    y?: number;
    z: number;
    rot: number;
    hp: number;
    maxHp: number;
    flash: number;
    walkPhase: number;
    walkSpd: number;
    fwdSpd?: number;
    strafeSpd?: number;
    movePitch: number;
    moveRoll: number;
    weapon: string | null;
  }>;
  chests: Array<{ x: number; z: number; hp: number; max: number; flash: number }>;
  pickups: Array<{ type: string; x: number; z: number; taken: boolean }>;
  props?: Array<{ x: number; z: number; t: string; hp?: number; dead?: boolean; portalPair?: number }>;
  turrets: Array<{ x: number; z: number; h: number }>;
  airdrop?: { active: boolean; state: 'warn' | 'landed'; x: number; z: number; t: number; maxT: number } | null;
  bullets: Array<{
    x: number;
    z: number;
    dir: [number, number];
    key: string;
    trail?: Array<[number, number]>;
  }>;
  eb: Array<{ x: number; z: number; col?: string }>;
  beams: Array<{ x0: number; z0: number; x1: number; z1: number; col?: string; t: number }>;
  zones: Array<{ x: number; z: number; r: number; t: number; max: number }>;
  fx: Array<{ x: number; z: number; h: number; range: number; arc: number; color: string; t: number; dur: number }>;
  slashTrails?: Array<{
    x: number;
    y: number;
    z: number;
    h: number;
    range: number;
    arc: number;
    dir: number;
    col: string;
    t: number;
    dur: number;
  }>;
  rings: Array<{ x: number; z: number; r: number; col: string; t: number; dur: number }>;
  muzzleFlashes: Array<{ x: number; y: number; z: number; col: string; t: number; dur: number }>;
  sparks: Array<{ x: number; y: number; z: number; color: string; life: number }>;
  ambParticles: Array<{ x: number; y: number; z: number; gy: number; sz: number; ph: number }>;
  ambCol?: string;
  texts: Array<{ x: number; y: number; z: number; text: string; color: string; life: number; scale?: number }>;
  emotes?: Array<{ x: number; y: number; z: number; text: string; life: number }>;
  slots: Array<string | null>;
  ammoMap: Record<string, number>;
  weaponIcons: Record<string, string>;
  teamColors: Array<string>;
  groundY: (x: number, z: number) => number;
}

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleV = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colC = new THREE.Color();
const _upAxis = new THREE.Vector3(0, 1, 0);

const FAN_RAD_STEPS = 4;
const FAN_ANG_STEPS = 16;
const AIM_LINE_SEGS = 12;

function createPolarSectorGeo(radSteps: number, angSteps: number): THREE.BufferGeometry {
  const rows = radSteps + 1;
  const cols = angSteps + 1;
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array(rows * cols * 3);
  const idx = new Uint16Array(radSteps * angSteps * 6);
  let ptr = 0;
  for (let r = 0; r < radSteps; r++) {
    for (let a = 0; a < angSteps; a++) {
      const i00 = r * cols + a;
      const i10 = i00 + 1;
      const i01 = i00 + cols;
      const i11 = i01 + 1;
      idx[ptr++] = i00;
      idx[ptr++] = i10;
      idx[ptr++] = i11;
      idx[ptr++] = i00;
      idx[ptr++] = i11;
      idx[ptr++] = i01;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function updatePolarSectorGeo(
  geo: THREE.BufferGeometry,
  radSteps: number,
  angSteps: number,
  cx: number,
  cz: number,
  heading: number,
  arc: number,
  rInner: number,
  rOuter: number,
  yLift: number,
  groundY: (x: number, z: number) => number,
): void {
  const attr = geo.getAttribute('position') as THREE.BufferAttribute;
  const cols = angSteps + 1;
  const rSpan = Math.max(0.05, rOuter - rInner);
  const safeArc = Math.max(0.05, Math.min(Math.PI * 2, arc));
  for (let r = 0; r <= radSteps; r++) {
    const rad = rInner + (rSpan * r) / radSteps;
    for (let a = 0; a <= angSteps; a++) {
      const ang = heading - safeArc * 0.5 + (safeArc * a) / angSteps;
      const wx = cx + Math.sin(ang) * rad;
      const wz = cz + Math.cos(ang) * rad;
      attr.setXYZ(r * cols + a, wx, groundY(wx, wz) + yLift, -wz);
    }
  }
  attr.needsUpdate = true;
}

function hexToRgbTuple(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex || typeof hex !== 'string') return fallback;
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length !== 6) return fallback;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return fallback;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parseRgbCss(str: string | undefined, fallback: number): number {
  if (!str) return fallback;
  if (str.startsWith('#')) return new THREE.Color(str).getHex();
  const m = str.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) {
    return ((Number(m[1]) & 255) << 16) | ((Number(m[2]) & 255) << 8) | (Number(m[3]) & 255);
  }
  return fallback;
}

const UltraGradeChromaShader = {
  uniforms: {
    tDiffuse: { value: null },
    uChroma: { value: 0.0 },
    uIntensity: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uChroma;
    uniform float uIntensity;
    varying vec2 vUv;
    void main() {
      vec2 toC = vUv - vec2(0.5);
      float dist = length(toC);
      vec2 dir = dist > 0.0001 ? toC / dist : vec2(0.0);
      float offset = (0.0005 + uChroma) * dist;
      vec4 center = texture2D(tDiffuse, vUv);
      vec3 col = center.rgb;
      if (offset > 0.00008) {
        col.r = texture2D(tDiffuse, vUv + dir * offset).r;
        col.b = texture2D(tDiffuse, vUv - dir * offset).b;
      }
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, 1.0 + 0.14 * uIntensity);
      col = max(vec3(0.0), (col - 0.014) * 1.05);
      float vig = 1.0 - smoothstep(0.46, 0.98, dist) * 0.24 * uIntensity;
      col *= vig;
      gl_FragColor = vec4(col, center.a);
    }
  `,
};

function createCrossedGrassGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const blades = 3;
  const segs = 3;
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + 0.25;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const ox = ca * 0.04;
    const oz = sa * 0.04;
    const nx = -sa;
    const nz = ca;
    const baseV = b * (segs + 1) * 2;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const h = t * 0.44;
      const lean = t * t * 0.11;
      const halfW = 0.045 * (1 - t * 0.88);
      const cx = ox + ca * lean;
      const cz = oz + sa * lean;
      pos.push(cx - nx * halfW, h, cz - nz * halfW);
      pos.push(cx + nx * halfW, h, cz + nz * halfW);
      norm.push(sa * 0.3, 0.92, -ca * 0.3, sa * 0.3, 0.92, -ca * 0.3);
      uv.push(0, t, 1, t);
      if (s < segs) {
        const r0 = baseV + s * 2;
        idx.push(r0, r0 + 1, r0 + 3, r0, r0 + 3, r0 + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

interface DecalSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  baseOpacity: number;
}

interface DebrisSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  age: number;
  life: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  dur: number;
  maxR: number;
  active: boolean;
}

interface DissolveCorpseSlot {
  rig: FighterRig;
  key: string;
  uniforms: { uDissolve: { value: number }; uEdgeCol: { value: THREE.Color } };
  age: number;
  dur: number;
  baseY: number;
  baseHeading: number;
  tiltDir: number;
  active: boolean;
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const r = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(r)) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

export class ArenaThreeEngine {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;

  private readonly hudCanvas: HTMLCanvasElement;
  private readonly hudCtx: CanvasRenderingContext2D;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly pmrem: THREE.PMREMGenerator;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly playerDarkLight: THREE.PointLight;
  private readonly dynamicLights: THREE.PointLight[] = [];

  private readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uTop: { value: THREE.Color };
    uBot: { value: THREE.Color };
    uHoriz: { value: THREE.Color };
    uTime: { value: number };
    uDark: { value: number };
    uSunDir: { value: THREE.Vector3 };
  };

  private readonly worldGroup = new THREE.Group();
  private readonly dynamicGroup = new THREE.Group();
  private readonly fxGroup = new THREE.Group();
  private readonly viewModelGroup = new THREE.Group();

  private texSet: ProceduralTextureSet | null = null;
  private terrainMesh: THREE.Mesh | null = null;
  private borderGroup = new THREE.Group();
  private wallBaseInst: THREE.InstancedMesh | null = null;
  private wallCapInst: THREE.InstancedMesh | null = null;
  private outerMonolithInst: THREE.InstancedMesh | null = null;
  private outerRidgeInst: THREE.InstancedMesh | null = null;
  private outerAccentInst: THREE.InstancedMesh | null = null;
  private scatterInst: THREE.InstancedMesh | null = null;
  private moatMesh: THREE.Mesh | null = null;
  private mistInst: THREE.InstancedMesh;
  private mistMat: THREE.MeshBasicMaterial;
  private mistAnchors: Array<{ x: number; z: number; sc: number; spd: number; ph: number }> = [];
  private grassPlayerPos = new THREE.Vector3(0, -100, 0);
  private decoGroup = new THREE.Group();
  private lastShadowSize = 1024;
  private lastGfxMode = '';
  private lastFrameTime = -1;
  private composer: EffectComposer | null = null;
  private gtaoPass: GTAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private groundYFn: (x: number, z: number) => number = () => 0;
  private mapGridW = 24;
  private mapGridH = 24;
  private mapWallGrid: Uint8Array = new Uint8Array(0);

  // Entity pools
  private fighterPool: Map<string, FighterRig> = new Map();
  private playerRig: FighterRig | null = null;
  private playerRigSkin = '';

  private chestPool: Array<{
    group: THREE.Group;
    flashMats: THREE.MeshStandardMaterial[];
    baseEmissive: THREE.Color[];
  }> = [];
  private pickupPool: Map<string, THREE.Group[]> = new Map();
  private propPool: Map<string, THREE.Group[]> = new Map();
  private turretPool: THREE.Group[] = [];
  private contactShadowPool: THREE.Mesh[] = [];
  private decalPool: DecalSlot[] = [];
  private decalNextIdx = 0;
  private debrisInst: THREE.InstancedMesh;
  private debrisSlots: DebrisSlot[] = [];
  private shockPool: ShockwaveSlot[] = [];
  private corpsePool: DissolveCorpseSlot[] = [];
  private bulletMeshPool: Map<string, THREE.Group[]> = new Map();
  private gunTracerPool: THREE.Mesh[] = [];
  private trailPool: THREE.Mesh[] = [];
  private ebPool: THREE.Mesh[] = [];
  private beamPool: THREE.Mesh[] = [];
  private zonePool: Array<{ outer: THREE.Mesh; inner: THREE.Mesh }> = [];
  private ringPool: THREE.Mesh[] = [];
  private fanPool: THREE.Mesh[] = [];
  private slashTrailPool: THREE.Mesh[] = [];
  private flashPool: THREE.Mesh[] = [];
  private sparkInst: THREE.InstancedMesh;
  private ambInst: THREE.InstancedMesh;

  // Airdrop crate & sky beacon
  private airdropGroup: THREE.Group;
  private airdropBeacon: THREE.Mesh;
  private airdropRing: THREE.Mesh;
  private chargeRingMesh: THREE.Mesh;

  // 3D Aim decals
  private aimGroup = new THREE.Group();
  private aimLineMesh: THREE.Mesh;
  private aimLineGeo: THREE.BufferGeometry;
  private aimRingMesh: THREE.Mesh;
  private aimLockRing: THREE.Mesh;
  private aimFanMesh: THREE.Mesh;
  private aimFanGeo: THREE.BufferGeometry;
  private aimFanEdge: THREE.Line;
  private aimFanEdgeGeo: THREE.BufferGeometry;

  // Viewmodel state
  private vmArmGroup: THREE.Group;
  private vmWeaponKey: string | null = null;
  private vmWeaponMesh: THREE.Group | null = null;
  private vmFlashMesh: THREE.Mesh;

  // Shared preview renderer (1 context max!)
  private prevRenderer: THREE.WebGLRenderer | null = null;
  private prevScene: THREE.Scene | null = null;
  private prevCamera: THREE.PerspectiveCamera | null = null;
  private prevEnvRT: THREE.WebGLRenderTarget | null = null;
  private prevRigs: Map<string, FighterRig> = new Map();

  private lastW = 0;
  private lastH = 0;
  private lastDpr = 0;
  private currentBiome: BiomeKind = 'leaf';
  private decoLightAnchors: Array<{ x: number; y: number; z: number; col: number; baseInt: number; dist: number; flicker: boolean }> = [];
  private afterDrawActive = false;

  constructor(canvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) {
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext('2d')!;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.isSoftwareGl = detectSoftwareGl(this.renderer);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = true;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x101828, 0.011);

    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.25, 240);
    this.scene.add(this.camera);

    // RoomEnvironment IBL
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;

    // Sky Dome with horizon glow, sun/moon corona, and dark-biome starfield
    this.skyUniforms = {
      uTop: { value: new THREE.Color(0x0d1d29) },
      uBot: { value: new THREE.Color(0x1d3c34) },
      uHoriz: { value: new THREE.Color(0x3a7060) },
      uTime: { value: 0 },
      uDark: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.36, 0.82).normalize() },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uBot;
        uniform vec3 uHoriz;
        uniform float uTime;
        uniform float uDark;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uBot, uTop, smoothstep(0.30, 0.88, h));
          float band = exp(-abs(dir.y - 0.05) * 6.8);
          col = mix(col, uHoriz, band * 0.65);

          float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
          vec3 sunTint = mix(vec3(1.0, 0.91, 0.72), vec3(0.58, 0.72, 1.0), uDark);
          col += sunTint * (pow(sunDot, 22.0) * 0.34 + pow(sunDot, 140.0) * 0.65);

          if (uDark > 0.2 && dir.y > 0.04) {
            vec3 cell = floor(dir * 135.0);
            float n = hash31(cell);
            if (n > 0.992) {
              float tw = 0.65 + 0.35 * sin(uTime * 3.4 + n * 180.0);
              col += vec3(0.82, 0.88, 1.0) * tw * smoothstep(0.04, 0.25, dir.y) * uDark;
            }
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 14), skyMat);
    this.scene.add(this.skyMesh);

    // 3-point lighting
    this.hemiLight = new THREE.HemisphereLight(0xbcd8ff, 0x242838, 0.65);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
    this.dirLight.position.set(18, 30, 16);
    this.dirLight.castShadow = !this.isSoftwareGl;
    const sSize = this.isSoftwareGl ? 512 : 1024;
    this.lastShadowSize = sSize;
    this.dirLight.shadow.mapSize.set(sSize, sSize);
    this.dirLight.shadow.radius = 2;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 85;
    this.dirLight.shadow.camera.left = -24;
    this.dirLight.shadow.camera.right = 24;
    this.dirLight.shadow.camera.top = 24;
    this.dirLight.shadow.camera.bottom = -24;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0x74b0ff, 0.72);
    this.rimLight.position.set(-20, 14, -18);
    this.scene.add(this.rimLight);

    this.playerDarkLight = new THREE.PointLight(0xffe8b8, 0, 16, 1.4);
    this.scene.add(this.playerDarkLight);

    const maxDynLights = this.isSoftwareGl ? 0 : 6;
    for (let i = 0; i < maxDynLights; i++) {
      const pl = new THREE.PointLight(0xffaa55, 0, 11, 1.7);
      this.scene.add(pl);
      this.dynamicLights.push(pl);
    }

    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.borderGroup, this.decoGroup);
    this.scene.add(this.dynamicGroup, this.fxGroup);

    // Instanced pools for sparks & ambient motes
    this.sparkInst = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      64,
    );
    this.sparkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkInst.frustumCulled = false;
    this.sparkInst.count = 0;
    this.fxGroup.add(this.sparkInst);

    this.ambInst = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }),
      140,
    );
    this.ambInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ambInst.frustumCulled = false;
    this.ambInst.count = 0;
    this.fxGroup.add(this.ambInst);

    // Pooled Airdrop Crate + Sky Beacon + Landing Ring
    this.airdropGroup = buildAirdropCrateGroup().group;
    this.airdropGroup.visible = false;
    this.fxGroup.add(this.airdropGroup);

    this.airdropBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.62, 24, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.airdropBeacon.visible = false;
    this.fxGroup.add(this.airdropBeacon);

    this.airdropRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.24, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.airdropRing.rotation.x = -Math.PI * 0.5;
    this.airdropRing.renderOrder = 12;
    this.airdropRing.visible = false;
    this.fxGroup.add(this.airdropRing);

    // 3D Aim indicator meshes (terrain-hugging + depthTest:false so they never clip under nearby items/props)
    this.aimLineGeo = new THREE.BufferGeometry();
    const lineVerts = new Float32Array((AIM_LINE_SEGS + 1) * 2 * 3);
    const lineIdx = new Uint16Array(AIM_LINE_SEGS * 6);
    for (let i = 0; i < AIM_LINE_SEGS; i++) {
      const i0 = i * 2;
      const b = i * 6;
      lineIdx[b] = i0;
      lineIdx[b + 1] = i0 + 1;
      lineIdx[b + 2] = i0 + 3;
      lineIdx[b + 3] = i0;
      lineIdx[b + 4] = i0 + 3;
      lineIdx[b + 5] = i0 + 2;
    }
    this.aimLineGeo.setAttribute('position', new THREE.BufferAttribute(lineVerts, 3));
    this.aimLineGeo.setIndex(new THREE.BufferAttribute(lineIdx, 1));
    this.aimLineMesh = new THREE.Mesh(
      this.aimLineGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimLineMesh.frustumCulled = false;
    this.aimLineMesh.renderOrder = 12;

    this.aimRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.54, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimRingMesh.rotation.x = -Math.PI * 0.5;
    this.aimRingMesh.renderOrder = 13;

    this.aimLockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.15, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff4d4d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimLockRing.rotation.x = -Math.PI * 0.5;
    this.aimLockRing.renderOrder = 13;

    this.aimFanGeo = createPolarSectorGeo(FAN_RAD_STEPS, FAN_ANG_STEPS);
    this.aimFanMesh = new THREE.Mesh(
      this.aimFanGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.16,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimFanMesh.frustumCulled = false;
    this.aimFanMesh.renderOrder = 12;

    const edgeCount = FAN_RAD_STEPS * 2 + FAN_ANG_STEPS * 2 + 1;
    this.aimFanEdgeGeo = new THREE.BufferGeometry();
    this.aimFanEdgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edgeCount * 3), 3));
    this.aimFanEdge = new THREE.Line(
      this.aimFanEdgeGeo,
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimFanEdge.frustumCulled = false;
    this.aimFanEdge.renderOrder = 13;

    this.aimGroup.add(this.aimLineMesh, this.aimRingMesh, this.aimLockRing, this.aimFanMesh, this.aimFanEdge);
    this.fxGroup.add(this.aimGroup);

    // First-person Viewmodel attached to camera
    this.vmArmGroup = new THREE.Group();
    const armMesh = new THREE.Mesh(
      getBevelBoxGeo(0.14, 0.14, 0.34, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe94560, roughness: 0.48 }),
    );
    armMesh.position.set(0.02, -0.1, -0.18);
    const cuffMesh = new THREE.Mesh(
      getBevelBoxGeo(0.16, 0.16, 0.1, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.7 }),
    );
    cuffMesh.position.set(0.02, -0.04, -0.05);
    this.vmArmGroup.add(armMesh, cuffMesh);
    this.viewModelGroup.add(this.vmArmGroup);

    this.vmFlashMesh = new THREE.Mesh(
      getSphereGeo(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe488, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.vmFlashMesh.visible = false;
    this.viewModelGroup.add(this.vmFlashMesh);

    this.viewModelGroup.visible = false;
    this.camera.add(this.viewModelGroup);

    this.chargeRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1.02, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.chargeRingMesh.rotation.x = -Math.PI * 0.5;
    this.chargeRingMesh.renderOrder = 13;
    this.chargeRingMesh.visible = false;
    this.fxGroup.add(this.chargeRingMesh);

    this.texSet = createProceduralTextureSet('leaf', this.getMaxAniso());

    // Low-lying layered ground mist pool (hidden on fast / software GL)
    this.mistMat = new THREE.MeshBasicMaterial({
      color: 0xdcf4ea,
      map: this.texSet.mistMap,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mistInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.mistMat, 60);
    this.mistInst.geometry.rotateX(-Math.PI * 0.5);
    this.mistInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mistInst.frustumCulled = false;
    this.mistInst.renderOrder = 3;
    this.mistInst.count = 0;
    this.fxGroup.add(this.mistInst);

    // 3D Physics bouncing debris pool (wood splinters, barrel staves, armor & stone shards)
    this.debrisInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.16 }),
      160,
    );
    this.debrisInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisInst.castShadow = !this.isSoftwareGl;
    this.debrisInst.frustumCulled = false;
    this.debrisInst.setColorAt(0, new THREE.Color(0xffffff));
    this.debrisInst.count = 0;
    this.fxGroup.add(this.debrisInst);
    for (let i = 0; i < 160; i++) {
      this.debrisSlots.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        age: 0,
        life: 1,
        color: new THREE.Color(0xffffff),
      });
    }

    if (!this.isSoftwareGl) {
      try {
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));

        this.gtaoPass = new GTAOPass(this.scene, this.camera, 1280, 720);
        this.gtaoPass.output = GTAOPass.OUTPUT.Default;
        this.gtaoPass.blendIntensity = 0.62;
        this.gtaoPass.updateGtaoMaterial({
          radius: 0.72,
          distanceExponent: 1.8,
          thickness: 1.0,
          scale: 1.0,
          samples: 8,
          distanceFallOff: 1.0,
        });
        this.gtaoPass.updatePdMaterial({
          lumaPhi: 10,
          depthPhi: 2,
          normalPhi: 3,
          radius: 6,
          rings: 2,
          samples: 10,
        });
        const origGtaoRender = this.gtaoPass.render.bind(this.gtaoPass);
        this.gtaoPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
          const fxVis = this.fxGroup.visible;
          const borderVis = this.borderGroup.visible;
          const skyVis = this.skyMesh.visible;
          this.fxGroup.visible = false;
          this.borderGroup.visible = false;
          this.skyMesh.visible = false;
          try {
            origGtaoRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
          } finally {
            this.fxGroup.visible = fxVis;
            this.borderGroup.visible = borderVis;
            this.skyMesh.visible = skyVis;
          }
        };
        this.gtaoPass.enabled = false;
        this.composer.addPass(this.gtaoPass);

        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.34, 0.42, 0.88);
        this.composer.addPass(this.bloomPass);

        this.gradePass = new ShaderPass(UltraGradeChromaShader);
        this.gradePass.enabled = false;
        this.composer.addPass(this.gradePass);

        this.smaaPass = new SMAAPass();
        this.smaaPass.enabled = false;
        this.composer.addPass(this.smaaPass);

        this.composer.addPass(new OutputPass());
      } catch {
        this.composer = null;
        this.gtaoPass = null;
        this.bloomPass = null;
        this.gradePass = null;
        this.smaaPass = null;
      }
    }
  }

  private getMaxAniso(): number {
    return Math.min(8, Math.max(1, this.renderer.capabilities.getMaxAnisotropy()));
  }

  public resize(w: number, h: number, dpr: number, gfx: string): void {
    const rw = Math.max(1, Math.floor(w));
    const rh = Math.max(1, Math.floor(h));
    const effDpr = this.isSoftwareGl ? 1.0 : dpr;
    if (rw !== this.lastW || rh !== this.lastH || Math.abs(effDpr - this.lastDpr) > 0.01) {
      this.lastW = rw;
      this.lastH = rh;
      this.lastDpr = effDpr;
      this.renderer.setPixelRatio(effDpr);
      this.renderer.setSize(rw, rh, false);
      if (this.composer) {
        this.composer.setPixelRatio(effDpr);
        this.composer.setSize(rw, rh);
        if (this.bloomPass) {
          this.bloomPass.resolution.set(rw * effDpr, rh * effDpr);
        }
      }
      this.hudCanvas.width = Math.max(1, Math.floor(rw * effDpr));
      this.hudCanvas.height = Math.max(1, Math.floor(rh * effDpr));
      this.hudCtx.setTransform(effDpr, 0, 0, effDpr, 0, 0);
    }
    const useShadows = !this.isSoftwareGl && gfx !== 'fast';
    if (this.renderer.shadowMap.enabled !== useShadows) {
      this.renderer.shadowMap.enabled = useShadows;
      this.dirLight.castShadow = useShadows;
    }
    const wantShadowSize = this.isSoftwareGl ? 512 : gfx === 'high' || gfx === 'ultra' ? 2048 : 1024;
    if (wantShadowSize !== this.lastShadowSize) {
      this.lastShadowSize = wantShadowSize;
      this.dirLight.shadow.mapSize.set(wantShadowSize, wantShadowSize);
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    }
    if (this.composer && gfx !== this.lastGfxMode) {
      this.lastGfxMode = gfx;
      const allowGtao = !this.isSoftwareGl && (gfx === 'high' || gfx === 'ultra');
      if (this.gtaoPass) {
        this.gtaoPass.enabled = allowGtao;
        this.gtaoPass.blendIntensity = gfx === 'ultra' ? 0.78 : 0.52;
        if (allowGtao) {
          this.gtaoPass.updateGtaoMaterial({ samples: gfx === 'ultra' ? 12 : 8 });
        }
      }
      if (this.bloomPass) {
        this.bloomPass.enabled = gfx !== 'fast';
        this.bloomPass.strength = gfx === 'ultra' ? 0.38 : 0.32;
      }
      if (this.gradePass) {
        this.gradePass.enabled = gfx === 'ultra';
      }
      if (this.smaaPass) {
        this.smaaPass.enabled = gfx === 'ultra';
      }
    }
  }

  public loadMap(data: MapLoadPayload): void {
    // Dispose previous terrain & borders
    if (this.terrainMesh) {
      this.worldGroup.remove(this.terrainMesh);
      this.terrainMesh.geometry.dispose();
      (this.terrainMesh.material as THREE.Material).dispose();
      this.terrainMesh = null;
    }
    while (this.borderGroup.children.length) {
      const ch = this.borderGroup.children[0] as THREE.Mesh;
      this.borderGroup.remove(ch);
      ch.geometry?.dispose();
    }
    if (this.wallBaseInst) {
      this.worldGroup.remove(this.wallBaseInst);
      this.wallBaseInst.geometry.dispose();
      (this.wallBaseInst.material as THREE.Material).dispose();
      this.wallBaseInst = null;
    }
    if (this.wallCapInst) {
      this.worldGroup.remove(this.wallCapInst);
      this.wallCapInst.geometry.dispose();
      (this.wallCapInst.material as THREE.Material).dispose();
      this.wallCapInst = null;
    }
    if (this.outerMonolithInst) {
      this.worldGroup.remove(this.outerMonolithInst);
      this.outerMonolithInst.geometry.dispose();
      (this.outerMonolithInst.material as THREE.Material).dispose();
      this.outerMonolithInst = null;
    }
    if (this.outerRidgeInst) {
      this.worldGroup.remove(this.outerRidgeInst);
      this.outerRidgeInst.geometry.dispose();
      (this.outerRidgeInst.material as THREE.Material).dispose();
      this.outerRidgeInst = null;
    }
    if (this.outerAccentInst) {
      this.worldGroup.remove(this.outerAccentInst);
      this.outerAccentInst.geometry.dispose();
      (this.outerAccentInst.material as THREE.Material).dispose();
      this.outerAccentInst = null;
    }
    if (this.scatterInst) {
      this.worldGroup.remove(this.scatterInst);
      this.scatterInst.geometry.dispose();
      (this.scatterInst.material as THREE.Material).dispose();
      this.scatterInst = null;
    }
    if (this.moatMesh) {
      this.worldGroup.remove(this.moatMesh);
      this.moatMesh.geometry.dispose();
      (this.moatMesh.material as THREE.Material).dispose();
      this.moatMesh = null;
    }
    while (this.decoGroup.children.length) {
      this.decoGroup.remove(this.decoGroup.children[0]);
    }
    this.decoLightAnchors = [];
    this.mistAnchors = [];
    this.mistInst.count = 0;

    // Clear transient combat decals, debris, shockwaves, and dissolving corpses on map load
    for (let i = 0; i < this.decalPool.length; i++) {
      this.decalPool[i].mesh.visible = false;
      this.decalPool[i].age = this.decalPool[i].life;
    }
    for (let i = 0; i < this.debrisSlots.length; i++) {
      this.debrisSlots[i].active = false;
    }
    this.debrisInst.count = 0;
    for (let i = 0; i < this.shockPool.length; i++) {
      this.shockPool[i].active = false;
      this.shockPool[i].mesh.visible = false;
    }
    for (let i = 0; i < this.corpsePool.length; i++) {
      this.corpsePool[i].active = false;
      this.corpsePool[i].rig.root.visible = false;
    }
    this.groundYFn = data.groundY;

    // Cache wall grid for compact corner minimap radar
    this.mapGridW = Math.max(4, data.gridW || 24);
    this.mapGridH = Math.max(4, data.gridH || 24);
    this.mapWallGrid = new Uint8Array(this.mapGridW * this.mapGridH);
    if (data.cells) {
      for (let i = 0; i < this.mapGridH; i++) {
        const row = data.cells[i];
        if (!row) continue;
        for (let j = 0; j < this.mapGridW; j++) {
          const ch = row[j];
          if (ch === '#' || ch === '*') {
            this.mapWallGrid[i * this.mapGridW + j] = 1;
          }
        }
      }
    }

    // Biome texture set
    const biome: BiomeKind = data.darkMode
      ? 'void'
      : data.ambKind === 'sand'
        ? 'sand'
        : data.ambKind === 'snow'
          ? 'snow'
          : data.ambKind === 'ember'
            ? 'ember'
            : data.ambKind === 'gold'
              ? 'gold'
              : 'leaf';
    if (!this.texSet || this.currentBiome !== biome) {
      this.texSet?.dispose();
      this.texSet = createProceduralTextureSet(biome, this.getMaxAniso());
      this.currentBiome = biome;
      this.mistMat.map = this.texSet.mistMap;
      this.mistMat.needsUpdate = true;
    }

    // Sky & Fog setup
    const topCol = new THREE.Color(data.skyTop || '#0d1d29');
    const botCol = new THREE.Color(data.skyBot || '#1d3c34');
    const horizHex = parseRgbCss(data.horizon, botCol.getHex());
    this.skyUniforms.uTop.value.copy(topCol);
    this.skyUniforms.uBot.value.copy(botCol);
    this.skyUniforms.uHoriz.value.setHex(horizHex);
    this.skyUniforms.uDark.value = data.darkMode ? 1.0 : 0.0;

    const fogHex = data.darkMode ? 0x050712 : botCol.clone().lerp(new THREE.Color(horizHex), 0.35).getHex();
    (this.scene.fog as THREE.FogExp2).color.setHex(fogHex);
    (this.scene.fog as THREE.FogExp2).density = data.darkMode ? 0.042 : 0.011;

    // Lighting balance for biome & dark mode
    if (data.darkMode) {
      this.hemiLight.intensity = 0.28;
      this.dirLight.intensity = 0.42;
      this.dirLight.color.setHex(0x7c8cff);
      this.rimLight.intensity = 0.35;
      this.scene.environmentIntensity = 0.28;
    } else if (biome === 'sand') {
      this.hemiLight.intensity = 0.78;
      this.dirLight.intensity = 2.25;
      this.dirLight.color.setHex(0xffe9c2);
      this.rimLight.intensity = 0.72;
      this.scene.environmentIntensity = 0.75;
    } else if (biome === 'snow') {
      this.hemiLight.intensity = 0.85;
      this.dirLight.intensity = 2.05;
      this.dirLight.color.setHex(0xeef6ff);
      this.rimLight.intensity = 0.85;
      this.scene.environmentIntensity = 0.82;
    } else if (biome === 'ember') {
      this.hemiLight.intensity = 0.52;
      this.dirLight.intensity = 1.85;
      this.dirLight.color.setHex(0xffc098);
      this.rimLight.intensity = 0.85;
      this.scene.environmentIntensity = 0.65;
    } else {
      this.hemiLight.intensity = 0.72;
      this.dirLight.intensity = 2.0;
      this.dirLight.color.setHex(0xfff1dc);
      this.rimLight.intensity = 0.72;
      this.scene.environmentIntensity = 0.74;
    }

    // Build seamless sculpted high-res terrain mesh + extended outer skirt
    this.buildTerrainMesh(data);
    this.buildArenaPerimeter(data);
    this.buildWallsInstanced(data);
    this.buildStaticDecos(data);
    this.buildBiomeScatter(data);
    this.buildMoatSurface(data);
    this.buildFloorMist(data);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildTerrainMesh(data: MapLoadPayload): void {
    const gw = data.gridW;
    const gh = data.gridH;
    const pad = 26;
    const minX = -gw - pad;
    const maxX = gw + pad;
    const minZ = -gh - pad;
    const maxZ = gh + pad;
    const segX = Math.min(180, (gw + pad) * 2);
    const segZ = Math.min(180, (gh + pad) * 2);

    const floorRgb = hexToRgbTuple(data.floor, [24, 34, 54]);
    const altRgb = hexToRgbTuple(data.floorAlt || data.floor, floorRgb);
    const pathRgb = hexToRgbTuple(data.pathCol || data.floor, floorRgb);

    const cols = segX + 1;
    const rows = segZ + 1;
    const vCount = cols * rows;
    const pos = new Float32Array(vCount * 3);
    const col = new Float32Array(vCount * 3);
    const uv = new Float32Array(vCount * 2);

    const sampleCellColor = (gx: number, gz: number, y: number, out: THREE.Color) => {
      const fx = Math.max(0, Math.min(gw - 1.001, gx * 0.5 + gw * 0.5));
      const fz = Math.max(0, Math.min(gh - 1.001, gh * 0.5 - gz * 0.5));
      const j0 = Math.floor(fx);
      const i0 = Math.floor(fz);
      const tx = fx - j0;
      const tz = fz - i0;

      const getRgb = (ii: number, jj: number): [number, number, number] => {
        const ch = data.cells?.[ii]?.[jj] || '';
        if (ch === '=') return pathRgb;
        if (ch === '_') return altRgb;
        return floorRgb;
      };
      const c00 = getRgb(i0, j0);
      const c10 = getRgb(i0, Math.min(gw - 1, j0 + 1));
      const c01 = getRgb(Math.min(gh - 1, i0 + 1), j0);
      const c11 = getRgb(Math.min(gh - 1, i0 + 1), Math.min(gw - 1, j0 + 1));

      const w00 = (1 - tx) * (1 - tz);
      const w10 = tx * (1 - tz);
      const w01 = (1 - tx) * tz;
      const w11 = tx * tz;
      let r = c00[0] * w00 + c10[0] * w10 + c01[0] * w01 + c11[0] * w11;
      let g = c00[1] * w00 + c10[1] * w10 + c01[1] * w01 + c11[1] * w11;
      let b = c00[2] * w00 + c10[2] * w10 + c01[2] * w01 + c11[2] * w11;

      // Subtle elevation shading + lift dark palette slightly for PBR contrast
      const lift = 1.38 + Math.max(-0.22, Math.min(0.28, y * 0.15));
      r = Math.min(255, r * lift);
      g = Math.min(255, g * lift);
      b = Math.min(255, b * lift);
      out.setRGB(r / 255, g / 255, b / 255).convertSRGBToLinear();
    };

    const tmpC = new THREE.Color();
    for (let iz = 0; iz < rows; iz++) {
      const tz = iz / segZ;
      const gz = minZ + (maxZ - minZ) * tz;
      const threeZ = -gz;
      for (let ix = 0; ix < cols; ix++) {
        const tx = ix / segX;
        const gx = minX + (maxX - minX) * tx;
        const idx = iz * cols + ix;

        // Clamp sampling at arena edge, then smoothly roll off outer mountains/valleys
        const cx = Math.max(-gw, Math.min(gw, gx));
        const cz = Math.max(-gh, Math.min(gh, gz));
        let y = data.groundY(cx, cz);
        const dxOut = Math.max(0, Math.abs(gx) - gw);
        const dzOut = Math.max(0, Math.abs(gz) - gh);
        const dOut = Math.hypot(dxOut, dzOut);
        if (dOut > 0) {
          const rimWave = Math.sin(gx * 0.14) * Math.cos(gz * 0.14) * 1.8 + Math.sin((gx + gz) * 0.08) * 1.1;
          y += Math.sin(Math.min(1, dOut / 12) * Math.PI * 0.5) * (rimWave - dOut * 0.22);
        }

        pos[idx * 3] = gx;
        pos[idx * 3 + 1] = y;
        pos[idx * 3 + 2] = threeZ;

        uv[idx * 2] = gx * 0.14;
        uv[idx * 2 + 1] = gz * 0.14;

        sampleCellColor(cx, cz, y, tmpC);
        if (dOut > 0) {
          const fade = Math.max(0.45, 1 - dOut * 0.025);
          tmpC.multiplyScalar(fade);
        }
        col[idx * 3] = tmpC.r;
        col[idx * 3 + 1] = tmpC.g;
        col[idx * 3 + 2] = tmpC.b;
      }
    }

    const indices: number[] = [];
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * cols + ix;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        // Note: threeZ decreases as gz increases, so winding order is a -> b -> d, a -> d -> c to face +Y
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.texSet!.groundMap,
      bumpMap: this.texSet!.groundBump,
      bumpScale: 0.13,
      roughness: this.currentBiome === 'snow' ? 0.48 : this.currentBiome === 'sand' ? 0.90 : 0.83,
      metalness: 0.04,
    });

    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.receiveShadow = true;
    this.worldGroup.add(this.terrainMesh);
  }

  private buildArenaPerimeter(data: MapLoadPayload): void {
    const hw = data.gridW;
    const hh = data.gridH;
    const borderColor = data.darkMode ? 0x8b6dff : 0xe94560;
    const mat = new THREE.MeshBasicMaterial({
      color: borderColor,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });

    const addEdge = (x0: number, z0: number, x1: number, z1: number, steps: number) => {
      const verts: number[] = [];
      const idx: number[] = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        const y = data.groundY(x, z);
        verts.push(x, y + 0.02, -z, x, y + 0.22, -z);
        if (s < steps) {
          const b = s * 2;
          idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      this.borderGroup.add(m);
    };

    addEdge(-hw, hh, hw, hh, data.gridW);
    addEdge(-hw, -hh, hw, -hh, data.gridW);
    addEdge(-hw, -hh, -hw, hh, data.gridH);
    addEdge(hw, -hh, hw, hh, data.gridH);

    // Outer scenic backdrop monolith spires outside playable arena bounds (1 draw call)
    const spireCount = 28;
    const spireGeo = new THREE.CylinderGeometry(0.65, 1.55, 9.0, 5);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.08,
    });
    this.outerMonolithInst = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
    this.outerMonolithInst.receiveShadow = true;
    const wallRgb = data.wall || [108, 122, 168];
    const baseRimR = Math.max(hw, hh) + 7.5;
    for (let i = 0; i < spireCount; i++) {
      const ang = (i / spireCount) * Math.PI * 2 + 0.11;
      const radJitter = 4.0 + ((i * 37) % 11);
      const rDist = baseRimR + radJitter;
      const gx = Math.max(-hw - 22, Math.min(hw + 22, Math.cos(ang) * rDist));
      const gz = Math.max(-hh - 22, Math.min(hh + 22, Math.sin(ang) * rDist));
      const cx = Math.max(-hw, Math.min(hw, gx));
      const cz = Math.max(-hh, Math.min(hh, gz));
      const sy = data.groundY(cx, cz) - 2.2;
      const hScale = 0.72 + ((i * 19) % 10) * 0.11;
      const wScale = 0.85 + ((i * 13) % 7) * 0.12;
      _scaleV.set(wScale, hScale, wScale);
      _quat.setFromAxisAngle(_upAxis, (i * 1.7) % (Math.PI * 2));
      _mat4.compose(_v3A.set(gx, sy + hScale * 3.8, -gz), _quat, _scaleV);
      this.outerMonolithInst.setMatrixAt(i, _mat4);

      const shade = 0.52 + ((i * 23) % 9) * 0.04;
      _colA
        .setRGB(
          Math.min(1, (wallRgb[0] * shade) / 255),
          Math.min(1, (wallRgb[1] * shade) / 255),
          Math.min(1, (wallRgb[2] * shade) / 255),
        )
        .convertSRGBToLinear();
      this.outerMonolithInst.setColorAt(i, _colA);
    }
    this.outerMonolithInst.instanceMatrix.needsUpdate = true;
    if (this.outerMonolithInst.instanceColor) this.outerMonolithInst.instanceColor.needsUpdate = true;
    this.outerMonolithInst.computeBoundingSphere();
    this.worldGroup.add(this.outerMonolithInst);

    // Distant sculpted mountain ridge ring framing the arena horizon (1 draw call)
    const ridgeCount = 42;
    const ridgeGeo = new THREE.ConeGeometry(4.8, 15.0, 5);
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    this.outerRidgeInst = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ridgeCount);
    const floorRgb = hexToRgbTuple(data.floor, [44, 62, 74]);
    const ridgeBaseR = Math.max(hw, hh) + 19.5;
    for (let i = 0; i < ridgeCount; i++) {
      const ang = (i / ridgeCount) * Math.PI * 2 + ((i % 3) - 1) * 0.05;
      const rDist = ridgeBaseR + ((i * 29) % 10);
      const gx = Math.cos(ang) * rDist;
      const gz = Math.sin(ang) * rDist;
      const hScale = 0.78 + ((i * 17) % 9) * 0.14;
      const wScale = 0.95 + ((i * 11) % 6) * 0.16;
      _scaleV.set(wScale, hScale, wScale);
      _quat.setFromAxisAngle(_upAxis, (i * 0.9) % (Math.PI * 2));
      _mat4.compose(_v3A.set(gx, hScale * 4.4 - 4.2, -gz), _quat, _scaleV);
      this.outerRidgeInst.setMatrixAt(i, _mat4);

      const mixR = (floorRgb[0] * 0.55 + wallRgb[0] * 0.45) * (0.62 + ((i * 7) % 5) * 0.08);
      const mixG = (floorRgb[1] * 0.55 + wallRgb[1] * 0.45) * (0.62 + ((i * 7) % 5) * 0.08);
      const mixB = (floorRgb[2] * 0.55 + wallRgb[2] * 0.45) * (0.62 + ((i * 7) % 5) * 0.08);
      _colA.setRGB(Math.min(1, mixR / 255), Math.min(1, mixG / 255), Math.min(1, mixB / 255)).convertSRGBToLinear();
      this.outerRidgeInst.setColorAt(i, _colA);
    }
    this.outerRidgeInst.instanceMatrix.needsUpdate = true;
    if (this.outerRidgeInst.instanceColor) this.outerRidgeInst.instanceColor.needsUpdate = true;
    this.outerRidgeInst.computeBoundingSphere();
    this.worldGroup.add(this.outerRidgeInst);

    // Biome-specific glowing exterior landmarks (crystals/lava spires/ice shards/ruin pillars)
    const accentCount = 16;
    const isEmissiveBiome = this.currentBiome === 'ember' || this.currentBiome === 'void' || this.currentBiome === 'snow';
    const accentGeo =
      this.currentBiome === 'sand' || this.currentBiome === 'gold'
        ? new THREE.BoxGeometry(1.5, 6.2, 1.5)
        : new THREE.OctahedronGeometry(1.45, 0);
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: isEmissiveBiome ? 0.25 : 0.72,
      metalness: 0.18,
      emissive:
        this.currentBiome === 'ember'
          ? 0xff5a18
          : this.currentBiome === 'void'
            ? 0x7b4dff
            : this.currentBiome === 'snow'
              ? 0x2675a8
              : 0x000000,
      emissiveIntensity: this.currentBiome === 'ember' ? 0.95 : this.currentBiome === 'void' ? 0.85 : 0.25,
      flatShading: true,
    });
    this.outerAccentInst = new THREE.InstancedMesh(accentGeo, accentMat, accentCount);
    const accR = Math.max(hw, hh) + 12.5;
    for (let i = 0; i < accentCount; i++) {
      const ang = (i / accentCount) * Math.PI * 2 + 0.22;
      const rDist = accR + ((i * 19) % 6);
      const gx = Math.cos(ang) * rDist;
      const gz = Math.sin(ang) * rDist;
      const scY = 1.6 + ((i * 13) % 5) * 0.45;
      const scXZ = 0.85 + ((i * 7) % 4) * 0.25;
      _scaleV.set(scXZ, scY, scXZ);
      _quat.setFromAxisAngle(_upAxis, i * 0.7);
      _mat4.compose(_v3A.set(gx, scY * 1.15 - 1.2, -gz), _quat, _scaleV);
      this.outerAccentInst.setMatrixAt(i, _mat4);
      if (this.currentBiome === 'ember') _colA.setRGB(1.0, 0.42, 0.16);
      else if (this.currentBiome === 'void') _colA.setRGB(0.66, 0.42, 1.0);
      else if (this.currentBiome === 'snow') _colA.setRGB(0.55, 0.88, 1.0);
      else if (this.currentBiome === 'sand') _colA.setRGB(0.86, 0.68, 0.42);
      else if (this.currentBiome === 'gold') _colA.setRGB(0.95, 0.78, 0.32);
      else _colA.setRGB(0.32, 0.62, 0.42);
      _colA.convertSRGBToLinear();
      this.outerAccentInst.setColorAt(i, _colA);
    }
    this.outerAccentInst.instanceMatrix.needsUpdate = true;
    if (this.outerAccentInst.instanceColor) this.outerAccentInst.instanceColor.needsUpdate = true;
    this.outerAccentInst.computeBoundingSphere();
    this.worldGroup.add(this.outerAccentInst);
  }

  private buildWallsInstanced(data: MapLoadPayload): void {
    const walls = data.wallList;
    if (!walls.length) return;

    const baseGeo = getBoxGeo(2.0, 2.9, 2.0);
    const capGeo = getBevelBoxGeo(2.14, 0.28, 2.14, 0.05);

    const baseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.texSet!.wallMap,
      bumpMap: this.texSet!.wallBump,
      bumpScale: 0.15,
      roughness: 0.80,
      metalness: 0.08,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.22,
    });

    this.wallBaseInst = new THREE.InstancedMesh(baseGeo, baseMat, walls.length);
    this.wallCapInst = new THREE.InstancedMesh(capGeo, capMat, walls.length);
    this.wallBaseInst.castShadow = true;
    this.wallBaseInst.receiveShadow = true;
    this.wallCapInst.castShadow = true;
    this.wallCapInst.receiveShadow = true;

    const fallbackCol = data.wall || [108, 122, 168];
    const altCol = data.wallAlt || fallbackCol;

    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const baseY = (w.gy || 0) + 0.22;
      _mat4.makeTranslation(w.x, baseY + 1.45, -w.z);
      this.wallBaseInst.setMatrixAt(i, _mat4);

      _mat4.makeTranslation(w.x, baseY + 2.98, -w.z);
      this.wallCapInst.setMatrixAt(i, _mat4);

      const c = w.col || fallbackCol;
      _colA.setRGB(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear();
      this.wallBaseInst.setColorAt(i, _colA);

      const capRgb = w.alt ? altCol : c;
      _colB
        .setRGB(
          Math.min(1, (capRgb[0] * 1.15) / 255),
          Math.min(1, (capRgb[1] * 1.15) / 255),
          Math.min(1, (capRgb[2] * 1.15) / 255),
        )
        .convertSRGBToLinear();
      this.wallCapInst.setColorAt(i, _colB);
    }

    this.wallBaseInst.instanceMatrix.needsUpdate = true;
    if (this.wallBaseInst.instanceColor) this.wallBaseInst.instanceColor.needsUpdate = true;
    this.wallBaseInst.computeBoundingSphere();

    this.wallCapInst.instanceMatrix.needsUpdate = true;
    if (this.wallCapInst.instanceColor) this.wallCapInst.instanceColor.needsUpdate = true;
    this.wallCapInst.computeBoundingSphere();

    this.worldGroup.add(this.wallBaseInst, this.wallCapInst);
  }

  private buildStaticDecos(data: MapLoadPayload): void {
    for (let i = 0; i < data.decos.length; i++) {
      const d = data.decos[i];
      const grp = buildDecoGroup(d.t);
      grp.position.set(d.x, d.gy || 0, -d.z);
      grp.rotation.y = Math.PI - (d.rot || 0);
      grp.userData.decoType = d.t;
      grp.userData.baseX = d.x;
      this.decoGroup.add(grp);

      if (d.t === 'fire' || d.t === 'lamp' || d.t === 'crystal') {
        this.decoLightAnchors.push({
          x: d.x,
          y: (d.gy || 0) + (d.t === 'lamp' ? 1.55 : 0.7),
          z: -d.z,
          col: d.t === 'crystal' ? 0xa070ff : d.t === 'fire' ? 0xff7b28 : 0xffcf6b,
          baseInt: d.t === 'fire' ? 3.2 : d.t === 'lamp' ? 2.6 : 1.9,
          dist: d.t === 'crystal' ? 8.5 : 11.5,
          flicker: d.t === 'fire',
        });
      }
    }
  }

  private buildBiomeScatter(data: MapLoadPayload): void {
    const isGrassBiome =
      this.currentBiome === 'leaf' ||
      this.currentBiome === 'gold' ||
      this.currentBiome === 'sand' ||
      this.currentBiome === 'void';
    const count = isGrassBiome ? 520 : 180;
    const geo = isGrassBiome ? createCrossedGrassGeo() : new THREE.ConeGeometry(0.11, 0.25, 4);
    if (!isGrassBiome) geo.translate(0, 0.11, 0);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: isGrassBiome ? 0.78 : 0.42,
      metalness: isGrassBiome ? 0.02 : 0.18,
      side: isGrassBiome ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (isGrassBiome) {
      mat.customProgramCacheKey = () => 'wind-grass-v1';
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = sharedShaderTime;
        shader.uniforms.uPlayerPos = { value: this.grassPlayerPos };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uPlayerPos;')
          .replace(
            'mvPosition = modelViewMatrix * mvPosition;',
            `
            float gH = clamp(position.y * 2.25, 0.0, 1.0);
            float gBend = gH * gH;
            float wWave = sin(uTime * 2.6 + mvPosition.x * 0.65 + mvPosition.z * 0.55) * 0.13
                        + cos(uTime * 4.8 + mvPosition.x * 1.35 - mvPosition.z * 1.1) * 0.05;
            mvPosition.x += wWave * gBend;
            mvPosition.z += cos(uTime * 2.1 + mvPosition.z * 0.72) * 0.085 * gBend;
            vec2 gAway = mvPosition.xz - uPlayerPos.xz;
            float gDist = length(gAway);
            if (gDist < 2.35 && gDist > 0.01) {
              float gPush = (1.0 - smoothstep(0.25, 2.35, gDist)) * 0.62 * gBend;
              mvPosition.xz += (gAway / gDist) * gPush;
              mvPosition.y -= gPush * 0.24;
            }
            mvPosition = modelViewMatrix * mvPosition;
            `,
          );
      };
    }

    this.scatterInst = new THREE.InstancedMesh(geo, mat, count);
    this.scatterInst.receiveShadow = true;

    const gw = data.gridW;
    const gh = data.gridH;
    let placed = 0;
    let seed = (gw * 97 + gh * 53 + 1337) >>> 0;
    const nextRng = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const maxTries = isGrassBiome ? 1600 : 750;
    for (let tries = 0; tries < maxTries && placed < count; tries++) {
      const i = 1 + Math.floor(nextRng() * Math.max(1, gh - 2));
      const j = 1 + Math.floor(nextRng() * Math.max(1, gw - 2));
      const ch = data.cells?.[i]?.[j] || '';
      if (ch === '#' || ch === '*') continue;
      if (isGrassBiome && ch === '=' && nextRng() < 0.72) continue;
      const cx = (j - (gw - 1) / 2) * 2 + (nextRng() - 0.5) * 1.55;
      const cz = ((gh - 1) / 2 - i) * 2 + (nextRng() - 0.5) * 1.55;
      const gy = data.groundY(cx, cz);

      const sXZ = isGrassBiome ? 0.78 + nextRng() * 0.92 : 0.7 + nextRng() * 0.85;
      const sY = isGrassBiome ? 0.7 + nextRng() * 1.15 : 0.65 + nextRng() * 1.05;
      _scaleV.set(sXZ, sY, sXZ);
      _quat.setFromAxisAngle(_upAxis, nextRng() * Math.PI * 2);
      _mat4.compose(_v3A.set(cx, gy - 0.02, -cz), _quat, _scaleV);
      this.scatterInst.setMatrixAt(placed, _mat4);

      if (this.currentBiome === 'sand') {
        _colA.setRGB(0.68 + nextRng() * 0.14, 0.58 + nextRng() * 0.12, 0.30);
      } else if (this.currentBiome === 'snow') {
        _colA.setRGB(0.68 + nextRng() * 0.2, 0.86 + nextRng() * 0.12, 0.98);
      } else if (this.currentBiome === 'ember') {
        _colA.setRGB(0.65 + nextRng() * 0.3, 0.25 + nextRng() * 0.15, 0.15);
      } else if (this.currentBiome === 'void') {
        _colA.setRGB(0.32 + nextRng() * 0.18, 0.24 + nextRng() * 0.14, 0.58 + nextRng() * 0.26);
      } else if (this.currentBiome === 'gold') {
        _colA.setRGB(0.75 + nextRng() * 0.2, 0.64 + nextRng() * 0.18, 0.28);
      } else {
        _colA.setRGB(0.20 + nextRng() * 0.14, 0.52 + nextRng() * 0.24, 0.24 + nextRng() * 0.12);
      }
      _colA.convertSRGBToLinear();
      this.scatterInst.setColorAt(placed, _colA);
      placed++;
    }

    this.scatterInst.count = placed;
    this.scatterInst.instanceMatrix.needsUpdate = true;
    if (this.scatterInst.instanceColor) this.scatterInst.instanceColor.needsUpdate = true;
    this.scatterInst.computeBoundingSphere();
    this.worldGroup.add(this.scatterInst);
  }

  private buildMoatSurface(data: MapLoadPayload): void {
    const gw = data.gridW;
    const gh = data.gridH;
    const shape = new THREE.Shape();
    const outerW = gw + 28;
    const outerH = gh + 28;
    shape.moveTo(-outerW, -outerH);
    shape.lineTo(outerW, -outerH);
    shape.lineTo(outerW, outerH);
    shape.lineTo(-outerW, outerH);
    shape.closePath();

    const hole = new THREE.Path();
    const inW = gw + 0.6;
    const inH = gh + 0.6;
    hole.moveTo(-inW, -inH);
    hole.lineTo(inW, -inH);
    hole.lineTo(inW, inH);
    hole.lineTo(-inW, inH);
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ShapeGeometry(shape, 1);
    geo.rotateX(-Math.PI * 0.5);

    const isLava = this.currentBiome === 'ember';
    const isVoid = this.currentBiome === 'void';
    const isSnow = this.currentBiome === 'snow';
    const isSand = this.currentBiome === 'sand';

    const colDeep = isLava
      ? new THREE.Color(0x3a0903)
      : isVoid
        ? new THREE.Color(0x130828)
        : isSnow
          ? new THREE.Color(0x0b2a44)
          : isSand
            ? new THREE.Color(0x0c4c56)
            : new THREE.Color(0x0a3846);
    const colBright = isLava
      ? new THREE.Color(0xff5b14)
      : isVoid
        ? new THREE.Color(0x7c4dff)
        : isSnow
          ? new THREE.Color(0x6fd8ff)
          : isSand
            ? new THREE.Color(0x28c7b8)
            : new THREE.Color(0x2fa89c);

    const moatMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedShaderTime,
        uDeep: { value: colDeep },
        uBright: { value: colBright },
        uIsLava: { value: isLava ? 1.0 : 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uBright;
        uniform float uIsLava;
        varying vec3 vWorldPos;
        void main() {
          vec2 p = vWorldPos.xz;
          float w1 = sin(p.x * 0.65 + uTime * (1.2 + uIsLava * 0.4)) * cos(p.y * 0.65 - uTime * 1.05);
          float w2 = sin((p.x + p.y) * 1.15 - uTime * 2.1) * 0.5;
          float wave = w1 + w2;
          float crest = smoothstep(0.35, 1.25, wave);
          vec3 col = mix(uDeep, uBright, 0.35 + crest * 0.65);
          if (uIsLava > 0.5) {
            float hot = smoothstep(0.8, 1.35, wave);
            col += vec3(1.1, 0.72, 0.18) * hot;
          } else {
            float spec = pow(max(0.0, sin(p.x * 1.9 + uTime * 3.2) * cos(p.y * 1.9 - uTime * 2.6)), 6.0);
            col += vec3(0.75, 0.92, 1.0) * spec * 0.55;
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.moatMesh = new THREE.Mesh(geo, moatMat);
    this.moatMesh.position.y = -0.78;
    this.worldGroup.add(this.moatMesh);
  }

  private buildFloorMist(data: MapLoadPayload): void {
    const gw = data.gridW;
    const gh = data.gridH;
    const count = 56;
    let seed = (gw * 131 + gh * 71 + 4242) >>> 0;
    const nextRng = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const tint =
      this.currentBiome === 'ember'
        ? 0xff9f68
        : this.currentBiome === 'snow'
          ? 0xdaf2ff
          : this.currentBiome === 'void'
            ? 0xa47cff
            : this.currentBiome === 'sand'
              ? 0xf5d49c
              : this.currentBiome === 'gold'
                ? 0xffe49c
                : 0xc8f0da;
    this.mistMat.color.setHex(tint);
    this.mistAnchors = [];
    for (let i = 0; i < count; i++) {
      this.mistAnchors.push({
        x: (nextRng() * 2 - 1) * (gw - 1.5),
        z: (nextRng() * 2 - 1) * (gh - 1.5),
        sc: 3.0 + nextRng() * 3.4,
        spd: 0.45 + nextRng() * 0.55,
        ph: nextRng() * Math.PI * 2,
      });
    }
  }

  public spawnDecal(
    kind: 'scorch' | 'crack' | 'frost' | 'foot',
    x: number,
    z: number,
    radius = 1.0,
    rotY = 0,
  ): void {
    if (!this.texSet) return;
    let slot = this.decalPool.find((d) => !d.mesh.visible);
    if (!slot) {
      if (this.decalPool.length < 96) {
        const mat = new THREE.MeshBasicMaterial({
          map: this.texSet.decalScorch,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.renderOrder = 4;
        this.fxGroup.add(mesh);
        slot = { mesh, mat, age: 0, life: 10, baseOpacity: 0.85 };
        this.decalPool.push(slot);
      } else {
        slot = this.decalPool[this.decalNextIdx % this.decalPool.length];
        this.decalNextIdx++;
      }
    }

    const texMap =
      kind === 'scorch'
        ? this.texSet.decalScorch
        : kind === 'crack'
          ? this.texSet.decalCrack
          : kind === 'frost'
            ? this.texSet.decalFrost
            : this.texSet.decalFoot;
    slot.mat.map = texMap;
    slot.mat.color.setHex(0xffffff);
    slot.mat.needsUpdate = true;

    slot.life = kind === 'scorch' ? 14 : kind === 'crack' ? 11 : kind === 'frost' ? 6.5 : 4.2;
    slot.age = 0;
    slot.baseOpacity = kind === 'foot' ? 0.52 : 0.9;
    slot.mat.opacity = slot.baseOpacity;

    const gy = this.groundYFn(x, z);
    const eps = 0.35;
    const nX = this.groundYFn(x - eps, z) - this.groundYFn(x + eps, z);
    const nZ = -(this.groundYFn(x, z - eps) - this.groundYFn(x, z + eps));
    _v3A.set(nX, eps * 2, nZ).normalize();
    _quat.setFromUnitVectors(_upAxis, _v3A);
    const yawQ = new THREE.Quaternion().setFromAxisAngle(_upAxis, -rotY);
    _quat.multiply(yawQ);
    const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI * 0.5);
    _quat.multiply(flatQ);

    slot.mesh.quaternion.copy(_quat);
    slot.mesh.position.set(x, gy + 0.035, -z);
    slot.mesh.scale.setScalar(Math.max(0.35, radius));
    slot.mesh.visible = true;
  }

  public spawnDebris(
    kind: 'wood' | 'barrel' | 'armor' | 'stone',
    x: number,
    z: number,
    count = 12,
    customRgb?: [number, number, number],
  ): void {
    const gy = this.groundYFn(x, z);
    let spawned = 0;
    for (let i = 0; i < this.debrisSlots.length && spawned < count; i++) {
      const s = this.debrisSlots[i];
      if (s.active) continue;
      s.active = true;
      s.age = 0;
      s.life = 1.3 + Math.random() * 0.8;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.2;
      s.x = x + Math.cos(ang) * 0.25;
      s.z = -z + Math.sin(ang) * 0.25;
      s.y = gy + 0.35 + Math.random() * 0.55;
      s.vx = Math.cos(ang) * spd;
      s.vz = Math.sin(ang) * spd;
      s.vy = 4.2 + Math.random() * 5.8;
      s.rx = Math.random() * Math.PI;
      s.ry = Math.random() * Math.PI;
      s.rz = Math.random() * Math.PI;
      s.vrx = (Math.random() - 0.5) * 18;
      s.vry = (Math.random() - 0.5) * 18;
      s.vrz = (Math.random() - 0.5) * 18;

      if (kind === 'wood') {
        s.sx = 0.65 + Math.random() * 0.6;
        s.sy = 0.55 + Math.random() * 0.4;
        s.sz = 1.2 + Math.random() * 0.9;
        s.color.setRGB(0.62 + Math.random() * 0.16, 0.38 + Math.random() * 0.12, 0.18).convertSRGBToLinear();
      } else if (kind === 'barrel') {
        s.sx = 0.8 + Math.random() * 0.6;
        s.sy = 0.7 + Math.random() * 0.4;
        s.sz = 1.0 + Math.random() * 0.7;
        if (spawned % 3 === 0) s.color.setHex(0x3a404e);
        else s.color.setHex(0xd93838);
      } else if (kind === 'armor') {
        s.sx = 0.85 + Math.random() * 0.6;
        s.sy = 0.85 + Math.random() * 0.6;
        s.sz = 0.85 + Math.random() * 0.6;
        if (customRgb) {
          s.color.setRGB(customRgb[0] / 255, customRgb[1] / 255, customRgb[2] / 255).convertSRGBToLinear();
        } else {
          s.color.setHex(0x8be08a);
        }
      } else {
        s.sx = 0.9 + Math.random() * 0.8;
        s.sy = 0.9 + Math.random() * 0.8;
        s.sz = 0.9 + Math.random() * 0.8;
        const g = 0.45 + Math.random() * 0.25;
        s.color.setRGB(g, g * 0.96, g * 0.92).convertSRGBToLinear();
      }
      spawned++;
    }
  }

  public spawnShockwave(x: number, z: number, maxR = 3.2, colHex = 0xffe490, dur = 0.36): void {
    let slot = this.shockPool.find((s) => !s.active);
    if (!slot && this.shockPool.length < 12) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uProgress: { value: 0 },
          uColor: { value: new THREE.Color(colHex) },
        },
        vertexShader: `
          varying vec3 vNormalV;
          varying vec3 vLocalP;
          void main() {
            vLocalP = position;
            vNormalV = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uProgress;
          uniform vec3 uColor;
          varying vec3 vNormalV;
          varying vec3 vLocalP;
          void main() {
            float fresnel = pow(1.0 - abs(vNormalV.z), 2.1);
            float ripple = 0.55 + 0.45 * sin(length(vLocalP) * 18.0 - uProgress * 22.0);
            float fade = (1.0 - uProgress);
            float alpha = fresnel * ripple * fade * fade * 0.85;
            gl_FragColor = vec4(uColor * (1.2 + fresnel), alpha);
          }
        `,
      });
      const mesh = new THREE.Mesh(getSphereGeo(1, 20, 12), mat);
      mesh.renderOrder = 16;
      this.fxGroup.add(mesh);
      slot = { mesh, mat, age: 0, dur, maxR, active: false };
      this.shockPool.push(slot);
    }
    if (!slot) {
      slot = this.shockPool[0];
    }
    slot.active = true;
    slot.age = 0;
    slot.dur = Math.max(0.12, dur);
    slot.maxR = maxR;
    slot.mat.uniforms.uColor.value.setHex(colHex);
    slot.mat.uniforms.uProgress.value = 0;
    const gy = this.groundYFn(x, z);
    slot.mesh.position.set(x, gy + 0.55, -z);
    slot.mesh.scale.set(0.35, 0.28, 0.35);
    slot.mesh.visible = true;
  }

  public spawnDissolveCorpse(opts: {
    skinId: string;
    skinColor: [number, number, number];
    isBoss?: boolean;
    x: number;
    y?: number;
    z: number;
    heading: number;
  }): void {
    const key = `${opts.skinId}_${opts.isBoss ? 'B' : 'N'}`;
    let slot = this.corpsePool.find((c) => !c.active && c.key === key);
    if (!slot) slot = this.corpsePool.find((c) => !c.active);
    if (!slot && this.corpsePool.length >= 8) {
      slot = this.corpsePool.reduce((a, b) => (a.age > b.age ? a : b));
    }
    const uniforms = slot
      ? slot.uniforms
      : {
          uDissolve: { value: -0.05 },
          uEdgeCol: { value: new THREE.Color(0xff6b2b) },
        };
    if (!slot || slot.key !== key) {
      if (slot) this.dynamicGroup.remove(slot.rig.root);
      const rig = buildFighterRig(opts.skinId, opts.skinColor, !!opts.isBoss);
      rig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.material && !Array.isArray(m.material) && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const cloned = (m.material as THREE.MeshStandardMaterial).clone();
            cloned.customProgramCacheKey = () => 'dissolve-corpse-v1';
            cloned.onBeforeCompile = (shader) => {
              shader.uniforms.uDissolve = uniforms.uDissolve;
              shader.uniforms.uEdgeCol = uniforms.uEdgeCol;
              shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vDissolvePos;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDissolvePos = position;');
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  `#include <common>
                   uniform float uDissolve;
                   uniform vec3 uEdgeCol;
                   varying vec3 vDissolvePos;
                   float dHash3(vec3 p) {
                     p = fract(p * 0.3183099 + 0.1);
                     p *= 17.0;
                     return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
                   }
                   float dNoise3(vec3 x) {
                     vec3 i = floor(x);
                     vec3 f = fract(x);
                     f = f * f * (3.0 - 2.0 * f);
                     return mix(
                       mix(mix(dHash3(i + vec3(0,0,0)), dHash3(i + vec3(1,0,0)), f.x),
                           mix(dHash3(i + vec3(0,1,0)), dHash3(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(dHash3(i + vec3(0,0,1)), dHash3(i + vec3(1,0,1)), f.x),
                           mix(dHash3(i + vec3(0,1,1)), dHash3(i + vec3(1,1,1)), f.x), f.y), f.z);
                   }`,
                )
                .replace(
                  '#include <emissivemap_fragment>',
                  `#include <emissivemap_fragment>
                   float dn = dNoise3(vDissolvePos * 6.5);
                   float dRim = dn - uDissolve;
                   if (dRim < 0.0) discard;
                   float dEdge = 1.0 - smoothstep(0.0, 0.16, dRim);
                   totalEmissiveRadiance += uEdgeCol * (dEdge * 2.8);
                   diffuseColor.rgb = mix(diffuseColor.rgb, uEdgeCol, dEdge * 0.8);`,
                );
            };
            m.material = cloned;
          }
        }
      });
      this.dynamicGroup.add(rig.root);
      const nextSlot: DissolveCorpseSlot = {
        rig,
        key,
        uniforms,
        age: 0,
        dur: 0.85,
        baseY: 0,
        baseHeading: opts.heading,
        tiltDir: (Math.random() < 0.5 ? -1 : 1) * 0.45,
        active: true,
      };
      if (slot) {
        const idx = this.corpsePool.indexOf(slot);
        this.corpsePool[idx] = nextSlot;
      } else {
        this.corpsePool.push(nextSlot);
      }
      slot = nextSlot;
    }

    const sc = opts.isBoss ? 2.4 : 1;
    const gy = this.groundYFn(opts.x, opts.z);
    slot.active = true;
    slot.age = 0;
    slot.dur = opts.isBoss ? 1.25 : 0.82;
    slot.baseY = gy + (opts.y || 0) + 0.5 * sc;
    slot.baseHeading = opts.heading;
    slot.uniforms.uDissolve.value = -0.05;
    slot.uniforms.uEdgeCol.value
      .setRGB(opts.skinColor[0] / 255, opts.skinColor[1] / 255, opts.skinColor[2] / 255)
      .lerp(new THREE.Color(0xff6b2b), 0.55);
    slot.rig.root.position.set(opts.x, slot.baseY, -opts.z);
    slot.rig.root.rotation.set(0, Math.PI - opts.heading, 0);
    slot.rig.root.scale.setScalar(sc);
    slot.rig.shieldMesh.visible = false;
    slot.rig.crownMesh.visible = false;
    slot.rig.teamRing.visible = false;
    slot.rig.auraDisc.visible = false;
    slot.rig.root.visible = true;
  }

  private updatePhysicsFx(dt: number, fs: FrameStatePayload): void {
    // 1. Update ground decals fade-out
    for (let i = 0; i < this.decalPool.length; i++) {
      const d = this.decalPool[i];
      if (!d.mesh.visible) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.mesh.visible = false;
        continue;
      }
      const remFrac = (d.life - d.age) / (d.life * 0.35);
      d.mat.opacity = d.baseOpacity * Math.max(0, Math.min(1, remFrac));
    }

    // 2. Update 3D bouncing physics debris shards
    let dCount = 0;
    for (let i = 0; i < this.debrisSlots.length; i++) {
      const s = this.debrisSlots[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      s.vy -= 26 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const floorY = fs.groundY(s.x, -s.z) + 0.05;
      if (s.y < floorY) {
        s.y = floorY;
        if (s.vy < -1.2) {
          s.vy = -s.vy * 0.42;
          s.vx *= 0.78;
          s.vz *= 0.78;
          s.vrx *= 0.7;
          s.vry *= 0.7;
          s.vrz *= 0.7;
        } else {
          s.vy = 0;
          s.vx *= Math.exp(-8 * dt);
          s.vz *= Math.exp(-8 * dt);
          s.vrx *= Math.exp(-8 * dt);
          s.vry *= Math.exp(-8 * dt);
          s.vrz *= Math.exp(-8 * dt);
        }
      }
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;
      const fade = Math.max(0, Math.min(1, (s.life - s.age) / 0.35));
      _scaleV.set(s.sx * fade, s.sy * fade, s.sz * fade);
      _quat.setFromEuler(new THREE.Euler(s.rx, s.ry, s.rz));
      _mat4.compose(_v3A.set(s.x, s.y, s.z), _quat, _scaleV);
      this.debrisInst.setMatrixAt(dCount, _mat4);
      this.debrisInst.setColorAt(dCount, s.color);
      dCount++;
    }
    this.debrisInst.count = dCount;
    if (dCount > 0) {
      this.debrisInst.instanceMatrix.needsUpdate = true;
      if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    }

    // 3. Update shockwave distortion pulses
    for (let i = 0; i < this.shockPool.length; i++) {
      const sw = this.shockPool[i];
      if (!sw.active) continue;
      sw.age += dt;
      if (sw.age >= sw.dur) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const p = sw.age / sw.dur;
      const r = 0.35 + sw.maxR * (1 - (1 - p) * (1 - p));
      sw.mesh.scale.set(r, r * 0.65, r);
      sw.mat.uniforms.uProgress.value = p;
    }

    // 4. Update dissolving bot corpses
    for (let i = 0; i < this.corpsePool.length; i++) {
      const c = this.corpsePool[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.dur) {
        c.active = false;
        c.rig.root.visible = false;
        continue;
      }
      const p = c.age / c.dur;
      c.uniforms.uDissolve.value = -0.05 + p * 1.18;
      c.rig.root.position.y = c.baseY - p * 0.28;
      c.rig.root.rotation.x = -p * 0.55;
      c.rig.root.rotation.z = p * c.tiltDir;
    }

    // 5. Low-lying drifting ground mist
    const showMist = !this.isSoftwareGl && fs.gfx !== 'fast' && this.mistAnchors.length > 0;
    if (!showMist) {
      this.mistInst.count = 0;
    } else {
      const t = fs.time;
      const mCount = this.mistAnchors.length;
      this.mistInst.count = mCount;
      _quat.identity();
      for (let i = 0; i < mCount; i++) {
        const a = this.mistAnchors[i];
        const mx = a.x + Math.sin(t * 0.35 * a.spd + a.ph) * 2.4;
        const mz = a.z + Math.cos(t * 0.28 * a.spd + a.ph * 1.3) * 2.0;
        const my = fs.groundY(mx, mz) + 0.22 + Math.sin(t * 0.9 + a.ph) * 0.08;
        const s = a.sc * (0.92 + 0.1 * Math.sin(t * 0.7 + a.ph));
        _scaleV.set(s, s, s);
        _mat4.compose(_v3A.set(mx, my, -mz), _quat, _scaleV);
        this.mistInst.setMatrixAt(i, _mat4);
      }
      this.mistInst.instanceMatrix.needsUpdate = true;
    }
  }

  private updateCamera(fs: FrameStatePayload): void {
    const cam = fs.cam;
    const cY = fs.cY;
    const sY = fs.sY;
    const p = fs.pitch;

    const fovDeg = (2 * Math.atan((fs.H * 0.5) / Math.max(80, fs.focal)) * 180) / Math.PI;
    const aspect = fs.W / Math.max(1, fs.H);
    if (Math.abs(this.camera.fov - fovDeg) > 0.05 || Math.abs(this.camera.aspect - aspect) > 0.002) {
      this.camera.fov = fovDeg;
      this.camera.aspect = aspect;
    }
    if (fs.fpv) {
      this.camera.clearViewOffset();
    } else {
      this.camera.setViewOffset(fs.W, fs.H, 0, Math.round(fs.H * 0.03), fs.W, fs.H);
    }
    this.camera.updateProjectionMatrix();

    this.camera.position.set(cam.x, cam.y, -cam.z);
    const cp = Math.cos(p);
    const sp = Math.sin(p);
    const lx = sY * cp;
    const ly = -sp;
    const lz = -cY * cp;

    this.camera.up.set(sY * sp, cp, -cY * sp);
    this.camera.lookAt(cam.x + lx * 10, cam.y + ly * 10, -cam.z + lz * 10);
    this.camera.updateMatrixWorld();

    // Sky dome follows camera XZ
    this.skyMesh.position.set(cam.x, 0, -cam.z);
  }

  public projectWorldToScreen(
    wx: number,
    wy: number,
    wz: number,
    W: number,
    H: number,
    out: { x: number; y: number; depth: number },
  ): void {
    _v3A.set(wx, wy, -wz);
    // Compute forward depth from camera
    _v3B.copy(_v3A).sub(this.camera.position);
    this.camera.getWorldDirection(_v3C);
    const depth = _v3B.dot(_v3C);
    out.depth = depth;
    if (depth < 0.25) {
      out.x = -9999;
      out.y = -9999;
      return;
    }
    _v3A.project(this.camera);
    out.x = (_v3A.x * 0.5 + 0.5) * W;
    out.y = (-_v3A.y * 0.5 + 0.5) * H;
  }

  public raycastGround(
    sx: number,
    sy: number,
    W: number,
    H: number,
    playerX: number,
    playerZ: number,
    groundYFn: (x: number, z: number) => number,
  ): [number, number] | null {
    const ndcX = (sx / Math.max(1, W)) * 2 - 1;
    const ndcY = -(sy / Math.max(1, H)) * 2 + 1;

    _v3A.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _v3B.copy(_v3A).sub(this.camera.position).normalize(); // Three.js ray dir
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = -this.camera.position.z; // back to gameZ
    const dx = _v3B.x;
    const dy = _v3B.y;
    const dz = -_v3B.z; // back to gameZ

    if (Math.abs(dy) < 1e-4) return null;
    let gy = groundYFn(playerX, playerZ);
    let wx = playerX;
    let wz = playerZ;
    for (let it = 0; it < 5; it++) {
      const t = (gy - oy) / dy;
      if (t <= 0.1) return it === 0 ? null : [wx, wz];
      wx = ox + dx * t;
      wz = oz + dz * t;
      gy = groundYFn(wx, wz);
    }
    return [wx, wz];
  }

  public renderFrame(fs: FrameStatePayload): void {
    const dt = this.lastFrameTime >= 0 ? Math.max(0.001, Math.min(0.05, fs.time - this.lastFrameTime)) : 0.016;
    this.lastFrameTime = fs.time;
    this.groundYFn = fs.groundY;
    sharedShaderTime.value = fs.time;
    this.grassPlayerPos.set(fs.player.x, fs.groundY(fs.player.x, fs.player.z), -fs.player.z);

    this.resize(fs.W, fs.H, fs.dpr, fs.gfx);
    this.updateCamera(fs);
    this.skyUniforms.uTime.value = fs.time;
    this.updatePhysicsFx(dt, fs);
    if (this.gradePass && this.gradePass.enabled) {
      const crit = fs.critFlashT || 0;
      const hurt = fs.hurtT > 0 ? Math.min(1, fs.hurtT * 4) : 0;
      this.gradePass.uniforms.uChroma.value = Math.min(0.014, crit * 0.022 + hurt * 0.016);
    }

    // Snap directional shadow camera around player in texel increments to prevent shadow swimming
    const snapX = Math.round(fs.player.x * 2) * 0.5;
    const snapZ = Math.round(-fs.player.z * 2) * 0.5;
    this.dirLight.position.set(snapX + 18, 32, snapZ + 16);
    this.dirLight.target.position.set(snapX, 0, snapZ);
    this.dirLight.target.updateMatrixWorld();

    // Player lantern light in darkMode or subtle aura
    if (fs.darkMode) {
      this.playerDarkLight.intensity = 4.2 * (fs.visMult || 1);
      this.playerDarkLight.distance = 16 * (fs.visMult || 1);
      this.playerDarkLight.position.set(fs.player.x, fs.groundY(fs.player.x, fs.player.z) + 1.8, -fs.player.z);
    } else {
      this.playerDarkLight.intensity = 0;
    }

    // Dynamic pooled point lights sorted closest to player (+ active airdrop light)
    if (this.dynamicLights.length) {
      for (let i = 0; i < this.dynamicLights.length; i++) this.dynamicLights[i].intensity = 0;
      let used = 0;
      if (fs.airdrop && fs.airdrop.active && used < this.dynamicLights.length) {
        const pl = this.dynamicLights[used++];
        const ay = fs.groundY(fs.airdrop.x, fs.airdrop.z) + 1.4;
        pl.color.setHex(0xffd166);
        pl.distance = 13;
        pl.position.set(fs.airdrop.x, ay, -fs.airdrop.z);
        pl.intensity = fs.airdrop.state === 'warn' ? 2.5 + Math.sin(fs.time * 12) * 1.0 : 3.2;
      }
      if (this.decoLightAnchors.length) {
        const maxD2 = 28 * 28;
        for (let i = 0; i < this.decoLightAnchors.length && used < this.dynamicLights.length; i++) {
          const a = this.decoLightAnchors[i];
          const dx = a.x - fs.player.x;
          const dz = a.z + fs.player.z;
          if (dx * dx + dz * dz < maxD2) {
            const pl = this.dynamicLights[used++];
            pl.color.setHex(a.col);
            pl.distance = a.dist;
            pl.position.set(a.x, a.y, a.z);
            pl.intensity = a.flicker ? a.baseInt * (0.88 + 0.16 * Math.sin(fs.time * 13 + a.x)) : a.baseInt;
          }
        }
      }
    }

    // Animate flickering fires in decoGroup
    for (let i = 0; i < this.decoGroup.children.length; i++) {
      const ch = this.decoGroup.children[i];
      if (ch.userData.decoType === 'fire') {
        const s = 1 + 0.11 * Math.sin(fs.time * 11 + ch.userData.baseX);
        ch.scale.set(s, 0.94 + 0.16 * Math.sin(fs.time * 15 + ch.userData.baseX), s);
      }
    }

    // Reset transient counts
    let shadowIdx = 0;
    const placeShadow = (gx: number, gz: number, rad: number) => {
      let sm = this.contactShadowPool[shadowIdx];
      if (!sm) {
        sm = new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          new THREE.MeshBasicMaterial({
            map: this.texSet!.shadowMap,
            transparent: true,
            depthWrite: false,
            opacity: 0.72,
          }),
        );
        sm.rotation.x = -Math.PI * 0.5;
        this.fxGroup.add(sm);
        this.contactShadowPool[shadowIdx] = sm;
      }
      shadowIdx++;
      sm.visible = true;
      sm.position.set(gx, fs.groundY(gx, gz) + 0.03, -gz);
      sm.scale.setScalar(rad);
    };

    // Hide all pooled fighters first
    this.fighterPool.forEach((rig) => {
      rig.root.visible = false;
    });
    if (this.playerRig) this.playerRig.root.visible = false;

    // 1. Chests
    for (let i = 0; i < this.chestPool.length; i++) this.chestPool[i].group.visible = false;
    for (let i = 0; i < fs.chests.length; i++) {
      const c = fs.chests[i];
      let ce = this.chestPool[i];
      if (!ce) {
        ce = buildChestGroup();
        this.dynamicGroup.add(ce.group);
        this.chestPool[i] = ce;
      }
      ce.group.visible = true;
      ce.group.position.set(c.x, fs.groundY(c.x, c.z), -c.z);
      const fl = Math.max(0, c.flash / 0.12) * 0.85;
      for (let m = 0; m < ce.flashMats.length; m++) {
        if (fl > 0.01) {
          ce.flashMats[m].emissive.setRGB(1, 0.95, 0.9);
          ce.flashMats[m].emissiveIntensity = fl * 1.4;
        } else {
          ce.flashMats[m].emissive.copy(ce.baseEmissive[m]);
          ce.flashMats[m].emissiveIntensity = 0;
        }
      }
      placeShadow(c.x, c.z, 1.0);
    }

    // 2. Pickups
    this.pickupPool.forEach((list) => {
      for (let i = 0; i < list.length; i++) list[i].visible = false;
    });
    const pickupUsed = new Map<string, number>();
    for (let i = 0; i < fs.pickups.length; i++) {
      const p = fs.pickups[i];
      if (p.taken) continue;
      const typeKey = p.type || 'coin';
      const idx = pickupUsed.get(typeKey) || 0;
      pickupUsed.set(typeKey, idx + 1);
      let list = this.pickupPool.get(typeKey);
      if (!list) {
        list = [];
        this.pickupPool.set(typeKey, list);
      }
      let grp = list[idx];
      if (!grp) {
        grp = buildWeaponGroup(typeKey);
        this.dynamicGroup.add(grp);
        list[idx] = grp;
      }
      grp.visible = true;
      const flat = typeKey === 'exit';
      const py = fs.groundY(p.x, p.z) + (flat ? 0.02 : 0.72 + Math.sin(fs.time * 3 + p.x) * 0.12);
      grp.position.set(p.x, py, -p.z);
      grp.rotation.y = flat ? Math.PI : Math.PI - fs.time * 1.6;
      grp.scale.setScalar(flat ? 1.15 : 1.15);
      if (!flat) placeShadow(p.x, p.z, 0.55);
    }

    // 2.5 Interactive Arena Props (explosive barrels, jump pads, lava/frost pads, portals)
    this.propPool.forEach((list) => {
      for (let i = 0; i < list.length; i++) list[i].visible = false;
    });
    if (fs.props && fs.props.length) {
      const propsList = fs.props;
      const propUsed = new Map<string, number>();
      for (let i = 0; i < propsList.length; i++) {
        const pr: NonNullable<FrameStatePayload['props']>[number] = propsList[i];
        if (pr.dead) continue;
        const tKey: string = pr.t || 'jumppad';
        const idx = propUsed.get(tKey) || 0;
        propUsed.set(tKey, idx + 1);
        let list = this.propPool.get(tKey);
        if (!list) {
          list = [];
          this.propPool.set(tKey, list);
        }
        let grp = list[idx];
        if (!grp) {
          grp = buildPropGroup(tKey);
          this.dynamicGroup.add(grp);
          list[idx] = grp;
        }
        grp.visible = true;
        const pgy = fs.groundY(pr.x, pr.z);
        grp.position.set(pr.x, pgy, -pr.z);
        if (tKey === 'portal') {
          grp.rotation.y = fs.time * 1.4 + i;
          const pulse = 1 + 0.06 * Math.sin(fs.time * 6 + i);
          grp.scale.setScalar(pulse);
        } else if (tKey === 'jumppad') {
          grp.rotation.y = fs.time * 0.5;
          const s = 1 + 0.05 * Math.sin(fs.time * 8 + i);
          grp.scale.set(s, 1 + 0.14 * Math.abs(Math.sin(fs.time * 5)), s);
        } else if (tKey === 'firepad') {
          grp.rotation.y = 0;
          const s = 1 + 0.05 * Math.sin(fs.time * 11 + pr.x);
          grp.scale.set(1, s, 1);
        } else {
          grp.rotation.y = 0;
          grp.scale.setScalar(1);
        }
        if (tKey === 'expbarrel') placeShadow(pr.x, pr.z, 0.62);
      }
    }

    // 3. Turrets
    for (let i = 0; i < this.turretPool.length; i++) this.turretPool[i].visible = false;
    for (let i = 0; i < fs.turrets.length; i++) {
      const t = fs.turrets[i];
      let tg = this.turretPool[i];
      if (!tg) {
        tg = buildWeaponGroup('turret');
        this.dynamicGroup.add(tg);
        this.turretPool[i] = tg;
      }
      tg.visible = true;
      tg.position.set(t.x, fs.groundY(t.x, t.z), -t.z);
      tg.rotation.y = Math.PI - t.h;
      placeShadow(t.x, t.z, 0.7);
    }

    // 4. Bots & Boss
    for (let i = 0; i < fs.bots.length; i++) {
      const b = fs.bots[i];
      if (b.dead) continue;
      const key = b.boss ? `boss_${i}` : `bot_${i}_${b.skinId}`;
      let rig = this.fighterPool.get(key);
      if (!rig) {
        rig = buildFighterRig(b.skinId, b.skinColor, !!b.boss);
        this.dynamicGroup.add(rig.root);
        this.fighterPool.set(key, rig);
      }
      rig.root.visible = true;
      const sc = b.boss ? 2.4 : 1;
      const bgy = fs.groundY(b.x, b.z);
      const bAirY = b.y || 0;
      const bSpd = b.walkSpd || 0;
      const bPh = b.walkPhase || 0;
      const stepBounce = Math.abs(Math.cos(bPh)) * 0.055 * bSpd;
      const idleFloat = Math.sin(fs.time * 2.6 + b.hx * 1.3) * 0.022 * (1 - Math.min(1, bSpd));
      const baseHh = b.boss ? 0.5 : b.skinHh || 0.5;
      const by = bgy + bAirY + (baseHh + stepBounce + idleFloat) * sc;

      let bAtk = 0;
      if (b.wind > 0) bAtk = -0.65 * (1 - Math.max(0, Math.min(1, b.wind / 0.24))) - 0.2;
      else if (b.strikeT > 0) bAtk = Math.sin((b.strikeT / Math.max(0.05, b.strikeDur || 0.22)) * Math.PI) * 1.05;

      const anim: AnimState = {
        pitch: b.movePitch || 0,
        roll: b.moveRoll || 0,
        twist: Math.sin(bPh) * 0.14 * bSpd + bAtk * 0.26,
        phase: bPh,
        spd: bSpd,
        fwdSpd: b.fwdSpd,
        strafeSpd: b.strafeSpd,
        idleT: fs.time + (b.hx || 0) * 0.4,
        atk: bAtk,
        atkDir: 1,
        airY: bAirY,
        heading: b.heading,
      };
      const statusCol: [number, number, number] | null =
        (b.hyp || 0) > 0
          ? [230, 120, 220]
          : (b.stun || 0) > 0
            ? [120, 160, 230]
            : (b.chillT || 0) > 0
              ? [110, 215, 255]
              : (b.burnT || 0) > 0
                ? [255, 130, 62]
                : b.wind > 0
                  ? [225, 80, 80]
                  : b.boss
                    ? (b.phase || 1) >= 2
                      ? [235, 62, 120]
                      : [165, 68, 195]
                    : null;

      let waDelta = 0;
      if (b.weapon && b.weaponKind !== 'proj') {
        if (b.wind > 0) {
          const pWind = Math.max(0, Math.min(1, 1 - b.wind / 0.25));
          if (b.weapon !== 'knife' && b.weapon !== 'spear') waDelta = -0.85 * pWind;
        } else if (b.strikeT > 0) {
          const pStr = 1 - b.strikeT / Math.max(0.05, b.strikeDur || 0.22);
          if (b.weapon !== 'knife' && b.weapon !== 'spear') waDelta = -0.8 + pStr * 1.85;
        }
      }

      rig.root.position.set(b.x, by, -b.z);
      rig.root.rotation.y = Math.PI - b.heading;
      rig.root.scale.setScalar(sc);
      animateFighterRig(rig, anim, Math.max(0, b.flash / 0.12) * 0.8, statusCol, b.weapon, waDelta);

      rig.shieldMesh.visible = !b.boss && b.shieldT > 0;
      if (rig.shieldMesh.visible) {
        const sPulse = 1 + 0.04 * Math.sin(fs.time * 8);
        rig.shieldMesh.scale.setScalar(sPulse);
        (rig.shieldMesh.material as THREE.MeshBasicMaterial).color.setHex(0x7bdff2);
      }

      rig.crownMesh.visible = !!b.crownHolder;
      const bossPhase2 = !!(b.boss && (b.phase || 1) >= 2);
      rig.auraDisc.visible = (!b.boss && !!b.crownHolder) || bossPhase2;
      if (rig.auraDisc.visible) {
        (rig.auraDisc.material as THREE.MeshBasicMaterial).color.setHex(bossPhase2 ? 0xff3864 : 0xffd166);
        rig.auraDisc.position.y = (bgy - by + 0.05) / sc;
        rig.auraDisc.scale.setScalar(1.05 + 0.12 * Math.sin(fs.time * 9));
      }

      if (fs.activeGameMode === 'teams' && !b.boss && fs.teamColors[b.team % 4]) {
        rig.teamRing.visible = true;
        (rig.teamRing.material as THREE.MeshBasicMaterial).color.set(fs.teamColors[b.team % 4]);
        rig.teamRing.position.y = bgy - by + 0.04;
      } else {
        rig.teamRing.visible = false;
      }

      const shScale = Math.max(0.35, 1 - bAirY * 0.08);
      placeShadow(b.x, b.z, (b.boss ? 2.1 : 0.85) * shScale);
    }

    // 5. Remote multiplayer players
    for (let i = 0; i < fs.remotePlayers.length; i++) {
      const rp = fs.remotePlayers[i];
      const key = `remote_${rp.id}_${rp.skinId}`;
      let rig = this.fighterPool.get(key);
      if (!rig) {
        rig = buildFighterRig(rp.skinId, rp.skinColor, false);
        this.dynamicGroup.add(rig.root);
        this.fighterPool.set(key, rig);
      }
      rig.root.visible = true;
      const rgy = fs.groundY(rp.x, rp.z);
      const rSpd = rp.walkSpd || 0;
      const rPh = rp.walkPhase || 0;
      const ry = rgy + (typeof rp.y === 'number' ? rp.y : rp.skinHh) + Math.abs(Math.cos(rPh)) * 0.055 * rSpd;
      const rAnim: AnimState = {
        pitch: rp.movePitch || 0,
        roll: rp.moveRoll || 0,
        twist: Math.sin(rPh) * 0.13 * rSpd,
        phase: rPh,
        spd: rSpd,
        fwdSpd: rp.fwdSpd,
        strafeSpd: rp.strafeSpd,
        idleT: fs.time + rp.x * 0.3,
        atk: 0,
        atkDir: 1,
        airY: typeof rp.y === 'number' ? rp.y : 0,
        heading: rp.rot,
      };
      rig.root.position.set(rp.x, ry, -rp.z);
      rig.root.rotation.y = Math.PI - rp.rot;
      rig.root.scale.setScalar(1);
      animateFighterRig(rig, rAnim, Math.max(0, (rp.flash || 0) / 0.15) * 0.7, [80, 200, 255], rp.weapon, 0);
      placeShadow(rp.x, rp.z, 0.85);
    }

    // 6. Local Player (3rd person OR 1st person viewmodel)
    const pAirY = fs.player.y || 0;
    const pBlockT = fs.player.blockT || 0;
    const pParryT = fs.player.parryT || 0;
    const pCharge = fs.player.chargeFrac || 0;
    if (!fs.fpv) {
      this.viewModelGroup.visible = false;
      if (!this.playerRig || this.playerRigSkin !== fs.playerSkin.id) {
        if (this.playerRig) this.dynamicGroup.remove(this.playerRig.root);
        this.playerRig = buildFighterRig(fs.playerSkin.id, fs.playerSkin.color, false);
        this.playerRigSkin = fs.playerSkin.id;
        this.dynamicGroup.add(this.playerRig.root);
      }
      this.playerRig.root.visible = true;
      const pgy = fs.groundY(fs.player.x, fs.player.z);
      const stepHop = Math.abs(Math.cos(fs.player.bob)) * 0.058 * fs.player.speed;
      const idleFloat = Math.sin(fs.time * 2.4) * 0.018 * (1 - fs.player.speed);
      const cy = pgy + pAirY + fs.playerSkin.hh + stepHop + idleFloat;
      const blink = fs.hurtT > 0 ? 0.7 : 0;
      let pAtk = 0;
      let pAtkDir = 1;
      if (fs.player.swing) {
        const st = Math.max(0, Math.min(1, fs.player.swing.t / Math.max(0.01, fs.player.swing.dur)));
        pAtkDir = fs.player.swing.dir || 1;
        pAtk = st < 0.25 ? -(st / 0.25) * 0.45 : Math.sin(((st - 0.25) / 0.75) * Math.PI) * 1.0;
      } else if (pCharge > 0.04) {
        pAtk = -0.55 * Math.min(1, pCharge);
      }
      const pAnim: AnimState = {
        pitch: fs.player.pitch || 0,
        roll: fs.player.roll || 0,
        twist: fs.player.twist || 0,
        phase: fs.player.bob,
        spd: fs.player.speed,
        fwdSpd: fs.player.fwdSpd,
        strafeSpd: fs.player.strafeSpd,
        idleT: fs.time,
        atk: pAtk,
        atkDir: pAtkDir,
        blockT: pBlockT,
        airY: pAirY,
        heading: fs.player.heading,
      };
      const wKey = fs.selWeapon || 'fist';
      this.playerRig.root.position.set(fs.player.x, cy, -fs.player.z);
      this.playerRig.root.rotation.y = Math.PI - fs.player.heading;
      this.playerRig.root.scale.setScalar(1);
      animateFighterRig(this.playerRig, pAnim, blink, null, wKey, fs.playerWeaponAnim.ry);

      this.playerRig.crownMesh.visible = !!fs.player.crownHolder;
      this.playerRig.shieldMesh.visible = fs.shieldT > 0 || pBlockT > 0;
      if (this.playerRig.shieldMesh.visible) {
        const shMat = this.playerRig.shieldMesh.material as THREE.MeshBasicMaterial;
        shMat.color.setHex(pParryT > 0 ? 0xffd166 : pBlockT > 0 ? 0x9be7ff : 0x7bdff2);
        shMat.opacity = pParryT > 0 ? 0.44 : pBlockT > 0 ? 0.34 : 0.26;
      }
      this.playerRig.teamRing.visible = fs.activeGameMode === 'teams';
      if (this.playerRig.teamRing.visible) {
        (this.playerRig.teamRing.material as THREE.MeshBasicMaterial).color.set(fs.teamColors[0] || '#4ea6ff');
        this.playerRig.teamRing.position.y = pgy - cy + 0.04;
      }
      const hasEnch = !!fs.player.ench;
      this.playerRig.auraDisc.visible =
        fs.rageT > 0 || fs.speedT > 0 || fs.dashDodgeT > 0 || !!fs.player.crownHolder || hasEnch;
      if (this.playerRig.auraDisc.visible) {
        const ac =
          fs.rageT > 0
            ? 0xff7828
            : fs.player.ench === 'fire'
              ? 0xff6b2b
              : fs.player.ench === 'frost'
                ? 0x6ce5ff
                : fs.player.ench === 'volt'
                  ? 0xffe14a
                  : fs.player.ench === 'heavy'
                    ? 0xff457a
                    : fs.speedT > 0 || fs.dashDodgeT > 0
                      ? 0x7bdff2
                      : 0xffd166;
        (this.playerRig.auraDisc.material as THREE.MeshBasicMaterial).color.setHex(ac);
        this.playerRig.auraDisc.position.y = pgy - cy + 0.05;
        this.playerRig.auraDisc.scale.setScalar(1 + 0.08 * Math.sin(fs.time * 10));
      }
      const shScale = Math.max(0.35, 1 - pAirY * 0.08);
      placeShadow(fs.player.x, fs.player.z, (0.85 - Math.abs(Math.sin(fs.player.bob)) * 0.12 * fs.player.speed) * shScale);
    } else {
      // First-Person ViewModel attached to camera
      this.viewModelGroup.visible = fs.state === 'play';
      const wKey = fs.selWeapon || 'fist';
      if (this.vmWeaponKey !== wKey) {
        if (this.vmWeaponMesh) this.viewModelGroup.remove(this.vmWeaponMesh);
        this.vmWeaponMesh = buildWeaponGroup(wKey);
        this.vmWeaponMesh.scale.setScalar(0.36);
        this.viewModelGroup.add(this.vmWeaponMesh);
        this.vmWeaponKey = wKey;
      }
      const anim = fs.playerWeaponAnim;
      const bobX = Math.sin(fs.player.bob * 0.5) * 0.024 * fs.player.speed;
      const bobY = Math.abs(Math.cos(fs.player.bob * 0.5)) * 0.02 * fs.player.speed;
      const idleY = Math.sin(fs.time * 2.2) * 0.006;
      const dashBank = fs.dashDodgeT > 0 ? 0.22 : 0;
      const blockLift = pBlockT > 0 ? 0.08 : 0;
      const chargePull = pCharge * 0.08;
      const bx = 0.36 + bobX + fs.fpSwayX * 0.12 + anim.ox * 0.44 - blockLift * 1.4;
      const by = -0.3 - bobY + idleY - fs.fpSwayY * 0.1 + anim.oy * 0.44 - fs.pFP * 0.05 + blockLift;
      const bz = -0.74 - anim.oz * 0.46 + chargePull;

      this.viewModelGroup.position.set(bx, by, bz);
      // Mirror weapon heading forward along -Z (Math.PI around Y) + attack swing
      this.viewModelGroup.rotation.set(
        -0.14 - anim.rx - fs.fpSwayY * 0.38 - chargePull * 1.8,
        Math.PI + 0.24 - anim.ry + fs.fpSwayX * 0.46 + (pBlockT > 0 ? 0.45 : 0),
        -0.1 - anim.rz - dashBank + (pBlockT > 0 ? 0.55 : 0),
      );
      if (this.vmWeaponMesh) {
        this.vmWeaponMesh.scale.setScalar(0.36 * anim.sc);
      }
      this.vmFlashMesh.visible = fs.fireRetT > 0 && (wKey === 'gun' || wKey === 'staff');
      if (this.vmFlashMesh.visible) {
        this.vmFlashMesh.position.set(0, 0.04, 0.32);
        this.vmFlashMesh.scale.setScalar(0.6 + (fs.fireRetT / 0.1) * 0.9);
      }
    }

    // Charge ground ring indicator
    if (!fs.fpv && fs.state === 'play' && pCharge > 0.04) {
      const pgy = fs.groundY(fs.player.x, fs.player.z);
      this.chargeRingMesh.visible = true;
      this.chargeRingMesh.position.set(fs.player.x, pgy + 0.14, -fs.player.z);
      this.chargeRingMesh.scale.setScalar(0.75 + pCharge * 0.85);
      const cMat = this.chargeRingMesh.material as THREE.MeshBasicMaterial;
      cMat.color.setHex(pCharge >= 0.95 ? 0xff4d6d : 0xffd166);
      cMat.opacity = 0.45 + pCharge * 0.5;
    } else {
      this.chargeRingMesh.visible = false;
    }

    // Hide remaining shadows
    for (let i = shadowIdx; i < this.contactShadowPool.length; i++) {
      this.contactShadowPool[i].visible = false;
    }

    // 7. Airdrop Crate & Sky Beacon
    const ad = fs.airdrop;
    if (ad && ad.active) {
      const agy = fs.groundY(ad.x, ad.z);
      this.airdropRing.visible = true;
      this.airdropRing.position.set(ad.x, agy + 0.08, -ad.z);
      const rPulse = 1 + 0.14 * Math.sin(fs.time * (ad.state === 'warn' ? 10 : 5));
      this.airdropRing.scale.setScalar(rPulse);
      (this.airdropRing.material as THREE.MeshBasicMaterial).color.setHex(ad.state === 'warn' ? 0x7bdff2 : 0xffd166);

      this.airdropBeacon.visible = true;
      this.airdropBeacon.position.set(ad.x, agy + 12, -ad.z);
      const bMat = this.airdropBeacon.material as THREE.MeshBasicMaterial;
      bMat.color.setHex(ad.state === 'warn' ? 0x7bdff2 : 0xffd166);
      bMat.opacity = ad.state === 'warn' ? 0.25 + 0.15 * Math.sin(fs.time * 9) : 0.22;

      if (ad.state === 'landed') {
        this.airdropGroup.visible = true;
        this.airdropGroup.position.set(ad.x, agy + 0.14 + Math.sin(fs.time * 3.2) * 0.07, -ad.z);
        this.airdropGroup.rotation.y = fs.time * 0.9;
        placeShadow(ad.x, ad.z, 0.95);
      } else if (ad.t < 0.9) {
        this.airdropGroup.visible = true;
        const dropFrac = Math.max(0, Math.min(1, 1 - ad.t / 0.9));
        this.airdropGroup.position.set(ad.x, agy + (1 - dropFrac * dropFrac) * 18 + 0.1, -ad.z);
        this.airdropGroup.rotation.y = fs.time * 2.5;
      } else {
        this.airdropGroup.visible = false;
      }
    } else {
      this.airdropGroup.visible = false;
      this.airdropBeacon.visible = false;
      this.airdropRing.visible = false;
    }

    // 8. 3D Aim Reticle & Ground Arc
    this.updateAimVisuals(fs);

    // 9. Projectiles, Beams, Zones, FX, Slash Trails, Rings, Sparks, Ambient particles
    this.updateVfxAndProjectiles(fs);

    // Render WebGL Scene (EffectComposer + UnrealBloom on medium/high hardware WebGL, direct renderer on fast/software)
    if (this.composer && !this.isSoftwareGl && fs.gfx !== 'fast') {
      try {
        this.composer.render();
      } catch {
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Software WebGL GPU pacing ONLY if software renderer detected
    if (this.isSoftwareGl && !this.afterDrawActive) {
      this.afterDrawActive = true;
      setTimeout(() => {
        this.afterDrawActive = false;
      }, 0);
    }

    // 10. Crisp 2D Projected HUD Overlay (#hud2d)
    this.renderHud2D(fs);
  }

  private updateAimVisuals(fs: FrameStatePayload): void {
    const aim = fs.aim;
    if (fs.fpv || !aim.show || fs.state !== 'play') {
      this.aimGroup.visible = false;
      return;
    }
    this.aimGroup.visible = true;
    const px = fs.player.x;
    const pz = fs.player.z;
    const hx = Math.sin(fs.player.heading);
    const hz = Math.cos(fs.player.heading);
    const cdFrac = Math.max(0, Math.min(1, aim.cdFrac || 0));

    if (aim.kind === 'proj') {
      this.aimFanMesh.visible = false;
      this.aimFanEdge.visible = false;
      const dist = Math.max(1.2, Math.min(aim.range, aim.curDist || aim.range));
      const sx = px + hx * 0.65;
      const sz = pz + hz * 0.65;
      const ex = px + hx * dist;
      const ez = pz + hz * dist;
      const ey = fs.groundY(ex, ez) + 0.14;

      // World-space terrain-hugging ribbon (zero Euler skew on hills, never clips under objects)
      const halfW = aim.strong ? 0.07 : 0.048;
      const perpX = -hz * halfW;
      const perpZ = hx * halfW;
      const lAttr = this.aimLineGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= AIM_LINE_SEGS; i++) {
        const t = i / AIM_LINE_SEGS;
        const gx = sx + (ex - sx) * t;
        const gz = sz + (ez - sz) * t;
        const gy = fs.groundY(gx, gz) + 0.14;
        const i0 = i * 2;
        lAttr.setXYZ(i0, gx - perpX, gy, -(gz - perpZ));
        lAttr.setXYZ(i0 + 1, gx + perpX, gy, -(gz + perpZ));
      }
      lAttr.needsUpdate = true;
      this.aimLineMesh.visible = true;
      const lineMat = this.aimLineMesh.material as THREE.MeshBasicMaterial;
      lineMat.color.setHex(
        aim.locked ? 0xff4d4d : aim.aimOn ? 0xff7878 : aim.strong ? 0xffffff : 0xffdc78,
      );
      lineMat.opacity = 0.82 * (1 - cdFrac * 0.45);

      this.aimRingMesh.visible = true;
      this.aimRingMesh.position.set(ex, ey + 0.02, -ez);
      this.aimRingMesh.scale.setScalar((aim.strong ? 1.35 : 1.0) * (1 - cdFrac * 0.18));
      const ringMat = this.aimRingMesh.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(aim.locked ? 0xff4d4d : 0xffd166);
      ringMat.opacity = 0.92 * (1 - cdFrac * 0.35);

      if (aim.aimOn && !aim.strong && aim.targetPos) {
        this.aimLockRing.visible = true;
        this.aimLockRing.position.set(aim.targetPos[0], fs.groundY(aim.targetPos[0], aim.targetPos[1]) + 0.15, -aim.targetPos[1]);
      } else {
        this.aimLockRing.visible = false;
      }
    } else {
      // Melee cleave arc on terrain (5-ring terrain-conforming sector + crisp perimeter border)
      this.aimLineMesh.visible = false;
      this.aimLockRing.visible = false;
      this.aimRingMesh.visible = !!aim.curDist;
      const mRange = Math.max(0.95, aim.range * (aim.reachMult || 1));
      const rInner = Math.min(0.52, mRange * 0.35);
      const safeArc = Math.max(0.15, Math.min(Math.PI * 2, aim.arc || 1.2));

      updatePolarSectorGeo(
        this.aimFanGeo,
        FAN_RAD_STEPS,
        FAN_ANG_STEPS,
        px,
        pz,
        fs.player.heading,
        safeArc,
        rInner,
        mRange,
        0.13,
        fs.groundY,
      );
      this.aimFanMesh.visible = true;
      const fanMat = this.aimFanMesh.material as THREE.MeshBasicMaterial;
      fanMat.opacity = (aim.strong ? 0.28 : 0.14) * (1 - cdFrac * 0.45);

      // Update perimeter border line directly from polar grid coordinates
      const fAttr = this.aimFanGeo.getAttribute('position') as THREE.BufferAttribute;
      const eAttr = this.aimFanEdgeGeo.getAttribute('position') as THREE.BufferAttribute;
      const cols = FAN_ANG_STEPS + 1;
      let ei = 0;
      for (let r = 0; r <= FAN_RAD_STEPS; r++) {
        const idx = r * cols;
        eAttr.setXYZ(ei++, fAttr.getX(idx), fAttr.getY(idx) + 0.01, fAttr.getZ(idx));
      }
      for (let a = 1; a <= FAN_ANG_STEPS; a++) {
        const idx = FAN_RAD_STEPS * cols + a;
        eAttr.setXYZ(ei++, fAttr.getX(idx), fAttr.getY(idx) + 0.01, fAttr.getZ(idx));
      }
      for (let r = FAN_RAD_STEPS - 1; r >= 0; r--) {
        const idx = r * cols + FAN_ANG_STEPS;
        eAttr.setXYZ(ei++, fAttr.getX(idx), fAttr.getY(idx) + 0.01, fAttr.getZ(idx));
      }
      for (let a = FAN_ANG_STEPS - 1; a >= 0; a--) {
        eAttr.setXYZ(ei++, fAttr.getX(a), fAttr.getY(a) + 0.01, fAttr.getZ(a));
      }
      eAttr.needsUpdate = true;
      this.aimFanEdge.visible = true;
      const edgeMat = this.aimFanEdge.material as THREE.LineBasicMaterial;
      edgeMat.color.setHex(aim.locked ? 0xff6b6b : aim.strong ? 0xffffff : 0xffe08a);
      edgeMat.opacity = (aim.strong ? 0.85 : 0.48) * (1 - cdFrac * 0.4);

      if (this.aimRingMesh.visible) {
        const dist = Math.max(0.8, Math.min(18, aim.curDist));
        const ex = px + hx * dist;
        const ez = pz + hz * dist;
        this.aimRingMesh.position.set(ex, fs.groundY(ex, ez) + 0.15, -ez);
        this.aimRingMesh.scale.setScalar(0.75 * (1 - cdFrac * 0.18));
        const ringMat = this.aimRingMesh.material as THREE.MeshBasicMaterial;
        ringMat.color.setHex(aim.locked ? 0xff4d4d : 0xffd166);
        ringMat.opacity = 0.9 * (1 - cdFrac * 0.35);
      }
    }
  }

  private updateVfxAndProjectiles(fs: FrameStatePayload): void {
    // Bullets
    this.bulletMeshPool.forEach((list) => {
      for (let i = 0; i < list.length; i++) list[i].visible = false;
    });
    for (let i = 0; i < this.gunTracerPool.length; i++) this.gunTracerPool[i].visible = false;
    for (let i = 0; i < this.trailPool.length; i++) this.trailPool[i].visible = false;

    const bUsed = new Map<string, number>();
    let tracerIdx = 0;
    let trailIdx = 0;

    for (let i = 0; i < fs.bullets.length; i++) {
      const b = fs.bullets[i];
      const bgy = fs.groundY(b.x, b.z);
      if (b.key === 'gun') {
        let tr = this.gunTracerPool[tracerIdx];
        if (!tr) {
          tr = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.03, 1.35, 6),
            new THREE.MeshBasicMaterial({ color: 0xffe885 }),
          );
          tr.geometry.rotateX(Math.PI * 0.5);
          this.fxGroup.add(tr);
          this.gunTracerPool[tracerIdx] = tr;
        }
        tracerIdx++;
        tr.visible = true;
        tr.position.set(b.x - b.dir[0] * 0.5, bgy + 0.72, -(b.z - b.dir[1] * 0.5));
        tr.rotation.y = Math.PI - Math.atan2(b.dir[0], b.dir[1]);
      } else {
        const mk = b.key === 'bow' ? 'arrow' : b.key === 'staff' ? 'bolt' : b.key;
        const idx = bUsed.get(mk) || 0;
        bUsed.set(mk, idx + 1);
        let list = this.bulletMeshPool.get(mk);
        if (!list) {
          list = [];
          this.bulletMeshPool.set(mk, list);
        }
        let bg = list[idx];
        if (!bg) {
          bg = buildWeaponGroup(mk);
          this.fxGroup.add(bg);
          list[idx] = bg;
        }
        bg.visible = true;
        bg.position.set(b.x, bgy + 0.76, -b.z);
        const spin = b.key === 'boom' || b.key === 'disc';
        bg.rotation.y = Math.PI - (spin ? fs.time * 14 : Math.atan2(b.dir[0], b.dir[1]));
      }

      // Bullet ribbon trail segments
      if (b.trail && b.trail.length > 1) {
        const tColHex =
          b.key === 'staff'
            ? 0xc37dff
            : b.key === 'disc'
              ? 0x5febff
              : b.key === 'bow'
                ? 0xdcf5ff
                : b.key === 'dyn'
                  ? 0xff7d41
                  : 0xffdc6e;
        for (let k = 1; k < b.trail.length; k++) {
          const x0 = b.trail[k - 1][0];
          const z0 = b.trail[k - 1][1];
          const x1 = b.trail[k][0];
          const z1 = b.trail[k][1];
          const len = Math.hypot(x1 - x0, z1 - z0);
          if (len < 0.04) continue;
          let tm = this.trailPool[trailIdx];
          if (!tm) {
            tm = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.04, 1),
              new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }),
            );
            this.fxGroup.add(tm);
            this.trailPool[trailIdx] = tm;
          }
          trailIdx++;
          tm.visible = true;
          const y0 = fs.groundY(x0, z0) + 0.72;
          const y1 = fs.groundY(x1, z1) + 0.72;
          tm.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, -((z0 + z1) * 0.5));
          tm.scale.set(1, 1, len);
          tm.rotation.y = Math.PI - Math.atan2(x1 - x0, z1 - z0);
          const tMat = tm.material as THREE.MeshBasicMaterial;
          tMat.color.setHex(tColHex);
          tMat.opacity = (k / b.trail.length) * 0.55;
        }
      }
    }

    // Enemy projectiles
    for (let i = 0; i < this.ebPool.length; i++) this.ebPool[i].visible = false;
    for (let i = 0; i < fs.eb.length; i++) {
      const e = fs.eb[i];
      let em = this.ebPool[i];
      if (!em) {
        em = new THREE.Mesh(
          getSphereGeo(0.22, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0xff7a3d, emissive: 0xff5a18, emissiveIntensity: 1.5, roughness: 0.2 }),
        );
        this.fxGroup.add(em);
        this.ebPool[i] = em;
      }
      em.visible = true;
      em.position.set(e.x, fs.groundY(e.x, e.z) + 0.72, -e.z);
      const colHex = e.col ? parseRgbCss(e.col, 0xff7a3d) : 0xff7a3d;
      (em.material as THREE.MeshStandardMaterial).color.setHex(colHex);
      (em.material as THREE.MeshStandardMaterial).emissive.setHex(colHex);
    }

    // Laser beams
    for (let i = 0; i < this.beamPool.length; i++) this.beamPool[i].visible = false;
    for (let i = 0; i < fs.beams.length; i++) {
      const bm = fs.beams[i];
      let mesh = this.beamPool[i];
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 1, 8),
          new THREE.MeshBasicMaterial({ color: 0x78e6ff, transparent: true, opacity: 0.9, depthWrite: false }),
        );
        mesh.geometry.rotateX(Math.PI * 0.5);
        this.fxGroup.add(mesh);
        this.beamPool[i] = mesh;
      }
      mesh.visible = true;
      const y0 = fs.groundY(bm.x0, bm.z0) + 0.72;
      const y1 = fs.groundY(bm.x1, bm.z1) + 0.72;
      const len = Math.max(0.1, Math.hypot(bm.x1 - bm.x0, bm.z1 - bm.z0));
      mesh.position.set((bm.x0 + bm.x1) * 0.5, (y0 + y1) * 0.5, -((bm.z0 + bm.z1) * 0.5));
      mesh.scale.set(1, 1, len);
      mesh.rotation.y = Math.PI - Math.atan2(bm.x1 - bm.x0, bm.z1 - bm.z0);
      const bMat = mesh.material as THREE.MeshBasicMaterial;
      bMat.color.setHex(parseRgbCss(bm.col, 0x78e6ff));
      bMat.opacity = Math.max(0, Math.min(1, bm.t * 2.5));
    }

    // Artillery warning zones
    for (let i = 0; i < this.zonePool.length; i++) {
      this.zonePool[i].outer.visible = false;
      this.zonePool[i].inner.visible = false;
    }
    for (let i = 0; i < fs.zones.length; i++) {
      const z = fs.zones[i];
      let zp = this.zonePool[i];
      if (!zp) {
        const outer = new THREE.Mesh(
          new THREE.CircleGeometry(1, 28),
          new THREE.MeshBasicMaterial({
            color: 0xff5050,
            transparent: true,
            opacity: 0.35,
            side: THREE.DoubleSide,
            depthTest: false,
            depthWrite: false,
          }),
        );
        outer.rotation.x = -Math.PI * 0.5;
        outer.renderOrder = 12;
        const inner = new THREE.Mesh(
          new THREE.CircleGeometry(1, 28),
          new THREE.MeshBasicMaterial({
            color: 0xffc850,
            transparent: true,
            opacity: 0.4,
            side: THREE.DoubleSide,
            depthTest: false,
            depthWrite: false,
          }),
        );
        inner.rotation.x = -Math.PI * 0.5;
        inner.renderOrder = 13;
        this.fxGroup.add(outer, inner);
        zp = { outer, inner };
        this.zonePool[i] = zp;
      }
      const gy = fs.groundY(z.x, z.z) + 0.14;
      zp.outer.visible = true;
      zp.outer.position.set(z.x, gy, -z.z);
      zp.outer.scale.setScalar(z.r);
      (zp.outer.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.22 * Math.sin(fs.time * 18) ** 2;

      zp.inner.visible = true;
      zp.inner.position.set(z.x, gy + 0.02, -z.z);
      zp.inner.scale.setScalar(Math.max(0.05, z.r * (1 - z.t / Math.max(0.01, z.max))));
    }

    // Shockwave rings
    for (let i = 0; i < this.ringPool.length; i++) this.ringPool[i].visible = false;
    for (let i = 0; i < fs.rings.length; i++) {
      const r = fs.rings[i];
      let rm = this.ringPool[i];
      if (!rm) {
        rm = new THREE.Mesh(
          new THREE.RingGeometry(0.84, 1.0, 28),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
            depthTest: false,
            depthWrite: false,
          }),
        );
        rm.rotation.x = -Math.PI * 0.5;
        rm.renderOrder = 13;
        this.fxGroup.add(rm);
        this.ringPool[i] = rm;
      }
      const p = Math.max(0, Math.min(1, r.t / Math.max(0.01, r.dur)));
      const rad = 0.35 + r.r * p;
      rm.visible = true;
      rm.position.set(r.x, fs.groundY(r.x, r.z) + 0.15, -r.z);
      rm.scale.setScalar(rad);
      const rMat = rm.material as THREE.MeshBasicMaterial;
      rMat.color.setHex(parseRgbCss(r.col, 0xffffff));
      rMat.opacity = (1 - p) * 0.85;
    }

    // Melee slash / flame fx fans (terrain-conforming, exact weapon arc, depthTest:false)
    for (let i = 0; i < this.fanPool.length; i++) this.fanPool[i].visible = false;
    for (let i = 0; i < fs.fx.length; i++) {
      const e = fs.fx[i];
      let fm = this.fanPool[i];
      if (!fm) {
        fm = new THREE.Mesh(
          createPolarSectorGeo(FAN_RAD_STEPS, FAN_ANG_STEPS),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.55,
            depthTest: false,
            depthWrite: false,
          }),
        );
        fm.frustumCulled = false;
        fm.renderOrder = 14;
        this.fxGroup.add(fm);
        this.fanPool[i] = fm;
      }
      const fRange = Math.max(0.8, e.range || 2);
      const fInner = Math.min(0.48, fRange * 0.35);
      updatePolarSectorGeo(
        fm.geometry,
        FAN_RAD_STEPS,
        FAN_ANG_STEPS,
        e.x,
        e.z,
        e.h,
        e.arc || Math.PI * 0.6,
        fInner,
        fRange,
        0.16,
        fs.groundY,
      );
      fm.visible = true;
      const fMat = fm.material as THREE.MeshBasicMaterial;
      fMat.color.setHex(parseRgbCss(e.color, 0xffaa44));
      fMat.opacity = Math.max(0, (1 - e.t / Math.max(0.01, e.dur)) * 0.62);
    }

    // 3D elevated curved weapon slash trails
    for (let i = 0; i < this.slashTrailPool.length; i++) this.slashTrailPool[i].visible = false;
    if (fs.slashTrails && fs.slashTrails.length) {
      for (let i = 0; i < fs.slashTrails.length; i++) {
        const st = fs.slashTrails[i];
        let sm = this.slashTrailPool[i];
        if (!sm) {
          sm = new THREE.Mesh(
            createPolarSectorGeo(1, 12),
            new THREE.MeshBasicMaterial({
              color: 0xffffff,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.78,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          sm.frustumCulled = false;
          sm.renderOrder = 15;
          this.fxGroup.add(sm);
          this.slashTrailPool[i] = sm;
        }
        const prog = Math.max(0, Math.min(1, st.t / Math.max(0.01, st.dur)));
        const rOuter = Math.max(0.95, st.range || 2.1);
        const rInner = Math.max(0.45, rOuter * 0.56);
        const curArc = Math.max(0.25, (st.arc || 1.6) * (0.45 + 0.55 * Math.min(1, prog * 2.1)));
        const swingHeading = st.h + (st.dir || 1) * ((prog - 0.5) * 0.42);
        const liftY = (st.y || 0) + 0.92;
        updatePolarSectorGeo(sm.geometry, 1, 12, st.x, st.z, swingHeading, curArc, rInner, rOuter, liftY, fs.groundY);
        sm.visible = true;
        const sMat = sm.material as THREE.MeshBasicMaterial;
        sMat.color.setHex(parseRgbCss(st.col, 0xffe490));
        sMat.opacity = Math.max(0, (1 - prog) * 0.85);
      }
    }

    // Muzzle flashes
    for (let i = 0; i < this.flashPool.length; i++) this.flashPool[i].visible = false;
    for (let i = 0; i < fs.muzzleFlashes.length; i++) {
      const m = fs.muzzleFlashes[i];
      let fl = this.flashPool[i];
      if (!fl) {
        fl = new THREE.Mesh(
          getSphereGeo(0.32, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xffe488, transparent: true, opacity: 0.9, depthWrite: false }),
        );
        this.fxGroup.add(fl);
        this.flashPool[i] = fl;
      }
      const k = Math.max(0, 1 - m.t / Math.max(0.01, m.dur));
      fl.visible = true;
      fl.position.set(m.x, m.y, -m.z);
      fl.scale.setScalar(k);
      (fl.material as THREE.MeshBasicMaterial).color.set(m.col || '#ffd166');
      (fl.material as THREE.MeshBasicMaterial).opacity = k;
    }

    // Instanced sparks
    const sCount = Math.min(64, fs.sparks.length);
    this.sparkInst.count = sCount;
    for (let i = 0; i < sCount; i++) {
      const s = fs.sparks[i];
      const sc = Math.max(0.25, Math.min(1.4, s.life * 2.2));
      _scaleV.set(sc, sc, sc);
      _mat4.compose(_v3A.set(s.x, s.y, -s.z), _quat.identity(), _scaleV);
      this.sparkInst.setMatrixAt(i, _mat4);
      _colC.set(s.color || '#ffd166');
      this.sparkInst.setColorAt(i, _colC);
    }
    if (sCount > 0) {
      this.sparkInst.instanceMatrix.needsUpdate = true;
      if (this.sparkInst.instanceColor) this.sparkInst.instanceColor.needsUpdate = true;
    }

    // Instanced ambient particles
    const aCount = Math.min(140, fs.ambParticles.length);
    this.ambInst.count = aCount;
    const ambHex = parseRgbCss(fs.ambCol, 0xaaffcc);
    (this.ambInst.material as THREE.MeshBasicMaterial).color.setHex(ambHex);
    for (let i = 0; i < aCount; i++) {
      const ap = fs.ambParticles[i];
      const sc = Math.max(0.35, ap.sz * 9);
      _scaleV.set(sc, sc, sc);
      _mat4.compose(_v3A.set(ap.x, ap.y + (ap.gy || 0), -ap.z), _quat.identity(), _scaleV);
      this.ambInst.setMatrixAt(i, _mat4);
    }
    if (aCount > 0) this.ambInst.instanceMatrix.needsUpdate = true;
  }

  private renderHud2D(fs: FrameStatePayload): void {
    const ctx = this.hudCtx;
    const W = fs.W;
    const H = fs.H;
    ctx.clearRect(0, 0, W, H);
    const out = { x: 0, y: 0, depth: 0 };

    const drawHp = (x: number, y: number, z: number, frac: number, wScale: number, fillHex: string | null) => {
      this.projectWorldToScreen(x, y, z, W, H, out);
      if (out.depth < 0.35) return;
      const s = fs.focal / out.depth;
      const w = Math.max(22, Math.min(140, s * wScale));
      const hgt = Math.max(4, Math.min(12, s * 0.12));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(out.x - w * 0.5 - 1, out.y - hgt * 0.5 - 1, w + 2, hgt + 2);
      ctx.fillStyle = fillHex || (frac > 0.5 ? '#5be37d' : frac > 0.25 ? '#ffd166' : '#ff6b6b');
      ctx.fillRect(out.x - w * 0.5, out.y - hgt * 0.5, w * Math.max(0, Math.min(1, frac)), hgt);
    };

    // Chests HP
    for (let i = 0; i < fs.chests.length; i++) {
      const c = fs.chests[i];
      if (c.hp < c.max) {
        drawHp(c.x, fs.groundY(c.x, c.z) + 1.45, c.z, c.hp / c.max, 1.0, null);
      }
    }

    // Bots HP + СВОЙ + ! telegraph
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < fs.bots.length; i++) {
      const b = fs.bots[i];
      if (b.dead) continue;
      const sc = b.boss ? 2.4 : 1;
      const bgy = fs.groundY(b.x, b.z);
      const baseHh = b.boss ? 0.5 : b.skinHh || 0.5;
      if (!b.boss) {
        const teamFill =
          fs.activeGameMode === 'teams' && fs.teamColors[b.team % 4]
            ? fs.teamColors[b.team % 4]
            : b.team === 0
              ? '#4ea6ff'
              : null;
        drawHp(b.x, bgy + baseHh * 2 + 0.55, b.z, b.hp / b.max, 1.1, teamFill);
        if (b.team === 0) {
          this.projectWorldToScreen(b.x, bgy + baseHh * 2 + 0.88, b.z, W, H, out);
          if (out.depth > 0.35) {
            ctx.font = 'bold 11px sans-serif';
            ctx.fillStyle = '#7ec8ff';
            ctx.fillText('СВОЙ', out.x, out.y);
          }
        }
        if (b.crownHolder) {
          this.projectWorldToScreen(b.x, bgy + baseHh * 2 + 1.15, b.z, W, H, out);
          if (out.depth > 0.35) {
            ctx.font = '16px sans-serif';
            ctx.fillStyle = '#ffd166';
            ctx.fillText('👑', out.x, out.y);
          }
        }
      }
      if (b.wind > 0) {
        this.projectWorldToScreen(b.x, bgy + 2.0 * sc, b.z, W, H, out);
        if (out.depth > 0.35) {
          const r = 11 * (b.boss ? 1.6 : 1);
          ctx.fillStyle = '#ff4d4d';
          ctx.beginPath();
          ctx.arc(out.x, out.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = `bold ${Math.round(16 * (b.boss ? 1.6 : 1))}px sans-serif`;
          ctx.fillText('!', out.x, out.y + 1);
        }
      }
    }

    // Active Airdrop 2D beacon label
    if (fs.airdrop && fs.airdrop.active) {
      const agy = fs.groundY(fs.airdrop.x, fs.airdrop.z);
      this.projectWorldToScreen(fs.airdrop.x, agy + 2.25, fs.airdrop.z, W, H, out);
      if (out.depth > 0.35) {
        ctx.font = 'bold 13px sans-serif';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        const lbl = fs.airdrop.state === 'warn' ? `📦 ${Math.ceil(fs.airdrop.t)}с` : '🎁 ГРУЗ!';
        ctx.strokeText(lbl, out.x, out.y);
        ctx.fillStyle = fs.airdrop.state === 'warn' ? '#7bdff2' : '#ffd166';
        ctx.fillText(lbl, out.x, out.y);
      }
    }

    // Remote players HP + nick
    for (let i = 0; i < fs.remotePlayers.length; i++) {
      const rp = fs.remotePlayers[i];
      const ry = fs.groundY(rp.x, rp.z) + (typeof rp.y === 'number' ? rp.y : rp.skinHh);
      drawHp(rp.x, ry + rp.skinHh + 0.55, rp.z, (rp.hp || 100) / Math.max(1, rp.maxHp || 100), 1.0, null);
      this.projectWorldToScreen(rp.x, ry + rp.skinHh + 0.9, rp.z, W, H, out);
      if (out.depth > 0.35) {
        ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = '#9be7ff';
        ctx.fillText(rp.nick || 'Игрок', out.x, out.y);
      }
    }

    // Overhead 3-slot dock above player in 3rd person
    if (!fs.fpv && fs.state === 'play') {
      const bob = Math.abs(Math.sin(fs.player.bob)) * 0.22 * fs.player.speed;
      this.projectWorldToScreen(
        fs.player.x,
        fs.groundY(fs.player.x, fs.player.z) + fs.playerSkin.hh * 2 + 1.05 + bob,
        fs.player.z,
        W,
        H,
        out,
      );
      if (out.depth > 0.35) {
        const sz = 22;
        const gap = 4;
        const total = 3 * sz + 2 * gap;
        let x0 = out.x - total * 0.5;
        for (let i = 0; i < 3; i++) {
          const key = fs.slots[i];
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.beginPath();
          ctx.roundRect(x0, out.y - sz * 0.5, sz, sz, 6);
          ctx.fill();
          ctx.lineWidth = fs.selWeapon === key && key ? 2.4 : 1.4;
          ctx.strokeStyle =
            fs.selWeapon === key && key ? '#ffd166' : key ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.22)';
          ctx.stroke();
          if (key) {
            ctx.font = '14px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
            ctx.fillText(fs.weaponIcons[key] || '⚔', x0 + sz * 0.5, out.y + 0.5);
            const a = fs.ammoMap[key];
            if (typeof a === 'number' && a >= 0) {
              ctx.font = 'bold 9px sans-serif';
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = '#000';
              ctx.strokeText(String(a), x0 + sz - 5, out.y + sz * 0.5 - 3);
              ctx.fillStyle = '#ffd166';
              ctx.fillText(String(a), x0 + sz - 5, out.y + sz * 0.5 - 3);
            }
          }
          x0 += sz + gap;
        }
      }
    }

    // Boss Phase 2 status badge above boss
    for (let i = 0; i < fs.bots.length; i++) {
      const b = fs.bots[i];
      if (!b.dead && b.boss && (b.phase || 1) >= 2) {
        const bgy = fs.groundY(b.x, b.z) + (b.y || 0);
        this.projectWorldToScreen(b.x, bgy + 3.7, b.z, W, H, out);
        if (out.depth > 0.35) {
          ctx.font = 'bold 12px sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(0,0,0,0.85)';
          ctx.strokeText('🔥 ЯРОСТЬ II', out.x, out.y);
          ctx.fillStyle = '#ff6b8b';
          ctx.fillText('🔥 ЯРОСТЬ II', out.x, out.y);
        }
      }
    }

    // Emote speech bubbles above players
    if (fs.emotes && fs.emotes.length) {
      for (let i = 0; i < fs.emotes.length; i++) {
        const em = fs.emotes[i];
        this.projectWorldToScreen(em.x, fs.groundY(em.x, em.z) + (em.y || 0) + 1.85, em.z, W, H, out);
        if (out.depth < 0.35) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, em.life * 1.4);
        ctx.font = 'bold 13px sans-serif';
        const tw = Math.max(38, ctx.measureText(em.text).width + 18);
        ctx.fillStyle = 'rgba(10,14,32,0.88)';
        ctx.strokeStyle = 'rgba(255,209,102,0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(out.x - tw * 0.5, out.y - 13, tw, 24, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillText(em.text, out.x, out.y - 0.5);
        ctx.restore();
      }
    }

    // Charge attack circular gauge near player / reticle
    const pChargeFrac = fs.player.chargeFrac || 0;
    if (fs.state === 'play' && pChargeFrac > 0.04) {
      let cx = W * 0.5;
      let cy = H * 0.5 + 38;
      if (!fs.fpv) {
        this.projectWorldToScreen(fs.player.x, fs.groundY(fs.player.x, fs.player.z) + (fs.player.y || 0) + 1.9, fs.player.z, W, H, out);
        if (out.depth > 0.35) {
          cx = out.x;
          cy = out.y;
        }
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 17, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, pChargeFrac));
      ctx.strokeStyle = pChargeFrac >= 0.95 ? '#ff5470' : '#ffd166';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = pChargeFrac >= 0.95 ? '#ff8fa3' : '#fff';
      ctx.fillText(pChargeFrac >= 0.95 ? 'MAX' : `${Math.round(pChargeFrac * 100)}%`, cx, cy + 0.5);
      ctx.restore();
    }

    // Dark mode subtle lantern vignette
    if (fs.darkMode) {
      const vr = Math.min(W, H) * (0.44 * (fs.visMult || 1)) * (1 + 0.03 * Math.sin(fs.time * 6));
      const gr = ctx.createRadialGradient(W * 0.5, H * 0.5, vr * 0.25, W * 0.5, H * 0.5, vr);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(4,5,12,0.94)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }

    // Floating damage / crit / parry / pickup texts (scaled dynamically)
    for (let i = 0; i < fs.texts.length; i++) {
      const t = fs.texts[i];
      this.projectWorldToScreen(t.x, t.y, t.z, W, H, out);
      if (out.depth < 0.35) continue;
      const sc = t.scale || 1;
      ctx.globalAlpha = Math.min(1, t.life * 1.5);
      ctx.font = `bold ${Math.round(17 * sc)}px sans-serif`;
      ctx.lineWidth = 3.2 * Math.min(1.6, sc);
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.strokeText(t.text, out.x, out.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, out.x, out.y);
    }
    ctx.globalAlpha = 1;

    // Compact Corner Minimap / Radar (top-right below cam/rot buttons, zero HUD overlap)
    if (fs.state === 'play' && fs.showRadar !== false && this.mapGridW > 0 && this.mapGridH > 0) {
      const compact = W < 680 || H < 460;
      const rSize = compact ? 86 : 108;
      const rx = W - rSize - 12;
      const ry = compact ? 104 : 112;
      const worldHalfW = this.mapGridW;
      const worldHalfH = this.mapGridH;
      const cellW = rSize / this.mapGridW;
      const cellH = rSize / this.mapGridH;
      const toRx = (wx: number) => rx + ((wx + worldHalfW) / (2 * worldHalfW)) * rSize;
      const toRy = (wz: number) => ry + ((worldHalfH - wz) / (2 * worldHalfH)) * rSize;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rx, ry, rSize, rSize, 10);
      ctx.fillStyle = 'rgba(8, 12, 28, 0.78)';
      ctx.fill();
      ctx.clip();

      // Walls
      ctx.fillStyle = 'rgba(130, 150, 210, 0.48)';
      for (let i = 0; i < this.mapGridH; i++) {
        for (let j = 0; j < this.mapGridW; j++) {
          if (this.mapWallGrid[i * this.mapGridW + j]) {
            ctx.fillRect(rx + j * cellW, ry + i * cellH, Math.ceil(cellW), Math.ceil(cellH));
          }
        }
      }

      // Portals on radar
      if (fs.props) {
        for (let i = 0; i < fs.props.length; i++) {
          const pr = fs.props[i];
          if (pr.dead || pr.t !== 'portal') continue;
          ctx.fillStyle = '#5cf0ff';
          ctx.beginPath();
          ctx.arc(toRx(pr.x), toRy(pr.z), 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Airdrop beacon
      if (fs.airdrop && fs.airdrop.active) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(toRx(fs.airdrop.x) - 3, toRy(fs.airdrop.z) - 3, 6, 6);
      }

      // Bots & Boss
      for (let i = 0; i < fs.bots.length; i++) {
        const b = fs.bots[i];
        if (b.dead) continue;
        ctx.fillStyle = b.boss ? '#d966ff' : b.team === 0 ? '#4ea6ff' : '#ff5b6e';
        ctx.beginPath();
        ctx.arc(toRx(b.x), toRy(b.z), b.boss ? 4.4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Remote players
      for (let i = 0; i < fs.remotePlayers.length; i++) {
        const rp = fs.remotePlayers[i];
        ctx.fillStyle = '#7bdff2';
        ctx.beginPath();
        ctx.arc(toRx(rp.x), toRy(rp.z), 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player heading cone + dot
      const ppx = toRx(fs.player.x);
      const ppy = toRy(fs.player.z);
      const h = fs.player.heading;
      ctx.fillStyle = 'rgba(255, 220, 110, 0.25)';
      ctx.beginPath();
      ctx.moveTo(ppx, ppy);
      ctx.lineTo(ppx + Math.sin(h - 0.45) * 16, ppy - Math.cos(h - 0.45) * 16);
      ctx.lineTo(ppx + Math.sin(h + 0.45) * 16, ppy - Math.cos(h + 0.45) * 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#7ef29d';
      ctx.beginPath();
      ctx.arc(ppx, ppy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#070a18';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rSize, rSize, 10);
      ctx.stroke();
    }
  }

  public renderPreview(
    targetCanvas: HTMLCanvasElement | null,
    skinId: string,
    colorRgb: [number, number, number],
    t: number,
  ): void {
    if (!targetCanvas || !targetCanvas.width || !targetCanvas.height) return;
    if (!this.prevRenderer) {
      this.prevRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: !this.isSoftwareGl });
      this.prevRenderer.outputColorSpace = THREE.SRGBColorSpace;
      this.prevRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.prevRenderer.toneMappingExposure = 1.15;
      this.prevRenderer.setSize(220, 200, false);

      this.prevScene = new THREE.Scene();
      const pm = new THREE.PMREMGenerator(this.prevRenderer);
      const rm = new RoomEnvironment();
      this.prevEnvRT = pm.fromScene(rm, 0.04);
      rm.dispose();
      pm.dispose();
      this.prevScene.environment = this.prevEnvRT.texture;
      this.prevScene.environmentIntensity = 0.8;

      this.prevScene.add(new THREE.HemisphereLight(0xcbe2ff, 0x20263a, 0.75));
      const kl = new THREE.DirectionalLight(0xfff0dd, 2.2);
      kl.position.set(2.5, 4.2, 3.2);
      this.prevScene.add(kl);
      const rl = new THREE.DirectionalLight(0x7bc8ff, 0.9);
      rl.position.set(-3, 2, -2);
      this.prevScene.add(rl);

      this.prevCamera = new THREE.PerspectiveCamera(34, 1.1, 0.1, 20);
      this.prevCamera.position.set(0, 0.95, 3.35);
      this.prevCamera.lookAt(0, 0.1, 0);
    }

    this.prevRigs.forEach((r) => {
      r.root.visible = false;
    });
    let rig = this.prevRigs.get(skinId);
    if (!rig) {
      rig = buildFighterRig(skinId, colorRgb, false);
      this.prevScene!.add(rig.root);
      this.prevRigs.set(skinId, rig);
    }
    rig.root.visible = true;
    rig.root.rotation.y = t * 0.9;
    rig.root.position.set(0, -0.05, 0);
    animateFighterRig(
      rig,
      { pitch: 0, roll: 0, twist: 0, phase: 0, spd: 0, idleT: t, atk: 0, atkDir: 1 },
      0,
      null,
      null,
      0,
    );

    this.prevRenderer.render(this.prevScene!, this.prevCamera!);

    const c2d = targetCanvas.getContext('2d');
    if (!c2d) return;
    c2d.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    c2d.drawImage(this.prevRenderer.domElement, 0, 0, targetCanvas.width, targetCanvas.height);
  }
}
