// Telejornal da Pombo TV: notícias inventadas, só para rir. Um único desenho animado em canvas serve o ecrã do largo e a janela grande.
import { $ } from './ui.js';
import { createSinger } from './fumo.js';

const W = 1280, H = 720, SEG = 15, WIPE = .7, HUFF = 2.9, THROW = .62; // HUFF: duração do amuo; THROW: instante em que larga os papéis
// [notícia, fonte, movimento da fotografia]; {n} é alguém do escritório. A ordem é a das fotografias em img/noticias
const NEWS = [
  ['Professor ameaça obrigar alunos a não usar IA', 'Turma em choque: “E agora, pensamos com quê?”', 'persegue'],
  ['Programador lê a documentação e resolve tudo à primeira', 'Colegas pedem uma investigação', 'cresce'],
  ['Reunião que podia ter sido um email acaba por ser duas reuniões', 'Está marcada uma terceira para perceber porquê', 'multiplica'],
  ['Gata do escritório promovida a gestora de projeto', 'Primeira medida: sesta obrigatória às onze', 'salta'],
  ['Encontrado comentário no código que ainda é verdade', 'Museu já fez uma proposta', 'gira'],
  ['Impressora funciona à primeira e assusta o prédio inteiro', 'Bombeiros aconselham a não lhe tocar', 'treme'],
  ['Estudante começa o trabalho com três semanas de antecedência', 'A família diz que não notou sinais', 'cresce'],
  ['Falta de ponto e vírgula mantém cidade parada durante quatro horas', 'O ponto e vírgula estava em casa, bem de saúde', 'persegue'],
  ['Pastel de nata exige ser tratado por doutor', 'Canela recusa comentar', 'salta'],
  ['Senha “123456” sente-se ignorada desde que há senhas fortes', '“Eu estava lá para toda a gente”, desabafa', 'treme'],
  ['Rato perde o cursor e pede ajuda a transeuntes', 'Foi visto pela última vez no segundo ecrã', 'persegue'],
  ['Cientistas confirmam: funciona, mas ninguém sabe porquê', 'Recomendação oficial: não mexer', 'gira'],
  ['Eletricidade vai abaixo e equipa descobre que tem janelas', 'Há relatos de conversas entre colegas', 'treme'],
  ['Homem fecha 214 separadores do browser e chora de alívio', 'O computador levantou voo', 'sobe'],
  ['Robô aspirador pede férias depois de conhecer o tapete', 'Sindicato fala em condições desumanas', 'persegue'],
  ['Café acaba às 9h12 e produtividade muda de nome', 'Passa a chamar-se “boa vontade”', 'cai'],
  ['Aluno entrega trabalho com o nome certo no ficheiro', 'Chamava-se mesmo “final” e era o final', 'cresce'],
  ['Elétrico 28 chega a horas e ninguém está na paragem', 'Passageiros dizem que foram apanhados de surpresa', 'persegue'],
  ['Teste falha só quando há alguém a ver', 'O teste diz que é tímido', 'treme'],
  ['Inteligência artificial pede ajuda a um estagiário', 'O estagiário foi perguntar à IA', 'gira'],
  ['Pombos exigem Wi-Fi nas praças', 'Este canal declara que não tem interesse no assunto', 'multiplica'],
  ['Nuvem afinal é o computador de outra pessoa', 'A pessoa pede que desliguem quando saírem', 'sobe'],
  ['Cadeira de escritório bate recorde de voltas em videochamada', 'O microfone estava ligado', 'gira'],
  ['Chuva de meteoros afinal era confettis de uma tarefa concluída', 'Astrónomos pedem que avisem antes', 'cai'],
  ['Erro 404 encontrado', 'Procurava-se desde 1998', 'salta'],
  ['Avó resolve problema informático com um pano por cima', 'Técnicos tiram apontamentos', 'cresce'],
  ['{n} garante que na sua secretária funciona', 'A secretária foi enviada para produção', 'sobe'],
  ['{n} diz “é só mais cinco minutos” e desaparece no tempo', 'Foi visto um casaco no ano de 2031', 'gira'],
  ['{n} deita fora o caderno e lembra-se de tudo', 'De tudo, menos de onde pôs o caderno', 'cai'],
  ['{n} ganha discussão com o corretor ortográfico', 'O corretor já prometeu “vingança”, ou “vinagre”', 'salta'],
];
// de onde fala o repórter, nos diretos
const PLACES = ['da copa', 'do telhado', 'de debaixo da mesa', 'da rotunda', 'da fila do café', 'do parapeito'];

export function createTelejornal() {
  const order = NEWS.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  order.sort((a, b) => (b === 0) - (a === 0)); // abre com a grande notícia do dia
  let names = ['O estagiário'], skip = 0, huff = -9; // huff: quando o pombo ficou ofendido
  const now = () => performance.now() / 1000 + skip;
  const item = (n) => { const photo = order[n % order.length], [t, sub, move] = NEWS[photo]; return { photo, title: t.replace('{n}', names[n % names.length]), sub, move, live: n % 4 === 2, place: PLACES[n % PLACES.length] }; };
  const at = () => { const t = now(), n = Math.floor(t / SEG); return { n, p: t % SEG, t, it: item(n) }; };
  const font = (g, n, w = 700) => { g.font = `${w} ${n}px "Space Grotesk", sans-serif`; };
  const ell = (g, x, y, rx, ry, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); g.fill(); };

  // fotografias (domínio público, ver img/noticias/CREDITOS.md); carregam-se quando a notícia se aproxima
  const pics = new Map();
  const pic = (i) => { if (!pics.has(i)) { const im = new Image(); im.src = `/img/noticias/${String(i).padStart(2, '0')}.webp`; pics.set(i, im); } return pics.get(i); };
  // folha com linhas de texto
  const sheet = (g, x, y, r, w = 92, h = 118) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-w / 2 + 5, -h / 2 + 6, w, h); g.fillStyle = '#fffdf6'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#a9b4c2'; for (let i = 0; i < 6; i++) g.fillRect(-w / 2 + 12, -h / 2 + 16 + i * 16, (i % 3 === 2 ? .45 : .74) * w, 5); g.restore(); };

  // o pombo Correia: (0,0) é o meio do tampo da mesa
  // q: segundos desde que ficou ofendido (sem amuo, fica de fora)
  const ease = (a, b, q) => { const u = Math.min(1, Math.max(0, (q - a) / (b - a))); return u * u * (3 - 2 * u); };
  const pigeon = (g, t, p, { live }, q = HUFF) => {
    const mad = q < HUFF, dip = mad ? ease(0, .38, q) - ease(.46, THROW, q) : 0, fling = mad ? ease(.46, THROW + .04, q) - ease(1.35, 1.7, q) : 0, sulk = mad ? ease(1.4, 1.8, q) : 0; // baixa-se, atira, amua
    const talk = !mad && p > 1.4 && p < 10.4, shuffle = !talk; // a falar, ou a baralhar as folhas
    const beat = Math.sin(t * 9), mouth = talk && Math.sin(t * 2.1) > -.82 ? Math.abs(Math.sin(t * 13)) * (.6 + .4 * Math.sin(t * 5)) : 0;
    const hop = fling ? Math.sin(Math.min(1, Math.max(0, (q - .46) / .62)) * Math.PI) * 74 : 0;
    const jerk = talk ? Math.max(0, Math.sin(t * 3.4)) ** 6 * 20 : fling, sway = Math.sin(t * 1.1) * 7, blink = sulk > .9 || t % 3.3 < .13 || (t + .3) % 7.1 < .1;
    g.save(); g.translate(sway, Math.sin(t * 2.2) * 3 + dip * 46 - hop); g.scale(1 + dip * .07 - fling * .03, 1 - dip * .1 + fling * .05); if (mad) g.rotate(Math.sin(q * 34) * .012 * (1 - sulk));
    // corpo, casaco e gravata
    ell(g, 0, -92, 158, 176, '#6f7f95'); g.fillStyle = live ? '#e3b62f' : '#1f2b49'; g.beginPath(); g.moveTo(-162, 20); g.quadraticCurveTo(-176, -170, -60, -214); g.lineTo(60, -214); g.quadraticCurveTo(176, -170, 162, 20); g.fill();
    g.fillStyle = '#f7f4ec'; g.beginPath(); g.moveTo(-52, -216); g.lineTo(0, -62); g.lineTo(52, -216); g.fill();
    g.fillStyle = '#e8692c'; g.beginPath(); g.moveTo(-15, -196); g.lineTo(15, -196); g.lineTo(9, -174); g.lineTo(22 + beat * talk * 2, -92); g.lineTo(0, -66); g.lineTo(-22 + beat * talk * 2, -92); g.lineTo(-9, -174); g.fill();
    g.strokeStyle = live ? '#b48c14' : '#33426b'; g.lineWidth = 7; g.beginPath(); g.moveTo(-54, -214); g.lineTo(-20, -40); g.moveTo(54, -214); g.lineTo(20, -40); g.stroke();
    // cabeça, com aquele avanço de pombo
    g.save(); g.translate(jerk, -282 + jerk * .35 - (shuffle ? 4 : 0) + dip * 30 - fling * 20); g.rotate(mad ? sulk * -.2 : Math.sin(t * 1.7) * .05 + (shuffle ? .12 : 0));
    ell(g, 0, 66, 66, 54, '#3f9c83'); ell(g, 0, 78, 60, 34, '#8a5bb0'); ell(g, 0, 0, 84, 82, '#8494aa'); ell(g, -26, -30, 40, 26, 'rgba(255,255,255,.16)', -.4);
    g.strokeStyle = '#59677c'; g.lineWidth = 9; g.lineCap = 'round'; for (const [x, k] of [[-18, -34], [0, -6], [18, 26]]) { g.beginPath(); g.moveTo(x * .5, -76); g.quadraticCurveTo(x, -108, x + k + Math.sin(t * 3) * 4, -112); g.stroke(); }
    const lx = mad ? sulk * -11 : Math.sin(t * .8) * 5 * !talk, ly = mad ? 8 - fling * 20 : shuffle ? 12 : 0;
    for (const s of [-1, 1]) { ell(g, s * 36, -10, 28, blink ? 4 : 30, '#ffffff'); if (!blink) { ell(g, s * 34 + lx, -8 + ly, 14, 15, '#e8692c'); ell(g, s * 34 + lx, -8 + ly, 8, 9, '#14161c'); ell(g, s * 34 + lx + 4, -13 + ly, 3, 3, '#fff'); } g.strokeStyle = '#3b475a'; g.lineWidth = 8; const up = talk ? Math.max(0, Math.sin(t * 2.3)) * 12 : 0; g.beginPath(); g.moveTo(s * 58, mad ? -60 : -46 - up); g.lineTo(s * (mad ? 12 : 18), mad ? -32 : -52 - up * .6); g.stroke(); }
    g.fillStyle = '#d98324'; g.beginPath(); g.moveTo(-22, 26); g.lineTo(22, 26); g.lineTo(0, 48 + mouth * 26); g.fill(); g.fillStyle = '#7a2a1c'; if (mouth > .08) { g.beginPath(); g.moveTo(-17, 27); g.lineTo(17, 27); g.lineTo(0, 34 + mouth * 24); g.fill(); }
    g.fillStyle = '#f3a43b'; g.beginPath(); g.moveTo(-26, 26); g.quadraticCurveTo(0, 4, 26, 26); g.lineTo(0, 46); g.fill(); ell(g, 0, 15, 15, 7, '#f4efe6');
    if (mad && q > 1.75) { const u = ease(1.75, 2.15, q); sheet(g, Math.sin(q * 7) * 40 * (1 - u), -420 + u * 332, (1 - u) * 1.2 + .14, 96, 74); } // e uma folha acaba por lhe cair em cima
    g.restore();
    // asas e papéis
    const wing = (s, x, y, cx = 196, cy = -46) => { g.strokeStyle = live ? '#cfa324' : '#2a3960'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 138, -128); g.quadraticCurveTo(s * cx, cy, x, y); g.stroke(); for (let i = 0; i < 3; i++) ell(g, x - s * (10 + i * 5), y - 10 + i * 13, 24, 9, '#7f8fa6', -s * .25); };
    if (mad) {
      // junta a papelada, desce com ela, atira tudo com as duas asas e acaba de asas cruzadas
      const k = ease(0, .3, q), hx = (96 - k * 44) * (1 - fling) + fling * 214 - sulk * 88, hy = (-34 + dip * 22) * (1 - fling) - fling * 392 - sulk * 74, cx = 196 + fling * 44, cy = -46 - fling * 150;
      if (q < THROW) for (let i = 0; i < 6; i++) sheet(g, (i - 2.5) * 9, hy - 40 - i * 3, (i - 2.5) * .07 + Math.sin(q * 40 + i) * .02);
      wing(-1, -hx, hy, cx, cy); wing(1, hx, hy + sulk * 26, cx, cy);
    } else if (live) { wing(1, 118, -36); g.fillStyle = '#23262e'; const mx = 56, my = -150 + jerk * .5; g.save(); g.translate(mx, my); g.rotate(-.35); g.fillRect(-10, 0, 20, 108); ell(g, 0, -10, 24, 28, '#3b3f4a'); g.fillStyle = '#e8692c'; g.fillRect(-20, 16, 40, 24); g.restore(); wing(-1, 40, -58); sheet(g, 138, -58, .2 + Math.sin(t * 11) * .16, 80, 100); }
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

  // a fotografia da notícia, com o movimento de câmara que lhe calhou
  const show = (g, { photo, move }, p, x, y, w, h) => {
    const im = pic(photo); if (!im.complete || !im.naturalWidth) return;
    const u = Math.min(1, p / SEG); let z = 1.12, dx = 0, dy = 0, r = 0;
    if (move === 'persegue') { z = 1.2; dx = (.5 - u) * .16; } else if (move === 'cresce') z = 1.02 + u * .3; else if (move === 'salta') z = 1.06 + Math.abs(Math.sin(p * 3)) ** 8 * .07;
    else if (move === 'treme') { const k = p % 3 < .7 ? 1 : 0; dx = Math.sin(p * 47) * .008 * k; dy = Math.cos(p * 53) * .008 * k; } else if (move === 'gira') { z = 1.3; r = (u - .5) * .16; }
    else if (move === 'multiplica') z = 1.4 - Math.min(3, Math.floor(p / 1.6)) * .13; else if (move === 'sobe') { z = 1.2; dy = (u - .5) * .16; } else if (move === 'cai') { z = 1.2; dy = (.5 - u) * .16; }
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z, iw = im.naturalWidth * s, ih = im.naturalHeight * s;
    g.save(); g.translate(x + w / 2 + dx * w, y + h / 2 + dy * h); g.rotate(r); g.drawImage(im, -iw / 2, -ih / 2, iw, ih); g.restore();
    font(g, 17, 600); g.fillStyle = 'rgba(10,18,38,.7)'; g.fillRect(x, y + h - 30, 152, 30); g.fillStyle = '#fff'; g.fillText('Foto de arquivo', x + 12, y + h - 9);
  };

  const draw = (g, w) => {
    const { n, p, t, it } = at(), q = t - huff; g.save(); g.setTransform(w / W, 0, 0, w / W, 0, 0); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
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
    g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); show(g, it, p, bx, by, bw, bh); if (p > SEG - 5) pic(item(n + 1).photo); g.restore();
    // pombo e mesa
    g.save(); g.translate(330, it.live ? 590 : 540); pigeon(g, t, p, it, q); g.restore();
    if (it.live) { g.fillStyle = '#8d979b'; g.fillRect(0, 600, W, 80); }
    else { g.fillStyle = '#e9eef7'; g.fillRect(40, 536, 580, 16); g.fillStyle = '#3a63a8'; g.fillRect(60, 552, 540, 60); }
    // rodapé: etiqueta, notícia a escrever-se e fonte
    const lower = 1 - (1 - Math.min(1, Math.max(0, (p - .5) / .5))) ** 3; g.save(); g.translate((1 - lower) * -W, 0);
    const tag = it.live ? `DIRETO ${it.place}` : 'ÚLTIMA HORA'; font(g, 25); g.fillStyle = it.live ? '#c22a2a' : '#e8692c'; g.fillRect(40, 494, g.measureText(tag).width + (it.live ? 62 : 40), 42); if (it.live && t % 1 < .6) ell(g, 64, 515, 8, 8, '#fff'); g.fillStyle = '#fff'; g.fillText(tag, it.live ? 82 : 60, 524);
    g.fillStyle = '#ffffff'; g.fillRect(40, 536, 1200, 122); let size = 43; font(g, size); while (g.measureText(it.title).width > 1150 && size > 28) font(g, --size); g.fillStyle = '#15203a'; const shown = it.title.slice(0, Math.max(0, Math.floor((p - .9) * 34))); g.fillText(shown, 62, 590);
    if (p > 3) { font(g, 26, 500); g.fillStyle = '#5a6578'; g.fillText(it.sub, 62, 634); } g.restore();
    // faixa a passar
    g.fillStyle = '#101a33'; g.fillRect(0, 670, W, 50); font(g, 25, 600); g.fillStyle = '#ffd66b'; const strip = Array.from({ length: 6 }, (_, i) => item(n - (n % 6) + 6 + i).title).join('   |   ') + '   |   ', sw = g.measureText(strip).width; for (let x = -((t * 105) % sw); x < W; x += sw) g.fillText(strip, x, 704);
    // canal, relógio e aviso
    g.fillStyle = 'rgba(10,18,38,.78)'; g.fillRect(40, 26, 300, 46); font(g, 27); g.fillStyle = '#ffd66b'; g.fillText('POMBO TV', 56, 58); g.fillStyle = '#fff'; g.fillText(new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }), 250, 58);
    font(g, 19, 600); g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'right'; g.fillText('notícias 100% inventadas', W - 40, 46);
    // os papéis saem-lhe das asas para cima, abrem em leque e caem a esvoaçar
    const f = q - THROW; if (f > 0 && q < HUFF) for (let i = 0; i < 16; i++) {
      const u = i / 15 * 2 - 1, up = 420 + (i * 137) % 290, top = up / 1250, fall = Math.max(0, f - top), vy = f < top ? -up * f + 625 * f * f : -up * up / 2500 + (190 + i % 5 * 32) * fall * Math.min(1, fall * 2.2);
      sheet(g, 330 + u * 90 + u * 330 * (1 - Math.exp(-f * 1.7)) + Math.sin(fall * 5 + i) * 46 * Math.min(1, fall * 2), (it.live ? 250 : 200) + vy, (i % 2 ? 1 : -1) * f * (5 - Math.min(3.6, f * 2)) + u * .8, 80 * (.35 + .65 * Math.abs(Math.cos(f * (3 + i % 3) + i))), 102);
    }
    // cortina entre notícias
    const wipe = p < WIPE ? 1 - p / WIPE : p > SEG - WIPE ? (p - SEG + WIPE) / WIPE : 0;
    if (wipe) { const e = wipe * wipe * (3 - 2 * wipe); g.fillStyle = '#e8692c'; g.fillRect(p < 1 ? W * (1 - e) : 0, 0, W * e, H); g.fillStyle = '#ffd66b'; g.fillRect(p < 1 ? W * (1 - e) - 26 : W * e, 0, 26, H); if (e > .75) { g.globalAlpha = (e - .75) * 4; g.fillStyle = '#fff'; g.textAlign = 'center'; font(g, 110); g.fillText('POMBO TV', W / 2, H / 2 + 20); font(g, 34, 500); g.fillText('as notícias que ninguém pediu', W / 2, H / 2 + 76); } }
    g.restore();
  };

  // janela grande
  const dlg = $('#dlg-tv'), cv = $('#tv-canvas'), g = cv.getContext('2d'), live = $('#tv-now'); let last = -1, before = 0;
  const loop = (ms) => { if (!dlg.open) return; requestAnimationFrame(loop); if (ms - before < 30) return; before = ms; draw(g, cv.width); const { n, it } = at(); if (n !== last) { last = n; said.textContent = ''; live.textContent = `${it.title}. ${it.sub}.`; } };
  const next = () => { const t = now(); skip += SEG - (t % SEG) + .01; };
  $('#tv-next').addEventListener('click', next); $('#tv-close').addEventListener('click', () => dlg.close());
  // reações: as boas chamam o pombo cantor; a má tira a notícia da emissão até se recarregar a página
  const singer = createSinger($('#tv-singer')), said = $('#tv-said'); let boo = 0;
  for (const b of dlg.querySelectorAll('[data-like]')) b.addEventListener('click', () => { singer.pop(); said.textContent = b.dataset.like; });
  $('#tv-boo').addEventListener('click', () => {
    if (boo) return; huff = now(); const { photo } = at().it;
    boo = setTimeout(() => { boo = 0; const i = order.indexOf(photo), same = at().it.photo === photo; if (order.length > 8 && i >= 0) order.splice(i, 1); if (same) next(); }, HUFF * 1000 - 100); said.textContent = 'O pombo ficou ofendido. Esta notícia não volta a passar hoje.';
  });
  dlg.addEventListener('close', () => { singer.stop(); clearTimeout(boo); boo = 0; });
  // retrato do apresentador, para outros sítios (o dirigível)
  const portrait = (g, x, y, k, t) => { g.save(); g.translate(x, y); g.scale(k, k); pigeon(g, t, t, { live: false }); g.restore(); };
  return { draw, portrait, next, open() { last = -1; singer.load(); dlg.showModal(); requestAnimationFrame(loop); }, setNames(list) { if (list.length) names = list; } };
}
