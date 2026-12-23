// Carregamento e cache dos modelos low-poly (Kenney, CC0)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

export function loadGLTF(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
  return cache.get(url);
}

// Escala comum do Furniture Kit da Kenney (1 unidade ≈ 0,5 m → secretária ≈ 0,77 m de altura)
export const FURNITURE_SCALE = 2;

const FURNITURE = [
  'desk', 'chairDesk', 'computerScreen', 'computerKeyboard', 'pottedPlant', 'plantSmall1', 'plantSmall2',
  'kitchenCoffeeMachine', 'kitchenCabinet', 'kitchenFridgeBuiltIn', 'bookcaseOpen', 'bookcaseClosedWide',
  'loungeSofa', 'loungeChairRelax', 'tableCoffee', 'rugRectangle', 'rugRound', 'lampRoundFloor',
  'books', 'speaker', 'radio', 'tableRound', 'televisionModern', 'lampSquareTable',
];

const furniture = {};
export async function preloadFurniture(onProgress) {
  let n = 0;
  await Promise.all(FURNITURE.map(async (name) => {
    const g = await loadGLTF(`/models/furniture/${name}.glb`);
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material.name === 'plant') o.material.color.set('#5f9f55'); } });
    furniture[name] = g.scene;
    onProgress?.(++n / FURNITURE.length);
  }));
}

// Muda as cores de uma peça pelo nome do material do modelo (carpet, wood, metal, plant…), sem mexer nas outras cópias
const painted = new Map();
export function recolor(g, colors) {
  g.traverse((o) => {
    if (!o.isMesh || !(o.material.name in colors)) return; const key = o.material.uuid + colors[o.material.name];
    if (!painted.has(key)) { const m = o.material.clone(); m.color.set(colors[o.material.name]); painted.set(key, m); } o.material = painted.get(key);
  });
  return g;
}

// Devolve uma cópia centrada em x/z (origem no centro da base) e já escalada
export function piece(name, { scale = FURNITURE_SCALE } = {}) {
  const src = furniture[name];
  if (!src) throw new Error('modelo em falta: ' + name);
  const inner = src.clone(true);
  const box = new THREE.Box3().setFromObject(inner);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -box.min.y, -c.z);
  const g = new THREE.Group();
  g.add(inner);
  g.scale.setScalar(scale);
  g.userData.size = box.getSize(new THREE.Vector3()).multiplyScalar(scale);
  g.name = name;
  return g;
}
