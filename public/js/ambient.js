// Som ambiente (opcional), todo sintetizado no browser: teclados, máquina de café e pingue-pongue.
// Cada som fica mais baixo quanto mais longe a câmara estiver e sai do lado certo do ecrã.
import * as THREE from 'three';

export class Ambient {
  constructor(camera) { this.camera = camera; this.on = false; this.ctx = null; this.next = new Map(); this.v = new THREE.Vector3(); }

  // o browser só deixa tocar depois de um clique na página: resume() é chamado nessa altura
  setOn(on) { this.on = on; if (on) this.resume(); else this.ctx?.suspend(); }
  resume() {
    if (!this.on || document.hidden) return;
    try { this.ctx ||= this.setup(); this.ctx.resume(); } catch { this.on = false; }
  }
  pause() { this.ctx?.suspend(); }

  setup() {
    const ctx = new AudioContext();
    this.out = ctx.createGain(); this.out.gain.value = 1; this.out.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // máquina de café: ruído grave contínuo, com o volume a zero enquanto ninguém a usa
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .8;
    const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 7; depth.gain.value = 160; lfo.connect(depth).connect(f.frequency); lfo.start();
    this.coffeeGain = ctx.createGain(); this.coffeeGain.gain.value = 0; this.coffeePan = ctx.createStereoPanner();
    src.connect(f).connect(this.coffeeGain).connect(this.coffeePan).connect(this.out); src.start();
    return ctx;
  }

  // volume (0..1) e lado (-1..1) de um ponto da cena
  place(pos) {
    const d = this.camera.position.distanceTo(pos);
    const p = this.v.copy(pos).project(this.camera);
    return { vol: 1 / (1 + (d / 16) ** 2), pan: Math.max(-.8, Math.min(.8, p.z < 1 ? p.x : 0)) };
  }
  click(pos, freq, len, gain) {
    const { ctx } = this; const { vol, pan } = this.place(pos); const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain * vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(this.out); s.start(t, Math.random() * 1.8, len + .02);
  }
  get ready() { return this.on && this.ctx?.state === 'running'; }

  // batida da bola: raquete mais aguda, mesa mais grave
  pong(pos, racket) { if (this.ready) this.click(pos, racket ? 1500 : 900, .06, .8); }

  // typing = [{ id, pos }] de quem está a escrever; coffee = posição da máquina quando está a tirar café
  tick(typing, coffee) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    for (const id of this.next.keys()) if (!typing.some((w) => w.id === id)) this.next.delete(id);
    for (const { id, pos } of typing) {
      const at = this.next.get(id) ?? now + Math.random();
      if (now < at) { this.next.set(id, at); continue; }
      this.click(pos, 2200 + Math.random() * 1600, .03 + Math.random() * .02, .35);
      // rajadas de teclas com pausas para pensar
      this.next.set(id, now + (Math.random() < .07 ? .8 + Math.random() * 1.8 : .07 + Math.random() * .13));
    }
    const c = coffee && this.place(coffee);
    this.coffeeGain.gain.setTargetAtTime(c ? .3 * c.vol : 0, now, .3);
    if (c) this.coffeePan.pan.setTargetAtTime(c.pan, now, .1);
  }
}
