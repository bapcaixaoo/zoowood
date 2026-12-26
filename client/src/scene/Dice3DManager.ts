import * as THREE from 'three';
import type { KenneyFx3D } from './KenneyFx3D';

interface DieSlot {
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  value: number;
  active: boolean;
  rolling: boolean;
  rollTime: number;
  duration: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  bounced: boolean;
  highlight: boolean;
}

// Dice BoxGeometry material order: +X, -X, +Y (TOP), -Y, +Z, -Z
function faceUpQuaternion(val: number): THREE.Quaternion {
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0);
  // Our face mapping per die:
  // idx 0 (+X): 2, idx 1 (-X): 3, idx 2 (+Y): 1, idx 3 (-Y): 4, idx 4 (+Z): 2, idx 5 (-Z): 3
  if (val === 1) e.set(0, 0, 0);
  else if (val === 4) e.set(Math.PI, 0, 0);
  else if (val === 2) e.set(0, 0, Math.PI / 2); // +X -> +Y
  else if (val === 3) e.set(0, 0, -Math.PI / 2); // -X -> +Y
  q.setFromEuler(e);
  return q;
}

function makeDieMaterialSet(isRed: boolean): THREE.MeshStandardMaterial[] {
  const prefix = isRed ? 'dieRed_border' : 'dieWhite_border';
  const loader = new THREE.TextureLoader();
  const faceValues = [2, 3, 1, 4, 2, 3]; // +X, -X, +Y, -Y, +Z, -Z
  return faceValues.map((val) => {
    const tex = loader.load(`/assets/board/${prefix}${val}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.05,
    });
  });
}

export class Dice3DManager {
  readonly group = new THREE.Group();
  private dice: DieSlot[] = [];
  private whiteMats: THREE.MeshStandardMaterial[];
  private redMats: THREE.MeshStandardMaterial[];
  private geo = new THREE.BoxGeometry(0.76, 0.76, 0.76);
  private shadowGeo = new THREE.CircleGeometry(0.46, 16);
  private shadowMat = new THREE.MeshBasicMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  private fx: KenneyFx3D;
  private hideTimer: number | null = null;

  constructor(fx: KenneyFx3D) {
    this.fx = fx;
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.whiteMats = makeDieMaterialSet(false);
    this.redMats = makeDieMaterialSet(true);

    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(this.geo, this.whiteMats);
      mesh.visible = false;
      const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      shadow.position.y = 0.05;
      shadow.visible = false;
      this.group.add(mesh, shadow);
      this.dice.push({
        mesh,
        shadow,
        value: 1,
        active: false,
        rolling: false,
        rollTime: 0,
        duration: 0.85,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        targetQuat: new THREE.Quaternion(),
        bounced: false,
        highlight: false,
      });
    }
  }

  private getSlotPos(index: number, total: number): THREE.Vector3 {
    const spacing = 1.05;
    const cols = Math.min(total, 3);
    const rows = Math.ceil(total / 3);
    const r = Math.floor(index / 3);
    const c = index % 3;
    const itemsInRow = r === rows - 1 ? total - r * 3 : cols;
    const x = (c - (itemsInRow - 1) * 0.5) * spacing;
    const z = 1.55 + (r - (rows - 1) * 0.5) * spacing;
    return new THREE.Vector3(x, 0.44, z);
  }

  roll(values: number[], rerolledIndices?: number[], redFromBonus = false): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    const total = Math.min(6, values.length);
    for (let i = 0; i < 6; i++) {
      const d = this.dice[i];
      if (i >= total) {
        d.active = false;
        d.mesh.visible = false;
        d.shadow.visible = false;
        continue;
      }

      const shouldRoll = !rerolledIndices || rerolledIndices.includes(i);
      const isRed = redFromBonus && i === total - 1;
      d.value = values[i];
      d.mesh.material = isRed ? this.redMats : this.whiteMats;
      d.active = true;
      d.endPos.copy(this.getSlotPos(i, total));
      d.targetQuat.copy(faceUpQuaternion(values[i]));

      if (shouldRoll) {
        d.rolling = true;
        d.rollTime = 0;
        d.duration = 0.72 + i * 0.06;
        d.bounced = false;
        d.startPos.set(d.endPos.x + (Math.random() - 0.5) * 1.4, 3.6 + i * 0.25, d.endPos.z - 1.2);
        d.mesh.position.copy(d.startPos);
      } else {
        d.rolling = false;
        d.mesh.position.copy(d.endPos);
        d.mesh.quaternion.copy(d.targetQuat);
      }

      d.shadow.position.set(d.endPos.x, 0.05, d.endPos.z);
      d.mesh.visible = true;
      d.shadow.visible = true;
    }
  }

  hideSoon(delayMs = 2400): void {
    if (this.hideTimer !== null) window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.hideAll(), delayMs);
  }

  hideAll(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    for (const d of this.dice) {
      d.active = false;
      d.rolling = false;
      d.mesh.visible = false;
      d.shadow.visible = false;
    }
  }

  update(dt: number): void {
    for (const d of this.dice) {
      if (!d.active || !d.rolling) continue;
      d.rollTime += dt;
      const t = Math.min(1, d.rollTime / d.duration);

      // Parabolic bounce settling on ground
      const bounce =
        t < 0.65
          ? 1 - Math.pow(t / 0.65, 2)
          : Math.abs(Math.sin(((t - 0.65) / 0.35) * Math.PI)) * 0.38 * (1 - t);

      d.mesh.position.x = THREE.MathUtils.lerp(d.startPos.x, d.endPos.x, t);
      d.mesh.position.z = THREE.MathUtils.lerp(d.startPos.z, d.endPos.z, t);
      d.mesh.position.y = d.endPos.y + bounce * 3.1;

      d.shadow.position.set(d.mesh.position.x, 0.05, d.mesh.position.z);
      const sScale = Math.max(0.45, 1 - bounce * 0.45);
      d.shadow.scale.setScalar(sScale);

      if (t >= 0.65 && !d.bounced) {
        d.bounced = true;
        this.fx.playDiceBounceDust(new THREE.Vector3(d.endPos.x, 0.1, d.endPos.z));
      }

      if (t < 0.86) {
        d.mesh.rotation.x += dt * 13;
        d.mesh.rotation.y += dt * 10;
        d.mesh.rotation.z += dt * 8;
      } else {
        d.mesh.quaternion.slerp(d.targetQuat, Math.min(1, dt * 18));
      }

      if (t >= 1) {
        d.rolling = false;
        d.mesh.position.copy(d.endPos);
        d.mesh.quaternion.copy(d.targetQuat);
        d.shadow.scale.setScalar(1);
        if (d.value === 4) {
          this.fx.playDiceFourFlare(d.endPos);
        }
      }
    }
  }

  dispose(): void {
    this.hideAll();
    this.geo.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    for (const m of [...this.whiteMats, ...this.redMats]) {
      m.map?.dispose();
      m.dispose();
    }
  }
}
