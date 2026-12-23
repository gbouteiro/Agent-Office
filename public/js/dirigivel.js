// Dirigível: cada commit feito num projeto passa a voar em frente à câmara, com a imagem e a mensagem pintadas de lado.
import * as THREE from 'three';
import { canvasTex } from './kit.js';

const A = 5.2, R = 1.65, PW = 7.4, PH = 1.85, TIME = 24; // balão (comprimento, raio), painel e segundos de voo
const CREAM = '#fbf6ee', INK = '#1d1b19';

export class Blimp {
  // portrait(g, x, y, escala, t): desenha o pombo da Pombo TV
  constructor(scene, portrait) {
    this.portrait = portrait; this.queue = []; this.seen = null; this.now = null; this.t = 0;
    const g = this.group = new THREE.Group(); g.visible = false; scene.add(g);
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o }), add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
    const skin = M('#efe6d6'), dark = M('#2b2f38'); this.paint = M('#d9774b');
    add(g, new THREE.SphereGeometry(1, 40, 24).scale(A, R, R), skin);
    for (const x of [-3.9, 3.9]) { const r = R * Math.sqrt(1 - (x / A) ** 2); add(g, new THREE.CylinderGeometry(r + .015, r + .015, .3, 36, 1, true).rotateZ(Math.PI / 2), this.paint, x); }
    add(g, new THREE.SphereGeometry(.2, 12, 10), this.paint, A - .06);
    // lemes, em cruz, na cauda (a frente é +x)
    const fin = new THREE.Shape([[0, 0], [1.5, 0], [.2, 1.25], [-.35, 1.25]].map(([x, y]) => new THREE.Vector2(x, y))), finG = new THREE.ExtrudeGeometry(fin, { depth: .09, bevelEnabled: false }).translate(0, .5, -.045);
    for (let i = 0; i < 4; i++) { const f = add(g, finG, this.paint, -4.75); f.rotation.x = i * Math.PI / 2; }
    // cabine com janelas e motores
    add(g, new THREE.CapsuleGeometry(.34, 1.5, 6, 14).rotateZ(Math.PI / 2), dark, .3, -R - .18); add(g, new THREE.BoxGeometry(1.5, .2, .72), new THREE.MeshBasicMaterial({ color: '#ffe6a3' }), .3, -R - .12);
    this.props = [-1, 1].map((s) => { add(g, new THREE.CapsuleGeometry(.13, .4, 4, 10).rotateZ(Math.PI / 2), dark, -.7, -R - .1, s * .72); const p = new THREE.Group(); p.position.set(-1.1, -R - .1, s * .72); for (const a of [0, Math.PI / 2]) add(p, new THREE.BoxGeometry(.03, .85, .08), skin).rotation.x = a; g.add(p); return p; });
    // painel dobrado sobre o balão, igual dos dois lados
    const geo = new THREE.PlaneGeometry(PW, PH, 32, 10), pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, R * Math.sqrt(1 - (x / A) ** 2 - (y / R) ** 2) + .03); }
    this.face = canvasTex(1480, 370); const pm = new THREE.MeshBasicMaterial({ map: this.face.tex, toneMapped: false }); add(g, geo, pm); add(g, geo, pm).rotation.y = Math.PI;
  }
  // commits recentes do servidor; os que já lá estavam ao abrir a página não contam. Devolve os novos.
  update(commits) {
    const first = !this.seen; this.seen ||= new Set(); const fresh = commits.filter((c) => !this.seen.has(c.id)); for (const c of fresh) this.seen.add(c.id);
    if (first) return []; for (const c of fresh) { const same = this.queue.find((q) => q.projectId === c.projectId); if (same) Object.assign(same, c, { more: same.more + 1 }); else this.queue.push({ ...c, more: 0 }); }
    return fresh;
  }
  draw(c) {
    const { g, tex } = this.face, W = 1480, H = 370, font = (n, w = 700) => { g.font = `${w} ${n}px "Space Grotesk", sans-serif`; };
    const cut = (t, w) => { let s = t; while (s.length > 2 && g.measureText(s).width > w) s = s.slice(0, -2).trimEnd() + '…'; return s; };
    g.textAlign = 'left'; g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
    // imagem: o pombo a festejar com os papéis, em cima de raios da cor do projeto
    g.save(); g.beginPath(); g.rect(0, 0, 400, H); g.clip(); g.fillStyle = c.color; g.fillRect(0, 0, 400, H); g.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(200, 200); g.arc(200, 200, 420, a, a + .26); g.fill(); }
    this.portrait(g, 200, 372, .8, 12.75);
    for (let i = 0; i < 26; i++) { g.save(); g.translate((i * 83) % 400, (i * 57) % 240); g.rotate(i); g.fillStyle = ['#ffd66b', '#ffffff', '#8fd6a8', '#ff9d7a'][i % 4]; g.fillRect(-8, -4, 16, 8); g.restore(); } g.restore();
    // carimbo e texto
    g.fillStyle = '#2f8a5c'; g.beginPath(); g.roundRect(436, 30, 360, 58, 29); g.fill(); g.fillStyle = '#fff'; font(34); g.fillText(c.more ? `✓  ${c.more + 1} COMMITS FEITOS` : '✓  COMMIT FEITO', 462, 71, 316);
    g.fillStyle = '#6b6259'; font(36, 600); g.fillText(cut(c.project, 600), 822, 72);
    g.fillStyle = INK; let size = 80, lines; const wrap = () => { lines = ['']; for (const w of c.title.split(/\s+/)) { const s = `${lines.at(-1)} ${w}`.trim(); if (g.measureText(s).width > 1000 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = s; } };
    for (; ; size -= 4) { font(size); wrap(); if (lines.length <= 2 || size <= 56) break; }
    if (lines.length > 2) lines = [lines[0], lines.slice(1).join(' ')]; lines = lines.map((l) => cut(l, 1000));
    lines.forEach((l, i) => g.fillText(l, 436, (lines.length === 1 ? 240 : 186) + i * (size + 14)));
    tex.needsUpdate = true;
  }
  // atravessa o que a câmara está a ver agora, na parte de cima da imagem e sempre por cima das paredes
  launch(c, camera) {
    this.now = c; this.t = 0; this.draw(c); this.paint.color.set(c.color); camera.updateMatrixWorld();
    const cam = camera.position, dir = new THREE.Vector3(0, .5, .5).unproject(camera).sub(cam).normalize(), side = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    let D = 24; if (dir.y < 0) D = Math.min(D, (cam.y - 6.5) / -dir.y); D = Math.max(D, 9); this.mid = cam.clone().addScaledVector(dir, D); this.mid.y = Math.max(this.mid.y, cam.y > 6.5 ? 5 : 7);
    const k = this.scale = Math.min(1, Math.max(.34, D / 24)); this.group.scale.setScalar(k);
    // meia largura da vista à distância D, mais o próprio balão
    this.run = side.multiplyScalar(Math.tan(camera.fov * Math.PI / 360) * camera.aspect * D * 1.25 + A * k + 1);
    // o lado com a mensagem vira-se para a câmara
    const back = cam.clone().sub(this.mid), flat = Math.hypot(back.x, back.z); const tilt = Math.min(.95, Math.max(-.3, Math.atan2(back.y, flat) * .85)); this.group.rotation.set(-tilt, Math.atan2(back.x, back.z), 0, 'YXZ'); this.group.visible = true; document.body.classList.add('blimp');
  }
  tick(dt, camera) {
    if (!this.now) { if (this.queue.length) this.launch(this.queue.shift(), camera); return; }
    this.t += dt; const u = this.t / TIME; if (u >= 1) { this.now = null; this.group.visible = false; document.body.classList.remove('blimp'); return; }
    // entra depressa, passa devagar ao meio (para se ler) e sai depressa
    const x = (u - .5) * 2, s = x * .45 + x ** 3 * .55; this.group.position.copy(this.mid).addScaledVector(this.run, s); this.group.position.y += Math.sin(this.t * 1.1) * .16 * this.scale;
    this.group.rotation.z = Math.sin(this.t * .8) * .02; for (const p of this.props) p.rotation.x += dt * 22;
  }
}
