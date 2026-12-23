// Postal do dia: uma imagem do escritório e da cidade com o resumo de hoje, para guardar. Não leva nomes de projetos.
import { $ } from './ui.js';
import { WEATHER } from './tempo.js';

const W = 1500, H = 1050;
// shoot(w, h) = canvas com a vista da cidade; info() = { journal, minutes, streak, streakCapped, weather }
export function createPostcard({ shoot, info, toast }) {
  const dlg = $('#dlg-postal'), canvas = $('#postal-canvas'), g = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const draw = () => {
    const i = info(), d = new Date(), date = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), sans = '"Space Grotesk", sans-serif';
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, W, H); g.drawImage(shoot(W - 80, 700), 40, 40);
    g.fillStyle = '#1d1b19'; g.font = `700 54px ${sans}`; g.fillText('Saudações do escritório', 40, 826); g.fillStyle = '#847b72'; g.font = `500 26px ${sans}`; g.fillText(date[0].toUpperCase() + date.slice(1), 42, 866);
    const mins = i.minutes, facts = [[String(i.journal.done), i.journal.done === 1 ? 'tarefa feita' : 'tarefas feitas'], [mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}`, 'de trabalho'], [String(i.journal.projects.length), i.journal.projects.length === 1 ? 'projeto' : 'projetos'], [i.streak + (i.streakCapped ? '+' : ''), i.streak === 1 ? 'dia seguido' : 'dias seguidos']];
    let x = 42; for (const [n, l] of facts) { g.fillStyle = '#b85a31'; g.font = `700 46px ${sans}`; g.fillText(n, x, 958); const w = g.measureText(n).width; g.fillStyle = '#4a4540'; g.font = `500 22px ${sans}`; g.fillText(l, x, 992); x += Math.max(w, g.measureText(l).width) + 54; }
    // selo com o tempo que fez, e o carimbo com a data
    const sx = W - 230, sy = 772; g.fillStyle = '#d9774b'; g.fillRect(sx, sy, 190, 230); g.fillStyle = '#fbf6ee'; for (let k = 0; k <= 10; k++) for (const [cx, cy] of [[sx + k * 19, sy], [sx + k * 19, sy + 230]]) { g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); } for (let k = 0; k <= 12; k++) for (const cx of [sx, sx + 190]) { g.beginPath(); g.arc(cx, sy + k * 19.2, 6, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.font = '92px sans-serif'; g.fillText(WEATHER[i.weather][0], sx + 95, sy + 128); g.font = `700 22px ${sans}`; g.fillText(WEATHER[i.weather][1].toUpperCase(), sx + 95, sy + 178);
    g.save(); g.translate(sx - 48, sy + 158); g.rotate(-.22); g.strokeStyle = g.fillStyle = 'rgba(29,27,25,.6)'; g.lineWidth = 4; for (const r of [62, 50]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.font = `700 24px ${sans}`; g.fillText(d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }), 0, 2); g.font = `600 15px ${sans}`; g.fillText(d.getFullYear(), 0, 24); g.restore(); g.textAlign = 'left';
  };
  $('#postal-close').addEventListener('click', () => dlg.close());
  $('#postal-save').addEventListener('click', () => canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `escritorio-${new Date().toLocaleDateString('sv')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Postal guardado'); }, 'image/png'));
  return { open() { draw(); dlg.showModal(); } };
}
