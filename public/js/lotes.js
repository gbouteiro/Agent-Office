// Lotes: desenha de uma só vez as peças que têm o mesmo material. A sala e a cidade têm mais de mil malhas pequenas e
// o que custava era pedir à placa gráfica que as desenhasse uma a uma, duas vezes por imagem (cena e sombra).
// As malhas originais ficam na cena, onde as salas as animam e os cliques as encontram, mas noutra camada, que a câmara
// não vê; em cada imagem copia-se para o lote o que mudou (posição, cor, visível). Se o material deixar de servir para
// o lote (ecrã trocado, brilho a pulsar), a malha volta a ser desenhada sozinha.
import * as THREE from 'three';

export const BATCHED = 1; // camada das malhas originais que estão em lotes (os raios dos cliques têm de a incluir)
const MIN = 2, WAITING = 60, SETTLE = 1.5; // peças por lote; peças novas a partir das quais se refaz; segundos sem novidades antes de refazer
const MAPS = ['alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularMap'];
const TYPES = new Set(['MeshStandardMaterial', 'MeshBasicMaterial']);
const plain = THREE.Object3D.prototype.onBeforeRender;

// tudo o que distingue dois materiais, menos a cor (essa vai por peça); null = não pode ir para um lote
function signature(m) {
  if (Array.isArray(m) || !TYPES.has(m.type) || m.transparent || !m.visible || m.wireframe || m.polygonOffset || MAPS.some((k) => m[k])) return null;
  return [m.type, m.map?.uuid, m.roughness, m.metalness, m.emissive?.getHex(), m.emissiveIntensity, m.side, m.vertexColors, m.flatShading, m.fog, m.toneMapped, m.depthWrite, m.depthTest, m.alphaTest, m.opacity].join('|');
}
// verificação barata, feita em todas as imagens, do que costuma mudar num material já em lote
const snap = (m) => ({ map: m.map, emissive: m.emissive?.clone(), glow: m.emissiveIntensity, rough: m.roughness, metal: m.metalness, transparent: m.transparent, opacity: m.opacity, visible: m.visible });
const same = (m, s) => m.map === s.map && m.emissiveIntensity === s.glow && m.opacity === s.opacity && m.transparent === s.transparent && m.visible === s.visible && m.roughness === s.rough && m.metalness === s.metal && (!s.emissive || s.emissive.equals(m.emissive));
// os mesmos atributos em todas as geometrias do lote, sem compressão
function normalize(geo, colors) {
  const g = new THREE.BufferGeometry(), n = geo.attributes.position.count;
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ...(colors ? [['color', 3]] : [])]) {
    const src = geo.attributes[name]; if (src?.array instanceof Float32Array && src.itemSize === size && !src.isInterleavedBufferAttribute) { g.setAttribute(name, src); continue; }
    const a = new Float32Array(n * size); if (src) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = src.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  g.setIndex(geo.index || new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1)); return g;
}

export class Batches {
  constructor(scene, roots) {
    this.scene = scene; this.roots = roots; this.group = new THREE.Group(); this.group.name = 'lotes'; scene.add(this.group);
    this.items = new Map(); this.materials = new Map(); this.pool = new Map(); // pool: materiais dos lotes; ficam de uma vez para a outra, senão a placa compilava tudo de novo
    this.live = new WeakSet(); this.frame = 0; this.waiting = 0; this.calm = 0; this.seen = 0; this.alone = 0; this.clock = 0;
    scene.matrixWorldAutoUpdate = false; // as matrizes calculam-se uma vez por imagem, em tick, e não em cada render
  }
  eligible(o) {
    return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !o.renderOrder && !o.morphTargetInfluences && o.onBeforeRender === plain && !this.live.has(o) && !this.live.has(o.material) && o.geometry.drawRange.count === Infinity;
  }
  // volta a desenhar a malha sozinha; `forever`: não a torna a pôr num lote
  release(o, it, forever) { o.layers.set(0); it.batch.setVisibleAt(it.id, false); this.items.delete(o); if (forever) this.live.add(o); }

  // refaz os lotes; os que ficam com as mesmas peças não se mexem (um edifício novo na cidade não refaz o escritório)
  rebuild() {
    this.scene.updateMatrixWorld(); const groups = new Map(), old = new Map(this.group.children.map((b) => [b.userData.key, b]));
    for (const root of this.roots) root.traverse((o) => {
      if (!this.eligible(o) || o.matrixWorld.determinant() < 0) return; const s = signature(o.material); if (s === null) return;
      const key = `${s}|${o.castShadow}|${o.receiveShadow}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
    });
    for (const [key, b] of old) {
      const list = groups.get(key), was = b.userData.list; if (list && list.length === was.length && list.every((o, i) => o === was[i] && this.items.get(o)?.batch === b)) { groups.delete(key); continue; }
      for (const o of was) if (this.items.get(o)?.batch === b) { o.layers.set(0); this.items.delete(o); } this.group.remove(b); b.dispose();
    }
    for (const [key, list] of groups) {
      if (list.length < MIN) continue;
      const src = list[0].material, geos = new Map(); let verts = 0, idx = 0;
      for (const { geometry: g } of list) if (!geos.has(g)) { geos.set(g, null); verts += g.attributes.position.count; idx += g.index ? g.index.count : g.attributes.position.count; }
      let mat = this.pool.get(key); if (!mat) { mat = src.clone(); mat.color.set('#ffffff'); this.pool.set(key, mat); }
      const batch = new THREE.BatchedMesh(list.length, verts, idx, mat); batch.sortObjects = batch.perObjectFrustumCulled = batch.frustumCulled = false; /* escolher peça a peça obrigava a reenviar a lista em cada imagem */ batch.castShadow = list[0].castShadow; batch.receiveShadow = list[0].receiveShadow;
      for (const g of geos.keys()) { const n = normalize(g, src.vertexColors); geos.set(g, batch.addGeometry(n)); }
      for (const o of list) {
        const id = batch.addInstance(geos.get(o.geometry)); batch.setMatrixAt(id, o.matrixWorld); batch.setColorAt(id, o.material.color); o.layers.set(BATCHED);
        this.items.set(o, { batch, id, material: o.material, geometry: o.geometry, version: o.geometry.attributes.position.version, m: o.matrixWorld.clone(), color: o.material.color.clone(), visible: true, frame: this.frame });
      }
      batch.userData = { key, list }; this.group.add(batch);
    }
    this.materials = new Map([...this.items.keys()].map((o) => [o.material, this.materials.get(o.material) || snap(o.material)]));
    this.waiting = this.calm = this.seen = 0; this.alone = this.count();
  }

  visit(o, visible) {
    visible = visible && o.visible;
    if (o.isMesh) {
      const it = this.items.get(o);
      if (it) {
        it.frame = this.frame;
        if (o.material !== it.material || o.geometry !== it.geometry || o.geometry.attributes.position.version !== it.version || this.live.has(o.material)) this.release(o, it, true);
        else {
          if (visible !== it.visible) it.batch.setVisibleAt(it.id, it.visible = visible);
          if (visible) {
            if (!it.m.equals(o.matrixWorld)) it.batch.setMatrixAt(it.id, it.m.copy(o.matrixWorld));
            if (!it.color.equals(o.material.color)) it.batch.setColorAt(it.id, it.color.copy(o.material.color));
          }
        }
      } else if (this.counting && visible && this.eligible(o) && signature(o.material) !== null) this.waiting++;
    }
    for (const c of o.children) this.visit(c, visible);
  }
  // chama-se antes de desenhar, depois de tudo o que anima a cena
  tick(dt) {
    this.scene.updateMatrixWorld(); this.frame++; this.counting = (this.clock += dt) > .25; if (this.counting) this.clock = this.waiting = 0;
    for (const [m, s] of this.materials) if (!same(m, s)) { this.live.add(m); this.materials.delete(m); }
    for (const r of this.roots) this.visit(r, true);
    for (const [o, it] of this.items) if (it.frame !== this.frame) this.release(o, it); // saiu da cena
    // refaz os lotes quando há muita coisa nova (a sala foi reconstruída) e já parou de mudar
    this.calm += dt; if (!this.counting) return; if (this.waiting !== this.seen) { this.seen = this.waiting; this.calm = 0; }
    if (this.waiting - this.alone >= WAITING && this.calm > SETTLE) this.rebuild();
  }
  // as que ficam de fora por não terem par: não contam como novas
  count() { let n = 0; for (const r of this.roots) r.traverseVisible((o) => { if (o.isMesh && !this.items.has(o) && this.eligible(o) && signature(o.material) !== null) n++; }); return n; }
}
