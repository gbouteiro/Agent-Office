// O confessionário da igreja: o que o Claude disse, nas respostas finais, que não testou ou não conseguiu confirmar.
// O servidor tira as frases das sessões (confessions); as absolvidas ficam guardadas no browser. Não é um aviso: não apita nem notifica.
import { $, esc, store } from './ui.js';
import { daysTo, waited } from './prazos.js';

const KEY = 'confissoes', DAY = 86400_000, ago = (ts) => { const d = -daysTo(ts); return d < 1 ? `há ${waited(ts)}` : d === 1 ? 'ontem' : `há ${d} dias`; };
// uma badalada curta e baixa, com os parciais desafinados do bronze
function toll(ctx) {
  const out = ctx.createGain(), t = ctx.currentTime + .03; out.gain.value = .05; out.connect(ctx.destination);
  for (const [k, v, s] of [[.5, .5, 1.8], [1, .7, 1.4], [1.19, .4, 1.1], [2, .3, .7], [2.74, .15, .4]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 392 * k;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + s); o.connect(g).connect(out); o.start(t); o.stop(t + s + .05);
  }
}

// get() → projetos à vista; days() → dias que o servidor lê; sound() → os sons estão ligados?; onChange() quando se absolve; onRing() faz abanar o sino
export function createConfessionario({ get, days, sound, onSelect, onView, onChange, onRing }) {
  const dlg = $('#dlg-confissoes'), body = $('#confissoes-body'); let ctx = null;
  // [id, data da confissão]; só se esquecem as que já saíram da janela que o servidor lê (uma lista vazia pode ser só o arranque)
  const load = () => { const l = store.get(KEY, []); return Array.isArray(l) ? l.filter((x) => Array.isArray(x)) : []; };
  const open = () => get().filter((p) => p.confessions?.length).sort((a, b) => b.confessions[0].ts - a.confessions[0].ts);
  const count = () => open().reduce((n, p) => n + p.confessions.length, 0);
  const render = () => {
    const l = open();
    body.innerHTML = l.length ? `<p class="lead">O Claude confessou, no fim das respostas, que não testou isto. A penitência é tua.</p>
      ${l.map((p) => `<section class="confissoes"><header><h3>${esc(p.displayName)}</h3><button type="button" class="btn small" data-open="${esc(p.id)}">Abrir o projeto</button>${p.confessions.length > 1 ? `<button type="button" class="btn small ghost" data-all="${esc(p.id)}">Absolver tudo</button>` : ''}</header>
        <ul class="linhas">${p.confessions.map((c) => `<li><div><p class="dito">${esc(c.text)}</p><p>${ago(c.ts)}</p></div><button type="button" class="btn small" data-ok="${esc(c.id)}">Já verifiquei</button></li>`).join('')}</ul></section>`).join('')}
      <p class="hint">São frases tiradas das respostas dos últimos ${days()} dias. Ficam aqui até dizeres que verificaste, e isso só fica guardado neste browser.</p>`
      : `<p>Nada a confessar: nos últimos ${days()} dias, o Claude não deixou nada por testar, ou já verificaste tudo.</p>`;
  };
  const absolve = (list) => {
    const from = Date.now() - (days() + 1) * DAY; store.set(KEY, [...load().filter((x) => x[1] > from), ...list.map((c) => [c.id, c.ts])]);
    onChange(); render(); onRing(); $('#confissoes-close').focus();
    if (sound()) try { ctx ||= new AudioContext(); ctx.resume().then(() => toll(ctx)).catch(() => {}); } catch { /* sem som */ }
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const { open: id, all, ok } = b.dataset;
    if (id) { dlg.close(); onSelect(id); } else absolve(get().flatMap((p) => (p.confessions || []).filter((c) => c.id === ok || p.id === all)));
  });
  $('#confissoes-close').addEventListener('click', () => dlg.close()); $('#confissoes-ver').addEventListener('click', () => { dlg.close(); onView(); });
  addEventListener('storage', (e) => { if (e.key === `escritorio.${KEY}`) { onChange(); if (dlg.open) render(); } }); // outro separador aberto
  return {
    open() { render(); if (!dlg.open) dlg.showModal(); }, refresh() { if (dlg.open && !body.contains(document.activeElement)) render(); }, count,
    // tira as já absolvidas, antes de o estado chegar ao resto da página
    filter(projects) { const done = new Set(load().map((x) => x[0])); if (done.size) for (const p of projects) if (p.confessions?.length) p.confessions = p.confessions.filter((c) => !done.has(c.id)); },
  };
}
