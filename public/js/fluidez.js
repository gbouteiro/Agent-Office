// Fluidez: prepara tudo antes de se ver e, num computador mais lento, escolhe uma resolução que ele aguente.
const STEPS = [1, .85, .7], SLOW = 22; // ms por imagem a partir dos quais se baixa a resolução

// Desenha uma vez tudo o que há na cena, mesmo fora do enquadramento ou escondido (golfinhos, chuva, casca do passeio…).
// Sem isto, cada coisa só era preparada na primeira vez que aparecia, e rodar a câmara parava a imagem uns décimos de segundo.
// As luzes ficam como estão: o número delas faz parte de cada material.
export function warmUp(renderer, scene, camera) {
  const culled = [], hidden = [];
  scene.traverse((o) => { if (!o.visible && !o.isLight) { o.visible = true; hidden.push(o); } if (o.frustumCulled && (o.isMesh || o.isPoints || o.isLine)) { o.frustumCulled = false; culled.push(o); } });
  try { renderer.render(scene, camera); } finally { for (const o of culled) o.frustumCulled = true; for (const o of hidden) o.visible = false; }
}

// Só durante o carregamento: mudar a resolução com a cena à vista para a imagem quase meio segundo.
export function fitResolution(renderer, scene, camera) {
  const gl = renderer.getContext(), px = new Uint8Array(4), full = renderer.getPixelRatio();
  const cost = () => { let best = Infinity; for (let i = 0; i < 4; i++) { const t = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); best = Math.min(best, performance.now() - t); } return best; }; // readPixels: espera que a placa acabe
  let ms = cost();
  for (const k of STEPS.slice(1)) {
    if (ms < SLOW) return; const before = renderer.getPixelRatio(); renderer.setPixelRatio(full * k); const now = cost();
    if (now > ms * .92) { renderer.setPixelRatio(before); return; } // não ajudou: o que demora não são os píxeis
    ms = now;
  }
}
