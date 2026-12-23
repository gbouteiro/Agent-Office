// Telejornal da Pombo TV: notícias inventadas, só para rir. Um único desenho animado em canvas serve o ecrã do largo e a janela grande.
import { $ } from './ui.js';

const W = 1280, H = 720, SEG = 15, WIPE = .7;
// [notícia, fonte, bonecos, animação]; {n} é alguém do escritório
const NEWS = [
  ['Professor ameaça obrigar alunos a não usar IA', 'Turma em choque: “E agora, pensamos com quê?”', ['👩‍🏫', '🤖'], 'persegue'],
  ['Programador lê a documentação e resolve tudo à primeira', 'Colegas pedem uma investigação', ['📖', '🤓'], 'cresce'],
  ['Reunião que podia ter sido um email acaba por ser duas reuniões', 'Está marcada uma terceira para perceber porquê', ['📧', '🪑'], 'multiplica'],
  ['Gata do escritório promovida a gestora de projeto', 'Primeira medida: sesta obrigatória às onze', ['🐈', '👔'], 'salta'],
  ['Encontrado comentário no código que ainda é verdade', 'Museu já fez uma proposta', ['💎', '🔎'], 'gira'],
  ['Impressora funciona à primeira e assusta o prédio inteiro', 'Bombeiros aconselham a não lhe tocar', ['🖨️', '😱'], 'treme'],
  ['Estudante começa o trabalho com três semanas de antecedência', 'A família diz que não notou sinais', ['📅', '🧑‍🎓'], 'cresce'],
  ['Falta de ponto e vírgula mantém cidade parada durante quatro horas', 'O ponto e vírgula estava em casa, bem de saúde', ['🚦', '🚗'], 'persegue'],
  ['Pastel de nata exige ser tratado por doutor', 'Canela recusa comentar', ['🥧', '🎓'], 'salta'],
  ['Senha “123456” sente-se ignorada desde que há senhas fortes', '“Eu estava lá para toda a gente”, desabafa', ['🔑', '😢'], 'treme'],
  ['Rato perde o cursor e pede ajuda a transeuntes', 'Foi visto pela última vez no segundo ecrã', ['🖱️', '🖥️'], 'persegue'],
  ['Cientistas confirmam: funciona, mas ninguém sabe porquê', 'Recomendação oficial: não mexer', ['🧪', '🤷'], 'gira'],
  ['Eletricidade vai abaixo e equipa descobre que tem janelas', 'Há relatos de conversas entre colegas', ['🪟', '🔌'], 'treme'],
  ['Homem fecha 214 separadores do browser e chora de alívio', 'O computador levantou voo', ['🧑‍💻', '🎈'], 'sobe'],
  ['Robô aspirador pede férias depois de conhecer o tapete', 'Sindicato fala em condições desumanas', ['🤖', '🧹'], 'persegue'],
  ['Café acaba às 9h12 e produtividade muda de nome', 'Passa a chamar-se “boa vontade”', ['☕', '📉'], 'cai'],
  ['Aluno entrega trabalho com o nome certo no ficheiro', 'Chamava-se mesmo “final” e era o final', ['📄', '🏅'], 'cresce'],
  ['Elétrico 28 chega a horas e ninguém está na paragem', 'Passageiros dizem que foram apanhados de surpresa', ['🚋', '⏰'], 'persegue'],
  ['Teste falha só quando há alguém a ver', 'O teste diz que é tímido', ['🧪', '👀'], 'treme'],
  ['Inteligência artificial pede ajuda a um estagiário', 'O estagiário foi perguntar à IA', ['🤖', '🧑‍🎓'], 'gira'],
  ['Pombos exigem Wi-Fi nas praças', 'Este canal declara que não tem interesse no assunto', ['🐦', '📶'], 'multiplica'],
  ['Nuvem afinal é o computador de outra pessoa', 'A pessoa pede que desliguem quando saírem', ['☁️', '💻'], 'sobe'],
  ['Cadeira de escritório bate recorde de voltas em videochamada', 'O microfone estava ligado', ['🪑', '🏆'], 'gira'],
  ['Chuva de meteoros afinal era confettis de uma tarefa concluída', 'Astrónomos pedem que avisem antes', ['☄️', '🎉'], 'cai'],
  ['Erro 404 encontrado', 'Procurava-se desde 1998', ['🔎', '🎊'], 'salta'],
  ['Avó resolve problema informático com um pano por cima', 'Técnicos tiram apontamentos', ['👵', '🖥️'], 'cresce'],
  ['{n} garante que na sua secretária funciona', 'A secretária foi enviada para produção', ['🪑', '🚀'], 'sobe'],
  ['{n} diz “é só mais cinco minutos” e desaparece no tempo', 'Foi visto um casaco no ano de 2031', ['⏳', '🕳️'], 'gira'],
  ['{n} deita fora o caderno e lembra-se de tudo', 'De tudo, menos de onde pôs o caderno', ['📓', '🗑️'], 'cai'],
  ['{n} ganha discussão com o corretor ortográfico', 'O corretor já prometeu “vingança”, ou “vinagre”', ['✍️', '🥇'], 'salta'],
];
// de onde fala o repórter, nos diretos
const PLACES = ['da copa', 'do telhado', 'de debaixo da mesa', 'da rotunda', 'da fila do café', 'do parapeito'];

export function createTelejornal() {
  const order = NEWS.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  order.sort((a, b) => (b === 0) - (a === 0)); // abre com a grande notícia do dia
  let names = ['O estagiário'], skip = 0, special = null;
  const now = () => performance.now() / 1000 + skip;
  const item = (n) => { const [t, sub, who, move] = NEWS[order[n % order.length]]; return { title: t.replace('{n}', names[n % names.length]), sub, who, move, live: n % 4 === 2, place: PLACES[n % PLACES.length] }; };
  const at = () => { const t = now(); if (special) { const s = t - special.from; if (s < SEG * 2) return { n: special.n, p: s % SEG, t, it: special.it }; special = null; } const n = Math.floor(t / SEG); return { n, p: t % SEG, t, it: item(n) }; };
  const font = (g, n, w = 700) => { g.font = `${w} ${n}px "Space Grotesk", sans-serif`; };
  const ell = (g, x, y, rx, ry, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); g.fill(); };

  // cada boneco desenha-se uma vez e fica guardado (escrever emojis grandes a cada imagem é caro)
  const cache = new Map();
  const emoji = (e) => { if (!cache.has(e)) { const c = document.createElement('canvas'); c.width = c.height = 196; const q = c.getContext('2d'); q.font = '140px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText(e, 98, 104); cache.set(e, c); } return cache.get(e); };
  // folha com linhas de texto
  const sheet = (g, x, y, r, w = 92, h = 118) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-w / 2 + 5, -h / 2 + 6, w, h); g.fillStyle = '#fffdf6'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#a9b4c2'; for (let i = 0; i < 6; i++) g.fillRect(-w / 2 + 12, -h / 2 + 16 + i * 16, (i % 3 === 2 ? .45 : .74) * w, 5); g.restore(); };

  // o pombo Correia: (0,0) é o meio do tampo da mesa
  const pigeon = (g, t, p, { live }) => {
    const talk = p > 1.4 && p < 10.4, shuffle = !talk; // a falar, ou a baralhar as folhas
    const beat = Math.sin(t * 9), mouth = talk && Math.sin(t * 2.1) > -.82 ? Math.abs(Math.sin(t * 13)) * (.6 + .4 * Math.sin(t * 5)) : 0;
    const jerk = talk ? Math.max(0, Math.sin(t * 3.4)) ** 6 * 20 : 0, sway = Math.sin(t * 1.1) * 7, blink = t % 3.3 < .13 || (t + .3) % 7.1 < .1;
    g.save(); g.translate(sway, Math.sin(t * 2.2) * 3);
    // corpo, casaco e gravata
    ell(g, 0, -92, 158, 176, '#6f7f95'); g.fillStyle = live ? '#e3b62f' : '#1f2b49'; g.beginPath(); g.moveTo(-162, 20); g.quadraticCurveTo(-176, -170, -60, -214); g.lineTo(60, -214); g.quadraticCurveTo(176, -170, 162, 20); g.fill();
    g.fillStyle = '#f7f4ec'; g.beginPath(); g.moveTo(-52, -216); g.lineTo(0, -62); g.lineTo(52, -216); g.fill();
    g.fillStyle = '#e8692c'; g.beginPath(); g.moveTo(-15, -196); g.lineTo(15, -196); g.lineTo(9, -174); g.lineTo(22 + beat * talk * 2, -92); g.lineTo(0, -66); g.lineTo(-22 + beat * talk * 2, -92); g.lineTo(-9, -174); g.fill();
    g.strokeStyle = live ? '#b48c14' : '#33426b'; g.lineWidth = 7; g.beginPath(); g.moveTo(-54, -214); g.lineTo(-20, -40); g.moveTo(54, -214); g.lineTo(20, -40); g.stroke();
    // cabeça, com aquele avanço de pombo
    g.save(); g.translate(jerk, -282 + jerk * .35 - (shuffle ? 4 : 0)); g.rotate(Math.sin(t * 1.7) * .05 + (shuffle ? .12 : 0));
    ell(g, 0, 66, 66, 54, '#3f9c83'); ell(g, 0, 78, 60, 34, '#8a5bb0'); ell(g, 0, 0, 84, 82, '#8494aa'); ell(g, -26, -30, 40, 26, 'rgba(255,255,255,.16)', -.4);
    g.strokeStyle = '#59677c'; g.lineWidth = 9; g.lineCap = 'round'; for (const [x, k] of [[-18, -34], [0, -6], [18, 26]]) { g.beginPath(); g.moveTo(x * .5, -76); g.quadraticCurveTo(x, -108, x + k + Math.sin(t * 3) * 4, -112); g.stroke(); }
    const lx = Math.sin(t * .8) * 5 * !talk, ly = shuffle ? 12 : 0;
    for (const s of [-1, 1]) { ell(g, s * 36, -10, 28, blink ? 4 : 30, '#ffffff'); if (!blink) { ell(g, s * 34 + lx, -8 + ly, 14, 15, '#e8692c'); ell(g, s * 34 + lx, -8 + ly, 8, 9, '#14161c'); ell(g, s * 34 + lx + 4, -13 + ly, 3, 3, '#fff'); } g.strokeStyle = '#3b475a'; g.lineWidth = 8; const up = talk ? Math.max(0, Math.sin(t * 2.3)) * 12 : 0; g.beginPath(); g.moveTo(s * 58, -46 - up); g.lineTo(s * 18, -52 - up * .6); g.stroke(); }
    g.fillStyle = '#d98324'; g.beginPath(); g.moveTo(-22, 26); g.lineTo(22, 26); g.lineTo(0, 48 + mouth * 26); g.fill(); g.fillStyle = '#7a2a1c'; if (mouth > .08) { g.beginPath(); g.moveTo(-17, 27); g.lineTo(17, 27); g.lineTo(0, 34 + mouth * 24); g.fill(); }
    g.fillStyle = '#f3a43b'; g.beginPath(); g.moveTo(-26, 26); g.quadraticCurveTo(0, 4, 26, 26); g.lineTo(0, 46); g.fill(); ell(g, 0, 15, 15, 7, '#f4efe6');
    g.restore();
    // asas e papéis
    const wing = (s, x, y) => { g.strokeStyle = live ? '#cfa324' : '#2a3960'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 138, -128); g.quadraticCurveTo(s * 196, -46, x, y); g.stroke(); for (let i = 0; i < 3; i++) ell(g, x - s * (10 + i * 5), y - 10 + i * 13, 24, 9, '#7f8fa6', -s * .25); };
    if (live) { wing(1, 118, -36); g.fillStyle = '#23262e'; const mx = 56, my = -150 + jerk * .5; g.save(); g.translate(mx, my); g.rotate(-.35); g.fillRect(-10, 0, 20, 108); ell(g, 0, -10, 24, 28, '#3b3f4a'); g.fillStyle = '#e8692c'; g.fillRect(-20, 16, 40, 24); g.restore(); wing(-1, 40, -58); sheet(g, 138, -58, .2 + Math.sin(t * 11) * .16, 80, 100); }
    else {
      const f = t * 5.2, a = shuffle ? Math.sin(f) : Math.sin(t * 1.9) * .15, tap = p > 12.6 && p < 14 ? Math.abs(Math.sin(p * 9)) * -18 : 0, L = -96 - a * 26, R = 96 - a * 26;
      const papers = [[-1, 0], [1, 1], [-1, 2], [1, 3]];
      // a baralhar, as folhas trocam de asa umas por cima das outras
      for (const [s, i] of papers) { const k = shuffle && !tap ? Math.sin(f + i * 1.6) : s * .45; sheet(g, k * 78, -58 + tap - (shuffle ? Math.abs(Math.cos(f + i * 1.6)) * 34 : 0) - i * 3, k * .32 + Math.sin(t * 6 + i) * .03); }
      wing(-1, L, -32 + tap); wing(1, R, -32 + tap);
      // e às vezes foge uma
      if (p > 10.6 && p < 13 && at().n % 2 === 0) { const q = p - 10.6; sheet(g, 60 + q * 190, -110 - q * 260 + q * q * 170, q * 3.4, 80, 100); }
    }
    g.restore();
  };

  // os bonecos da notícia
  const act = (g, { who: [a, b], move }, p, x, y, w, h) => {
    const cx = x + w / 2, cy = y + h / 2, em = (e, X, Y, n = 110, r = 0, flip = 1) => { g.save(); g.translate(X, Y); g.rotate(r); g.scale(flip, 1); g.drawImage(emoji(e), -n * .7, -n * .7, n * 1.4, n * 1.4); g.restore(); };
    const s = Math.sin(p * 4), hop = Math.abs(Math.sin(p * 5));
    if (move === 'persegue') { const u = (p * .28 % 1.2) - .1, X = x + u * w; em(b, X + 95, cy + 20 - hop * 22, 100, s * .12, -1); em(a, X - 70, cy + 20 - Math.abs(Math.cos(p * 5)) * 22, 110, -s * .1); }
    else if (move === 'salta') { em(a, cx - 70, cy + 30 - hop * 70, 130, s * .1); em(b, cx + 85, cy + 40 - Math.abs(Math.cos(p * 5)) * 50, 90, -s * .2); }
    else if (move === 'treme') { em(a, cx - 70 + Math.sin(p * 47) * 7, cy + Math.cos(p * 53) * 6, 140, Math.sin(p * 31) * .08); em(b, cx + 95, cy + 25, 90 + hop * 24); }
    else if (move === 'gira') { em(a, cx, cy, 135, p * 1.6); em(b, cx + Math.cos(p * 2) * 140, cy + Math.sin(p * 2) * 80, 80); }
    else if (move === 'multiplica') { const n = 1 + Math.floor(p * 1.4) % 9; em(b, cx, cy - 12, 80); for (let i = 0; i < n; i++) em(a, x + 55 + (i % 5) * (w - 110) / 4, y + (i < 5 ? 48 : h - 48), 58, Math.sin(p * 3 + i) * .2); }
    else if (move === 'sobe') { const u = p * .22 % 1; em(a, cx - 60, cy + h * .75 - u * h * 1.5, 110, s * .1); em(b, cx + 50, cy + h * .75 - u * h * 1.5 - 60, 84, -s * .1); }
    else if (move === 'cai') { for (let i = 0; i < 9; i++) em(i % 3 ? b : a, x + 40 + (i * 97 % (w - 80)), y - 40 + ((p * (90 + i % 4 * 30) + i * 71) % (h + 80)), 54, p * (i % 2 ? 1 : -1)); }
    else { em(a, cx - 80, cy + 10, 100 + Math.min(1, p / 6) * 60 + s * 6); em(b, cx + 95, cy + 20 - hop * 14, 88, s * .1); }
  };

  const draw = (g, w) => {
    const { n, p, t, it } = at(); g.save(); g.setTransform(w / W, 0, 0, w / W, 0, 0); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const bg = g.createLinearGradient(0, 0, 0, H);
    if (it.live) { // direto: céu, prédios e chuva de lado
      bg.addColorStop(0, '#56718f'); bg.addColorStop(1, '#c5cdd0'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 12; i++) { const bw = 120, x = i * 118 - 40, hh = 150 + (i * 73) % 190; g.fillStyle = i % 2 ? '#b9a48d' : '#a8b1ad'; g.fillRect(x, 560 - hh, bw, hh); g.fillStyle = '#a95037'; g.beginPath(); g.moveTo(x - 6, 560 - hh); g.lineTo(x + bw / 2, 520 - hh); g.lineTo(x + bw + 6, 560 - hh); g.fill(); g.fillStyle = '#f4dc94'; for (let j = 0; j < 8; j++) if ((i * 5 + j * 3 + Math.floor(t / 3)) % 4) g.fillRect(x + 20 + j % 2 * 52, 580 - hh + (j >> 1) * 46, 26, 28); }
      const tx = (t * 130) % 1900 - 350; g.fillStyle = '#e3b62f'; g.fillRect(tx, 470, 250, 86); g.fillStyle = '#f4f1e8'; g.fillRect(tx, 452, 250, 24); g.fillStyle = '#31465a'; for (let i = 0; i < 5; i++) g.fillRect(tx + 14 + i * 46, 484, 34, 32);
      g.strokeStyle = 'rgba(235,245,255,.45)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 151 + t * 260) % 1400 - 60, y = (i * 83 + t * 620) % 600; g.moveTo(x, y); g.lineTo(x + 9, y + 24); } g.stroke();
    } else { // estúdio: globo a rodar, linhas e luzes
      bg.addColorStop(0, '#0d1b3e'); bg.addColorStop(1, '#234a86'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(120,180,255,.16)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { const x = ((i * 100 + t * 26) % 1600) - 160; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 150, H); g.stroke(); }
      g.save(); g.translate(330, 260); g.strokeStyle = 'rgba(120,200,255,.4)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 235, 0, 7); g.stroke(); for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(0, 0, Math.abs(Math.cos(t * .35 + i * Math.PI / 6)) * 235, 235, 0, 0, 7); g.stroke(); } for (const y of [-140, -70, 0, 70, 140]) { g.beginPath(); g.ellipse(0, y, Math.sqrt(235 * 235 - y * y), 16, 0, 0, 7); g.stroke(); } g.restore();
    }
    // janela da notícia, a entrar pela direita
    const inn = 1 - (1 - Math.min(1, Math.max(0, (p - .9) / .6))) ** 3, bx = 690 + (1 - inn) * 640, by = 70, bw = 530, bh = 330;
    g.fillStyle = '#ffffff'; g.fillRect(bx - 8, by - 8, bw + 16, bh + 16); const pb = g.createLinearGradient(bx, by, bx + bw, by + bh); pb.addColorStop(0, ['#f28b50', '#3fa796', '#7a68c9', '#d9577a'][n % 4]); pb.addColorStop(1, ['#c94f2c', '#22665f', '#443488', '#8c2f55'][n % 4]); g.fillStyle = pb; g.fillRect(bx, by, bw, bh);
    g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); act(g, it, p, bx, by, bw, bh); g.restore();
    // pombo e mesa
    g.save(); g.translate(330, it.live ? 590 : 540); pigeon(g, t, p, it); g.restore();
    if (it.live) { g.fillStyle = '#8d979b'; g.fillRect(0, 600, W, 80); }
    else { g.fillStyle = '#e9eef7'; g.fillRect(40, 536, 580, 16); g.fillStyle = '#3a63a8'; g.fillRect(60, 552, 540, 60); }
    // rodapé: etiqueta, notícia a escrever-se e fonte
    const lower = 1 - (1 - Math.min(1, Math.max(0, (p - .5) / .5))) ** 3; g.save(); g.translate((1 - lower) * -W, 0);
    const tag = it.live ? `DIRETO ${it.place}` : 'ÚLTIMA HORA'; font(g, 25); g.fillStyle = it.live ? '#c22a2a' : '#e8692c'; g.fillRect(40, 494, g.measureText(tag).width + (it.live ? 62 : 40), 42); if (it.live && t % 1 < .6) ell(g, 64, 515, 8, 8, '#fff'); g.fillStyle = '#fff'; g.fillText(tag, it.live ? 82 : 60, 524);
    g.fillStyle = '#ffffff'; g.fillRect(40, 536, 1200, 122); let size = 43; font(g, size); while (g.measureText(it.title).width > 1150 && size > 28) font(g, --size); g.fillStyle = '#15203a'; const shown = it.title.slice(0, Math.max(0, Math.floor((p - .9) * 34))); g.fillText(shown, 62, 590);
    if (p > 3) { font(g, 26, 500); g.fillStyle = '#5a6578'; g.fillText(it.sub, 62, 634); } g.restore();
    // faixa a passar
    g.fillStyle = '#101a33'; g.fillRect(0, 670, W, 50); font(g, 25, 600); g.fillStyle = '#ffd66b'; const strip = Array.from({ length: 6 }, (_, i) => item(n - (n % 6) + 6 + i).title).join('   🐦   ') + '   🐦   ', sw = g.measureText(strip).width; for (let x = -((t * 105) % sw); x < W; x += sw) g.fillText(strip, x, 704);
    // canal, relógio e aviso
    g.fillStyle = 'rgba(10,18,38,.78)'; g.fillRect(40, 26, 300, 46); font(g, 27); g.fillStyle = '#ffd66b'; g.fillText('POMBO TV', 56, 58); g.fillStyle = '#fff'; g.fillText(new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }), 250, 58);
    font(g, 19, 600); g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'right'; g.fillText(it.real ? 'esta é mesmo verdade' : 'notícias 100% inventadas', W - 40, 46);
    // cortina entre notícias
    const wipe = p < WIPE ? 1 - p / WIPE : p > SEG - WIPE ? (p - SEG + WIPE) / WIPE : 0;
    if (wipe) { const e = wipe * wipe * (3 - 2 * wipe); g.fillStyle = '#e8692c'; g.fillRect(p < 1 ? W * (1 - e) : 0, 0, W * e, H); g.fillStyle = '#ffd66b'; g.fillRect(p < 1 ? W * (1 - e) - 26 : W * e, 0, 26, H); if (e > .75) { g.globalAlpha = (e - .75) * 4; g.fillStyle = '#fff'; g.textAlign = 'center'; font(g, 110); g.fillText('POMBO TV', W / 2, H / 2 + 20); font(g, 34, 500); g.fillText('as notícias que ninguém pediu', W / 2, H / 2 + 76); } }
    g.restore();
  };

  // janela grande
  const dlg = $('#dlg-tv'), cv = $('#tv-canvas'), g = cv.getContext('2d'), live = $('#tv-now'); let last = -1, before = 0;
  const loop = (ms) => { if (!dlg.open) return; requestAnimationFrame(loop); if (ms - before < 30) return; before = ms; draw(g, cv.width); const { n, it } = at(); if (n !== last) { last = n; live.textContent = `${it.title}. ${it.sub}.`; } };
  const next = () => { special = null; const t = now(); skip += SEG - (t % SEG) + .01; };
  $('#tv-next').addEventListener('click', next); $('#tv-close').addEventListener('click', () => dlg.close());
  // interrompe a emissão com uma notícia verdadeira (o navio), em direto, durante dois blocos
  let flashes = 0; const flash = (it) => { special = { from: now(), n: 10_000 + flashes++, it: { ...it, live: true, real: true } }; };
  // retrato do apresentador, para outros sítios (o dirigível)
  const portrait = (g, x, y, k, t) => { g.save(); g.translate(x, y); g.scale(k, k); pigeon(g, t, t, { live: false }); g.restore(); };
  return { draw, portrait, flash, next, open() { last = -1; dlg.showModal(); requestAnimationFrame(loop); }, setNames(list) { if (list.length) names = list; } };
}
