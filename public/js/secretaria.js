// A secretária de cada trabalhador: tampo de carvalho com pernas de aço, bloco de gavetas, computador, monitor, teclado, rato,
// cadeira de escritório e um objeto que muda de lugar para lugar.
// Cada secretária são poucas malhas (madeira, mate, acetinado e pormenores), com a cor nos vértices e a geometria partilhada por todas:
// assim entram inteiras nos lotes (lotes.js) e mais uma secretária quase não custa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const DESK = { w: 1.56, d: .8, top: .77 };
export const SCREEN = { w: .96, h: .54, y: 1.225, z: -.2 }; // painel do monitor (16:9)
const STEEL = '#59616d', DARK = '#33383f', PALE = '#e4e7ea', SILVER = '#b9bfc6', FABRIC = '#3f69b8', SHELL = '#3d4550';

// ---- peças: geometrias com cor nos vértices, sempre com índice, para se poderem juntar
const color = new THREE.Color();
function paint(geo, c) {
  const g = geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]); color.set(c);
  const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) color.toArray(a, i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const at = (g, x, y, z) => g.translate(x, y, z);
const box = (w, h, d, c, x, y, z) => at(paint(new THREE.BoxGeometry(w, h, d), c), x, y, z);
const cyl = (r0, r1, h, c, x, y, z, n = 14) => at(paint(new THREE.CylinderGeometry(r0, r1, h, n), c), x, y, z);
// caixa sem a face de baixo, para o que está pousado
const lid = (...a) => { const g = box(...a), i = [...g.index.array]; i.splice(18, 6); g.setIndex(i); return g; };
// placa de cantos redondos e aresta quebrada, deitada (altura em y); `stand`: de pé, virada para z
function plate(w, h, d, r, c, x, y, z, { bevel = .006, stand = false, seg = 3 } = {}) {
  const W = w / 2 - bevel, D = d / 2 - bevel, s = new THREE.Shape(), R = Math.min(r, W, D);
  s.moveTo(-W + R, -D); s.lineTo(W - R, -D); s.quadraticCurveTo(W, -D, W, -D + R); s.lineTo(W, D - R); s.quadraticCurveTo(W, D, W - R, D);
  s.lineTo(-W + R, D); s.quadraticCurveTo(-W, D, -W, D - R); s.lineTo(-W, -D + R); s.quadraticCurveTo(-W, -D, -W + R, -D);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, h - bevel * 2), bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: seg }); g.translate(0, 0, -h / 2 + bevel);
  if (!stand) g.rotateX(-Math.PI / 2); return at(paint(g, c), x, y, z);
}
// tubo entre dois pontos
function rod(a, b, r, c, n = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.add(B).multiplyScalar(.5); return at(paint(g, c), m.x, m.y, m.z);
}

// ---- materiais, iguais para todas
let mats = null;
function materials() {
  if (mats) return mats;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); // veio sempre igual
  const tones = ['#cda471', '#c89d69', '#d2aa78', '#c69a66'];
  for (let i = 0; i < 4; i++) {
    const y0 = i * 128; g.fillStyle = tones[i]; g.fillRect(0, y0, 1024, 128); g.save(); g.beginPath(); g.rect(0, y0, 1024, 128); g.clip();
    const knot = rnd() * 1024, ky = y0 + 30 + rnd() * 70;
    for (let k = 0; k < 46; k++) {
      const y = y0 + k * 2.9 + rnd() * 2; g.strokeStyle = `rgba(${rnd() < .7 ? '112,72,34' : '240,212,170'},${.08 + rnd() * .2})`; g.lineWidth = .6 + rnd() * 1.6; g.beginPath();
      const f = .004 + rnd() * .003, p = rnd() * 6; for (let x = 0; x <= 1024; x += 16) { const near = Math.exp(-(((x - knot) / 90) ** 2)), yy = y + Math.sin(x * f + p) * 3 + near * Math.sign(y - ky) * 11 * Math.exp(-(((y - ky) / 34) ** 2)); x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
    }
    g.restore(); g.fillStyle = 'rgba(80,48,20,.35)'; g.fillRect(0, y0, 1024, 1.5);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const M = (o) => new THREE.MeshStandardMaterial(o);
  return (mats = {
    wood: M({ map, roughness: .55 }), matte: M({ vertexColors: true, roughness: .82 }), satin: M({ vertexColors: true, roughness: .34, metalness: .35 }), small: M({ vertexColors: true, roughness: .7 }),
    glow: M({ color: '#fff3d6', emissive: '#ffd98a', emissiveIntensity: .9 }),
  });
}
// veio ao longo de x, à escala do tampo
function grain(g) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / DESK.w + .5, (p.getZ(i) + p.getY(i)) / DESK.d + .5); g.deleteAttribute('color'); return g; }

// ---- desenho
function deskParts() {
  const { w, d, top } = DESK, x = w / 2, wood = [], matte = [], satin = [], small = []; // small: pormenores sem sombra própria
  wood.push(grain(plate(w, .036, d, .03, PALE, 0, top - .018, 0)));
  // pernas em aço, com travessa atrás e pés de borracha
  for (const s of [-1, 1]) {
    const px = s * (x - .09);
    satin.push(box(.05, .03, d - .1, STEEL, px, top - .051, 0), box(.05, .03, d - .1, STEEL, px, .025, 0));
    for (const z of [-1, 1]) satin.push(box(.05, top - .08, .045, STEEL, px, top / 2 - .02, z * (d / 2 - .073)), cyl(.018, .02, .012, DARK, px, .006, z * (d / 2 - .1), 10));
  }
  satin.push(box(w - .2, .05, .025, STEEL, 0, top - .07, -d / 2 + .09));
  matte.push(box(w - .24, .24, .014, PALE, 0, top - .2, -d / 2 + .075)); // painel atrás dos joelhos
  // bloco de três gavetas, com puxador e fechadura
  const bx = -x + .33; matte.push(plate(.36, .54, .54, .015, PALE, bx, .32, -.05));
  for (const [y, h] of [[.505, .13], [.36, .13], [.175, .21]]) { small.push(box(.335, h, .012, '#f2f4f5', bx, y, .225), box(.13, .012, .018, SILVER, bx, y + h / 2 - .03, .238)); }
  small.push(cyl(.008, .008, .01, SILVER, bx + .13, .54, .234, 8));
  for (const s of [-1, 1]) for (const z of [-.25, .15]) matte.push(cyl(.02, .02, .045, DARK, bx + s * .13, .023, z, 8));
  // computador debaixo do tampo
  const cx = x - .28; matte.push(plate(.19, .42, .42, .012, DARK, cx, .245, -.08));
  small.push(box(.165, .36, .008, '#30363f', cx, .25, .134), box(.004, .3, .004, '#7fb2ff', cx - .06, .25, .139), cyl(.009, .009, .006, SILVER, cx + .05, .405, .139, 10));
  // cabos por trás, do monitor à calha e da calha ao computador
  small.push(rod([.04, top, -.33], [.1, top - .1, -.36], .008, DARK, 6), rod([.1, top - .1, -.36], [cx, top - .13, -.36], .008, DARK, 6), rod([cx, top - .13, -.36], [cx, .4, -.29], .008, DARK, 6));
  // monitor: pé, coluna, dobradiça, caixa e moldura fina
  satin.push(plate(.27, .012, .19, .03, SILVER, 0, top + .006, -.26), plate(.055, .3, .022, .01, SILVER, 0, top + .16, -.3), box(.1, .1, .05, SILVER, 0, SCREEN.y - .04, -.275));
  const sy = SCREEN.y - .008; matte.push(plate(SCREEN.w + .022, .02, SCREEN.h + .04, .012, DARK, 0, sy, SCREEN.z - .0135, { stand: true, bevel: .003 }), plate(SCREEN.w * .66, .03, SCREEN.h * .6, .03, '#262b33', 0, sy, SCREEN.z - .036, { stand: true }));
  small.push(box(.06, .005, .002, SILVER, 0, SCREEN.y - SCREEN.h / 2 - .015, SCREEN.z - .002), cyl(.004, .004, .003, '#4b5562', 0, SCREEN.y + SCREEN.h / 2 + .005, SCREEN.z - .004, 8));
  // tapete, teclado com as teclas todas e rato
  small.push(plate(.84, .004, .3, .02, '#3b4454', .06, top + .002, .2, { bevel: .001 }));
  const ky = top + .012, kx = -.06; satin.push(plate(.46, .014, .155, .012, '#c9ced4', kx, ky, .19, { bevel: .003 }));
  const u = .0288, rows = [[14, [1]], [14, [1.4]], [13, [1.7]], [12, [2.2]], [0, []]];
  rows.forEach(([n, [first]], r) => {
    const z = .132 + r * .029; let widths;
    if (n) { widths = [first, ...Array(n - 1).fill(1)]; widths[n - 1] = 15 - widths.slice(0, -1).reduce((a, b) => a + b, 0); } else widths = [1.2, 1.2, 1.2, 6, 1.2, 1.2, 1, 1, 1];
    let k = -7.5; for (const q of widths) { small.push(lid(q * u - .004, .01, .0245, q > 1.05 && q < 5 ? '#aeb6c0' : '#f3f4f5', kx + (k + q / 2) * u, ky + .011, z)); k += q; }
  });
  const mouse = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(.03, .026, .05); satin.push(at(paint(mouse, '#eceef0'), .33, top + .004, .2), box(.005, .006, .014, DARK, .33, top + .028, .178));
  // caderno com caneta
  small.push(plate(.15, .014, .21, .006, '#7a2f2a', -.6, top + .007, .2, { bevel: .002 }), box(.14, .008, .2, '#f6f2e6', -.598, top + .0165, .2), rod([-.64, top + .027, .13], [-.57, top + .027, .26], .005, '#23407e'));
  return { wood, matte, satin, small };
}

function chairParts() {
  const matte = [], satin = [];
  // base de cinco pés com rodízios
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3, x = Math.sin(a), z = Math.cos(a); satin.push(rod([0, .1, 0], [x * .27, .068, z * .27], .017, SILVER)); matte.push(at(paint(new THREE.CylinderGeometry(.03, .03, .036, 12).rotateZ(Math.PI / 2).rotateY(a + .5), DARK), x * .27, .03, z * .27)); }
  satin.push(cyl(.035, .045, .06, SILVER, 0, .105, 0), cyl(.022, .022, .2, STEEL, 0, .23, 0), cyl(.03, .03, .08, DARK, 0, .19, 0)); matte.push(box(.2, .035, .22, SHELL, 0, .345, 0));
  matte.push(plate(.5, .035, .48, .1, SHELL, 0, .375, 0), plate(.49, .06, .47, .1, FABRIC, 0, .418, 0, { bevel: .018 }));
  // costas curvas, com apoio lombar e moldura
  const curve = (g, y0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - y0; p.setZ(i, p.getZ(i) - x * x * 1.1 + y * .16 - Math.exp(-(((y - .12) / .11) ** 2)) * .03); } g.computeVertexNormals(); return g; };
  const back = (w, h, d, c, y, z, n) => curve(at(paint(new THREE.BoxGeometry(w, h, d, 8, n, 1), c), 0, y, z), .5);
  matte.push(back(.45, .5, .035, FABRIC, .8, .225, 8), back(.48, .53, .018, SHELL, .8, .25, 8)); for (let i = 0; i < 5; i++) matte.push(back(.38, .006, .004, '#2f5192', .64 + i * .085, .206, 1));
  matte.push(rod([0, .36, .1], [0, .42, .27], .025, SHELL), rod([0, .42, .27], [0, .72, .285], .025, SHELL));
  for (const s of [-1, 1]) { satin.push(rod([s * .2, .37, .02], [s * .285, .4, .02], .014, STEEL), rod([s * .285, .4, .02], [s * .285, .6, .04], .014, STEEL)); matte.push(plate(.065, .025, .24, .03, DARK, s * .285, .612, .02)); }
  return { matte, satin };
}

// o objeto de cada lugar, à volta da origem e pousado em y = 0
const leaf = (a, tilt, h, c) => { const g = new THREE.SphereGeometry(1, 6, 5).scale(.022, h / 2, .006).translate(0, h / 2, 0).rotateX(tilt).rotateY(a); return at(paint(g, c), 0, .1, 0); };
const EXTRAS = [
  () => ({ // candeeiro articulado
    satin: [cyl(.06, .066, .016, DARK, 0, .008, 0, 20), rod([0, .015, 0], [.05, .24, -.03], .007, SILVER), rod([.05, .24, -.03], [-.06, .43, .03], .007, SILVER), cyl(.013, .013, .03, DARK, .05, .24, -.03, 10), cyl(.013, .013, .03, DARK, -.06, .43, .03, 10), at(paint(new THREE.CylinderGeometry(.022, .06, .085, 18, 1), DARK), -.075, .41, .045)],
    glow: [at(paint(new THREE.CylinderGeometry(.045, .045, .006, 16), PALE), -.075, .365, .045)],
  }),
  () => ({ // planta
    matte: [cyl(.058, .044, .09, '#f0ede6', 0, .045, 0, 20), cyl(.052, .052, .006, '#4a3527', 0, .088, 0, 16), ...Array.from({ length: 15 }, (_, i) => leaf(i * 2.4, .16 + (i % 5) * .19, .15 + (i * 7 % 5) * .022, ['#4d8a4a', '#3d7440', '#6aa35c'][i % 3]))],
  }),
  () => ({ // livros empilhados, com as folhas à vista
    matte: [['#24407c', .155, .03], ['#b5653a', .145, .024], ['#e4e0d4', .15, .034], ['#3f7a62', .13, .022]].reduce((l, [c, d, h], i, all) => {
      const y = all.slice(0, i).reduce((n, b) => n + b[2], 0), t = [-.12, .1, -.04, .2][i], put = (g) => at(g.rotateY(t), 0, y + h / 2, 0);
      l.push(put(box(.2, .003, d, c, 0, h / 2 - .0015, 0)), put(box(.2, .003, d, c, 0, -h / 2 + .0015, 0)), put(box(.2, h, .004, c, 0, 0, d / 2 - .002)), put(box(.19, h - .006, d - .01, '#f3eddc', 0, 0, -.002))); return l;
    }, []),
  }),
  () => ({ // copo com lápis e fotografia
    matte: [cyl(.036, .032, .095, '#24407c', -.05, .0475, 0, 18), ...[['#e2b33c', .3, .2], ['#c2485d', 2.1, .25], ['#3f7a62', 4, .18]].map(([c, a, t]) => rod([-.05, .02, 0], [-.05 + Math.sin(a) * t * .2, .165, Math.cos(a) * t * .2], .004, c, 6)), box(.11, .14, .012, '#5b3b22', .06, .07, -.02), box(.088, .118, .002, '#cfe0ee', .06, .07, -.0135), box(.088, .045, .002, '#5f9f55', .06, .034, -.0125)],
  }),
  () => ({ // auscultadores no suporte
    satin: [cyl(.05, .055, .014, DARK, 0, .007, 0, 20), rod([0, .01, 0], [0, .23, 0], .008, SILVER), box(.05, .014, .03, SILVER, 0, .235, 0), at(paint(new THREE.TorusGeometry(.075, .008, 8, 24, Math.PI), DARK), 0, .17, 0)],
    matte: [-1, 1].map((s) => at(paint(new THREE.CylinderGeometry(.036, .036, .028, 18).rotateZ(Math.PI / 2), SHELL), s * .07, .15, 0)),
  }),
];

const geos = new Map(); // nome → { material: geometria }
function group(name, parts) {
  if (!geos.has(name)) geos.set(name, Object.fromEntries(Object.entries(parts()).map(([m, list]) => [m, mergeGeometries(list)])));
  const g = new THREE.Group(); g.name = name;
  for (const [m, geo] of Object.entries(geos.get(name))) { const o = new THREE.Mesh(geo, materials()[m]); o.castShadow = m !== 'glow' && m !== 'small'; o.receiveShadow = true; g.add(o); }
  return g;
}
export const makeDesk = () => group('secretaria', deskParts);
export const makeChair = () => group('cadeira', chairParts);
export const makeExtra = (i) => group('objeto-' + i % EXTRAS.length, EXTRAS[i % EXTRAS.length]);
