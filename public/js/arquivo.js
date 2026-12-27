// Arquivo de conversas: procura em tudo o que já se pediu ao Claude, e nos ficheiros em que ele mexeu, e copia o comando para retomar uma conversa.
import { $, esc, api } from './ui.js';

// o PowerShell também trata as aspas curvas como aspas: uma pasta com um nome destes podia acrescentar comandos ao que se cola
const UNSAFE = /['\u2018-\u201b\x00-\x1f&|<>^%"]/;
export function createArquivo({ copy, toast, colorOf, onProject }) {
  const dlg = $('#dlg-arquivo'), input = $('#arq-q'), list = $('#arq-list'), info = $('#arq-info'); let timer = 0, seq = 0, items = [];
  const when = (ts) => new Date(ts).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' });
  const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // realça as palavras procuradas (compara sem acentos, letra a letra)
  const mark = (text, words) => {
    const chars = [...text], low = chars.map((c) => plain(c) || ' '), on = new Array(chars.length).fill(false);
    for (const w of words) for (let i = 0; i + w.length <= low.length; i++) if (low.slice(i, i + w.length).join('') === w) on.fill(true, i, i + w.length);
    return chars.map((c, i) => (on[i] ? `<mark>${esc(c)}</mark>` : esc(c))).join('').replaceAll('</mark><mark>', '');
  };
  const search = async () => {
    const n = ++seq, q = input.value.trim(), words = plain(q).split(/\s+/).filter(Boolean); info.textContent = 'A procurar…';
    let r; try { r = await api('GET', '/api/conversas?q=' + encodeURIComponent(q)); } catch (e) { if (n === seq) info.textContent = 'Não consegui abrir o arquivo. Reinicia o servidor e tenta outra vez.'; return; }
    if (n !== seq) return; items = r.items;
    info.textContent = q ? `${r.found} de ${r.total} conversas${r.found > items.length ? `, a mostrar as ${items.length} mais recentes` : ''}` : `${r.total} conversas guardadas${r.total > items.length ? `, a mostrar as ${items.length} mais recentes` : ''}`;
    list.innerHTML = items.length ? items.map((s, i) => `<li style="--tc:${esc(colorOf(s.projectId) || '#56678a')}">
      <div><b>${mark(s.title || 'Sem título', words)}</b><p>“${mark(s.excerpt.text, words)}”</p>${s.files?.length ? `<p class="arq-files">Mexeu em ${s.files.map((f) => `<span class="mono">${mark(f.file, words)}</span> ${f.edits === 1 ? 'uma vez' : `${f.edits} vezes`}`).join(', ')}</p>` : s.mentioned ? '<p class="arq-files">Esse ficheiro aparece num comando desta conversa.</p>' : ''}
        <small>${colorOf(s.projectId) ? `<button type="button" data-p="${i}">${esc(s.project)}</button>` : esc(s.project)}, ${when(s.end)}, ${s.count} ${s.count === 1 ? 'pedido' : 'pedidos'}</small></div>
      ${s.id ? `<button class="btn small" type="button" data-c="${i}" title="Copia o comando para continuar esta conversa no terminal">Copiar comando</button>` : ''}</li>`).join('') : '<li class="none">Nenhuma conversa com essas palavras nem com um ficheiro desse nome. Experimenta menos palavras.</li>';
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 220); });
  $('#arq-form').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); search(); });
  list.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-c]'), p = e.target.closest('[data-p]');
    if (p) { dlg.close(); onProject(items[p.dataset.p].projectId); }
    if (!c) return; const s = items[c.dataset.c], cd = s.path && !UNSAFE.test(s.path) ? `cd '${s.path}'; ` : '';
    toast(await copy(`${cd}claude --resume ${s.id}`, dlg) ? 'Comando copiado. Cola-o no terminal para continuar a conversa.' : 'O browser não deixou copiar o comando.');
  });
  $('#arq-close').addEventListener('click', () => dlg.close());
  return { open(q) { if (typeof q === 'string') input.value = q; dlg.showModal(); input.select(); search(); } };
}
