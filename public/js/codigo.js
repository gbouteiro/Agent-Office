// Cores do código nos ecrãs: separa uma linha em pedaços [texto, tipo]. É aproximado, de propósito: serve para qualquer linguagem.
const WORDS = 'abstract as async await bool boolean break case catch class const continue def default del do elif else enum except export extends extern false False final finally float fn for from func function global if impl implements import in instanceof int interface is lambda let match mut namespace new nil None not null of or and pass private protected public raise return self static str string struct super switch then this throw trait true True try type typeof undefined use using var void while with yield select insert update delete where join group order by';
const KEY = new Set(WORDS.split(' '));
const TOKEN = /(\/\/.*$|\/\*.*?(?:\*\/|$)|<!--.*?(?:-->|$)|(?:^|\s)#(?![0-9a-fA-F]{3,8}\b).*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`?)|\b(\d[\w.]*)\b|([\p{L}_$][\p{L}\p{N}_$]*)(\s*\()?/gu;
export function tokens(line) {
  const out = []; let at = 0;
  const put = (s, k) => { if (!s) return; const l = out.at(-1); if (l?.[1] === k) l[0] += s; else out.push([s, k]); };
  for (const m of line.matchAll(TOKEN)) {
    put(line.slice(at, m.index), ''); at = m.index + m[0].length;
    if (m[1]) put(m[1], 'com'); else if (m[2]) put(m[2], 'str'); else if (m[3]) put(m[3], 'num');
    else { put(m[4], KEY.has(m[4]) ? 'key' : m[5] ? 'fun' : ''); put(m[5], ''); }
  }
  put(line.slice(at), ''); return out;
}
// as mesmas cores no monitor 3D e na janela (as da janela estão em app.css, .tela)
export const INK = { '': '#d5dcea', key: '#8fb8ff', str: '#a5d6a0', num: '#f0b37a', com: '#7d89a3', fun: '#f0d58a' };
// o que o trabalhador está a fazer, em palavras
export const DOING = { edit: 'A editar', read: 'A ler', run: 'Terminal', search: 'A procurar no código', web: 'Na web', agent: 'A delegar num subagente', say: 'A escrever-te', other: 'A usar uma ferramenta' };
