// Rever o dia: o escritório volta atrás e repete o dia em câmara rápida (quem trabalhou, quando, e o que acabou).
import { $, api } from './ui.js';

const SLOTS = 144, SLOT_MS = 600_000, RUN_S = 40; // blocos de 10 min; o dia inteiro passa em ~meio minuto
const hhmm = (slot) => `${String(Math.floor(slot / 6)).padStart(2, '0')}:${String(Math.floor(slot % 6) * 10).padStart(2, '0')}`;

// live() = último estado do servidor; apply(estado) mostra-o; onTime(hora|null) põe o céu nessa hora
export function createReplay({ live, apply, onTime, onToggle, toast }) {
  const bar = $('#replay'), range = $('#rp-range'), clock = $('#rp-clock'), cap = $('#rp-cap'), track = $('#rp-track'), play = $('#rp-play');
  let data = null, at = 0, shown = -1, playing = false, from = 0, to = SLOTS - 1;

  // o estado que o escritório tinha no bloco `slot`
  const stateAt = (slot) => {
    const st = live(), end = data.dayStart + (slot + 1) * SLOT_MS, by = new Map(data.projects.map((p) => [p.id, p]));
    return { ...st, replay: true, justDone: playing ? data.projects.filter((p) => p.done.some((c) => c.ts >= end - SLOT_MS && c.ts < end)).map((p) => p.id) : [], projects: st.projects.map((p) => {
      const d = by.get(p.id);
      const calm = { attention: '', attentionSince: 0, stuck: null, lastError: null, checks: null, screen: null, commands: [], subagents: 0, agents: [], resumed: null, clash: '', background: [], branchMoved: null, asking: '', questions: [], memory: null, live: false, currentTask: '', activity: '' };
      if (!d) return p.archived ? p : { ...p, ...calm, away: true, status: 'idle', stale: false };
      const later = new Set(d.done.filter((c) => c.ts >= end).map((c) => c.title)), done = d.done.filter((c) => c.ts < end).sort((a, b) => b.ts - a.ts);
      const tasks = p.tasks.map((t) => (later.has(t.title) ? { ...t, status: 'pending' } : t)), n = tasks.filter((t) => t.status === 'completed').length, work = [slot - 1, slot, slot + 1].some((s) => d.slots.includes(s)); // folga de um bloco: ninguém se levanta por 10 minutos

      return {
        ...p, ...calm, tasks, completions: done, progress: { done: n, total: tasks.length, pct: tasks.length ? Math.round(n / tasks.length * 100) : 0 },
        status: work ? 'working' : tasks.length && n === tasks.length ? 'done' : 'paused', live: work, currentTask: work ? 'A trabalhar' : '',
        actions: [], lastAction: null, archived: false, stale: false, importedAt: 0, deadlineTs: 0,
        lastActivity: end,
      };
    }) };
  };
  const show = (slot) => {
    if (slot === shown) return; shown = slot; range.value = slot; range.setAttribute('aria-valuetext', hhmm(slot)); clock.textContent = hhmm(slot); onTime(slot / 6);
    const start = data.dayStart + slot * SLOT_MS, done = data.projects.flatMap((p) => p.done.filter((c) => c.ts >= start && c.ts < start + SLOT_MS).map((c) => `${p.name}: ${c.title} ✓`)), n = data.projects.filter((p) => p.slots.includes(slot)).length;
    if (done.length) cap.textContent = done.join(', '); else if (!playing || slot === from || slot % 6 === 0) cap.textContent = n ? `${n} ${n === 1 ? 'projeto ativo' : 'projetos ativos'}` : 'sem atividade';
    apply(stateAt(slot));
  };
  const setPlaying = (v) => { playing = v; play.textContent = v ? '❚❚' : '▶'; play.setAttribute('aria-label', v ? 'Parar' : 'Reproduzir'); };
  const load = async (day) => {
    const next = await api('GET', `/api/replay?day=${day}`); const all = next.projects.flatMap((p) => p.slots);
    if (!all.length) { toast(day === 'today' ? 'Hoje ainda não há atividade para rever.' : 'Ontem não houve atividade.'); return false; }
    data = next; from = Math.max(0, Math.min(...all) - 2); to = Math.min(SLOTS - 1, Math.max(...all) + 2); range.min = from; range.max = to; at = from; shown = -1;
    // barra com a atividade de cada bloco
    const count = Array.from({ length: to - from + 1 }, (_, i) => data.projects.filter((p) => p.slots.includes(from + i)).length), max = Math.max(...count);
    track.innerHTML = count.map((c) => `<i style="height:${Math.round(c / max * 100)}%"></i>`).join('');
    for (const b of bar.querySelectorAll('[data-day]')) b.setAttribute('aria-pressed', String(b.dataset.day === day));
    return true;
  };
  const start = async (day = 'today') => {
    try { if (!await load(day) && !(day === 'today' && !data && await load('yesterday'))) return; } catch (e) { toast('Não consegui rever o dia: ' + e.message); return; }
    const first = bar.hidden; bar.hidden = false; if (first) onToggle(true); setPlaying(true); show(from);
  };
  const stop = () => { if (bar.hidden) return; bar.hidden = true; data = null; setPlaying(false); onTime(null); onToggle(false); };
  play.addEventListener('click', () => { if (!playing && at >= to) at = from; setPlaying(!playing); });
  range.addEventListener('input', () => { setPlaying(false); at = Number(range.value); show(at); });
  $('#rp-close').addEventListener('click', stop);
  for (const b of bar.querySelectorAll('[data-day]')) b.addEventListener('click', () => start(b.dataset.day));
  return {
    start, stop, get on() { return !bar.hidden; },
    tick(dt) { if (!data || !playing) return; at = Math.min(to, at + dt * (to - from) / RUN_S); show(Math.floor(at)); if (at >= to) setPlaying(false); },
  };
}
