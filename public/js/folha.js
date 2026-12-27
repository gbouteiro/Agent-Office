// Folha: junta numa só textura as imagens dos letreiros, quadros e cartazes. Cada um tinha o seu material, e mudar de
// material dezenas de vezes por imagem era o que mais custava a desenhar na sala. (Usado pelos lotes.)
import * as THREE from 'three';

const WIDTH = 2048, PAD = 8, MAX_H = 4096, BUSY = 3, WINDOW = 8000, REST = 60000; // píxeis; quantas mudanças em WINDOW ms tornam uma imagem “animada”, e por quanto tempo fica de fora
const V = new THREE.Vector2(), inside = new WeakMap();

// as coordenadas da peça não podem sair da imagem dela
function fits(geo) {
  if (!inside.has(geo)) { const t = geo.attributes.uv; let ok = !!t; for (let i = 0; ok && i < t.count; i++) ok = Math.min(t.getX(i), t.getY(i)) > -.002 && Math.max(t.getX(i), t.getY(i)) < 1.002; inside.set(geo, ok); }
  return inside.get(geo);
}

export class Sheet {
  constructor(renderer) { this.renderer = renderer; this.at = new Map(); this.busy = new WeakMap(); this.tex = null; this.key = ''; }
  accepts(o) {
    const t = o.material.map; if (!t?.isCanvasTexture || t.userData.alone || !t.flipY || t.version === 0 || t.wrapS !== THREE.ClampToEdgeWrapping || t.wrapT !== THREE.ClampToEdgeWrapping || t.colorSpace !== THREE.SRGBColorSpace) return false;
    return t.repeat.x === 1 && t.repeat.y === 1 && !t.offset.x && !t.offset.y && !t.rotation && t.image.width <= 1280 && t.image.height <= 1024 && !(this.busy.get(t) > performance.now()) && fits(o.geometry);
  }
  // arruma as imagens em prateleiras; devolve true se a folha mudou (as peças têm de ser refeitas)
  build(textures) {
    const list = [...new Set(textures)].sort((a, b) => b.image.height - a.image.height || a.id - b.id), key = list.map((t) => t.id).join(); if (key === this.key) return false;
    this.key = key; this.at.clear(); this.tex?.dispose(); this.tex = null; if (!list.length) return true;
    let x = 0, y = 0, shelf = 0;
    for (const t of list) { const w = t.image.width + PAD * 2, h = t.image.height + PAD * 2; if (x + w > WIDTH) { x = 0; y += shelf; shelf = 0; } if (y + h > MAX_H) continue; this.at.set(t, { x: x + PAD, y: y + PAD, w: t.image.width, h: t.image.height, version: t.version, hits: [] }); x += w; shelf = Math.max(shelf, h); }
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = WIDTH; this.height = c.height = y + shelf;
    for (const [t, r] of this.at) { for (let k = PAD; k > 0; k -= 2) g.drawImage(t.image, r.x - k, r.y - k, r.w + k * 2, r.h + k * 2); g.clearRect(r.x, r.y, r.w, r.h); g.drawImage(t.image, r.x, r.y); } // margem com as cores da borda, para não se misturarem vizinhos ao longe
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; return true;
  }
  uv(tex, u, v) { const r = this.at.get(tex); return [(r.x + u * r.w) / WIDTH, 1 - (r.y + (1 - v) * r.h) / this.height]; }
  // copia para a folha as imagens que mudaram; devolve as que mudam vezes demais e têm de sair
  tick() {
    let out = null; const now = performance.now();
    for (const [t, r] of this.at) {
      if (t.version === r.version || r.gone) continue; r.version = t.version; r.hits = r.hits.filter((h) => now - h < WINDOW); r.hits.push(now);
      if (r.hits.length >= BUSY || t.image.width !== r.w || t.image.height !== r.h) { r.gone = true; this.busy.set(t, now + REST); (out ||= new Set()).add(t); } else { this.renderer.initTexture(t); this.renderer.copyTextureToTexture(t, this.tex, null, V.set(r.x, this.height - r.y - r.h)); } // initTexture: sem isto, uma imagem que nunca foi desenhada sozinha era copiada a preto
    }
    return out;
  }
}
