// Energia: gasto de tokens dos últimos 7 dias e por projeto (o contador do terraço, em grande).
import { $, esc, fmtTokens } from './ui.js';
import { energyFacts, ratioText } from './terraco.js';

export function createEnergia({ get, onSelect }) {
  const dlg = $('#dlg-energia'), body = $('#energia-body');
  const render = () => {
    const e = get(), { today, ratio, share } = energyFacts(e), max = (l) => Math.max(1, ...l.map((x) => x.used));
    const row = (label, x, m, attr = '') => `<tr><th scope="row">${attr ? `<button type="button" ${attr}>${label}</button>` : label}</th><td class="en-bar"><i style="width:${(x.used / m * 100).toFixed(1)}%"></i></td><td>${fmtTokens(x.used)}</td><td>${fmtTokens(x.cacheRead)}</td></tr>`;
    const table = (title, first, rows) => `<table class="energia"><caption>${title}</caption><thead><tr><th scope="col">${first}</th><td></td><th scope="col">gastos</th><th scope="col">da cache</th></tr></thead><tbody>${rows}</tbody></table>`;
    body.innerHTML = `<p class="lead"><b>${fmtTokens(today.used)}</b> tokens gastos hoje, ${ratioText(ratio)}. <b>${Math.round(share * 100)}%</b> da entrada veio da cache.</p>
      ${table('Últimos 7 dias', 'Dia', e.days.map((d) => row(esc(new Date(d.ts).toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric' })), d, max(e.days))).reverse().join(''))}
      ${e.projects.length ? table('Hoje, por projeto', 'Projeto', e.projects.map((p) => row(esc(p.name), p, max(e.projects), `data-id="${esc(p.id)}"`)).join('')) : ''}
      <p class="hint">“Gastos” junta a entrada nova e a saída. O habitual é a média dos outros dias com atividade desta semana. Só conta o Claude Code; os chats não trazem tokens.</p>`;
  };
  body.addEventListener('click', (ev) => { const b = ev.target.closest('[data-id]'); if (b) { dlg.close(); onSelect(b.dataset.id); } });
  $('#energia-close').addEventListener('click', () => dlg.close());
  return { open() { render(); dlg.showModal(); }, refresh() { if (dlg.open) render(); } };
}
