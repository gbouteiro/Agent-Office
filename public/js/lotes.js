// Lotes: funde numa só malha as peças paradas que têm o mesmo material. A sala e a cidade têm mais de mil malhas pequenas e
// o que custava era pedir à placa gráfica que as desenhasse uma a uma, duas vezes por imagem (cena e sombra).
// (Um BatchedMesh não chega: no Windows o browser desfaz-o outra vez em mil desenhos.)
// As malhas originais ficam na cena, onde as salas as animam e os cliques as encontram, mas noutra camada, que a câmara
// não vê. Em cada imagem compara-se: a que se mexer, aparecer, desaparecer ou mudar de aspeto sai do lote e passa a ser
// desenhada sozinha; se só mudar de cor ou de acabamento, pinta-se no lote. Quando para, pode voltar; à terceira vez fica de fora.
import * as THREE from 'three';
import { Sheet } from './folha.js';

export const BATCHED = 1; // camada das malhas originais que estão em lotes (os raios dos cliques têm de a incluir)
const MIN = 2, BIG = 5000, WAITING = 40, SETTLE = 1.5, REST = 5; // peças por lote; vértices a partir dos quais não compensa; peças novas a partir das quais se refaz; segundos sem novidades antes de refazer; segundos de castigo de quem se mexeu
const OFF_SHEET = 12, LOTS = 60; // letreiros fora da folha e número de lotes a partir dos quais compensa refazer tudo
const SPECK = 3; // píxeis: o que ficar mais pequeno do que isto no ecrã não se desenha
const MAPS = ['alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularMap'];
const TYPES = new Set(['MeshStandardMaterial', 'MeshBasicMaterial']);
const plain = THREE.Object3D.prototype.onBeforeRender;

// tudo o que distingue dois materiais, menos a cor, o brilho e o acabamento (esses vão nos vértices); null = não pode ir para um lote.
// Os vidros só entram se não taparem o que está atrás (depthWrite: false): entre eles a ordem não se nota.
function signature(m, sheet) {
  if (Array.isArray(m) || !TYPES.has(m.type) || (m.transparent && (m.depthWrite || m.map || m.blending !== THREE.NormalBlending)) || !m.visible || m.wireframe || m.polygonOffset || MAPS.some((k) => m[k])) return null;
  return [m.type, sheet ? 'folha' : m.map?.uuid, m.transparent, m.side, m.flatShading, m.fog, m.toneMapped, m.depthWrite, m.depthTest, m.alphaTest, m.opacity].join('|');
}
// verificação barata, feita em todas as imagens, do que costuma mudar num material já em lote
const snap = (m) => ({ map: m.map, color: m.color.clone(), emissive: m.emissive?.clone(), glow: m.emissiveIntensity, rough: m.roughness, metal: m.metalness, transparent: m.transparent, opacity: m.opacity, visible: m.visible });
const same = (m, s) => m.map === s.map && m.opacity === s.opacity && m.transparent === s.transparent && m.visible === s.visible;
const painted = (m, s) => m.color.equals(s.color) && m.emissiveIntensity === s.glow && m.roughness === s.rough && m.metalness === s.metal && (!s.emissive || s.emissive.equals(m.emissive));
// material de um lote: o do three, mas a ler o brilho, a rugosidade e o metal de cada vértice
function batchMaterial(from) {
  const mat = from.clone(); mat.color.set('#ffffff'); mat.vertexColors = true; if (!mat.isMeshStandardMaterial) return mat;
  mat.customProgramCacheKey = () => 'lote';
  mat.onBeforeCompile = (s) => {
    const swap = (src, a, b) => { if (!src.includes(a)) console.warn('lotes.js: o three mudou, falta ' + a); return src.replace(a, b); };
    s.vertexShader = swap('attribute vec2 finish; attribute vec3 glow; varying vec2 vFinish; varying vec3 vGlow;\n' + s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish; vGlow = glow;');
    let f = 'varying vec2 vFinish; varying vec3 vGlow;\n' + s.fragmentShader;
    f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;'); f = swap(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
    s.fragmentShader = swap(f, 'vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vGlow;');
  };
  return mat;
}
const P = new THREE.Vector3(), N = new THREE.Matrix3(), PAINT = [['color', 3], ['finish', 2], ['glow', 3]];

export class Batches {
  constructor(scene, roots, renderer) {
    this.sheet = new Sheet(renderer);
    this.scene = scene; this.roots = roots; this.group = new THREE.Group(); this.group.name = 'lotes'; scene.add(this.group);
    this.items = new Map(); this.materials = new Map(); this.pool = new Map(); // pool: materiais dos lotes; ficam de uma vez para a outra, senão a placa compilava tudo de novo
    this.live = new WeakSet(); this.moved = new WeakMap(); this.specks = new Set(); this.repaint = new Set(); this.t = this.serial = 0; this.frame = this.waiting = this.calm = this.seen = this.alone = this.clock = 0;
    scene.matrixWorldAutoUpdate = false; // as matrizes calculam-se uma vez por imagem, em tick, e não em cada render
  }
  eligible(o) {
    return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.renderOrder && !o.morphTargetInfluences && o.onBeforeRender === plain && !this.live.has(o) && !this.live.has(o.material) && !(this.moved.get(o)?.until > this.t) && o.geometry.drawRange.count === Infinity && o.geometry.attributes.position.count <= BIG;
  }
  // volta a desenhar a malha sozinha; `forever`: não a torna a pôr num lote
  release(o, it, forever) {
    const { batch, i0, ic, v0 } = it, index = batch.geometry.index; index.array.fill(v0, i0, i0 + ic); index.addUpdateRange(i0, ic); index.needsUpdate = true; // triângulos sem área: não se veem
    batch.userData.list = batch.userData.list.filter((x) => x !== o); batch.visible = batch.userData.list.length > 0;
    o.layers.set(0); this.items.delete(o); if (forever) this.live.add(o);
    else { const n = (this.moved.get(o)?.n || 0) + 1; if (n > 2) this.live.add(o); else this.moved.set(o, { n, until: this.t + REST * n }); }
  }
  paint(o, it) {
    const attr = it.batch.geometry.attributes.color, own = o.material.vertexColors && o.geometry.attributes.color, c = o.material.color, a = attr.array;
    for (let i = 0; i < it.vc; i++) { const k = (it.v0 + i) * 3; a[k] = c.r * (own ? own.getX(i) : 1); a[k + 1] = c.g * (own ? own.getY(i) : 1); a[k + 2] = c.b * (own ? own.getZ(i) : 1); }
    const { finish, glow } = it.batch.geometry.attributes, m = o.material; if (!finish) return; const e = m.emissive, n = m.emissiveIntensity;
    for (let i = it.v0; i < it.v0 + it.vc; i++) { finish.setXY(i, m.roughness, m.metalness); glow.setXYZ(i, e.r * n, e.g * n, e.b * n); }
  }
  sign(o) { return signature(o.material, !o.material.transparent && this.sheet.accepts(o)); }
  merge(key, list, extra) {
    let vn = 0, ix = 0; for (const { geometry: g } of list) { const n = g.attributes.position.count; vn += n; ix += g.index ? g.index.count : n; }
    const pos = new Float32Array(vn * 3), nor = new Float32Array(vn * 3), uv = new Float32Array(vn * 2), index = new Uint32Array(ix), geo = new THREE.BufferGeometry();
    for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', new Float32Array(vn * 3), 3], ...(list[0].material.isMeshStandardMaterial ? [['finish', new Float32Array(vn * 2), 2], ['glow', new Float32Array(vn * 3), 3]] : [])]) geo.setAttribute(name, new THREE.BufferAttribute(a, size)); geo.setIndex(new THREE.BufferAttribute(index, 1));
    let mat = this.pool.get(key); if (!mat) { mat = batchMaterial(list[0].material); this.pool.set(key, mat); }
    const sheet = key.includes('|folha|') ? this.sheet : null; if (sheet) mat.map = sheet.tex;
    const batch = new THREE.Mesh(geo, mat); batch.castShadow = list[0].castShadow; batch.receiveShadow = list[0].receiveShadow; batch.matrixAutoUpdate = false; batch.userData = { key: extra ? `${key}#${extra}` : key, list };
    let v0 = 0, i0 = 0;
    for (const o of list) {
      const g = o.geometry, { position: p, normal: n, uv: t } = g.attributes, vc = p.count, ic = g.index ? g.index.count : vc; N.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < vc; i++) {
        P.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(pos, (v0 + i) * 3); if (n) P.fromBufferAttribute(n, i).applyNormalMatrix(N).toArray(nor, (v0 + i) * 3);
        if (sheet) uv.set(sheet.uv(o.material.map, t.getX(i), t.getY(i)), (v0 + i) * 2);
        else if (t) { uv[(v0 + i) * 2] = t.getX(i); uv[(v0 + i) * 2 + 1] = t.getY(i); }
      }
      for (let i = 0; i < ic; i++) index[i0 + i] = v0 + (g.index ? g.index.getX(i) : i);
      const it = { batch, v0, vc, i0, ic, material: o.material, geometry: g, version: p.version, m: o.matrixWorld.clone(), frame: this.frame };
      this.items.set(o, it); this.paint(o, it); o.layers.set(BATCHED); v0 += vc; i0 += ic;
    }
    geo.computeBoundingSphere(); this.group.add(batch);
  }

  loose() { // peças soltas que podiam estar num lote
    const list = []; for (const root of this.roots) root.traverseVisible((o) => { if (!this.items.has(o) && this.eligible(o) && o.matrixWorld.determinant() >= 0) list.push(o); }); return list;
  }
  // primeiro toma nota de onde estão; da vez seguinte, as que se mexeram entretanto ficam sozinhas para sempre e as outras juntam-se
  look() {
    if (!this.places) { this.places = new Map(); for (const o of this.loose()) this.places.set(o, o.matrixWorld.clone()); this.calm = 0; return; }
    for (const [o, m] of this.places) if (!m.equals(o.matrixWorld)) this.live.add(o);
    let off = 0; for (const o of this.places.keys()) if (o.material.map && !this.sheet.at.has(o.material.map) && this.eligible(o) && this.sign(o)?.includes('|folha|')) off++; // letreiros novos, que a folha não tem
    off >= OFF_SHEET || this.group.children.length > LOTS ? this.rebuild() : this.append(); this.places = null;
  }
  // junta em lotes novos só as peças que apareceram; os outros não se mexem. Refazer tudo parava a imagem uns 200 ms
  append() {
    const groups = new Map();
    for (const o of this.loose()) {
      if (this.specks.has(o) || !this.places.has(o)) continue; const s = this.sign(o); if (s === null) continue;
      if (s.includes('|folha|') && !(this.sheet.at.has(o.material.map) && !this.sheet.at.get(o.material.map).gone)) continue; // a imagem não está na folha
      const key = `${s}|${o.castShadow}|${o.receiveShadow}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
    }
    for (const [key, list] of groups) if (list.length >= MIN) this.merge(key, list, ++this.serial);
    for (const b of [...this.group.children]) if (!b.userData.list.length) { this.group.remove(b); b.geometry.dispose(); }
    for (const o of this.items.keys()) if (!this.materials.has(o.material)) this.materials.set(o.material, snap(o.material));
    this.waiting = this.calm = this.seen = 0; this.alone = this.count();
  }

  // refaz os lotes; os que ficam com as mesmas peças não se mexem (um edifício novo na cidade não refaz o escritório)
  rebuild() {
    this.scene.updateMatrixWorld(); for (const o of this.specks) o.layers.set(0); this.specks.clear(); const groups = new Map(), old = new Map(this.group.children.map((b) => [b.userData.key, b]));
    for (const root of this.roots) root.traverseVisible((o) => {
      if (!this.eligible(o) || o.matrixWorld.determinant() < 0) return; const s = this.sign(o); if (s === null) return;
      const key = `${s}|${o.castShadow}|${o.receiveShadow}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
    });
    // a folha só leva o que vai mesmo para lotes; o que não couber fica sozinho
    const onSheet = [...groups].filter(([k, l]) => k.includes('|folha|') && l.length >= MIN), fresh = this.sheet.build(onSheet.flatMap(([, l]) => l.map((o) => o.material.map)));
    for (const [k, l] of onSheet) groups.set(k, l.filter((o) => this.sheet.at.has(o.material.map)));
    for (const [key, b] of old) {
      const list = groups.get(key), was = b.userData.list; if (list && !(fresh && key.includes('|folha|')) && list.length === was.length && list.every((o, i) => o === was[i])) { groups.delete(key); continue; }
      for (const o of was) { o.layers.set(0); this.items.delete(o); } this.group.remove(b); b.geometry.dispose();
    }
    for (const [key, list] of groups) if (list.length >= MIN) this.merge(key, list);
    this.materials = new Map([...this.items.keys()].map((o) => [o.material, snap(o.material)]));
    this.waiting = this.calm = this.seen = 0; this.alone = this.count();
  }

  // peça solta tão pequena no ecrã que não se vê: passa para a camada escondida até a câmara se aproximar
  speck(o) {
    if (!this.eye || o.isSkinnedMesh || o.isInstancedMesh) return false; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const was = this.specks.has(o); if (!was && o.layers.mask !== 1) return false;
    const c = P.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld), r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
    const tiny = r * this.px < SPECK * (was ? 1.2 : 1) * c.distanceTo(this.eye); if (tiny !== was) { o.layers.set(tiny ? BATCHED : 0); this.specks[tiny ? 'add' : 'delete'](o); }
    return tiny;
  }
  visit(o) {
    if (o.isMesh) {
      const it = this.items.get(o);
      if (it) {
        it.frame = this.frame;
        if (o.material !== it.material || o.geometry !== it.geometry || o.geometry.attributes.position.version !== it.version || this.live.has(o.material)) this.release(o, it, true);
        else if (!it.m.equals(o.matrixWorld)) this.release(o, it);
        else if (this.repaint.has(o.material)) { this.paint(o, it); for (const [k, n] of PAINT) { const a = it.batch.geometry.attributes[k]; if (a) { a.addUpdateRange(it.v0 * n, it.vc * n); a.needsUpdate = true; } } }
      } else if ((this.speck(o), this.counting) && this.eligible(o) && this.sign(o) !== null) this.waiting++;
    }
    for (const c of o.children) if (c.visible) this.visit(c);
  }
  // chama-se antes de desenhar, depois de tudo o que anima a cena
  tick(dt, camera) {
    if (camera) { this.eye = camera.getWorldPosition(this.eye || new THREE.Vector3()); this.px = innerHeight / Math.tan(camera.fov * Math.PI / 360); }
    this.scene.updateMatrixWorld(); this.t += dt; this.frame++; this.counting = (this.clock += dt) > .25; if (this.counting) this.clock = this.waiting = 0;
    for (const [m, s] of this.materials) if (!same(m, s)) { this.live.add(m); this.materials.delete(m); } else if (!painted(m, s)) { this.repaint.add(m); this.materials.set(m, snap(m)); }
    const busy = this.sheet.tick(); if (busy) for (const [o, it] of this.items) if (busy.has(o.material.map)) this.release(o, it);
    for (const r of this.roots) if (r.visible) this.visit(r); this.repaint.clear();
    for (const [o, it] of this.items) if (it.frame !== this.frame) this.release(o, it); // saiu da cena ou foi escondida
    // muita coisa nova (a sala foi reconstruída) e já parou de mudar: vai também para lotes
    this.calm += dt; if (!this.counting) return; if (Math.abs(this.waiting - this.seen) > 8) { this.seen = this.waiting; this.calm = 0; } // as luzinhas que piscam entram e saem da conta
    if (this.waiting - this.alone >= WAITING && this.calm > SETTLE) this.look();
  }
  // as que ficam de fora por não terem par: não contam como novas
  count() { let n = 0; for (const r of this.roots) r.traverseVisible((o) => { if (o.isMesh && !this.items.has(o) && this.eligible(o) && this.sign(o) !== null) n++; }); return n; }
}
