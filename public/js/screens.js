// Monitor de uma secretária com o trabalho verdadeiro do projeto: as linhas que estão a mudar, o comando e a resposta,
// o ficheiro que está a ser lido. O conteúdo vem do servidor (ecra.js), já sem senhas. Sem conteúdo, mostra a lista de tarefas.
import * as THREE from 'three';
import { pace } from './fluidez.js';
import { tokens, INK, DOING } from './codigo.js';

const W = 832, H = 468, BAR = 40, ROW = 18, TOP = BAR + 12, ROWS = Math.floor((H - TOP - 6) / ROW);
const SANS = '"Space Grotesk", sans-serif', MONO = '"JetBrains Mono", monospace', CODE = `400 14px ${MONO}`;
const TYPING = 260, BLINK = .55; // letras por segundo; meio período do cursor

// o que o ecrã deve mostrar, a partir do estado do projeto
export function workOf(p) {
  const e = p.screen, frozen = p.stuck?.kind === 'idle'; // encalhado: o ecrã fica parado
  if (p.attention === 'permission') return { key: `wait|${e?.id}|${p.asking}`, view: 'wait', entry: e, title: p.asking || '' };
  if (e) return { key: `${e.id}|${e.state}|${e.lines.length}`, view: 'work', entry: e, frozen };
  const tasks = p.tasks.slice(0, 12);
  return { key: `tasks|${p.displayName}|${tasks.map((t) => t.title + t.status).join()}`, view: 'tasks', title: p.displayName, tasks, frozen };
}

export class WorkScreen {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.tex = pace(new THREE.CanvasTexture(this.canvas)); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.tex.userData.alone = true; // grande e sempre a mudar: na folha partilhada (folha.js) parava a imagem
    this.material = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    this.work = null; this.t = this.typed = 0; this.shown = '';
  }
  set(work) {
    if (work.key === this.work?.key) { this.work.frozen = work.frozen; return; }
    // a mesma ação que só mudou de estado (chegou a resposta) não se volta a escrever
    this.typed = this.work?.entry?.id === work.entry?.id && work.view === this.work?.view ? Infinity : 0;
    this.work = work; this.t = 0; this.shown = '';
  }
  dispose() { this.tex.dispose(); this.material.dispose(); }

  // só se desenha (e só se envia à placa) quando há alguma coisa diferente para ver
  // ao longe não se distinguem o cursor nem as letras a aparecer: desenha-se uma vez, já com tudo
  tick(dt, near) {
    const { work } = this; if (!work || (work.frozen && this.shown)) return;
    if (near) { this.t += dt; this.typed += dt * TYPING; } else if (work.view === 'wait') this.t += dt; else { this.t = 0; this.typed = Infinity; }
    const total = work.view === 'work' && work.entry.kind !== 'read' ? work.entry.lines.reduce((n, l) => n + (l[0] === '+' || l[0] === '$' || l[0] === 't' ? l[1].length : 0), 0) : 0;
    const now = `${Math.min(this.typed, total) | 0}|${(this.t / BLINK | 0) % 2}`; if (now === this.shown) return; this.shown = now;
    this.g.textBaseline = 'alphabetic';
    if (work.view === 'wait') this.waiting(); else if (work.view === 'tasks') this.tasks(); else this.draw(work.entry, (this.t / BLINK | 0) % 2 === 0);
    this.tex.needsUpdate = true;
  }

  text(s, x, y, font, color, max = W - x - 14) {
    const g = this.g; g.font = font; g.fillStyle = color; let t = s;
    if (g.measureText(t).width > max) { while (t.length > 4 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; }
    g.fillText(t, x, y); return g.measureText(t).width;
  }
  wrap(s, max) {
    const out = []; let line = '';
    for (const w of s.split(' ')) { const next = line ? line + ' ' + w : w; if (line && this.g.measureText(next).width > max) { out.push(line); line = w; } else line = next; }
    return [...out, line];
  }
  // barra de cima: o que está a fazer, onde e como está
  bar(e, bg) {
    const g = this.g; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = '#10172a'; g.fillRect(0, 0, W, BAR);
    let right = W - 14;
    const chip = (s, color) => { g.font = `600 16px ${MONO}`; right -= g.measureText(s).width; g.fillStyle = color; g.fillText(s, right, 27); right -= 14; };
    if (e.state === 'error') chip('falhou', '#ff8d7d'); else if (e.state === 'running') chip('a correr', '#f3b52e'); else if (e.kind === 'run' && e.state === 'ok') chip('acabou', '#7fd6a2');
    if (e.del) chip(`−${e.del}`, '#ff9d8f'); if (e.add) chip(`+${e.add}`, '#7fd6a2');
    const w = this.text(DOING[e.kind] || '', 14, 27, `600 17px ${SANS}`, '#9fb2d8');
    this.text(e.kind === 'run' ? e.note : e.title, 26 + w, 27, `600 18px ${e.kind === 'run' || e.kind === 'agent' ? SANS : MONO}`, '#ffffff', right - w - 32);
  }

  draw(e, blink) {
    const g = this.g, term = e.kind === 'run' || e.kind === 'other'; this.bar(e, term ? '#0b120f' : '#182036');
    if (!e.lines.length) { this.text(e.state === 'running' ? 'À espera da resposta…' : 'Sem mais nada para mostrar.', 22, 84, `400 21px ${SANS}`, '#9fb2d8'); return; }
    const prose = e.kind === 'say' || e.kind === 'agent', numbers = e.kind === 'edit' || e.kind === 'read', x = numbers ? 62 : 16;
    if (prose) {
      g.font = `400 21px ${SANS}`; const rows = e.lines.flatMap((l) => this.wrap(l[1].replace(/\*\*|`/g, ''), W - 44)); let left = this.typed, y = BAR + 34;
      for (const r of rows.slice(0, 15)) { if (left <= 0) break; g.fillStyle = '#e6ebf6'; g.fillText(r.slice(0, left), 22, y); left -= r.length; y += 27; } return;
    }
    // os comandos acabam em baixo, como num terminal; o código começa em cima
    let left = this.typed, y = TOP + 13, caret = null; const ch = (g.font = CODE, g.measureText('0').width);
    for (const [k, s, n] of e.lines.slice(0, ROWS)) {
      if (caret && term) break; if (caret && k === '+') { y += ROW; continue; } // ainda por escrever
      let part = s; if ((k === '+' || k === '$') && e.kind !== 'read') { part = s.slice(0, Math.max(0, left)); left -= s.length; }
      if (k === '+' || k === '-') { g.fillStyle = k === '+' ? 'rgba(80,190,120,.2)' : 'rgba(235,95,80,.18)'; g.fillRect(0, y - 14, W, ROW); }
      g.font = CODE;
      if (numbers) { g.fillStyle = '#5f6d8c'; if (n) g.fillText(String(n).padStart(4), 4, y); g.fillStyle = k === '+' ? '#7fd6a2' : '#ff9d8f'; if (k === '+' || k === '-') g.fillText(k, 48, y); }
      let at = x; const flat = k === '@' ? '#7d89a3' : k === 'e' ? '#ff9d8f' : k === 'o' ? '#b9cfc2' : k === '-' ? '#c9a5a3' : '';
      if (k === '$') { g.fillStyle = '#7fd6a2'; if (s === e.lines[0][1]) g.fillText('$', at, y); at += ch * 2; }
      if (flat) { g.fillStyle = flat; g.fillText(part, at, y); } else for (const [t, c] of tokens(part)) { g.fillStyle = INK[c]; g.fillText(t, at, y); at += t.length * ch; }
      if (part.length < s.length) caret = [at, y];
      y += ROW;
    }
    if (blink) { g.fillStyle = '#ffffff'; if (caret) g.fillRect(caret[0] + 1, caret[1] - 12, 8, 15); else if (term) g.fillRect(x, Math.min(y, H - 8) - 12, 8, 15); }
  }

  tasks() {
    const { title, tasks } = this.work, g = this.g; this.bar({ kind: '', title }, '#182036');
    if (!tasks.length) { this.text('Ainda sem nada para mostrar.', 22, 84, `400 22px ${SANS}`, '#9fb2d8'); return; }
    tasks.forEach((t, i) => {
      const y = 76 + i * 33, done = t.status === 'completed', now = t.status === 'in_progress';
      g.beginPath(); g.arc(32, y - 7, 9, 0, 7); g.lineWidth = 2; g.strokeStyle = now ? '#f3b52e' : '#6f7fa3'; if (done) { g.fillStyle = '#3f9b6b'; g.fill(); } else g.stroke();
      this.text(now && t.activeForm ? t.activeForm : t.title, 54, y, `${now ? 600 : 400} 21px ${SANS}`, done ? '#8292b5' : '#eef2fa');
    });
  }

  waiting() {
    const g = this.g, { entry, title } = this.work, on = (this.t / BLINK | 0) % 2;
    g.fillStyle = on ? '#c2431c' : '#a93814'; g.fillRect(0, 0, W, H); g.textAlign = 'center';
    this.text('À espera de ti', W / 2, 92, `700 54px ${SANS}`, '#fff', W - 40);
    g.font = `500 24px ${SANS}`; const said = title ? this.wrap(title, W - 100).slice(0, 4) : []; g.fillStyle = '#fff'; said.forEach((l, i) => g.fillText(l, W / 2, 140 + i * 32));
    g.textAlign = 'left'; if (title || !entry?.lines.length) return;
    g.fillStyle = 'rgba(20,8,4,.55)'; g.fillRect(28, 124, W - 56, H - 152);
    entry.lines.slice(0, 15).forEach((l, i) => this.text(l[1], 44, 152 + i * 20, `400 16px ${MONO}`, '#ffe9df', W - 88));
  }
}
