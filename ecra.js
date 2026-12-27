// O que está no computador de cada trabalhador: as últimas ações de uma sessão com o conteúdo verdadeiro
// (linhas mudadas, comando e resposta, ficheiro lido, pesquisa, o que o Claude escreveu).
// Tudo passa por `mask` antes de sair daqui: senhas, chaves e a pasta pessoal nunca chegam ao browser.
const os = require('os');
const path = require('path');

const MAX = 12, LINES = 60, WIDE = 220; // ações guardadas por sessão, linhas por ação e letras por linha
const PRIVATE_FILE = /(?:^|[\\/\s"'=<>:(])(?:\.env(?!\.(?:example|sample|template)(?![\w.-]))[\w.*-]*|(?!process\.env)[\w*-]+\.env|\.en\*|[._]netrc|\.npmrc|\.yarnrc\.yml|\.pypirc|\.pgpass|\.my\.cnf|\.git-credentials|\.htpasswd|\.dev\.vars|\.vault-token|\.(?:bash|zsh)_history|ConsoleHost_history\.txt|\.(?:ssh|aws|kube|docker|gnupg)[\\/][\w.-]+|id_(?:rsa|dsa|ecdsa|ed25519)(?!\.pub)[\w.-]*|\.?credentials(?:\.\w+)?|kubeconfig|(?:passwords?|senhas)\.\w+|client_secret[\w.-]*\.json|service-?account[\w.-]*\.json|[\w.-]*firebase-adminsdk[\w.-]*\.json|(?:local\.)?settings\.local\.json|local\.settings\.json|appsettings[\w.]*\.json|wp-config\.php|[\w.-]*secrets?\.(?:json|ya?ml|toml|txt|env|py|ps1|sh)|[\w.*-]+\.(?:pem|key|p12|pfx|kdbx|jks|keystore|ppk|tfvars|tfstate))(?=$|[\s"';|&)<>:,}])/i;
const HIDDEN = '•••';
const Q = String.raw`(?:\\+"[^"\\\n]{4,}|"(?:[^"\\\n]|\\.){4,}"|'(?:[^'\\\n]|\\.){4,}'|` + '`[^`\\n]{4,}`)'; // valor entre aspas (também dentro de JSON em texto)
const NOT_VALUE = String.raw`(?!(?:string|str|number|boolean|bool|any|unknown|undefined|null|none|true|false|required|optional)\b|(?:process\.env|import\.meta|os\.environ|req|request|this|self|props|body|user|config|settings|options)\b[.[?])`;
const WORDS = String.raw`(?:api[-_]?key|access[-_]?key|account[-_]?key|private[-_]?key|secret(?:[-_]?key)?(?:_base)?|token|passw(?:or)?d|passphrase|pwd|senha|palavra[- ]passe|(?:\b|_)pass)`;
const UPPER = String.raw`\b[A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASS(?:WORD|WD)?|PWD|AUTH|CREDENTIALS?)`;
const PASS = String.raw`(?:password|passwd|passphrase|pwd|senha|palavra[- ]passe)`;
// fim de linha que é código (tipo, chamada, variável) e não uma senha escrita sem aspas
const CODE = String.raw`(?!["'\x60•]|\w+\??\s*[,;]\s*$|[\w.$]+\([^\n]*\)[,;]?\s*$|[\w.$]+(?:\[[^\n]*\])?[,;]\s*$|[A-Z]\w*[<\[])`;
const SECRETS = [
  // YAML e notas: a linha inteira, porque a senha pode ter espaços e símbolos; e os blocos “password: |”
  [new RegExp(String.raw`^([ \t+-]*["']?[\w.-]{0,60}${PASS}["']?[ \t]*:[ \t]*[|>][-+\d]?[ \t]*\n)(?:[ \t+-]+[^\n]*(?:\n|$))+`, 'gim'), `$1  ${HIDDEN}\n`],
  [new RegExp(String.raw`^([ \t+*>-]*["']?[\w.-]{0,60}${PASS}["']?[ \t]*:[ \t]+)${NOT_VALUE}${CODE}(?![|>][-+\d]?[ \t]*$)[^\s{\[][^\n]*`, 'gim'), `$1${HIDDEN}`],
  [/(\bpin\s*[:=]\s*["']?)\d{4,8}\b/gi, `$1${HIDDEN}`],
  [/(:\/\/[^\s:/@"'<>]{1,100}:)(?!\d+[/?#])[^\s@"'<>]{1,200}@/g, `$1${HIDDEN}@`],
  [/(["'\s][\w.-]{1,40}:)[^\s"'|]{1,200}(?=["']?\s{0,5}\|\s{0,5}(?:sudo\s+)?chpasswd)/g, `$1${HIDDEN}`],
  [/(\bnet1?\s+user\s+(?:"[^"\n]*"|[^\s/]\S*)[ \t]+)(?!\/)(?:"[^"\n]*"|\S+)/gi, `$1${HIDDEN}`],
  [/(\bopenssl\b[^\n|;&]{0,200}?\s-k\s+)\S+/g, `$1${HIDDEN}`],
  // chave partida em duas linhas pelo terminal
  [/\b(?:gh[pousr]_|github_pat_|glpat-|xox[abeprs]-|AKIA|AIza|sk-ant-|sk-proj-)[\w-]{4,}\n[\w-]{6,}/g, HIDDEN],
  // miolo de uma chave sem o princípio nem o fim
  [/(?:^[ +-]?(?=[^\n]{0,63}[G-Z])(?=[^\n]{0,63}[g-z])[A-Za-z0-9+/]{64}\n){3,}/gm, HIDDEN + '\n'],
  [/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*-----|$)/g, HIDDEN],
  [/(\bPrivate-Lines: \d+\n)[\s\S]*?(?=\nPrivate-MAC|$)/g, `$1${HIDDEN}`],
  [/\bsk-(?=[A-Za-z]*\d)\w{12,}|\b(?:sk|pk|rk)[-_](?=[\w-]*\d)[\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bgl(?:pat|dt|rt|ptt|cbt|soat|ft|agent)-[\w-]{16,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bxox[abeprs]-[\w-]{10,}|\bxapp-[\w-]{10,}|\bAIza[\w-]{30,}|\bya29\.[\w.-]{20,}|\bGOCSPX-[\w-]{16,}|\bnpm_\w{30,}|\bhf_\w{20,}|\bwhsec_\w{16,}|\bSG\.[\w-]{16,}\.[\w-]{16,}|\b\d{8,10}:AA[\w-]{30,}|\bdo[opr]_v1_\w{20,}|\bpypi-[\w-]{30,}|\bvc[pkira]_\w{20,}|\bsbp_\w{20,}|\bshp(?:at|ca|pa|ss)_\w{16,}|\bAGE-SECRET-KEY-1\w+|\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, HIDDEN],
  [/(\bhooks\.slack\.com\/(?:services|workflows)\/|\bdiscord(?:app)?\.com\/api\/webhooks\/\d+\/)[\w/-]+/g, `$1${HIDDEN}`],
  [/\b(Bearer|Basic)\s+(?=[\w.~+/-]*[\d=])[\w.~+/=-]{8,}/gi, `$1 ${HIDDEN}`],
  [/((?<![\w+.-])[a-z][\w+.-]{0,30}:\/\/[^\s:/@]*:)[^\s/]+@/gi, `$1${HIDDEN}@`],
  [/(:\/\/)[\w-]{16,}@/g, `$1${HIDDEN}@`],
  [new RegExp(String.raw`(${WORDS}(?:\\*["'])?\]?\s*(?::\s*\w+(?:\s*\|\s*\w+)*\s*=|=>|[:=])\s*)${NOT_VALUE}(?:${Q}|[^\s"'` + '`' + String.raw`,;(){}[\]\\]{4,}(?![\w.]*\())`, 'gi'), `$1${HIDDEN}`],
  [new RegExp(String.raw`(${UPPER}["']?\]?\s*[:=]\s*)${NOT_VALUE}(?:${Q}|[^\s"'` + '`' + String.raw`,;(){}[\]\\]{4,}(?![\w.]*\())`, 'g'), `$1${HIDDEN}`],
  [new RegExp(String.raw`(\b(?:[A-Z0-9]+_)*(?:TOKEN|SECRET|PASSWORD|SECRET_KEY)_[A-Z0-9_]+\s*=\s*)(?!\d+\b)${NOT_VALUE}(?:${Q}|[^\s"'` + '`' + String.raw`,;(){}[\]\\]{4,}(?![\w.]*\())`, 'g'), `$1${HIDDEN}`],
  [new RegExp(String.raw`(${UPPER}["']?\)?\s*(?:,|\|\||\?\?)\s*)${Q}`, 'g'), `$1${HIDDEN}`], // valor por omissão, SetEnvironmentVariable
  [/((?:password|senha|palavra-passe|token)\s+(?:é|is)\s+)(?=\S*\d)\S{6,}/gi, `$1${HIDDEN}`],
  [/(\blogin\s+\S+\s+password\s+)\S+/gi, `$1${HIDDEN}`],
  [/(<(?:\w+:)?(?:password|passwd|secret|token|api-?key)>)[^<\n]+/gi, `$1${HIDDEN}`],
  [/(\b(?:key|name)["']?\s*[:=]\s*["'][^"'\n]{0,60}(?:key|token|secret|password)["']\s*,?\s*["']?value["']?\s*[:=]\s*["'])[^"'\n]+/gi, `$1${HIDDEN}`],
  [/(\bauthorization["']?\s*[:=]\s*["']?(?:\w+\s+)?)[^\s"'`]{8,}/gi, `$1${HIDDEN}`],
  [/(\b(?:set-)?cookie["']?\s*:\s*["']?)[^\n"'`]{4,}/gi, `$1${HIDDEN}`],
  [/(\bx-[\w-]{0,40}(?:key|token|secret)["']?\s*:\s*["']?)[^\s"'`]{4,}/gi, `$1${HIDDEN}`],
  [/(\b_auth(?:Token)?\s*=\s*)\S+/g, `$1${HIDDEN}`],
  [/([?&](?:key|code|sig|signature|auth)=)[^\s&"'#<>]{6,}|((?:token|key|secret|password|sig)%3D)[^\s&%"']{4,}/gi, (_, a, b) => (a || b) + HIDDEN],
  [/(\s(?:-u[ =]?|--user[ =])["'][^\s:"']+:)[^"'\n]+|(\s(?:-u[ =]?|--user[ =])[^\s:"']+:)[^\s"']+/g, (_, a, b) => (a || b) + HIDDEN],
  [/(\scurl\b[^\n|;&]{0,300}?\s(?:-b|--cookie)[ =]["']?[^\s"'=]+=|^curl\b[^\n|;&]{0,300}?\s(?:-b|--cookie)[ =]["']?[^\s"'=]+=)[^\n"']+/gm, `$1${HIDDEN}`],
  [/((?<![\w-])--?(?:[a-z]+-){0,3}(?:api-?key|access-?key|(?:access|auth)?token|password|passwd|passphrase|pass|secret)(?:\s+|=))(?:"[^"\n]*"|'[^'\n]*'|[^\s-]\S*)/gi, `$1${HIDDEN}`],
  [/(\bpass:)(?=\S*\d)\S{4,}/g, `$1${HIDDEN}`],
  [/(\b(?:setx|set\s+-\w+)\s+["']?\w*(?:KEY|TOKEN|SECRET|PASS\w*|PWD)\w*["']?\s+)(?:"[^"\n]*"|'[^'\n]*'|\S+)/gi, `$1${HIDDEN}`],
  [/(\bConvertTo-SecureString\s+(?:-String\s+)?)(?:"[^"\n]*"|'[^'\n]*'|[^\s$()-][^\s)]*)/gi, `$1${HIDDEN}`],
  [/(\bsshpass\s+-p\s*|\b(?:mysql|mariadb)(?:dump|admin)?\b[^\n|;&]{0,200}?\s-p(?=\S)|\b(?:docker|podman|helm|az)\b[^\n|;&]{0,80}?\blogin\b[^\n|;&]{0,200}?\s-p[ =]?|\bredis-cli\b[^\n|;&]{0,200}?\s-a\s+)(?:"[^"\n]*"|'[^'\n]*'|\S+)/g, `$1${HIDDEN}`],
];
const ORPHAN = /(?:^[ \t]*[A-Za-z0-9+/=]{16,}[ \t]*\r?\n)+[ \t]*-----END [^-\n]*PRIVATE KEY-----/gm; // fim de uma chave cujo início ficou de fora
const home = os.homedir(), HOME = new RegExp([home, home.replace(/\\/g, '/'), home.replace(/\\/g, '\\\\'), home.replace(/^([A-Za-z]):/, (_, d) => '/' + d.toLowerCase()).replace(/\\/g, '/')]
  .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
const ANSI = /\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)?)|[\x00-\x08\x0b\x0c\x0e-\x1f]/g;

// sem nada que a identifique, uma chave ainda se reconhece por ser comprida e baralhar maiúsculas, minúsculas e números
function random(w) {
  let digits = 0, turns = 0, last = '', kinds = new Set();
  for (const c of w) { const k = c >= '0' && c <= '9' ? 'd' : c >= 'a' && c <= 'z' ? 'a' : c >= 'A' && c <= 'Z' ? 'A' : ''; if (!k) continue; if (k === 'd') digits++; if (last && k !== last) turns++; last = k; kinds.add(k); }
  return kinds.size === 3 && digits >= 3 && w.split('-').length < 2 + w.length / 12 && turns > w.length * .3;
}
function mask(text) {
  let t = String(text ?? '');
  for (const [re, to] of SECRETS) t = t.replace(re, to);
  t = t.replace(/[\w-]{28,}/g, (w) => (random(w) ? HIDDEN : w));
  if (/-----END [^-\n]*PRIVATE KEY/.test(t)) t = t.replace(ORPHAN, HIDDEN);
  return t.replace(HOME, '~');
}
const whole = (s) => (s.length > 200_000 ? s.slice(0, Math.max(s.lastIndexOf('\n', 200_000), 0) || 199_000) : s); // corta numa mudança de linha, para não partir uma chave ao meio
const clean = (text) => mask(whole(String(text ?? '')).replace(ANSI, '')).replace(/\r\n?/g, '\n').replace(/\t/g, '  ');
const cut = (s) => (s.length > WIDE ? s.slice(0, WIDE) + '…' : s);
const split = (text) => { const l = clean(text).split('\n'); while (l.length && !l.at(-1).trim()) l.pop(); return l; };
// cada linha é [tipo, texto, número?]: ' ' igual, '+' nova, '-' tirada, '@' separador, '$' comando, 'o' resposta, 'e' erro, 't' texto
const head = (kind, text, from) => { const l = split(text); return [...l.slice(0, LINES).map((s, i) => (from ? [kind, cut(s), from + i] : [kind, cut(s)])), ...(l.length > LINES ? [['@', `mais ${l.length - LINES} linhas`]] : [])]; };
const tail = (kind, text) => { const l = split(text); return [...(l.length > LINES ? [['@', `${l.length - LINES} linhas antes`]] : []), ...l.slice(-LINES).map((s) => [kind, cut(s)])]; };

function shortPath(file, cwd) {
  if (!file) return '';
  const rel = cwd ? path.relative(cwd, file) : file;
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return mask(rel).replace(/\\/g, '/');
  const far = mask(file).replace(/\\/g, '/').split('/'); return far.length > 4 ? '…/' + far.slice(-3).join('/') : far.join('/'); // fora do projeto: só o fim
}

// blocos de alterações → linhas com o número verdadeiro no ficheiro
function patch(hunks) {
  const out = [];
  // mascara-se o bloco inteiro de cada vez: uma chave pode ocupar várias linhas
  for (const h of Array.isArray(hunks) ? hunks : []) {
    let a = h.oldStart || 1, b = h.newStart || 1; const rows = Array.isArray(h.lines) ? h.lines : [];
    if (out.length) out.push(['@', '']);
    const text = clean(rows.map((l) => String(l).slice(1).replace(/[\r\n]+/g, '')).join('\n')).split('\n'), whole = text.length === rows.length;
    rows.forEach((l, i) => {
      const k = '+-'.includes(l[0]) && l[0] ? l[0] : ' '; if (l[0] === '\\') return;
      out.push([k, cut(whole ? text[i] : HIDDEN), k === '-' ? a++ : (k === ' ' && a++, b++)]);
    });
    if (out.length > LINES * 4) break;
  }
  // começa perto da primeira linha mudada
  const first = Math.max(0, out.findIndex((l) => l[0] === '+' || l[0] === '-') - 3), part = out.slice(first, first + LINES);
  if (out.length > first + LINES) part.push(['@', 'e mais alterações']);
  return part;
}
const counts = (hunks) => { let add = 0, del = 0; for (const h of hunks || []) for (const l of h.lines || []) { if (l[0] === '+') add++; else if (l[0] === '-') del++; } return { add, del }; };

// texto que uma ferramenta de browser ou outra recebeu, em pares “campo: valor”
function plainInput(input) {
  // o que se escreve num campo pode ser uma senha, e o campo raramente o diz: esconde-se o que tem cara disso (sem espaços, com letras e números)
  const typed = (v) => (typeof v === 'string' && /^(?=.*\d)(?=.*[A-Za-z])[^\s/\\]{6,64}$/.test(v) && !/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(v) ? HIDDEN : v);
  const secretName = (o) => ['name', 'key', 'variable', 'field'].some((k) => typeof o[k] === 'string' && /pass|senha|secret|token|key\b|_key|pwd/i.test(o[k]));
  const field = (o, k, v) => (/pass|senha|secret|token|key$/i.test(k) || (k === 'value' && secretName(o)) ? HIDDEN : k === 'value' || (k === 'text' && (!o.action || o.action === 'type')) ? show(typed(v)) : show(v));
  const show = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
  if (Array.isArray(input.actions)) return input.actions.map((a) => { const x = a?.input || a || {}; return `${a?.name || a?.action || 'ação'} ${Object.entries(x).filter(([k]) => !/^(?:tabId|action_summary)$/.test(k)).map(([k, v]) => field(x, k, v)).join(' ')}`; }).join('\n');
  return Object.entries(input).filter(([k]) => k !== 'tabId').map(([k, v]) => `${k}: ${k === 'key' && !secretName(input) ? show(v) : k === 'name' || k === 'key' ? show(v) : field(input, k, v)}`).join('\n');
}
const nice = (name) => name.replace(/^mcp__(.+?)__/, (_, s) => (/^[0-9a-f-]{30,}$/.test(s) ? '' : s.replace(/_/g, ' ') + ': ')).replace(/_/g, ' ');

// uma ferramenta que começou
function begin(id, name, input, cwd, ts) {
  const file = input.file_path || input.notebook_path, e = { id, ts, kind: 'other', title: '', note: '', state: 'running', lines: [] };
  const hide = () => { e.hidden = true; e.lines = [['@', 'Conteúdo escondido: aqui costumam estar senhas ou chaves.']]; };
  switch (name) {
    case 'Edit': case 'MultiEdit': {
      e.kind = 'edit'; e.title = shortPath(file, cwd);
      const edits = Array.isArray(input.edits) ? input.edits : [input];
      if (PRIVATE_FILE.test(file || '')) hide(); else e.lines = edits.flatMap((x) => [...head('-', x?.old_string), ...head('+', x?.new_string)]).slice(0, LINES);
      break;
    }
    case 'Write': case 'NotebookEdit':
      e.kind = 'edit'; e.title = shortPath(file, cwd); if (PRIVATE_FILE.test(file || '')) hide(); else e.lines = head('+', input.content ?? input.new_source, name === 'Write' ? 1 : 0); break;
    case 'Read': e.kind = 'read'; e.title = shortPath(file, cwd); if (PRIVATE_FILE.test(file || '')) hide(); break;
    case 'Bash': case 'PowerShell': {
      const cmd = String(input.command || ''); e.kind = 'run'; e.note = cut(mask(input.description)); e.lines = head('$', cmd); e.title = e.lines[0]?.[1] || 'comando';
      e.hidden = PRIVATE_FILE.test(cmd) || /(?:^|[;&|\n(])[ \t]*(?:sudo[ \t]+|(?:ba|z)?sh[ \t]+-c[ \t]+["']|cmd[ \t]+\/c[ \t]+)?(?:printenv\b[^|;&\n]*|(?:env|set|export(?:[ \t]+-p)?|declare[ \t]+-x)[ \t]*(?=$|[|;&\n)"']))|\benv:(?!\w+\s*=)|\b(?:process\.env|os\.environ)\b(?!\s*[.[])|\bgh\s+auth\s+token\b|\bget-access-token\b|\bprint-access-token\b|\bdocker[ -]compose\s+config\b|\bkubectl\b[^\n|;&]{0,80}\bsecrets?\b|\becho\s+["']?\$\{?\w*(?:KEY|TOKEN|SECRET|PASS|PWD)/i.test(cmd);
      if (PRIVATE_FILE.test(cmd)) { e.title = (/^[\w.-]+(?=\s)/.exec(cmd.trim())?.[0] || 'comando') + ' …'; e.lines = [['$', e.title]]; }
      break;
    }
    case 'Grep': case 'Glob': case 'LS': e.kind = 'search'; e.title = cut(mask(input.pattern || input.path)); e.note = shortPath(input.path, cwd) || cut(mask(input.glob)); e.hidden = PRIVATE_FILE.test(String(input.path || '')) || PRIVATE_FILE.test(String(input.glob || '')); break;
    case 'WebSearch': case 'WebFetch': e.kind = 'web'; e.title = cut(mask(input.query || input.url)); e.note = cut(mask(input.prompt)); break;
    case 'Task': case 'Agent': e.kind = 'agent'; e.title = cut(mask(input.description)); e.lines = head('t', input.prompt); break;
    default: {
      e.title = cut(mask(nice(name)));
      if (Object.values(input).flat().some((v) => typeof v === 'string' && v.length < 1000 && PRIVATE_FILE.test(v))) hide(); else e.lines = head('$', plainInput(input)).slice(0, 14);
    }
  }
  return e;
}

// a mesma ferramenta, já com a resposta
function finish(e, result, text, isError) {
  const found = (t) => String(t ?? '').replace(/^diff --git ([^\n]*)\n(?:(?!diff --git )[^\n]*(?:\n|$))*/gm, (d, f) => (PRIVATE_FILE.test(f) ? `diff --git ${f}\n${HIDDEN}\n` : d)).replace(/^((?:[A-Za-z]:)?[^\n:]+):(\d+:)?.*$/gm, (l, f, n) => (PRIVATE_FILE.test(f) ? `${f}:${n || ''}${HIDDEN}` : l));
  const r = result && typeof result === 'object' && !Array.isArray(result) ? result : {};
  e.state = isError ? 'error' : 'ok';
  if (e.kind === 'agent') { if (isError) e.lines.push(...tail('e', text)); else if (r.isAsync) e.state = ''; return; }
  if (e.hidden) { if (e.kind === 'run' || e.kind === 'search') e.lines.push(['@', 'Resposta escondida: pode ter senhas ou chaves.']); return; }
  if (isError) { e.lines.push(...tail('e', text)); return; }
  if (e.kind === 'edit') {
    if (r.structuredPatch?.length) { e.lines = patch(r.structuredPatch); Object.assign(e, counts(r.structuredPatch)); }
    else if (r.type === 'create') e.add = split(r.content).length;
  } else if (e.kind === 'read') {
    if (r.file?.content !== undefined) e.lines = head(' ', r.file.content, Number(r.file.startLine) || 1);
    else e.lines = r.type && r.type !== 'text' ? [['@', r.type === 'image' ? 'Está a ver uma imagem.' : 'Este ficheiro não é de texto.']] : [['@', 'O ficheiro não mudou desde a última leitura.']];
  } else if (e.kind === 'run') {
    e.lines.push(...tail('o', found(r.stdout ?? text)), ...(r.stderr ? tail('e', r.stderr) : []));
    if (r.backgroundTaskId) { e.state = ''; e.lines.push(['@', 'Ficou a correr em segundo plano.']); }
    // ficheiros mudados pelo próprio comando
    for (const f of (Array.isArray(r.bashEditDiff?.files) ? r.bashEditDiff.files : []).slice(0, 3)) {
      const c = counts(f.hunks); e.lines.push(['@', `${shortPath(f.filePath, e.cwd)}  +${c.add} −${c.del}`]);
      if (!PRIVATE_FILE.test(f.filePath || '')) e.lines.push(...patch(f.hunks).slice(0, 24));
    }
  } else e.lines.push(...head('o', found(text)).slice(0, 40));
}

const say = (id, text, ts) => ({ id, ts, kind: 'say', title: '', note: '', state: '', lines: head('t', text) });

// As ações de uma sessão, à medida que o ficheiro é lido. Tudo o que é caro só se faz às que ficam na lista.
class Screen {
  constructor() { this.raw = []; this.byId = new Map(); }
  add(x) { this.raw.push(x); this.byId.set(x.id, x); if (this.raw.length > MAX) this.byId.delete(this.raw.shift().id); }
  tool(id, name, input, cwd, ts) { this.add({ id, name, input, cwd, ts }); }
  say(id, text, ts) { if (text.trim()) this.add({ id, text, ts }); }
  result(id, result, text, isError) { const x = this.byId.get(id); if (x) x.done = { result, text, isError }; }
  entries() {
    const said = this.raw.findLastIndex((x) => x.text !== undefined); // se depois disso o Claude já escreveu, a chamada foi interrompida
    return this.raw.map((x, i) => {
      if (x.text !== undefined) return say(x.id, x.text, x.ts);
      const e = begin(x.id, x.name, x.input, x.cwd, x.ts); e.cwd = x.cwd; if (x.done) finish(e, x.done.result, x.done.text, x.done.isError);
      if (e.state === 'running' && i < said) e.state = '';
      delete e.cwd; delete e.hidden; return e;
    });
  }
}

// a ação que está no ecrã: a que ainda corre (numa fila, a primeira), senão a última
const current = (list) => list.find((e) => e.state === 'running') || list.at(-1) || null;
// versão curta para o ecrã 3D: o que cabe num monitor (dos comandos, o fim da resposta)
function brief(e, rows = 26) {
  if (!e) return null;
  const cmd = e.lines.filter((l) => l[0] === '$').slice(0, 5), rest = e.lines.filter((l) => l[0] !== '$');
  return { ...e, note: e.note.slice(0, 90), lines: (e.kind === 'run' ? [...cmd, ...rest.slice(-(rows - cmd.length))] : e.lines.slice(0, rows)).map(([k, s, n]) => (n ? [k, s.slice(0, 96), n] : [k, s.slice(0, 96)])) };
}

module.exports = { Screen, current, brief, mask };
