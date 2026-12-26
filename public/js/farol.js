// O farol: “Por onde começo?”. Uma só sugestão, o motivo numa frase e até duas alternativas (as regras estão em prioridade.js).
import { $, esc } from './ui.js';
import { rank } from './prioridade.js';

export function createFarol({ get, onSelect, onView }) {
  const dlg = $('#dlg-farol'), body = $('#farol-body');
  const render = () => {
    const [top, ...rest] = rank(get());
    body.innerHTML = top ? `<div class="farol-top"><b>${esc(top.name)}</b><p>${esc(top.why)}</p><button type="button" class="btn primary" data-id="${esc(top.id)}">Abrir o projeto</button></div>
      ${rest.length ? `<p class="section-title">Depois</p><ul class="linhas">${rest.slice(0, 2).map((x) => `<li><div><b>${esc(x.name)}</b><p>${esc(x.why)}</p></div><button type="button" class="btn small" data-id="${esc(x.id)}">Abrir</button></li>`).join('')}</ul>` : ''}`
      : '<p>Nada à tua espera: não há pedidos, perguntas, erros, prazos perto nem projetos em pausa com tarefas por fazer.</p>';
  };
  body.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { dlg.close(); onSelect(b.dataset.id); } });
  $('#farol-close').addEventListener('click', () => dlg.close()); $('#farol-ver').addEventListener('click', () => { dlg.close(); onView(); });
  return { open() { render(); if (!dlg.open) dlg.showModal(); }, refresh() { if (dlg.open && !body.contains(document.activeElement)) render(); }, top: () => rank(get())[0] || null };
}
