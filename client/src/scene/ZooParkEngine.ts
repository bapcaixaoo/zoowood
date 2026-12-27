import * as THREE from 'three';
import {
  AVATAR_MAP,
  AVATARS,
  EMOTE_MAP,
  ZOO_CARD_MAP,
  ZOO_CARDS,
  type ApproachType,
  type EventEffectId,
} from '@zoowood/shared';
import { assetLoader } from './AssetLoader';
import { Dice3DManager } from './Dice3DManager';
import { KenneyFx3D } from './KenneyFx3D';

export type CameraPreset = 'overview' | 'my_pen' | 'opp_pen' | 'victory';
export type GraphicsQuality = 'high' | 'light';

export interface HoveredGearInfo {
  cardId: string;
  owner: 'my' | 'opp' | 'board';
  x: number;
  y: number;
}

export interface AvatarSyncInfo {
  avatarId: string;
  name: string;
}

export interface ZooParkCallbacks {
  onThumbsReady?: (map: Record<string, string>) => void;
  onHoverGear?: (info: HoveredGearInfo | null) => void;
  onClickOwnGear?: (cardId: string) => void;
}

interface PenAnimal {
  cardId: string;
  slotIndex: number;
  mesh: THREE.Object3D;
  halo?: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
  hopTimer: number;
  isLegendary: boolean;
  moodTimer: number;
}

interface MountedGear {
  key: string;
  cardId: string;
  mode: 'permanent' | 'one_time';
  side: 'my' | 'opp';
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
}

interface FlyingGear {
  cardId: string;
  side: 'my' | 'opp';
  group: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  life: number;
  duration: number;
  trailTimer: number;
}

interface AvatarRig {
  seat: 0 | 1;
  avatarId: string;
  nameText: string;
  root: THREE.Group;
  model: THREE.Object3D | null;
  nameSprite: THREE.Sprite;
  nameTexture: THREE.CanvasTexture | null;
  emoteSprite: THREE.Sprite;
  emoteTimer: number;
  animState: 'idle' | 'celebrate' | 'sad' | 'victory';
  animTimer: number;
  basePos: THREE.Vector3;
  facingY: number;
}

interface FlyingAnimal {
  mesh: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  startScale: number;
  endScale: number;
  life: number;
  duration: number;
  isLegendary: boolean;
  targetSide: 'my' | 'opp';
  cardId: string;
  vp: number;
  trailTimer: number;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  overview: { pos: new THREE.Vector3(0, 10.6, 13.8), look: new THREE.Vector3(0, 0.45, 0.55) },
  my_pen: { pos: new THREE.Vector3(-5.8, 5.1, 7.2), look: new THREE.Vector3(-5.6, 0.65, 0.8) },
  opp_pen: { pos: new THREE.Vector3(5.8, 5.1, 7.2), look: new THREE.Vector3(5.6, 0.65, 0.8) },
  victory: { pos: new THREE.Vector3(0, 6.2, 9.2), look: new THREE.Vector3(0, 0.9, 0.8) },
};

// Square 1:1 pens centered left & right
const PEN_CENTERS = {
  my: new THREE.Vector3(-5.6, 0, 0.8),
  opp: new THREE.Vector3(5.6, 0, 0.8),
};

const PEN_HALF = 2.45;
const CENTER_ARENA = new THREE.Vector3(0, 0, 0.1);

// 0.9x scaled animal sizes
const SCALE_PEN_NORMAL = 0.92;
const SCALE_PEN_LEGENDARY = 1.35;
const SCALE_CENTER_NORMAL = 1.40;
const SCALE_CENTER_LEGENDARY = 1.94;

function computePenSlotPosition(side: 'my' | 'opp', index: number): THREE.Vector3 {
  const center = PEN_CENTERS[side];
  const cols = 4;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const x = (col - 1.5) * 1.02 + (((index * 37) % 5) - 2) * 0.03;
  const z = (row - 1.5) * 1.02 + (((index * 23) % 5) - 2) * 0.03;
  return new THREE.Vector3(
    center.x + Math.max(-1.62, Math.min(1.62, x)),
    0,
    center.z + Math.max(-1.62, Math.min(1.62, z)),
  );
}

function computeGearRackSlotPosition(side: 'my' | 'opp', index: number, total: number): THREE.Vector3 {
  const center = PEN_CENTERS[side];
  const maxPerRow = 5;
  const row = Math.floor(index / maxPerRow);
  const col = index % maxPerRow;
  const itemsInRow = Math.min(maxPerRow, Math.max(1, total - row * maxPerRow));
  const spacing = 0.82;
  const x = (col - (itemsInRow - 1) * 0.5) * spacing;
  const y = 0.92 + row * 0.82;
  const z = center.z + PEN_HALF + 0.24;
  return new THREE.Vector3(center.x + x, y, z);
}

function normalizeModel(obj: THREE.Object3D, targetSize: number): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const s = targetSize / maxDim;
  obj.scale.setScalar(s);
  obj.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  const wrap = new THREE.Group();
  wrap.add(obj);
  return wrap;
}

function createNameplateTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  const x = 10;
  const y = 10;
  const w = 236;
  const h = 44;
  const r = 20;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = '#fffdf5';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#10b981';
  ctx.stroke();

  ctx.font = '800 24px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#065f46';
  ctx.fillText(text.slice(0, 16), 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ZooParkEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fx: KenneyFx3D;
  private dice: Dice3DManager;

  private lobbyGroup = new THREE.Group();
  private matchGroup = new THREE.Group();
  private penContainer = { my: new THREE.Group(), opp: new THREE.Group() };
  private gearRackContainer = { my: new THREE.Group(), opp: new THREE.Group() };
  private lobbyAvatarSlot = new THREE.Group();
  private lobbyCurrentAvatarId = '';
  private targetShowcase: THREE.Object3D | null = null;
  private targetShowcaseCardId = '';
  private targetMagicRing: THREE.Mesh;

  private clouds: THREE.Group[] = [];
  private penAnimals: { my: PenAnimal[]; opp: PenAnimal[] } = { my: [], opp: [] };
  private authoritativePenIds: { my: string[]; opp: string[] } = { my: [], opp: [] };
  private penSyncGen = { my: 0, opp: 0 };
  private flyingCardKeys = new Set<string>();
  private flyingAnimals: FlyingAnimal[] = [];

  private mountedGears: { my: MountedGear[]; opp: MountedGear[] } = { my: [], opp: [] };
  private gearSyncGen = { my: 0, opp: 0 };
  private flyingGears: FlyingGear[] = [];
  private flyingGearKeys = new Set<string>();
  private gearHitMeshes: THREE.Mesh[] = [];
  private hoveredGearKey: string | null = null;
  private plaqueGeo = new THREE.PlaneGeometry(0.7, 0.7);
  private frameGeo = new THREE.BoxGeometry(0.78, 0.78, 0.08);
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private avatars: { my: AvatarRig; opp: AvatarRig };

  private mode: 'lobby' | 'match' = 'lobby';
  private quality: GraphicsQuality = 'high';
  private camPreset: CameraPreset = 'overview';
  private camPosTarget = CAMERA_PRESETS.overview.pos.clone();
  private camLookTarget = CAMERA_PRESETS.overview.look.clone();
  private camLookCurrent = CAMERA_PRESETS.overview.look.clone();
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private eventTintTimer = 0;
  private victoryFireworkTimer = 0;
  private isVictory = false;
  private victoryWinnerSide: 'my' | 'opp' | null = null;

  private rafId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private disposed = false;

  private callbacks: ZooParkCallbacks;

  constructor(canvas: HTMLCanvasElement, callbacks: ZooParkCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene.background = new THREE.Color(0x9be2ff);
    this.scene.fog = new THREE.Fog(0xdff6ff, 26, 56);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 100);
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);
    this.camera.lookAt(CAMERA_PRESETS.overview.look);

    this.hemiLight = new THREE.HemisphereLight(0xfffef2, 0x6abf69, 1.9);
    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 2.0);
    this.sunLight.position.set(10, 16, 12);
    this.scene.add(this.hemiLight, this.sunLight);

    this.fx = new KenneyFx3D();
    this.dice = new Dice3DManager(this.fx);

    const ringGeo = new THREE.RingGeometry(0.95, 1.32, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.targetMagicRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.targetMagicRing.position.set(CENTER_ARENA.x, 0.08, CENTER_ARENA.z);
    this.targetMagicRing.visible = false;

    this.avatars = {
      my: this.createAvatarRig(0, new THREE.Vector3(-2.7, 0, 2.35), 0.42),
      opp: this.createAvatarRig(1, new THREE.Vector3(2.7, 0, 2.35), -0.42),
    };
    this.avatars.my.root.visible = false;
    this.avatars.opp.root.visible = false;

    this.buildLobbyScene();
    this.buildMatchPark();

    this.matchGroup.add(
      this.penContainer.my,
      this.penContainer.opp,
      this.gearRackContainer.my,
      this.gearRackContainer.opp,
      this.avatars.my.root,
      this.avatars.opp.root,
    );

    this.scene.add(this.lobbyGroup, this.matchGroup, this.fx.group, this.dice.group, this.targetMagicRing);

    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('click', this.onPointerClick);

    void this.fx.preload();
    void this.loadParkProps();
    void this.bakeAllThumbnails();

    this.applyMode('lobby');
    this.loop(performance.now());
  }

  private createAvatarRig(seat: 0 | 1, pos: THREE.Vector3, facingY: number): AvatarRig {
    const root = new THREE.Group();
    root.position.copy(pos);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x1e3a1e, transparent: true, opacity: 0.24, depthWrite: false }),
    );
    shadow.position.y = 0.04;
    root.add(shadow);

    const nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthWrite: false }),
    );
    nameSprite.position.set(0, 2.28, 0);
    nameSprite.scale.set(2.15, 0.54, 1);
    nameSprite.visible = false;
    root.add(nameSprite);

    const emoteSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 1 }),
    );
    emoteSprite.position.set(0, 2.95, 0);
    emoteSprite.scale.setScalar(1.0);
    emoteSprite.visible = false;
    root.add(emoteSprite);

    return {
      seat,
      avatarId: '',
      nameText: '',
      root,
      model: null,
      nameSprite,
      nameTexture: null,
      emoteSprite,
      emoteTimer: 0,
      animState: 'idle',
      animTimer: 0,
      basePos: pos.clone(),
      facingY,
    };
  }

  private buildLobbyScene(): void {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(14, 36).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x76c959 }),
    );
    ground.position.y = -0.02;
    this.lobbyGroup.add(ground);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.85, 0.36, 28),
      new THREE.MeshLambertMaterial({ color: 0xd9a066 }),
    );
    pedestal.position.set(-2.35, 0.18, 0.2);
    this.lobbyGroup.add(pedestal);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.58, 0.08, 10, 32).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    rim.position.set(-2.35, 0.36, 0.2);
    this.lobbyGroup.add(rim);

    this.lobbyAvatarSlot.position.set(-2.35, 0.36, 0.2);
    this.lobbyGroup.add(this.lobbyAvatarSlot);
  }

  private buildMatchPark(): void {
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(72, 58).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x72c657 }),
    );
    meadow.position.y = -0.04;
    this.matchGroup.add(meadow);

    const hillRing = new THREE.Mesh(
      new THREE.RingGeometry(15, 36, 36).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x5ab34a }),
    );
    hillRing.position.y = -0.02;
    this.matchGroup.add(hillRing);

    const arenaBase = new THREE.Mesh(
      new THREE.CircleGeometry(3.25, 32).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xf5e8c8 }),
    );
    arenaBase.position.set(CENTER_ARENA.x, 0.01, CENTER_ARENA.z + 0.35);
    this.matchGroup.add(arenaBase);

    const arenaRing = new THREE.Mesh(
      new THREE.RingGeometry(3.08, 3.44, 32).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xd9c29c }),
    );
    arenaRing.position.set(CENTER_ARENA.x, 0.02, CENTER_ARENA.z + 0.35);
    this.matchGroup.add(arenaRing);

    // Square 1:1 Animal Pens + wooden front Gear display rails
    const woodRailMat = new THREE.MeshLambertMaterial({ color: 0xb07d4f });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x8b5a2b });
    for (const side of ['my', 'opp'] as const) {
      const c = PEN_CENTERS[side];
      const innerPad = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 4.8).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: side === 'my' ? 0x9de077 : 0xa5dd7d }),
      );
      innerPad.position.set(c.x, 0.012, c.z);
      this.matchGroup.add(innerPad);

      const trim = new THREE.Mesh(
        new THREE.PlaneGeometry(5.28, 5.28).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0xc29b61 }),
      );
      trim.position.set(c.x, -0.008, c.z);
      this.matchGroup.add(trim);

      // Cute wooden gear display bar in front of pen facing camera
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.14, 0.14), woodRailMat);
      rail.position.set(c.x, 0.52, c.z + PEN_HALF + 0.24);
      this.matchGroup.add(rail);
      for (const px of [-1.95, 1.95]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), postMat);
        post.position.set(c.x + px, 0.31, c.z + PEN_HALF + 0.24);
        this.matchGroup.add(post);
      }
    }

    // Soft puffy blocky clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    const puffGeo = new THREE.BoxGeometry(1.6, 0.75, 1.2);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set((p - 1) * 1.1, p === 1 ? 0.32 : 0, (p % 2) * 0.2);
        m.scale.setScalar(p === 1 ? 1.2 : 0.85);
        g.add(m);
      }
      g.position.set(-18 + i * 7.2, 8.6 + (i % 3) * 1.5, -12 - (i % 2) * 5);
      this.clouds.push(g);
      this.matchGroup.add(g);
    }
  }

  private async loadParkProps(): Promise<void> {
    try {
      const [
        fenceGltf,
        cornerGltf,
        gateGltf,
        oakGltf,
        pineGltf,
        bushGltf,
        grassGltf,
        flowerYGltf,
        flowerRGltf,
        flowerPGltf,
        rockGltf,
        pathGltf,
        signGltf,
      ] = await Promise.all([
        assetLoader.loadGLTF('/assets/env/fence_simple.glb'),
        assetLoader.loadGLTF('/assets/env/fence_corner.glb'),
        assetLoader.loadGLTF('/assets/env/fence_gate.glb'),
        assetLoader.loadGLTF('/assets/env/tree_oak.glb'),
        assetLoader.loadGLTF('/assets/env/tree_pineRoundA.glb'),
        assetLoader.loadGLTF('/assets/env/plant_bushDetailed.glb'),
        assetLoader.loadGLTF('/assets/env/grass_large.glb'),
        assetLoader.loadGLTF('/assets/env/flower_yellowA.glb'),
        assetLoader.loadGLTF('/assets/env/flower_redA.glb'),
        assetLoader.loadGLTF('/assets/env/flower_purpleA.glb'),
        assetLoader.loadGLTF('/assets/env/rock_smallA.glb'),
        assetLoader.loadGLTF('/assets/env/path_stone.glb'),
        assetLoader.loadGLTF('/assets/env/sign.glb'),
      ]);

      const postCapGeo = new THREE.BoxGeometry(0.32, 0.92, 0.32);
      const postCapMat = new THREE.MeshLambertMaterial({ color: 0x8b5a2b });
      const flowerScenes = [flowerYGltf.scene, flowerRGltf.scene, flowerPGltf.scene];

      for (const side of ['my', 'opp'] as const) {
        const c = PEN_CENTERS[side];
        const addFence = (x: number, z: number, ry: number, tmpl: THREE.Object3D, sc = 1.28) => {
          const m = tmpl.clone(true);
          m.position.set(c.x + x, 0, c.z + z);
          m.rotation.y = ry;
          m.scale.setScalar(sc);
          this.matchGroup.add(m);
        };

        // 4 clean square corners + sturdy corner posts
        const corners: Array<[number, number, number]> = [
          [-PEN_HALF, -PEN_HALF, 0],
          [PEN_HALF, -PEN_HALF, -Math.PI / 2],
          [-PEN_HALF, PEN_HALF, Math.PI / 2],
          [PEN_HALF, PEN_HALF, Math.PI],
        ];
        for (const [cx, cz, ry] of corners) {
          addFence(cx, cz, ry, cornerGltf.scene, 1.3);
          const post = new THREE.Mesh(postCapGeo, postCapMat);
          post.position.set(c.x + cx, 0.44, c.z + cz);
          this.matchGroup.add(post);
        }

        // Back & front edges (equal square spacing)
        for (const fx of [-1.25, 0, 1.25]) {
          addFence(fx, -PEN_HALF, 0, fenceGltf.scene, 1.28);
          addFence(fx, PEN_HALF, 0, fenceGltf.scene, 1.28);
        }

        // Side edges (center-facing side has cute gate)
        const gateSide = side === 'my' ? PEN_HALF : -PEN_HALF;
        const outerSide = side === 'my' ? -PEN_HALF : PEN_HALF;
        for (const fz of [-1.25, 0, 1.25]) {
          addFence(outerSide, fz, Math.PI / 2, fenceGltf.scene, 1.28);
        }
        addFence(gateSide, -1.28, Math.PI / 2, fenceGltf.scene, 1.28);
        addFence(gateSide, 1.28, Math.PI / 2, fenceGltf.scene, 1.28);
        addFence(gateSide, 0, Math.PI / 2, gateGltf.scene, 1.3);

        // Wooden welcome sign beside gate
        const s = signGltf.scene.clone(true);
        s.position.set(c.x + (side === 'my' ? PEN_HALF + 0.55 : -PEN_HALF - 0.55), 0, c.z - 0.9);
        s.rotation.y = side === 'my' ? 0.3 : -0.3;
        s.scale.setScalar(1.2);
        this.matchGroup.add(s);

        // Stepping stone path from gate to center arena
        const dir = side === 'my' ? 1 : -1;
        for (let step = 0; step < 2; step++) {
          const st = pathGltf.scene.clone(true);
          st.position.set(c.x + dir * (PEN_HALF + 0.72 + step * 0.95), 0.02, c.z);
          st.scale.setScalar(1.1);
          this.matchGroup.add(st);
        }

        // Cozy grass tufts inside corners
        for (const [gx, gz] of [
          [-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95],
        ]) {
          const g = grassGltf.scene.clone(true);
          g.position.set(c.x + gx, 0, c.z + gz);
          g.scale.setScalar(0.85);
          this.matchGroup.add(g);
        }

        // Flowers, bushes & pebbles hugging the 4 outer corners
        const cornerDecor: Array<[number, number]> = [
          [-PEN_HALF - 0.55, -PEN_HALF - 0.35],
          [PEN_HALF + 0.55, -PEN_HALF - 0.35],
          [-PEN_HALF - 0.55, PEN_HALF + 0.35],
          [PEN_HALF + 0.55, PEN_HALF + 0.35],
        ];
        cornerDecor.forEach(([dx, dz], i) => {
          const bush = bushGltf.scene.clone(true);
          bush.position.set(c.x + dx, 0, c.z + dz);
          bush.scale.setScalar(1.15);
          this.matchGroup.add(bush);

          const fl = flowerScenes[i % flowerScenes.length].clone(true);
          fl.position.set(c.x + dx * 0.85, 0, c.z + dz * 1.15);
          fl.scale.setScalar(1.2);
          this.matchGroup.add(fl);

          const rk = rockGltf.scene.clone(true);
          rk.position.set(c.x + dx * 1.15, 0, c.z + dz * 0.75);
          rk.scale.setScalar(0.85);
          this.matchGroup.add(rk);
        });
      }

      // Surround trees
      const treePositions: Array<[number, number, number, boolean]> = [
        [-10.6, -5.2, 2.3, true], [-7.2, -6.4, 2.0, false], [-3.2, -7.2, 2.4, true],
        [3.4, -7.0, 2.3, false], [7.8, -6.2, 2.1, true], [10.6, -4.6, 2.4, true],
        [-11.4, 0.8, 2.0, false], [11.4, 0.8, 2.1, false],
        [-10.4, 5.2, 1.9, true], [10.4, 5.2, 1.9, true],
      ];
      for (const [x, z, sc, isOak] of treePositions) {
        const t = (isOak ? oakGltf.scene : pineGltf.scene).clone(true);
        t.position.set(x, 0, z);
        t.scale.setScalar(sc);
        t.rotation.y = (x * 1.3 + z * 0.7) % (Math.PI * 2);
        this.matchGroup.add(t);
      }

      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16;
        const rad = i % 2 === 0 ? 4.0 : 8.8;
        const f = flowerScenes[i % flowerScenes.length].clone(true);
        f.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad * 0.68);
        f.scale.setScalar(1.15);
        this.matchGroup.add(f);
      }
    } catch {
      // gracefully keep green meadow
    }
  }

  private async bakeAllThumbnails(): Promise<void> {
    if (!this.callbacks.onThumbsReady) return;
    const out: Record<string, string> = {};
    const jobs: Array<{ key: string; url: string; kind: 'pet' | 'avatar' }> = [];

    for (const av of AVATARS) {
      jobs.push({ key: `avatar:${av.id}`, url: `/assets/avatars/${av.modelFile}`, kind: 'avatar' });
    }
    for (const card of ZOO_CARDS) {
      if (card.modelFile) {
        jobs.push({ key: `pet:${card.id}`, url: `/assets/pets/${card.modelFile}`, kind: 'pet' });
      }
    }

    for (const job of jobs) {
      if (this.disposed) return;
      try {
        out[job.key] = await assetLoader.bakeThumbnail(this.renderer, job.url, job.kind);
      } catch {
        // skip
      }
    }
    this.callbacks.onThumbsReady(out);
  }

  applyMode(mode: 'lobby' | 'match'): void {
    this.mode = mode;
    this.lobbyGroup.visible = mode === 'lobby';
    this.matchGroup.visible = mode === 'match';
    this.dice.group.visible = mode === 'match';
    this.targetMagicRing.visible = false;

    if (mode === 'lobby') {
      this.dice.hideAll();
      this.hoveredGearKey = null;
      this.callbacks.onHoverGear?.(null);
      this.canvas.style.cursor = 'default';
      this.camPosTarget.set(-0.2, 2.35, 6.2);
      this.camLookTarget.set(-0.9, 1.05, 0.2);
    } else {
      this.setCameraPreset(this.camPreset);
    }
  }

  async setLobbyAvatar(avatarId: string): Promise<void> {
    if (this.lobbyCurrentAvatarId === avatarId) return;
    this.lobbyCurrentAvatarId = avatarId;
    const def = AVATAR_MAP[avatarId] ?? AVATARS[0];
    try {
      const gltf = await assetLoader.loadGLTF(`/assets/avatars/${def.modelFile}`);
      if (this.lobbyCurrentAvatarId !== avatarId) return;
      while (this.lobbyAvatarSlot.children.length > 0) {
        this.lobbyAvatarSlot.remove(this.lobbyAvatarSlot.children[0]);
      }
      const norm = normalizeModel(gltf.scene.clone(true), 2.1);
      this.lobbyAvatarSlot.add(norm);
    } catch {
      // ignore
    }
  }

  /**
   * Synchronizes ONLY the exact 2 player-created avatars (no placeholders).
   */
  async syncPlayerAvatars(myPlayer: AvatarSyncInfo | null, oppPlayer: AvatarSyncInfo | null): Promise<void> {
    await Promise.all([
      this.loadAvatarIntoRig(this.avatars.my, myPlayer),
      this.loadAvatarIntoRig(this.avatars.opp, oppPlayer),
    ]);
  }

  private async loadAvatarIntoRig(rig: AvatarRig, info: AvatarSyncInfo | null): Promise<void> {
    if (!info || !info.avatarId) {
      rig.root.visible = false;
      rig.avatarId = '';
      return;
    }
    rig.root.visible = true;

    if (rig.nameText !== info.name) {
      rig.nameText = info.name;
      rig.nameTexture?.dispose();
      rig.nameTexture = createNameplateTexture(info.name);
      const mat = rig.nameSprite.material as THREE.SpriteMaterial;
      mat.map = rig.nameTexture;
      mat.needsUpdate = true;
      rig.nameSprite.visible = true;
    }

    if (rig.avatarId === info.avatarId && rig.model) return;
    rig.avatarId = info.avatarId;
    const def = AVATAR_MAP[info.avatarId] ?? AVATARS[0];
    try {
      const gltf = await assetLoader.loadGLTF(`/assets/avatars/${def.modelFile}`);
      if (rig.avatarId !== info.avatarId || !rig.root.visible) return;
      if (rig.model) rig.root.remove(rig.model);
      const norm = normalizeModel(gltf.scene.clone(true), 1.88);
      norm.rotation.y = rig.facingY;
      rig.model = norm;
      rig.root.add(norm);
    } catch {
      // ignore
    }
  }

  /**
   * Mark a card as currently flying into the pen so its static mesh is strictly excluded until landing.
   */
  markFlyingCard(side: 'my' | 'opp', cardId: string): void {
    const key = `${side}:${cardId}`;
    this.flyingCardKeys.add(key);
    // Immediately remove any static copy already sitting in the pen for this cardId
    const kept: PenAnimal[] = [];
    for (const a of this.penAnimals[side]) {
      if (a.cardId === cardId) {
        this.penContainer[side].remove(a.mesh);
        if (a.halo) this.penContainer[side].remove(a.halo);
      } else {
        kept.push(a);
      }
    }
    this.penAnimals[side] = kept;
  }

  /**
   * Idempotent, race-safe 1:1 pen animal sync. Never duplicates meshes.
   */
  async syncPenAnimals(side: 'my' | 'opp', cardIds: string[]): Promise<void> {
    const uniqueIds = Array.from(new Set(cardIds));
    this.authoritativePenIds[side] = uniqueIds;

    const visibleEntries = uniqueIds
      .map((cardId, slotIndex) => ({ cardId, slotIndex }))
      .filter((e) => !this.flyingCardKeys.has(`${side}:${e.cardId}`));

    const existing = this.penAnimals[side];
    if (
      existing.length === visibleEntries.length &&
      existing.every((a, i) => a.cardId === visibleEntries[i].cardId && a.slotIndex === visibleEntries[i].slotIndex)
    ) {
      return;
    }

    const gen = ++this.penSyncGen[side];

    // Preload all needed GLTFs BEFORE touching the scene graph
    const loaded: Array<{ cardId: string; slotIndex: number; scene: THREE.Object3D; isLegendary: boolean }> = [];
    for (const entry of visibleEntries) {
      const def = ZOO_CARD_MAP[entry.cardId];
      if (!def?.modelFile) continue;
      try {
        const gltf = await assetLoader.loadGLTF(`/assets/pets/${def.modelFile}`);
        loaded.push({
          cardId: entry.cardId,
          slotIndex: entry.slotIndex,
          scene: gltf.scene,
          isLegendary: def.kind === 'legendary',
        });
      } catch {
        // skip
      }
    }

    // Abort if a newer sync superseded this one
    if (gen !== this.penSyncGen[side] || this.disposed) return;

    // Clear dedicated container completely and rebuild strictly 1:1
    const container = this.penContainer[side];
    while (container.children.length > 0) {
      container.remove(container.children[0]);
    }
    const nextList: PenAnimal[] = [];

    for (const item of loaded) {
      if (this.flyingCardKeys.has(`${side}:${item.cardId}`)) continue;
      const scale = item.isLegendary ? SCALE_PEN_LEGENDARY : SCALE_PEN_NORMAL;
      const norm = normalizeModel(item.scene.clone(true), scale);
      const slotPos = computePenSlotPosition(side, item.slotIndex);
      norm.position.copy(slotPos);
      norm.rotation.y = side === 'my' ? 0.45 : -0.45;
      container.add(norm);

      let halo: THREE.Mesh | undefined;
      if (item.isLegendary) {
        const hg = new THREE.RingGeometry(0.62, 0.85, 24);
        hg.rotateX(-Math.PI / 2);
        halo = new THREE.Mesh(
          hg,
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        halo.position.set(slotPos.x, 0.09, slotPos.z);
        container.add(halo);
      }

      nextList.push({
        cardId: item.cardId,
        slotIndex: item.slotIndex,
        mesh: norm,
        halo,
        basePos: slotPos.clone(),
        phase: Math.random() * Math.PI * 2,
        hopTimer: 2 + Math.random() * 4,
        isLegendary: item.isLegendary,
        moodTimer: 6 + Math.random() * 10,
      });
    }

    this.penAnimals[side] = nextList;
  }

  /**
   * Synchronize mounted Gear badges on the front fence rack of a pen.
   */
  async syncPenGear(side: 'my' | 'opp', permanentGear: string[], oneTimeGear: string[]): Promise<void> {
    const items: Array<{ cardId: string; mode: 'permanent' | 'one_time'; key: string }> = [];
    const seen = new Set<string>();
    const pushItem = (cardId: string, mode: 'permanent' | 'one_time', idx: number) => {
      const key = `${side}:${mode}:${cardId}:${idx}`;
      if (this.flyingGearKeys.has(`${side}:${cardId}`)) return;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ cardId, mode, key });
    };
    permanentGear.forEach((id, i) => pushItem(id, 'permanent', i));
    oneTimeGear.forEach((id, i) => pushItem(id, 'one_time', i));

    const existing = this.mountedGears[side];
    if (
      existing.length === items.length &&
      existing.every((g, i) => g.key === items[i].key)
    ) {
      return;
    }

    const gen = ++this.gearSyncGen[side];
    const texResults: Array<{ item: typeof items[number]; tex: THREE.Texture | null }> = [];
    for (const item of items) {
      const def = ZOO_CARD_MAP[item.cardId];
      if (!def?.itemImage) continue;
      try {
        const tex = await assetLoader.loadTexture(`/assets/items/${def.itemImage}`);
        texResults.push({ item, tex });
      } catch {
        texResults.push({ item, tex: null });
      }
    }

    if (gen !== this.gearSyncGen[side] || this.disposed) return;

    const container = this.gearRackContainer[side];
    while (container.children.length > 0) {
      container.remove(container.children[0]);
    }

    const nextList: MountedGear[] = [];
    const total = texResults.length;
    texResults.forEach(({ item, tex }, idx) => {
      const pos = computeGearRackSlotPosition(side, idx, total);
      const group = new THREE.Group();
      group.position.copy(pos);

      const isPerm = item.mode === 'permanent';
      const frame = new THREE.Mesh(
        this.frameGeo,
        new THREE.MeshLambertMaterial({ color: isPerm ? 0x10b981 : 0xf59e0b }),
      );
      group.add(frame);

      const bg = new THREE.Mesh(
        this.plaqueGeo,
        new THREE.MeshBasicMaterial({ color: isPerm ? 0xecfdf5 : 0xfffbeb }),
      );
      bg.position.z = 0.045;
      group.add(bg);

      const iconMat = new THREE.MeshBasicMaterial({
        map: tex ?? undefined,
        transparent: true,
        color: 0xffffff,
      });
      const hitMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), iconMat);
      hitMesh.position.z = 0.055;
      hitMesh.userData = { gearKey: item.key, cardId: item.cardId, side };
      group.add(hitMesh);

      container.add(group);
      nextList.push({
        key: item.key,
        cardId: item.cardId,
        mode: item.mode,
        side,
        group,
        hitMesh,
        basePos: pos.clone(),
        phase: idx * 0.9,
      });
    });

    this.mountedGears[side] = nextList;
    this.rebuildGearHitList();
  }

  private rebuildGearHitList(): void {
    this.gearHitMeshes = [
      ...this.mountedGears.my.map((g) => g.hitMesh),
      ...this.mountedGears.opp.map((g) => g.hitMesh),
    ];
  }

  async playGearFlyToRack(side: 'my' | 'opp', cardId: string): Promise<void> {
    const def = ZOO_CARD_MAP[cardId];
    if (!def?.itemImage) return;
    this.flyingGearKeys.add(`${side}:${cardId}`);
    const tex = await assetLoader.loadTexture(`/assets/items/${def.itemImage}`).catch(() => null);

    const group = new THREE.Group();
    const frame = new THREE.Mesh(
      this.frameGeo,
      new THREE.MeshLambertMaterial({ color: def.gearMode === 'permanent' ? 0x10b981 : 0xf59e0b }),
    );
    const icon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62),
      new THREE.MeshBasicMaterial({ map: tex ?? undefined, transparent: true }),
    );
    icon.position.z = 0.055;
    group.add(frame, icon);
    group.position.copy(CENTER_ARENA).add(new THREE.Vector3(0, 1.2, 0));
    this.matchGroup.add(group);

    const slotIdx = this.mountedGears[side].length;
    const to = computeGearRackSlotPosition(side, slotIdx, slotIdx + 1);
    this.flyingGears.push({
      cardId,
      side,
      group,
      from: group.position.clone(),
      to,
      life: 0,
      duration: 0.85,
      trailTimer: 0,
    });
  }

  playGearActivateAtRack(side: 'my' | 'opp', cardId: string, label = 'Kích Hoạt!'): void {
    const found = this.mountedGears[side].find((g) => g.cardId === cardId);
    const pos = found ? found.basePos : this.avatars[side].basePos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const rig = this.avatars[side];
    rig.animState = 'celebrate';
    rig.animTimer = 1.0;
    this.fx.playGearActivateBurst(pos, label);
  }

  async showCenterTarget(cardId: string): Promise<void> {
    if (this.targetShowcaseCardId === cardId && this.targetShowcase) return;
    this.clearCenterTarget();
    const def = ZOO_CARD_MAP[cardId];
    if (!def?.modelFile) return;
    this.targetShowcaseCardId = cardId;
    try {
      const gltf = await assetLoader.loadGLTF(`/assets/pets/${def.modelFile}`);
      if (this.targetShowcaseCardId !== cardId) return;
      const norm = normalizeModel(
        gltf.scene.clone(true),
        def.kind === 'legendary' ? SCALE_CENTER_LEGENDARY : SCALE_CENTER_NORMAL,
      );
      norm.position.set(CENTER_ARENA.x, 0.02, CENTER_ARENA.z);
      this.targetShowcase = norm;
      this.matchGroup.add(norm);
      this.targetMagicRing.visible = true;
    } catch {
      // ignore
    }
  }

  clearCenterTarget(): void {
    this.targetShowcaseCardId = '';
    if (this.targetShowcase) {
      this.matchGroup.remove(this.targetShowcase);
      this.targetShowcase = null;
    }
    this.targetMagicRing.visible = false;
  }

  playApproach(side: 'my' | 'opp', approach: ApproachType): void {
    this.fx.playApproachFx(approach, this.avatars[side].basePos, CENTER_ARENA);
  }

  playDiceRoll(values: number[], rerolledIndices?: number[], hasBonus = false): void {
    this.dice.roll(values, rerolledIndices, hasBonus);
  }

  hideDiceSoon(delayMs = 2200): void {
    this.dice.hideSoon(delayMs);
  }

  triggerThresholdResult(success: boolean): void {
    this.fx.playThresholdShockwave(success, CENTER_ARENA);
    if (success) {
      this.shakeTimer = 0.18;
      this.shakeIntensity = 0.15;
    }
  }

  async playCaptureArcToPen(side: 'my' | 'opp', cardId: string, vp = 0): Promise<void> {
    const def = ZOO_CARD_MAP[cardId];
    const rig = this.avatars[side];
    rig.animState = 'celebrate';
    rig.animTimer = 1.4;

    if (!def?.modelFile) {
      this.clearCenterTarget();
      return;
    }

    this.markFlyingCard(side, cardId);
    const isLegendary = def.kind === 'legendary';
    const knownIdx = this.authoritativePenIds[side].indexOf(cardId);
    const targetIdx = knownIdx >= 0 ? knownIdx : this.penAnimals[side].length;
    const to = computePenSlotPosition(side, targetIdx);

    let mesh: THREE.Object3D;
    if (this.targetShowcase && this.targetShowcaseCardId === cardId) {
      mesh = this.targetShowcase;
      this.targetShowcase = null;
      this.targetShowcaseCardId = '';
      this.targetMagicRing.visible = false;
    } else {
      const gltf = await assetLoader.loadGLTF(`/assets/pets/${def.modelFile}`);
      mesh = normalizeModel(
        gltf.scene.clone(true),
        isLegendary ? SCALE_CENTER_LEGENDARY : SCALE_CENTER_NORMAL,
      );
      mesh.position.copy(CENTER_ARENA);
      this.matchGroup.add(mesh);
    }

    const startScale = 1.0;
    const endScale = (isLegendary ? SCALE_PEN_LEGENDARY : SCALE_PEN_NORMAL) /
      (isLegendary ? SCALE_CENTER_LEGENDARY : SCALE_CENTER_NORMAL);

    this.flyingAnimals.push({
      mesh,
      from: CENTER_ARENA.clone(),
      to,
      startScale,
      endScale,
      life: 0,
      duration: isLegendary ? 1.15 : 0.9,
      isLegendary,
      targetSide: side,
      cardId,
      vp,
      trailTimer: 0,
    });
  }

  playCaptureFail(side: 'my' | 'opp'): void {
    const rig = this.avatars[side];
    rig.animState = 'sad';
    rig.animTimer = 1.2;
    this.fx.playFailPoof(CENTER_ARENA);
    this.clearCenterTarget();
  }

  playGearUsed(side: 'my' | 'opp', label?: string): void {
    const rig = this.avatars[side];
    rig.animState = 'celebrate';
    rig.animTimer = 1.0;
    this.fx.playGearAura(rig.basePos);
    if (label) {
      this.fx.spawnFloatingText(rig.basePos.clone().add(new THREE.Vector3(0, 0.8, 0)), label, '#fef3c7', '#92400e');
    }
  }

  playEvent(effect: EventEffectId, durationMs = 2800): void {
    this.fx.playEventAtmosphere(effect, durationMs);
    this.eventTintTimer = durationMs / 1000;
  }

  showEmote(side: 'my' | 'opp', emoteId: string): void {
    const def = EMOTE_MAP[emoteId];
    if (!def) return;
    const rig = this.avatars[side];
    void assetLoader.loadTexture(`/assets/emotes/${def.imageFile}`).then((tex) => {
      const mat = rig.emoteSprite.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.needsUpdate = true;
      rig.emoteSprite.visible = true;
      rig.emoteTimer = 2.6;
    });
  }

  triggerVictory(winnerSide: 'my' | 'opp' | null): void {
    this.isVictory = true;
    this.victoryWinnerSide = winnerSide;
    this.victoryFireworkTimer = 0;
    if (winnerSide) {
      this.avatars[winnerSide].animState = 'victory';
      const target = PEN_CENTERS[winnerSide];
      this.camPosTarget.set(target.x * 0.72, 5.6, 8.8);
      this.camLookTarget.set(target.x * 0.85, 0.85, target.z);
    } else {
      this.avatars.my.animState = 'celebrate';
      this.avatars.opp.animState = 'celebrate';
    }
  }

  resetVictory(): void {
    this.isVictory = false;
    this.victoryWinnerSide = null;
    this.avatars.my.animState = 'idle';
    this.avatars.opp.animState = 'idle';
    this.setCameraPreset('overview');
  }

  setCameraPreset(preset: CameraPreset): void {
    this.camPreset = preset;
    if (this.mode !== 'match') return;
    const p = CAMERA_PRESETS[preset];
    this.camPosTarget.copy(p.pos);
    this.camLookTarget.copy(p.look);
  }

  setQuality(q: GraphicsQuality): void {
    this.quality = q;
    const maxDpr = q === 'high' ? 1.25 : 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.resize();
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.mode !== 'match' || this.gearHitMeshes.length === 0) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.gearHitMeshes, false);

    if (hits.length > 0) {
      const ud = hits[0].object.userData as { gearKey: string; cardId: string; side: 'my' | 'opp' };
      this.hoveredGearKey = ud.gearKey;
      this.canvas.style.cursor = 'pointer';
      this.callbacks.onHoverGear?.({ cardId: ud.cardId, owner: ud.side, x: e.clientX, y: e.clientY });
    } else if (this.hoveredGearKey !== null) {
      this.hoveredGearKey = null;
      this.canvas.style.cursor = 'default';
      this.callbacks.onHoverGear?.(null);
    }
  };

  private onPointerLeave = (): void => {
    if (this.hoveredGearKey !== null) {
      this.hoveredGearKey = null;
      this.canvas.style.cursor = 'default';
      this.callbacks.onHoverGear?.(null);
    }
  };

  private onPointerClick = (e: MouseEvent): void => {
    if (this.mode !== 'match' || this.gearHitMeshes.length === 0) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.gearHitMeshes, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData as { cardId: string; side: 'my' | 'opp' };
      if (ud.side === 'my') {
        this.callbacks.onClickOwnGear?.(ud.cardId);
      }
    }
  };

  private resize = (): void => {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private onVisibility = (): void => {
    if (!document.hidden && !this.disposed) {
      this.lastTime = performance.now();
      cancelAnimationFrame(this.rafId);
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private loop = (now: number): void => {
    if (this.disposed || document.hidden) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.mode === 'lobby') {
      this.lobbyAvatarSlot.rotation.y += dt * 0.65;
    }

    if (this.targetMagicRing.visible) {
      this.targetMagicRing.rotation.z += dt * 1.1;
    }

    if (this.mode === 'match' && this.quality === 'high') {
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.position.x += dt * (0.28 + (i % 3) * 0.08);
        if (c.position.x > 22) c.position.x = -22;
      }
    }

    // Update flying captured animals (strictly single mesh in transit, rebuild 1:1 on landing)
    for (let i = this.flyingAnimals.length - 1; i >= 0; i--) {
      const f = this.flyingAnimals[i];
      f.life += dt;
      const t = Math.min(1, f.life / f.duration);
      const ease = 1 - Math.pow(1 - t, 2);
      f.mesh.position.lerpVectors(f.from, f.to, ease);
      f.mesh.position.y += Math.sin(t * Math.PI) * (f.isLegendary ? 4.4 : 3.3);
      f.mesh.rotation.y += dt * 6.5;
      const sc = THREE.MathUtils.lerp(f.startScale, f.endScale, ease);
      f.mesh.scale.setScalar(sc);

      f.trailTimer += dt;
      if (f.trailTimer >= 0.045) {
        f.trailTimer = 0;
        this.fx.spawnTrailStar(f.mesh.position, f.isLegendary);
      }

      if (t >= 1) {
        this.matchGroup.remove(f.mesh);
        this.flyingCardKeys.delete(`${f.targetSide}:${f.cardId}`);
        this.flyingAnimals.splice(i, 1);
        this.fx.playCaptureLandingBurst(f.to, f.isLegendary, f.vp);
        void this.syncPenAnimals(f.targetSide, this.authoritativePenIds[f.targetSide]);
      }
    }

    // Update flying Gear badges to front fence rack
    for (let i = this.flyingGears.length - 1; i >= 0; i--) {
      const fg = this.flyingGears[i];
      fg.life += dt;
      const t = Math.min(1, fg.life / fg.duration);
      const ease = 1 - Math.pow(1 - t, 2);
      fg.group.position.lerpVectors(fg.from, fg.to, ease);
      fg.group.position.y += Math.sin(t * Math.PI) * 2.2;
      fg.group.rotation.y = Math.sin(t * Math.PI) * 0.6;

      fg.trailTimer += dt;
      if (fg.trailTimer >= 0.055) {
        fg.trailTimer = 0;
        this.fx.spawnTrailStar(fg.group.position, false);
      }

      if (t >= 1) {
        this.matchGroup.remove(fg.group);
        this.flyingGearKeys.delete(`${fg.side}:${fg.cardId}`);
        this.flyingGears.splice(i, 1);
        const def = ZOO_CARD_MAP[fg.cardId];
        this.fx.playGearMountBurst(fg.to, def?.name || 'Trang Bị!');
      }
    }

    // Animate mounted Gear plaques (gentle bob + hover zoom)
    for (const side of ['my', 'opp'] as const) {
      for (const g of this.mountedGears[side]) {
        const hovered = this.hoveredGearKey === g.key;
        const targetSc = hovered ? 1.24 : 1.0;
        g.group.scale.lerp(new THREE.Vector3(targetSc, targetSc, targetSc), Math.min(1, dt * 12));
        g.group.position.y = g.basePos.y + Math.sin(this.elapsed * 2.4 + g.phase) * 0.035;
      }
    }

    // Animate animals living inside square pens
    for (const side of ['my', 'opp'] as const) {
      const celebrating = this.isVictory && (this.victoryWinnerSide === side || this.victoryWinnerSide === null);
      for (const a of this.penAnimals[side]) {
        if (this.quality === 'high' || celebrating) {
          a.hopTimer -= dt;
          if (celebrating) {
            a.mesh.position.y = a.basePos.y + Math.abs(Math.sin(this.elapsed * 6.5 + a.phase)) * 0.55;
            a.mesh.rotation.y += dt * 2.2;
          } else if (a.hopTimer <= 0) {
            a.hopTimer = 3.2 + Math.random() * 4.5;
            a.mesh.rotation.y = (Math.random() - 0.5) * 1.4 + (side === 'my' ? 0.35 : -0.35);
          } else {
            a.mesh.position.y = a.basePos.y + Math.max(0, Math.sin(this.elapsed * 2.4 + a.phase)) * 0.075;
          }

          if (a.halo) {
            a.halo.rotation.z += dt * 1.4;
            if (Math.random() < dt * 2.2) {
              this.fx.spawnTrailStar(a.basePos.clone().add(new THREE.Vector3(0, 0.85, 0)), true);
            }
          }

          a.moodTimer -= dt;
          if (a.moodTimer <= 0 && !this.isVictory) {
            a.moodTimer = 10 + Math.random() * 14;
            const moods: Array<'heart' | 'happy' | 'star' | 'sleep'> = ['heart', 'happy', 'star', 'sleep'];
            this.fx.spawnMoodBubble(a.basePos, moods[Math.floor(Math.random() * moods.length)]);
          }
        }
      }
    }

    // Animate exact 2 player Avatars
    for (const rig of [this.avatars.my, this.avatars.opp]) {
      if (!rig.root.visible) continue;
      if (rig.model) {
        if (rig.animState === 'victory') {
          rig.model.position.y = Math.abs(Math.sin(this.elapsed * 7)) * 0.5;
          rig.model.rotation.y = rig.facingY + Math.sin(this.elapsed * 3) * 0.3;
        } else if (rig.animState === 'celebrate') {
          rig.animTimer -= dt;
          rig.model.position.y = Math.abs(Math.sin(this.elapsed * 10)) * 0.42;
          if (rig.animTimer <= 0) {
            rig.animState = 'idle';
            rig.model.position.y = 0;
          }
        } else if (rig.animState === 'sad') {
          rig.animTimer -= dt;
          rig.model.rotation.y = rig.facingY + Math.sin(this.elapsed * 18) * 0.28;
          if (rig.animTimer <= 0) {
            rig.animState = 'idle';
            rig.model.rotation.y = rig.facingY;
          }
        } else {
          rig.model.position.y = Math.sin(this.elapsed * 2.3 + rig.seat) * 0.05;
        }
      }
      if (rig.emoteTimer > 0) {
        rig.emoteTimer -= dt;
        rig.emoteSprite.position.y = 2.95 + Math.sin(this.elapsed * 5) * 0.09;
        if (rig.emoteTimer <= 0) rig.emoteSprite.visible = false;
      }
    }

    if (this.isVictory) {
      this.victoryFireworkTimer -= dt;
      if (this.victoryFireworkTimer <= 0) {
        this.victoryFireworkTimer = 0.95;
        this.fx.spawnFireworkBurst(
          new THREE.Vector3((Math.random() - 0.5) * 11, 3.8 + Math.random() * 2.4, -1 + (Math.random() - 0.5) * 3),
        );
      }
    }

    if (this.eventTintTimer > 0) {
      this.eventTintTimer -= dt;
      this.hemiLight.intensity = 1.95 + Math.sin(this.elapsed * 4) * 0.15;
    } else {
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.9, dt * 3);
    }

    this.camera.position.lerp(this.camPosTarget, Math.min(1, dt * 4.5));
    this.camLookCurrent.lerp(this.camLookTarget, Math.min(1, dt * 5.0));
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
    }
    this.camera.lookAt(this.camLookCurrent);

    this.dice.update(dt);
    this.fx.update(dt, this.quality);
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('click', this.onPointerClick);
    this.avatars.my.nameTexture?.dispose();
    this.avatars.opp.nameTexture?.dispose();
    this.plaqueGeo.dispose();
    this.frameGeo.dispose();
    this.dice.dispose();
    this.fx.dispose();
    assetLoader.dispose();
    this.renderer.dispose();
  }
}
