// Pesquisa rápida (Ctrl+K): projetos, salas e ações, só com o teclado
import { $, esc } from './ui.js';

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// items() = [{ kind, label, hint, color, run }]
export function createPalette({ items }) {
  const dlg = $('#dlg-palette'), input = $('#palette-input'), list = $('#palette-list');
  let all = [], shown = [], cur = 0;
  const render = () => {
    const words = norm(input.value).split(/\s+/).filter(Boolean);
    shown = all.filter((i) => { const t = norm(`${i.kind} ${i.label} ${i.hint || ''}`); return words.every((w) => t.includes(w)); });
    // o que começa pelo que escreveste vem primeiro
    if (words[0]) shown.sort((a, b) => norm(b.label).startsWith(words[0]) - norm(a.label).startsWith(words[0]));
    cur = 0; draw();
  };
  const draw = () => {
    list.innerHTML = shown.map((i, n) => `<li role="option" id="pal-${n}" data-n="${n}" aria-selected="${n === cur}"><i style="background:${esc(i.color || 'transparent')}"></i><span>${esc(i.label)}</span><small>${esc(i.hint || i.kind)}</small></li>`).join('') || '<li class="none">Nada com esse nome.</li>';
    input.setAttribute('aria-activedescendant', shown.length ? `pal-${cur}` : '');
    list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  const run = (n) => { const i = shown[n]; if (!i) return; dlg.close(); i.run(); };
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (shown.length) { cur = (cur + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length; draw(); } }
    else if (e.key === 'Enter') { e.preventDefault(); run(cur); }
  });
  list.addEventListener('click', (e) => { const li = e.target.closest('[data-n]'); if (li) run(Number(li.dataset.n)); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  const open = () => { if (document.querySelector('dialog[open]')) return; all = items(); input.value = ''; render(); dlg.showModal(); input.focus(); };
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dlg.open) dlg.close(); else open(); } });
  return { open };
}
