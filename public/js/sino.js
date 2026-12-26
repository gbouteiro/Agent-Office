// O sino da igreja: um alarme de uma só vez. Escolhe-se um projeto que está a trabalhar e o sino toca quando ele acabar o turno ou precisar de ti.
import { $, esc, store } from './ui.js';

const KEEP = 24 * 3600_000, QUIET = 10 * 60_000; // um projeto que desapareceu fica à espera um dia; sem fim de turno escrito, só ao fim de 10 min parado
export const canWatch = (p) => p.source === 'claude-code' && p.status === 'working' && !p.turnEnded && p.attention !== 'permission';

// alarms: [{ id, name, since }]. Devolve { keep, ring: [{ id, name, why }], late: [...] }; `late` = já tinha acabado quando o alarme foi posto (não toca)
export function checkAlarms(alarms, projects, now = Date.now()) {
  const out = { keep: [], ring: [], late: [] };
  for (const a of alarms) {
    const p = projects.find((x) => x.id === a.id), ring = (why) => out.ring.push({ ...a, name: p.displayName, why });
    if (!p) { if (now - a.since < KEEP) out.keep.push(a); }
    else if (p.attention === 'permission') ring('Precisa de ti.');
    else if (p.turnEnded > a.since) ring('Acabou o que estava a fazer.');
    else if (p.turnEnded) out.late.push(a);
    else if (p.status !== 'working' && now - p.lastActivity > QUIET) ring('Parou de trabalhar.');
    else out.keep.push(a);
  }
  return out;
}

const STROKES = 6, EVERY = 1.35;
export const RING_S = STROKES * EVERY + 1.5;
// sino de bronze: parciais desafinados entre si, os agudos a morrer primeiro
const PARTIALS = [[.5, .5, 4.5], [1, .7, 3.4], [1.19, .45, 2.6], [1.5, .28, 2], [2, .4, 1.7], [2.74, .2, 1], [4.07, .12, .55]];

// get() → projetos à vista; announce(título, texto, id) avisa; onChange() quando muda a lista; onRing() faz abanar o sino
export function createSino({ get, announce, toast, onChange, onRing, onView }) {
  const dlg = $('#dlg-sino'), body = $('#sino-body'); let ctx = null;
  const load = () => { const l = store.get('sino', []); return Array.isArray(l) ? l.filter((a) => a?.id && a.since) : []; };
  let alarms = load();
  const save = (l) => { alarms = l; store.set('sino', l); onChange(); };
  const wake = () => { try { ctx ||= new AudioContext(); return ctx.resume(); } catch { return Promise.reject(new Error('sem som')); } };
  const sound = () => {
    const asked = performance.now();
    wake().then(() => {
      if (performance.now() - asked > 1500) return; // o browser só deixou tocar muito depois: já não vem a propósito
      const out = ctx.createGain(); out.gain.value = .16; out.connect(ctx.destination);
      for (let i = 0; i < STROKES; i++) for (const [k, v, s] of PARTIALS) {
        const t = ctx.currentTime + .05 + i * EVERY, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 392 * k;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (i % 2 ? .8 : 1), t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + s); o.connect(g).connect(out); o.start(t); o.stop(t + s + .05);
      }
    }).catch(() => { /* sem som: fica o aviso escrito */ });
  };
  const ring = () => { onRing(); sound(); };
  const render = () => {
    const l = get(), on = new Set(alarms.map((a) => a.id)), free = l.filter((p) => canWatch(p) && !on.has(p.id));
    const li = (name, sub, btn) => `<li><div><b>${esc(name)}</b><p>${esc(sub)}</p></div>${btn}</li>`;
    body.innerHTML = `<p class="lead">O sino toca uma vez, quando o projeto acabar o que está a fazer ou precisar de ti.</p>
      ${alarms.length ? `<p class="section-title">Vai tocar para</p><ul class="linhas">${alarms.map((a) => { const p = l.find((x) => x.id === a.id); return li(p?.displayName || a.name, p?.currentTask || 'À espera de acabar', `<button type="button" class="btn small ghost" data-off="${esc(a.id)}">Tirar</button>`); }).join('')}</ul>` : ''}
      ${free.length ? `<p class="section-title">A trabalhar agora</p><ul class="linhas">${free.map((p) => li(p.displayName, p.currentTask || 'A trabalhar', `<button type="button" class="btn small primary" data-on="${esc(p.id)}">Tocar quando acabar</button>`)).join('')}</ul>` : alarms.length ? '' : '<p>Não há nenhum projeto a trabalhar agora.</p>'}
      <p class="hint">Esta página tem de ficar aberta para o sino se ouvir. Se a fechares, o alarme fica guardado e avisa quando voltares.</p>`;
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.off) save(alarms.filter((a) => a.id !== b.dataset.off));
    else { const p = get().find((x) => x.id === b.dataset.on); if (!p) return; wake().catch(() => {}); save([...alarms, { id: p.id, name: p.displayName, since: Date.now() }]); toast(`O sino toca quando ${p.displayName} acabar.`); }
    render(); $('#sino-close').focus();
  });
  $('#sino-close').addEventListener('click', () => dlg.close()); $('#sino-ouvir').addEventListener('click', ring); $('#sino-ver').addEventListener('click', () => { dlg.close(); onView(); });
  addEventListener('storage', (e) => { if (e.key === 'escritorio.sino') { alarms = load(); onChange(); if (dlg.open) render(); } }); // outro separador aberto
  return {
    open() { render(); if (!dlg.open) dlg.showModal(); }, refresh() { if (dlg.open && !body.contains(document.activeElement)) render(); },
    get armed() { return alarms; },
    // só com estados verdadeiros do servidor, nunca com os de “Rever o dia”
    check(projects) {
      if (!alarms.length) return; const r = checkAlarms(alarms, projects); if (r.keep.length === alarms.length) return;
      save(r.keep); for (const a of r.late) toast(`${a.name} já tinha acabado quando puseste o sino.`);
      if (r.ring.length) { ring(); for (const a of r.ring) announce(`O sino tocou por ${a.name}`, a.why, a.id); }
      if (dlg.open) render();
    },
  };
}
