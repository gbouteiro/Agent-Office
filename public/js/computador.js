// O computador de um trabalhador, em grande: o que está a fazer agora e as últimas ações, com o conteúdo verdadeiro.
// Acompanha o trabalho enquanto está aberto; escolher uma ação antiga para de acompanhar até se carregar em “Voltar ao que está a fazer”.
import { $, esc, api } from './ui.js';
import { tokens, DOING } from './codigo.js';

const time = (ts) => new Date(ts).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const STATE = { running: 'a correr', error: 'falhou' };
const code = (s) => tokens(s).map(([t, k]) => (k ? `<i class="${k}">${esc(t)}</i>` : esc(t))).join('');
const label = (e) => (e.kind === 'say' ? e.lines[0]?.[1].replace(/\*\*|`/g, '') : e.kind === 'run' ? e.note || e.title : e.title) || '';

export function createComputador({ get, onSelect }) {
  const dlg = $('#dlg-computador'), list = $('#pc-list'), screen = $('#pc-screen'), live = $('#pc-live');
  let id = '', data = { entries: [], now: '' }, picked = '', asked = 0, drawn = '';
  const row = ([k, s, n], i) => {
    const first = k === '$' && !i;
    if (k === '@') return `<div class="sep">${esc(s)}</div>`;
    const cls = { '+': 'mais', '-': 'menos', $: 'cmd', o: 'out', e: 'err' }[k] || '';
    return `<div class="${cls}"><b>${esc(n || '')}</b><span aria-hidden="true">${k === '+' ? '+' : k === '-' ? '−' : first ? '$' : ''}</span><code>${'oe'.includes(k) ? esc(s) : code(s)}</code></div>`;
  };
  const render = () => {
    const p = get(id); $('#pc-title').textContent = p ? `Computador de ${p.displayName}` : 'Computador';
    const now = data.entries.find((e) => e.id === data.now), e = data.entries.find((x) => x.id === picked) || now; if (!e) picked = '';
    live.hidden = !picked; list.hidden = !data.entries.length;
    const key = JSON.stringify([id, e, data.entries.map((x) => [x.id, x.state])]); if (key === drawn) return; drawn = key;
    const focus = list.contains(document.activeElement) ? document.activeElement.dataset.id : '';
    list.innerHTML = [...data.entries].reverse().map((x) => `<li><button type="button" data-id="${esc(x.id)}" ${x === e ? 'aria-current="true"' : ''}><span>${esc(DOING[x.kind])}${STATE[x.state] ? ` <em class="${x.state}">${STATE[x.state]}</em>` : ''}</span><small>${esc(label(x))}</small><time>${time(x.ts)}</time></button></li>`).join('');
    if (focus) [...list.querySelectorAll('button')].find((b) => b.dataset.id === focus)?.focus();
    if (!e) { screen.innerHTML = '<p class="vazio">Este computador ainda não tem nada para mostrar. Aparece aqui o que o Claude fizer nas sessões do Claude Code.</p>'; return; }
    const same = screen.dataset.id === e.id, bottom = screen.scrollTop + screen.clientHeight > screen.scrollHeight - 30;
    const prose = e.kind === 'say' || e.kind === 'agent', lines = prose ? `<div class="prosa">${esc(e.lines.map((l) => l[1]).join('\n'))}</div>` : `<div class="linhas-pc${e.lines.some((l) => l[2]) ? '' : ' sem-num'}">${e.lines.map(row).join('')}</div>`;
    screen.innerHTML = `<header><strong>${esc(DOING[e.kind])}</strong><span class="onde">${esc(e.kind === 'run' ? e.note : e.title)}</span>${e.add ? `<span class="mais">+${e.add}</span>` : ''}${e.del ? `<span class="menos">−${e.del}</span>` : ''}${STATE[e.state] ? `<em class="${e.state}">${STATE[e.state]}</em>` : ''}</header>
      ${e.lines.length ? lines : `<p class="vazio">${e.state === 'running' ? 'Ainda sem resposta.' : 'Sem mais nada para mostrar.'}</p>`}`;
    screen.dataset.id = e.id; if (!same) screen.scrollTop = 0; else if (bottom && e.kind === 'run') screen.scrollTop = screen.scrollHeight;
  };
  const load = async () => {
    const n = ++asked, of = id;
    try { const d = await api('GET', `/api/ecra/${encodeURIComponent(of)}`); if (n === asked && of === id) data = d; } catch (err) { if (n !== asked) return; data = { entries: [], now: '' }; }
    if (n === asked && dlg.open) render();
  };
  list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; picked = b.dataset.id === data.now ? '' : b.dataset.id; render(); });
  live.addEventListener('click', () => { picked = ''; render(); });
  $('#pc-close').addEventListener('click', () => dlg.close());
  $('#pc-project').addEventListener('click', () => { dlg.close(); onSelect(id); });
  return {
    open(project) { id = project; picked = ''; drawn = ''; data = { entries: [], now: '' }; screen.innerHTML = ''; list.innerHTML = ''; $('#pc-title').textContent = 'Computador'; if (!dlg.open) dlg.showModal(); load(); },
    refresh() { if (dlg.open) load(); },
  };
}
