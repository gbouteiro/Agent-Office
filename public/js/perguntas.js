// Perguntas por responder: aquilo com que o Claude acabou uma resposta e ficou sem seguimento.
// O servidor tira-as das sessões e retira-as quando há um pedido novo; as marcadas como tratadas ficam no browser.
import { $, esc, store } from './ui.js';
import { Worker } from './workers.js';

export function createPerguntas({ get, onSelect, onChange }) {
  const dlg = $('#dlg-perguntas'), body = $('#perguntas-body'), btn = $('#btn-perguntas');
  const all = () => get().flatMap((p) => (p.questions || []).map((q) => ({ ...q, p }))).sort((a, b) => b.ts - a.ts);
  const render = () => {
    const l = all();
    body.innerHTML = l.length ? `<ul>${l.map((q) => `<li><p class="q">${esc(q.text)}</p>
        <p class="from"><b>${esc(q.p.displayName)}</b>${q.title ? `, na conversa “${esc(q.title)}”` : ''}, há ${Worker.waited(q.ts)}</p>
        <div><button type="button" class="btn small" data-id="${esc(q.p.id)}">Ver o projeto</button><button type="button" class="btn small ghost" data-done="${esc(q.id)}">Já tratei disto</button></div></li>`).join('')}</ul>
      <p class="hint">Responde na própria conversa, no Claude Code. A pergunta sai daqui assim que escreveres lá, ou ao fim de 3 dias.</p>`
      : '<p class="hint">Não tens perguntas por responder.</p>';
  };
  const api = {
    // tira as que já foram marcadas como tratadas
    filter(projects) { const done = store.get('perguntas', []); if (done.length) for (const p of projects) if (p.questions?.length) p.questions = p.questions.filter((q) => !done.includes(q.id)); },
    dismiss(id) { store.set('perguntas', [...store.get('perguntas', []), id].slice(-200)); onChange(); },
    refresh() { const n = all().length; btn.hidden = !n; btn.textContent = n === 1 ? '1 pergunta' : `${n} perguntas`; if (dlg.open) render(); },
    open() { render(); if (!dlg.open) dlg.showModal(); },
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.id) { dlg.close(); onSelect(b.dataset.id); } else { api.dismiss(b.dataset.done); $('#perguntas-close').focus(); }
  });
  btn.addEventListener('click', api.open); $('#perguntas-close').addEventListener('click', () => dlg.close());
  return api;
}
