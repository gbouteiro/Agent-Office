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

// Os ecrãs desenhados em canvas mudam muitas vezes por segundo, e mandar cada um para a placa gráfica faz a imagem esperar.
// Aqui ficam em fila e segue um por imagem, o que espera há mais tempo; se mudar outra vez entretanto, só vai o último desenho.
const queue = new Set();
export function pace(tex) {
  let drawn = false;
  Object.defineProperty(tex, 'needsUpdate', { set(on) { if (!on) return; if (drawn) queue.add(tex); else { drawn = true; send(tex); } } }); // o primeiro desenho segue logo
  return tex;
}
const send = (tex) => { tex.version++; tex.source.needsUpdate = true; };
export function sendScreens(all) { for (const tex of queue) { queue.delete(tex); send(tex); if (!all) return; } }

// Ordem de desenho: primeiro o que tem luzes (o escritório, que está à frente e tapa a cidade, poupando píxeis) e depois junto
// o que usa o mesmo programa. O three só ordena por material e trocava de programa mais de cem vezes por imagem.
export function sortByProgram(renderer) {
  const id = (m) => renderer.properties.get(m).currentProgram?.id ?? 0, lit = (m) => (m.lights || m.isMeshStandardMaterial ? 0 : 1);
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || lit(a.material) - lit(b.material) || id(a.material) - id(b.material) || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id);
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
