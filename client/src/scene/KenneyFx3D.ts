import * as THREE from 'three';
import type { ApproachType, EventEffectId } from '@zoowood/shared';
import { assetLoader } from './AssetLoader';

interface SpriteParticle {
  active: boolean;
  sprite: THREE.Sprite;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  spin: number;
}

interface RingWave {
  active: boolean;
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface ThrownFood {
  obj: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  life: number;
  duration: number;
}

interface FloatingTextSlot {
  active: boolean;
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  life: number;
  maxLife: number;
  startY: number;
}

const TEX_URLS = {
  star1: '/assets/particles/star_01.png',
  star4: '/assets/particles/star_04.png',
  star7: '/assets/particles/star_07.png',
  spark1: '/assets/particles/spark_01.png',
  spark4: '/assets/particles/spark_04.png',
  magic2: '/assets/particles/magic_02.png',
  magic4: '/assets/particles/magic_04.png',
  magic5: '/assets/particles/magic_05.png',
  circle1: '/assets/particles/circle_01.png',
  circle3: '/assets/particles/circle_03.png',
  flare1: '/assets/particles/flare_01.png',
  light1: '/assets/particles/light_01.png',
  light3: '/assets/particles/light_03.png',
  smoke4: '/assets/particles/smoke_04.png',
  smoke7: '/assets/particles/smoke_07.png',
  twirl2: '/assets/particles/twirl_02.png',
  trace1: '/assets/particles/trace_01.png',
  fire1: '/assets/particles/fire_01.png',
  heart: '/assets/emotes/emote_heart.png',
  sad: '/assets/emotes/emote_faceSad.png',
  drops: '/assets/emotes/emote_drops.png',
  happy: '/assets/emotes/emote_faceHappy.png',
  sleep: '/assets/emotes/emote_sleep.png',
  starEmote: '/assets/emotes/emote_star.png',
} as const;

type TexKey = keyof typeof TEX_URLS;

const FOOD_MODELS = [
  '/assets/env/crop_carrot.glb',
  '/assets/env/crop_melon.glb',
  '/assets/env/crop_pumpkin.glb',
];

export class KenneyFx3D {
  readonly group = new THREE.Group();
  private textures = new Map<TexKey, THREE.Texture>();
  private pool: SpriteParticle[] = [];
  private rings: RingWave[] = [];
  private texts: FloatingTextSlot[] = [];
  private foods: ThrownFood[] = [];
  private foodTemplates: THREE.Object3D[] = [];
  private pollenTimer = 0;
  private eventRainTimer = 0;
  private activeEvent: EventEffectId | null = null;
  private activeEventRemaining = 0;
  private ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
  private loaded = false;

  constructor() {
    this.ringGeo.rotateX(-Math.PI / 2);

    // Pre-allocate 220 billboard sprites (zero GC during gameplay)
    for (let i = 0; i < 220; i++) {
      const mat = new THREE.SpriteMaterial({
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.pool.push({
        active: false,
        sprite,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        gravity: 0,
        life: 0,
        maxLife: 1,
        startScale: 0.4,
        endScale: 0.1,
        spin: 0,
      });
    }

    // Pre-allocate 14 ground rings
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.08;
      this.group.add(mesh);
      this.rings.push({
        active: false,
        mesh,
        life: 0,
        maxLife: 0.7,
        startScale: 0.6,
        endScale: 3.4,
      });
    }

    // Pre-allocate 10 reusable floating text badges
    for (let i = 0; i < 10; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 80;
      const ctx = canvas.getContext('2d')!;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.scale.set(2.35, 0.74, 1);
      this.group.add(sprite);
      this.texts.push({
        active: false,
        sprite,
        canvas,
        ctx,
        texture,
        life: 0,
        maxLife: 1.3,
        startY: 1.5,
      });
    }
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    const entries = Object.entries(TEX_URLS) as [TexKey, string][];
    await Promise.all(
      entries.map(async ([k, url]) => {
        try {
          const t = await assetLoader.loadTexture(url);
          this.textures.set(k, t);
        } catch {
          // ignore individual failure
        }
      }),
    );
    for (const url of FOOD_MODELS) {
      try {
        const gltf = await assetLoader.loadGLTF(url);
        this.foodTemplates.push(gltf.scene);
      } catch {
        // ignore
      }
    }
  }

  private spawn(
    key: TexKey,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    opts: {
      color?: number;
      maxLife?: number;
      startScale?: number;
      endScale?: number;
      gravity?: number;
      spin?: number;
      additive?: boolean;
    } = {},
  ): void {
    const tex = this.textures.get(key);
    if (!tex) return;
    const slot = this.pool.find((p) => !p.active);
    if (!slot) return;

    slot.active = true;
    slot.pos.copy(pos);
    slot.vel.copy(vel);
    slot.life = 0;
    slot.maxLife = opts.maxLife ?? 0.75;
    slot.startScale = opts.startScale ?? 0.55;
    slot.endScale = opts.endScale ?? 0.1;
    slot.gravity = opts.gravity ?? 0;
    slot.spin = opts.spin ?? (Math.random() - 0.5) * 3;

    const mat = slot.sprite.material as THREE.SpriteMaterial;
    mat.map = tex;
    mat.color.setHex(opts.color ?? 0xffffff);
    mat.opacity = 1;
    mat.blending = opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.rotation = Math.random() * Math.PI * 2;
    mat.needsUpdate = true;

    slot.sprite.position.copy(pos);
    slot.sprite.scale.setScalar(slot.startScale);
    slot.sprite.visible = true;
  }

  private spawnRing(
    pos: THREE.Vector3,
    color: number,
    startScale = 0.6,
    endScale = 3.2,
    maxLife = 0.65,
  ): void {
    const slot = this.rings.find((r) => !r.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mesh.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
    slot.mesh.scale.setScalar(startScale);
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(color);
    mat.opacity = 0.9;
    slot.mesh.visible = true;
  }

  spawnFloatingText(
    pos: THREE.Vector3,
    text: string,
    bgColor = '#fef3c7',
    textColor = '#92400e',
  ): void {
    const slot = this.texts.find((t) => !t.active);
    if (!slot) return;
    const { ctx, canvas } = slot;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw rounded pill badge
    const x = 14;
    const y = 12;
    const w = canvas.width - 28;
    const h = canvas.height - 24;
    const r = 24;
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

    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.font = '800 32px "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.5 + 2);

    slot.texture.needsUpdate = true;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.35;
    slot.startY = pos.y + 1.55;
    slot.sprite.position.set(pos.x, slot.startY, pos.z);
    (slot.sprite.material as THREE.SpriteMaterial).opacity = 1;
    slot.sprite.visible = true;
  }

  spawnTrailStar(pos: THREE.Vector3, isLegendary = false): void {
    const keys: TexKey[] = isLegendary
      ? ['star7', 'flare1', 'spark4']
      : ['star1', 'star4', 'spark4'];
    const tints = isLegendary
      ? [0xffe066, 0xfde047, 0xfbbf24, 0xf472b6]
      : [0xfff3a8, 0x7dd3fc, 0xf9a8d4, 0x86efac];
    const key = keys[Math.floor(Math.random() * keys.length)];
    const color = tints[Math.floor(Math.random() * tints.length)];
    this.spawn(
      key,
      pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.35)),
      new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.7 + Math.random() * 0.65, (Math.random() - 0.5) * 0.45),
      {
        color,
        maxLife: isLegendary ? 0.7 : 0.5,
        startScale: isLegendary ? 0.78 : 0.52,
        endScale: 0.05,
        additive: true,
      },
    );
  }

  playApproachFx(approach: ApproachType, fromPos: THREE.Vector3, toPos: THREE.Vector3): void {
    if (approach === 'feed') {
      // Throw 3D food model from avatar to center target
      if (this.foodTemplates.length > 0) {
        const tmpl = this.foodTemplates[Math.floor(Math.random() * this.foodTemplates.length)];
        const obj = tmpl.clone(true);
        obj.scale.setScalar(0.9);
        obj.position.copy(fromPos);
        this.group.add(obj);
        this.foods.push({
          obj,
          from: fromPos.clone().add(new THREE.Vector3(0, 1.3, 0)),
          to: toPos.clone().add(new THREE.Vector3(0, 0.7, 0)),
          life: 0,
          duration: 0.52,
        });
      }
      for (let i = 0; i < 8; i++) {
        this.spawn(
          i % 2 === 0 ? 'heart' : 'star1',
          toPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.9, (Math.random() - 0.5) * 1.1)),
          new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.8 + Math.random() * 1.5, (Math.random() - 0.5) * 1.6),
          { maxLife: 0.85, startScale: 0.5, endScale: 0.15 },
        );
      }
    } else if (approach === 'play') {
      // Colorful rings & stars bubbling around target
      this.spawnRing(toPos, 0x38bdf8, 0.5, 2.8, 0.65);
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14;
        const p = toPos.clone().add(new THREE.Vector3(Math.cos(ang) * 0.8, 0.6, Math.sin(ang) * 0.8));
        this.spawn(
          i % 2 === 0 ? 'circle1' : 'star4',
          p,
          new THREE.Vector3(Math.cos(ang) * 1.4, 2.1 + Math.random() * 1.1, Math.sin(ang) * 1.4),
          {
            color: [0x38bdf8, 0xfbbf24, 0xf472b6, 0x4ade80][i % 4],
            maxLife: 0.75,
            startScale: 0.55,
            endScale: 0.12,
            additive: true,
          },
        );
      }
    } else {
      // Train: rotating magic column + sparks + trace
      this.spawnRing(toPos, 0xa855f7, 0.6, 3.2, 0.85);
      this.spawn('magic4', toPos.clone().add(new THREE.Vector3(0, 0.25, 0)), new THREE.Vector3(0, 1.6, 0), {
        color: 0xd8b4fe,
        maxLife: 0.9,
        startScale: 2.2,
        endScale: 2.8,
        additive: true,
        spin: 4.5,
      });
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12;
        this.spawn(
          i % 2 === 0 ? 'spark4' : 'trace1',
          toPos.clone().add(new THREE.Vector3(Math.cos(ang) * 1.1, 0.3, Math.sin(ang) * 1.1)),
          new THREE.Vector3(-Math.cos(ang) * 0.5, 3.0 + Math.random() * 1.2, -Math.sin(ang) * 0.5),
          {
            color: 0xe9d5ff,
            maxLife: 0.8,
            startScale: 0.55,
            endScale: 0.1,
            additive: true,
          },
        );
      }
    }
  }

  playDiceBounceDust(pos: THREE.Vector3): void {
    for (let i = 0; i < 4; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.spawn(
        i % 2 === 0 ? 'smoke4' : 'smoke7',
        pos.clone().add(new THREE.Vector3(0, 0.1, 0)),
        new THREE.Vector3(Math.cos(ang) * 1.1, 0.5 + Math.random() * 0.5, Math.sin(ang) * 1.1),
        { color: 0xe7f5dc, maxLife: 0.5, startScale: 0.45, endScale: 0.95 },
      );
    }
  }

  playDiceFourFlare(pos: THREE.Vector3): void {
    this.spawn('flare1', pos.clone().add(new THREE.Vector3(0, 0.65, 0)), new THREE.Vector3(0, 0.4, 0), {
      color: 0xffd54f,
      maxLife: 0.7,
      startScale: 1.5,
      endScale: 0.2,
      additive: true,
      spin: 2.5,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      this.spawn(
        'star4',
        pos.clone().add(new THREE.Vector3(0, 0.5, 0)),
        new THREE.Vector3(Math.cos(ang) * 1.8, 1.8 + Math.random(), Math.sin(ang) * 1.8),
        { color: 0xffe066, maxLife: 0.65, startScale: 0.48, endScale: 0.08, additive: true, gravity: 3.5 },
      );
    }
  }

  playThresholdShockwave(success: boolean, pos: THREE.Vector3): void {
    this.spawnRing(pos, success ? 0x4ade80 : 0x94a3b8, 0.5, success ? 4.4 : 2.6, 0.72);
    if (success) {
      this.spawn('light1', pos.clone().add(new THREE.Vector3(0, 0.8, 0)), new THREE.Vector3(0, 0.5, 0), {
        color: 0xfef08a,
        maxLife: 0.6,
        startScale: 2.6,
        endScale: 3.8,
        additive: true,
      });
    }
  }

  playCaptureLandingBurst(pos: THREE.Vector3, isLegendary: boolean, vp = 0): void {
    this.spawnRing(pos, isLegendary ? 0xfbbf24 : 0x34d399, 0.4, isLegendary ? 3.8 : 2.5, 0.75);
    const count = isLegendary ? 28 : 16;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const spd = (isLegendary ? 2.8 : 1.7) + Math.random() * 1.2;
      this.spawn(
        i % 3 === 0 ? 'heart' : isLegendary ? 'star7' : i % 2 === 0 ? 'star4' : 'star1',
        pos.clone().add(new THREE.Vector3(0, 0.5, 0)),
        new THREE.Vector3(Math.cos(ang) * spd, 2.2 + Math.random() * 1.8, Math.sin(ang) * spd),
        {
          color: i % 3 === 0 ? 0xffffff : isLegendary ? 0xffe066 : 0xbef264,
          maxLife: isLegendary ? 1.15 : 0.9,
          startScale: isLegendary ? 0.72 : 0.52,
          endScale: 0.1,
          gravity: 3.8,
          additive: i % 3 !== 0,
        },
      );
    }
    this.spawn('smoke4', pos.clone().add(new THREE.Vector3(0, 0.2, 0)), new THREE.Vector3(0, 0.4, 0), {
      color: 0xf1f5e8,
      maxLife: 0.55,
      startScale: 0.9,
      endScale: 1.8,
    });
    if (vp > 0) {
      this.spawnFloatingText(
        pos,
        `+${vp} VP!`,
        isLegendary ? '#fde047' : '#dcfce7',
        isLegendary ? '#854d0e' : '#166534',
      );
    }
  }

  playGearMountBurst(pos: THREE.Vector3, label = 'Trang Bị!'): void {
    this.spawnRing(new THREE.Vector3(pos.x, 0.18, pos.z), 0x38bdf8, 0.35, 2.3, 0.65);
    this.spawn('light1', pos.clone().add(new THREE.Vector3(0, 0.1, 0)), new THREE.Vector3(0, 0.4, 0), {
      color: 0xfef08a,
      maxLife: 0.65,
      startScale: 1.6,
      endScale: 2.5,
      additive: true,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10;
      this.spawn(
        i % 2 === 0 ? 'star4' : 'spark4',
        pos.clone(),
        new THREE.Vector3(Math.cos(ang) * 1.4, 1.4 + Math.random() * 0.9, Math.sin(ang) * 1.4),
        { color: i % 2 === 0 ? 0xfde047 : 0x7dd3fc, maxLife: 0.72, startScale: 0.48, endScale: 0.08, additive: true },
      );
    }
    this.spawnFloatingText(pos.clone().add(new THREE.Vector3(0, -0.5, 0)), label, '#e0f2fe', '#075985');
  }

  playGearActivateBurst(pos: THREE.Vector3, label = 'Kích Hoạt!'): void {
    this.spawnRing(new THREE.Vector3(pos.x, 0.18, pos.z), 0xfbbf24, 0.4, 2.8, 0.72);
    this.spawn('magic4', pos.clone(), new THREE.Vector3(0, 0.9, 0), {
      color: 0xfde047,
      maxLife: 0.85,
      startScale: 1.8,
      endScale: 2.8,
      additive: true,
      spin: 4.0,
    });
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12;
      this.spawn(
        i % 2 === 0 ? 'light3' : 'spark4',
        pos.clone(),
        new THREE.Vector3(Math.cos(ang) * 1.6, 2.2 + Math.random() * 1.0, Math.sin(ang) * 1.6),
        { color: 0xfef08a, maxLife: 0.8, startScale: 0.52, endScale: 0.08, additive: true },
      );
    }
    this.spawnFloatingText(pos.clone().add(new THREE.Vector3(0, -0.4, 0)), label, '#fef3c7', '#92400e');
  }

  playFailPoof(pos: THREE.Vector3): void {
    for (let i = 0; i < 9; i++) {
      const ang = (Math.PI * 2 * i) / 9;
      this.spawn(
        i % 2 === 0 ? 'smoke4' : 'smoke7',
        pos.clone().add(new THREE.Vector3(0, 0.6, 0)),
        new THREE.Vector3(Math.cos(ang) * 1.4, 1.0 + Math.random() * 0.9, Math.sin(ang) * 1.4),
        { color: 0xcbd5e1, maxLife: 0.75, startScale: 0.75, endScale: 1.5 },
      );
    }
    this.spawn('drops', pos.clone().add(new THREE.Vector3(0, 1.7, 0)), new THREE.Vector3(0, 1.1, 0), {
      maxLife: 1.1,
      startScale: 0.78,
      endScale: 0.55,
    });
  }

  playGearAura(pos: THREE.Vector3): void {
    this.spawnRing(pos, 0xfbbf24, 0.5, 2.7, 0.7);
    this.spawn('magic2', pos.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3(0, 0.4, 0), {
      color: 0xfde047,
      maxLife: 0.85,
      startScale: 2.0,
      endScale: 2.8,
      additive: true,
      spin: 3.5,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10;
      this.spawn(
        'light3',
        pos.clone().add(new THREE.Vector3(Math.cos(ang) * 0.9, 0.3, Math.sin(ang) * 0.9)),
        new THREE.Vector3(0, 2.4 + Math.random() * 0.8, 0),
        { color: 0xfff08a, maxLife: 0.75, startScale: 0.5, endScale: 0.08, additive: true },
      );
    }
  }

  playEventAtmosphere(effect: EventEffectId, durationMs = 2800): void {
    this.activeEvent = effect;
    this.activeEventRemaining = durationMs / 1000;
  }

  spawnFireworkBurst(pos: THREE.Vector3): void {
    const colors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xff924c, 0xc084fc];
    const baseColor = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 20; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 2.6 + Math.random() * 2.4;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 1.1,
        Math.sin(phi) * Math.sin(theta) * spd,
      );
      this.spawn(i % 2 === 0 ? 'star4' : 'fire1', pos, vel, {
        color: i % 3 === 0 ? 0xffffff : baseColor,
        maxLife: 1.0 + Math.random() * 0.4,
        startScale: 0.7,
        endScale: 0.1,
        gravity: 3.4,
        additive: true,
      });
    }
  }

  spawnMoodBubble(pos: THREE.Vector3, kind: 'heart' | 'happy' | 'star' | 'sleep'): void {
    const texKey: TexKey = kind === 'star' ? 'starEmote' : kind;
    this.spawn(texKey, pos.clone().add(new THREE.Vector3(0, 1.32, 0)), new THREE.Vector3(0, 0.55, 0), {
      maxLife: 1.35,
      startScale: 0.5,
      endScale: 0.38,
    });
  }

  update(dt: number, quality: 'high' | 'light'): void {
    // Ambient sunny pollen
    const pollenInterval = quality === 'high' ? 0.24 : 0.75;
    this.pollenTimer += dt;
    if (this.pollenTimer >= pollenInterval) {
      this.pollenTimer = 0;
      this.spawn(
        Math.random() < 0.5 ? 'spark1' : 'circle1',
        new THREE.Vector3((Math.random() - 0.5) * 18, 0.9 + Math.random() * 3.8, (Math.random() - 0.5) * 12),
        new THREE.Vector3(0.25 + Math.random() * 0.25, 0.12 + Math.random() * 0.15, (Math.random() - 0.5) * 0.2),
        { color: 0xfff8c9, maxLife: 2.8, startScale: 0.18, endScale: 0.05, additive: true },
      );
    }

    // Event atmosphere rain
    if (this.activeEvent && this.activeEventRemaining > 0) {
      this.activeEventRemaining -= dt;
      this.eventRainTimer += dt;
      const interval = quality === 'high' ? 0.06 : 0.12;
      if (this.eventRainTimer >= interval) {
        this.eventRainTimer = 0;
        const p = new THREE.Vector3((Math.random() - 0.5) * 16, 7.5, (Math.random() - 0.5) * 10);
        if (this.activeEvent === 'tropical_rain') {
          this.spawn('circle3', p, new THREE.Vector3(0.8, -8.5, 0), {
            color: 0x60a5fa, maxLife: 1.0, startScale: 0.35, endScale: 0.2,
          });
        } else if (this.activeEvent === 'golden_hour') {
          this.spawn('star4', p, new THREE.Vector3(0, -3.2, 0), {
            color: 0xfde047, maxLife: 1.5, startScale: 0.55, endScale: 0.2, additive: true,
          });
        } else if (this.activeEvent === 'renewal_festival') {
          this.spawn('twirl2', p, new THREE.Vector3(3.2, -2.5, 0.8), {
            color: 0x86efac, maxLife: 1.6, startScale: 0.58, endScale: 0.22,
          });
        } else {
          this.spawn('magic5', p, new THREE.Vector3(0, -3.0, 0), {
            color: 0xf9a8d4, maxLife: 1.5, startScale: 0.52, endScale: 0.2, additive: true,
          });
        }
      }
      if (this.activeEventRemaining <= 0) this.activeEvent = null;
    }

    // Update thrown 3D food arcs
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i];
      f.life += dt;
      const t = Math.min(1, f.life / f.duration);
      f.obj.position.lerpVectors(f.from, f.to, t);
      f.obj.position.y += Math.sin(t * Math.PI) * 2.4;
      f.obj.rotation.x += dt * 7;
      f.obj.rotation.z += dt * 5;
      if (t >= 1) {
        this.group.remove(f.obj);
        this.foods.splice(i, 1);
      }
    }

    // Update billboard sprites
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.sprite.position.copy(p.pos);
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.setScalar(scale);
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.rotation += p.spin * dt;
      mat.opacity = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
    }

    // Update shockwave rings
    for (const r of this.rings) {
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.life / r.maxLife;
      const ease = 1 - (1 - t) * (1 - t);
      r.mesh.scale.setScalar(r.startScale + (r.endScale - r.startScale) * ease);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
    }

    // Update floating text badges
    for (const f of this.texts) {
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.active = false;
        f.sprite.visible = false;
        continue;
      }
      const t = f.life / f.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 3);
      f.sprite.position.y = f.startY + easeOut * 1.45;
      const mat = f.sprite.material as THREE.SpriteMaterial;
      mat.opacity = t < 0.15 ? t / 0.15 : t > 0.72 ? (1 - t) / 0.28 : 1;
      const pop = t < 0.18 ? 0.65 + (t / 0.18) * 0.42 : 1.0;
      f.sprite.scale.set(2.35 * pop, 0.74 * pop, 1);
    }
  }

  dispose(): void {
    this.ringGeo.dispose();
    for (const t of this.texts) {
      t.texture.dispose();
      (t.sprite.material as THREE.SpriteMaterial).dispose();
    }
  }
}
