// Modo cinema: a câmara passeia sozinha pelo escritório (bom para um segundo ecrã). Qualquer tecla ou clique termina.
import { $ } from './ui.js';

const SHOT_MS = 10_000;
// shots() = [{ title, sub, pos, dist, urgent }] (pos é uma função: segue quem anda)
export function createCinema({ shots, fly, onChange }) {
  let on = false, shot = null, nextAt = 0, startedAt = 0, seen = [];
  const cap = $('#cinema-cap');
  const next = () => {
    const list = shots(); const urgent = list.find((s) => s.urgent && !seen.includes(s.title));
    let fresh = list.filter((s) => !seen.includes(s.title)); if (!fresh.length) { seen = shot ? [shot.title] : []; fresh = list.filter((s) => !seen.includes(s.title)); }
    shot = urgent || fresh[0] || list[0]; if (!shot) return;
    seen.push(shot.title); nextAt = performance.now() + SHOT_MS;
    cap.querySelector('b').textContent = shot.title; cap.querySelector('span').textContent = shot.sub;
  };
  const set = (v) => { on = v; startedAt = performance.now(); document.body.classList.toggle('cinema', v); cap.hidden = !v; if (v) { seen = []; shot = null; next(); } onChange(v); };
  const stop = (e) => { if (on && performance.now() - startedAt > 400) { e.stopPropagation(); e.preventDefault(); set(false); } };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, stop, true);
  return { start: () => set(true), tick() { if (!on) return; if (performance.now() > nextAt) next(); if (shot) fly(shot.pos(), shot.dist); } };
}
