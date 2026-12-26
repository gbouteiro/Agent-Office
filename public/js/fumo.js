// O pombo cantor: aparece numa nuvem de fumo, faz o número dele e desaparece noutra.
// O som (pombo-som.webm) não vai para o Git: sem ele, canta em silêncio.
// Vídeo com transparência (VP9); onde o browser não a souber ler, fica a imagem parada.
const W = 460, H = 640, PW = 330, PH = PW * 466 / 300, IN = .22, OUT = .35;

export function createSinger(canvas) {
  const g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let video, sound, still, puff, bits = [], raf = 0, last = 0, t0 = 0, end = 0, opaque = false;
  const load = () => {
    if (video) return; video = document.createElement('video'); video.src = '/img/pombo.webm'; video.muted = video.playsInline = video.loop = true; video.preload = 'auto'; sound = new Audio('/img/pombo-som.webm'); sound.preload = 'auto'; still = new Image(); still.src = '/img/pombo.webp';
    puff = document.createElement('canvas'); puff.width = puff.height = 128; const q = puff.getContext('2d');
    for (const [x, y, r] of [[64, 64, 60], [44, 54, 38], [84, 50, 34], [56, 84, 34], [82, 80, 32]]) { const s = q.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, 'rgba(255,255,255,.5)'); s.addColorStop(.5, 'rgba(236,239,244,.24)'); s.addColorStop(1, 'rgba(220,225,233,0)'); q.fillStyle = s; q.fillRect(0, 0, 128, 128); }
  };
  // nuvem à volta do corpo, mais espessa junto ao chão; `front` tapa o pombo, o resto fica atrás dele
  const burst = (n) => { for (let i = 0; i < (calm ? 0 : n); i++) { const a = Math.random() * 6.283, k = Math.random(); bits.push({ x: W / 2 + Math.cos(a) * k * 105, y: H - 70 - Math.random() ** 1.5 * PH * .85, vx: Math.cos(a) * (50 + k * 120), vy: -25 - Math.random() * 85, r: 48 + Math.random() * 60, a: a, w: (Math.random() - .5) * 1.6, age: -Math.random() * .12, life: .9 + Math.random() * 1.1, front: i % 3 > 0 }); } };
  const smoke = (front) => { for (const b of bits) { if (b.front !== front || b.age < 0) continue; const u = b.age / b.life, r = b.r * (.55 + u * 1.5); g.save(); g.globalAlpha = Math.min(1, b.age * 14) * (1 - u) ** 1.4; g.translate(b.x, b.y); g.rotate(b.a); g.drawImage(puff, -r, -r, r * 2, r * 2); g.restore(); } };
  const frame = (ms) => {
    const dt = Math.min(.05, (ms - last) / 1000 || 0), t = ms / 1000; last = ms; g.clearRect(0, 0, W, H);
    for (const b of bits) { b.age += dt; if (b.age < 0) continue; const f = Math.exp(-dt * 2.4); b.vx *= f; b.vy = b.vy * f - 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; } bits = bits.filter((b) => b.age < b.life);
    if (t > end - OUT && !frame.left) { frame.left = true; burst(30); } // a saída também leva fumo
    const k = Math.min(1, Math.max(0, (t - t0) / IN)) * Math.min(1, Math.max(0, (end - t) / OUT)), src = !opaque && video.readyState > 1 ? video : still;
    smoke(false);
    if (k > 0 && (src === video || still.complete)) { const s = calm ? 1 : .7 + .3 * k + Math.sin(k * Math.PI) * .07; g.save(); g.globalAlpha = k; g.translate(W / 2, H - 44); g.scale(s, s); g.drawImage(src, -PW / 2, -PH, PW, PH); g.restore(); }
    smoke(true);
    if (t < end || bits.length) raf = requestAnimationFrame(frame); else { raf = 0; video.pause(); canvas.hidden = true; }
  };
  // sem transparência, o canto do vídeo vem pintado
  const check = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const q = c.getContext('2d'); q.drawImage(video, 0, 0, 8, 8, 0, 0, 1, 1); opaque = q.getImageData(0, 0, 1, 1).data[3] > 40; };
  return {
    load, get on() { return raf > 0; },
    pop() { load(); canvas.width = W; canvas.height = H; canvas.hidden = false; const t = performance.now() / 1000; t0 = t + (calm ? 0 : .12); end = t + 7.7; frame.left = false; video.currentTime = sound.currentTime = 0; sound.play().catch(() => {}); video.play().then(check).catch(() => { opaque = true; }); burst(38); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; bits = []; video?.pause(); sound?.pause(); canvas.hidden = true; },
  };
}
