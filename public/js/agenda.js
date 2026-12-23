// Agenda: calendário do mês com os prazos de todos os projetos e a atividade de cada dia; os prazos marcam-se na lista ao lado
import { $, esc } from './ui.js';
import { daysTo, daysText } from './prazos.js';
import { HEAT } from './planeamento.js';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// get() = { projects: [{ id, name, color, deadlineTs, done }], days: stats.days }
export function createAgenda({ get, setDeadline, onSelect }) {
  const dlg = $('#dlg-agenda'), body = $('#agenda-body');
  let month = null;
  const render = () => {
    const { projects, days } = get(), y = month.getFullYear(), m = month.getMonth(), today = ymd(new Date());
    const title = month.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }); $('#agenda-month').textContent = title[0].toUpperCase() + title.slice(1);
    const active = new Map((days || []).map((d) => [ymd(new Date(d.ts)), d.minutes]));
    const due = new Map(); for (const p of projects) if (p.deadlineTs) { const k = ymd(new Date(p.deadlineTs)); due.set(k, [...(due.get(k) || []), p]); }
    const first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    const cells = Array.from({ length: Math.ceil((first + n) / 7) * 7 }, (_, i) => {
      const d = i - first + 1; if (d < 1 || d > n) return '<td class="off"></td>';
      const k = ymd(new Date(y, m, d)), min = active.get(k) || 0;
      return `<td class="${k === today ? 'today' : ''}"><span class="num">${d}</span>${min ? `<i class="act" style="width:${Math.min(100, min / 4.8)}%;background:${HEAT[3]}" title="${min} min de atividade"></i>` : ''}
        ${(due.get(k) || []).map((p) => `<button type="button" data-project="${esc(p.id)}" class="${p.done ? 'done' : ''}" style="--c:${esc(p.color)}" title="${esc(p.name)}">${esc(p.name)}</button>`).join('')}</td>`;
    });
    const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
    const list = [...projects].sort((a, b) => (a.done - b.done) || (a.deadlineTs || Infinity) - (b.deadlineTs || Infinity) || a.name.localeCompare(b.name, 'pt'));
    body.innerHTML = `<table class="cal"><thead><tr>${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>
      <div><p class="section-title">Prazos</p><ul class="due-list">${list.map((p) => {
        const d = p.deadlineTs ? daysTo(p.deadlineTs) : null;
        return `<li><button type="button" class="linkish" data-project="${esc(p.id)}">${esc(p.name)}</button><span class="${d !== null && d <= 3 && !p.done ? 'late' : ''}">${p.done ? 'concluído' : d === null ? 'sem prazo' : daysText(d)}</span>
          <input type="date" data-due="${esc(p.id)}" aria-label="Prazo de ${esc(p.name)}" value="${p.deadlineTs ? ymd(new Date(p.deadlineTs)) : ''}" /></li>`;
      }).join('')}</ul></div>`;
  };
  const move = (n) => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); render(); };
  $('#agenda-prev').addEventListener('click', () => move(-1)); $('#agenda-next').addEventListener('click', () => move(1));
  $('#agenda-close').addEventListener('click', () => dlg.close());
  body.addEventListener('click', (e) => { const b = e.target.closest('[data-project]'); if (b) { dlg.close(); onSelect(b.dataset.project); } });
  // só grava quando sais do campo: ao escrever a data com o teclado, cada tecla dispara um "change"
  body.addEventListener('focusout', (e) => { const i = e.target.closest('[data-due]'); if (i && i.value !== i.defaultValue && !i.validity.badInput) setDeadline(i.dataset.due, i.value); });
  return {
    open() { const d = new Date(); month = new Date(d.getFullYear(), d.getMonth(), 1); render(); dlg.showModal(); },
    // chegou estado novo: redesenha, mas não por baixo de quem está a escolher uma data
    refresh() { if (dlg.open && !document.activeElement?.closest('#agenda-body [data-due]')) render(); },
  };
}
