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

interface PenAnimal {
  cardId: string;
  mesh: THREE.Object3D;
  halo?: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
  hopTimer: number;
  isLegendary: boolean;
  moodTimer: number;
}

interface AvatarRig {
  seat: 0 | 1;
  avatarId: string;
  root: THREE.Group;
  model: THREE.Object3D | null;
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
  life: number;
  duration: number;
  isLegendary: boolean;
  targetSide: 'my' | 'opp';
  cardId: string;
  trailTimer: number;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  overview: { pos: new THREE.Vector3(0, 10.6, 13.8), look: new THREE.Vector3(0, 0.4, 0.6) },
  my_pen: { pos: new THREE.Vector3(-6.2, 4.9, 6.9), look: new THREE.Vector3(-5.8, 0.65, 1.0) },
  opp_pen: { pos: new THREE.Vector3(6.2, 4.9, 6.9), look: new THREE.Vector3(5.8, 0.65, 1.0) },
  victory: { pos: new THREE.Vector3(0, 6.2, 9.2), look: new THREE.Vector3(0, 0.9, 0.8) },
};

const PEN_CENTERS = {
  my: new THREE.Vector3(-5.8, 0, 1.0),
  opp: new THREE.Vector3(5.8, 0, 1.0),
};

const CENTER_ARENA = new THREE.Vector3(0, 0, 0.1);

function computePenSlotPosition(side: 'my' | 'opp', index: number): THREE.Vector3 {
  const center = PEN_CENTERS[side];
  const cols = 4;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const x = (col - 1.5) * 1.18 + (row % 2 === 1 ? 0.25 : -0.1);
  const z = (row - 1.0) * 1.18;
  return new THREE.Vector3(center.x + x, 0, center.z + z);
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
  private lobbyAvatarSlot = new THREE.Group();
  private lobbyCurrentAvatarId = '';
  private targetShowcase: THREE.Object3D | null = null;
  private targetShowcaseCardId = '';
  private targetMagicRing: THREE.Mesh;

  private clouds: THREE.Group[] = [];
  private penAnimals: { my: PenAnimal[]; opp: PenAnimal[] } = { my: [], opp: [] };
  private flyingAnimals: FlyingAnimal[] = [];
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

  private onThumbsReady?: (map: Record<string, string>) => void;

  constructor(canvas: HTMLCanvasElement, onThumbsReady?: (map: Record<string, string>) => void) {
    this.canvas = canvas;
    this.onThumbsReady = onThumbsReady;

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
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.targetMagicRing.position.set(CENTER_ARENA.x, 0.08, CENTER_ARENA.z);
    this.targetMagicRing.visible = false;

    this.avatars = {
      my: this.createAvatarRig(0, new THREE.Vector3(-2.65, 0, 3.0), 0.35),
      opp: this.createAvatarRig(1, new THREE.Vector3(2.65, 0, 3.0), -0.35),
    };

    this.buildLobbyScene();
    this.buildMatchPark();

    this.scene.add(this.lobbyGroup, this.matchGroup, this.fx.group, this.dice.group, this.targetMagicRing);
    this.matchGroup.add(this.avatars.my.root, this.avatars.opp.root);

    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);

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
      new THREE.CircleGeometry(0.68, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x1e3a1e, transparent: true, opacity: 0.24, depthWrite: false }),
    );
    shadow.position.y = 0.04;
    root.add(shadow);

    const emoteSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 1 }),
    );
    emoteSprite.position.set(0, 2.55, 0);
    emoteSprite.scale.setScalar(1.05);
    emoteSprite.visible = false;
    root.add(emoteSprite);

    return {
      seat,
      avatarId: '',
      root,
      model: null,
      emoteSprite,
      emoteTimer: 0,
      animState: 'idle',
      animTimer: 0,
      basePos: pos.clone(),
      facingY,
    };
  }

  private buildLobbyScene(): void {
    // Sunny ground disc + wooden pedestal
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
    // Layered sunny meadow
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 56).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x72c657 }),
    );
    meadow.position.y = -0.04;
    this.matchGroup.add(meadow);

    // Outer lush rim
    const hillRing = new THREE.Mesh(
      new THREE.RingGeometry(15, 34, 36).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x5ab34a }),
    );
    hillRing.position.y = -0.02;
    this.matchGroup.add(hillRing);

    // Central sandy-stone arena
    const arenaBase = new THREE.Mesh(
      new THREE.CircleGeometry(3.45, 32).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xf3e4c3 }),
    );
    arenaBase.position.set(CENTER_ARENA.x, 0.01, CENTER_ARENA.z + 0.35);
    this.matchGroup.add(arenaBase);

    const arenaRing = new THREE.Mesh(
      new THREE.RingGeometry(3.25, 3.65, 32).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xd9c29c }),
    );
    arenaRing.position.set(CENTER_ARENA.x, 0.02, CENTER_ARENA.z + 0.35);
    this.matchGroup.add(arenaRing);

    // Two Animal Pen floors
    for (const side of ['my', 'opp'] as const) {
      const c = PEN_CENTERS[side];
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 4.4).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: side === 'my' ? 0x99dc73 : 0xa3d977 }),
      );
      pad.position.set(c.x, 0.01, c.z);
      this.matchGroup.add(pad);

      // Soft wooden border floor pad
      const trim = new THREE.Mesh(
        new THREE.PlaneGeometry(5.9, 4.7).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0xc29b61 }),
      );
      trim.position.set(c.x, -0.01, c.z);
      this.matchGroup.add(trim);
    }

    // Soft puffy blocky clouds in the sky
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
      g.position.set(-18 + i * 7.2, 8.5 + (i % 3) * 1.6, -12 - (i % 2) * 5);
      this.clouds.push(g);
      this.matchGroup.add(g);
    }
  }

  private async loadParkProps(): Promise<void> {
    try {
      const [fenceGltf, cornerGltf, gateGltf, oakGltf, pineGltf, bushGltf, flowerYGltf, flowerRGltf, rockGltf, signGltf] =
        await Promise.all([
          assetLoader.loadGLTF('/assets/env/fence_simple.glb'),
          assetLoader.loadGLTF('/assets/env/fence_corner.glb'),
          assetLoader.loadGLTF('/assets/env/fence_gate.glb'),
          assetLoader.loadGLTF('/assets/env/tree_oak.glb'),
          assetLoader.loadGLTF('/assets/env/tree_pineRoundA.glb'),
          assetLoader.loadGLTF('/assets/env/plant_bushDetailed.glb'),
          assetLoader.loadGLTF('/assets/env/flower_yellowA.glb'),
          assetLoader.loadGLTF('/assets/env/flower_redA.glb'),
          assetLoader.loadGLTF('/assets/env/rock_smallA.glb'),
          assetLoader.loadGLTF('/assets/env/sign.glb'),
        ]);

      // Build fences around both pens
      for (const side of ['my', 'opp'] as const) {
        const c = PEN_CENTERS[side];
        const hw = 2.9;
        const hd = 2.3;
        const addFence = (x: number, z: number, ry: number, tmpl: THREE.Object3D, sc = 1.4) => {
          const m = tmpl.clone(true);
          m.position.set(c.x + x, 0, c.z + z);
          m.rotation.y = ry;
          m.scale.setScalar(sc);
          this.matchGroup.add(m);
        };

        // Corners
        addFence(-hw, -hd, 0, cornerGltf.scene);
        addFence(hw, -hd, -Math.PI / 2, cornerGltf.scene);
        addFence(-hw, hd, Math.PI / 2, cornerGltf.scene);
        addFence(hw, hd, Math.PI, cornerGltf.scene);

        // Back & front edges (leave gate opening facing center)
        for (const fx of [-1.7, -0.55, 0.6, 1.75]) {
          addFence(fx, -hd, 0, fenceGltf.scene, 1.35);
          addFence(fx, hd, 0, fenceGltf.scene, 1.35);
        }
        const gateSide = side === 'my' ? hw : -hw;
        const outerSide = side === 'my' ? -hw : hw;
        addFence(outerSide, -1.1, Math.PI / 2, fenceGltf.scene, 1.35);
        addFence(outerSide, 0.0, Math.PI / 2, fenceGltf.scene, 1.35);
        addFence(outerSide, 1.1, Math.PI / 2, fenceGltf.scene, 1.35);

        addFence(gateSide, -1.15, Math.PI / 2, fenceGltf.scene, 1.35);
        addFence(gateSide, 1.15, Math.PI / 2, fenceGltf.scene, 1.35);
        addFence(gateSide, 0, Math.PI / 2, gateGltf.scene, 1.35);

        // Welcome sign near front corner
        const s = signGltf.scene.clone(true);
        s.position.set(c.x + (side === 'my' ? 2.4 : -2.4), 0, c.z + 2.8);
        s.scale.setScalar(1.3);
        this.matchGroup.add(s);
      }

      // Surround trees, bushes, rocks & flowers
      const treePositions: Array<[number, number, number, boolean]> = [
        [-10.5, -5.0, 2.3, true], [-7.2, -6.4, 2.0, false], [-3.2, -7.2, 2.5, true],
        [3.4, -7.0, 2.3, false], [7.8, -6.2, 2.1, true], [10.6, -4.5, 2.4, true],
        [-11.4, 0.6, 2.0, false], [11.4, 0.6, 2.1, false],
        [-10.4, 5.2, 1.9, true], [10.4, 5.2, 1.9, true],
      ];
      for (const [x, z, sc, isOak] of treePositions) {
        const t = (isOak ? oakGltf.scene : pineGltf.scene).clone(true);
        t.position.set(x, 0, z);
        t.scale.setScalar(sc);
        t.rotation.y = (x * 1.3 + z * 0.7) % (Math.PI * 2);
        this.matchGroup.add(t);
      }

      const bushPositions: Array<[number, number]> = [
        [-8.8, -3.4], [-4.8, -4.2], [0, -5.5], [4.9, -4.2], [8.8, -3.4],
        [-8.9, 4.1], [8.9, 4.1], [-1.8, -3.6], [1.8, -3.6],
      ];
      for (const [x, z] of bushPositions) {
        const b = bushGltf.scene.clone(true);
        b.position.set(x, 0, z);
        b.scale.setScalar(1.45);
        this.matchGroup.add(b);
      }

      const rockPositions: Array<[number, number]> = [
        [-9.2, -1.8], [9.2, -1.8], [-3.5, -4.6], [3.5, -4.6],
      ];
      for (const [x, z] of rockPositions) {
        const r = rockGltf.scene.clone(true);
        r.position.set(x, 0, z);
        r.scale.setScalar(1.25);
        this.matchGroup.add(r);
      }

      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18;
        const rad = i % 2 === 0 ? 4.15 : 8.5;
        const f = (i % 2 === 0 ? flowerYGltf.scene : flowerRGltf.scene).clone(true);
        f.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad * 0.65);
        f.scale.setScalar(1.2);
        this.matchGroup.add(f);
      }
    } catch {
      // park gracefully stays green meadow even if a prop fails
    }
  }

  private async bakeAllThumbnails(): Promise<void> {
    if (!this.onThumbsReady) return;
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
    this.onThumbsReady(out);
  }

  applyMode(mode: 'lobby' | 'match'): void {
    this.mode = mode;
    this.lobbyGroup.visible = mode === 'lobby';
    this.matchGroup.visible = mode === 'match';
    this.dice.group.visible = mode === 'match';
    this.targetMagicRing.visible = false;

    if (mode === 'lobby') {
      this.dice.hideAll();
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

  async syncPlayerAvatars(myAvatarId: string, oppAvatarId: string): Promise<void> {
    await Promise.all([
      this.loadAvatarIntoRig(this.avatars.my, myAvatarId),
      this.loadAvatarIntoRig(this.avatars.opp, oppAvatarId),
    ]);
  }

  private async loadAvatarIntoRig(rig: AvatarRig, avatarId: string): Promise<void> {
    if (!avatarId || rig.avatarId === avatarId) return;
    rig.avatarId = avatarId;
    const def = AVATAR_MAP[avatarId] ?? AVATARS[0];
    try {
      const gltf = await assetLoader.loadGLTF(`/assets/avatars/${def.modelFile}`);
      if (rig.avatarId !== avatarId) return;
      if (rig.model) rig.root.remove(rig.model);
      const norm = normalizeModel(gltf.scene.clone(true), 1.95);
      norm.rotation.y = rig.facingY;
      rig.model = norm;
      rig.root.add(norm);
    } catch {
      // ignore
    }
  }

  async syncPenAnimals(side: 'my' | 'opp', cardIds: string[]): Promise<void> {
    const existing = this.penAnimals[side];
    // Fast path if lengths & IDs match
    if (existing.length === cardIds.length && existing.every((a, i) => a.cardId === cardIds[i])) {
      return;
    }

    // Clear and rebuild only missing / changed entries
    for (const a of existing) {
      this.matchGroup.remove(a.mesh);
      if (a.halo) this.matchGroup.remove(a.halo);
    }
    this.penAnimals[side] = [];

    for (let i = 0; i < cardIds.length; i++) {
      const cardId = cardIds[i];
      await this.addAnimalToPen(side, cardId, i, false);
    }
  }

  private async addAnimalToPen(
    side: 'my' | 'opp',
    cardId: string,
    index: number,
    playBurst: boolean,
  ): Promise<void> {
    const def = ZOO_CARD_MAP[cardId];
    if (!def?.modelFile) return;
    const gltf = await assetLoader.loadGLTF(`/assets/pets/${def.modelFile}`);
    const isLegendary = def.kind === 'legendary';
    const norm = normalizeModel(gltf.scene.clone(true), isLegendary ? 1.5 : 1.02);
    const slotPos = computePenSlotPosition(side, index);
    norm.position.copy(slotPos);
    norm.rotation.y = side === 'my' ? 0.45 : -0.45;
    this.matchGroup.add(norm);

    let halo: THREE.Mesh | undefined;
    if (isLegendary) {
      const hg = new THREE.RingGeometry(0.68, 0.92, 24);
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
      this.matchGroup.add(halo);
    }

    this.penAnimals[side].push({
      cardId,
      mesh: norm,
      halo,
      basePos: slotPos.clone(),
      phase: Math.random() * Math.PI * 2,
      hopTimer: 2 + Math.random() * 4,
      isLegendary,
      moodTimer: 6 + Math.random() * 10,
    });

    if (playBurst) {
      this.fx.playCaptureLandingBurst(slotPos, isLegendary);
    }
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
      const norm = normalizeModel(gltf.scene.clone(true), def.kind === 'legendary' ? 2.15 : 1.55);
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
    const rig = this.avatars[side];
    this.fx.playApproachFx(approach, rig.basePos, CENTER_ARENA);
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
      this.shakeIntensity = 0.16;
    }
  }

  async playCaptureArcToPen(side: 'my' | 'opp', cardId: string): Promise<void> {
    const def = ZOO_CARD_MAP[cardId];
    const rig = this.avatars[side];
    rig.animState = 'celebrate';
    rig.animTimer = 1.4;

    if (!def?.modelFile) {
      this.fx.playGearAura(rig.basePos);
      this.clearCenterTarget();
      return;
    }

    const isLegendary = def.kind === 'legendary';
    const nextIdx = this.penAnimals[side].length;
    const to = computePenSlotPosition(side, nextIdx);

    let mesh: THREE.Object3D;
    if (this.targetShowcase && this.targetShowcaseCardId === cardId) {
      mesh = this.targetShowcase;
      this.targetShowcase = null;
      this.targetShowcaseCardId = '';
      this.targetMagicRing.visible = false;
    } else {
      const gltf = await assetLoader.loadGLTF(`/assets/pets/${def.modelFile}`);
      mesh = normalizeModel(gltf.scene.clone(true), isLegendary ? 1.55 : 1.1);
      mesh.position.copy(CENTER_ARENA);
      this.matchGroup.add(mesh);
    }

    this.flyingAnimals.push({
      mesh,
      from: CENTER_ARENA.clone(),
      to,
      life: 0,
      duration: isLegendary ? 1.15 : 0.9,
      isLegendary,
      targetSide: side,
      cardId,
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

  playGearUsed(side: 'my' | 'opp'): void {
    const rig = this.avatars[side];
    rig.animState = 'celebrate';
    rig.animTimer = 1.0;
    this.fx.playGearAura(rig.basePos);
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

    // Lobby rotating avatar
    if (this.mode === 'lobby') {
      this.lobbyAvatarSlot.rotation.y += dt * 0.65;
    }

    // Center magic ring spin
    if (this.targetMagicRing.visible) {
      this.targetMagicRing.rotation.z += dt * 1.1;
    }

    // Drifting clouds
    if (this.mode === 'match' && this.quality === 'high') {
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.position.x += dt * (0.28 + (i % 3) * 0.08);
        if (c.position.x > 22) c.position.x = -22;
      }
    }

    // Update flying captured animals
    for (let i = this.flyingAnimals.length - 1; i >= 0; i--) {
      const f = this.flyingAnimals[i];
      f.life += dt;
      const t = Math.min(1, f.life / f.duration);
      const ease = 1 - Math.pow(1 - t, 2);
      f.mesh.position.lerpVectors(f.from, f.to, ease);
      f.mesh.position.y += Math.sin(t * Math.PI) * (f.isLegendary ? 4.4 : 3.4);
      f.mesh.rotation.y += dt * 6.5;

      f.trailTimer += dt;
      if (f.trailTimer >= 0.045) {
        f.trailTimer = 0;
        this.fx.spawnTrailStar(f.mesh.position, f.isLegendary);
      }

      if (t >= 1) {
        this.matchGroup.remove(f.mesh);
        const side = f.targetSide;
        const idx = this.penAnimals[side].length;
        void this.addAnimalToPen(side, f.cardId, idx, true);
        this.flyingAnimals.splice(i, 1);
      }
    }

    // Animate animals living inside pens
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
            a.mesh.position.y = a.basePos.y + Math.max(0, Math.sin(this.elapsed * 2.4 + a.phase)) * 0.08;
          }

          if (a.halo) {
            a.halo.rotation.z += dt * 1.4;
            if (Math.random() < dt * 2.2) {
              this.fx.spawnTrailStar(a.basePos.clone().add(new THREE.Vector3(0, 0.9, 0)), true);
            }
          }

          a.moodTimer -= dt;
          if (a.moodTimer <= 0 && !this.isVictory) {
            a.moodTimer = 10 + Math.random() * 14;
            const moods: Array<'heart' | 'happy' | 'sleep'> = ['heart', 'happy', 'sleep'];
            this.fx.spawnMoodBubble(a.basePos, moods[Math.floor(Math.random() * moods.length)]);
          }
        }
      }
    }

    // Animate 3D Avatars
    for (const rig of [this.avatars.my, this.avatars.opp]) {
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
        rig.emoteSprite.position.y = 2.55 + Math.sin(this.elapsed * 5) * 0.09;
        if (rig.emoteTimer <= 0) rig.emoteSprite.visible = false;
      }
    }

    // Victory fireworks
    if (this.isVictory) {
      this.victoryFireworkTimer -= dt;
      if (this.victoryFireworkTimer <= 0) {
        this.victoryFireworkTimer = 0.95;
        this.fx.spawnFireworkBurst(
          new THREE.Vector3((Math.random() - 0.5) * 11, 3.8 + Math.random() * 2.4, -1 + (Math.random() - 0.5) * 3),
        );
      }
    }

    // Event sky mood tint
    if (this.eventTintTimer > 0) {
      this.eventTintTimer -= dt;
      this.hemiLight.intensity = 1.95 + Math.sin(this.elapsed * 4) * 0.15;
    } else {
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.9, dt * 3);
    }

    // Smooth camera lerp + micro shake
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
    this.dice.dispose();
    this.fx.dispose();
    assetLoader.dispose();
    this.renderer.dispose();
  }
}
