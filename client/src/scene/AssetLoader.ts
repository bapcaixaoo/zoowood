import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

class AssetLoaderService {
  private gltfLoader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private gltfCache = new Map<string, Promise<GLTF>>();
  private texCache = new Map<string, Promise<THREE.Texture>>();
  private thumbCache = new Map<string, string>();
  private thumbTarget: THREE.WebGLRenderTarget | null = null;
  private thumbCanvas: HTMLCanvasElement | null = null;
  private thumbScene: THREE.Scene | null = null;
  private thumbCam: THREE.PerspectiveCamera | null = null;

  loadGLTF(url: string): Promise<GLTF> {
    let p = this.gltfCache.get(url);
    if (!p) {
      p = new Promise<GLTF>((resolve, reject) => {
        this.gltfLoader.load(
          url,
          (gltf) => {
            gltf.scene.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const m = obj as THREE.Mesh;
                m.castShadow = false;
                m.receiveShadow = false;
              }
            });
            resolve(gltf);
          },
          undefined,
          reject,
        );
      });
      this.gltfCache.set(url, p);
    }
    return p;
  }

  loadTexture(url: string): Promise<THREE.Texture> {
    let p = this.texCache.get(url);
    if (!p) {
      p = new Promise<THREE.Texture>((resolve, reject) => {
        this.texLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            resolve(tex);
          },
          undefined,
          reject,
        );
      });
      this.texCache.set(url, p);
    }
    return p;
  }

  /**
   * Renders a crisp 128x128 portrait thumbnail on the MAIN WebGLRenderer
   * using a single reused WebGLRenderTarget (zero extra WebGL contexts).
   */
  async bakeThumbnail(
    renderer: THREE.WebGLRenderer,
    modelUrl: string,
    kind: 'pet' | 'avatar',
  ): Promise<string> {
    const cached = this.thumbCache.get(modelUrl);
    if (cached) return cached;

    const gltf = await this.loadGLTF(modelUrl);
    const size = 128;

    if (!this.thumbTarget) {
      this.thumbTarget = new THREE.WebGLRenderTarget(size, size, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      });
      this.thumbCanvas = document.createElement('canvas');
      this.thumbCanvas.width = size;
      this.thumbCanvas.height = size;
      this.thumbScene = new THREE.Scene();
      const hemi = new THREE.HemisphereLight(0xffffff, 0xfff3d1, 2.2);
      const dir = new THREE.DirectionalLight(0xfff9e6, 2.0);
      dir.position.set(2.5, 4, 3);
      this.thumbScene.add(hemi, dir);
      this.thumbCam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    }

    const scene = this.thumbScene!;
    const cam = this.thumbCam!;
    const clone = gltf.scene.clone(true);

    // Center & normalize scale
    const box = new THREE.Box3().setFromObject(clone);
    const center = new THREE.Vector3();
    const dim = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(dim);
    const maxDim = Math.max(dim.x, dim.y, dim.z, 0.001);
    const scale = (kind === 'avatar' ? 1.55 : 1.45) / maxDim;
    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    clone.rotation.y = kind === 'avatar' ? 0.32 : 0.52;

    if (kind === 'avatar') {
      cam.position.set(0, 0.25, 3.2);
      cam.lookAt(0, 0.12, 0);
    } else {
      cam.position.set(0, 0.45, 3.15);
      cam.lookAt(0, 0, 0);
    }

    scene.add(clone);
    const prevTarget = renderer.getRenderTarget();
    const prevAlpha = renderer.getClearAlpha();
    const prevColor = renderer.getClearColor(new THREE.Color());

    renderer.setRenderTarget(this.thumbTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);

    const pixels = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(this.thumbTarget, 0, 0, size, size, pixels);

    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevColor, prevAlpha);
    scene.remove(clone);

    const ctx = this.thumbCanvas!.getContext('2d')!;
    const imgData = ctx.createImageData(size, size);
    // Flip Y from WebGL bottom-left origin
    for (let y = 0; y < size; y++) {
      const srcRow = (size - 1 - y) * size * 4;
      const dstRow = y * size * 4;
      imgData.data.set(pixels.subarray(srcRow, srcRow + size * 4), dstRow);
    }
    ctx.putImageData(imgData, 0, 0);

    const dataUrl = this.thumbCanvas!.toDataURL('image/png');
    this.thumbCache.set(modelUrl, dataUrl);
    return dataUrl;
  }

  dispose(): void {
    this.thumbTarget?.dispose();
    this.thumbTarget = null;
  }
}

export const assetLoader = new AssetLoaderService();
