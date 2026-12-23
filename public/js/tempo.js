// Meteorologia do trabalho: o tempo lá fora resume, num olhar, como estão os projetos.
const RAINBOW_MS = 3 * 60_000;
export const WEATHER = { trovoada: ['⛈', 'Trovoada'], chuva: ['🌧', 'Chuva'], nevoeiro: ['🌫', 'Nevoeiro'], nublado: ['☁', 'Nublado'], arcoiris: ['🌈', 'Arco-íris'], limpo: ['☀', 'Céu limpo'] };

// do pior para o melhor: a primeira regra que se aplica manda; `last` = { stormy, clearedAt } da vez anterior
export function weatherOf(projects, last, now = Date.now()) {
  const find = (f) => projects.filter(f), names = (l) => l[0].displayName + (l.length > 1 ? ` e mais ${l.length - 1}` : '');
  const loop = find((p) => p.stuck?.kind === 'error'), err = find((p) => p.lastError), idle = find((p) => p.stuck?.kind === 'idle'), wait = find((p) => p.attention === 'permission');
  if (loop.length || err.length) {
    last.stormy = true; last.clearedAt = 0;
    return loop.length ? { kind: 'trovoada', why: `${names(loop)}: o mesmo erro repete-se` } : { kind: 'chuva', why: `${names(err)}: um erro por resolver` };
  }
  if (last.stormy) { last.stormy = false; last.clearedAt = now; }
  if (last.clearedAt && now - last.clearedAt < RAINBOW_MS) return { kind: 'arcoiris', why: 'já não há erros por resolver' };
  if (idle.length) return { kind: 'nevoeiro', why: `${names(idle)}: parou a meio` };
  if (wait.length) return { kind: 'nublado', why: `${names(wait)}: à tua espera` };
  const n = find((p) => p.status === 'working').length;
  return { kind: 'limpo', why: n ? `${n} a trabalhar, sem problemas` : 'tudo calmo' };
}
