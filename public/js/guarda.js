// A guarda do castelo: o que parou o Claude à porta nos últimos dias. O servidor só conta o que ficou escrito nas sessões (gateOf).
import { $, esc } from './ui.js';
import { waited } from './prazos.js';

const SECTIONS = [['wait', 'Esperaram por ti'], ['refused', 'Recusaste ou mandaste parar'], ['barred', 'Barrados pelas regras, sem te perguntar']];
const times = (n) => (n === 1 ? '1 vez' : `${n} vezes`);
const span = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : waited(0, ms); };

// get() → { guard, waiting: [{ id, name, since }] }
export function createGuarda({ get, onSelect, onView }) {
  const dlg = $('#dlg-guarda'), body = $('#guarda-body');
  const render = () => {
    const { guard, waiting } = get(), waits = guard.rows.filter((r) => r.kind === 'wait'), n = waits.reduce((a, r) => a + r.n, 0), ms = waits.reduce((a, r) => a + r.ms, 0), when = guard.days === 1 ? 'No último dia' : `Nos últimos ${guard.days} dias`;
    const row = (r) => `<tr><th scope="row"><span class="${r.cmd ? 'mono' : ''}">${esc(r.what)}</span><small>${r.projects.map((p) => esc(p.name)).join(', ')}</small></th><td>${times(r.n)}</td>${r.kind === 'wait' ? `<td>${r.timed ? span(r.ms) : 'não se sabe'}</td>` : ''}</tr>`;
    body.innerHTML = `${waiting.length ? `<div class="porta"><b>À porta agora</b><ul class="linhas">${waiting.map((p) => `<li><div><b>${esc(p.name)}</b><p>${p.since ? `à espera há ${waited(p.since)}` : 'à tua espera'}</p></div><button type="button" class="btn small" data-id="${esc(p.id)}">Abrir</button></li>`).join('')}</ul></div>` : ''}
      <p class="lead">${n ? `${when}, o Claude parou <b>${times(n)}</b> à tua espera${ms ? `, <b>${span(ms)}</b> ao todo` : ''}.` : `${when}, o Claude não ficou à tua espera.`}</p>
      ${SECTIONS.map(([kind, title]) => { const l = guard.rows.filter((r) => r.kind === kind); return l.length ? `<table class="guarda"><caption>${title}</caption><thead class="sr-only"><tr><th scope="col">O quê</th><th scope="col">Vezes</th>${kind === 'wait' ? '<th scope="col">Tempo à espera</th>' : ''}</tr></thead><tbody>${l.map(row).join('')}</tbody></table>` : ''; }).join('')}
      <p class="hint">Só entra o que o Claude Code deixou escrito nas sessões; uma ferramenta demorada não conta como pedido. Dos comandos veem-se as duas primeiras palavras.</p>`;
  };
  body.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { dlg.close(); onSelect(b.dataset.id); } });
  $('#guarda-close').addEventListener('click', () => dlg.close()); $('#guarda-ver').addEventListener('click', () => { dlg.close(); onView(); });
  return { open() { render(); if (!dlg.open) dlg.showModal(); }, refresh() { if (dlg.open && !body.contains(document.activeElement)) render(); } };
}
