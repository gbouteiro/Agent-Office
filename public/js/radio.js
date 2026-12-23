// Rádio do escritório: música calma composta na hora (WebAudio, sem ficheiros nem internet).
// Quanto mais gente a trabalhar, mais instrumentos; com erros por resolver, os acordes ficam tristes.
const BPM = 74, STEP = 60 / BPM / 4; // semicolcheias
const HAPPY = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], SAD = [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]];
const PENTA = [72, 74, 76, 79, 81, 84], hz = (m) => 440 * 2 ** ((m - 69) / 12);

// mood() = { working: n, sad: bool }
export function createRadio({ mood }) {
  let ctx = null, out, noise, timer = null, step = 0, at = 0, now = { working: 0, sad: false }, last = 3;
  const setup = () => {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; out.connect(lp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // chiado de vinil, muito baixinho
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'highpass'; f.frequency.value = 3000; g.gain.value = .006; s.connect(f).connect(g).connect(out); s.start();
  };
  const tone = (m, t, len, vol, type = 'triangle', attack = .01) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(m); o.detune.value = (Math.random() - .5) * 9;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
  };
  const hiss = (t, freq, len, vol) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .8, len + .02); };
  const kick = (t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(.42, t); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(out); o.start(t); o.stop(t + .26); };
  const play = (s, t) => {
    const k = s % 16, chord = (now.sad ? SAD : HAPPY)[Math.floor(s / 16) % 4], n = now.working, swing = k % 2 ? STEP * .16 : 0; t += swing;
    if (k === 0) { now = mood(); chord.forEach((m, i) => tone(m, t + i * .025, STEP * 15, .055, 'triangle', .06)); }
    if (k === 10) chord.slice(1).forEach((m) => tone(m, t, STEP * 5, .035));
    if (n >= 1 && (k === 0 || k === 7 || k === 10)) tone(chord[0] - 12, t, STEP * 5, .16, 'sine');
    if (n >= 2) { if (k === 0 || k === 9) kick(t); if (k === 4 || k === 12) hiss(t, 1700, .13, .12); }
    if (n >= 3 && k % 2 === 0) hiss(t, 7500, .04, k % 4 ? .035 : .055);
    if (n >= 4 && Math.random() < (k % 4 === 2 ? .5 : .12)) { last = Math.max(0, Math.min(5, last + Math.floor(Math.random() * 3) - 1)); tone(PENTA[last] - (now.sad ? 3 : 0), t, STEP * 6, .06, 'sine'); }
  };
  return {
    get on() { return !!timer; },
    toggle() {
      if (timer) { clearInterval(timer); timer = null; out.gain.setTargetAtTime(0, ctx.currentTime, .15); setTimeout(() => { if (!timer) ctx.suspend(); }, 900); return false; }
      if (!ctx) setup(); ctx.resume(); now = mood(); step = 0; at = ctx.currentTime + .1; out.gain.setTargetAtTime(.8, ctx.currentTime, .4);
      // agenda 0,3 s à frente; em segundo plano o browser abranda os temporizadores, por isso salta o que já passou
      timer = setInterval(() => { if (at < ctx.currentTime - .1) at = ctx.currentTime + .05; while (at < ctx.currentTime + (document.hidden ? 1.4 : .3)) { play(step++, at); at += STEP; } }, 80);
      return true;
    },
  };
}
