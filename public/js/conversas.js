// Conversas: de vez em quando alguém diz uma frase feita com factos verdadeiros do seu projeto (nada é inventado).
import { hoursOf } from './mundo.js';
import { daysTo } from './prazos.js';

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const SKY = { trovoada: 'Que trovoada. Alguém anda às voltas com o mesmo erro.', chuva: 'Está a chover. Há um erro por resolver.', nevoeiro: 'Não se vê nada com este nevoeiro. Alguém parou a meio.', nublado: 'Está a ficar nublado. Alguém precisa de uma resposta.', arcoiris: 'Olha, um arco-íris! A chuva passou.', limpo: 'Céu limpo. Assim dá gosto.' };

export function linesFor(p, weather, now = Date.now()) {
  const out = [], f = p.topFiles?.[0], h = Math.round(hoursOf(p)), left = p.progress.total - p.progress.done, doing = p.tasks.find((t) => t.status === 'in_progress'), next = p.tasks.find((t) => t.status === 'pending');
  if (p.attention === 'permission') return ['Preciso de uma resposta tua para continuar.', 'Fiz-te uma pergunta. Podes ir ver?'];
  if (p.stuck?.kind === 'error') return [`É a ${p.stuck.n}.ª vez que me dá o mesmo erro…`];
  if (p.lastError) out.push('Um comando falhou. Deixa-me tentar outra vez.');
  if (p.checks?.running) out.push('Agora é cruzar os dedos: estou a correr isto.');
  if (p.checks?.passed) out.push(`Hoje já passaram ${plural(p.checks.passed, 'verificação', 'verificações')}.`);
  if (f?.edits > 4) out.push(`O ${f.file}, outra vez. Já lhe mexi ${f.edits} vezes.`);
  if (h >= 2) out.push(`Já lá vão ${h} horas neste projeto.`);
  if (p.status === 'working' && doing) out.push(`Estou nisto: ${doing.title}.`);
  if (p.status === 'paused' && next) out.push(`Quando voltarmos, falta: ${next.title}.`);
  if (left === 1) out.push('Só falta uma tarefa!');
  else if (left > 1 && p.progress.done) out.push(`${plural(p.progress.done, 'feita', 'feitas')}, faltam ${left}.`);
  if (p.status === 'done') out.push('Está tudo feito. Vou só apreciar o momento.');
  if (p.completions?.[0] && now - p.completions[0].ts < 86400_000) out.push(`Acabei isto há pouco: ${p.completions[0].title}.`);
  if (p.deadlineTs && p.status !== 'done') { const d = daysTo(p.deadlineTs); if (d >= 0 && d <= 14) out.push(d === 0 ? 'O prazo é hoje!' : d === 1 ? 'O prazo é amanhã.' : `Faltam ${d} dias para o prazo.`); }
  if (p.stale) out.push(`Há ${Math.floor((now - p.lastActivity) / 86400_000)} dias que ninguém me liga.`);
  if (p.note) out.push('Deixaste-me uma nota no monitor.');
  out.push(SKY[weather]);
  return out;
}

// workers() = trabalhadores à vista; near(pos) = distância à câmara
export function createTalk({ workers, near, weather, quiet }) {
  let nextAt = performance.now() + 9000; const said = new Map();
  const say = (w, secs = 6) => {
    if (!w?.project) return;
    const all = linesFor(w.project, weather()), old = said.get(w.id) || [], fresh = all.filter((l) => !old.includes(l)), line = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
    said.set(w.id, [...(fresh.length ? old : []), line]);
    let el = w.labelEl.querySelector('.speech'); if (!el) { el = document.createElement('div'); el.className = 'speech'; w.labelEl.prepend(el); }
    el.textContent = line; clearTimeout(w._sayT); w._sayT = setTimeout(() => el.remove(), secs * 1000);
  };
  return {
    say,
    tick() {
      if (performance.now() < nextAt) return; nextAt = performance.now() + 13_000 + Math.random() * 9000;
      if (quiet()) return;
      const list = workers().filter((w) => w.mode !== 'walk' && near(w.group.position) < 34); if (!list.length) return;
      const w = list[Math.floor(Math.random() * list.length)]; say(w);
      // quem está mesmo ao lado responde
      const o = list.find((x) => x !== w && x.group.position.distanceTo(w.group.position) < 1.6); if (o) setTimeout(() => say(o, 5), 2600);
    },
  };
}
