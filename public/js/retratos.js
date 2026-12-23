// Retratos das personagens para o separador Personalizar: cada modelo é fotografado uma vez, da cintura para cima.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadGLTF } from './assets.js';

const SIZE = 144;
export function createPortraits(renderer) {
  const done = new Map();
  const shoot = async (model) => {
    const m = clone((await loadGLTF(`/models/characters/${model}.glb`)).scene), scene = new THREE.Scene(); scene.add(m);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b8c6de', 2.4)); const sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(1, 2, 3); scene.add(sun);
    m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), h = b.max.y - b.min.y, r = h * (model === 'base_human' ? .13 : .29), cam = new THREE.OrthographicCamera(-r, r, r, -r, .01, h * 20), y = b.max.y - r * .94, x = (b.min.x + b.max.x) / 2;
    cam.position.set(x + h * .8, y + h * .3, b.max.z + h * 3); cam.lookAt(x, y, (b.min.z + b.max.z) / 2);
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(SIZE * SIZE * 4);
    renderer.setRenderTarget(target); const a = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
    renderer.setClearAlpha(a); renderer.setRenderTarget(null); target.dispose();
    const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'), img = g.createImageData(SIZE, SIZE);
    for (let row = 0; row < SIZE; row++) img.data.set(px.subarray((SIZE - 1 - row) * SIZE * 4, (SIZE - row) * SIZE * 4), row * SIZE * 4); // o WebGL lê de baixo para cima
    g.putImageData(img, 0, 0); return c.toDataURL();
  };
  // põe a fotografia em cada botão [data-m]; sem ela, fica a etiqueta de texto
  return (root) => root.querySelectorAll('[data-m]').forEach(async (el) => {
    const id = el.dataset.m; if (!done.has(id)) done.set(id, shoot(id));
    try { const url = await done.get(id); el.innerHTML = `<img src="${url}" alt="" />`; } catch { done.delete(id); }
  });
}
