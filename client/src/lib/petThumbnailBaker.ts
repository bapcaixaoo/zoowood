import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const CACHE = new Map<string, string>();
const IN_FLIGHT = new Set<string>();
const QUEUE: string[] = [];
const LISTENERS = new Map<string, Set<(url: string) => void>>();

const SIZE = 224;
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let loader: GLTFLoader | null = null;
let processing = false;
let disposeTimer: number | null = null;

function ensureRenderer() {
  if (disposeTimer !== null) {
    window.clearTimeout(disposeTimer);
    disposeTimer = null;
  }
  if (renderer) return;

  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
  } catch {
    renderer = null;
    scene = null;
    camera = null;
    loader = null;
    return;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  // Warm sunlit 3-point lighting for crisp boardgame miniature feel
  const hemi = new THREE.HemisphereLight(0xfff9eb, 0xd8b88a, 1.35);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 1.65);
  key.position.set(4, 6, 5);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xffe4b5, 0.55);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  loader = new GLTFLoader();
}

function scheduleDispose() {
  if (disposeTimer !== null) window.clearTimeout(disposeTimer);
  // Shut down WebGL context 500ms after queue drains -> 0 active WebGL contexts during play!
  disposeTimer = window.setTimeout(() => {
    disposeTimer = null;
    if (QUEUE.length > 0 || processing) return;
    if (renderer) {
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch {
        // ignore
      }
      renderer = null;
      scene = null;
      camera = null;
      loader = null;
    }
  }, 500);
}

function notify(file: string, url: string) {
  const subs = LISTENERS.get(file);
  if (!subs) return;
  for (const cb of subs) cb(url);
}

async function processQueue() {
  if (processing) return;
  processing = true;

  while (QUEUE.length > 0) {
    const file = QUEUE.shift()!;
    if (CACHE.has(file)) {
      IN_FLIGHT.delete(file);
      notify(file, CACHE.get(file)!);
      continue;
    }

    ensureRenderer();
    if (!renderer || !scene || !camera || !loader) {
      IN_FLIGHT.delete(file);
      while (QUEUE.length > 0) {
        IN_FLIGHT.delete(QUEUE.shift()!);
      }
      processing = false;
      return;
    }

    try {
      const gltf = await loader.loadAsync(`/assets/pets/${file}`);
      const root = gltf.scene;

      // Optimized GLBs omit NORMAL to stay < 3MB; recompute crisp flat face normals here!
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) {
            mesh.geometry.computeVertexNormals();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat && 'roughness' in mat) {
              (mat as THREE.MeshStandardMaterial).roughness = 0.72;
              (mat as THREE.MeshStandardMaterial).metalness = 0.02;
            }
          }
        }
      });

      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);

      root.position.sub(center);
      // Expressive 3/4 miniature angle
      root.rotation.y = Math.PI * 0.18;

      const dist = (maxDim * 1.48) / Math.tan(THREE.MathUtils.degToRad(16));
      camera.position.set(0, maxDim * 0.34, dist * 0.72);
      camera.lookAt(0, maxDim * 0.04, 0);

      scene.add(root);
      renderer.clear();
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      scene.remove(root);

      // Free GPU memory immediately after baking this thumbnail
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m) {
              const std = m as THREE.MeshStandardMaterial;
              std.map?.dispose();
              m.dispose();
            }
          }
        }
      });

      CACHE.set(file, dataUrl);
      notify(file, dataUrl);
    } catch {
      // ignore failed model load so queue continues
    } finally {
      IN_FLIGHT.delete(file);
    }

    // Yield a frame so UI stays silky smooth on weak laptops
    await new Promise((r) => window.setTimeout(r, 12));
  }

  processing = false;
  scheduleDispose();
}

export function requestPetThumbnail(assetFile: string) {
  if (!assetFile || CACHE.has(assetFile) || IN_FLIGHT.has(assetFile)) return;
  IN_FLIGHT.add(assetFile);
  QUEUE.push(assetFile);
  void processQueue();
}

export function usePetThumbnail(assetFile?: string): string | null {
  const [url, setUrl] = useState<string | null>(() =>
    assetFile ? CACHE.get(assetFile) ?? null : null
  );

  useEffect(() => {
    if (!assetFile) {
      setUrl(null);
      return;
    }
    const existing = CACHE.get(assetFile);
    if (existing) {
      setUrl(existing);
      return;
    }
    let set = LISTENERS.get(assetFile);
    if (!set) {
      set = new Set();
      LISTENERS.set(assetFile, set);
    }
    const cb = (dataUrl: string) => setUrl(dataUrl);
    set.add(cb);
    requestPetThumbnail(assetFile);
    return () => {
      set?.delete(cb);
    };
  }, [assetFile]);

  return url;
}
