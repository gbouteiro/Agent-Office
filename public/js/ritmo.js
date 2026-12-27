// Ritmo: quando trabalhas (mapa dia × hora), dias seguidos e em que projetos foi o tempo da última semana
import { $, esc } from './ui.js';
import { HEAT, heatStep } from './planeamento.js';

const hm = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}`);

export function createRitmo({ get, onSelect }) {
  const dlg = $('#dlg-ritmo'), body = $('#ritmo-body');
  const render = () => {
    const s = get(), week = s.days.slice(-7), sum = (a, f) => a.reduce((n, d) => n + f(d), 0);
    const byHour = Array.from({ length: 24 }, (_, h) => sum(s.days, (d) => d.hours[h])), top = byHour.indexOf(Math.max(...byHour));
    const tiles = [[hm(sum(week, (d) => d.minutes)), 'ativo nos últimos 7 dias'], [`${s.streak}${s.streakCapped ? '+' : ''}`, s.streak === 1 ? 'dia seguido' : 'dias seguidos'],
      [byHour[top] ? `${top}h–${top + 1}h` : '—', 'hora mais ativa'], [sum(week, (d) => d.done), 'tarefas feitas em 7 dias']];
    const day = (ts) => { const d = new Date(ts); return `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
    const max = Math.max(1, ...s.projects.map((p) => p.minutes));
    body.innerHTML = `<div class="tiles">${tiles.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>
      <p class="section-title">Minutos ativos por hora</p>
      <div class="heat-wrap"><table class="heat"><thead><tr><td></td>${byHour.map((_, h) => `<th scope="col">${h % 3 ? '' : h}</th>`).join('')}</tr></thead>
      <tbody>${s.days.map((d) => `<tr><th scope="row">${day(d.ts)}</th>${d.hours.map((v, h) => { const t = `${day(d.ts)}, ${h}h–${h + 1}h: ${v} min`; return `<td style="background:${HEAT[heatStep(v)]}" data-t="${t}" aria-label="${t}"></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="heat-legend"><span id="heat-read" aria-hidden="true">${matchMedia('(pointer: coarse)').matches ? 'Toca numa hora' : 'Passa o rato por uma hora'} para ver os minutos.</span><span class="scale">0 ${HEAT.map((c) => `<i style="background:${c}"></i>`).join('')} 60 min</span></div>
      <p class="section-title">Tempo por projeto, últimos 7 dias</p>
      ${s.projects.length ? `<ul class="hbars">${s.projects.map((p) => `<li><button type="button" class="linkish" data-project="${esc(p.id)}">${esc(p.name)}</button><i><span style="width:${p.minutes / max * 100}%"></span></i><b>${hm(p.minutes)}</b></li>`).join('')}</ul>` : '<p class="hint">Sem atividade esta semana.</p>'}
      <p class="hint">Contado em blocos de 10 minutos a partir das sessões do Claude Code. Projetos em paralelo contam uma vez no total e uma vez em cada projeto.</p>`;
  };
  body.addEventListener('pointerover', (e) => { const c = e.target.closest('[data-t]'); if (c) $('#heat-read').textContent = c.dataset.t; });
  body.addEventListener('click', (e) => { const b = e.target.closest('[data-project]'); if (b) { dlg.close(); onSelect(b.dataset.project); } });
  $('#ritmo-close').addEventListener('click', () => dlg.close());
  let key = '';
  return {
    open() { key = JSON.stringify(get()); render(); dlg.showModal(); },
    refresh() { const k = JSON.stringify(get()); if (dlg.open && k !== key) { key = k; render(); } },
  };
}
