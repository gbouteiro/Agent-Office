// Por onde começo: que projeto merece atenção a seguir. Só regras, sem ecrã: a primeira que se aplica decide, e dentro dela manda a ordem indicada.
import { daysTo, waited } from './prazos.js';

const DAY = 86400_000, SOON = 3; // prazo a esta distância (ou menos)
const since = (ts, now) => (now - ts >= 2 * DAY ? `${Math.floor((now - ts) / DAY)} dias` : waited(ts, now));
const left = (p) => (p.progress?.total || 0) - (p.progress?.done || 0);
const tasks = (n) => (n === 1 ? '1 tarefa por fazer' : `${n} tarefas por fazer`);
const oldest = (l, f) => Math.min(...l.map(f));

// cada regra dá null (não se aplica) ou { order, why }: a ordem menor vem primeiro
const RULES = [
  ['permission', (p, now) => p.attention === 'permission' && { order: p.attentionSince || now, why: p.attentionSince ? `Está parado à tua espera há ${since(p.attentionSince, now)}.` : 'Está parado à tua espera.' }],
  ['question', (p, now) => { if (!p.questions?.length) return null; const ts = oldest(p.questions, (q) => q.ts); return { order: ts, why: `Fez-te uma pergunta há ${since(ts, now)} e ainda não respondeste.` }; }],
  ['stuck', (p, now) => {
    if (p.stuck) return { order: p.stuck.since || now, why: p.stuck.kind === 'error' ? `Está encalhado: o mesmo erro já apareceu ${p.stuck.n} vezes.` : `Parou a meio do trabalho há ${since(p.stuck.since, now)}.` };
    return p.lastError && !p.live ? { order: p.lastError.ts, why: 'O último comando falhou e o trabalho parou aí.' } : null; // com a sessão ativa, o Claude ainda está a tratar disso
  }],
  ['deadline', (p, now) => {
    if (!p.deadlineTs || p.live || p.status === 'done' || left(p) <= 0) return null; const d = daysTo(p.deadlineTs, now); if (d > SOON) return null;
    return { order: p.deadlineTs, why: `${d < 0 ? 'O prazo já passou' : d === 0 ? 'O prazo é hoje' : d === 1 ? 'O prazo é amanhã' : `O prazo é daqui a ${d} dias`} e tem ${tasks(left(p))}.` };
  }],
  ['paused', (p, now) => p.status === 'paused' && left(p) > 0 && { order: -p.lastActivity, why: `Está em pausa há ${since(p.lastActivity, now)}, com ${tasks(left(p))}.` }],
];

// projects: os que estão à vista. Devolve [{ id, name, kind, why }], do mais para o menos urgente; cada projeto entra uma vez, pela regra mais forte
export function rank(projects, now = Date.now()) {
  const out = [];
  for (const p of projects) {
    if (p.hidden || p.short || p.archived) continue;
    for (const [i, [kind, rule]] of RULES.entries()) { const hit = rule(p, now); if (hit) { out.push({ id: p.id, name: p.displayName, kind, why: hit.why, i, order: hit.order }); break; } }
  }
  return out.sort((a, b) => a.i - b.i || a.order - b.order || (a.id < b.id ? -1 : 1)).map(({ id, name, kind, why }) => ({ id, name, kind, why }));
}
