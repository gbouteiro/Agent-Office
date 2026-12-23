// Roda da sorte: quando não sabes por onde pegar, escolhe um projeto parado e a próxima tarefa dele. Prazos perto ocupam fatias maiores.
import { $, esc } from './ui.js';
import { daysTo } from './prazos.js';

const MAX = 10;
export function wheelItems(projects) {
  return projects.filter((p) => p.status !== 'working' && !p.archived).map((p) => {
    const task = p.tasks.find((t) => t.status === 'in_progress') || p.tasks.find((t) => t.status === 'pending'); if (!task) return null;
    const d = p.deadlineTs ? daysTo(p.deadlineTs) : null;
    return { id: p.id, name: p.displayName, task: task.title, color: p.color, days: d, weight: d === null ? 1 : d <= 2 ? 4 : d <= 7 ? 2 : 1 };
  }).filter(Boolean).sort((a, b) => b.weight - a.weight).slice(0, MAX);
}
export function drawWheel(g, R, items) {
  const total = items.reduce((n, x) => n + x.weight, 0) || 1; let a = -Math.PI / 2; g.clearRect(0, 0, R * 2, R * 2);
  if (!items.length) { g.fillStyle = '#b9ad9c'; g.beginPath(); g.arc(R, R, R - 4, 0, 7); g.fill(); }
  for (const it of items) {
    const b = a + it.weight / total * Math.PI * 2; g.beginPath(); g.moveTo(R, R); g.arc(R, R, R - 4, a, b); g.closePath(); g.fillStyle = it.color; g.fill(); g.strokeStyle = '#fbf6ee'; g.lineWidth = 4; g.stroke();
    g.save(); g.translate(R, R); g.rotate((a + b) / 2); g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(R * .085)}px "Space Grotesk", sans-serif`; let s = it.name; while (g.measureText(s).width > R * .62 && s.length > 4) s = s.slice(0, -2) + '…'; g.lineWidth = 5; g.strokeStyle = 'rgba(20,16,12,.55)'; g.lineJoin = 'round'; g.strokeText(s, R * .9, 0); g.fillStyle = '#fff'; g.fillText(s, R * .9, 0); g.restore(); a = b;
  }
  g.fillStyle = '#fbf6ee'; g.beginPath(); g.arc(R, R, R * .13, 0, 7); g.fill(); g.fillStyle = '#e8692c'; g.beginPath(); g.arc(R, R, R * .07, 0, 7); g.fill();
}
export function createRoda({ items, onPick, onSpin }) {
  const dlg = $('#dlg-roda'), cv = $('#roda-canvas'), out = $('#roda-out'), spin = $('#roda-spin'), go = $('#roda-go'); let list = [], angle = 0, picked = null, timer = 0;
  const show = () => { picked = null; go.hidden = true; list = items(); drawWheel(cv.getContext('2d'), cv.width / 2, list); spin.disabled = !list.length; spin.textContent = 'Rodar'; out.innerHTML = list.length ? 'Entram os projetos parados com tarefas por fazer. Quanto mais perto o prazo, maior a fatia.' : 'Não há nada parado com tarefas por fazer. Aproveita.'; };
  spin.addEventListener('click', () => {
    const total = list.reduce((n, x) => n + x.weight, 0); let r = Math.random() * total, from = 0; const it = list.find((x) => { if (r < x.weight) return true; r -= x.weight; from += x.weight; return false; });
    // para com o ponteiro (em cima) dentro da fatia sorteada
    const stop = -(from + r) / total * 360, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ms = calm ? 0 : 4200;
    angle = Math.ceil(angle / 360) * 360 + (calm ? 360 : 1800) + stop; cv.style.transition = calm ? 'none' : `transform ${ms}ms cubic-bezier(.12,.7,.12,1)`; cv.style.transform = `rotate(${angle}deg)`; spin.disabled = true; go.hidden = true; out.textContent = 'A rodar…'; onSpin?.(ms / 1000);
    clearTimeout(timer); timer = setTimeout(() => { picked = it; spin.disabled = false; spin.textContent = 'Rodar outra vez'; go.hidden = false; out.innerHTML = `<b>${esc(it.name)}</b><br>${esc(it.task)}${it.days === null ? '' : `<br><small>${it.days < 0 ? 'O prazo já passou' : it.days === 0 ? 'O prazo é hoje' : `Prazo daqui a ${it.days} ${it.days === 1 ? 'dia' : 'dias'}`}</small>`}`; }, ms + 60);
  });
  go.addEventListener('click', () => { dlg.close(); onPick(picked.id); }); $('#roda-close').addEventListener('click', () => dlg.close()); dlg.addEventListener('close', () => clearTimeout(timer));
  return { open() { show(); dlg.showModal(); } };
}
