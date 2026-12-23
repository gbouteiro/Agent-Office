// Pomodoro: durante o foco os avisos ficam guardados (menos os pedidos de autorização) e aparecem resumidos no fim
import { $, store } from './ui.js';

// announce(title, body) avisa que uma fase acabou
export function createPomodoro({ announce }) {
  const dlg = $('#dlg-pomodoro'), btn = $('#btn-pomodoro'), label = btn.querySelector('span');
  let s = store.get('pomodoro', null), missed = [];
  if (!s || !['foco', 'pausa'].includes(s.phase) || !(s.end > Date.now())) s = null;
  const save = () => store.set('pomodoro', s);
  const left = () => { const x = Math.max(0, Math.ceil((s.end - Date.now()) / 1000)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  const summary = () => {
    if (!missed.length) return '';
    const names = [...new Set(missed)], n = missed.length; missed = [];
    return ` Entretanto: ${n} ${n === 1 ? 'aviso' : 'avisos'} (${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}).`;
  };
  const draw = () => {
    label.textContent = s ? left() : ''; btn.className = `btn icon pomo ${s ? s.phase : ''}`;
    btn.title = !s ? 'Pomodoro: concentrar sem avisos' : s.phase === 'foco' ? 'A concentrar: só passam pedidos de autorização' : 'Pausa';
    $('#pomo-idle').hidden = !!s; $('#pomo-run').hidden = !s;
    if (s) { $('#pomo-left').textContent = left(); $('#pomo-phase').textContent = s.phase === 'foco' ? 'Foco. Só te interrompo se alguém precisar de autorização.' : 'Pausa. Levanta-te um bocadinho.'; }
  };
  const tick = () => {
    if (s && Date.now() >= s.end) {
      if (s.phase === 'foco') { s = { ...s, phase: 'pausa', end: Date.now() + s.rest * 60_000 }; announce('Foco terminado', `${s.rest} min de pausa.${summary()}`); }
      else { s = null; announce('Pausa terminada', 'Quando quiseres, começa outro.'); }
      save();
    }
    draw();
  };
  btn.addEventListener('click', () => { draw(); dlg.showModal(); });
  dlg.querySelectorAll('[data-work]').forEach((b) => b.addEventListener('click', () => { const work = Number(b.dataset.work); missed = []; s = { phase: 'foco', end: Date.now() + work * 60_000, work, rest: Number(b.dataset.rest) }; save(); draw(); dlg.close(); }));
  $('#pomo-stop').addEventListener('click', () => { const was = s?.phase, text = summary(); s = null; save(); draw(); dlg.close(); if (was === 'foco' && text) announce('Foco interrompido', text.trim()); });
  $('#pomo-close').addEventListener('click', () => dlg.close());
  setInterval(tick, 500); draw();
  return {
    open: () => btn.click(),
    get focus() { return s?.phase === 'foco'; },
    // true = o aviso fica guardado para o fim do foco
    hold(kind, who) { if (s?.phase !== 'foco' || kind === 'attn') return false; missed.push(who); return true; },
  };
}
