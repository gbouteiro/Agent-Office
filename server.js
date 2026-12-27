#!/usr/bin/env node
// Escritório Claude — servidor local sem dependências.
// Lê as sessões do Claude Code (~/.claude), importa projetos vindos de chats
// (pasta inbox/) e serve o escritório 3D em http://localhost:4321
// Tudo corre neste computador: não há pedidos a serviços externos.

'use strict';
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const readline = require('readline');
const { pipeline } = require('stream');
const zlib = require('zlib');
const { Screen, current, brief, mask } = require('./ecra.js');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_FILE = path.join(ROOT, 'data', 'office.json');
const INBOX = path.join(ROOT, 'inbox');
const PROCESSED = path.join(INBOX, 'processados');
const PORT = Number(process.env.PORT) || 4321;
const HOST = process.env.HOST || '127.0.0.1';

// ---------------------------------------------------------------- dados
const DEFAULT_DATA = {
  version: 2,
  settings: {
    activeDays: 14,          // projetos com atividade nos últimos N dias
    syncIntervalSec: 30,
    claudeDir: '',           // vazio = ~/.claude (ou CLAUDE_CONFIG_DIR)
    sceneFile: '',           // ex.: "scenes/escritorio.spz" para uma cena 3DGS
    showLabels: true,
    sceneScale: 1,
    sceneRotY: 0,
    hideLowPoly: false,
    sceneFlip: false,
    demo: false,             // mostra projetos fictícios (para apresentações)
    dayNight: true,          // céu e luzes seguem a hora do computador
    archiveDays: 3,          // concluídos há mais de N dias saem do escritório e ficam só na cidade (0 = nunca)
    staleDays: 7,            // em pausa há mais de N dias vão para a sala de jogos (0 = nunca)
    stuckMin: 10,            // a trabalhar sem atividade nova há N minutos = encalhado (0 = não avisa)
    season: 'auto',          // decoração da época: auto (pela data), nenhuma, ou uma de SEASONS
    pet: true,               // a Bica, a gata do escritório
    breaks: true,            // piza ao fim de muito tempo seguido de trabalho
    world: true,             // cidade dos projetos e tempo lá fora
    minMinutes: 10,          // esconde sozinho projetos do Claude Code com menos atividade do que isto (0 = mostra todos)
  },
  workers: {},     // personalização por projeto
  projectsMeta: {},// { hidden, displayName, zone, seat, deadline, note }
  chatProjects: {},// projetos importados de chats
  accessKey: '',   // código para entrar a partir de outro aparelho (só usado com HOST; apagá-lo gera outro)
};

let data = structuredClone(DEFAULT_DATA);

function loadData() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    data = { ...structuredClone(DEFAULT_DATA), ...raw, settings: { ...DEFAULT_DATA.settings, ...(raw.settings || {}) } };
  } catch (e) {
    if (e.code === 'ENOENT') return; // primeira execução
    // ficheiro estragado: guarda-se uma cópia antes de a próxima gravação o substituir
    const copy = DATA_FILE.replace(/\.json$/, `.estragado-${Date.now()}.json`);
    try { fs.copyFileSync(DATA_FILE, copy); } catch { /* nem copiar se conseguiu */ }
    console.error(`  Não consegui ler ${DATA_FILE} (${e.message}). Começo do zero; a cópia ficou em ${copy}`);
  }
}
let saveTimer = null, saving = Promise.resolve();
function saveData() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saving = saving.then(writeData); }, 150); // uma gravação de cada vez: usam o mesmo ficheiro temporário
}
// no Windows, o antivírus ou uma cópia de segurança podem prender o ficheiro um instante: insiste antes de desistir
async function writeData() {
  const tmp = DATA_FILE + '.tmp';
  for (let i = 1; ; i++) {
    try { await fsp.mkdir(path.dirname(DATA_FILE), { recursive: true }); await fsp.writeFile(tmp, JSON.stringify(data, null, 2)); return await fsp.rename(tmp, DATA_FILE); }
    catch (e) { if (i === 5) return console.error(`  Não consegui gravar ${DATA_FILE}: ${e.message}`); await new Promise((r) => setTimeout(r, i * 200)); }
  }
}

// um caminho de rede (\\servidor\pasta) faz o Windows apresentar as credenciais do utilizador a esse servidor: só se aceitam pastas deste computador
const isLocal = (p) => path.isAbsolute(p) && !/^[\\/]{2}/.test(p);
const claudeDir = () =>
  (isLocal(data.settings.claudeDir || '') && data.settings.claudeDir) || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

const shortHash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
const slugify = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'projeto';
// todo o texto que sai do servidor passa por aqui: cortado e com as senhas e chaves escondidas
const clip = (s, n = 220) => { s = mask(String(s || '').slice(0, 20_000)).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const baseName = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';

// ------------------------------------------------------------ prazos
const MONTHS = { jan: 0, fev: 1, feb: 1, mar: 2, abr: 3, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, set: 8, sep: 8, out: 9, oct: 9, nov: 10, dez: 11, dec: 11 };
function parseDeadline(s) {
  if (!s) return 0;
  s = String(s).trim().toLowerCase();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 23, 59).getTime();
  m = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(s);
  if (m) return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 23, 59).getTime();
  m = /(\d{1,2})\s*(?:de\s+)?([a-zç]{3})[a-zç]*\.?\s*(?:de\s+)?(\d{4})?/.exec(s);
  if (m && m[2] in MONTHS) {
    const now = new Date();
    let y = m[3] ? +m[3] : now.getFullYear();
    let d = new Date(y, MONTHS[m[2]], +m[1], 23, 59);
    if (!m[3] && d.getTime() < Date.now() - 30 * 86400_000) d = new Date(y + 1, MONTHS[m[2]], +m[1], 23, 59);
    return d.getTime();
  }
  return 0;
}

// ------------------------------------------------- leitura do Claude Code
const sessionCache = new Map(); // ficheiro -> { key, info }

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.filter((c) => c && c.type === 'text').map((c) => c.text).join(' ');
  return '';
}
const SLOT_MS = 10 * 60_000; // ritmo de trabalho: conta-se em blocos de 10 minutos
const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
// "impressão digital" de um erro: ignora números (tempos, linhas, pids) para reconhecer o mesmo erro repetido.
// Fica só o hash; o texto do erro nunca sai daqui.
const REFUSED = /doesn't want to proceed|tool use was rejected|Request interrupted/i;
const errorSig = (tool, text) => shortHash(tool + '|' + String(text).slice(0, 400).replace(/\d+/g, '#').replace(/\s+/g, ' '));
// o caminho completo não sai do servidor: só serve para saber se é o mesmo ficheiro
const pathKey = (p) => shortHash(String(p || '').replace(/\\/g, '/').toLowerCase());
const isRealPrompt = (t) => t && !/^\s*</.test(t) && !/^\s*\[Request interrupted/.test(t) && !/^Caveat:/.test(t);
const SUBAGENT_TOOLS = new Set(['Task', 'Agent']);
const PLAN_TOOL = 'mcp__ccd_turn__update_plan';
const COMMAND_TOOLS = new Set(['Bash', 'PowerShell']);

// Nestas expressões, cada opção só pode ser lida de uma maneira (`-\S+`, nunca `--?\S+`): senão o tempo duplica por opção e o servidor para.
// Verificações: comandos que põem o código à prova (o ginásio). Só sai daqui o tipo e o resultado, nunca o comando.
const RUNNER = '(?:(?:npx|bunx|uv run|poetry run|pnpm exec|yarn exec)\\s+(?:-\\S+\\s+)*)?';
const SCRIPT = '(?:npm|pnpm|yarn|bun)\\s+(?:-\\S+\\s+)*(?:run\\s+)?';
const CHECKS = [
  ['testes', `(?:${SCRIPT}(?:test|t|e2e)(?![\\w-])|${RUNNER}(?:pytest|jest|vitest|playwright\\s+test|cypress\\s+run|mocha)\\b|(?:python3?|py)\\s+-m\\s+(?:pytest|unittest)\\b|(?:go|cargo|dotnet|deno|make|mvn|gradle|\\./gradlew|\\./mvnw)\\s+(?:test|nextest)\\b|node\\s+--test\\b|ctest\\b|phpunit\\b|rspec\\b)`],
  ['verificação', `(?:${SCRIPT}(?:lint|typecheck|type-check|check)(?![\\w-])|${RUNNER}(?:eslint|tsc|mypy|ruff|pyright)\\b|cargo\\s+(?:check|clippy)\\b|go\\s+vet\\b|node\\s+--check\\b)`],
  ['build', `(?:${SCRIPT}build(?![\\w-])|${RUNNER}(?:vite|next|webpack)\\s+build\\b|(?:go|cargo|dotnet|make|gradle|\\./gradlew)\\s+build\\b)`],
].map(([kind, src]) => [kind, new RegExp(`^${src}`)]);
// { kind, sure }: `sure` = o resultado do comando é mesmo o da verificação (com "| tail" ou "; …" a seguir, não é)
function checkOf(name, input) {
  if (!COMMAND_TOOLS.has(name) || input.run_in_background) return null;
  const parts = String(input.command || '').slice(0, 2000).split(/(&&|\|\||[;|\n])/);
  for (let i = 0; i < parts.length; i += 2) {
    const cmd = parts[i].trim().replace(/^(?:\w+=\S*\s+)+/, '');
    const hit = CHECKS.find(([, re]) => re.test(cmd));
    if (hit) return { kind: hit[0], sure: !parts.slice(i + 1).some((x, j) => j % 2 === 0 && x !== '&&') };
  }
  return null;
}

// Descrição curta e sem dados sensíveis do que uma ferramenta está a fazer
function describeTool(name, input = {}) {
  const file = baseName(input.file_path || input.notebook_path || input.path || '');
  switch (name) {
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return { kind: 'edit', label: `A editar ${file || 'um ficheiro'}`, file };
    case 'Write': return { kind: 'edit', label: `A escrever ${file || 'um ficheiro'}`, file };
    case 'Read': return { kind: 'read', label: `A ler ${file || 'um ficheiro'}`, file };
    case 'Grep': case 'Glob': case 'LS': return { kind: 'search', label: 'A procurar no código' };
    case 'Bash': case 'PowerShell': {
      // só as duas primeiras palavras do comando: evita mostrar caminhos, tokens ou argumentos
      const words = String(input.command || '').slice(0, 2000).trim().split(/\s+/).filter((w) => !/[=:/\\@"'$]|^-\w{2}/.test(w)).slice(0, 2).map((w) => mask(w));
      return { kind: 'run', label: words.length ? `A correr ${words.join(' ')}` : 'A correr um comando' };
    }
    case 'WebSearch': case 'WebFetch': return { kind: 'web', label: 'A pesquisar na web' };
    case 'Task': case 'Agent': return { kind: 'agent', label: 'A delegar num subagente' };
    case 'TodoWrite': case 'TaskCreate': case 'TaskUpdate': return { kind: 'plan', label: 'A organizar tarefas' };
    default: return { kind: 'other', label: name.startsWith('mcp__') ? 'A usar uma ferramenta' : `A usar ${name}` };
  }
}

// a pergunta com que uma resposta acaba (só o último parágrafo, sem formatação); '' se não acabar numa pergunta
function closingQuestion(text) {
  const last = String(text || '').slice(-20_000).replace(/```[\s\S]*?(?:```|$)/g, '\n\n').trim().split(/\n\s*\n/).pop() || '';
  const plain = last.replace(/!?\[([^\]\n]{0,300})\]\([^)\n]{0,600}\)/g, '$1').replace(/^[\s>#*-]+/, '').replace(/[*`]+/g, '').replace(/\s+/g, ' ').trim();
  return /\?[\s_)"”»]*$/.test(plain) ? clip(plain, 300) : '';
}
// O que o Claude admite, na resposta final, que não testou ou não conseguiu confirmar: uma frase por confissão, sem formatação.
// Só frases na primeira pessoa ou “falta testar”; o que está entre aspas ou em código é citação e não conta.
const UNPROVEN = new RegExp([
  /(?:^\W*|(?:fic(?:a|am|ou|aram)|está|estão|ainda) )por (?:testar|verificar|confirmar)(?![\p{L}])/, /(?<![\p{L}])não (?:o |a |os |as |lhe )?(?:testei|verifiquei|confirmei|experimentei)/, /(?<![\p{L}])não (?:consegui|pude|deu para|foi possível) (?:testar|verificar|confirmar|experimentar|ver|medir|correr)(?![\p{L}])/,
  /(?<![\p{L}])não (?:foi|foram|ficou|ficaram|está|estão) (?:testad|verificad|confirmad)[oa]s?/, /(?<!o que (?:ainda )?|\p{L})falta(?:m|-te)? (?:só |ainda |apenas )?(?:testar|experimentar|verificar|confirmar)\p{L}*/, /(?<![\p{L}])só testei/, /(?<![\p{L}])sem (?:o |a |os |as )?testar/,
  /\bnot (?:yet )?(?:been )?(?:tested|verified)\b/, /\buntested\b/, /(?:^|\b(?:I|we)(?:['’]ve)?\s+(?:\w+\s+)?)(?:couldn['’]t|could not|didn['’]t|did not|haven['’]t|have not|wasn['’]t able to|was not able to)(?: yet| actually| fully)? (?:test|verify|verified|tested|check|checked|confirm|confirmed|run)\b/,
].map((x) => x.source).join('|'), 'iu');
const plainText = (t) => t.replace(/!?\[([^\]\n]{0,300})\]\([^)\n]{0,600}\)/g, '$1').replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)?/, '').replace(/^\[[ x]\]\s*/i, '').replace(/\*\*|__|`/g, '').replace(/(^|\s)[*_](?=\S)|(?<=\S)[*_](?=\s|[.,;:!?]|$)/g, '$1').replace(/^\||\|$/g, '').replace(/\s*\|\s*/g, ', ').replace(/\s+/g, ' ').trim();
function confessions(text) {
  const lines = String(text || '').replace(/```[\s\S]*?(?:```|$)/g, '').split('\n').map((l) => l.slice(0, 4000)), out = [], item = (l) => /^\s*(?:[-*+]|\d+[.)])\s+\S/.test(l);
  const head = (l) => /^\s*(?:#{1,6}\s|\*\*[^*]+\*\*\s*$)/.test(l), admits = (raw) => !/\?\W*$/.test(raw) && UNPROVEN.test(raw.replace(/`[^`]*`|"[^"]*"|“[^”]*”|«[^»]*»/g, ' '));
  for (let i = 0; i < lines.length; i++) {
    // um título que o diga vale como cabeçalho de lista, mesmo sem dois pontos
    const title = head(lines[i]) ? lines[i].replace(/o que (?:ainda )?(?=falta)/i, '').replace(/:?(\**\s*)$/, ':$1') : lines[i];
    for (const raw of title.split(/(?<=[.!?](?:\*\*)?)\s+(?=\*{0,2}[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/)) {
      if (!admits(raw)) continue; const s = plainText(raw);
      if (!s.endsWith(':')) { out.push(s); continue; }
      // cabeçalho de lista: o que interessa são os pontos
      let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
      const l = []; for (; j < lines.length && (item(lines[j]) || /^\s*$|^\s{2,}\S/.test(lines[j])); j++) if (/^ {0,1}\S/.test(lines[j]) && l.length < 4) l.push(`Por verificar: ${plainText(lines[j]).replace(/[;,]$/, '')}`);
      if (l.length) { out.push(...l); i = j - 1; break; }
      if (!head(lines[i]) && s.split(' ').length > 5) out.push(s);
    }
  }
  return [...new Set(out)].filter((s) => s.length > 11).map((s) => clip(s, 200));
}
// a mesma confissão dita por outras palavras, mais tarde: fica só a mais recente
const wordsOf = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{4,}/g) || []);
function openConfessions(list, from) {
  const seen = new Set(), out = [];
  for (const s of list) {
    const kept = [];
    for (const c of [...s.confessions].reverse()) {
      if (c.ts < from || seen.has(c.text)) continue; const w = wordsOf(c.text);
      if (kept.some((k) => { const n = [...w].filter((x) => k.has(x)).length; return n && n / (w.size + k.size - n) >= .6; })) continue;
      kept.push(w); seen.add(c.text); out.push({ id: shortHash(`${c.ts}:${c.text}`), ts: c.ts, text: c.text });
    }
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, CONFESSIONS_MAX);
}
const CONFESSIONS_MAX = 30;
// o que uma ferramenta à espera do utilizador quer saber
const askOf = (name, input) => (name === 'AskUserQuestion' ? clip(input.questions?.[0]?.question, 300) : name === 'ExitPlanMode' ? 'Aprovas este plano?' : '');

const FILE_NAME = /[\w-]{1,80}(?:\.[\w-]{1,80}){0,6}\.(?:[cm]?[jt]sx?|py|css|s[ac]ss|html?|json|md|ya?ml|toml|sql|sh|ps1|bat|java|kt|go|rs|c|h|cpp|cs|rb|php|dart|gd|tex|vue|svelte|astro|ipynb|xml|csv|txt)\b(?![\w(])/gi;
async function parseSession(file) {
  const info = {
    sessionId: path.basename(file, '.jsonl'), cwd: '', branch: '', title: '',
    firstPrompt: '', lastPrompt: '', prompts: [], // prompts: { ts, text } para a pesquisa do arquivo
    lastTs: 0, firstTs: 0, tasks: null, messages: 0,
    actions: [], files: Object.create(null), touches: [], tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    days: {}, slots: new Set(), errors: [],
    merges: [],              // `gh pr merge` que correram bem: { number, ts }
    prs: [], closedPrs: [],  // `gh pr create` que correram bem: { repo, number, title, ts }; e os números fechados sem fundir
    switches: [],            // comandos que mudam de ramo: { from, to } = quando começou e acabou cada um
    branches: [],            // ramos por onde a sessão passou: { name, ts, last }
    mentions: new Set(),     // ficheiros que aparecem em comandos: serve só para os encontrar no arquivo, nunca sai do servidor
    background: [],          // comandos em segundo plano que ainda não acabaram: { label, ts }
    confessions: [],         // o que o Claude disse que ficou por testar: { ts, text } (o confessionário da igreja)
    gate: [],                // ações que pararam à porta: { id, kind, what, cmd, ms, ts } (a guarda do castelo)
    checks: [],              // verificações acabadas: { kind, ts, ok } (ok null = não se sabe)
    sinceError: 0,           // ações bem-sucedidas desde o último erro
    context: 0, model: '',   // tokens na memória da conversa (o último pedido) e o modelo que os leu
    compacts: [],            // resumos automáticos: { model, tokens } = a que tamanho a conversa foi resumida
    lastText: '',            // última resposta do assistente (só para lhe tirar a pergunta final)
    mode: '',                // modo de permissões da sessão (auto, default, …)
    pending: [], lastError: null, completions: [], lastKind: '', lastStop: '',
    diag: { types: Object.create(null), tools: Object.create(null), resultKeys: Object.create(null) },
  };
  const tasks = new Map(); let counter = 0; let usedTaskTools = false; let todoList = null;
  const pendingCreates = new Map(); // tool_use_id -> tarefa
  const pending = new Map();        // tool_use_id -> { name, ts }
  const started = new Set();        // ids das ferramentas que já arrancaram (linhas "call-started")
  const seenMsg = new Set();
  // o erro ficou para trás: pedido novo ou turno acabado
  const forgetErrors = () => { info.lastError = null; info.errors = []; };
  // uma ação começada depois do erro correu bem: ou é a mesma (corrigido), ou o trabalho já vai mais à frente
  const succeeded = (p) => {
    info.errors = info.errors.filter((e) => e.key !== p.key || e.ts > p.ts);
    if (!info.lastError || p.ts < info.lastError.ts) { if (!info.lastError) info.sinceError++; return; }
    info.sinceError++;
    if (p.key === info.errorKey || info.sinceError >= ERROR_PASSED) info.lastError = null;
  };
  // o que aconteceu em cada dia (para o jornal)
  const day = (ts) => (info.days[dayKey(ts)] ||= { files: Object.create(null), tokens: { input: 0, output: 0, cacheRead: 0 } });
  const complete = (title, ts) => info.completions.push({ title: clip(title, 120), ts });

  const setTodos = (todos, ts) => {
    const prev = new Map((todoList || []).map((t) => [t.title, t.status]));
    todoList = todos.filter(Boolean).map((td, i) => ({
      id: String(td.id || i + 1), title: td.content || td.subject || td.title || '', activeForm: td.activeForm || '',
      status: td.status || 'pending',
    }));
    for (const t of todoList) if (t.status === 'completed' && prev.get(t.title) && prev.get(t.title) !== 'completed') complete(t.title, ts);
  };

  // Lista de tarefas da app desktop (mcp__ccd_turn__update_plan):
  // {items:[{content,status}]} substitui a lista; {advance:true} conclui o passo em curso e começa o seguinte;
  // {done:[n], start:n} (1-based). O último passo é dado como concluído pela app quando o turno acaba.
  let planTurnOpen = false;
  const setStatus = (t, status, ts) => {
    if (!t || t.status === status) return;
    if (status === 'completed') complete(t.title, ts);
    t.status = status;
  };
  const applyPlan = (input, ts) => {
    if (Array.isArray(input.items)) {
      const prev = new Map((todoList || []).map((t) => [t.title, t.status]));
      todoList = input.items.filter(Boolean).map((it, i) => ({ id: String(i + 1), title: String(it.content || ''), activeForm: '', status: it.status || 'pending' }));
      for (const t of todoList) if (t.status === 'completed' && prev.has(t.title) && prev.get(t.title) !== 'completed') complete(t.title, ts);
    }
    if (!todoList) return;
    if (input.advance) {
      const i = todoList.findIndex((t) => t.status === 'in_progress');
      setStatus(todoList[i], 'completed', ts);
      const next = todoList.find((t, j) => j > i && t.status === 'pending');
      setStatus(next, 'in_progress', ts);
    }
    if (Array.isArray(input.done)) for (const n of input.done) setStatus(todoList[n - 1], 'completed', ts);
    if (Number.isInteger(input.start)) setStatus(todoList[input.start - 1], 'in_progress', ts);
    planTurnOpen = true;
  };
  const endPlanTurn = (ts) => {
    if (!planTurnOpen || !todoList?.length) return;
    planTurnOpen = false;
    const last = todoList[todoList.length - 1];
    if (last.status === 'in_progress') setStatus(last, 'completed', ts);
  };

  const screen = new Screen(); // o que está no computador (ecra.js)
  const background = new Map(); // comandos em segundo plano por acabar
  const launched = new Map(), helpers = new Map(); // subagentes em segundo plano: todos, e os que ainda não acabaram
  const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line || line.length > 5_000_000) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (!o || typeof o !== 'object') continue; // uma linha estranha não pode deitar abaixo a leitura de tudo o resto
    if (Array.isArray(o.message?.content)) o.message.content = o.message.content.filter((c) => c && typeof c === 'object');
    if (typeof o.gitBranch !== 'string') o.gitBranch = '';
    info.diag.types[o.type || '?'] = (info.diag.types[o.type || '?'] || 0) + 1;
    if (typeof o.cwd === 'string' && !info.cwd) info.cwd = o.cwd;
    if (o.gitBranch) info.branch = o.gitBranch;
    if (o.gitBranch && o.timestamp) { const at = Date.parse(o.timestamp) || 0, b = info.branches.at(-1); if (b?.name === o.gitBranch) b.last = at; else info.branches.push({ name: o.gitBranch, ts: at, last: at }); } // last: última linha escrita nesse ramo
    if (typeof o.sessionId === 'string' && /^[\w-]+$/.test(o.sessionId)) info.sessionId = o.sessionId;
    if (o.permissionMode) info.mode = o.permissionMode;
    if (o.type === 'call-started' && o.toolUseId) { started.add(o.toolUseId); const p = pending.get(o.toolUseId); if (p) { p.started = true; p.startedAt = Date.parse(o.timestamp) || 0; } }
    let ts = 0;
    if (o.timestamp) {
      ts = Date.parse(o.timestamp) || 0;
      if (ts) { if (!info.firstTs) info.firstTs = ts; if (ts > info.lastTs) info.lastTs = ts; day(ts); info.slots.add(Math.floor(ts / SLOT_MS)); }
    }
    if (o.subtype === 'compact_boundary') {
      const m = o.compactMetadata || {};
      if (m.trigger === 'auto' && m.preTokens > 0) info.compacts.push({ model: info.model, tokens: m.preTokens });
      info.context = Number(m.postTokens) || 0;
    }
    if (o.type === 'summary' && o.summary) info.title = clip(o.summary, 200);
    if ((o.type === 'custom-title' || o.type === 'ai-title' || o.type === 'title') && (o.title || o.customTitle || o.aiTitle))
      info.title = clip(o.title || o.customTitle || o.aiTitle, 200);

    // resultados estruturados que o Claude Code guarda ao lado das mensagens
    const tur = o.toolUseResult;
    if (tur && typeof tur === 'object' && !Array.isArray(tur)) {
      for (const k of Object.keys(tur).slice(0, 8)) info.diag.resultKeys[k] = (info.diag.resultKeys[k] || 0) + 1;
      if (Array.isArray(tur.newTodos)) setTodos(tur.newTodos, ts);
      const t = tur.task;
      if (t && typeof t === 'object' && t.id != null && (t.subject || t.title)) {
        usedTaskTools = true;
        const id = String(t.id);
        const cur = tasks.get(id) || { id, title: '', activeForm: '', status: 'pending' };
        cur.title = t.subject || t.title || cur.title; if (t.activeForm) cur.activeForm = t.activeForm;
        if (t.status && t.status !== cur.status) { if (t.status === 'completed') complete(cur.title, ts); cur.status = t.status; }
        if (t.status === 'deleted') tasks.delete(id); else tasks.set(id, cur);
      }
    }

    // subagentes em segundo plano: a chamada acaba logo ao lançar (`isAsync`); o fim chega depois, num aviso com o mesmo id
    if (tur?.isAsync && tur.agentId) { const h = { id: String(tur.agentId), label: clip(tur.description, 60), ts }; launched.set(h.id, h); helpers.set(h.id, h); }
    if (tur?.backgroundTaskId) { const id = String(tur.backgroundTaskId), from = Array.isArray(o.message?.content) && o.message.content.find((c) => c.type === 'tool_result'); background.set(id, { label: pending.get(from?.tool_use_id)?.label || 'A correr um comando', ts }); }
    // o aviso do fim pode vir sozinho ou depois de umas linhas da app
    const notice = String((o.type === 'queue-operation' ? o.content : o.type === 'user' ? textOf(o.message?.content) : '') || '');
    if (notice.includes('<task-notification>')) for (const [, id] of notice.matchAll(/<task-notification>\s*<task-id>([^<]+)/g)) { helpers.delete(id); background.delete(id); }

    const msg = o.message; if (!msg) continue;
    if (o.type === 'user' && msg.role === 'user' && !o.isMeta) {
      const t = textOf(msg.content);
      if (t) info.lastText = '';
      if (isRealPrompt(t)) { endPlanTurn(ts); forgetErrors(); info.messages++; info.prompts.push({ ts, text: clip(t, 600) }); if (!info.firstPrompt) info.firstPrompt = t; info.lastPrompt = t; info.lastKind = 'prompt'; }
      else if (/^\s*\[Request interrupted/.test(t)) info.lastKind = 'stop'; // parado pelo utilizador: ninguém está à espera
      if (Array.isArray(msg.content)) for (const c of msg.content) {
        if (c.type !== 'tool_result') continue;
        const p = pending.get(c.tool_use_id);
        pending.delete(c.tool_use_id);
        screen.result(c.tool_use_id, tur, textOf(c.content) || (typeof c.content === 'string' ? c.content : ''), !!c.is_error);
        info.lastKind = 'result';
        const text = c.is_error ? textOf(c.content) : '', refused = REFUSED.test(text);
        const stop = p && ts ? gateOf(p, o, c.is_error, refused, ts) : null;
        if (stop) { info.gate.push({ id: c.tool_use_id, ts, ...stop }); if (info.gate.length > 300) info.gate.shift(); }
        if (p?.check && !refused) {
          info.checks.push({ kind: p.check.kind, ts, ok: c.is_error ? false : p.check.sure ? true : null });
          if (info.checks.length > 200) info.checks.shift();
        }
        if (p?.merge && !c.is_error && !/not mergeable|graphql|failed/i.test(textOf(c.content) || String(c.content || ''))) info.merges.push({ number: p.merge, ts });
        if (p?.pr && !c.is_error) {
          const text = textOf(c.content) || String(c.content || '');
          if (p.pr.close) info.closedPrs.push(p.pr.close);
          else { const url = [...text.matchAll(/https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/g)].pop(); if (url) info.prs.push({ repo: url[1], number: +url[2], title: p.pr.title, ts }); }
        }
        if (p?.switches && ts) { info.switches.push({ from: p.ts, to: ts }); if (info.switches.length > 50) info.switches.shift(); }
        if (p && !c.is_error && p.kind !== 'plan') succeeded(p);
        if (p?.touch && !c.is_error && ts) { info.touches.push({ id: c.tool_use_id, ts, ...p.touch }); if (info.touches.length > 300) info.touches.shift(); }
        if (c.is_error && p) {
          info.lastError = { ts, tool: p.name }; info.errorKey = p.key; info.sinceError = 0;
          if (!refused) { info.errors.push({ ts, tool: p.name, key: p.key, sig: errorSig(p.name, text) }); if (info.errors.length > 20) info.errors.shift(); }
        }
        if (pendingCreates.has(c.tool_use_id)) {
          const m = /#(\d+)/.exec(textOf(c.content) || String(c.content || ''));
          const tk = pendingCreates.get(c.tool_use_id); pendingCreates.delete(c.tool_use_id);
          if (m && tk.id !== m[1] && !tasks.has(m[1])) { tasks.delete(tk.id); tk.id = m[1]; tasks.set(tk.id, tk); }
        }
      }
    }
    if (o.type === 'assistant') {
      if (msg.usage && !seenMsg.has(msg.id || o.uuid)) {
        seenMsg.add(msg.id || o.uuid);
        const u = Object.fromEntries(Object.entries(msg.usage).filter(([, n]) => Number.isFinite(n))), size = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
        if (size && !o.isSidechain) { info.context = size; info.model = msg.model || ''; }
        info.tokens.input += u.input_tokens || 0; info.tokens.output += u.output_tokens || 0;
        info.tokens.cacheRead += u.cache_read_input_tokens || 0; info.tokens.cacheWrite += u.cache_creation_input_tokens || 0;
        if (ts) {
          const t = day(ts).tokens;
          t.input += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0); t.output += u.output_tokens || 0; t.cacheRead += u.cache_read_input_tokens || 0;
        }
      }
      if (msg.stop_reason) info.lastStop = msg.stop_reason;
      if (msg.stop_reason === 'end_turn') forgetErrors();
      if (!Array.isArray(msg.content)) continue;
      for (const c of msg.content) {
        if (c.type === 'text' && c.text) { info.lastKind = 'text'; info.lastText = c.text; if (!o.isSidechain) screen.say(o.uuid || String(ts), c.text, ts); if (msg.stop_reason === 'end_turn' && !o.isSidechain && ts) info.confessions.push(...confessions(c.text).map((text) => ({ ts, text }))); }
        if (c.type !== 'tool_use' || !c.input) continue;
        info.diag.tools[c.name] = (info.diag.tools[c.name] || 0) + 1;
        // a lista de tarefas acompanha sempre outra chamada: não conta como ação nem como pendente
        if (c.name === PLAN_TOOL) { applyPlan(c.input, ts); continue; }
        info.lastKind = 'tool';
        if (COMMAND_TOOLS.has(c.name)) for (const [f] of String(c.input.command || '').slice(0, 20_000).matchAll(FILE_NAME)) if (info.mentions.size < 500) info.mentions.add(plain(f));
        if (/^(?:TaskStop|KillShell|KillBash)$/.test(c.name)) { const id = c.input.task_id || c.input.shell_id; helpers.delete(id); background.delete(id); }
        if (c.name === 'SendMessage' && launched.has(c.input.to)) helpers.set(c.input.to, { ...launched.get(c.input.to), ts }); // volta a trabalhar
        const d = describeTool(c.name, c.input);
        // key: reconhece a mesma ação repetida (só o hash, para não guardar o comando)
        pending.set(c.id, { name: c.name, ts, started: started.has(c.id), label: d.label, touch: d.kind === 'edit' && d.file ? { file: d.file, key: pathKey(c.input.file_path || c.input.notebook_path) } : null, ask: askOf(c.name, c.input), desc: SUBAGENT_TOOLS.has(c.name) ? clip(c.input.description, 60) : '', kind: d.kind, check: checkOf(c.name, c.input), merge: mergeOf(c.name, c.input), pr: prOf(c.name, c.input), switches: COMMAND_TOOLS.has(c.name) && SWITCH_CMD.test(String(c.input.command || '')), key: shortHash(c.name + '|' + (c.input.command || c.input.file_path || c.input.notebook_path || d.label)) });
        if (!o.isSidechain) screen.tool(c.id, c.name, c.input, o.cwd || info.cwd, ts);
        info.actions.push({ ...d, ts });
        if (info.actions.length > 12) info.actions.shift();
        if (d.kind === 'edit' && d.file) {
          info.files[d.file] = (info.files[d.file] || 0) + 1;
          if (ts) { const f = day(ts).files; f[d.file] = (f[d.file] || 0) + 1; }
        }
        if (Array.isArray(c.input.todos)) setTodos(c.input.todos, ts);
        else if (c.name === 'TaskCreate' || (/task/i.test(c.name) && /create/i.test(c.name))) {
          usedTaskTools = true;
          const tk = { id: String(++counter), title: c.input.subject || c.input.title || '', activeForm: c.input.activeForm || '', status: 'pending' };
          while (tasks.has(tk.id)) tk.id = String(++counter);
          tasks.set(tk.id, tk); pendingCreates.set(c.id, tk);
        } else if (c.name === 'TaskUpdate' || (/task/i.test(c.name) && /update/i.test(c.name))) {
          usedTaskTools = true;
          const tk = tasks.get(String(c.input.taskId ?? c.input.id));
          if (!tk) continue;
          if (c.input.status === 'deleted') { tasks.delete(tk.id); continue; }
          if (c.input.status && c.input.status !== tk.status) { if (c.input.status === 'completed') complete(tk.title, ts); tk.status = c.input.status; }
          if (c.input.subject) tk.title = c.input.subject;
          if (c.input.activeForm) tk.activeForm = c.input.activeForm;
        }
      }
    }
  }
  // turno terminado normalmente: a última coisa foi texto do assistente, sem ferramentas por responder
  if (info.lastKind === 'text' && !pending.size) endPlanTurn(info.lastTs);
  if (usedTaskTools && tasks.size) info.tasks = [...tasks.values()];
  else if (todoList) info.tasks = todoList;
  info.screen = Date.now() - info.lastTs < SCREEN_MAX ? screen.entries() : [];
  info.pending = [...pending.values()]; info.helpers = [...helpers.values()]; info.background = [...background.values()];
  info.question = info.lastKind === 'text' && !pending.size && info.lastStop === 'end_turn' ? closingQuestion(info.lastText) : ''; delete info.lastText;
  return info;
}

async function readJsonSafe(f) { try { return JSON.parse(await fsp.readFile(f, 'utf8')); } catch { return null; } }

// Tarefas guardadas em disco pelo Claude Code (prevalecem sobre a reconstrução)
async function tasksFromDisk(root, sessionId) {
  const dir = path.join(root, 'tasks', sessionId);
  try {
    const files = (await fsp.readdir(dir)).filter((f) => f.endsWith('.json'));
    if (files.length) {
      const list = [];
      for (const f of files) {
        const t = await readJsonSafe(path.join(dir, f));
        if (t && t.status !== 'deleted') list.push({ id: String(t.id ?? f), title: t.subject || t.content || t.title || '', activeForm: t.activeForm || '', status: t.status || 'pending' });
      }
      if (list.length) return list.sort((a, b) => Number(a.id) - Number(b.id));
    }
  } catch { /* sem pasta */ }
  try {
    const todoDir = path.join(root, 'todos');
    const f = (await fsp.readdir(todoDir)).find((n) => n.startsWith(sessionId) && n.endsWith('.json'));
    if (f) {
      const arr = await readJsonSafe(path.join(todoDir, f));
      if (Array.isArray(arr) && arr.length)
        return arr.map((td, i) => ({ id: String(td.id || i + 1), title: td.content || '', activeForm: td.activeForm || '', status: td.status || 'pending' }));
    }
  } catch { /* sem pasta */ }
  return null;
}

const ATTENTION_MIN = 15_000, ATTENTION_AUTO = 3 * 60_000, ATTENTION_MAX = 2 * 3600_000;
// ferramentas que só acabam quando o utilizador responde
const ASKS_USER = /^(AskUserQuestion|ExitPlanMode)$|__(request_access|request_full_control|request_directory)$/;
const NO_PROMPTS = new Set(['auto', 'bypassPermissions', 'dontAsk']);

// A guarda do castelo: o que parou à porta. Só conta o que o Claude Code deixou escrito (`permissionDecision`, `toolDenialKind`, ferramentas
// que são perguntas); nunca se deduz da demora. kind: wait = esperou por ti e passou; refused = recusaste ou mandaste parar; barred = barrado
// pelas regras, sem te perguntar. ms: quanto esperou por ti (null = não se sabe).
const GATE_NAMES = { AskUserQuestion: 'Perguntas com opções', ExitPlanMode: 'Aprovar um plano', request_access: 'Usar programas do computador', request_full_control: 'Controlar o computador', request_directory: 'Abrir outra pasta' };
const GATE_KINDS = { edit: 'Mudar ficheiros', read: 'Ler ficheiros', search: 'Procurar no código', web: 'Pesquisar na web', agent: 'Lançar um subagente', plan: 'Organizar tarefas' };
function gateOf(p, o, error, refused, ts) {
  const d = o.permissionDecision, denial = o.toolDenialKind || '', byUser = /^user/.test(d?.source || '') || d?.reasonType === 'permissionPromptTool', asks = ASKS_USER.test(p.name), waited = p.ts ? ts - p.ts : null;
  const own = d?.circuitBreaker === 'dangerousRemoval' ? 'Apagar ficheiros de forma perigosa' : GATE_NAMES[p.name.split('__').pop()], cmd = !own && p.kind === 'run' && p.label !== 'A correr um comando';
  const what = own || GATE_KINDS[p.kind] || (cmd ? p.label.replace(/^A correr /, '') : p.kind === 'run' ? 'Correr um comando' : 'Usar outra ferramenta'), out = (kind, ms) => ({ kind, what, cmd, ms });
  if ((d?.decision === 'reject' && !byUser) || /^(?:permission-rule|automode-)/.test(denial)) return out('barred', null);
  // sem a decisão escrita não se sabe se foi um “não” ou uma paragem a meio: conta, mas sem tempo de espera
  if (d?.decision === 'reject' || denial === 'user-rejected' || (error && refused)) return out('refused', d?.decision === 'reject' ? waited : null);
  if (error && !byUser) return null;
  // um comando autorizado só esperou até arrancar; o resto do tempo foi a correr
  return asks ? out('wait', waited) : byUser ? out('wait', p.startedAt > p.ts ? p.startedAt - p.ts : null) : null;
}

// Sessões abertas agora: o Claude Code escreve o estado de cada uma em sessions/<pid>.json.
// Só se leem estes campos; os ficheiros .key ao lado nunca são abertos.
async function liveSessions(root) {
  const out = new Map(), dir = path.join(root, 'sessions');
  let files = []; try { files = (await fsp.readdir(dir)).filter((f) => /^\d+\.json$/.test(f)); } catch { return out; }
  for (const f of files) {
    const s = await readJsonSafe(path.join(dir, f)); if (!s?.sessionId || !['busy', 'idle', 'waiting'].includes(s.status)) continue;
    // o ficheiro pode ficar para trás se o programa fechou mal (o sinal 0 só pergunta se o processo existe)
    try { process.kill(parseInt(f, 10), 0); } catch (e) { if (e.code !== 'EPERM') continue; }
    // o ficheiro nasce com o processo: o que foi lançado antes disso já não corre
    const born = await fsp.stat(path.join(dir, f)).then((st) => st.birthtimeMs, () => 0);
    out.set(s.sessionId, { status: s.status, since: Number(s.statusUpdatedAt) || 0, born });
  }
  return out;
}
// Desde quando é que a sessão está à espera do utilizador (0 = não está). Uma ferramenta demorada não é um pedido.
function waitingSince(s, live, now) {
  const blocked = s.pending.filter((p) => !SUBAGENT_TOOLS.has(p.name)), oldest = (l) => Math.min(...l.map((p) => p.ts || s.lastTs));
  const asks = blocked.filter((p) => ASKS_USER.test(p.name));
  if (asks.length) return oldest(asks);
  if (live) return live.status === 'waiting' ? live.since || s.lastTs : 0;
  // sem estado da sessão (versões antigas): já arrancou alguma? então está a correr, e as outras estão na fila
  if (!blocked.length || s.pending.some((p) => p.started)) return 0;
  const since = oldest(blocked);
  return now - since > (NO_PROMPTS.has(s.mode) ? ATTENTION_AUTO : ATTENTION_MIN) ? since : 0;
}
// Subagentes em segundo plano ainda a trabalhar. Se a sessão fechar, o aviso do fim nunca chega: conta só quem mexeu no seu ficheiro há pouco (lê-se a data, nunca o conteúdo).
const HELPER_QUIET = 15 * 60_000;
async function helpersAlive(s, now) {
  const out = []; for (const h of s.helpers) { const st = await fsp.stat(path.join(s.file.slice(0, -6), 'subagents', `agent-${path.basename(h.id)}.jsonl`)).catch(() => null); if (now - (st?.mtimeMs || h.ts) < HELPER_QUIET) out.push({ label: h.label, ts: h.ts }); }
  return out;
}
// Comandos em segundo plano que ainda correm: morrem com a sessão, por isso só contam se ela estiver aberta desde então.
// Sem o estado das sessões (versões antigas) só se acredita nos de há pouco.
function backgroundAlive(s, live, noState, now) {
  if (live) return s.background.filter((b) => b.ts >= live.born);
  return noState ? s.background.filter((b) => now - Math.max(b.ts, s.lastTs) < 30 * 60_000) : [];
}
// Mudou desde os testes: ficheiros editados depois da última verificação, se ela passou (senão null: não há nada de certo a dizer).
const NOT_CODE = /\.(?:md|txt|rst|adoc|png|jpe?g|webp|svg|gif)$/i;
function changedSince(check, touches) {
  if (!check?.ok) return null;
  const files = new Map(); for (const t of touches) if (t.ts > check.ts && !NOT_CODE.test(t.file)) files.set(t.key, t.file);
  return files.size ? { n: files.size, files: [...files.values()].slice(-3).reverse() } : null;
}
// Perguntas que ficaram por responder: ficam até haver um pedido novo nessa conversa, no máximo QUESTION_MAX.
const QUESTION_MAX = 3 * 86400_000;
const openQuestions = (list, now) => list.filter((s) => s.question && now - s.lastTs < QUESTION_MAX)
  .map((s) => ({ id: `${s.fileId.slice(0, 12)}:${s.lastTs}`, text: s.question, ts: s.lastTs, title: s.title || clip(s.firstPrompt, 90) }));
// Memória da conversa: o tamanho a que o Claude Code costuma resumi-la aprende-se com os resumos já feitos (mediana, do mesmo modelo se houver).
// Sem nenhum resumo guardado não se inventa um limite.
function memoryOf(s, compacts) {
  if (!s.context) return null;
  const same = compacts.filter((c) => c.model === s.model), l = (same.length ? same : compacts).map((c) => c.tokens).sort((a, b) => a - b), limit = l[l.length >> 1] || 0;
  return { used: s.context, limit, pct: limit ? Math.min(100, Math.round(s.context / limit * 100)) : null };
}
const REPEAT_MIN = 3, REPEAT_WINDOW = 20 * 60_000;
// quantas ações bem-sucedidas depois de um erro para o dar como ultrapassado (o repetido precisa de mais: entre tentativas há edições)
const ERROR_PASSED = 3, REPEAT_PASSED = 8;
// o último erro já aconteceu pelo menos REPEAT_MIN vezes na mesma sessão, há pouco tempo?
function repeatedError({ errors, sinceError }, now) {
  if (sinceError >= REPEAT_PASSED) return null;
  const last = errors[errors.length - 1];
  if (!last || now - last.ts > 10 * 60_000) return null;
  const n = errors.filter((e) => e.sig === last.sig && last.ts - e.ts < REPEAT_WINDOW).length;
  return n >= REPEAT_MIN ? { n, tool: last.tool, ts: last.ts } : null;
}
// conversa antiga retomada: { ts, from } se o último período de trabalho começou horas depois do anterior (senão null)
const RESUME_GAP = 6 * 3600_000;
function resumedAt(s) {
  const slots = [...s.slots].sort((a, b) => b - a), i = slots.findIndex((v, k) => k + 1 < slots.length && (v - slots[k + 1]) * SLOT_MS >= RESUME_GAP);
  return i < 0 ? null : { ts: slots[i] * SLOT_MS, from: slots[i + 1] * SLOT_MS };
}
// Commits acabados de fazer, lidos do registo que o próprio Git mantém (.git/logs/HEAD). Só leitura: nunca se corre o git.
// Do registo só saem a mensagem cortada, a hora e o início do hash; o nome e o email ficam por ler.
const COMMIT_SHOW = 15 * 60_000, REFLOG_TAIL = 16 * 1024;
// o repositório pode ter sido feito por outra pessoa: ficheiros pequenos, objetos com limite e nada fora deste computador
const GIT_MAX = 1 << 20;
const readSmall = async (f, enc = 'utf8') => { if ((await fsp.stat(f)).size > GIT_MAX) throw new Error('ficheiro demasiado grande'); return fsp.readFile(f, enc); };
async function gitDirOf(cwd) {
  if (!isLocal(cwd)) return '';
  for (let dir = cwd; ; dir = path.dirname(dir)) {
    const git = path.join(dir, '.git');
    try {
      if ((await fsp.stat(git)).isDirectory()) return git;
      const m = /^gitdir:\s*(.+)$/m.exec(await readSmall(git)), to = m && path.resolve(dir, m[1].trim()); // worktree
      return to && isLocal(to) ? to : '';
    } catch { if (path.dirname(dir) === dir) return ''; }
  }
}
// linhas recentes de um registo do Git (só o fim do ficheiro): { from, to, ts, what }
async function readReflog(file, span = COMMIT_SHOW) {
  let fh; try {
    fh = await fsp.open(file, 'r'); const { size, mtimeMs } = await fh.stat(); if (Date.now() - mtimeMs > span) return [];
    const buf = Buffer.alloc(Math.min(size, REFLOG_TAIL)); await fh.read(buf, 0, buf.length, size - buf.length);
    return buf.toString('utf8').split('\n').flatMap((line) => { const m = /^([0-9a-f]{40,64}) ([0-9a-f]{40,64}) .*> (\d+) [+-]\d{4}\t(.*)$/.exec(line); return m && Date.now() - m[3] * 1000 < span ? [{ from: m[1], to: m[2], ts: m[3] * 1000, what: m[4] }] : []; });
  } catch { return []; } finally { await fh?.close(); } // sem registo: repositório novo ou sem commits
}
async function readCommits(projects) {
  const seen = new Set(), out = [];
  for (const p of [...projects].sort((a, b) => b.lastActivity - a.lastActivity)) {
    const git = await gitDirOf(p.path); if (!git || seen.has(git)) continue; seen.add(git);
    for (const l of await readReflog(path.join(git, 'logs', 'HEAD'))) {
      const m = /^commit(?: \((?:initial|merge)\))?: (.+)$/.exec(l.what); if (m) out.push({ id: l.to.slice(0, 12), projectId: p.id, title: clip(m[1], 90), ts: l.ts });
    }
  }
  return out.sort((a, b) => a.ts - b.ts);
}

// PRs acabados de fundir (também no dirigível). Duas fontes, ambas locais: o ramo principal do GitHub tal como o último pull/fetch o deixou,
// e os `gh pr merge` que o Claude correu. Uma fusão feita no site só se vê no pull seguinte.
const WALK_MAX = 300, mergeCache = new Map();
// um commit guardado solto (é como chegam num pull pequeno); null se estiver num pacote
async function readCommitObject(common, hash) {
  try {
    const text = zlib.inflateSync(await readSmall(path.join(common, 'objects', hash.slice(0, 2), hash.slice(2)), null), { maxOutputLength: GIT_MAX }).toString('utf8'), body = text.slice(text.indexOf('\0') + 1), cut = body.indexOf('\n\n');
    return { ts: Number(/^committer .*> (\d+) /m.exec(body.slice(0, cut))?.[1]) * 1000 || 0, parents: [...body.slice(0, cut).matchAll(/^parent ([0-9a-f]+)$/gm)].map((m) => m[1]), byGitHub: /^committer GitHub </m.test(body.slice(0, cut)), message: body.slice(cut + 2) };
  } catch { return null; }
}
// PRs entre dois pontos do ramo principal: commit de fusão ("Merge pull request #N") ou commit único ("Título (#N)")
async function mergedBetween(common, from, to) {
  const key = from + to; if (mergeCache.has(key)) return mergeCache.get(key);
  const out = [];
  for (let h = to, i = 0; h && h !== from && i < WALK_MAX; i++) {
    const c = await readCommitObject(common, h); if (!c) break;
    const [head, ...rest] = c.message.split('\n'), m = /^Merge pull request #(\d+) from \S+/.exec(head), one = !m && c.byGitHub && /^(.+) \(#(\d+)\)$/.exec(head);
    if (m) out.push({ number: +m[1], title: clip(rest.find((l) => l.trim()) || '', 90) });
    else if (one) out.push({ number: +one[2], title: clip(one[1], 90) });
    h = c.parents[0];
  }
  mergeCache.set(key, out); return out;
}
// a pasta do Git partilhada por todos os worktrees, e o nome do ramo principal do GitHub (ou os dois habituais)
const commonDirOf = (git) => readSmall(path.join(git, 'commondir')).then((t) => { const to = path.resolve(git, t.trim()); return isLocal(to) ? to : git; }, () => git);
async function mainBranches(common) {
  const head = await readSmall(path.join(common, 'refs', 'remotes', 'origin', 'HEAD')).catch(() => ''), known = /^ref: refs\/remotes\/origin\/([\w./-]+)$/.exec(head.trim())?.[1];
  return known && !known.includes('..') ? [known] : ['main', 'master'];
}
// PRs por fechar: os que o Claude abriu nas sessões recentes, menos os que se sabe que fecharam. Nunca se pergunta ao GitHub:
// uma fusão feita no site só se vê depois do pull. Se o Git já arrumou os commits num pacote (não se leem), o PR sai da lista em vez de se adivinhar.
const mergedCache = new Map();
async function mergedNumbers(common, since) {
  const numbers = new Set(); let sure = false;
  for (const branch of await mainBranches(common)) {
    const tip = (await readSmall(path.join(common, 'refs', 'remotes', 'origin', branch)).catch(() => '')).trim(); if (!/^[0-9a-f]{40,64}$/.test(tip)) continue;
    const key = `${tip}:${since}`; let got = mergedCache.get(key);
    if (!got) {
      got = { numbers: [], sure: false };
      for (let h = tip, i = 0; h && i < WALK_MAX * 3; i++) {
        const c = await readCommitObject(common, h); if (!c) break;
        if (c.ts && c.ts < since) { got.sure = true; break; }
        const head = c.message.split('\n')[0], m = /^Merge pull request #(\d+) from \S+/.exec(head) || (c.byGitHub && /\(#(\d+)\)$/.exec(head)); if (m) got.numbers.push(+m[1]);
        h = c.parents[0]; if (!h) got.sure = true;
      }
      if (mergedCache.size > 50) mergedCache.clear(); mergedCache.set(key, got);
    }
    for (const n of got.numbers) numbers.add(n); sure ||= got.sure;
  }
  return { numbers, sure };
}
async function readOpenPrs(projects, sessions) {
  const repos = new Map(); // pasta do Git -> { projectId, prs, closed }
  for (const p of [...projects].sort((a, b) => b.lastActivity - a.lastActivity)) {
    const list = sessions.filter((s) => (s.cwd || s.folder) === p.path); if (!list.some((s) => s.prs.length || s.merges.length || s.closedPrs.length)) continue;
    const git = await gitDirOf(p.path); if (!git) continue;
    const common = await commonDirOf(git), r = repos.get(common) || { prs: new Map(), closed: new Set() }; repos.set(common, r);
    for (const s of list) {
      for (const x of s.prs) { const id = `${x.repo}#${x.number}`, old = r.prs.get(id); if (!old || x.ts < old.ts) r.prs.set(id, { ...x, id, projectId: p.id, title: x.title || old?.title || '' }); }
      for (const m of s.merges) r.closed.add(m.number); for (const n of s.closedPrs) r.closed.add(n);
    }
  }
  const out = [];
  for (const [common, r] of repos) {
    const open = [...r.prs.values()].filter((x) => !r.closed.has(x.number)); if (!open.length) continue;
    const { numbers, sure } = await mergedNumbers(common, Math.min(...open.map((x) => x.ts)));
    if (sure) out.push(...open.filter((x) => !numbers.has(x.number)));
  }
  return out.sort((a, b) => a.ts - b.ts);
}
// Ramo trocado: uma sessão mudou o ramo da pasta onde outra estava a trabalhar. Só se avisa quando se sabe qual foi (um comando dela apanha a hora da mudança);
// se foste tu, no terminal, já sabes. Deixa de contar quando o ramo volta, quando escreves nessa conversa ou ao fim de BRANCH_MS.
const BRANCH_MS = 30 * 60_000;
async function branchMoved(cwd, list, open, now) {
  const near = list.filter((s) => now - s.lastTs < 2 * BRANCH_MS); if (near.length < 2 || !near.some((s) => s.switches.length)) return null;
  const git = await gitDirOf(cwd); if (!git) return null;
  const head = /^ref: refs\/heads\/(.+)$/.exec((await readSmall(path.join(git, 'HEAD')).catch(() => '')).trim())?.[1];
  const moves = (await readReflog(path.join(git, 'logs', 'HEAD'), BRANCH_MS)).flatMap((l) => { const m = /^checkout: moving from (\S+) to (\S+)$/.exec(l.what); return m ? [{ from: m[1], to: m[2], ts: l.ts }] : []; });
  const did = (s, ts) => s.switches.some((w) => ts >= w.from - 2000 && ts <= w.to + 2000);
  for (const m of moves.reverse()) {
    if (m.from === m.to || m.from === head || /^[0-9a-f]{40}$/.test(m.from) || !near.some((s) => did(s, m.ts))) continue;
    const victim = near.find((s) => !did(s, m.ts) && s.firstTs < m.ts && s.branches.findLast((b) => b.ts <= m.ts)?.name === m.from && (open.has(s.sessionId) || s.lastTs > m.ts) && m.ts - (s.branches.findLast((b) => b.ts <= m.ts)?.last || 0) < BRANCH_MS && !s.prompts.some((p) => p.ts > m.ts));
    if (victim) return { from: clip(m.from, 60), to: clip(head || m.to, 60), ts: m.ts, title: victim.title || clip(victim.firstPrompt, 90) };
  }
  return null;
}
async function readMerges(projects, sessions) {
  const seen = new Set(), out = new Map();
  for (const p of [...projects].sort((a, b) => b.lastActivity - a.lastActivity)) {
    const git = await gitDirOf(p.path); if (!git) continue;
    const common = await commonDirOf(git); if (seen.has(common)) continue; seen.add(common);
    for (const branch of await mainBranches(common)) {
      // só os últimos três: um pull depois de férias não enche o céu
      const found = []; for (const l of await readReflog(path.join(common, 'logs', 'refs', 'remotes', 'origin', branch))) if (!/^0+$/.test(l.from)) for (const m of (await mergedBetween(common, l.from, l.to)).slice(0, 3).reverse()) found.push({ ...m, ts: l.ts });
      for (const m of found.slice(-3)) out.set(`${p.id}#${m.number}`, { id: `${p.id}#${m.number}`, projectId: p.id, ...m });
    }
  }
  for (const s of sessions) for (const m of s.merges) {
    const projectId = 'cc-' + shortHash(s.cwd || s.folder), id = `${projectId}#${m.number}`;
    if (Date.now() - m.ts < COMMIT_SHOW && !out.has(id)) out.set(id, { id, projectId, number: m.number, title: '', ts: m.ts });
  }
  return [...out.values()].sort((a, b) => a.ts - b.ts);
}
// número do PR que um comando funde; "" se não for uma fusão certa neste repositório
const MERGE_CMD = /(?:^|[;&|({\n])[^\S\n]*gh pr merge((?:\s+-[\w-]+)*)\s+#?(\d+)\b([^;&|\n]*)/;
const mergeOf = (name, input) => { const m = COMMAND_TOOLS.has(name) && MERGE_CMD.exec(String(input.command || '')); return m && !/--(?:auto|disable-auto|repo|help)\b|\s-R\b/.test(m[1] + m[3]) ? +m[2] : 0; };

// abrir ou fechar um PR: { title } ou { close: número }; null se for noutra coisa
const PR_CMD = /(?:^|[;&|({\n])[^\S\n]*gh pr (create|close)\b([^\n]*)/, SWITCH_CMD = /(?:^|[;&|({\n])[^\S\n]*(?:git\s+(?:-\S+\s+)*(?:switch|checkout)|gh pr checkout)\b/;
function prOf(name, input) {
  const cmd = String(input.command || ''), m = COMMAND_TOOLS.has(name) && PR_CMD.exec(cmd); if (!m) return null;
  if (m[1] === 'close') { const n = /\s#?(\d+)\b/.exec(m[2]); return n ? { close: +n[1] } : null; }
  const t = /--title[ =]+(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/.exec(cmd.slice(m.index)), title = t ? (t[1] ?? t[2]).replace(/\\(.)/g, '$1') : '';
  return { title: /[$`]/.test(title) ? '' : clip(title, 90) };
}

// sessões guardadas, a partir de `cutoff` (0 = todas); as já lidas vêm da cache
async function readSessions(root, cutoff) {
  const projDir = path.join(root, 'projects'), sessions = [], present = new Set();
  for (const d of await fsp.readdir(projDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(projDir, d.name);
    let files = [];
    try { files = (await fsp.readdir(dir)).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const file = path.join(dir, f); present.add(file);
      let st; try { st = await fsp.stat(file); } catch { continue; }
      if (st.mtimeMs < cutoff) continue;
      const key = `${st.mtimeMs}:${st.size}`;
      let cached = sessionCache.get(file);
      if (!cached || cached.key !== key) {
        try { cached = { key, info: await parseSession(file) }; sessionCache.set(file, cached); } catch { continue; }
      }
      const info = { ...cached.info, mtime: st.mtimeMs, file, folder: d.name, fileId: f.slice(0, -6) };
      if (!info.lastTs) info.lastTs = st.mtimeMs;
      if (!info.firstTs) info.firstTs = info.lastTs;
      const disk = await tasksFromDisk(root, info.sessionId);
      if (disk) info.tasks = disk;
      if (info.messages || info.tasks || info.actions.length) sessions.push(info);
    }
  }
  for (const f of sessionCache.keys()) if (!present.has(f)) sessionCache.delete(f); // sessões apagadas não ficam em memória
  return sessions;
}
async function scanClaudeCode() {
  const root = claudeDir();
  const cutoff = Date.now() - data.settings.activeDays * 86400_000;
  let sessions;
  try { sessions = await readSessions(root, cutoff); }
  catch { return { ok: false, root, projects: [], error: `Pasta não encontrada: ${path.join(root, 'projects')}` }; }

  // agrupar por pasta de trabalho
  const groups = new Map();
  for (const s of sessions) {
    const cwd = s.cwd || s.folder;
    if (!groups.has(cwd)) groups.set(cwd, []);
    groups.get(cwd).push(s);
  }
  const now = Date.now(), open = await liveSessions(root), compacts = sessions.flatMap((s) => s.compacts);
  const projects = [];
  for (const [cwd, list] of groups) {
    list.sort((a, b) => b.lastTs - a.lastTs);
    const latest = list[0];
    const withTasks = list.find((s) => s.tasks && s.tasks.length);
    const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    const files = Object.create(null);
    let busy = list.some((s) => open.get(s.sessionId)?.status === 'busy');
    const background = [], agents = []; let attention = ''; let attentionSince = 0; let asking = ''; let activeMs = 0; let prompts = 0; const commands = [];
    for (const s of list) {
      for (const k in tokens) tokens[k] += s.tokens[k];
      activeMs += Math.min(8 * 3600_000, Math.max(0, s.lastTs - s.firstTs)); prompts += s.messages;
      for (const [f, n] of Object.entries(s.files)) files[f] = (files[f] || 0) + n;
      const age = now - s.lastTs;
      background.push(...backgroundAlive(s, open.get(s.sessionId), !open.size, now));
      if (age < ATTENTION_MAX) {
        agents.push(...s.pending.filter((p) => SUBAGENT_TOOLS.has(p.name)).map((p) => ({ label: p.desc, ts: p.ts })), ...await helpersAlive(s, now));
        // comandos ainda sem resultado (a correr ou à espera de autorização): um bastidor cada
        for (const p of s.pending) if (COMMAND_TOOLS.has(p.name)) commands.push({ label: p.label, ts: p.ts });
        const since = waitingSince(s, open.get(s.sessionId), now);
        if (since) {
          attention = 'permission';
          if (!attentionSince || since < attentionSince) { attentionSince = since; asking = s.pending.find((p) => p.ask)?.ask || ''; }
        }
      }
    }
    if (agents.length) busy = true; // com subagentes a trabalhar o projeto não está à espera de ninguém
    if (!attention && !agents.length && latest.lastKind === 'text' && !latest.pending.length && now - latest.lastTs < 10 * 60_000) attention = 'reply';
    const actions = list.flatMap((s) => s.actions).sort((a, b) => b.ts - a.ts).slice(0, 8);
    const completions = list.flatMap((s) => s.completions).sort((a, b) => b.ts - a.ts).slice(0, 5);
    const lastError = list.map((s) => s.lastError).filter(Boolean).sort((a, b) => b.ts - a.ts)[0] || null;
    // verificações: a que está a correr, a última e a conta de hoje
    const today = dayKey(now), checks = list.flatMap((s) => s.checks).sort((a, b) => b.ts - a.ts), ofToday = checks.filter((c) => dayKey(c.ts) === today);
    const running = list.filter((s) => now - s.lastTs < ATTENTION_MAX).flatMap((s) => s.pending).filter((p) => p.check).sort((a, b) => b.ts - a.ts)[0];
    projects.push({
      agents: agents.slice(0, 6),
      resumed: resumedAt(latest),
      asking, questions: openQuestions(list, now), confessions: openConfessions(list, cutoff), memory: memoryOf(latest, compacts),
      background: background.sort((a, b) => a.ts - b.ts).slice(0, 6), branchMoved: await branchMoved(cwd, list, open, now),
      checks: { changed: changedSince(checks[0], list.flatMap((s) => s.touches)), running: running ? { kind: running.check.kind, ts: running.ts } : null, last: checks[0] || null, passed: ofToday.filter((c) => c.ok).length, failed: ofToday.filter((c) => c.ok === false).length, unknown: ofToday.filter((c) => c.ok === null).length },
      id: 'cc-' + shortHash(cwd), source: 'claude-code', name: baseName(cwd) || cwd, path: cwd,
      description: latest.title || clip(latest.firstPrompt, 140),
      branch: latest.branch, sessions: list.length,
      lastActivity: latest.lastTs, lastPrompt: clip(latest.lastPrompt),
      sessionTitle: latest.title || clip(latest.firstPrompt, 90),
      tasks: (withTasks ? withTasks.tasks : []).map((t) => ({ ...t, status: VALID_STATUS.has(t.status) ? t.status : 'pending', title: clip(t.title, 160), activeForm: clip(t.activeForm, 120) })),
      tasksFromSession: withTasks ? (withTasks.title || clip(withTasks.firstPrompt, 80)) : '',
      lastAction: actions[0] || null, actions, screens: screensOf(latest),
      topFiles: Object.entries(files).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => ({ file: f, edits: n })),
      tokens, attention, attentionSince, subagents: agents.length, busy,
      // turno a meio sem nada pendente: o Claude devia estar a escrever (se parar aqui, encalhou)
      turnOpen: ['prompt', 'result'].includes(latest.lastKind) && !latest.pending.length && !agents.length,
      repeat: repeatedError(latest, now), completions, commands: commands.sort((a, b) => b.ts - a.ts).slice(0, 12),
      lastError: lastError && now - lastError.ts < 10 * 60_000 ? lastError : null,
      timeline: list.map((s) => [s.firstTs, s.lastTs]),
      activeMinutes: Math.round(activeMs / 60_000), prompts,
    });
  }
  return { ok: true, root, projects, sessions, commits: await readCommits(projects), merges: await readMerges(projects, sessions), prs: await readOpenPrs(projects, sessions) };
}

// ------------------------------------------------------- modo demonstração
function demoProjects() {
  const now = Date.now(); const min = 60_000; const day = 86400_000;
  const cycle = (period) => (now / 1000 / period) % 1; // 0..1 a repetir
  const mk = (id, name, tasks, extra = {}) => ({
    id: 'demo-' + id, source: 'claude-code', name, path: `C:\\Projetos\\${name}`, description: extra.description || '',
    branch: 'main', sessions: 3, lastActivity: now - (extra.ago || 0), lastPrompt: extra.prompt || '', sessionTitle: extra.description || name,
    tasks, tasksFromSession: '', lastAction: extra.action || extra.actions?.[0] || null, actions: extra.actions || (extra.action ? [extra.action] : []),
    topFiles: extra.files || [], tokens: extra.tokens || { input: 120000, output: 38000, cacheRead: 900000, cacheWrite: 60000 },
    attention: extra.attention || '', attentionSince: extra.attentionSince || 0, turnOpen: !!extra.turnOpen, repeat: extra.repeat || null, subagents: extra.subagents || 0, commands: extra.commands || [], completions: extra.completions || [], lastError: extra.lastError || null, agents: extra.agents || [], resumed: extra.resumed || null, clash: extra.clash || '', background: extra.background || [], branchMoved: extra.branchMoved || null, asking: extra.asking || '', questions: extra.questions || [], confessions: (extra.confessions || []).map(([h, text], i) => ({ id: `demo-${id}-${i}`, ts: now - h * 3600_000, text })), memory: extra.memory || { used: 96000, limit: 370000, pct: 26 }, checks: extra.checks || null,
    activeMinutes: 40 + parseInt(shortHash(id).slice(0, 4), 16) % 2600, prompts: 20,
    timeline: extra.timeline || Array.from({ length: 9 }, (_, i) => [now - i * 1.4 * day - 3600_000, now - i * 1.4 * day]),
  });
  const T = (title, status, activeForm = '') => ({ id: title, title, status, activeForm });
  const c = cycle(90);
  const S = (id, kind, title, ago, lines, extra = {}) => ({ id, ts: now - ago, kind, title, note: '', state: 'ok', lines, ...extra });
  const stage = c < .33 ? 0 : c < .66 ? 1 : 2;
  const cart = [[' ', 'export function Cart({ items }) {', 12], ['-', '  const total = items.length * 10;', 13], ['+', '  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);', 13], ['+', '  const free = total >= 50; // portes grátis', 14], [' ', '  return (', 15], [' ', '    <section className="cart">', 16], ['+', '      {items.map((i) => <Row key={i.id} item={i} />)}', 17], [' ', '      <Total value={total} />', 18], [' ', '    </section>', 19], [' ', '  );', 20], [' ', '}', 21]];
  const demoScreens = {
    loja: [S('l1', 'search', 'useCart', 50_000, [['o', 'src/Cart.tsx'], ['o', 'src/api.ts'], ['o', 'src/Header.tsx']]), S('l2', 'read', 'src/Cart.tsx', 25_000, cart.filter((l) => l[0] !== '+').map(([, s, n]) => [' ', s, n])), ...(stage ? [S('l3', 'edit', 'src/Cart.tsx', 20_000, cart, { add: 3, del: 1 })] : [])],
    jogo: [S('j1', 'run', 'godot --headless --export-release Web', 40_000, [['$', 'godot --headless --export-release Web build/index.html']], { note: 'Exportar o jogo para a web', state: 'running' })],
    dados: [S('d1', 'say', '', 30_000, [['t', 'Os dados já estão limpos. Vou gerar os gráficos e correr os testes.']]), S('d2', 'run', 'python analise.py', 8_000, [['$', 'python analise.py --ano 2025'], ['o', 'A ler vendas.csv: 48 210 linhas'], ['o', 'Linhas repetidas tiradas: 312'], ...(stage < 2 ? [] : [['e', "KeyError: 'regiao'"]])], { note: 'Gerar os gráficos do relatório', state: stage < 2 ? 'running' : 'error' })],
  };
  return [
    mk('loja', 'loja-online', [T('Página de produto', 'completed'), T('Carrinho de compras', stage ? 'completed' : 'in_progress', 'A programar o carrinho'), T('Pagamentos de teste', stage === 2 ? 'in_progress' : 'pending', 'A ligar os pagamentos de teste'), T('Testes end-to-end', 'pending')],
      { confessions: [[3, 'Só testei o carrinho com o cartão de teste; falta experimentares com um pagamento a sério.'], [27, 'Não consegui ver a página de produto no Safari.']], description: 'Loja online de exemplo em React', branchMoved: stage === 2 ? { from: 'feat/carrinho', to: 'main', ts: now - 40_000, title: 'Carrinho de compras' } : null,
        checks: { changed: { n: 2, files: ['Cart.tsx', 'api.ts'] }, running: null, last: { kind: 'testes', ts: now - 35 * min, ok: true }, passed: 3, failed: 1, unknown: 0 },
        ...(stage === 0
          ? { actions: [{ kind: 'read', label: 'A ler Cart.tsx', file: 'Cart.tsx', ts: now - 5_000 }, { kind: 'search', label: 'A procurar no código', ts: now - 25_000 }, { kind: 'web', label: 'A pesquisar na web', ts: now - 50_000 }] }
          : { action: { kind: 'edit', label: 'A editar Cart.tsx', file: 'Cart.tsx', ts: now - 20_000 } }), files: [{ file: 'Cart.tsx', edits: 14 }, { file: 'api.ts', edits: 6 }], subagents: stage === 0 ? 0 : stage === 1 ? 2 : 3, agents: [{ label: 'Rever o carrinho', ts: now - 95_000 }, { label: 'Procurar imagens pesadas', ts: now - 70_000 }, { label: 'Testar pagamentos', ts: now - 30_000 }].slice(0, stage === 0 ? 0 : stage + 1), completions: stage ? [{ title: 'Carrinho de compras', ts: now - (c - .33) * 90_000 }] : [] }),
    mk('jogo', 'jogo-plataformas', [T('Física do salto', 'completed'), T('Níveis 1–3', 'completed'), T('Menu principal', 'in_progress', 'A desenhar o menu'), T('Efeitos sonoros', 'pending')],
      { asking: 'O menu principal deve abrir com música ou em silêncio?', description: 'Jogo 2D em Godot', action: { kind: 'run', label: 'A correr godot --export', ts: now - 40_000 }, attention: 'permission', attentionSince: now - 12 * min, background: [{ label: 'A correr npm run', ts: now - 190 * min }], commands: [{ label: 'A correr godot --export', ts: now - 40_000 }] }),
    mk('api', 'api-reservas', [T('Modelo de dados', 'completed'), T('Endpoints REST', 'completed'), T('Autenticação', 'completed'), T('Documentação', 'completed')],
      { confessions: [[120, 'Não testei o que acontece quando duas pessoas reservam a mesma sala ao mesmo tempo.']], description: 'API de reservas de salas', ago: 5 * day }),
    mk('receitas', 'app-receitas', [T('Ecrã de receitas', 'completed'), T('Lista de compras', 'in_progress', 'A fazer a lista de compras'), T('Modo offline', 'pending')],
      { description: 'App de receitas em Flutter', ago: 12 * day }),
    mk('blog', 'blog-pessoal', [T('Tema', 'completed'), T('Primeiro artigo', 'in_progress', 'A escrever o primeiro artigo'), T('Domínio', 'pending')],
      { description: 'Blog estático com Astro', ago: 20 * day }),
    mk('ml', 'treino-modelo', [T('Recolher dados', 'completed'), T('Treinar', 'in_progress', 'A treinar o modelo'), T('Avaliar', 'pending')],
      { questions: [{ id: 'demo-ml', text: 'O treino acabou com 91% de acerto. Queres que experimente com mais imagens ou passo já à avaliação?', ts: now - 6 * 3600_000, title: 'Treinar o classificador' }], description: 'Classificador de imagens em PyTorch', ago: 6 * 3600_000 }),
    mk('portfolio', 'site-portfolio', [T('Página inicial', 'completed'), T('Projetos', 'completed'), T('Publicar', 'completed')],
      { confessions: [[216, 'Falta confirmares o formulário de contacto no telemóvel.']], description: 'Site pessoal com os projetos', ago: 9 * day }),
    mk('tese', 'relatorio-final', [T('Introdução', 'completed'), T('Estado da arte', 'in_progress', 'A rever o estado da arte'), T('Metodologia', 'pending'), T('Resultados', 'pending')],
      { questions: [{ id: 'demo-tese', text: 'Posso juntar as secções 2.1 e 2.2 numa só?', ts: now - 5 * 3600_000, title: 'Estado da arte' }], description: 'Relatório académico em LaTeX', ago: 5 * 3600_000 }),
    mk('bot', 'bot-discord', [], { description: 'Bot de Discord para um servidor de amigos', ago: 3 * day, prompt: 'Explica-me como funcionam os slash commands' }),
    mk('migracao', 'migracao-bd', [T('Exportar dados', 'completed'), T('Converter esquema', 'in_progress', 'A converter o esquema'), T('Validar', 'pending')],
      { description: 'Migração de MySQL para PostgreSQL', ago: 14 * min, turnOpen: true, action: { kind: 'edit', label: 'A editar schema.sql', file: 'schema.sql', ts: now - 14 * min }, files: [{ file: 'schema.sql', edits: 9 }] }),
    mk('dados', 'analise-dados', [T('Limpar dados', 'completed'), T('Gráficos', 'in_progress', 'A gerar os gráficos')],
      { clash: stage === 1 ? 'graficos.py' : '', resumed: { ts: now - 5 * min, from: now - 9 * day }, memory: { used: 329000, limit: 370000, pct: 89 }, description: 'Análise de dados em Python', action: { kind: 'run', label: 'A correr python analise.py', ts: now - 8_000 }, lastError: stage === 2 ? { ts: now - 30_000, tool: 'Bash' } : null, repeat: stage === 2 ? { n: 4, tool: 'Bash', ts: now - 30_000 } : null,
        checks: { running: stage === 0 ? { kind: 'testes', ts: now - 3_000 } : null, last: { kind: 'testes', ts: now - (stage === 0 ? 20 * min : (c - .33) * 90_000), ok: true }, passed: stage ? 5 : 4, failed: 2, unknown: 0 },
        commands: stage < 2 ? [{ label: 'A correr python analise.py', ts: now - 8_000 }, { label: 'A correr npm test', ts: now - 3_000 }] : [] }),
    { ...mk('ideias', 'ideias-do-chat', [T('Juntar ideias', 'completed'), T('Escolher a melhor', 'in_progress', 'A escolher a melhor ideia'), T('Plano', 'pending')],
      { description: 'Projeto vindo de um chat da app Claude', ago: 40 * min }), source: 'chat', importedAt: now - (now % 90_000) },
  ].map((p) => ({ ...p, screens: demoScreens[p.id.slice(5)] || [] })).map((p) => (p.id === 'demo-tese' ? { ...p, deadline: new Date(now + 2 * day).toISOString().slice(0, 10) } : p));
}

// ---------------------------------------------------- projetos de chats
const VALID_STATUS = new Set(['pending', 'in_progress', 'completed']);
function normalizeChatProject(input) {
  if (!input || typeof input !== 'object') throw new Error('JSON inválido');
  const name = clip(input.name || input.nome, 80);
  if (!name) throw new Error('Falta o campo "name"');
  const id = 'chat-' + slugify(input.id || name);
  const tasks = (Array.isArray(input.tasks || input.tarefas) ? (input.tasks || input.tarefas) : []).slice(0, 80).filter(Boolean).map((t, i) => {
    if (typeof t === 'string') t = { title: t };
    let status = plain(t.status || 'pending').trim().replace(/[\s-]+/g, '_');
    if (['done', 'feito', 'feita', 'concluido', 'concluida'].includes(status)) status = 'completed';
    if (['doing', 'em_curso', 'a_fazer'].includes(status)) status = 'in_progress';
    if (!VALID_STATUS.has(status)) status = 'pending';
    return { id: String(t.id || i + 1), title: clip(t.title || t.titulo || t.subject, 160), activeForm: clip(t.activeForm || '', 120), status };
  }).filter((t) => t.title);
  return {
    id, source: 'chat', name,
    description: clip(input.description || input.descricao, 400),
    nextStep: clip(input.nextStep || input.proximoPasso, 200),
    notes: (Array.isArray(input.notes || input.notas) ? (input.notes || input.notas) : []).slice(0, 12).map((n) => clip(n, 240)),
    links: (Array.isArray(input.links) ? input.links : []).slice(0, 8).filter((l) => l && /^https?:\/\//.test(l.url || l)).map((l) => ({ label: clip(l.label || l.url || l, 60), url: String(l.url || l).slice(0, 500) })),
    deadline: clip(input.deadline || input.prazo, 40),
    chatUrl: typeof input.chatUrl === 'string' && /^https:\/\/claude\.ai\//.test(input.chatUrl) ? input.chatUrl.slice(0, 500) : '',
    tasks,
    lastActivity: Date.parse(input.updatedAt || '') || Date.now(),
    importedAt: Date.now(),
  };
}
function importChatProject(input) {
  const p = normalizeChatProject(input);
  const prev = data.chatProjects[p.id];
  // tarefas que passaram a concluídas desde a última importação contam como "acabou agora"
  const prevStatus = new Map((prev?.tasks || []).map((t) => [t.title, t.status]));
  const newly = p.tasks.filter((t) => t.status === 'completed' && prevStatus.has(t.title) && prevStatus.get(t.title) !== 'completed');
  p.completions = [...newly.map((t) => ({ title: t.title, ts: Date.now() })), ...(prev?.completions || [])].slice(0, 5);
  p.timeline = [...(prev?.timeline || []), [Date.now() - 60_000, Date.now()]].slice(-40);
  data.chatProjects[p.id] = { ...(prev || {}), ...p, createdAt: prev?.createdAt || Date.now() };
  if (input.worker && typeof input.worker === 'object' && !data.workers[p.id]) data.workers[p.id] = sanitizeWorker(input.worker);
  saveData();
  return data.chatProjects[p.id];
}

// um projeto ou uma lista: ou entram todos, ou nenhum
const IMPORT_MAX = 200, IMPORT_BYTES = 1_000_000;
function importAll(json) {
  const list = Array.isArray(json) ? json : [json];
  if (list.length > IMPORT_MAX) throw new Error(`São projetos a mais de uma vez (o máximo é ${IMPORT_MAX})`);
  list.forEach(normalizeChatProject);
  return list.map((x) => importChatProject(x).id);
}

async function processInbox() {
  const results = [];
  let files = [];
  try { files = (await fsp.readdir(INBOX)).filter((f) => f.toLowerCase().endsWith('.json')); } catch { return results; }
  for (const f of files) {
    const full = path.join(INBOX, f), kept = f.slice(-120); // com um nome muito comprido não se conseguia mover e voltava a entrar sempre
    try {
      if ((await fsp.stat(full)).size > IMPORT_BYTES) throw new Error('Ficheiro demasiado grande');
      let json; try { json = JSON.parse((await fsp.readFile(full, 'utf8')).replace(/^\uFEFF/, '')); } catch { throw new Error('JSON inválido'); } // o erro do JSON.parse cita o ficheiro
      for (const id of importAll(json)) results.push({ file: f, ok: true, id });
      await fsp.mkdir(PROCESSED, { recursive: true });
      await fsp.rename(full, path.join(PROCESSED, `${Date.now()}-${kept}`));
    } catch (e) {
      results.push({ file: f, ok: false, error: e.message });
      await fsp.mkdir(PROCESSED, { recursive: true });
      await fsp.rename(full, path.join(PROCESSED, `ERRO-${Date.now()}-${kept}`)).catch(() => {});
    }
  }
  return results;
}

// ----------------------------------------------------------------- estado
const LIVE_MS = 4 * 60_000;
function computeStatus(p) {
  const total = p.tasks.length;
  const done = p.tasks.filter((t) => t.status === 'completed').length;
  const current = p.tasks.find((t) => t.status === 'in_progress');
  const age = Date.now() - (p.lastActivity || 0);
  // um comando demorado não escreve nada na sessão: se o Claude Code diz que está ocupado, continua a trabalhar
  const live = p.source === 'claude-code' && (age < LIVE_MS || (!!p.busy && age < ATTENTION_MAX));
  let status;
  if (live) status = 'working';
  else if (total && done === total) status = 'done';
  else if (current && age < (p.source === 'chat' ? 3 * 86400_000 : 30 * 60_000)) status = 'working';
  else if (total) status = 'paused';
  else status = 'idle';
  const attention = live || p.attention === 'permission' ? (p.attention || '') : '';
  // encalhado: o mesmo erro repetido, ou turno a meio sem atividade nova (até 2 h, depois é só um projeto parado)
  let stuck = null;
  const limit = data.settings.stuckMin * 60_000;
  if (limit && p.repeat) stuck = { kind: 'error', n: p.repeat.n, tool: p.repeat.tool, since: p.repeat.ts };
  else if (limit && p.turnOpen && attention !== 'permission' && age > limit && age < ATTENTION_MAX) stuck = { kind: 'idle', since: p.lastActivity };
  const meta = data.projectsMeta[p.id] || {};
  const deadlineTs = parseDeadline(meta.deadline || p.deadline);
  const activity = p.lastAction && Date.now() - p.lastAction.ts < 30 * 60_000 ? p.lastAction.label : '';
  return {
    ...p, status, live,
    archived: status === 'done' && data.settings.archiveDays > 0 && age > data.settings.archiveDays * 86400_000,
    stale: status === 'paused' && data.settings.staleDays > 0 && age > data.settings.staleDays * 86400_000,
    attention, stuck,
    subagents: live || Date.now() - p.lastActivity < 30 * 60_000 ? (p.subagents || 0) : 0,
    commands: age < ATTENTION_MAX ? (p.commands || []) : [],
    progress: { done, total, pct: total ? Math.round((done / total) * 100) : 0 },
    currentTask: current ? (current.activeForm || current.title) : (status === 'working' ? (activity || p.lastPrompt || '') : ''),
    activity,
    deadline: meta.deadline || p.deadline || '', deadlineTs,
    zone: meta.zone || '', seat: Number.isInteger(meta.seat) ? meta.seat : null,
    keep: !!meta.keep, note: meta.note || '',
    // sessões curtas (perguntas rápidas, testes) ficam fora do escritório, salvo se tiverem tarefas ou estiverem ativas
    short: p.source === 'claude-code' && !meta.keep && data.settings.minMinutes > 0 && !live && !total && !stuck
      && (p.activeMinutes ?? 0) < data.settings.minMinutes,
  };
}

const WORKER_MODELS = ['base_human', ...['a', 'b', 'c', 'd', 'e', 'f'].flatMap((s) => [`mini_male_${s}`, `mini_female_${s}`])];
const ACCESSORIES = ['nenhum', 'headphones', 'oculos', 'bone', 'caneca', 'gravata', 'capacete', 'gorro', 'coroa'];
const DECOR = ['auto', 'planeta', 'router', 'cartas', 'livros', 'planta', 'trofeu', 'nenhum'];
const SEASONS = ['auto', 'nenhuma', 'natal', 'cravos', 'santos', 'halloween'];
const HEX = /^#[0-9a-f]{6}$/i;
function sanitizeWorker(w = {}) {
  const out = {};
  if (w.name) out.name = clip(w.name, 32);
  if (w.role) out.role = clip(w.role, 40);
  if (WORKER_MODELS.includes(w.model)) out.model = w.model;
  if (ACCESSORIES.includes(w.accessory)) out.accessory = w.accessory;
  if (DECOR.includes(w.decor)) out.decor = w.decor;
  for (const k of ['skin', 'hair', 'shirt', 'pants', 'tint', 'accent']) if (typeof w[k] === 'string' && HEX.test(w[k])) out[k] = w[k];
  if (typeof w.tintAmount === 'number') out.tintAmount = Math.max(0, Math.min(1, w.tintAmount));
  return out;
}

let lastScan = { ok: false, root: '', projects: [], sessions: [], error: 'ainda não sincronizado' };
let lastSyncAt = 0; let rev = 0; let lastHash = ''; let lastInbox = [];
let syncing = null;

// sessões do Claude Code com atividade hoje (contador da máquina de café)
function todayStats() {
  if (data.settings.demo) {
    const d = new Date(); d.setHours(8, 47, 0, 0);
    return { sessions: 9 + Math.floor((Date.now() / 90_000) % 3), projects: 5, first: d.getTime() };
  }
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const t0 = start.getTime();
  const today = (lastScan.sessions || []).filter((s) => s.lastTs >= t0);
  return {
    sessions: today.length,
    projects: new Set(today.map((s) => s.cwd || s.folder)).size,
    first: today.length ? Math.min(...today.map((s) => Math.max(s.firstTs, t0))) : 0,
  };
}

// jornal: o que se fez hoje e ontem (tarefas concluídas, projetos tocados, ficheiros mais mexidos, tokens)
function buildJournal(projects) {
  const yd = new Date(); yd.setDate(yd.getDate() - 1);
  const keys = { today: dayKey(Date.now()), yesterday: dayKey(yd) };
  if (data.settings.demo) return demoJournal(projects);
  const visible = new Map(projects.filter((p) => !p.hidden).map((p) => [p.id, p]));
  const out = {};
  for (const [name, key] of Object.entries(keys)) {
    const tokens = { input: 0, output: 0, cacheRead: 0 }; const files = []; const tasks = []; const touched = new Map();
    const touch = (p) => { if (!touched.has(p.id)) touched.set(p.id, { id: p.id, name: p.displayName, done: 0, edits: 0 }); return touched.get(p.id); };
    const byFile = new Map();
    for (const s of lastScan.sessions || []) {
      const p = visible.get('cc-' + shortHash(s.cwd || s.folder)); const d = s.days[key];
      if (!p || !d) continue;
      const t = touch(p);
      for (const k in tokens) tokens[k] += d.tokens[k];
      for (const [file, n] of Object.entries(d.files)) {
        t.edits += n; const id = p.id + '|' + file;
        if (!byFile.has(id)) { const f = { file, project: p.displayName, edits: 0 }; byFile.set(id, f); files.push(f); }
        byFile.get(id).edits += n;
      }
      for (const c of s.completions) if (dayKey(c.ts) === key) { t.done++; tasks.push({ title: c.title, id: p.id, project: p.displayName, ts: c.ts }); }
    }
    for (const p of visible.values()) {
      if (p.source !== 'chat') continue;
      if (dayKey(p.lastActivity) === key) touch(p);
      for (const c of p.completions || []) if (dayKey(c.ts) === key) { touch(p).done++; tasks.push({ title: c.title, id: p.id, project: p.displayName, ts: c.ts }); }
    }
    out[name] = {
      done: tasks.length, tasks: tasks.sort((a, b) => b.ts - a.ts).slice(0, 15), tokens,
      projects: [...touched.values()].sort((a, b) => b.done - a.done || b.edits - a.edits),
      files: files.sort((a, b) => b.edits - a.edits).slice(0, 6),
    };
  }
  return out;
}
function demoJournal(projects) {
  const by = (id) => projects.find((p) => p.id === 'demo-' + id);
  const mk = (tasks, files, tokens, at) => {
    const touched = new Map();
    const t = (p) => { if (!touched.has(p.id)) touched.set(p.id, { id: p.id, name: p.displayName, done: 0, edits: 0 }); return touched.get(p.id); };
    const list = tasks.map(([id, title], i) => { t(by(id)).done++; return { title, id: by(id).id, project: by(id).displayName, ts: at - i * 50 * 60_000 }; });
    const fl = files.map(([id, file, edits]) => { t(by(id)).edits += edits; return { file, project: by(id).displayName, edits }; });
    return { done: list.length, tasks: list, files: fl, tokens, projects: [...touched.values()] };
  };
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  return {
    today: mk([['loja', 'Página de produto'], ['jogo', 'Níveis 1–3'], ['dados', 'Limpar dados']], [['loja', 'Cart.tsx', 14], ['migracao', 'schema.sql', 9], ['loja', 'api.ts', 6]], { input: 412000, output: 96000, cacheRead: 5200000 }, noon.getTime()),
    yesterday: mk([['jogo', 'Física do salto'], ['tese', 'Introdução']], [['tese', 'intro.tex', 11], ['jogo', 'player.gd', 7]], { input: 268000, output: 71000, cacheRead: 3100000 }, noon.getTime() - 86400_000),
  };
}

// maratona: desde quando fazes pedidos sem uma pausa de BREAK_MS (null se já paraste); conta o que escreves, não o que o Claude faz sozinho
const BREAK_MS = 30 * 60_000, DEMO_START = Date.now();
function marathon(projects) {
  const now = Date.now(); if (data.settings.demo) return { since: DEMO_START - 100 * 60_000 };
  const visible = new Set(projects.filter((p) => !p.hidden).map((p) => p.id));
  const list = (lastScan.sessions || []).filter((s) => visible.has('cc-' + shortHash(s.cwd || s.folder))).flatMap((s) => s.prompts.map((p) => p.ts)).filter((ts) => ts && ts <= now).sort((a, b) => b - a);
  if (!list.length || now - list[0] > BREAK_MS) return null;
  const i = list.findIndex((ts, k) => ts - (list[k + 1] || 0) > BREAK_MS); return { since: list[i] };
}

// commits dos projetos à vista (o dirigível); na demonstração há um por minuto e meio
function recentCommits(projects) {
  const n = Math.floor(Date.now() / 90_000), demo = ['Carrinho guarda os produtos', 'Corrige o total com IVA', 'Pagamentos em modo de teste', 'Imagens mais leves na página de produto'];
  return onlyVisible(projects, data.settings.demo ? [{ id: 'demo' + n, projectId: 'demo-loja', title: demo[n % demo.length], ts: n * 90_000 }] : lastScan.commits || []);
}
// PRs fundidos (o dirigível); na demonstração há um por hora
function recentMerges(projects) {
  const n = Math.floor(Date.now() / 3600_000);
  return onlyVisible(projects, data.settings.demo ? [{ id: 'demo-pr' + n, projectId: 'demo-loja', number: 10 + n % 90, title: 'Pagamentos com MB Way', ts: n * 3600_000 }] : lastScan.merges || []);
}
// PRs por fechar, do mais antigo para o mais novo
function openPrs(projects) {
  const now = Date.now(), H = 3600_000;
  return onlyVisible(projects, data.settings.demo ? [{ id: 'demo/loja#12', repo: '', projectId: 'demo-loja', number: 12, title: 'Página de produto mais leve', ts: now - 52 * H }, { id: 'demo/jogo#4', repo: '', projectId: 'demo-jogo', number: 4, title: 'Níveis 1 a 3', ts: now - 5 * H }] : lastScan.prs || []);
}
function onlyVisible(projects, list) {
  return list.flatMap((c) => { const p = projects.find((x) => x.id === c.projectId); return p && !p.hidden ? [{ ...c, project: p.displayName }] : []; });
}

// arquivo: a que projeto pertence cada conversa recente, da mais nova para a mais antiga (as gavetas da parede)
function archiveStats(projects) {
  const visible = new Set(projects.filter((p) => !p.hidden).map((p) => p.id));
  const all = data.settings.demo ? demoArchive().map((s) => ({ id: s.projectId, ts: s.end })) : (lastScan.sessions || []).filter((s) => s.prompts.length).map((s) => ({ id: 'cc-' + shortHash(s.cwd || s.folder), ts: s.lastTs }));
  const list = all.filter((s) => visible.has(s.id)).sort((a, b) => b.ts - a.ts);
  return { count: list.length, projects: list.slice(0, 60).map((s) => s.id) };
}

// energia: tokens dos últimos 7 dias e, hoje, por projeto. `used` = entrada nova + saída; o que veio da cache vai à parte
const ENERGY_DAYS = 7;
function buildEnergy(projects) {
  const zero = () => ({ input: 0, output: 0, cacheRead: 0, used: 0 });
  const add = (o, t) => { o.input += t.input; o.output += t.output; o.cacheRead += t.cacheRead; o.used += t.input + t.output; };
  const days = Array.from({ length: Math.min(ENERGY_DAYS, data.settings.activeDays) }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); return { ts: d.getTime(), ...zero() }; }).reverse();
  const visible = new Map(projects.filter((p) => !p.hidden).map((p) => [p.id, p])), per = new Map(), today = dayKey(Date.now());
  const count = (day, id, t) => { add(day, t); if (dayKey(day.ts) === today) { if (!per.has(id)) per.set(id, zero()); add(per.get(id), t); } };
  if (data.settings.demo) {
    const ps = projects.filter((p) => p.source === 'claude-code').slice(0, 5);
    days.forEach((d, i) => ps.forEach((p, k) => { const n = 30000 + parseInt(shortHash(`${i}|${p.id}`).slice(0, 4), 16) * (k < 2 ? 4 : 1); count(d, p.id, { input: n, output: Math.round(n * .3), cacheRead: n * (4 + k) }); }));
  } else {
    const byKey = new Map(days.map((d) => [dayKey(d.ts), d]));
    for (const s of lastScan.sessions || []) {
      const id = 'cc-' + shortHash(s.cwd || s.folder); if (!visible.has(id)) continue;
      for (const [key, v] of Object.entries(s.days)) if (byKey.has(key)) count(byKey.get(key), id, v.tokens);
    }
  }
  return { days, projects: [...per].map(([id, t]) => ({ id, name: visible.get(id)?.displayName, ...t })).filter((p) => p.name && p.used).sort((a, b) => b.used - a.used).slice(0, 8) };
}

// guarda: o que parou à porta nos últimos dias, junto por tipo de ação
const GUARD_DAYS = 7;
function buildGuard(projects) {
  const days = Math.min(GUARD_DAYS, data.settings.activeDays), from = Date.now() - days * 86400_000, visible = new Map(projects.filter((p) => !p.hidden).map((p) => [p.id, p])), seen = new Set(), rows = new Map();
  const list = data.settings.demo ? demoGate() : (lastScan.sessions || []).flatMap((s) => s.gate.map((g) => ({ ...g, projectId: 'cc-' + shortHash(s.cwd || s.folder) })));
  for (const g of list) {
    const p = visible.get(g.projectId); if (!p || g.ts < from || seen.has(g.id)) continue;
    seen.add(g.id); // uma conversa retomada traz cópias das mesmas linhas
    const key = g.kind + '|' + g.what; if (!rows.has(key)) rows.set(key, { kind: g.kind, what: g.what, cmd: g.cmd, n: 0, timed: 0, ms: 0, last: 0, projects: new Map() });
    const r = rows.get(key); r.n++; if (g.ms !== null) { r.timed++; r.ms += g.ms; } r.last = Math.max(r.last, g.ts); r.projects.set(p.id, p.displayName);
  }
  return { days, rows: [...rows.values()].sort((a, b) => b.ms - a.ms || b.n - a.n).slice(0, 40).map((r) => ({ ...r, projects: [...r.projects].map(([id, name]) => ({ id, name })).slice(0, 4) })) };
}
function demoGate() {
  const H = 3600_000, day = new Date(); day.setHours(0, 0, 0, 0);
  return [['wait', 'git push', 1, 'loja', 14], ['wait', 'git push', 1, 'loja', 3], ['wait', 'git push', 1, 'jogo', 41], ['wait', 'npm install', 1, 'loja', 6], ['wait', 'npm install', 1, 'dados', 2], ['wait', 'Perguntas com opções', 0, 'tese', 22], ['wait', 'Aprovar um plano', 0, 'jogo', 9], ['refused', 'git reset', 1, 'loja', 1], ['refused', 'Mudar ficheiros', 0, 'tese', null], ['barred', 'rm -rf', 1, 'dados', null]]
    .map(([kind, what, cmd, id, min], i) => ({ id: 'demo' + i, kind, what, cmd: !!cmd, projectId: 'demo-' + id, ms: min === null ? null : min * 60_000, ts: day.getTime() - i * 13 * H }));
}

// choque: duas sessões a mexer no mesmo ficheiro ao mesmo tempo (uma pode apagar o trabalho da outra) → p.clash = nome do ficheiro
const CLASH_MS = 30 * 60_000;
function markClashes(projects) {
  const now = Date.now(), per = new Map();
  for (const s of lastScan.sessions || []) for (const t of s.touches) {
    if (now - t.ts > CLASH_MS) continue;
    if (!per.has(t.key)) per.set(t.key, { file: t.file, seen: new Set(), first: new Map() });
    const f = per.get(t.key);
    if (f.seen.has(t.id)) continue; // uma conversa retomada pode trazer cópias das mesmas linhas
    f.seen.add(t.id); f.first.set(s, Math.min(t.ts, f.first.get(s) ?? Infinity));
  }
  for (const f of per.values()) {
    // só conta se uma sessão ainda estava ativa depois de a outra começar (passar o trabalho de uma para a outra não é choque)
    const l = [...f.first], hit = l.filter(([a, x]) => l.some(([b, y]) => a !== b && Math.max(x, y) < Math.min(a.lastTs, b.lastTs)));
    for (const [s] of hit) { const p = projects.find((q) => q.id === 'cc-' + shortHash(s.cwd || s.folder)); if (p) p.clash ||= f.file; }
  }
}

// ritmo: minutos ativos por dia e hora (blocos de 10 min com alguma mensagem; sessões em paralelo contam uma vez)
const STATS_DAYS = 14;
function buildStats(projects) {
  const nDays = Math.min(STATS_DAYS, data.settings.activeDays);
  const days = []; const byKey = new Map();
  for (let i = nDays - 1; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const e = { ts: d.getTime(), hours: new Array(24).fill(0), minutes: 0, done: 0 };
    days.push(e); byKey.set(dayKey(e.ts), e);
  }
  const visible = new Map(projects.filter((p) => !p.hidden).map((p) => [p.id, p]));
  const weekStart = days[Math.max(0, nDays - 7)].ts;
  const all = new Set(); const perProject = new Map();
  if (data.settings.demo) demoSlots(days, projects, all, perProject);
  else {
    for (const s of lastScan.sessions || []) {
      const p = visible.get('cc-' + shortHash(s.cwd || s.folder)); if (!p) continue;
      if (!perProject.has(p.id)) perProject.set(p.id, new Set());
      for (const slot of s.slots) { all.add(slot); if (slot * SLOT_MS >= weekStart) perProject.get(p.id).add(slot); }
      for (const c of s.completions) { const d = byKey.get(dayKey(c.ts)); if (d) d.done++; }
    }
    for (const p of visible.values()) if (p.source === 'chat') for (const c of p.completions || []) { const d = byKey.get(dayKey(c.ts)); if (d) d.done++; }
  }
  for (const slot of all) {
    const ts = slot * SLOT_MS; const d = byKey.get(dayKey(ts)); if (!d) continue;
    d.hours[new Date(ts).getHours()] += SLOT_MS / 60_000; d.minutes += SLOT_MS / 60_000;
  }
  // dias seguidos com atividade; o dia de hoje ainda pode estar por começar
  let i = days.length - 1, streak = 0;
  if (!days[i].minutes) i--;
  while (i >= 0 && days[i].minutes) { streak++; i--; }
  return {
    days, streak, streakCapped: streak > 0 && i < 0,
    projects: [...perProject].map(([id, set]) => ({ id, name: visible.get(id).displayName, minutes: set.size * SLOT_MS / 60_000 }))
      .filter((p) => p.minutes).sort((a, b) => b.minutes - a.minutes).slice(0, 8),
  };
}
// Rever o dia: blocos de 10 min em que cada projeto teve atividade e as tarefas que acabou (hoje ou ontem)
function buildReplay(day) {
  const d = new Date(); d.setHours(0, 0, 0, 0); if (day === 'yesterday') d.setDate(d.getDate() - 1);
  const dayStart = d.getTime(), key = dayKey(dayStart), { projects, journal } = buildState();
  const visible = new Map(projects.filter((p) => !p.hidden && !p.short).map((p) => [p.id, p])), by = new Map();
  const of = (id) => { if (!by.has(id)) by.set(id, { slots: new Set(), done: [] }); return by.get(id); };
  const addDone = (id, list) => { for (const c of list || []) if (dayKey(c.ts) === key) of(id).done.push({ title: c.title, ts: c.ts }); };
  if (data.settings.demo) {
    const per = new Map(); demoSlots([{ ts: dayStart }], [...visible.values()], new Set(), per);
    for (const [id, set] of per) if (set.size) of(id).slots = set;
    for (const t of journal[day].tasks) if (visible.has(t.id) && t.ts <= Date.now()) addDone(t.id, [t]);
  } else {
    for (const s of lastScan.sessions || []) {
      const id = 'cc-' + shortHash(s.cwd || s.folder); if (!visible.has(id)) continue;
      for (const slot of s.slots) if (dayKey(slot * SLOT_MS) === key) of(id).slots.add(slot);
      addDone(id, s.completions);
    }
    for (const p of visible.values()) if (p.source === 'chat') addDone(p.id, p.completions);
  }
  // o bloco conta-se a partir da meia-noite; uma tarefa acabada também conta como atividade
  const rel = (ts) => Math.floor((ts - dayStart) / SLOT_MS);
  return { day, dayStart, projects: [...by].map(([id, e]) => ({
    id, name: visible.get(id).displayName, done: e.done,
    slots: [...new Set([...[...e.slots].map((s) => rel(s * SLOT_MS)), ...e.done.map((c) => rel(c.ts))])].filter((n) => n >= 0 && n < 144).sort((a, b) => a - b),
  })).filter((p) => p.slots.length) };
}
// demonstração: manhãs e tardes cheias, alguns serões, fins de semana calmos (sempre igual para o mesmo dia)
function demoSlots(days, projects, all, perProject) {
  const ps = projects.filter((p) => p.source === 'claude-code').slice(0, 6); const now = Date.now();
  for (const p of ps) perProject.set(p.id, new Set());
  days.forEach((d, di) => {
    const wd = new Date(d.ts).getDay(); const weekend = wd === 0 || wd === 6;
    for (let k = 0; k < 144; k++) {
      const h = k / 6; const r = parseInt(shortHash(`${d.ts}|${k}`).slice(0, 4), 16) / 65536;
      const chance = (h >= 9 && h < 13 ? .75 : h >= 14 && h < 19 ? .85 : h >= 21 && h < 24 ? .4 : 0) * (weekend ? .3 : 1);
      const slot = Math.floor((d.ts + k * SLOT_MS) / SLOT_MS);
      if (r >= chance || slot * SLOT_MS > now) continue;
      all.add(slot); if (di >= days.length - 7) perProject.get(ps[Math.floor(r * 97) % ps.length].id).add(slot);
    }
    d.done = weekend ? 1 : 2 + (di * 5) % 4;
  });
}

// o computador de um projeto: as ações da conversa mais recente; uma chamada sem resposta há muito tempo já não está a correr
const SCREEN_MAX = 14 * 86400_000;
const screensOf = (s) => s.screen.map((e) => (e.state === 'running' && Date.now() - s.lastTs > ATTENTION_MAX ? { ...e, state: '' } : e));

function buildState() {
  const meta = data.projectsMeta;
  const base = data.settings.demo ? demoProjects() : [...lastScan.projects, ...Object.values(data.chatProjects)];
  // o estado só leva o que está no ecrã agora; o resto pede-se em /api/ecra/:id
  const all = base.map(computeStatus).map(({ screens, ...p }) => ({
    ...p, screen: p.status === 'working' ? brief(current(screens || [])) : null, displayName: meta[p.id]?.displayName || p.name, hidden: !!meta[p.id]?.hidden,
    worker: data.workers[p.id] || null,
  }));
  const order = { working: 0, paused: 1, idle: 2, done: 3 };
  if (!data.settings.demo) markClashes(all);
  all.sort((a, b) => order[a.status] - order[b.status] || b.lastActivity - a.lastActivity);
  return {
    rev, now: Date.now(), settings: data.settings, today: todayStats(), journal: buildJournal(all), stats: buildStats(all), energy: buildEnergy(all), archive: archiveStats(all), guard: buildGuard(all), marathon: marathon(all), commits: recentCommits(all), merges: recentMerges(all), prs: openPrs(all),
    sync: { at: lastSyncAt, ok: data.settings.demo || lastScan.ok, root: lastScan.root, error: data.settings.demo || lastScan.ok ? '' : lastScan.error, inbox: lastInbox, demo: !!data.settings.demo },
    projects: all, options: { models: WORKER_MODELS, accessories: ACCESSORIES, decor: DECOR },
  };
}

async function sync() {
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const inbox = await processInbox();
      if (inbox.length) lastInbox = inbox;
      lastScan = await scanClaudeCode();
    } catch (e) { lastScan = { ok: false, root: claudeDir(), projects: [], sessions: [], error: e.message }; }
    lastSyncAt = Date.now();
    bump();
  })().finally(() => { syncing = null; });
  return syncing;
}

// Arquivo: todas as conversas guardadas no computador, com pesquisa no título, projeto e pedidos (todas as palavras).
// Só sai um excerto cortado de cada pedido.
const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ARCHIVE_MAX = 60;
let archive = null; // ler tudo demora: pedidos ao mesmo tempo esperam pela mesma leitura
const readArchive = () => (archive ||= readSessions(claudeDir(), 0).finally(() => { archive = null; }));
async function searchArchive(q) {
  const hidden = new Set(Object.entries(data.projectsMeta).filter(([, m]) => m.hidden).map(([id]) => id)), words = plain(q).split(/\s+/).filter(Boolean).slice(0, 8);
  const list = data.settings.demo ? demoArchive() : (await readArchive()).filter((s) => s.prompts.length).map((s) => {
    const cwd = s.cwd || s.folder, id = 'cc-' + shortHash(cwd);
    return { id: s.fileId, projectId: id, project: data.projectsMeta[id]?.displayName || baseName(cwd) || cwd, path: s.cwd, title: s.title || s.firstPrompt, start: s.firstTs, end: s.lastTs, prompts: s.prompts, files: s.files, mentions: s.mentions };
  });
  const found = [];
  for (const s of list.sort((a, b) => b.end - a.end)) {
    if (hidden.has(s.projectId)) continue;
    const head = plain(`${s.title} ${s.project}`), texts = s.prompts.map((p) => plain(p.text)), files = Object.entries(s.files || {}).sort((a, b) => b[1] - a[1]), names = files.map(([f]) => plain(f)), said = [...(s.mentions || [])], all = [head, ...texts, ...names, ...said].join(' ');
    if (!words.every((w) => all.includes(w))) continue;
    const known = [head, ...texts, ...names].join(' '); // o que falta aqui só apareceu num comando
    // o pedido com mais palavras da pesquisa, cortado à volta da primeira
    let hit = null, best = 0;
    texts.forEach((t, i) => { const n = words.filter((w) => t.includes(w)).length; if (n > best) { best = n; hit = i; } });
    const p = hit === null ? s.prompts[0] : s.prompts[hit], at = hit === null ? 0 : Math.max(0, texts[hit].indexOf(words.find((w) => texts[hit].includes(w))) - 50);
    found.push({ id: /^[\w-]+$/.test(s.id) ? s.id : '', projectId: s.projectId, project: s.project, path: s.path, title: clip(s.title, 90), start: s.start, end: s.end, count: s.prompts.length, mentioned: words.some((w) => !known.includes(w)), files: words.length ? files.filter((_, i) => words.some((w) => names[i].includes(w))).slice(0, 3).map(([file, edits]) => ({ file, edits })) : [], excerpt: { ts: p.ts, text: (at ? '…' : '') + clip(p.text.slice(at), 160) } });
  }
  return { total: list.length, found: found.length, items: found.slice(0, ARCHIVE_MAX) };
}
function demoArchive() {
  const FILES = { 'demo-loja': { 'Cart.tsx': 14, 'api.ts': 6 }, 'demo-jogo': { 'player.gd': 7 }, 'demo-tese': { 'intro.tex': 11 }, 'demo-dados': { 'graficos.py': 5 } };
  const mk = (project, title, days, ...prompts) => { const end = Date.now() - days * 86400_000; return { id: '', projectId: 'demo-' + project[1], project: project[0], path: '', files: FILES['demo-' + project[1]], title, start: end - 5400_000, end, prompts: prompts.map((text, i) => ({ ts: end - 5000_000 + i * 900_000, text })) }; };
  const loja = ['loja-online', 'loja'], jogo = ['jogo-plataformas', 'jogo'], tese = ['relatorio-final', 'tese'], dados = ['analise-dados', 'dados'];
  return [
    mk(loja, 'Carrinho de compras', 0, 'Faz o carrinho guardar os produtos quando se fecha a página', 'O total não está a contar o IVA'), mk(jogo, 'Física do salto', 1, 'O salto parece pesado, dá-lhe mais tempo no ar'),
    mk(dados, 'Limpeza dos dados', 2, 'Há datas em dois formatos, junta tudo num só', 'Mostra-me quantas linhas se perderam'), mk(tese, 'Introdução do relatório', 4, 'Escreve a introdução com base nestas notas'),
    mk(loja, 'Página de produto', 6, 'As imagens do produto demoram a carregar'), mk(jogo, 'Inimigos do nível 2', 9, 'Quero um inimigo que só ande quando não estou a olhar'), mk(tese, 'Bibliografia', 12, 'Põe as referências no formato APA'),
  ];
}

// Resumo técnico para perceber o formato das sessões (sem o conteúdo das conversas)
async function diagnostics() {
  const root = claudeDir();
  const exists = async (p) => !!(await fsp.stat(p).catch(() => null));
  const count = async (p) => (await fsp.readdir(p).catch(() => [])).length;
  const out = {
    root, versao: 2, pastas: {
      projects: await exists(path.join(root, 'projects')), tasks: await exists(path.join(root, 'tasks')), todos: await exists(path.join(root, 'todos')),
      nTasks: await count(path.join(root, 'tasks')), nTodos: await count(path.join(root, 'todos')),
    }, projetos: [],
  };
  const byCwd = new Map();
  for (const s of lastScan.sessions || []) {
    const k = baseName(s.cwd || s.folder);
    const e = byCwd.get(k) || { projeto: k, sessoes: 0, comTarefas: 0, tiposDeLinha: {}, ferramentas: {}, camposDeResultado: {} };
    e.sessoes++; if (s.tasks && s.tasks.length) e.comTarefas++;
    for (const [a, b] of Object.entries(s.diag.types)) e.tiposDeLinha[a] = (e.tiposDeLinha[a] || 0) + b;
    for (const [a, b] of Object.entries(s.diag.tools)) e.ferramentas[a.startsWith('mcp__') ? 'mcp__*' : a] = (e.ferramentas[a.startsWith('mcp__') ? 'mcp__*' : a] || 0) + b;
    for (const [a, b] of Object.entries(s.diag.resultKeys)) e.camposDeResultado[a] = (e.camposDeResultado[a] || 0) + b;
    byCwd.set(k, e);
  }
  out.projetos = [...byCwd.values()];
  return out;
}

const clients = new Set();
function bump(force) { try { publish(force); } catch (e) { console.error(`  Não consegui preparar o estado: ${e.message}`); } } // corre em temporizadores: um erro aqui não pode fechar o servidor
// uma página parada que não lê acumulava estados em memória sem fim
function push(text) { for (const res of clients) if (res.writableLength > 8_000_000) { clients.delete(res); res.destroy(); } else res.write(text); }
function publish(force) {
  const st = buildState();
  const h = shortHash(JSON.stringify({ p: st.projects.map((p) => [p.id, p.status, p.lastActivity, p.tasks, p.worker, p.displayName, p.hidden, p.attention, p.subagents, p.zone, p.seat, p.deadline, p.lastError, p.clash, p.asking, p.questions, p.memory?.pct, p.checks, p.agents, p.resumed, p.activity, p.short, p.keep, p.archived, p.commands, p.stale, p.importedAt, p.stuck, p.attentionSince, p.confessions, p.note, p.background, p.branchMoved, p.screen && [p.screen.id, p.screen.state]]), o: st.prs.map((x) => x.id), q: st.guard, r: st.stats, n: st.energy, a: st.archive, m: st.marathon, g: [...st.commits, ...st.merges].map((c) => c.id), t: st.today, j: st.journal, s: st.settings, e: st.sync.error }));
  if (h !== lastHash || force) { lastHash = h; rev++; }
  const payload = `event: state\ndata: ${JSON.stringify({ ...st, rev })}\n\n`;
  push(payload);
}

// --------------------------------------------------------------- HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webm': 'video/webm',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.spz': 'application/octet-stream',
  '.ply': 'application/octet-stream', '.splat': 'application/octet-stream', '.ksplat': 'application/octet-stream', '.ico': 'image/x-icon',
};

function send(res, code, body, type = 'application/json') {
  const out = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body); // antes do cabeçalho: se falhar, ainda se pode responder com o erro
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(out);
}
function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('Pedido demasiado grande')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
}

// Nomes por que o escritório responde: os deste computador e, com HOST definido, esse nome ou (se for “todas as redes”) um endereço IP.
// Nunca um domínio qualquer: um site podia apontar o seu para aqui e ler as conversas.
const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/i, ANY = /^(0\.0\.0\.0|::)$/, IP = /^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.]+\])$/i;
function knownHost(header) {
  const name = String(header || '').replace(/:\d+$/, '').toLowerCase();
  return LOOPBACK.test(name) || (ANY.test(HOST) ? IP.test(name) : name === HOST.toLowerCase() || name === `[${HOST.toLowerCase()}]`);
}
// A página só corre os seus ficheiros e só fala com este servidor: se algum texto conseguisse passar por HTML, não corria nem mandava nada para fora.
// O importmap é o único script escrito no HTML, por isso vai pela impressão digital. wasm e blob: modelos 3D e cena 3DGS.
function pagePolicy(html) {
  const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html.replace(/\r\n/g, '\n'))?.[1] || '';
  return `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' 'sha256-${crypto.createHash('sha256').update(map).digest('base64')}'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self' blob: data:; worker-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'`;
}

// Entrar a partir de outro aparelho da rede (só com HOST definido): pede o código que aparece na janela do servidor.
// Este computador entra sempre sem código. O cookie leva um resumo do código, por isso mudar o código termina as sessões.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', COOKIE = 'escritorio';
const OPEN_FILES = /^\/(?:entrar\.html|css\/entrar\.css|fonts\/[\w-]+\.woff2)$/;
const TRIES = 10, REST = 60_000; let wrong = 0, blockedUntil = 0;
const digest = (s) => crypto.createHash('sha256').update('escritorio:' + s).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
function accessKey() {
  if (!/^[A-Z2-9]{12}$/.test(data.accessKey)) { data.accessKey = Array.from({ length: 12 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); saveData(); }
  return data.accessKey;
}
const fromHere = (req) => /^(?:::ffff:)?127\.0\.0\.1$|^::1$/.test(req.socket.remoteAddress || '');
const signedIn = (req) => { const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`).exec(req.headers.cookie || ''); return !!m && same(m[1], digest(accessKey())); };
async function entryPage(res, code, notice) {
  const html = (await fsp.readFile(path.join(PUBLIC, 'entrar.html'), 'utf8')).replace('<!--aviso-->', notice);
  res.setHeader('Content-Security-Policy', ENTRY_POLICY); res.setHeader('Referrer-Policy', 'same-origin'); // sem isto, o browser manda “Origin: null” no formulário
  return send(res, code, html, MIME['.html']);
}
const ENTRY_POLICY = "default-src 'none'; style-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
function readText(req, limit) {
  return new Promise((resolve, reject) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > limit) { reject(new Error('Pedido demasiado grande')); req.destroy(); } }).on('end', () => resolve(s)).on('error', reject); });
}
async function enter(req, res) {
  if (Date.now() < blockedUntil) return entryPage(res, 429, 'Demasiadas tentativas. Espera um minuto e volta a tentar.');
  const typed = (new URLSearchParams(await readText(req, 1000)).get('codigo') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!same(typed, accessKey())) {
    if (++wrong >= TRIES) { wrong = 0; blockedUntil = Date.now() + REST; }
    return entryPage(res, 401, 'O código não está certo. Confirma-o na janela do servidor.');
  }
  wrong = 0;
  res.writeHead(303, { Location: '/', 'Cache-Control': 'no-store', 'Set-Cookie': `${COOKIE}=${digest(accessKey())}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${90 * 86400}` });
  res.end();
}

const server = http.createServer(async (req, res) => {
  // nenhum outro site pode mostrar esta página numa moldura (cliques enganados) nem carregar os seus ficheiros
  for (const [k, v] of [['X-Content-Type-Options', 'nosniff'], ['X-Frame-Options', 'DENY'], ['Referrer-Policy', 'no-referrer'], ['Cross-Origin-Resource-Policy', 'same-origin']]) res.setHeader(k, v);
  let url; try { url = new URL(req.url, 'http://localhost'); } catch { return send(res, 400, { error: 'Endereço inválido' }); } // ex.: "//"
  const p = url.pathname;
  // Só aceita pedidos deste computador e da própria página (evita que outros sites mexam nos dados).
  // O Host tem de ser local, senão um site podia apontar o seu domínio para 127.0.0.1 e ler as conversas.
  if (!knownHost(req.headers.host)) return send(res, 403, { error: 'Endereço não permitido' });
  if (req.method !== 'GET' && req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)
    return send(res, 403, { error: 'Origem não permitida' });
  // um site não consegue ler a resposta de um GET, mas podia pedir pesquisas pesadas sem parar
  if (p.startsWith('/api/') && /^(?:cross|same)-site$/.test(req.headers['sec-fetch-site'] || '')) return send(res, 403, { error: 'Origem não permitida' });
  try {
    if (!LOOPBACK.test(HOST) && !fromHere(req)) {
      if (p === '/entrar' && req.method === 'POST') return await enter(req, res);
      if (!signedIn(req)) {
        if (p === '/' || p === '/index.html' || p === '/entrar.html') return await entryPage(res, 401, '');
        if (req.method !== 'GET' || !OPEN_FILES.test(p)) return send(res, 401, { error: 'Falta entrar com o código' });
      }
    }
    if (p === '/api/state' && req.method === 'GET') return send(res, 200, { ...buildState(), rev });
    if (p === '/api/conversas' && req.method === 'GET') return send(res, 200, await searchArchive((url.searchParams.get('q') || '').slice(0, 200)));
    if (p === '/api/replay' && req.method === 'GET') return send(res, 200, buildReplay(url.searchParams.get('day') === 'yesterday' ? 'yesterday' : 'today'));
    if (p === '/api/diagnostico' && req.method === 'GET') return send(res, 200, await diagnostics());
    if (p === '/api/events' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(`event: state\ndata: ${JSON.stringify({ ...buildState(), rev })}\n\n`);
      clients.add(res); req.on('close', () => clients.delete(res));
      return;
    }
    if (p === '/api/sync' && req.method === 'POST') { await sync(); return send(res, 200, { ...buildState(), rev }); }
    if (p === '/api/import' && req.method === 'POST') {
      const ids = importAll(await readBody(req));
      bump(); return send(res, 200, { ok: true, ids });
    }
    let m;
    if ((m = /^\/api\/ecra\/([\w-]+)$/.exec(p)) && req.method === 'GET') {
      const pr = (data.settings.demo ? demoProjects() : lastScan.projects).find((x) => x.id === m[1]);
      return pr ? send(res, 200, { entries: pr.screens || [], now: current(pr.screens || [])?.id || '' }) : send(res, 404, { error: 'Este projeto não tem computador' });
    }
    if ((m = /^\/api\/workers\/((?:cc|chat|demo)-[\w-]+)$/.exec(p)) && req.method === 'PUT') {
      const body = await readBody(req);
      if (body.reset) delete data.workers[m[1]];
      else data.workers[m[1]] = { ...(data.workers[m[1]] || {}), ...sanitizeWorker(body) };
      saveData(); bump(); return send(res, 200, { ok: true, worker: data.workers[m[1]] || null });
    }
    if (p === '/api/seats' && req.method === 'PUT') {
      // { seats: [{ id, zone, seat }] } — usado ao arrastar trabalhadores
      const body = await readBody(req);
      for (const s of (Array.isArray(body.seats) ? body.seats : []).slice(0, 200)) {
        if (!/^(?:cc|chat|demo)-[\w-]+$/.test(s?.id || '')) continue;
        const cur = data.projectsMeta[s.id] || {};
        if (typeof s.zone === 'string') cur.zone = clip(s.zone, 40);
        if (Number.isInteger(s.seat) && s.seat >= 0 && s.seat < 500) cur.seat = s.seat;
        data.projectsMeta[s.id] = cur;
      }
      saveData(); bump(); return send(res, 200, { ok: true });
    }
    if ((m = /^\/api\/projects\/((?:cc|chat|demo)-[\w-]+)$/.exec(p))) {
      const id = m[1];
      if (req.method === 'PUT') {
        const body = await readBody(req);
        const cur = data.projectsMeta[id] || {};
        if ('hidden' in body) { cur.hidden = !!body.hidden; if (!cur.hidden) cur.keep = true; }
        if ('keep' in body) cur.keep = !!body.keep;
        if ('displayName' in body) cur.displayName = clip(body.displayName, 80);
        if ('zone' in body) { cur.zone = clip(body.zone, 40); delete cur.seat; }
        if ('deadline' in body) cur.deadline = typeof body.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.deadline) ? body.deadline : '';
        if (typeof body.note === 'string') cur.note = body.note.trim().slice(0, 500);
        data.projectsMeta[id] = cur;
        if (data.chatProjects[id] && Array.isArray(body.tasks)) {
          const before = new Map(data.chatProjects[id].tasks.map((t) => [t.id, t.status]));
          data.chatProjects[id].tasks = normalizeChatProject({ name: 'x', tasks: body.tasks }).tasks;
          const newly = data.chatProjects[id].tasks.filter((t) => t.status === 'completed' && before.get(t.id) !== 'completed');
          data.chatProjects[id].completions = [...newly.map((t) => ({ title: t.title, ts: Date.now() })), ...(data.chatProjects[id].completions || [])].slice(0, 5);
          data.chatProjects[id].lastActivity = Date.now();
        }
        saveData(); bump(); return send(res, 200, { ok: true });
      }
      if (req.method === 'DELETE') {
        if (data.chatProjects[id]) delete data.chatProjects[id];
        else data.projectsMeta[id] = { ...(data.projectsMeta[id] || {}), hidden: true };
        delete data.workers[id];
        saveData(); bump(); return send(res, 200, { ok: true });
      }
    }
    if (p === '/api/settings' && req.method === 'PUT') {
      const b = await readBody(req); const s = data.settings;
      if (typeof b.claudeDir === 'string' && b.claudeDir.trim() && !isLocal(b.claudeDir.trim())) throw new Error('A pasta do Claude Code tem de ser um caminho completo neste computador');
      const scene = typeof b.sceneFile === 'string' ? b.sceneFile.trim().replace(/\\/g, '/').replace(/^\/+/, '') : '';
      if (scene && !/^scenes\/[\p{L}\w ()-][\p{L}\w .()-]{0,180}\.(?:spz|ply|splat|ksplat)$/iu.test(scene)) throw new Error('A cena tem de ser um ficheiro .spz, .ply, .splat ou .ksplat em scenes/');
      if (Number.isFinite(b.activeDays)) s.activeDays = Math.max(1, Math.min(365, Math.round(b.activeDays)));
      if (Number.isFinite(b.syncIntervalSec)) s.syncIntervalSec = Math.max(5, Math.min(3600, Math.round(b.syncIntervalSec)));
      if (typeof b.claudeDir === 'string') s.claudeDir = b.claudeDir.trim().slice(0, 500);
      if (typeof b.sceneFile === 'string') s.sceneFile = scene;
      for (const k of ['showLabels', 'hideLowPoly', 'sceneFlip', 'demo', 'dayNight', 'pet', 'world', 'breaks']) if (typeof b[k] === 'boolean') s[k] = b[k];
      if (SEASONS.includes(b.season)) s.season = b.season;
      if (Number.isFinite(b.staleDays)) s.staleDays = Math.max(0, Math.min(365, Math.round(b.staleDays)));
      if (Number.isFinite(b.stuckMin)) s.stuckMin = Math.max(0, Math.min(120, Math.round(b.stuckMin)));
      if (Number.isFinite(b.archiveDays)) s.archiveDays = Math.max(0, Math.min(365, Math.round(b.archiveDays)));
      if (Number.isFinite(b.minMinutes)) s.minMinutes = Math.max(0, Math.min(600, Math.round(b.minMinutes)));
      if (Number.isFinite(b.sceneScale)) s.sceneScale = Math.max(0.01, Math.min(100, b.sceneScale));
      if (Number.isFinite(b.sceneRotY)) s.sceneRotY = Math.max(-360, Math.min(360, b.sceneRotY));
      saveData(); restartTimer(); await syncing; await sync(); return send(res, 200, { ...buildState(), rev });
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'Não encontrado' });

    // ficheiros estáticos
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método não permitido', 'text/plain');
    const rel = decodeURIComponent(p === '/' ? '/index.html' : p);
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Proibido', 'text/plain');
    const st = await fsp.stat(file).catch(() => null);
    if (!st || !st.isFile()) return send(res, 404, 'Não encontrado', 'text/plain');
    if (/\.html$/i.test(file)) res.setHeader('Content-Security-Policy', pagePolicy(await fsp.readFile(file, 'utf8')));
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    pipeline(fs.createReadStream(file), res, () => {}); // se a leitura falhar ou o browser desistir, fecha só este pedido
  } catch (e) {
    if (res.headersSent) return res.destroy();
    send(res, 400, { error: e.message });
  }
});

let timer = null;
function restartTimer() { clearInterval(timer); timer = setInterval(sync, data.settings.syncIntervalSec * 1000); }

// a pasta inbox também é vigiada para importar logo que um ficheiro aparece
function watchInbox() {
  try {
    fs.mkdirSync(INBOX, { recursive: true });
    let t = null;
    fs.watch(INBOX, (ev, f) => { if (f && f.endsWith('.json')) { clearTimeout(t); t = setTimeout(sync, 400); } }).on('error', () => {}); // a pasta foi apagada: fica o intervalo
  } catch { /* fs.watch não disponível: fica o intervalo */ }
}
// sessões ativas: vigia a pasta do Claude Code para reagir em segundos (pedidos de autorização, tarefas)
function watchClaude() {
  try {
    let t = null;
    const soon = (ext) => (ev, f) => { if (f && String(f).endsWith(ext)) { clearTimeout(t); t = setTimeout(sync, 1500); } };
    fs.watch(path.join(claudeDir(), 'projects'), { recursive: true }, soon('.jsonl')).on('error', () => {});
    fs.watch(path.join(claudeDir(), 'sessions'), soon('.json')).on('error', () => {}); // estado das sessões abertas
  } catch { /* sem suporte para recursive: fica o intervalo */ }
}
// mantém o estado "ao vivo" correto mesmo sem novas sincronizações
setInterval(() => bump(), 15_000);
// keep-alive para o SSE
setInterval(() => { push(': ping\n\n'); }, 25_000);

loadData();
server.listen(PORT, HOST, async () => {
  console.log(`\n  Escritório Claude a correr em  http://localhost:${PORT}\n`);
  if (!LOOPBACK.test(HOST)) {
    const at = ANY.test(HOST) ? Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal).map((n) => n.address) : [HOST];
    console.log(`  Noutro aparelho da tua rede:  ${at.map((a) => `http://${a}:${PORT}`).join('  ou  ')}`);
    console.log(`  Código para entrar:           ${accessKey().match(/.{4}/g).join('-')}`);
    console.log('  Usa isto só numa rede de confiança: a ligação não é cifrada.\n');
  }
  console.log(`  A ler sessões do Claude Code em ${claudeDir()}`);
  console.log(`  Pasta para projetos de chats: ${INBOX}\n`);
  await sync();
  const s = buildState();
  console.log(`  ${s.projects.length} projeto(s) encontrados${s.sync.error ? ' — ' + s.sync.error : ''}`);
  restartTimer(); watchInbox(); watchClaude();
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`A porta ${PORT} está ocupada. Corre com outra porta: PORT=4322 node server.js`);
  else console.error(e);
  process.exit(1);
});
