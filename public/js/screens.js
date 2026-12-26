// Ecrã de uma secretária com o trabalho real do projeto: editor com o ficheiro em edição,
// terminal com o comando, pesquisa ou navegador. O "código" é desenhado ao acaso: o conteúdo dos ficheiros nunca é lido.
import * as THREE from 'three';
import { pace } from './fluidez.js';

const W = 256, H = 160;
const COLORS = ['#d9774b', '#7fc4a0', '#8fb4e8', '#e8d08f', '#c7c2ba'];
const SANS = '"Space Grotesk", sans-serif', MONO = '"JetBrains Mono", monospace';

function codeLine() {
  const parts = []; let x = (Math.random() * 4 | 0) * 12;
  for (let i = 1 + (Math.random() * 4 | 0); i > 0; i--) { const w = 12 + Math.random() * 40; parts.push([x, w, COLORS[Math.random() * 5 | 0]]); x += w + 6; }
  return parts;
}

// o que o ecrã deve mostrar, a partir do estado do projeto
export function workOf(p) {
  if (p.attention === 'permission') return { view: 'wait', title: p.commands?.[0]?.label.replace(/^A correr /, '') || '' };
  if (p.commands?.length) return { view: 'term', title: p.commands[0].label.replace(/^A correr /, ''), running: true };
  const a = p.lastAction, frozen = p.stuck?.kind === 'idle'; // encalhado: o ecrã fica parado
  if (a?.kind === 'run') return { view: 'term', title: a.label.replace(/^A correr /, ''), running: false };
  if (a?.kind === 'search' || a?.kind === 'web') return { view: a.kind, title: '' };
  return { view: a?.kind === 'read' ? 'read' : 'edit', title: a?.file || p.displayName, frozen };
}

export class WorkScreen {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.tex = pace(new THREE.CanvasTexture(this.canvas)); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: this.tex });
    this.lines = Array.from({ length: 11 }, codeLine);
    this.first = 1; this.typed = 0; this.t = 0; this.work = { view: 'edit', title: '' };
  }
  set(work) {
    this.frozen = !!work.frozen;
    if (work.view === this.work.view && work.title === this.work.title && work.running === this.work.running) return;
    this.work = work; this.typed = 0; this.first = 1; this.t = 0; this.lines = Array.from({ length: 11 }, codeLine);
  }
  dispose() { this.tex.dispose(); this.material.dispose(); }

  tick(dt) {
    if (this.frozen && this.t) return;
    this.t += dt;
    const { view } = this.work;
    if (view === 'edit' || view === 'read') this.editor(dt, view === 'edit');
    else if (view === 'term') this.terminal(dt);
    else if (view === 'wait') this.waiting();
    else this.search(view === 'web');
    this.tex.needsUpdate = true;
  }

  text(s, x, y, font, color, max = W - x - 8) {
    const g = this.g; g.font = font; g.fillStyle = color;
    let t = s; while (t.length > 4 && g.measureText(t).width > max) t = t.slice(0, -1);
    g.fillText(t === s ? s : t.slice(0, -1) + '…', x, y);
  }
  scroll() { this.lines.shift(); this.lines.push(codeLine()); this.first++; }

  // separador com o nome do ficheiro, números de linha e a última linha a ser escrita (ou lida)
  editor(dt, typing) {
    const g = this.g;
    g.fillStyle = '#1c2230'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#12161f'; g.fillRect(0, 0, W, 28);
    g.fillStyle = '#1c2230'; g.fillRect(0, 0, 210, 28); g.fillStyle = typing ? '#d9774b' : '#8fb4e8'; g.fillRect(0, 0, 210, 3);
    this.text(this.work.title, 10, 20, `600 15px ${MONO}`, '#f3ecdf', 190);
    this.typed += dt * (typing ? 90 : 260);
    const last = this.lines[10]; const end = last[last.length - 1][0] + last[last.length - 1][1];
    if (this.typed > end + 20) { this.scroll(); this.typed = 0; }
    this.lines.forEach((line, i) => {
      const y = 38 + i * 11;
      g.font = `400 8px ${MONO}`; g.fillStyle = '#5b6478'; g.fillText(String(this.first + i), 6, y + 6);
      const cur = i === 10;
      if (cur) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(24, y - 3, W - 24, 11); }
      for (const [x, w, c] of line) {
        const vis = cur && typing ? Math.min(w, this.typed - x) : w; if (vis <= 0) continue;
        g.fillStyle = c; g.fillRect(30 + x, y, vis, 5);
      }
      if (cur && typing) { g.fillStyle = '#fff'; g.fillRect(32 + Math.min(this.typed, end), y - 2, 2, 9); }
    });
  }

  terminal(dt) {
    const g = this.g;
    g.fillStyle = '#0c100e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d2521'; g.fillRect(0, 0, W, 16);
    ['#e0645a', '#e2b33c', '#5bbf7a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(12 + i * 13, 8, 4, 0, 7); g.fill(); });
    this.text(`$ ${this.work.title}`, 10, 38, `600 16px ${MONO}`, '#c9f5d9');
    this.typed += dt;
    if (this.work.running && this.typed > .5) { this.typed = 0; this.scroll(); }
    const n = this.work.running ? Math.min(9, this.first - 1) : 8;
    for (let i = 0; i < n; i++) for (const [x, w] of this.lines[10 - n + i + 1] || []) { g.fillStyle = 'rgba(160,215,180,.55)'; g.fillRect(10 + x, 50 + i * 11, w, 4); }
    if ((this.t * 2 | 0) % 2) { g.fillStyle = '#c9f5d9'; g.fillRect(10, 50 + n * 11, 7, 9); }
  }

  waiting() {
    const g = this.g; const on = (this.t * 1.5 | 0) % 2;
    g.fillStyle = on ? '#e8692c' : '#c4531c'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.font = '52px sans-serif'; g.fillStyle = '#fff'; g.fillText('✋', W / 2, 72);
    this.text('À espera de ti', W / 2, 108, `700 24px ${SANS}`, '#fff', W - 20);
    if (this.work.title) this.text(this.work.title, W / 2, 134, `400 15px ${MONO}`, '#ffe3d3', W - 20);
    g.textAlign = 'left';
  }

  search(web) {
    const g = this.g; const u = (this.t % 4) / 4;
    g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, W, H);
    g.fillStyle = web ? '#4f7fd1' : '#3f9b6b'; g.fillRect(0, 0, W, 26);
    this.text(web ? 'A pesquisar na web' : 'A procurar no código', 10, 18, `700 14px ${SANS}`, '#fff');
    g.fillStyle = '#fff'; g.strokeStyle = '#c9c1b5'; g.lineWidth = 2; g.beginPath(); g.roundRect(10, 34, W - 20, 20, 10); g.fill(); g.stroke();
    g.fillStyle = '#4a4540'; for (let i = 0; i < Math.min(18, u * 60); i++) g.fillRect(20 + i * 9, 41, 6, 6);
    for (let i = 0; i < Math.min(4, (u - .3) * 9); i++) {
      g.fillStyle = web ? '#2d5aa8' : '#d9774b'; g.fillRect(12, 64 + i * 23, 90 + (i * 47) % 90, 7);
      g.fillStyle = '#b5aea4'; g.fillRect(12, 75 + i * 23, 200 - (i * 31) % 70, 4);
    }
  }
}
