import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { preloadFurniture, loadGLTF } from './assets.js';
import { Office, decorFor } from './office.js';
import { Ambient } from './ambient.js';
import { Cat } from './cat.js';
import { seasonFor, SEASON_LABELS } from './season.js';
import { daysTo } from './prazos.js';
import { createEnergia } from './energia.js';
import { createPerguntas } from './perguntas.js';
import { Gull } from './gaivota.js';
import { createArquivo } from './arquivo.js';
import { createTelejornal } from './telejornal.js';
import { createRoda, wheelItems } from './roda.js';
import { Pizza, lasted } from './pizza.js';
import { Blimp } from './dirigivel.js';
import { createDeclutter } from './etiquetas.js';
import { createPortraits } from './retratos.js';
import { $, esc, api, store, toast, fmtTokens } from './ui.js';
import { createAgenda } from './agenda.js';
import { createRitmo } from './ritmo.js';
import { createPalette } from './palette.js';
import { createPomodoro } from './pomodoro.js';
import { createCinema } from './cinema.js';
import { World } from './mundo.js';
import { Batches, BATCHED } from './lotes.js';
import { skipFarLights } from './luzes.js';
import { fitResolution, sendScreens, sortByProgram, warmUp } from './fluidez.js';
import { weatherOf, WEATHER } from './tempo.js';
import { createReplay } from './rever.js';
import { createTalk } from './conversas.js';
import { createRadio } from './radio.js';
import { createWalk } from './passeio.js';
import { createPlan, createDock } from './planta.js';
import { createPostcard } from './postal.js';
import { createFarol } from './farol.js';
import { createGuarda } from './guarda.js';
import { createConfessionario } from './confessionario.js';
import { createComputador } from './computador.js';
import { Worker, defaultWorker, MODEL_LABELS, ACCESSORY_LABELS, DECOR_LABELS, STATUS_COLORS, STATUS_LABELS } from './workers.js';

// grava e, se falhar, diz porquê (devolve se correu bem)
const save = (method, url, body, done) => api(method, url, body).then(() => { if (done) toast(done); return true; }, (e) => { toast('Não consegui guardar: ' + e.message); return false; });

function ago(ts) {
  if (!ts) return '—';
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 45) return 'agora mesmo'; if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`; return `há ${Math.round(s / 86400)} d`;
}

// ------------------------------------------------------------------ cena
const stage = $('#stage');
const coarse = matchMedia('(pointer: coarse)').matches; // telemóvel ou tablet: menos píxeis e sombras mais leves
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
skipFarLights(); sortByProgram(renderer);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; // ver o ciclo: imagem sim, imagem não
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);
const labelRenderer = new CSS2DRenderer(); labelRenderer.sortObjects = false; // percorria a cena inteira em cada imagem; a ordem é dada em etiquetas.js
labelRenderer.setSize(innerWidth, innerHeight);
Object.assign(labelRenderer.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
stage.appendChild(labelRenderer.domElement);
const declutter = createDeclutter(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a2622');
scene.fog = new THREE.Fog('#2a2622', 42, 85);
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, .2, 700);
// ao alto, um ângulo mais aberto e o centro fora da lista da equipa (em baixo no telemóvel, à esquerda no tablet)
const LIST_W = 254, phone = () => innerWidth <= 760;
const setLens = () => {
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 50 : 36;
  if (camera.aspect < 1) camera.setViewOffset(innerWidth, innerHeight, phone() ? 0 : -LIST_W / 2, phone() ? innerHeight * .13 : 0, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
};
setLens();
camera.position.set(9, 11.5, 15);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .08;
controls.maxPolarAngle = Math.PI * .47; controls.minPolarAngle = Math.PI * .12;
controls.minDistance = 4; controls.maxDistance = 80;
controls.screenSpacePanning = false;

const hemi = new THREE.HemisphereLight('#fff1dc', '#5a4636', 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2bd', 2.3);
sun.position.set(-8, 14, 9); sun.castShadow = true;
sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#b8c8ff', .5); fill.position.set(10, 6, -6); scene.add(fill);

const office = new Office(scene);
office.actors = () => [...workers.values()].map((w) => ({ pos: w.group.position, still: w.mode !== 'walk' }));
Worker.route = (from, to) => office.route(from, to);
const cat = new Cat(scene, office);
const tv = office.tv = createTelejornal(), pizza = new Pizza(scene, office), gull = new Gull(scene, office, pizza), blimp = new Blimp(scene, tv.portrait);
const world = new World(scene), sky = { stormy: false, clearedAt: 0 };
const batches = new Batches(scene, [office.root, world.group], renderer);
let weather = { kind: 'limpo', why: '' };

// ------------------------------------------------------- dia e noite
const WARM = new THREE.Color('#ffd2a0'), NOON = new THREE.Color('#fff4e2'), NIGHT = new THREE.Color('#9fb2ff');
let replayHour = null; // hora mostrada enquanto se revê o dia
function applyDayNight() {
  const now = new Date();
  const hour = replayHour ?? (state?.settings.dayNight === false ? 20.5 : now.getHours() + now.getMinutes() / 60);
  const d = office.setTime(hour); world.setHour(hour);
  sun.intensity = .55 + 1.95 * d;
  sun.color.copy(d > .5 ? WARM.clone().lerp(NOON, (d - .5) * 2) : NIGHT.clone().lerp(WARM, d * 2));
  hemi.intensity = .6 + .7 * d;
  renderer.toneMappingExposure = .95 + .12 * d;
}
setInterval(applyDayNight, 60_000);

// ------------------------------------------------------------- estado
let state = null;
let models = [];
const workers = new Map();     // id -> Worker
const seatOf = new Map();      // id -> { zone, seat }
let stationByKey = new Map();
let selected = null, focusId = null;
let showHidden = false;
let specKey = '', zonesKey = '';
const seenCompletion = new Map(), prevAttention = new Map(), prevError = new Map(), prevStuck = new Map(), prevClash = new Map(), prevMove = new Map();
let firstApply = true;

// aparência por omissão estável: os nomes não mudam quando aparecem projetos novos
let defaults = new Map(), defaultsKey = '';
function look(p) {
  const ids = state.projects.map((x) => x.id).sort();
  const key = ids.join('|');
  if (key !== defaultsKey) {
    defaultsKey = key; defaults = new Map(); const taken = new Set();
    for (const id of ids) { const d = defaultWorker(id, models, taken); taken.add(d.name); defaults.set(id, d); }
  }
  return { ...(defaults.get(p.id) || defaultWorker(p.id, models)), ...(p.worker || {}) };
}
const visibleProjects = () => state ? state.projects.filter((p) => !p.hidden && !p.short) : [];
const evenUp = (n) => Math.ceil(n / 2) * 2;

// distância a que o escritório cabe à largura; deitado, chega a de sempre
function overviewDist(target, dir) {
  const b = office.bounds, base = Math.max(b.xMax - b.xMin, b.zMax - b.zMin) * 1.05 + 5; if (camera.aspect >= 1) { controls.maxDistance = 80; return base; }
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * (phone() ? 1 : 1 - LIST_W / innerWidth), c = new THREE.Vector3();
  const d = Math.max(base, ...[b.xMin, b.xMax].flatMap((x) => [b.zMin, b.zMax].map((z) => { c.set(x, 0, z).sub(target); return Math.abs(c.dot(right)) / t + c.dot(dir); }))) * 1.03;
  controls.maxDistance = Math.max(80, d); return d;
}
function fitShadowAndCamera(first) {
  const b = office.bounds;
  const cx = (b.xMin + b.xMax) / 2, cz = (b.zMin + b.zMax) / 2;
  const span = Math.max(b.xMax - b.xMin, b.zMax - b.zMin);
  const sc = sun.shadow.camera; const half = span * .75;
  sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 70; sc.updateProjectionMatrix();
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - 8, 14, cz + 9);
  if (first) {
    controls.target.set(cx - 1.4, 0, cz + .4);
    const dist = span * 1.05 + 5;
    camera.position.set(cx + dist * .42, dist * .72, cz + dist * .78);
    if (camera.aspect < 1) { const dir = camera.position.clone().sub(controls.target).normalize(); camera.position.copy(controls.target).addScaledVector(dir, overviewDist(controls.target, dir)); }
  }
}

// lugares: cada projeto tem uma zona e um lugar estáveis
function assignSeats(vis) {
  const zones = new Map();
  for (const p of vis) {
    const z = p.zone || '';
    if (!zones.has(z)) zones.set(z, []);
    zones.get(z).push(p);
  }
  const names = [...zones.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, 'pt')));
  const single = names.length <= 1;
  for (const id of [...seatOf.keys()]) if (!vis.find((p) => p.id === id)) seatOf.delete(id);
  const spec = [];
  for (const z of names) {
    const list = zones.get(z);
    const used = new Set();
    const pending = [];
    for (const p of list) {
      const prev = seatOf.get(p.id);
      const want = Number.isInteger(p.seat) ? p.seat : prev && prev.zone === z ? prev.seat : null;
      if (want !== null && !used.has(want)) { used.add(want); seatOf.set(p.id, { zone: z, seat: want }); } else pending.push(p);
    }
    for (const p of pending) { let s = 0; while (used.has(s)) s++; used.add(s); seatOf.set(p.id, { zone: z, seat: s }); }
    const maxSeat = Math.max(-1, ...[...used]);
    spec.push({ zone: z, seats: Math.max(single ? 4 : 2, evenUp(list.length + 1), evenUp(maxSeat + 1)) });
  }
  if (!spec.length) spec.push({ zone: '', seats: 4 });
  return spec;
}

// divisões: quem vai para cada sala e quantos lugares cada uma precisa
// (as salas existem sempre, mesmo vazias; crescem quando há mais gente)
const MEETING_MAX = 4, RACKS_MAX = 12;
const COMMAND_TOOL = /^(Bash|PowerShell)$/;
const up4 = (n) => Math.ceil(n / 4) * 4;
function roomsFor(vis) {
  // os acabados há dias já não têm lugar aqui: ficam na cidade
  const desk = vis.filter((p) => !p.archived);
  // com subagentes ativos, o trabalhador vai para a sala de reuniões (a secretária fica guardada)
  const meeting = desk.filter((p) => p.subagents > 0).slice(0, MEETING_MAX);
  // um bastidor por comando em execução, mais um vermelho por projeto com um comando que falhou
  const racks = desk.flatMap((p) => [
    ...(p.commands || []).map((c) => ({ project: p.displayName, cmd: c.label.replace(/^A correr /, ''), ts: c.ts, failed: false })),
    ...(p.lastError && COMMAND_TOOL.test(p.lastError.tool) ? [{ project: p.displayName, cmd: 'falhou', ts: p.lastError.ts, failed: true }] : []),
    ...(p.background || []).map((c) => ({ project: p.displayName, cmd: c.label.replace(/^A correr /, ''), ts: c.ts, bg: true })),
  ]).sort((a, b) => !!a.bg - !!b.bg).slice(0, RACKS_MAX);
  return {
    desk, meeting, racks,
    caps: { meeting: Math.max(2, meeting.length), servers: Math.max(4, up4(racks.length)) },
  };
}

// salas da frente: ginásio, biblioteca, receção, planeamento, terraço (à noite), sala de jogos (por esta prioridade)
const LIB_KINDS = new Set(['read', 'search', 'web']);
const PLAN_DAYS = 7; // prazo a esta distância (ou menos): quem está em pausa vai para a sala de planeamento
const RESUME_STAY = 12 * 60_000; // os blocos de atividade são de 10 min
const GYM_STAY = 45_000; // depois de uma verificação acabar, ainda fica um bocado no ginásio
const gymSeat = new Map(); // id -> lugar no ginásio, para ninguém trocar de aparelho a meio
const VISIT_MS = 45_000, LIB_STAY = 45_000;
const libStay = new Map(); // id -> { kind, until }: quem foi ler fica pelo menos LIB_STAY
// a ler, a procurar ou na web: a maior parte das ações dos últimos 2 min
function readingKind(p, now) {
  if (p.status !== 'working') return null;
  const recent = (p.actions || []).filter((a) => now - a.ts < 120_000);
  const lib = recent.filter((a) => LIB_KINDS.has(a.kind));
  if (recent.length < 2 || lib.length / recent.length < .6) return null;
  const n = {}; for (const a of lib) n[a.kind] = (n[a.kind] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
}
function frontSpots(desk, meeting) {
  const now = Date.now(), out = new Map(), busy = new Set(meeting.map((p) => p.id));
  const lib = office.frontRoom('biblioteca'), rec = office.frontRoom('rececao'), games = office.frontRoom('jogos'), gym = office.frontRoom('ginasio');
  const plan = office.frontRoom('planeamento'), terrace = office.frontRoom('terraco');
  const res = { spots: out, visitors: [], stale: [], terrace: [] };
  if (!lib) return res;
  // ginásio: a correr testes, verificações ou builds (ou acabou agora)
  const training = desk.filter((p) => !busy.has(p.id) && (p.checks?.running || (p.status === 'working' && now - (p.checks?.last?.ts || 0) < GYM_STAY)));
  for (const id of gymSeat.keys()) if (!training.some((p) => p.id === id)) gymSeat.delete(id);
  for (const p of training) {
    if (!gymSeat.has(p.id)) { const used = new Set(gymSeat.values()), i = gym.spots.findIndex((_, j) => !used.has(j)); if (i < 0) continue; gymSeat.set(p.id, i); }
    out.set(p.id, gym.spots[gymSeat.get(p.id)]); busy.add(p.id);
  }
  // arquivo: acabou de pegar numa conversa antiga, vai buscar a pasta
  const arq = office.frontRoom('arquivo');
  desk.filter((p) => !busy.has(p.id) && p.status === 'working' && p.resumed && now - p.resumed.ts < RESUME_STAY).slice(0, arq.spots.length).forEach((p, i) => { out.set(p.id, arq.spots[i]); busy.add(p.id); });
  const taken = new Set();
  for (const p of desk) {
    if (busy.has(p.id)) continue;
    const k = readingKind(p, now);
    if (k) libStay.set(p.id, { kind: k, until: now + LIB_STAY });
    const st = libStay.get(p.id);
    if (!st || st.until < now || p.status !== 'working') { libStay.delete(p.id); continue; }
    const i = lib.prefer[st.kind].find((j) => !taken.has(j)); if (i === undefined) continue;
    taken.add(i); out.set(p.id, lib.spots[i]); busy.add(p.id);
  }
  // receção: chats acabados de importar passam pelo balcão
  res.visitors = desk.filter((p) => !busy.has(p.id) && p.source === 'chat' && p.importedAt && now - p.importedAt < VISIT_MS).slice(0, rec.spots.length);
  res.visitors.forEach((p, i) => { out.set(p.id, rec.spots[i]); busy.add(p.id); });
  // planeamento: em pausa com o prazo a chegar (ou passado há pouco), os mais urgentes primeiro
  desk.filter((p) => !busy.has(p.id) && p.status === 'paused' && p.deadlineTs && daysTo(p.deadlineTs) <= PLAN_DAYS && daysTo(p.deadlineTs) >= -PLAN_DAYS)
    .sort((a, b) => a.deadlineTs - b.deadlineTs).slice(0, plan.spots.length).forEach((p, i) => { out.set(p.id, plan.spots[i]); busy.add(p.id); });
  // terraço: à noite, quem está em pausa vai ver as estrelas
  if (office.day < .2) {
    const seats = terrace.spots.filter((s) => s.kind !== 'energia');
    desk.filter((p) => !busy.has(p.id) && p.status === 'paused' && !p.stale).slice(0, seats.length)
      .forEach((p, i) => { out.set(p.id, seats[i]); busy.add(p.id); res.terrace.push(seats[i]); });
  }
  // sala de jogos: parados há muitos dias
  res.stale = desk.filter((p) => !busy.has(p.id) && p.stale);
  const order = games.order(res.stale.length);
  res.stale.forEach((p, i) => { if (order[i] !== undefined) { out.set(p.id, games.spots[order[i]]); busy.add(p.id); } });
  return res;
}
const seenImport = new Map();

// pausas variadas: café, plantas, janela e conversas a dois
function breakSpots(pausedIds, taken = []) {
  const spots = office.loungeSpots.filter((s) => !taken.includes(s));
  const cycle = Math.floor(Date.now() / 35_000);
  const pairs = spots.filter((s) => s.kind === 'conversa');
  const singles = spots.filter((s) => s.kind !== 'conversa');
  const rot = (arr, k) => arr.map((_, i) => arr[(i + k) % arr.length]);
  const out = new Map();
  const ids = rot(pausedIds, cycle % Math.max(1, pausedIds.length));
  let i = 0;
  const nPairs = cycle % 2 === 0 ? Math.min(Math.floor(ids.length / 2), pairs.length / 2) : Math.min(ids.length >= 3 ? 1 : 0, pairs.length / 2);
  for (let k = 0; k < nPairs * 2; k++) out.set(ids[i++], pairs[k]);
  const sg = rot(singles, cycle % singles.length);
  for (let k = 0; i < ids.length; k++) out.set(ids[i++], sg[k % sg.length]);
  return out;
}

// os que ainda não passaram: cada commit e cada PR só é festejado uma vez, mesmo que se recarregue a página ou se reinicie o servidor
const shownHere = new Set();
function unseen(key, list) {
  const old = store.get(key, []), fresh = list.filter((x) => !old.includes(x.id) && !shownHere.has(x.id));
  if (fresh.length) { for (const x of fresh) shownHere.add(x.id); store.set(key, [...old, ...fresh.map((x) => x.id)].slice(-200)); }
  return fresh;
}

let applyQueue = Promise.resolve(), liveState = null;
function applyState(st) {
  if (!st.replay) {
    liveState = st;
    if (replay.on) { // a rever o dia: o presente espera, a não ser que alguém precise de ti
      if (st.projects.some((p) => !p.hidden && p.attention === 'permission' && prevAttention.get(p.id) !== 'permission')) replay.stop();
      return applyQueue;
    }
  }
  applyQueue = applyQueue.then(() => doApply(st)).catch((e) => console.error(e)); return applyQueue; }
async function doApply(st) {
  const first = !state;
  state = st; perguntas.filter(st.projects); igreja.filter(st.projects);
  const vis = visibleProjects();
  const rooms = roomsFor(vis);
  const spec = assignSeats(rooms.desk);
  const here = rooms.desk.filter((p) => !p.away), shown = here;
  const zk = JSON.stringify(spec), season = seasonFor(st.settings.season), key = zk + JSON.stringify(rooms.caps) + season;
  if (key !== specKey) {
    // se só mudaram as divisões, o open space fica igual: os trabalhadores continuam onde estão e vão a pé
    const zonesChanged = zk !== zonesKey;
    specKey = key; zonesKey = zk;
    office.season = season; office.build(spec, rooms.caps); cat.reset();
    stationByKey = new Map(office.stations.map((s) => [s.key, s]));
    fitShadowAndCamera(first); world.layout(office.bounds, office.frontRoom('rececao')?.entranceOut);
    for (const w of workers.values()) { if (zonesChanged) w.placed = false; w._internsN = -1; w.internHost = null; for (const it of w.interns) { it.group.parent?.remove(it.group); it.tag?.remove(); } w.interns = []; if (w.mug) w.mug.parent?.remove(w.mug); }
    applyDayNight();
  }
  for (const [id, w] of workers) if (!shown.find((p) => p.id === id)) { w.dispose(); workers.delete(id); }
  const front = frontSpots(here, rooms.meeting);
  const paused = here.filter((p) => p.status === 'paused' && !front.spots.has(p.id)).map((p) => p.id);
  const spots = breakSpots(paused, front.terrace);
  const rec = office.frontRoom('rececao');
  const pending = [];
  for (const p of shown) {
    let w = workers.get(p.id);
    const lk = look(p);
    if (!w) {
      w = new Worker(p, lk); w.onClick = (id) => select(id);
      workers.set(p.id, w); scene.add(w.group);
      // chat acabado de chegar: entra pela porta da receção
      if (rec && front.visitors.includes(p)) w.spawn = rec.entranceOut.clone();
    } else if (JSON.stringify(w.look) !== JSON.stringify(lk)) {
      w.ready = w.setLook(lk);
    }
    let station = null, spot = front.spots.get(p.id) || spots.get(p.id), host = null;
    const mi = rooms.meeting.indexOf(p);
    if (mi >= 0) { spot = office.meetingSpot(mi); host = office.meetingInterns(mi); }
    {
      const s = seatOf.get(p.id); station = stationByKey.get(`${s.zone}#${s.seat}`);
      const decor = lk.decor && lk.decor !== 'auto' ? lk.decor : (p.status === 'done' ? 'trofeu' : decorFor(p));
      station.setDecor(decor, lk.accent || lk.shirt); station.setNote(p.note);
    }
    pending.push(w.ready.then(() => w.setState(p, station, spot, host)));
    if (!st.replay) reactTo(p, w);
    else if (st.justDone.includes(p.id)) { w.ready.then(() => w.celebrate(3)); world.celebrate(p.id, lk.accent || lk.shirt); }
  }
  for (const s of office.stations) if (![...seatOf].some(([id, v]) => `${v.zone}#${v.seat}` === s.key && workers.has(id))) { s.setScreen('off'); s.setStatus(null); s.setDecor(null); s.setNote(''); }
  // envelope a voar para o correio quando chega (ou é atualizado) um chat
  for (const p of vis.filter((x) => x.source === 'chat')) {
    const prev = seenImport.get(p.id);
    if (!firstApply && p.importedAt && (prev === undefined || p.importedAt > prev)) rec?.deliver(look(p).accent || look(p).shirt);
    seenImport.set(p.id, p.importedAt);
  }
  const now = Date.now();
  office.updateRooms({
    chats: vis.filter((p) => p.source === 'chat').map((p) => ({ color: look(p).accent || look(p).shirt })),
    today: st.today, journal: st.journal, stats: st.stats,
    deadlines: agendaProjects().filter((p) => p.deadlineTs).map((p) => ({ name: p.name, color: p.color, ts: p.deadlineTs, done: p.done })).sort((a, b) => a.ts - b.ts),
    racks: rooms.racks, archive: st.archive, colors: new Map(vis.map((p) => [p.id, look(p).accent || look(p).shirt])),
    meeting: rooms.meeting.map((p) => ({ name: p.displayName, n: p.subagents, agents: p.agents || [], color: look(p).accent || look(p).shirt })),
    wheel: wheelNow(), names: here.map((p) => look(p).name), energy: st.energy, working: vis.filter((p) => p.status === 'working').length,
    stale: front.stale.map((p) => ({ name: p.displayName, days: Math.floor((now - p.lastActivity) / 86400_000) })),
    gym: vis.filter((p) => p.checks && (p.checks.running || p.checks.passed + p.checks.failed + p.checks.unknown)).map((p) => ({ name: p.displayName, ...p.checks }))
      .sort((a, b) => !!b.running - !!a.running || (b.last?.ts || 0) - (a.last?.ts || 0)),
  });
  await Promise.all(pending);
  // a gata vai para ao pé de quem espera uma autorização há mais tempo
  cat.group.visible = st.settings.pet !== false;
  const waiting = shown.filter((p) => p.attention === 'permission').sort((a, b) => a.attentionSince - b.attentionSince)[0], ww = waiting && workers.get(waiting.id);
  cat.setWaiting(ww?.target ? { id: waiting.id, name: ww.look.name, pos: ww.target.pos } : null);
  // commit novo ou PR fundido: passa o dirigível (e um aviso curto, menos a meio de um pomodoro)
  if (!st.replay) {
    const news = [...unseen('commits', st.commits), ...unseen('prs', st.merges)].map((x) => { const p = st.projects.find((q) => q.id === x.projectId); return { ...x, color: look(p).accent || look(p).shirt }; });
    blimp.add(news); const n = news.at(-1);
    if (n && !pomodoro.focus) toast(`${n.number ? `PR #${n.number} fundido` : 'Commit'} em ${n.project}${n.title ? `: ${n.title}` : ''}`);
  }
  // muito tempo seguido: uma piza e um lembrete, uma vez por cada 90 minutos (nunca a meio de um pomodoro)
  if (!st.replay && !pomodoro.focus && pizza.check(st.settings.breaks === false ? null : st.marathon)) toast(`Estás nisto há ${lasted(Date.now() - st.marathon.since)}. Chegou uma piza à receção.`);
  if (!st.replay) firstApply = false;
  world.on = st.settings.world !== false && !st.settings.sceneFile;
  world.update(vis, new Map(vis.map((p) => [p.id, look(p).accent || look(p).shirt])));
  weather = st.replay ? { kind: 'limpo', why: '' } : weatherOf(vis, sky); world.setWeather(weather.kind);
  office.drawBoard(vis);
  renderTop(); renderRoster();
  if (dlgJournal.open) renderJournal();
  if (st.stats) { agenda.refresh(); ritmo.refresh(); }
  if (st.energy) energia.refresh();
  perguntas.refresh(); showMonuments(); farol.refresh(); guarda.refresh(); igreja.refresh(); if (!replay.on) computador.refresh();
  if (selected) { if (st.projects.find((p) => p.id === selected)) renderDrawer(); else closeDrawer(); }
  document.body.classList.toggle('labels-off', !st.settings.showLabels);
  applyFocus();
  loadSplatScene(st.settings);
}
// reavalia as pausas de tempos a tempos para que andem pelo escritório
setInterval(() => { if (state && !replay.on) applyState(state); }, 10_000);

// ------------------------------------------------ reações e notificações
const ambient = new Ambient(camera);
let ambientOn = store.get('ambient', false);
office.onPong = (pos, racket) => ambient.pong(pos, racket);
let notifyOn = store.get('notify', false), soundOn = store.get('sound', false);
function chime(kind) {
  if (!soundOn) return;
  try {
    const ctx = chime.ctx || (chime.ctx = new AudioContext());
    const notes = kind === 'done' ? [660, 880, 1320] : kind === 'error' ? [330, 247] : [523, 659];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); const t = ctx.currentTime + i * .13;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .55);
    });
  } catch { /* sem som */ }
}
function notify(title, body, kind, id) {
  if (pomodoro.hold(kind, title)) return;
  toast(`${title}: ${body}`);
  chime(kind);
  if (notifyOn && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try { const n = new Notification(title, { body, tag: id + kind }); n.onclick = () => { window.focus(); if (id) select(id); }; } catch { /* ignorado */ }
  }
}
function reactTo(p, w) {
  const name = `${w.look?.name || 'Alguém'} (${p.displayName})`;
  const newest = p.completions?.[0]?.ts || 0;
  if (!seenCompletion.has(p.id)) seenCompletion.set(p.id, newest);
  else if (newest > seenCompletion.get(p.id)) {
    seenCompletion.set(p.id, newest);
    w.ready.then(() => w.celebrate()); world.celebrate(p.id, w.look.accent || w.look.shirt);
    notify(name, `Tarefa concluída: ${p.completions[0].title}`, 'done', p.id);
  }
  const att = p.attention || '';
  if (!firstApply && att && att !== prevAttention.get(p.id)) {
    if (att === 'permission') notify(name, 'O Claude Code está à espera de uma resposta ou autorização tua.', 'attn', p.id);
    else if (att === 'reply') notify(name, 'Terminou e está à tua espera.', 'reply', p.id);
  }
  prevAttention.set(p.id, att);
  const err = p.lastError?.ts || 0;
  if (!firstApply && err && err !== prevError.get(p.id)) notify(name, `Um comando falhou (${p.lastError.tool}).`, 'error', p.id);
  prevError.set(p.id, err);
  // encalhado: avisa uma vez quando começa, não a cada erro novo
  const stuck = p.stuck?.kind || '';
  if (!firstApply && stuck && stuck !== prevStuck.get(p.id)) notify(name, stuckText(p), 'error', p.id);
  prevStuck.set(p.id, stuck);
  if (!firstApply && p.clash && p.clash !== prevClash.get(p.id)) { const msg = `Duas sessões estão a mexer em ${p.clash}.`; notify(name, msg, 'error', p.id); toast(msg); }
  prevClash.set(p.id, p.clash || '');
  const moved = p.branchMoved ? String(p.branchMoved.ts) : ''; if (!firstApply && moved && moved !== prevMove.get(p.id)) { const msg = `Outra sessão mudou a pasta de ${p.branchMoved.from} para ${p.branchMoved.to}.`; notify(name, msg, 'error', p.id); toast(`${p.displayName}: ${msg}`); }
  if (moved) prevMove.set(p.id, moved);
}
const stuckText = (p) => p.stuck.kind === 'error'
  ? `Parece encalhado: o mesmo erro (${p.stuck.tool}) já apareceu ${p.stuck.n} vezes.`
  : `Parece encalhado: está a meio do trabalho, sem atividade nova há ${Worker.waited(p.stuck.since)}.`;
function renderAlertButtons() {
  $('#btn-notify').classList.toggle('on', notifyOn); $('#btn-notify').title = notifyOn ? 'Notificações ligadas' : 'Ligar notificações do browser';
  $('#btn-notify').setAttribute('aria-pressed', String(notifyOn)); $('#btn-sound').setAttribute('aria-pressed', String(soundOn));
  $('#btn-sound').classList.toggle('on', soundOn); $('#btn-sound').title = soundOn ? 'Som ligado' : 'Ligar som';
}
$('#btn-notify').addEventListener('click', async () => {
  if (!notifyOn && (!('Notification' in window) || (Notification.permission !== 'granted' && await Notification.requestPermission().catch(() => 'denied') !== 'granted')))
    return toast('O browser não deu permissão para notificações. Os avisos continuam a aparecer aqui.');
  notifyOn = !notifyOn; store.set('notify', notifyOn); renderAlertButtons();
  toast(notifyOn ? 'Notificações ligadas (aparecem quando esta página não está à vista)' : 'Notificações desligadas');
});
$('#btn-sound').addEventListener('click', () => { soundOn = !soundOn; store.set('sound', soundOn); renderAlertButtons(); if (soundOn) chime('done'); });
// som ambiente: preferência à parte do som dos avisos
function setAmbient(on) {
  ambientOn = on; ambient.setOn(on);
  $('#btn-ambient').setAttribute('aria-pressed', String(on)); $('#btn-ambient').classList.toggle('on', on); $('#btn-ambient').title = on ? 'Som ambiente ligado' : 'Ligar som ambiente (teclados, café, pingue-pongue)';
}
$('#btn-ambient').addEventListener('click', () => { setAmbient(!ambientOn); store.set('ambient', ambientOn); toast(ambientOn ? 'Som ambiente ligado' : 'Som ambiente desligado'); });
setAmbient(ambientOn);
// se ficou ligado da última vez, o browser só deixa tocar depois do primeiro gesto
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => ambient.resume());
document.addEventListener('visibilitychange', () => (document.hidden ? ambient.pause() : ambient.resume()));
renderAlertButtons();

// --------------------------------------------------- cena 3DGS opcional
let splat = null; let splatKey = '';
async function loadSplatScene(s) {
  const key = `${s.sceneFile}|${s.sceneScale}|${s.sceneRotY}|${s.sceneFlip}`;
  office.lowpoly.visible = !(s.sceneFile && s.hideLowPoly);
  if (key === splatKey) return; splatKey = key;
  if (splat) { scene.remove(splat); splat.dispose?.(); splat = null; }
  if (!s.sceneFile) return;
  try {
    const { SplatMesh, SparkRenderer } = await import('@sparkjsdev/spark');
    if (!loadSplatScene.spark) { loadSplatScene.spark = new SparkRenderer({ renderer }); scene.add(loadSplatScene.spark); }
    splat = new SplatMesh({ url: '/' + s.sceneFile });
    splat.scale.setScalar(s.sceneScale || 1);
    splat.rotation.set(s.sceneFlip ? Math.PI : 0, THREE.MathUtils.degToRad(s.sceneRotY || 0), 0);
    scene.add(splat);
    toast('Cena 3DGS carregada');
  } catch (e) { console.error(e); toast('Não consegui abrir a cena 3DGS: ' + e.message); }
}

// ----------------------------------------------------------- interface
function renderTop() {
  const vis = visibleProjects();
  const wait = vis.filter((p) => p.attention === 'permission').length, bw = $('#btn-waiting');
  bw.hidden = !wait; bw.textContent = wait === 1 ? '1 precisa de ti' : `${wait} precisam de ti`;
  $('#brand-sub').textContent = state.sync.demo ? 'modo demonstração (dados fictícios)' : state.sync.ok ? `${state.projects.filter((p) => p.source === 'claude-code').length} do Claude Code, ${state.projects.filter((p) => p.source === 'chat').length} de chats` : 'Claude Code não encontrado';
  const wx = $('#mm-wx'), [icon, name] = WEATHER[weather.kind]; wx.hidden = !world.on; $('#mm-ico').textContent = world.on ? icon : ''; wx.innerHTML = `<b>${icon} ${name}</b> ${esc(weather.why)}`;
  updateSyncBadge();
}
let offline = false;
function updateSyncBadge(busy) {
  const el = $('#btn-sync');
  if (offline && !busy) { el.className = 'sync-state err'; $('#sync-text').textContent = 'servidor desligado'; el.title = 'O escritório não responde. Volta a abrir o iniciar.bat; a página liga-se sozinha.'; return; }
  el.className = 'sync-state ' + (busy ? 'busy' : state?.sync.ok ? 'ok' : 'err');
  $('#sync-text').textContent = busy ? 'a sincronizar…' : state?.sync.demo ? 'demonstração' : state?.sync.ok ? `sincronizado ${ago(state.sync.at)}` : 'sem Claude Code';
  el.title = state?.sync.error || 'Ler agora as sessões do Claude Code e a pasta inbox';
}
setInterval(() => updateSyncBadge(), 5000);
$('#btn-waiting').addEventListener('click', () => { const p = visibleProjects().filter((x) => x.attention === 'permission').sort((a, b) => (a.attentionSince || 0) - (b.attentionSince || 0))[0]; if (p) select(p.id); });

function initials(n) { return n.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase(); }

// minutos de atividade por dia (para a linha temporal)
function dayBuckets(p, days) {
  const out = new Array(days).fill(0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (const [a, b] of p.timeline || []) {
    const idx = days - 1 - Math.floor((today.getTime() + 86400_000 - 1 - a) / 86400_000);
    const start = new Date(a); start.setHours(0, 0, 0, 0);
    const i = days - 1 - Math.round((today - start) / 86400_000);
    if (i >= 0 && i < days) out[i] += Math.max(5, Math.min(8 * 60, (b - a) / 60_000));
    void idx;
  }
  return out;
}
// cores claras levam a inicial a escuro
const isPale = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(String(hex).slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b > .18; };
// a conversa em curso está perto do tamanho a que o Claude Code a costuma resumir
const memoryFull = (p) => p.live && p.memory?.pct >= 80;
function badgesFor(p) {
  const out = [];
  if (p.attention === 'permission') out.push(`<span class="chip attn">✋ precisa de ti${p.attentionSince ? ' há ' + Worker.waited(p.attentionSince) : ''}</span>`);
  else if (p.questions?.length) out.push(`<span class="chip reply" title="${esc(p.questions[0].text)}">💬 ${p.questions.length > 1 ? `${p.questions.length} perguntas` : 'fez-te uma pergunta'}</span>`);
  else if (p.attention === 'reply') out.push('<span class="chip reply">💬 à tua espera</span>');
  if (memoryFull(p)) out.push(`<span class="chip mem">memória a ${p.memory.pct}%</span>`);
  if (p.branchMoved) out.push(`<span class="chip stuck">🔀 agora em ${esc(p.branchMoved.to)}</span>`);
  if (p.clash) out.push(`<span class="chip stuck">🔧 duas sessões em ${esc(p.clash)}</span>`);
  if (p.stuck) out.push(`<span class="chip stuck">${p.stuck.kind === 'error' ? `🔁 mesmo erro ${p.stuck.n}×` : `⚠ encalhado há ${Worker.waited(p.stuck.since)}`}</span>`);
  else if (p.lastError) out.push('<span class="chip err">! erro</span>');
  if (p.note) out.push(`<span class="chip" title="${esc(p.note)}">📌 nota</span>`);
  if (p.subagents) out.push(`<span class="chip">${p.subagents} subagente${p.subagents > 1 ? 's' : ''}</span>`);
  if (p.deadlineTs && p.status !== 'done') {
    const d = daysTo(p.deadlineTs);
    out.push(`<span class="chip ${d <= 3 ? 'err' : ''}">⏰ ${d < 0 ? 'prazo passou' : d === 0 ? 'hoje' : d + ' d'}</span>`);
  }
  return out.join('');
}

function renderRoster() {
  const list = $('#roster-list');
  const off = (p) => p.hidden || p.short;
  // quem espera uma autorização há mais tempo fica no topo; o resto mantém a ordem do servidor
  const waiting = (p) => (p.attention === 'permission' && !off(p) ? p.attentionSince || Date.now() : Infinity);
  const ps = state.projects.filter((p) => showHidden || !off(p)).sort((a, b) => { const x = waiting(a), y = waiting(b); return x === y ? 0 : x - y; });
  const nOff = state.projects.filter(off).length;
  $('#hidden-count').textContent = nOff ? `(${nOff})` : ''; $('#toggle-hidden').hidden = !nOff && !showHidden;
  $('#roster-count').textContent = ps.length ? `${ps.length} ${ps.length === 1 ? 'projeto' : 'projetos'}` : '';
  const card = (p) => {
    const lk = look(p), b = badgesFor(p), why = p.hidden ? 'escondido por ti' : p.short ? `pouca atividade (${p.activeMinutes || 0} min)` : '';
    const doing = why || p.currentTask || p.nextStep || p.activity || '';
    return `<li class="card ${p.id === selected ? 'selected' : ''} ${off(p) ? 'is-hidden' : ''}" data-id="${esc(p.id)}">
      <div class="av ${isPale(lk.accent || lk.shirt) ? 'pale' : ''}" style="background:${esc(lk.accent || lk.shirt)}" aria-hidden="true">${esc(initials(lk.name))}</div>
      <div class="card-top"><button type="button" class="card-name" title="${esc(p.displayName)}">${esc(p.displayName)}</button>${p.progress.total ? `<span class="count" title="tarefas feitas">${p.progress.done}/${p.progress.total}</span>` : ''}</div>
      <p class="doing"><b>${esc(lk.name)}</b> ${esc(doing)}</p>
      ${b ? `<div class="chips-row">${b}</div>` : ''}
      ${p.progress.total && !off(p) ? `<div class="bar"><span style="width:${p.progress.pct}%;background:${STATUS_COLORS[p.status]}"></span></div>` : ''}
      ${off(p) ? `<button class="card-act show" data-show="${esc(p.id)}" title="Voltar a pôr no escritório">Mostrar</button>` : `<button class="card-act rm" data-rm="${esc(p.id)}" title="${p.source === 'chat' ? 'Remover este projeto' : 'Tirar do escritório (as sessões do Claude Code não são apagadas)'}" aria-label="Tirar ${esc(p.displayName)} do escritório">×</button>`}
    </li>`;
  };
  // por grupos: primeiro quem precisa de ti
  const groups = [['Precisam de ti', 'attn', (p) => p.attention === 'permission'], ['A trabalhar', 'working', (p) => p.status === 'working'], ['Em pausa', 'paused', (p) => p.status === 'paused'], ['Sem tarefas', 'idle', (p) => p.status === 'idle'], ['Concluídos', 'done', () => true]];
  const left = new Set(ps.filter((p) => !off(p))), focus = list.contains(document.activeElement) && document.activeElement.className === 'card-name' && document.activeElement.closest('.card').dataset.id;
  list.innerHTML = groups.map(([name, kind, is]) => { const g = [...left].filter(is); for (const p of g) left.delete(p); return g.length ? `<li class="group ${kind}"><h3>${name}</h3><span>${g.length}</span></li>${g.map(card).join('')}` : ''; }).join('')
    + (ps.some(off) ? `<li class="group"><h3>Escondidos</h3><span>${ps.filter(off).length}</span></li>${ps.filter(off).map(card).join('')}` : '');
  if (focus) [...list.querySelectorAll('.card')].find((c) => c.dataset.id === focus)?.querySelector('.card-name').focus({ preventScroll: true });
  const empty = !state.projects.length;
  $('#roster-empty').hidden = !empty;
  $('#empty-path').textContent = state.sync.ok ? `A ler ${state.sync.root}` : state.sync.error;
}
async function removeProject(id) {
  const p = state.projects.find((x) => x.id === id); if (!p) return;
  if (p.source === 'chat') {
    if (!confirm(`Remover "${p.displayName}" do escritório? (o chat em si não é apagado)`)) return;
    if (!await save('DELETE', `/api/projects/${id}`, null, 'Projeto removido')) return;
  } else {
    if (!await save('PUT', `/api/projects/${id}`, { hidden: true }, 'Tirado do escritório. As sessões do Claude Code não foram apagadas; podes voltar a mostrá-lo em “escondidos”.')) return;
  }
  if (selected === id) closeDrawer();
}
$('#roster-list').addEventListener('click', (e) => {
  const rm = e.target.closest('[data-rm]'); if (rm) { e.stopPropagation(); removeProject(rm.dataset.rm); return; }
  const sh = e.target.closest('[data-show]'); if (sh) { e.stopPropagation(); save('PUT', `/api/projects/${sh.dataset.show}`, { hidden: false, keep: true }, 'De volta ao escritório'); return; }
  const li = e.target.closest('.card'); if (li) select(li.dataset.id, true);
});
$('#show-hidden').addEventListener('change', (e) => { showHidden = e.target.checked; renderRoster(); });

// ------------------------------------------------------------- seleção
let camGoal = null, camDist = null, camPos = null; // camPos: posição exata da câmara (cidade)
controls.addEventListener('start', () => { if (camPos) camGoal = camPos = null; });
// a câmara voa até uma divisão (placa por cima da porta ou mini-mapa)
function flyToRoom(r) { camPos = null; camGoal = new THREE.Vector3((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2); camDist = 16; }
office.onRoomClick = flyToRoom;
function flyToSquare() { const r = office.square, x = (r.x0 + r.x1) / 2; flyTo({ target: new THREE.Vector3(x, 2.2, r.z0 + 1.2), pos: new THREE.Vector3(x + .3, 6.2, r.z0 + 12.5) }); }
function flyTo({ target, pos }) { camGoal = target; camPos = pos; camDist = null; }
function flyToTower(id) { const v = world.on && world.viewOf(id); if (v) flyTo(v); }
// a cidade vista do miradouro, por cima do escritório
function flyToCity() {
  if (!world.on) return toast('A cidade está desligada nas Definições.');
  const b = office.bounds, cx = (b.xMin + b.xMax) / 2;
  flyTo({ target: new THREE.Vector3(cx - 1, 2.5, b.zMin - 34), pos: new THREE.Vector3(cx + 7, 13, b.zMin + 6) });
}
// o cais visto do rio: o pescador, a praça e a estátua
function flyToRiver() {
  if (!world.on) return toast('A cidade está desligada nas Definições.');
  const v = world.riverView(); flyTo(v);
}
function flyToOverview() {
  const b = office.bounds; camPos = null;
  camGoal = new THREE.Vector3((b.xMin + b.xMax) / 2 - 1.4, 0, (b.zMin + b.zMax) / 2 + .4);
  camDist = overviewDist(camGoal, camera.position.clone().sub(controls.target).normalize());
}

// planta do canto: clicar numa sala ou numa pessoa leva a câmara até lá
createPlan({
  office, camera, controls, walking: () => walk.on, goRoom: flyToRoom, goPerson: (id) => select(id, true),
  goPoint: (p) => { camPos = null; camGoal = p; camDist = 14; },
  people: () => [...workers.values()].filter((w) => w.project).map((w) => ({ id: w.id, name: w.look.name, project: w.project.displayName, color: STATUS_COLORS[w.project.status] || '#8d8a86', urgent: w.project.attention === 'permission', pos: w.group.position })),
});
// o que está a ser escrito no painel grava-se ao sair do campo: sai-se dele antes de o painel mudar ou fechar
const leaveField = () => { if ($('#drawer').contains(document.activeElement)) document.activeElement.blur(); };
function select(id, focus) {
  if (replay.on) { const w = workers.get(id); if (w) { camPos = null; camGoal = w.group.position.clone(); } return; } // o painel mostra e grava o presente
  if (selected !== id) { leaveField(); $('#drawer').scrollTop = 0; }
  selected = id;
  for (const [wid, w] of workers) w.setSelected(wid === id);
  renderRoster(); renderDrawer(); $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false');
  if (focusId && focusId !== id) { focusId = id; applyFocus(); }
  const w = workers.get(id);
  if (w && focus !== false) { camPos = null; camGoal = w.group.position.clone(); }
  else if (!w && focus !== false) flyToTower(id); // acabado há dias: só está na cidade
}
function closeDrawer() {
  leaveField(); selected = null; $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true');
  for (const w of workers.values()) w.setSelected(false);
  if (focusId) { focusId = null; applyFocus(); }
  renderRoster();
}
$('#drawer-close').addEventListener('click', closeDrawer);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { if (focusId) { focusId = null; applyFocus(); renderDrawer(); } else closeDrawer(); } });

// modo foco: só o projeto escolhido fica à vista
function applyFocus() {
  document.body.classList.toggle('focus-mode', !!focusId);
  for (const [id, w] of workers) w.setOpacity(focusId && id !== focusId ? .15 : 1);
  for (const w of workers.values()) for (const it of w.interns) it.group.visible = !focusId || w.id === focusId;
}
function toggleFocus(id) {
  focusId = focusId === id ? null : id; applyFocus(); renderDrawer();
  const w = workers.get(id);
  if (focusId && w) { camPos = null; camGoal = w.group.position.clone(); camDist = 7; }
  else camDist = null;
}

let tab = 'tasks';
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  tab = b.dataset.tab;
  document.querySelectorAll('.tabs button').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', String(x === b)); });
  for (const t of ['tasks', 'custom', 'info']) $('#tab-' + t).hidden = t !== tab;
  renderDrawer();
  const body = $('.tab-body:not([hidden])'); $('#drawer').scrollTo({ top: body.offsetTop - b.parentElement.offsetHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); // os separadores sobem e o conteúdo fica com o painel todo
}));

function vscodeUrl(p) { return 'vscode://file/' + encodeURI(String(p).replace(/\\/g, '/').replace(/^\/?/, '')); }

// resumo para retomar um projeto: última tarefa, o que falta e os ficheiros mexidos
function resumeText(p) {
  const by = (st) => p.tasks.filter((t) => t.status === st).map((t) => t.title);
  const list = (title, items) => (items.length ? `\n${title}:\n${items.map((x) => `- ${x}`).join('\n')}\n` : '');
  const current = by('in_progress'), done = by('completed');
  return `Vamos retomar o projeto "${p.name}"${p.branch ? ` (branch ${p.branch})` : ''}.\n`
    + (current.length ? list('Estava a meio de', current) : list('Última tarefa concluída', p.completions?.length ? [p.completions[0].title] : done.slice(-1)))
    + list('Por fazer', by('pending'))
    + list('Já feito', done)
    + list('Próximo passo', p.nextStep ? [p.nextStep] : [])
    + list('Ficheiros mais mexidos', (p.topFiles || []).map((f) => f.file))
    + (p.lastPrompt ? `\nO meu último pedido foi: "${p.lastPrompt}"\n` : '')
    + (p.note ? `\nA minha nota sobre isto: ${p.note}\n` : '')
    + '\nConfirma primeiro o estado atual do projeto e diz-me por onde vais continuar.';
}
// `host`: onde pôr o campo temporário (dentro de um diálogo aberto, o resto da página está inativo)
async function copyText(text, host = document.body) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* tenta à moda antiga */ }
  const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
  host.append(ta); ta.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { ta.remove(); }
}

// linhas discretas do painel: coisas que convém saber, mas que não pedem nada agora
const PASSED = { testes: 'os testes passaram', build: 'o build passou' }, FORGOTTEN_MS = 30 * 60_000;
function quietNotes(p) {
  const out = [], c = p.checks;
  if (c?.changed) out.push(`${c.changed.n === 1 ? 'Mudou um ficheiro' : `Mudaram ${c.changed.n} ficheiros`} desde que ${PASSED[c.last.kind] || 'a verificação passou'}, ${ago(c.last.ts)}: ${c.changed.files.map((f) => `<span class="mono">${esc(f)}</span>`).join(', ')}${c.changed.n > c.changed.files.length ? '…' : ''}`);
  const old = (p.background || []).filter((b) => Date.now() - b.ts > FORGOTTEN_MS);
  if (old.length) out.push(`Ainda a correr em segundo plano: ${old.map((b) => `<span class="mono">${esc(b.label.replace(/^A correr /, ''))}</span> há ${Worker.waited(b.ts)}`).join(', ')}`);
  for (const x of (state.prs || []).filter((x) => x.projectId === p.id)) out.push(`PR por fechar: ${prLink(x)}, aberto ${ago(x.ts)}`);
  return out;
}
const prLink = (x) => { const name = `#${x.number}${x.title ? ' ' + esc(x.title) : ''}`; return x.repo ? `<a href="https://github.com/${esc(x.repo)}/pull/${x.number}" target="_blank" rel="noopener">${name}</a>` : name; };

function renderDrawer() {
  const p = state.projects.find((x) => x.id === selected); if (!p) return;
  const lk = look(p);
  renderDrawerHead(p);
  $('#d-name').textContent = p.displayName;
  $('#d-meta').textContent = p.source === 'chat' ? 'Projeto de um chat' : `${p.path}${p.branch ? ` (${p.branch})` : ''}`;
  const pct = p.progress.total ? p.progress.pct : (p.status === 'done' ? 100 : 0);
  $('#d-ring .val').style.strokeDashoffset = 97.4 * (1 - pct / 100);
  $('#d-ring .val').style.stroke = STATUS_COLORS[p.status];
  $('#d-ring span').textContent = p.progress.total ? pct + '%' : '—';
  $('#d-status').innerHTML = `<i style="background:${STATUS_COLORS[p.status]}"></i>${STATUS_LABELS[p.status]} <span>${p.live ? 'sessão ativa' : 'última atividade'} ${ago(p.lastActivity)}</span>`;
  $('#d-current').textContent = p.currentTask || p.nextStep || (p.lastPrompt ? '“' + p.lastPrompt + '”' : '');
  // avisos
  const notes = [];
  if (p.attention === 'permission') notes.push(['attn', `<b>À espera de ti${p.attentionSince ? ' há ' + Worker.waited(p.attentionSince) : ''}.</b> ${p.asking ? `<q>${esc(p.asking)}</q> Responde no terminal ou na app.` : 'O Claude Code fez uma pergunta ou pediu uma autorização. Vai ao terminal ou à app.'}`]);
  for (const q of p.questions || []) notes.push(['reply', `<b>Perguntou-te ${ago(q.ts)}:</b> <q>${esc(q.text)}</q> <button type="button" class="link" data-answered="${esc(q.id)}">Já tratei disto</button>`]);
  if (p.attention === 'reply' && !p.questions?.length) notes.push(['reply', '<b>Terminou a resposta</b> e está à espera da tua próxima mensagem.']);
  if (p.stuck) notes.push(['stuck', esc(stuckText(p)) + ' Vale a pena ir ver a sessão.']);
  if (p.clash) notes.push(['stuck', `<b>Duas sessões estão a mexer em ${esc(p.clash)}.</b> Uma pode apagar o trabalho da outra: deixa uma acabar primeiro.`]);
  if (p.branchMoved) notes.push(['stuck', `<b>Outra sessão mudou esta pasta de ${esc(p.branchMoved.from)} para ${esc(p.branchMoved.to)}.</b> “${esc(p.branchMoved.title)}” estava em ${esc(p.branchMoved.from)}: antes do próximo commit, confirma o ramo.`]);
  if (p.lastError) notes.push(['err', `<b>Um comando falhou</b> (${esc(p.lastError.tool)}) ${ago(p.lastError.ts)}.`]);
  if (memoryFull(p)) notes.push(['info', `<b>A memória desta conversa está a ${p.memory.pct}%.</b> Quando encher, o Claude resume-a e pode perder pormenores. Se vais mudar de assunto, começa uma conversa nova: o botão “Retomar onde paraste” copia-te um resumo.`]);
  if (p.subagents) notes.push(['info', `${p.subagents} subagente${p.subagents > 1 ? 's' : ''} a trabalhar em paralelo.`]);
  notes.push(...quietNotes(p).map((t) => ['quiet', t]));
  $('#d-alerts').innerHTML = notes.map(([k, t]) => `<p class="alert ${k}">${t}</p>`).join('');
  $('#d-alerts').querySelectorAll('[data-answered]').forEach((b) => b.addEventListener('click', () => perguntas.dismiss(b.dataset.answered)));
  // ações rápidas
  $('#d-actions').innerHTML = `${p.status !== 'done' ? '<button class="btn small primary" id="d-resume" title="Copia um resumo do projeto, pronto a colar no Claude Code">Retomar onde paraste</button>' : ''}
    ${p.source === 'claude-code' && p.path && !state.sync.demo ? `<a class="btn small" href="${esc(vscodeUrl(p.path))}" title="Abre a pasta no Visual Studio Code (o browser pede confirmação)">Abrir no VS Code</a>` : ''}
    ${p.source === 'claude-code' ? '<button class="btn small" id="d-pc" title="O que está no ecrã deste trabalhador">Ver o computador</button>' : ''}
    <button class="btn small ${focusId === p.id ? 'on' : ''}" id="d-focus">${focusId === p.id ? 'Sair do modo foco' : 'Modo foco'}</button>
    ${world.on ? '<button class="btn small" id="d-city" title="O edifício deste projeto">Cidade</button>' : ''}`;
  $('#d-pc')?.addEventListener('click', () => computador.open(p.id));
  $('#d-city')?.addEventListener('click', () => flyToTower(p.id));
  $('#d-resume')?.addEventListener('click', async () => {
    toast(await copyText(resumeText(p)) ? 'Resumo copiado. Cola-o no Claude Code para continuar.' : 'O browser não deixou copiar o resumo.');
  });
  $('#d-focus').addEventListener('click', () => toggleFocus(p.id));
  renderNote(p);
  if (tab === 'tasks') renderTasks(p);
  if (tab === 'custom') renderCustom(p, lk);
  if (tab === 'info') renderInfo(p);
}

// nota do utilizador: grava sozinha e não é redesenhada enquanto se escreve
const noteEl = $('#d-note'), noteWait = new Map(); // id -> { timer, text } por gravar
function saveNote(id) {
  const w = noteWait.get(id); if (!w) return;
  clearTimeout(w.timer);
  api('PUT', `/api/projects/${id}`, { note: w.text }).catch((e) => toast('Não consegui guardar a nota: ' + e.message)).finally(() => { if (noteWait.get(id) === w) noteWait.delete(id); });
}
noteEl.addEventListener('input', () => {
  const id = noteEl.dataset.id; clearTimeout(noteWait.get(id)?.timer);
  noteWait.set(id, { text: noteEl.value, timer: setTimeout(() => saveNote(id), 700) });
});
noteEl.addEventListener('blur', () => saveNote(noteEl.dataset.id));
function renderNote(p) {
  if (noteEl.dataset.id === p.id && (document.activeElement === noteEl || noteWait.has(p.id))) return;
  noteEl.dataset.id = p.id; noteEl.value = noteWait.get(p.id)?.text ?? p.note ?? '';
}

const TASK_LABELS = { pending: 'por fazer', in_progress: 'em curso', completed: 'feita' };
// o estado chega de poucos em poucos segundos: um separador só se refaz se mudou, e nunca por baixo de quem está a escrever nele
function fillTab(el, p, html) {
  const same = el.dataset.id === p.id;
  if (same && (el._html === html || (el.contains(document.activeElement) && document.activeElement.matches('input, select, textarea')))) return false;
  el.dataset.id = p.id; el._html = html; el.innerHTML = html; return true;
}

function renderTasks(p) {
  const el = $('#tab-tasks');
  const order = { in_progress: 0, pending: 1, completed: 2 };
  const editable = p.source === 'chat';
  let html = '';
  if (!p.tasks.length) {
    html += `<p class="hint">${p.source === 'chat' ? 'Este projeto ainda não tem tarefas.' : 'Nenhuma lista de tarefas nas sessões recentes. O que o Claude Code fez aparece em baixo, em “Atividade recente”.'}</p>`;
  } else {
    const ts = [...p.tasks].sort((a, b) => order[a.status] - order[b.status]);
    html += (p.tasksFromSession ? `<p class="hint" style="margin-bottom:8px">Da sessão: ${esc(p.tasksFromSession)}</p>` : '')
      + `<ul class="tasks ${editable ? 'editable' : ''}">${ts.map((t) => `<li class="${esc(t.status)}" data-tid="${esc(t.id)}"><span class="ck"></span><${editable ? `button type="button" aria-label="${esc(t.title)}, ${TASK_LABELS[t.status]}"` : 'span'} class="t">${esc(t.title)}${t.status === 'in_progress' && t.activeForm ? `<span class="af">${esc(t.activeForm)}</span>` : ''}</${editable ? 'button' : 'span'}></li>`).join('')}</ul>`
      + (editable ? '<p class="hint" style="margin-top:10px">Clica numa tarefa para mudar o estado (por fazer → em curso → feita).</p>' : '');
  }
  if (p.actions?.length) {
    html += `<p class="section-title">Atividade recente</p><ul class="activity">${p.actions.map((a) => `<li class="k-${a.kind}"><span>${esc(a.label)}</span><time>${ago(a.ts)}</time></li>`).join('')}</ul>`;
  } else if (p.lastPrompt) html += `<p class="section-title">Último pedido</p><p class="note">${esc(p.lastPrompt)}</p>`;
  if (p.completions?.length) html += `<p class="section-title">Concluídas há pouco</p><ul class="activity">${p.completions.map((c) => `<li class="k-done"><span>${esc(c.title)}</span><time>${ago(c.ts)}</time></li>`).join('')}</ul>`;
  const focused = el.dataset.id === p.id && el.contains(document.activeElement) ? document.activeElement.closest('[data-tid]')?.dataset.tid : null;
  if (!fillTab(el, p, html)) return;
  if (focused) el.querySelector(`[data-tid="${CSS.escape(focused)}"] button`)?.focus(); // quem usa o teclado fica na mesma tarefa
  if (editable) el.querySelectorAll('.tasks li').forEach((li) => li.addEventListener('click', async () => {
    const cycle = { pending: 'in_progress', in_progress: 'completed', completed: 'pending' };
    const tasks = p.tasks.map((t) => t.id === li.dataset.tid ? { ...t, status: cycle[t.status] } : t);
    await save('PUT', `/api/projects/${p.id}`, { tasks });
  }));
}

function timelineSvg(p) {
  const days = Math.min(30, state.settings.activeDays || 14);
  const b = dayBuckets(p, days); const max = Math.max(60, ...b);
  const W = 330, H = 70, bw = W / days;
  const lbl = (i) => { const d = new Date(); d.setDate(d.getDate() - (days - 1 - i)); return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }); };
  return `<svg class="timeline" viewBox="0 0 ${W} ${H + 16}" role="img" aria-label="Minutos de atividade por dia">
    ${b.map((v, i) => { const h = v ? Math.max(3, (v / max) * H) : 2; return `<rect x="${i * bw + 1}" y="${H - h}" width="${bw - 2}" height="${h}" rx="2" fill="${v ? STATUS_COLORS[p.status] : '#cfdaea'}"><title>${lbl(i)}: ${Math.round(v)} min</title></rect>`; }).join('')}
    <text x="0" y="${H + 13}" class="tl-t">${lbl(0)}</text><text x="${W}" y="${H + 13}" text-anchor="end" class="tl-t">hoje</text></svg>`;
}

function renderInfo(p) {
  const zones = [...new Set(state.projects.map((x) => x.zone).filter(Boolean))];
  const tok = p.tokens;
  const rows = [
    ['Origem', p.source === 'chat' ? 'Chat do Claude (importado)' : state.sync.demo ? 'Demonstração' : 'Claude Code'],
    p.path && ['Pasta', `<span class="mono">${esc(p.path)}</span>`],
    p.branch && ['Branch', esc(p.branch)],
    p.sessions && ['Sessões', `${p.sessions} nos últimos ${state.settings.activeDays} dias`],
    ['Última atividade', `${new Date(p.lastActivity).toLocaleString('pt-PT')} (${ago(p.lastActivity)})`],
    p.sessionTitle && ['Sessão recente', esc(p.sessionTitle)],
  ].filter(Boolean);
  const html = `
    ${p.description ? `<p class="section-title">Descrição</p><p class="note">${esc(p.description)}</p>` : ''}
    ${p.nextStep ? `<p class="section-title">Próximo passo</p><p class="note">${esc(p.nextStep)}</p>` : ''}
    <p class="section-title">Atividade nos últimos ${Math.min(30, state.settings.activeDays)} dias</p>${timelineSvg(p)}
    ${tok && (tok.input + tok.output) ? `<p class="section-title">Tokens usados</p>
      <div class="tokens"><div><b>${fmtTokens(tok.input + tok.cacheWrite)}</b><span>entrada</span></div><div><b>${fmtTokens(tok.output)}</b><span>saída</span></div><div><b>${fmtTokens(tok.cacheRead)}</b><span>da cache</span></div></div>
      <p class="hint">Contados a partir do que o Claude Code já guarda nas sessões, sem nenhum pedido extra.</p>` : ''}
    ${p.topFiles?.length ? `<p class="section-title">Ficheiros mais editados</p><ul class="activity">${p.topFiles.map((f) => `<li><button type="button" class="link mono" data-file="${esc(f.file)}" title="Que conversas mexeram neste ficheiro">${esc(f.file)}</button><time>${f.edits}×</time></li>`).join('')}</ul>` : ''}
    <p class="section-title">Organização</p>
    <div class="form-grid">
      <label>Nome no escritório<input type="text" id="f-dname" value="${esc(p.displayName)}" /></label>
      <div class="grid2">
        <label>Zona / sala<input type="text" id="f-zone" list="zones-list" value="${esc(p.zone)}" placeholder="Geral" maxlength="40" />
          <datalist id="zones-list">${zones.map((z) => `<option value="${esc(z)}">`).join('')}</datalist></label>
        <label>Prazo<input type="date" id="f-deadline" value="${/^\d{4}-\d{2}-\d{2}$/.test(p.deadline) ? esc(p.deadline) : ''}" /></label>
      </div>
      ${p.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(p.deadline) ? `<p class="hint">Prazo vindo do chat: ${esc(p.deadline)}</p>` : ''}
    </div>
    <p class="hint" style="margin-top:6px">Também podes arrastar o trabalhador para outra secretária ou zona.</p>
    <p class="section-title">Dados</p><dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${p.notes?.length ? `<p class="section-title">Notas</p>${p.notes.map((n) => `<p class="note">${esc(n)}</p>`).join('')}` : ''}
    ${p.links?.length || p.chatUrl ? `<p class="section-title">Ligações</p><ul class="link-list">${p.chatUrl ? `<li><a href="${esc(p.chatUrl)}" target="_blank" rel="noopener">Abrir o chat</a></li>` : ''}${(p.links || []).map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}</ul>` : ''}
    <div class="row-actions" style="margin-top:14px">
      ${p.hidden || p.short ? '<button class="btn" id="f-show">Mostrar no escritório</button>' : `<button class="btn danger" id="f-rm">${p.source === 'chat' ? 'Remover projeto' : 'Tirar do escritório'}</button>`}
    </div>`;
  if (!fillTab($('#tab-info'), p, html)) return;
  $('#f-dname').addEventListener('change', (e) => save('PUT', `/api/projects/${p.id}`, { displayName: e.target.value }));
  $('#f-zone').addEventListener('change', (e) => { const zone = e.target.value.trim(); seatOf.delete(p.id); save('PUT', `/api/projects/${p.id}`, { zone }, zone ? `Mudou para a zona “${zone}”` : 'De volta à zona geral'); });
  // só ao sair do campo, como na Agenda: ao escrever a data, cada tecla dispara um “change”
  $('#f-deadline').addEventListener('blur', ({ target: i }) => { if (i.value !== i.defaultValue && !i.validity.badInput) { i.defaultValue = i.value; save('PUT', `/api/projects/${p.id}`, { deadline: i.value }, i.value ? 'Prazo marcado' : 'Prazo retirado'); } });
  $('#f-show')?.addEventListener('click', () => save('PUT', `/api/projects/${p.id}`, { hidden: false, keep: true }, 'De volta ao escritório'));
  $('#f-rm')?.addEventListener('click', () => removeProject(p.id));
}

const workerSaves = new Map(); // id -> temporizador: mudar dois seguidos não perde o primeiro
function saveWorker(id, patch) {
  const p = state.projects.find((x) => x.id === id);
  p.worker = { ...(p.worker || {}), ...patch };
  const w = workers.get(id);
  if (w) { const lk = look(p); w.ready = w.setLook(lk).then(() => w.updateLabel(p)); }
  if ('decor' in patch || 'accent' in patch) { const s = seatOf.get(id), st = s && stationByKey.get(`${s.zone}#${s.seat}`); /* escondidos e arquivados não têm secretária */ const lk = look(p); st?.setDecor(lk.decor && lk.decor !== 'auto' ? lk.decor : (p.status === 'done' ? 'trofeu' : decorFor(p)), lk.accent || lk.shirt); }
  renderRoster(); renderDrawerHead(p);
  clearTimeout(workerSaves.get(id));
  workerSaves.set(id, setTimeout(() => save('PUT', `/api/workers/${id}`, p.worker), 350));
}
function renderDrawerHead(p) { const lk = look(p); $('#d-avatar').classList.toggle('pale', isPale(lk.accent || lk.shirt)); $('#d-avatar').style.background = lk.accent || lk.shirt; $('#d-avatar').textContent = initials(lk.name); $('#d-worker').textContent = `${lk.name}, ${lk.role}`; }

const portraits = createPortraits(renderer);
function renderCustom(p, lk) {
  const el = $('#tab-custom');
  const isHuman = lk.model === 'base_human';
  const html = `<div class="form-grid">
    <div class="grid2"><label>Nome<input type="text" id="c-name" value="${esc(lk.name)}" maxlength="32" /></label>
    <label>Função<input type="text" id="c-role" value="${esc(lk.role)}" maxlength="40" /></label></div>
    <label>Personagem<div class="models">${models.map((m) => `<button type="button" data-m="${m}" class="${m === lk.model ? 'active' : ''}" aria-pressed="${m === lk.model}" aria-label="Personagem ${MODEL_LABELS[m] || m}">${MODEL_LABELS[m] || m}</button>`).join('')}</div></label>
    <label>Acessório<div class="chips">${state.options.accessories.map((a) => `<button type="button" data-a="${a}" class="${a === (lk.accessory || 'nenhum') ? 'active' : ''}">${ACCESSORY_LABELS[a] || a}</button>`).join('')}</div></label>
    <label>Objeto na secretária<div class="chips">${state.options.decor.map((a) => `<button type="button" data-d="${a}" class="${a === (lk.decor || 'auto') ? 'active' : ''}">${DECOR_LABELS[a] || a}</button>`).join('')}</div></label>
    ${isHuman ? `<div class="colors">${[['skin', 'Pele'], ['hair', 'Cabelo'], ['shirt', 'Camisola'], ['pants', 'Calças']].map(([k, l]) => `<label class="color"><input type="color" data-c="${k}" value="${lk[k]}" />${l}</label>`).join('')}</div>`
      : `<div class="colors"><label class="color"><input type="color" data-c="tint" value="${lk.tint || '#ffffff'}" />Tom da roupa</label>
         <label>Intensidade<input type="range" min="0" max="1" step=".05" id="c-tint" value="${lk.tintAmount || 0}" /></label></div>
         <p class="hint">As personagens “M/F” têm roupa desenhada; escolhe <b>Cores</b> para mudar pele, cabelo e roupa à mão.</p>`}
    <label class="color"><input type="color" data-c="accent" value="${lk.accent || '#d9774b'}" />Cor de destaque (acessório, objeto, avatar)</label>
    <div class="row-actions"><button class="btn ghost" id="c-reset" type="button">Repor aparência original</button></div>
  </div>`;
  if (!fillTab(el, p, html)) return;
  const now = () => state.projects.find((x) => x.id === p.id) || p, again = () => renderCustom(now(), look(now())); // `p` pode já ser de um estado antigo
  portraits(el);
  $('#c-name').addEventListener('input', (e) => saveWorker(p.id, { name: e.target.value || lk.name }));
  $('#c-role').addEventListener('input', (e) => saveWorker(p.id, { role: e.target.value }));
  el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { saveWorker(p.id, { model: b.dataset.m }); again(); }));
  el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { saveWorker(p.id, { accessory: b.dataset.a }); again(); }));
  el.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { saveWorker(p.id, { decor: b.dataset.d }); again(); }));
  el.querySelectorAll('[data-c]').forEach((i) => i.addEventListener('input', () => {
    const patch = { [i.dataset.c]: i.value };
    if (i.dataset.c === 'tint' && !(look(now()).tintAmount > 0)) { patch.tintAmount = .6; const r = $('#c-tint'); if (r) r.value = .6; }
    saveWorker(p.id, patch);
  }));
  $('#c-tint')?.addEventListener('input', (e) => saveWorker(p.id, { tintAmount: Number(e.target.value) }));
  $('#c-reset').addEventListener('click', async () => {
    clearTimeout(workerSaves.get(p.id)); if (!await save('PUT', `/api/workers/${p.id}`, { reset: true })) return;
    const q = now(); q.worker = null; const w = workers.get(p.id); if (w) { w.ready = w.setLook(look(q)); }
    renderDrawer();
  });
}

// -------------------------------------------------------- sincronização
$('#btn-sync').addEventListener('click', async () => {
  updateSyncBadge(true);
  try { await applyState(await api('POST', '/api/sync')); toast('Sincronizado'); } catch (e) { toast(e.message); updateSyncBadge(); }
});

function connect() {
  const es = new EventSource('/api/events');
  let lastRev = -1;
  es.addEventListener('state', (ev) => {
    const st = JSON.parse(ev.data);
    if (st.rev === lastRev && state) { state.sync = st.sync; updateSyncBadge(); return; }
    lastRev = st.rev; applyState(st);
  });
  es.onopen = () => { offline = false; lastRev = -1; updateSyncBadge(); }; // um servidor reiniciado volta a contar do princípio
  es.onerror = () => { offline = true; updateSyncBadge(); };
}

// ------------------------------------------------------ jornal do dia
const dlgJournal = $('#dlg-journal');
function renderJournal() {
  const day = (title, d) => {
    if (!d.projects.length) return `<section><h3>${title}</h3><p class="hint">Sem atividade registada.</p></section>`;
    const time = (ts) => new Date(ts).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    const tk = d.tokens;
    return `<section><h3>${title}</h3>
      <p class="lead"><b>${d.done}</b> ${d.done === 1 ? 'tarefa concluída' : 'tarefas concluídas'} em <b>${d.projects.length}</b> ${d.projects.length === 1 ? 'projeto' : 'projetos'}</p>
      ${d.tasks.length ? `<ul class="activity">${d.tasks.map((t) => `<li class="k-done"><span>${esc(t.title)} <em>${esc(t.project)}</em></span><time>${time(t.ts)}</time></li>`).join('')}</ul>${d.done > d.tasks.length ? `<p class="hint">e mais ${d.done - d.tasks.length}</p>` : ''}` : ''}
      <p class="section-title">Projetos tocados</p>
      <div class="chips">${d.projects.map((p) => `<button type="button" data-project="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>
      ${d.files.length ? `<p class="section-title">Ficheiros mais mexidos</p><ul class="activity">${d.files.map((f) => `<li class="k-edit"><span><span class="mono">${esc(f.file)}</span> <em>${esc(f.project)}</em></span><time>${f.edits}×</time></li>`).join('')}</ul>` : ''}
      ${tk.input + tk.output ? `<p class="section-title">Tokens</p><div class="tokens"><div><b>${fmtTokens(tk.input)}</b><span>entrada</span></div><div><b>${fmtTokens(tk.output)}</b><span>saída</span></div><div><b>${fmtTokens(tk.cacheRead)}</b><span>da cache</span></div></div>` : ''}
    </section>`;
  };
  $('#journal-date').textContent = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const prs = state.prs || [];
  $('#journal-body').innerHTML = (prs.length ? `<section class="prs"><h3>PRs por fechar</h3><ul class="activity">${prs.map((x) => `<li><span>${prLink(x)} <em>${esc(x.project)}</em></span><time>${ago(x.ts)}</time></li>`).join('')}</ul><p class="hint">Os que o Claude abriu. Se fundires um no site do GitHub, sai daqui depois do próximo pull.</p></section>` : '') + day('Hoje', state.journal.today) + day('Ontem', state.journal.yesterday);
}
function openJournal() {
  // servidor antigo ainda a correr: não há jornal até ser reiniciado
  if (!state?.journal) return toast('Reinicia o servidor para teres o jornal.');
  renderJournal(); dlgJournal.showModal();
}
$('#btn-journal').addEventListener('click', openJournal);
$('#journal-close').addEventListener('click', () => dlgJournal.close());
$('#journal-body').addEventListener('click', (e) => { const b = e.target.closest('[data-project]'); if (b) { dlgJournal.close(); select(b.dataset.project); } });

// ------------------------------------ agenda, ritmo, pesquisa, pomodoro e cinema
function agendaProjects() {
  return visibleProjects().map((p) => ({ id: p.id, name: p.displayName, color: look(p).accent || look(p).shirt, deadlineTs: p.deadlineTs, done: p.status === 'done' }));
}
const agenda = createAgenda({
  get: () => ({ projects: agendaProjects(), days: state.stats.days }), onSelect: (id) => select(id),
  setDeadline: (id, deadline) => api('PUT', `/api/projects/${id}`, { deadline }).then(() => toast(deadline ? 'Prazo marcado' : 'Prazo retirado')).catch((e) => toast(e.message)),
});
const ritmo = createRitmo({ get: () => state.stats, onSelect: (id) => select(id) });
const energia = createEnergia({ get: () => state.energy, onSelect: (id) => select(id) });
const perguntas = createPerguntas({ get: () => (state ? visibleProjects() : []), onSelect: (id) => select(id), onChange: () => applyState(state) });
const openEnergia = () => (state?.energy ? energia.open() : toast('Reinicia o servidor para veres a energia.'));
const arquivo = createArquivo({ copy: copyText, toast, colorOf: (id) => { const p = visibleProjects().find((x) => x.id === id); return p ? look(p).accent || look(p).shirt : null; }, onProject: (id) => select(id, true) });
const openArquivo = (q) => arquivo.open(q);
$('#drawer').addEventListener('click', (ev) => { const b = ev.target.closest('[data-file]'); if (b) openArquivo(b.dataset.file); });
const needStats = (open) => () => (state?.stats ? open() : toast('Reinicia o servidor para teres a agenda e o ritmo.'));
const openAgenda = needStats(agenda.open), openRitmo = needStats(ritmo.open);
$('#btn-agenda').addEventListener('click', openAgenda); $('#btn-ritmo').addEventListener('click', openRitmo);
const pomodoro = createPomodoro({ announce: (title, body) => notify(title, body, 'done', '') });
const cinema = createCinema({
  shots: () => [
    ...visibleProjects().filter((p) => workers.has(p.id) && (p.status === 'working' || p.attention)).map((p) => ({
      title: p.displayName, urgent: p.attention === 'permission', dist: 9, pos: () => (workers.get(p.id)?.group.position || controls.target).clone().setY(0),
      sub: `${look(p).name}, ${p.attention === 'permission' ? 'precisa de ti' : p.currentTask || STATUS_LABELS[p.status]}`,
    })),
    ...office.rooms.map((r) => ({ title: r.name, sub: roomCount(r), dist: 12, pos: () => new THREE.Vector3((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2) })),
    ...(world.on && world.towers.size ? [{ title: 'A cidade', sub: weather.why, dist: 34, pos: () => new THREE.Vector3((office.bounds.xMin + office.bounds.xMax) / 2, -6, office.bounds.zMin - 14) }] : []),
  ],
  fly: (pos, dist) => { camPos = null; camGoal = pos; camDist = dist; },
  onChange: (on) => { controls.autoRotate = on; controls.autoRotateSpeed = .7; if (on) closeDrawer(); else flyToOverview(); },
});
function roomCount(r) { const n = [...workers.values()].filter((w) => office.roomAt(w.group.position) === r).length; return n ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'} cá dentro` : 'sem ninguém agora'; }
const talk = createTalk({ workers: () => [...workers.values()], near: (p) => p.distanceTo(camera.position), weather: () => weather.kind, quiet: () => replay.on || document.hidden || state?.settings.showLabels === false || !!focusId });
const radio = createRadio({ mood: () => { const v = visibleProjects(); return { working: v.filter((p) => p.status === 'working').length, sad: v.some((p) => p.lastError || p.stuck) }; } });
function toggleRadio() { const on = radio.toggle(); $('#mm-radio').setAttribute('aria-pressed', String(on)); toast(on ? 'Rádio ligada. Quanto mais gente a trabalhar, mais instrumentos.' : 'Rádio desligada'); }
const walk = createWalk({ scene, camera, canvas: renderer.domElement, office, talk, workers: () => [...workers.values()], onToggle: (on) => { controls.enabled = !on; if (on) { camera.clearViewOffset(); closeDrawer(); camGoal = camDist = camPos = null; } else setLens(); } });
const replay = createReplay({
  live: () => liveState, toast,
  apply: (st) => { applyState(st); },
  onTime: (h) => { replayHour = h; applyDayNight(); },
  onToggle: (on) => { document.body.classList.toggle('replaying', on); if (on) closeDrawer(); else applyState(liveState); },
});
const startReplay = () => { walk.stop(); replay.start(); };
// fotografia da cidade com o escritório à frente, sem balões
function shoot(w, h) {
  const b = office.bounds, cx = (b.xMin + b.xMax) / 2, cz = (b.zMin + b.zMax) / 2, span = b.xMax - b.xMin, cam = new THREE.PerspectiveCamera(34, w / h, .2, 700);
  cam.position.set(cx + span * .5, span * .62, cz + span * .95); cam.lookAt(cx, -3, cz - span * .22);
  const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), out = document.createElement('canvas'); out.width = w; out.height = h;
  world.dome.position.copy(cam.position); office.board.visible = false; sendScreens(true); batches.tick(0, cam); // o quadro tem os nomes dos projetos
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, cam); out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  office.board.visible = true; batches.tick(0, camera); renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y); renderer.render(scene, camera);
  return out;
}
const postcard = createPostcard({ shoot, toast, info: () => ({ journal: liveState.journal.today, minutes: liveState.stats.days.at(-1).minutes, streak: liveState.stats.streak, streakCapped: liveState.stats.streakCapped, weather: weather.kind }) });
const openPostcard = needStats(postcard.open);
createDock([['#mm-overview', flyToOverview], ['#mm-city', flyToCity], ['#mm-walk', () => walk.start()], ['#mm-replay', startReplay], ['#mm-radio', toggleRadio, true], ['#mm-postal', openPostcard], ['#mm-tv', flyToSquare], ['#mm-roda', openRoda], ['#mm-farol', () => MONUMENTS.farol()], ['#mm-guarda', () => MONUMENTS.guarda()], ['#mm-igreja', () => MONUMENTS.igreja()]]);
const wheelNow = () => wheelItems(visibleProjects().map((p) => ({ ...p, color: look(p).accent || look(p).shirt })));
const roda = createRoda({ items: wheelNow, onPick: (id) => select(id), onSpin: (s) => office.frontRoom('largo')?.spin(s) });
function openRoda() { if (replay.on) return toast('Sai de “Rever o dia” para rodar.'); roda.open(); }
// farol, castelo e igreja: três edifícios da cidade com função (monumentos.js mostra-a na paisagem)
const waitingNow = () => visibleProjects().filter((p) => p.attention === 'permission').map((p) => ({ id: p.id, name: p.displayName, since: p.attentionSince })).sort((a, b) => (a.since || 0) - (b.since || 0));
const flyToMonument = (id) => () => { const v = world.on && world.monu.viewOf(id); if (v) flyTo(v); else toast('A cidade está desligada nas Definições.'); };
const farol = createFarol({ get: visibleProjects, onSelect: (id) => select(id), onView: flyToMonument('farol') });
const guarda = createGuarda({ get: () => ({ guard: state.guard, waiting: waitingNow() }), onSelect: (id) => select(id), onView: flyToMonument('guarda') });
const igreja = createConfessionario({ get: () => (state ? visibleProjects() : []), days: () => state?.settings.activeDays || 14, sound: () => soundOn, onSelect: (id) => select(id), onView: flyToMonument('igreja'), onChange: () => { if (state) { igreja.filter(state.projects); showMonuments(); } }, onRing: () => world.monu.ring() });
function showMonuments() { if (state) world.monu.set({ goal: state.replay ? null : farol.top(), waiting: waitingNow().length, confessed: state.replay ? 0 : igreja.count() }); }
const monument = (m) => () => (replay.on ? toast('Sai de “Rever o dia” para usar isto.') : state?.guard ? m.open() : toast('Reinicia o servidor para usares o farol, o castelo e a igreja.'));
const computador = createComputador({ get: (id) => state?.projects.find((p) => p.id === id), onSelect: (id) => select(id) });
const MONUMENTS = { farol: monument(farol), guarda: monument(guarda), igreja: monument(igreja) };
const palette = createPalette({
  items: () => [
    ...visibleProjects().map((p) => ({ kind: 'Projeto', label: p.displayName, hint: `${look(p).name}, ${STATUS_LABELS[p.status].toLowerCase()}`, color: STATUS_COLORS[p.status], run: () => select(p.id) })),
    ...office.rooms.map((r) => ({ kind: 'Sala', label: r.name, hint: 'Sala', color: r.color, run: () => flyToRoom(r) })),
    ...[['Vista geral', flyToOverview], ['Ver a cidade', flyToCity], ['Ir à beira-rio', flyToRiver], ['Passear a pé', () => walk.start()], ['Perguntas por responder', perguntas.open], ['Rever o dia', startReplay], ['Rádio', toggleRadio], ['Postal do dia', openPostcard], ['Telejornal da Pombo TV', tv.open], ['Ir ao largo', flyToSquare], ['Roda da sorte: o que faço agora?', openRoda], ['Mandar vir piza', () => { if (pizza.order()) flyToRoom(office.rooms.find((r) => r.id === 'rececao')); else toast('Já vem uma piza a caminho.'); }], ['Farol: por onde começo?', MONUMENTS.farol], ['Castelo: a guarda (pedidos e recusas)', MONUMENTS.guarda], ['Igreja: confessionário (o que o Claude não testou)', MONUMENTS.igreja], ['Agenda e prazos', openAgenda], ['Ritmo de trabalho', openRitmo], ['Energia: gasto de tokens', openEnergia], ['Arquivo: procurar conversas antigas', openArquivo], ['Chamar a gaivota', () => { if (!gull.come()) toast('A gaivota já anda por aí.'); }], ['Jornal do dia', openJournal], ['Pomodoro', pomodoro.open], ['Modo cinema', cinema.start],
      ['Sincronizar', () => $('#btn-sync').click()], ['Importar chat', () => $('#btn-import').click()], ['Definições', () => $('#btn-settings').click()]].map(([label, run]) => ({ kind: 'Ação', label, run })),
  ],
});
$('#btn-search').addEventListener('click', palette.open);

// ---------------------------------------------------------- importação
const dlgImport = $('#dlg-import');
$('#btn-import').addEventListener('click', () => { $('#import-msg').textContent = ''; dlgImport.showModal(); });
async function importText(text) {
  const msg = $('#import-msg');
  try {
    const j = JSON.parse(text);
    const r = await api('POST', '/api/import', j);
    msg.className = 'form-msg ok'; msg.textContent = `Adicionado ao escritório (${r.ids.length}).`;
    toast('Projeto do chat adicionado'); setTimeout(() => select(r.ids[0]), 600);
    return true;
  } catch (e) { msg.className = 'form-msg err'; msg.textContent = 'Não consegui importar: ' + e.message; return false; }
}
$('#import-form').addEventListener('submit', async (e) => {
  if (e.submitter?.value !== 'import') return;
  e.preventDefault();
  if (await importText($('#import-text').value)) { $('#import-text').value = ''; setTimeout(() => dlgImport.close(), 700); }
});
$('#file-input').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) { $('#import-text').value = await f.text(); } });
const dz = $('#drop-zone');
dz.addEventListener('dragover', () => dz.classList.add('over')); dz.addEventListener('dragleave', () => dz.classList.remove('over'));
let dragDepth = 0;
addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files') && !dlgImport.open) { dragDepth++; $('#dropping').hidden = false; } });
addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#dropping').hidden = true; } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault(); dragDepth = 0; $('#dropping').hidden = true;
  if (dlgImport.open) return;
  const f = e.dataTransfer?.files?.[0]; if (!f) return;
  if (!/\.json$/i.test(f.name)) return toast('Só ficheiros .json');
  try { const r = await api('POST', '/api/import', JSON.parse(await f.text())); toast('Projeto do chat adicionado'); setTimeout(() => select(r.ids[0]), 600); }
  catch (err) { toast('Não consegui importar: ' + err.message); }
});

// ----------------------------------------------------------- definições
const dlgSet = $('#dlg-settings'); const sf = $('#settings-form');
$('#btn-settings').addEventListener('click', () => {
  const s = state.settings;
  $('#season-select').innerHTML = Object.entries(SEASON_LABELS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  sf.elements.season.value = s.season || 'auto';
  for (const k of ['claudeDir', 'activeDays', 'syncIntervalSec', 'minMinutes', 'archiveDays', 'staleDays', 'stuckMin', 'sceneFile', 'sceneScale', 'sceneRotY']) sf.elements[k].value = s[k] ?? '';
  for (const k of ['showLabels', 'hideLowPoly', 'sceneFlip', 'demo', 'dayNight', 'pet', 'world', 'breaks']) sf.elements[k].checked = !!s[k];
  dlgSet.showModal();
});
sf.addEventListener('submit', async (e) => {
  if (e.submitter?.value !== 'save') return;
  const el = sf.elements, num = (i) => (i.value === '' ? undefined : Number(i.value)); // um número apagado fica como estava
  try {
    const wasDemo = state.settings.demo;
    const st = await api('PUT', '/api/settings', {
      claudeDir: el.claudeDir.value, activeDays: num(el.activeDays), minMinutes: num(el.minMinutes), archiveDays: num(el.archiveDays), staleDays: num(el.staleDays), stuckMin: num(el.stuckMin), syncIntervalSec: num(el.syncIntervalSec),
      showLabels: el.showLabels.checked, sceneFile: el.sceneFile.value, sceneScale: Number(el.sceneScale.value) || 1,
      sceneRotY: Number(el.sceneRotY.value) || 0, hideLowPoly: el.hideLowPoly.checked, sceneFlip: el.sceneFlip.checked,
      demo: el.demo.checked, dayNight: el.dayNight.checked, pet: el.pet.checked, world: el.world.checked, breaks: el.breaks.checked, season: el.season.value,
    });
    if (wasDemo !== st.settings.demo) { seatOf.clear(); seenCompletion.clear(); firstApply = true; }
    await applyState(st); applyDayNight();
    toast('Definições guardadas');
  } catch (err) { toast(err.message); }
});

// ------------------------------------------------- picking e arrastar
const ray = new THREE.Raycaster(); ray.layers.enable(BATCHED); const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const HOLD_MS = 350; // com o dedo, só se pega em alguém depois de o segurar
let downAt = null, dragging = null, dropTarget = null;
const endHold = () => { clearTimeout(dragging?.timer); dragging = null; };
const startDrag = () => {
  if (!dragging) return; if (walk.on || replay.on) return endHold();
  dragging.started = true; controls.enabled = false; document.body.classList.add('dragging');
  const w = workers.get(dragging.id); if (w) { w.path = []; w.mode = 'stand'; w.applyPose(); if (dragging.touch) { w.group.position.y = .25; navigator.vibrate?.(15); } }
};
const dropWorker = (d) => {
  controls.enabled = true; document.body.classList.remove('dragging'); dropTarget?.ring.scale.setScalar(1); dropTarget = null;
  const w = workers.get(d.id); if (w) w.group.position.y = 0; return w;
};
const setNdc = (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); };
const hitWorker = () => ray.intersectObjects([...workers.values()].filter((w) => w.opacity >= 1).map((w) => w.hit), false)[0];

const hitHotspot = () => { const h = office.hotspots.find((x) => ray.intersectObject(x.object, true).length && (x.action !== 'projeto' || x.id)); return h; };
// monitor de uma secretária com dono (os projetos de chats não têm computador)
const hitScreen = () => {
  if (replay.on) return null; const s = office.stations.find((x) => ray.intersectObject(x.display, false).length); if (!s) return null;
  const id = [...seatOf].find(([, v]) => v.zone === s.zone && v.seat === s.seat)?.[0]; return state?.projects.find((p) => p.id === id)?.source === 'claude-code' && workers.has(id) ? id : null;
};
const hitTower = () => (world.on ? ray.intersectObjects([...world.hits, ...world.monu.hits], false)[0] : null); // só conta se nada do escritório estiver à frente
const officeInFront = (hit) => ray.intersectObject(office.root, true).some((x) => x.distance < hit.distance);
const hitBlimp = () => blimp.group.visible && ray.intersectObject(blimp.group, true).length > 0;
const hitFisher = () => world.on && !walk.on && world.rua.hit && ray.intersectObject(world.rua.hit, false).length > 0;
const hitGull = () => gull.state === 'perch' && ray.intersectObject(gull.hit, false).length > 0;
const hitCat = () => cat.group.visible && ray.intersectObject(cat.hit, false).length > 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (walk.on) return;
  if (!e.isPrimary) { if (!dragging?.started) { endHold(); downAt = null; } return; } // segundo dedo: é a câmara
  downAt = [e.clientX, e.clientY];
  setNdc(e);
  const h = hitWorker();
  if (h && e.button === 0 && !replay.on) { dragging = { id: h.object.userData.workerId, started: false }; if (e.pointerType === 'touch') { dragging.touch = true; dragging.timer = setTimeout(startDrag, HOLD_MS); } }
});
addEventListener('pointermove', (e) => {
  if (walk.on || !e.isPrimary) return;
  setNdc(e);
  if (dragging && downAt) {
    if (!dragging.moved && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 7) {
      if (dragging.touch && !dragging.started) { endHold(); return; } // mexeu logo: é a câmara que anda
      dragging.moved = true; if (!dragging.started) startDrag();
    }
    if (dragging.moved) {
      const pt = new THREE.Vector3(); if (!ray.ray.intersectPlane(floorPlane, pt)) return;
      const w = workers.get(dragging.id); if (w) { w.group.position.set(pt.x, .25, pt.z); }
      const st = office.stationNear(pt);
      if (dropTarget && dropTarget !== st) dropTarget.ring.scale.setScalar(1);
      dropTarget = st; if (st) st.ring.scale.setScalar(1.35);
    }
    return;
  }
  if (e.target === renderer.domElement) renderer.domElement.style.cursor = hitWorker() ? 'grab' : hitScreen() || hitBlimp() || hitGull() || hitCat() || hitHotspot() || hitFisher() || hitTower() ? 'pointer' : '';
});
// o browser ficou com o gesto: volta tudo ao sítio, sem gravar
addEventListener('pointercancel', (e) => { if (!e.isPrimary) return; const d = dragging; endHold(); downAt = null; if (d?.started) dropWorker(d)?.teleport(); });
renderer.domElement.addEventListener('contextmenu', (e) => { if (dragging) e.preventDefault(); });
addEventListener('pointerup', async (e) => {
  if (!e.isPrimary) return;
  const d = dragging; endHold();
  if (d?.started) {
    const target = dropTarget, w = dropWorker(d);
    if (!d.moved) { downAt = null; w?.teleport(); select(d.id, false); return; } // toque demorado sem arrastar
    if (target && w && seatOf.has(d.id)) {
      const mine = seatOf.get(d.id);
      const other = [...seatOf].find(([id, v]) => id !== d.id && v.zone === target.zone && v.seat === target.seat)?.[0];
      const changes = [{ id: d.id, zone: target.zone, seat: target.seat }];
      if (other) changes.push({ id: other, zone: mine.zone, seat: mine.seat });
      for (const c of changes) { seatOf.set(c.id, { zone: c.zone, seat: c.seat }); const p = state.projects.find((x) => x.id === c.id); if (p) { p.zone = c.zone; p.seat = c.seat; } }
      w.placed = false;
      await applyState(state); if (!w.placed) w.teleport(); // o destino não mudou (está noutra sala): volta para lá
      api('PUT', '/api/seats', { seats: changes }).catch((err) => toast(err.message));
      toast(other ? 'Trocaram de secretária' : target.zone ? `Mudou para a zona “${target.zone}”` : 'Mudou de secretária');
    } else w?.teleport();
    downAt = null; return;
  }
  if (!downAt || e.target !== renderer.domElement || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) { downAt = null; return; }
  downAt = null;
  setNdc(e);
  const h = hitWorker();
  if (h) return select(h.object.userData.workerId, false);
  const pc = hitScreen(); if (pc) return computador.open(pc);
  if (hitBlimp()) return select(blimp.now.projectId);
  if (hitGull()) { gull.scare(); return; }
  if (hitCat()) { const id = cat.pet(); if (id) select(id, false); return; }
  const hs = hitHotspot();
  if (hs?.action === 'projeto') return select(hs.id, false);
  if (hs) return ({ jornal: openJournal, agenda: openAgenda, ritmo: openRitmo, radio: toggleRadio, energia: openEnergia, arquivo: openArquivo, telejornal: tv.open, roda: openRoda, cidade: flyToCity })[hs.action]();
  if (hitFisher()) { if (!world.rua.pull()) toast('Calma, que ainda agora puxou.'); return; }
  const tw = hitTower();
  if (tw?.object.userData.monument && !officeInFront(tw)) return MONUMENTS[tw.object.userData.monument]();
  if (tw && !officeInFront(tw)) { const id = tw.object.userData.project; select(id, false); flyToTower(id); return; }
  const st = ray.intersectObjects(office.stations.map((s) => s.group), true)[0];
  if (st) {
    let o = st.object; while (o && !o.name.startsWith('station-')) o = o.parent;
    const s = office.stations[Number(o?.name.slice(8))];
    const owner = s && [...seatOf].find(([, v]) => v.zone === s.zone && v.seat === s.seat);
    if (owner) return select(owner[0], false);
  }
});

addEventListener('resize', () => {
  if (walk.on) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } else setLens();
  renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------- ciclo
let lastT = performance.now(), odd = false;
renderer.setAnimationLoop(() => {
  const nowT = performance.now(); const dt = Math.min((nowT - lastT) / 1000, .1); lastT = nowT;
  cinema.tick(); replay.tick(dt); talk.tick(); walk.tick(dt);
  if (walk.on) camGoal = camPos = camDist = null; // a pé, a câmara é só de quem anda
  if (camPos) {
    const k = Math.min(1, dt * 2.6); camera.position.lerp(camPos, k); controls.target.lerp(camGoal, k);
    if (camera.position.distanceTo(camPos) < .05) camGoal = camPos = null;
  } else if (camGoal) {
    controls.target.lerp(camGoal, Math.min(1, dt * 3));
    if (camDist) { const off = camera.position.clone().sub(controls.target); const L = off.length(); off.setLength(L + (camDist - L) * Math.min(1, dt * 2.5)); camera.position.copy(controls.target).add(off); }
    if (controls.target.distanceTo(camGoal) < .02 && (!camDist || Math.abs(camera.position.distanceTo(controls.target) - camDist) < .05)) { camGoal = null; camDist = null; }
  }
  if (!walk.on) controls.update();
  // o ar: a cidade desvanece-se ao longe, e mais perto quando há nevoeiro (nunca tapa o escritório)
  world.tick(dt, camera);
  const away = world.on ? camera.position.distanceTo(world.dome.position.set(world.cx, 0, world.cz)) : 0; world.dome.position.copy(camera.position);
  if (world.on) { scene.fog.color.copy(world.fog); scene.fog.near = away + 24 - world.mist * 12; scene.fog.far = away + 200 - world.mist * 135; }
  else { scene.fog.color.set('#2a2622'); scene.fog.near = 42; scene.fog.far = 85; }
  const speed = replay.on ? 3 : 1;
  for (const w of workers.values()) w.update(dt * speed);
  cat.update(dt); pizza.update(dt); gull.update(dt);
  if (!walk.on || blimp.now) blimp.tick(dt, camera); // dentro do escritório não se via: espera pelo fim do passeio
  office.tickScreens(dt, camera.position);
  if (ambient.ready) {
    const copa = office.frontRoom('copa');
    ambient.tick([...workers.values()].filter((w) => w.typing).map((w) => ({ id: w.id, pos: w.group.position })), copa?.brewing ? copa.machinePos : null);
  }
  const far = camera.position.distanceTo(controls.target) > 30;
  document.body.classList.toggle('far', camera.position.distanceTo(controls.target) > 20);
  for (const w of workers.values()) w.labelEl.classList.toggle('compact', far && !walk.on && w.id !== selected);
  batches.tick(dt, camera); if ((odd = !odd)) renderer.shadowMap.needsUpdate = true;
  sendScreens(); renderer.render(scene, camera);
  labelRenderer.render(scene, camera); declutter();
});

// --------------------------------------------------------------- arranque
(async () => {
  try {
    const st = await api('GET', '/api/state');
    models = st.options.models;
    await preloadFurniture((f) => { $('#loading p').textContent = `A montar as secretárias… ${Math.round(f * 100)}%`; });
    await Promise.all(['mini_male_a', 'base_human'].map((m) => loadGLTF(`/models/characters/${m}.glb`)));
    await document.fonts.ready;
    await applyState(st);
    applyDayNight();
    world.settle(); batches.rebuild(); renderer.shadowMap.needsUpdate = true; warmUp(renderer, scene, camera); fitResolution(renderer, scene, camera);
    connect();
  } catch (e) {
    console.error(e);
    $('#loading p').textContent = 'Não consegui ligar ao servidor local. Está a correr o iniciar.bat?';
    return;
  }
  $('#loading').classList.add('gone');
  window.__office = { renderer, batches, scene, camera, controls, workers, office, ambient, cat, tv, pizza, gull, blimp, cinema, world, sky, replay, walk, talk, radio, postcard, shoot, flyToCity, flyToTower, flyToOverview, select, applyState, toggleFocus, seatOf, get state() { return state; } };
})();
