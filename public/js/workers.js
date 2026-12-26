// Trabalhadores: personagens low-poly animadas (Kenney Mini Characters + Quaternius, CC0)
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadGLTF } from './assets.js';
import { daysTo } from './prazos.js';

const MINI = {
  scale: 1.65, head: 'head', headCenter: [0, .16, .0], headR: .19,
  arms: ['arm-left', 'arm-right'], raise: { bone: 'arm-right', axis: 'x', angle: -2.6 },
  clips: {
    sit: 'sit', idle: 'idle', walk: 'walk', cheer: 'emote-yes', interact: 'interact-right',
    // usadas nas salas (ginásio, sala de jogos, biblioteca)
    run: 'sprint', punch: 'attack-melee-right', punchL: 'attack-melee-left', swing: 'attack-melee-right',
    hold: 'holding-both', jump: 'jump', crouch: 'crouch', drive: 'drive', pick: 'pick-up', wave: 'interact-left',
  },
  sitOffset: new THREE.Vector3(0, .28, .02), labelStand: 1.3, labelSit: 1.3,
};
const HUMAN = {
  scale: .3, head: 'Head', headCenter: [0, .3, .1], headR: .34,
  arms: ['LowerArmL', 'LowerArmR'], raise: { bone: 'UpperArmR', axis: 'y', angle: -2.6 },
  clips: {
    sit: 'HumanArmature|Man_Sitting', idle: 'HumanArmature|Man_Idle', walk: 'HumanArmature|Man_Walk', cheer: 'HumanArmature|Man_Clapping', interact: 'HumanArmature|Man_Standing',
    run: 'HumanArmature|Man_Run', punch: 'HumanArmature|Man_Punch', punchL: 'HumanArmature|Man_Punch', swing: 'HumanArmature|Man_SwordSlash',
    hold: 'HumanArmature|Man_Standing', jump: 'HumanArmature|Man_Jump', crouch: 'HumanArmature|Man_Sitting', drive: 'HumanArmature|Man_Sitting',
    pick: 'HumanArmature|Man_Standing', wave: 'HumanArmature|Man_Standing',
  },
  sitOffset: new THREE.Vector3(0, .02, .05), labelStand: 1.62, labelSit: 1.42,
};
// estagiários à volta da secretária (coordenadas da secretária)
const DESK_INTERNS = [[-.75, .9, .6], [.85, 1.05, -.6], [-.9, -.15, 1.2]]
  .map(([x, z, r]) => ({ pos: new THREE.Vector3(x, 0, z), face: Math.PI + r, sit: false }));
export const kitFor = (model) => (model === 'base_human' ? HUMAN : MINI);

export const MODEL_LABELS = {
  base_human: 'Cores', mini_male_a: 'M·A', mini_female_a: 'F·A', mini_male_b: 'M·B', mini_female_b: 'F·B', mini_male_c: 'M·C', mini_female_c: 'F·C',
  mini_male_d: 'M·D', mini_female_d: 'F·D', mini_male_e: 'M·E', mini_female_e: 'F·E', mini_male_f: 'M·F', mini_female_f: 'F·F',
};
export const ACCESSORY_LABELS = { nenhum: 'Nenhum', headphones: 'Headphones', oculos: 'Óculos', bone: 'Boné', caneca: 'Caneca', gravata: 'Gravata', capacete: 'Capacete espacial', gorro: 'Gorro', coroa: 'Coroa' };
export const DECOR_LABELS = { auto: 'Automático', planeta: 'Planeta', router: 'Router', cartas: 'Cartas', livros: 'Livros', planta: 'Planta', trofeu: 'Troféu', nenhum: 'Nada' };

const NAMES = ['Ana', 'Rui', 'Inês', 'Tiago', 'Marta', 'Diogo', 'Sofia', 'Pedro', 'Beatriz', 'Nuno', 'Carolina', 'Miguel', 'Leonor', 'Tomás', 'Rita', 'André', 'Joana', 'Hugo', 'Mafalda', 'Duarte'];
const SHIRTS = ['#d9774b', '#3f7fbf', '#4f9a6b', '#c9a227', '#8a5cc2', '#c2485d', '#2f8f8f', '#5b6b7f'];
const SKINS = ['#f1c9a5', '#e0ac85', '#c68863', '#9b6644', '#6e4a33'];
const HAIRS = ['#2a1d16', '#5b3a24', '#a0642f', '#d4b26a', '#1b1b1b', '#8b8b8b'];
export const STATUS_COLORS = { working: '#3f9b6b', paused: '#d9a23f', idle: '#8d8a86', done: '#4f7fd1' };
export const STATUS_LABELS = { working: 'A trabalhar', paused: 'Em pausa', idle: 'Sem tarefas', done: 'Concluído' };

function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// aparência por omissão, estável para cada projeto
export function defaultWorker(id, models, taken = new Set()) {
  const h = hash(id);
  let ni = h % NAMES.length; let tries = 0;
  while (taken.has(NAMES[ni]) && tries++ < NAMES.length) ni = (ni + 1) % NAMES.length;
  const minis = models.filter((m) => m !== 'base_human');
  return {
    name: NAMES[ni], role: id.startsWith('chat-') ? 'Assistente de chat' : 'Agente Claude Code',
    model: (h >>> 5) % 5 === 0 ? 'base_human' : minis[(h >>> 3) % minis.length],
    accessory: ['nenhum', 'headphones', 'nenhum', 'oculos', 'caneca', 'bone', 'nenhum', 'gravata'][(h >>> 7) % 8],
    shirt: SHIRTS[(h >>> 9) % SHIRTS.length], skin: SKINS[(h >>> 11) % SKINS.length], hair: HAIRS[(h >>> 13) % HAIRS.length],
    pants: '#3b3f4a', tint: '#ffffff', tintAmount: 0, accent: SHIRTS[(h >>> 9) % SHIRTS.length], decor: 'auto',
  };
}

function makeAccessory(type, look, kit) {
  const r = kit.headR; const g = new THREE.Group();
  const mat = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, ...opts });
  const accent = look.accent || look.shirt || '#d9774b';
  if (type === 'headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.08, r * .09, 8, 24, Math.PI), mat('#25272c'));
    band.position.y = r * .1; g.add(band);
    for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(r * .32, r * .32, r * .22, 16), mat(accent)); cup.rotation.z = Math.PI / 2; cup.position.set(s * r * 1.06, 0, 0); g.add(cup); }
  } else if (type === 'oculos') {
    for (const s of [-1, 1]) { const lens = new THREE.Mesh(new THREE.TorusGeometry(r * .22, r * .045, 6, 18), mat('#1d1b19')); lens.position.set(s * r * .32, r * .05, r * 1.0); g.add(lens); }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(r * .2, r * .04, r * .04), mat('#1d1b19')); bridge.position.set(0, r * .08, r * 1.0); g.add(bridge);
  } else if (type === 'bone') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(accent));
    cap.position.y = r * .25; g.add(cap);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(r * .75, r * .75, r * .06, 20, 1, false, -Math.PI / 2, Math.PI), mat(accent));
    visor.position.set(0, r * .27, r * .55); g.add(visor);
  } else if (type === 'gravata') {
    const tie = new THREE.Mesh(new THREE.ConeGeometry(r * .17, r * .8, 4), mat(accent));
    tie.rotation.x = Math.PI; tie.position.set(0, -r * 1.55, r * .55); g.add(tie);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(r * .18, r * .14, r * .1), mat(accent)); knot.position.set(0, -r * 1.12, r * .58); g.add(knot);
  } else if (type === 'capacete') {
    const glass = new THREE.Mesh(new THREE.SphereGeometry(r * 1.45, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', transparent: true, opacity: .28, roughness: .05, metalness: 0, depthWrite: false }));
    glass.position.y = r * .1; g.add(glass);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * .2, 10, 28), mat('#e9e6df', { metalness: .3 }));
    collar.rotation.x = Math.PI / 2; collar.position.y = -r * 1.05; g.add(collar);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(r * .18, 16), mat(accent)); badge.position.set(r * .6, -r * 1.0, r * .92); g.add(badge);
  } else if (type === 'gorro') {
    const hat = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(accent, { roughness: .9 }));
    hat.position.y = r * .22; hat.scale.y = 1.15; g.add(hat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, r * .14, 8, 26), mat('#f1ece2', { roughness: .95 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = r * .25; g.add(rim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(r * .24, 10, 8), mat('#f1ece2', { roughness: 1 })); pom.position.y = r * 1.45; g.add(pom);
  } else if (type === 'coroa') {
    const gold = mat('#e2b33c', { metalness: .7, roughness: .3 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * .78, r * .82, r * .32, 20, 1, true), gold); band.position.y = r * 1.0; g.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2; const spike = new THREE.Mesh(new THREE.ConeGeometry(r * .16, r * .4, 4), gold);
      spike.position.set(Math.sin(a) * r * .8, r * 1.34, Math.cos(a) * r * .8); g.add(spike);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(r * .1), mat('#c2485d')); gem.position.set(0, r * 1.0, r * .84); g.add(gem);
  }
  return g;
}

function makeMug(look) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.055, .05, .12, 16), new THREE.MeshStandardMaterial({ color: look.accent || '#d9774b', roughness: .5 }));
  body.position.y = .06; g.add(body);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.03, .01, 6, 12), body.material); handle.position.set(.06, .065, 0); g.add(handle);
  return g;
}

export class Worker {
  // caminho a pé entre dois pontos; o escritório substitui isto pelo seu encaminhamento
  static route = (from, to) => [to.clone()];

  constructor(project, look) {
    this.id = project.id;
    this.group = new THREE.Group(); this.group.name = 'worker-' + project.id;
    this.look = null; this.model = null; this.mixer = null; this.actions = {}; this.current = null;
    this.path = []; this.speed = 1.6; this.mode = 'idle'; this.target = null; this.station = null;
    this.t = Math.random() * 10; this.flashUntil = 0; this.opacity = 1;
    this.interns = [];
    this.label = this.makeLabel();
    this.group.add(this.label);
    // cápsula invisível para os cliques
    this.hit = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 1.5, 10), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.hit.position.y = .75; this.hit.userData.workerId = project.id; this.group.add(this.hit);
    this.ready = this.setLook(look);
  }

  makeLabel() {
    const el = document.createElement('div'); el.className = 'label';
    el.innerHTML = '<div class="bubble"><div class="badge" hidden></div><div class="nm"><i></i><span></span></div><div class="pj"></div><div class="tk"></div><div class="bar"><span></span></div></div>';
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', () => this.onClick?.(this.id));
    this.labelEl = el;
    const o = new CSS2DObject(el); o.position.set(0, 1.75, 0); o.center.set(.5, 1);
    return o;
  }

  async setLook(look) {
    const same = this.look && this.look.model === look.model;
    this.look = { ...look };
    const kit = kitFor(look.model);
    if (!same) {
      const gltf = await loadGLTF(`/models/characters/${look.model}.glb`);
      if (this.look.model !== look.model) return; // mudou entretanto
      if (this.model) { this.group.remove(this.model); this.mixer?.stopAllAction(); }
      const m = cloneSkinned(gltf.scene);
      m.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
          o.material = Array.isArray(o.material) ? o.material.map((x) => x.clone()) : o.material.clone();
          o.userData.baseColor = o.material.color?.clone();
        }
      });
      m.scale.setScalar(kit.scale);
      this.model = m; this.kit = kit;
      this.group.add(m);
      this.mixer = new THREE.AnimationMixer(m);
      this.actions = {};
      for (const [k, name] of Object.entries(kit.clips)) {
        const clip = gltf.animations.find((a) => a.name === name);
        if (clip) this.actions[k] = this.mixer.clipAction(clip);
      }
      this.bones = {};
      m.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
      // pose de repouso dos ossos que ajustamos à mão (cabeça e braços)
      this.rest = new Map();
      for (const n of [kit.head, ...kit.arms, kit.raise.bone]) { const b = this.bones[n]; if (b) this.rest.set(b, b.quaternion.clone()); }
      this.current = null;
      this.applyPose(true);
      this.setOpacity(this.opacity, true);
    }
    this.applyColors();
    this.applyAccessory();
  }

  applyColors() {
    const L = this.look;
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mt of mats) {
        if (this.look.model === 'base_human') {
          const map = { Shirt: L.shirt, Skin: L.skin, Pants: L.pants, Hair: L.hair };
          if (map[mt.name]) mt.color.set(map[mt.name]);
        } else if (o.userData.baseColor) {
          mt.color.copy(o.userData.baseColor).lerp(new THREE.Color(L.tint || '#ffffff'), L.tintAmount || 0);
        }
      }
    });
  }

  applyAccessory() {
    if (this.acc) { this.acc.parent?.remove(this.acc); this.acc = null; }
    if (this.mug) { this.mug.parent?.remove(this.mug); this.mug = null; }
    const type = this.look.accessory || 'nenhum';
    if (type === 'nenhum') return;
    if (type === 'caneca') { this.mug = makeMug(this.look); this.placeMug(); return; }
    const head = this.bones[this.kit.head]; if (!head) return;
    const acc = makeAccessory(type, this.look, this.kit);
    // coloca o acessório na pose atual, em coordenadas do modelo, e prende-o ao osso da cabeça
    this.mixer?.update(0);
    this.group.updateWorldMatrix(true, true);
    const hp = this.model.worldToLocal(head.getWorldPosition(new THREE.Vector3()));
    acc.position.copy(hp).add(new THREE.Vector3().fromArray(this.kit.headCenter));
    this.model.add(acc); acc.updateMatrixWorld(true);
    head.attach(acc); this.acc = acc;
    this.setOpacity(this.opacity, true);
  }

  placeMug() {
    if (!this.mug) return;
    if (!this.station) { this.mug.parent?.remove(this.mug); return; }
    this.station.group.add(this.mug); this.mug.position.set(.42, this.station.deskTop, .2);
  }

  // modo foco: os outros ficam translúcidos
  setOpacity(a, force) {
    if (this.opacity === a && !force) return;
    this.opacity = a;
    this.group.traverse((o) => {
      if (!o.isMesh || o === this.hit) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.userData.baseOpacity === undefined) { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; }
        m.transparent = a < 1 || m.userData.baseTransparent; m.opacity = m.userData.baseOpacity * a; m.depthWrite = a >= 1;
      }
      o.castShadow = a >= 1;
    });
    this.labelEl.classList.toggle('faded', a < 1);
  }

  play(name, fade = .35) {
    const a = this.actions[name] || this.actions.idle;
    if (!a || this.current === a) return;
    a.reset().fadeIn(fade).play();
    if (this.current) this.current.fadeOut(fade);
    this.current = a;
  }

  goalFor(project, station, spot) {
    const st = project.status;
    // salas (arquivo, reuniões): o lugar é decidido pelo escritório
    if (spot?.force) return { pos: spot.pos.clone(), face: spot.face, mode: spot.mode, act: spot.act };
    if (Date.now() < this.flashUntil) return { pos: station.standPos.clone(), face: .35, mode: 'cheer' };
    if (st === 'working' || st === 'idle') return { pos: station.chairPos.clone(), face: Math.PI, mode: 'sit' };
    if (st === 'done') return { pos: station.standPos.clone(), face: .35, mode: 'cheer' };
    return { pos: (spot?.pos || station.standPos).clone(), face: spot?.face ?? 0, mode: spot?.mode || 'stand', act: spot?.act };
  }

  // decide para onde vai e o que faz conforme o estado do projeto
  // station pode ser null (projetos arquivados não têm secretária);
  // internHost = { group, seats:[{pos,face,sit}] } onde ficam os estagiários (por omissão, à volta da secretária)
  setState(project, station, spot, internHost = null) {
    this.project = project; this.station = station; this.spot = spot;
    const st = project.status;
    const goal = this.goalFor(project, station, spot);
    const changed = !this.target || !this.target.pos.equals(goal.pos) || this.target.mode !== goal.mode;
    this.target = goal;
    station?.setScreen(st === 'working' ? 'work' : st === 'done' ? 'done' : st === 'paused' ? 'paused' : 'off', project);
    station?.setStatus(project.attention === 'permission' ? 'attention' : st);
    this.placeMug();
    this.updateLabel(project);
    const host = internHost || (station ? { key: 'mesa:' + station.key, group: station.group, seats: DESK_INTERNS } : null);
    const moved = host?.key !== this.internHost?.key;
    this.internHost = host;
    if (moved) this.interns.forEach((it, i) => this.placeIntern(it, i));
    this.setInterns(Math.min(3, project.subagents || 0));
    if (!changed) return;
    if (!this.placed && this.spawn) { this.placed = true; this.group.position.copy(this.spawn); this.spawn = null; this.planPath(goal.pos); return; }
    if (!this.placed) { this.teleport(); return; }
    this.planPath(goal.pos);
  }

  // celebração curta quando uma tarefa acaba
  celebrate(seconds = 4.5) {
    if (!this.project || !this.station || this.spot?.force) return;
    this.flashUntil = Date.now() + seconds * 1000;
    this.setState(this.project, this.station, this.spot);
    clearTimeout(this._flashT);
    this._flashT = setTimeout(() => { if (this.project) this.setState(this.project, this.station, this.spot); }, seconds * 1000 + 50);
  }

  teleport() {
    this.placed = true;
    this.group.position.copy(this.target.pos);
    this.group.rotation.y = this.target.face;
    this.path = []; this.mode = this.target.mode; this.applyPose(true);
  }

  planPath(to) {
    const from = this.group.position.clone();
    // o escritório sabe o caminho (corredores, portas das salas)
    const pts = Worker.route(from, to);
    this.path = pts.filter((p, i) => i === pts.length - 1 || p.distanceTo(i ? pts[i - 1] : from) > .05);
    this.mode = 'walk'; this.applyPose();
  }

  applyPose(instant) {
    if (!this.model) return;
    const k = this.kit;
    this.model.position.set(0, 0, 0);
    if (this.mode === 'walk') this.play('walk', instant ? 0 : .25);
    else if (this.mode === 'sit') { this.model.position.copy(k.sitOffset); this.play('sit', instant ? 0 : .35); }
    else if (this.mode === 'act') { if (this.target.act?.sit) this.model.position.copy(k.sitOffset); this.play(this.target.act?.clip || 'idle', instant ? 0 : .3); }
    else this.play('idle', instant ? 0 : .3);
  }

  // tempo de espera curto: "3 min", "2 h 05"
  static waited(ts) {
    const m = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
    return m < 1 ? 'menos de 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  }

  updateLabel(p) {
    const el = this.labelEl; const L = this.look;
    el.querySelector('.nm i').style.background = STATUS_COLORS[p.status];
    el.querySelector('.nm span').textContent = L.name;
    el.querySelector('.pj').textContent = p.displayName;
    const tk = p.status === 'done' ? 'Tudo feito! 🎉' : p.currentTask || (p.status === 'paused' ? 'Em pausa' : p.status === 'idle' ? 'Sem tarefas abertas' : '');
    el.querySelector('.tk').textContent = tk;
    el.querySelector('.tk').style.display = tk ? '' : 'none';
    el.querySelector('.bar').style.display = p.progress.total ? '' : 'none';
    el.querySelector('.bar span').style.width = p.progress.pct + '%';
    el.querySelector('.bar span').style.background = STATUS_COLORS[p.status];
    // avisos: precisa de ti, erro, prazo
    const badge = el.querySelector('.badge');
    const days = p.deadlineTs ? daysTo(p.deadlineTs) : null;
    let b = null;
    if (p.attention === 'permission') b = ['attn', `✋ Precisa de ti${p.attentionSince ? ' há ' + Worker.waited(p.attentionSince) : ''}`];
    else if (p.stuck?.kind === 'error') b = ['stuck', `🔁 Mesmo erro ${p.stuck.n}×`];
    else if (p.stuck) b = ['stuck', `⚠ Encalhado há ${Worker.waited(p.stuck.since)}`];
    else if (p.branchMoved) b = ['due', `🔀 Outra sessão mudou para ${p.branchMoved.to}`];
    else if (p.clash) b = ['due', `🔧 Duas sessões em ${p.clash}`];
    else if (this.spot?.kind === 'ginasio' && p.checks?.running) b = ['check', `🏋 A correr: ${p.checks.running.kind}`];
    else if (this.spot?.kind === 'ginasio' && p.checks?.last) { const c = p.checks.last; b = c.ok === null ? ['check', `🏋 ${c.kind}: acabou`] : c.ok ? ['pass', `✓ ${c.kind}: passou`] : ['err', `✗ ${c.kind}: falhou`]; }
    else if (this.spot?.kind === 'arquivo' && p.resumed) b = ['check', `📁 Retomou a conversa de ${new Date(p.resumed.from).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}`];
    else if (p.lastError) b = ['err', `! Erro em ${p.lastError.tool}`];
    else if (p.questions?.length) { const q = p.questions[0].text; b = ['reply', `💬 ${q.length > 46 ? q.slice(0, 44).trim() + '…?' : q}`]; }
    else if (p.attention === 'reply') b = ['reply', '💬 À tua espera'];
    else if (p.stale) { const d = Math.floor((Date.now() - p.lastActivity) / 86400_000); b = ['stale', `💤 Parado há ${d} dias`]; }
    else if (days !== null && days <= 3 && p.status !== 'done') b = ['due', days < 0 ? '⏰ Prazo passou' : days === 0 ? '⏰ Prazo é hoje' : `⏰ Faltam ${days} dia${days > 1 ? 's' : ''}`];
    badge.hidden = !b;
    if (b) { badge.className = 'badge ' + b[0]; badge.textContent = b[1]; }
    el.classList.toggle('alert', p.attention === 'permission');
    this.stress = days !== null && days <= 3 && p.status !== 'done';
  }

  // subagentes do Claude Code aparecem como estagiários à volta da secretária
  async setInterns(n) {
    if (this._internsN === n) return; this._internsN = n;
    while (this.interns.length > n) { const it = this.interns.pop(); it.group.parent?.remove(it.group); it.tag?.remove(); }
    const models = ['mini_female_c', 'mini_male_e', 'mini_female_f'];
    while (this.interns.length < n) {
      const i = this.interns.length;
      const slot = { group: new THREE.Group() }; this.interns.push(slot);
      const gltf = await loadGLTF(`/models/characters/${models[i]}.glb`);
      if (!this.interns.includes(slot)) return;
      const m = cloneSkinned(gltf.scene); m.scale.setScalar(MINI.scale * .62);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); } });
      slot.group.add(m); slot.model = m;
      slot.mixer = new THREE.AnimationMixer(m);
      const act = (name) => { const c = gltf.animations.find((a) => a.name === name); return c ? slot.mixer.clipAction(c) : null; };
      slot.stand = act(i % 2 ? 'interact-right' : 'idle'); slot.sit = act('sit');
      const tag = document.createElement('div'); tag.className = 'intern-tag'; tag.textContent = 'subagente';
      const t = new CSS2DObject(tag); t.position.set(0, .95, 0); t.center.set(.5, 1); slot.group.add(t);
      slot.tag = tag;
      this.placeIntern(slot, i);
    }
  }

  placeIntern(slot, i) {
    const host = this.internHost; const s = host?.seats[i];
    if (!s || !slot.model) { slot.group.parent?.remove(slot.group); return; }
    host.group.add(slot.group);
    slot.group.position.copy(s.pos); slot.group.rotation.y = s.face;
    const a = s.sit && slot.sit ? slot.sit : slot.stand;
    slot.model.position.set(0, 0, 0);
    if (a === slot.sit) slot.model.position.copy(MINI.sitOffset).multiplyScalar(.62);
    slot.mixer.stopAllAction(); a?.play(); slot.mixer.setTime(i * .7);
  }

  update(dt) {
    this.t += dt;
    if (!this.model) return;
    if (this.mode === 'walk' && this.path.length) {
      const next = this.path[0]; const pos = this.group.position;
      const d = next.clone().sub(pos); d.y = 0; const dist = d.length();
      const step = this.speed * dt;
      if (dist <= step) { pos.copy(next); this.path.shift(); }
      else { pos.addScaledVector(d.normalize(), step); }
      if (dist > .01) { const ang = Math.atan2(d.x, d.z); this.group.rotation.y = lerpAngle(this.group.rotation.y, ang, Math.min(1, dt * 10)); }
      if (!this.path.length) { this.mode = this.target.mode; this.applyPose(); }
    } else if (this.target) {
      this.group.rotation.y = lerpAngle(this.group.rotation.y, this.target.face, Math.min(1, dt * 6));
    }
    // rotinas de pausa e celebração
    if (this.mode === 'cheer') this.play(this.t % 6 < 2.2 ? 'cheer' : 'idle', .25);
    else if (this.mode === 'interact') this.play(this.t % 7 < 2.4 ? 'interact' : 'idle', .3);
    else if (this.mode === 'chat') this.play((this.t + (this.id.length % 3)) % 5 < 1.6 ? 'interact' : 'idle', .3);
    else if (this.mode === 'act') {
      // act = { clip, rest, period, on, sync, phase }: em ciclo (period) ou contínuo; sync usa o relógio comum (pingue-pongue)
      const a = this.target.act || {};
      const tt = a.sync ? performance.now() / 1000 + (a.phase || 0) * a.period : this.t;
      this.play(a.period ? (tt % a.period < a.on ? a.clip : (a.rest || 'idle')) : a.clip, .15);
    }
    // repõe a cabeça e os braços antes da animação: os ajustes abaixo são por frame e não se acumulam
    // (sem isto, ossos que a animação não mexe ficavam a rodar sem parar)
    if (this.rest) for (const [b, q] of this.rest) b.quaternion.copy(q);
    this.mixer.update(dt);
    for (const it of this.interns) it.mixer?.update(dt);
    const p = this.project;
    // a escrever ao teclado: pequeno movimento dos braços por cima da animação de sentar
    // (não na sala de reuniões nem a ler na biblioteca; encalhado, fica parado)
    this.typing = this.mode === 'sit' && p?.status === 'working' && p.attention !== 'permission' && p.stuck?.kind !== 'idle' && !['reuniao', 'leitura'].includes(this.spot?.kind);
    if (this.typing) {
      const speed = this.stress ? 26 : 17;
      this.kit.arms.forEach((n, i) => {
        const b = this.bones[n]; if (!b) return;
        b.rotation.x += Math.sin(this.t * speed + i * 2.1) * .09 - .35;
      });
      if (this.bones[this.kit.head]) this.bones[this.kit.head].rotation.y += Math.sin(this.t * .7) * .12;
    } else if (this.mode === 'sit') {
      if (this.bones[this.kit.head]) this.bones[this.kit.head].rotation.x += Math.sin(this.t * .5) * .05 - .08;
    }
    // mão no ar quando o Claude Code está à espera de autorização
    if (p?.attention === 'permission' && this.mode !== 'walk') {
      const r = this.kit.raise; const b = this.bones[r.bone];
      if (b) b.rotation[r.axis] += r.angle + Math.sin(this.t * 6) * .15;
    }
    // abana a cabeça depois de um erro
    if (p?.lastError && this.bones[this.kit.head] && this.t % 4 < 1.2) this.bones[this.kit.head].rotation.y += Math.sin(this.t * 14) * .3;
    // altura do balão acompanha a pose
    this.label.position.y = this.mode === 'sit' || (this.mode === 'act' && this.target.act?.sit) ? this.kit.labelSit : this.kit.labelStand;
  }

  setSelected(on) { this.labelEl.classList.toggle('selected', on); }

  dispose() {
    this.group.parent?.remove(this.group);
    this.mug?.parent?.remove(this.mug);
    for (const it of this.interns) it.group.parent?.remove(it.group);
    this.label.element.remove();
    for (const it of this.interns) it.tag?.remove();
    this.mixer?.stopAllAction();
  }
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
