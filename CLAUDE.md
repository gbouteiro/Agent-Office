# Agent-Office (Escritório Claude) — contexto para o Claude Code

Lê isto antes de mexer no projeto. Escreve sempre em **português europeu** (código pode ter nomes em inglês; textos da interface, comentários e mensagens ao utilizador em pt-PT).

## O que é

Website **local** que mostra um escritório 3D low-poly. Cada projeto em que o Claude trabalha tem uma secretária e um trabalhador (personagem 3D) que mostra o estado, o progresso, a tarefa atual e reage a eventos (pedido de autorização, erro, tarefa concluída, subagentes).

- Fonte principal: **sessões do Claude Code** em `~/.claude/projects/**.jsonl` (lidas automaticamente).
- Fonte secundária: **projetos vindos de chats da app Claude**, como ficheiros `.json` largados em `inbox/` (criados pela skill `adicionar-ao-escritorio` na app Claude), ou importados pela interface.
- Repositório: https://github.com/gbouteiro/Agent-Office

## Regras do dono (Gonçalo)

1. **Custo zero.** Nada de APIs pagas, serviços externos, contas ou chaves. Tudo corre no PC dele. O contador de tokens só lê o que o Claude Code já guarda nas sessões.
2. **Pede aprovação antes** de qualquer coisa fora do projeto: mexer em `~/.claude` (escrever), configuração do Claude Code (hooks), Git remoto (push, criar repos), arrancar com o Windows, lançar programas a partir do servidor, publicar.
3. **Nunca escrever em `~/.claude`.** O escritório só lê.
4. Sem dependências npm no servidor (Node ≥ 18 puro). As bibliotecas do browser estão copiadas em `public/vendor` (funciona offline).
5. Privacidade: nas etiquetas, listas e avisos, dos comandos `Bash` só se mostram as duas primeiras palavras (sem caminhos, `=`, `:`, aspas). A exceção é o **computador** de cada trabalhador (`ecra.js`), que mostra o conteúdo verdadeiro a pedido do Gonçalo (2026-12-27), sempre passado por `mask`. Prompts aparecem cortados. O servidor só escuta em `127.0.0.1` e recusa pedidos de outras origens.

## Como correr

- Windows: `iniciar.bat` (abre o browser em http://localhost:4321). Ou `node server.js`.
- Variáveis: `PORT`, `HOST` (com `0.0.0.0`, abre o escritório à rede de casa; os outros aparelhos entram com o código que aparece na janela do servidor), `CLAUDE_CONFIG_DIR` (para apontar para outra pasta do Claude Code).
- **Mudanças em `server.js` exigem reiniciar o servidor**; mudanças em `public/` só precisam de F5.
- Diagnóstico do formato das sessões (sem conteúdo das conversas): http://localhost:4321/api/diagnostico

### Testar sem as sessões reais

- **Modo demonstração** (Definições → "Modo demonstração"): projetos fictícios que mudam de estado a cada 30 s.
- **Sessões falsas:** `python tools/gerar-sessoes-teste.py C:\temp\fakeclaude` e depois arrancar com
  `set CLAUDE_CONFIG_DIR=C:\temp\fakeclaude && node server.js` (cmd) — gera 5 projetos com tarefas, pedido pendente, subagente, erro e tokens.

## Estrutura

```
server.js                 servidor HTTP + leitura das sessões + inbox + API (sem dependências)
ecra.js                   o que está no computador de cada trabalhador: conteúdo das últimas ações, com senhas e chaves escondidas (`mask`)
iniciar.bat / iniciar.sh  arranque
data/office.json          personalizações, zonas, prazos, projetos de chats (NÃO vai para o Git)
inbox/                    .json de chats a importar → movidos para inbox/processados/
docs/                     formato-importacao.md, exemplo-chat.json, proximos-passos.md
tools/                    gerar-sessoes-teste.py
public/
  index.html              interface (barra, lista "Equipa", painel do projeto, diálogos)
  css/app.css             estilos (fontes Space Grotesk + JetBrains Mono locais)
  js/main.js              cena three.js, estado, UI, zonas/lugares, arrastar, foco, notificações, dia/noite
  js/office.js            construção da sala, zonas, secretárias, quadro, ecrãs, objetos temáticos, céu
  js/workers.js           personagens: modelos, cores, acessórios, animações, reações, estagiários
  js/rooms.js             salas da fila da frente (receção, biblioteca, copa, jogos, ginásio)
  js/kit.js               peças comuns das salas (Kit, canvasTex, instances)
  js/salas.js             arquivo, reuniões e servidores   js/arquivo.js  diálogo do arquivo
  js/largo.js             largo com o ecrã gigante   js/telejornal.js  emissão animada   js/fumo.js  o pombo cantor das reações   js/roda.js  roda da sorte   js/pizza.js  estafeta   js/dirigivel.js  commits e PRs
  js/planeamento.js       sala de planeamento (calendário, ritmo, próximo prazo)
  js/terraco.js           terraço (central de energia: tokens; céu, lua, telescópio)   js/energia.js  diálogo da energia
  js/perguntas.js         perguntas do Claude por responder (botão na barra e diálogo)
  js/ceu.js               sol, lua, estrelas, brilho e reflexos no rio, balões, andorinhas, foco da torre
  js/season.js            decoração da época   js/cat.js  a Bica (gata)
  js/ui.js                $, esc, api e outros auxiliares   js/prazos.js  dias até ao prazo
  js/agenda.js, ritmo.js, palette.js, pomodoro.js, cinema.js   diálogos e modos
  js/mundo.js             cidade dos projetos, céu, o que anda e desenho do tempo   js/tempo.js  regras do tempo
  js/cidade.js            paisagem parada: casario, monumentos, pontes, miradouro   js/comum.js  zona onde a equipa trabalha
  js/rua.js               estátua que muda de pose, Correia no elétrico, candeeiros, estendais e pescador
  js/monumentos-modelo.js  o desenho parado do farol, do castelo e da igreja
  js/monumentos.js        o que mexe no farol, no castelo e na igreja (cata-vento, grade, sino, velas), cliques e nomes
  js/prioridade.js        regras de “por onde começo?” (puro, testa-se em Node)   js/farol.js, guarda.js, confessionario.js  diálogos dos três
  js/estatua.js           modelo da estátua: cavalo, cavaleiro, seis poses, pedestal e leões
  js/gaivota.js           a gaivota que pousa no escritório e rouba piza
  js/rever.js             rever o dia   js/passeio.js  primeira pessoa   js/casca.js  paredes e tetos do passeio   js/planta.js  planta do canto e menu “Explorar”   js/conversas.js  frases com factos
  js/radio.js             música gerada (WebAudio)   js/postal.js  imagem do dia
  js/lotes.js             desenha juntas as peças com o mesmo material   js/folha.js  uma textura para os letreiros   js/luzes.js  salta as luzes fora de alcance   js/fluidez.js  preparação e resolução no arranque
  js/screens.js           monitores das secretárias com o trabalho verdadeiro (`workOf` escolhe a vista)   js/codigo.js  cores do código
  js/computador.js        diálogo com o ecrã em grande e as últimas 12 ações   js/secretaria.js  modelo da secretária, cadeira e objetos
  js/etiquetas.js         evita que balões e placas se sobreponham   js/retratos.js  fotografias das personagens (Personalizar)
  js/ambient.js           som ambiente sintetizado (WebAudio)
  js/assets.js            carregamento/cache de GLB (Meshopt) e escala do mobiliário
  models/                 Kenney Furniture Kit + Kenney Mini Characters + Quaternius (todos CC0)
  vendor/                 three.js r187 (+ addons), Spark (3DGS)
  scenes/                 capturas 3DGS opcionais (.spz/.ply)
```

### API (servidor)

| Rota | Função |
|---|---|
| `GET /api/state` | estado completo (projetos já com estado calculado, definições, opções) |
| `GET /api/events` | SSE com o estado sempre que muda |
| `POST /api/sync` | força a leitura das sessões e da inbox |
| `POST /api/import` | importa projeto(s) de chat (JSON) |
| `PUT /api/workers/:id` | aparência do trabalhador (`{reset:true}` repõe) |
| `PUT /api/projects/:id` | `displayName`, `hidden`, `keep`, `zone`, `deadline`, `note` (≤ 500 caracteres), `tasks` (só chats) |
| `DELETE /api/projects/:id` | remove projeto de chat / esconde projeto do Claude Code |
| `PUT /api/seats` | `{seats:[{id,zone,seat}]}` — usado ao arrastar |
| `PUT /api/settings` | definições |
| `GET /api/conversas?q=` | arquivo: procura em todas as sessões guardadas (título, projeto e pedidos), sem acentos; devolve excertos cortados |
| `GET /api/replay?day=today\|yesterday` | blocos de 10 min com atividade e tarefas concluídas de cada projeto (`buildReplay`) |
| `GET /api/ecra/:id` | últimas 12 ações da conversa mais recente do projeto, com o conteúdo (`entries`), e qual está no ecrã (`now`) |
| `GET /api/diagnostico` | tipos de linha, ferramentas e campos `toolUseResult` por projeto |

### Como os dados são interpretados (server.js)

- Uma sessão = um `.jsonl`. Projetos agrupados por `cwd`. Só entram sessões com atividade nos últimos `activeDays` (14).
- **Tarefas:** reconstruídas de `TodoWrite` (`input.todos`), `TaskCreate`/`TaskUpdate` (incluindo o id em "Task #N" no resultado), `toolUseResult.newTodos` e `toolUseResult.task`; prevalecem `~/.claude/tasks/<sessionId>/*.json` ou `~/.claude/todos/<sessionId>*.json` se existirem. Usa-se a sessão mais recente que tem tarefas.
  **Na app desktop (Code)** a lista de tarefas é `mcp__ccd_turn__update_plan`: `items` substitui a lista, `advance` conclui o passo em curso e começa o seguinte, `done:[n]`/`start:n` (1-based); o último passo fica `in_progress` e a app dá-o como concluído quando o turno acaba (o servidor deduz isso: prompt seguinte ou fim da sessão em texto). É isto que as sessões reais do Gonçalo usam (confirmado a 2026-12-21).
- **Estado:** `working` (sessão com atividade < 4 min, ou tarefa em curso recente), `done` (todas feitas), `paused` (tarefas por acabar), `idle` (sem tarefas).
- **Atenção:** `permission` (`waitingSince`) = há uma ferramenta que só acaba com resposta do utilizador (`ASKS_USER`), ou `~/.claude/sessions/<pid>.json` diz `status: "waiting"`. Se a sessão está aberta e diz `busy`/`idle`, não é um pedido. Sem esse ficheiro: se alguma ferramenta pendente tem linha `call-started` está a correr; senão, há > 15 s (3 min em modo `auto`) conta como pedido. **Nunca voltar a deduzir só pela duração**: o Gonçalo usa o modo `auto` e quase um terço dos `Bash` passa dos 15 s. `busy` também mantém o projeto a trabalhar durante comandos longos. Dos `sessions/*.json` só se leem `sessionId`, `status` e `statusUpdatedAt`; nunca abrir os `.key`. `reply` = a última coisa foi texto do assistente e a sessão está "ao vivo".
- **Subagentes:** `tool_use` de `Task`/`Agent` pendentes **e** os lançados em segundo plano (`helpers`): a chamada acaba logo (`toolUseResult.isAsync`, `agentId`) e o fim só chega num `<task-notification>` com o mesmo id (ou `TaskStop`; `SendMessage` volta a acordá-los). Se a sessão fechou, contam só enquanto o ficheiro `subagents/agent-<id>.jsonl` mexeu há menos de 15 min (lê-se só a data). Com subagentes a trabalhar, o projeto está `busy` e não há `reply`. **Erros:** `tool_result.is_error` nos últimos 10 min, enquanto não for ultrapassado (`succeeded`/`forgetErrors`): a mesma ação corre bem, `ERROR_PASSED` (3) ações com sucesso depois dele, fim de turno (`end_turn`) ou pedido novo. O repetido só sai com `REPEAT_PASSED` (8) sucessos, porque entre tentativas há edições.
- **Verificações** (`checkOf` → `p.checks`): testes, lint/tipos e builds reconhecidos pelo comando; do servidor só saem o tipo, o resultado e as contas de hoje. `ok: null` quando a saída não é a da verificação (`| tail`, `; …`). São a função do ginásio.
- **Divisões:** `stale` = em pausa há mais de `staleDays` (7) dias (sala de jogos); `today` = sessões/projetos de hoje (copa); `archived` = concluído há mais de `archiveDays` (3) dias; `commands` = `tool_use` de `Bash`/`PowerShell` sem resultado (< 2 h), com a etiqueta já filtrada de `describeTool`.
- **Encalhado** (`stuck`): `{kind:'error', n, tool}` = o último erro repetiu-se ≥ 3 vezes em 20 min (`errorSig`: hash do texto sem números; o texto nunca sai do servidor; pedidos recusados não contam); `{kind:'idle', since}` = turno a meio (`turnOpen`: a última linha é um pedido ou um resultado, sem nada pendente) sem atividade há mais de `stuckMin` (10) min e menos de 2 h. `attentionSince` = quando começou o pedido por responder.
- **Jornal** (`buildJournal`): hoje e ontem (dia local) a partir de `info.days` e `info.completions` de cada sessão; dos chats só entram as conclusões guardadas (5). Ficheiros mudados por comandos `Bash` não contam, só os das ferramentas de edição.
- **Ritmo** (`buildStats` → `state.stats`): blocos de 10 min com atividade (`info.slots`), por dia/hora; sessões em paralelo contam uma vez no total e uma vez em cada projeto. Vai até 14 dias, limitado por `activeDays`.
- **Sessões curtas:** projetos do Claude Code com < `minMinutes` (10) de atividade, sem tarefas e sem estar ativos, ficam escondidos (`short: true`); o utilizador pode repô-los (`keep`).
- O servidor vigia `~/.claude/projects` (fs.watch recursivo) e `inbox/`, e sincroniza também a cada 30 s.

### Detalhes do cliente a não partir

- **Ossos ajustados à mão** (typing, mão no ar, abanar a cabeça): em `Worker.update` a cabeça e os braços são repostos à pose de repouso (`this.rest`) **antes** de `mixer.update`. Sem isto, ossos que a animação não controla acumulam rotação e as cabeças giram sem parar (bug já corrigido).
- Acessórios são presos ao osso da cabeça com `bone.attach()` na pose atual.
- Eixos para levantar o braço: mini `arm-right` eixo x −2.6; humano `UpperArmR` eixo y −2.6.
- Lugares: `seatOf` (cliente) + `projectsMeta.zone/seat` (servidor). A sala é reconstruída (`office.build(spec)`) só quando muda o número de zonas/lugares.
- **Divisões** (`office.buildRooms`): corredor + salas à direita do open space, empilhadas desde a parede do fundo; existem sempre (lugares mínimos: reuniões 2 mesas, servidores 4) e crescem com a ocupação (decisão do Gonçalo a 2026-12-21). `roomsFor` (main.js) decide quem vai para onde; a chave de reconstrução separa zonas e divisões: se só as divisões mudam, os trabalhadores não são teletransportados, vão a pé pelo `office.route` (corredor e portas). Projetos arquivados (`archived`) não têm trabalhador: só existem na cidade, e `select` voa até ao edifício. Em reunião, os estagiários vão para `office.meetingInterns(i)`.
- **Coluna da direita** (`public/js/salas.js`): arquivo, reuniões e servidores, com o mesmo contrato das outras salas (`RIGHT_ROOMS`, `depth(cap)`). Os ecrãs ficam baixos para não taparem a sala de trás. O arquivo eram os troféus dos concluídos até 2026-12-23; o Gonçalo achou-os iguais à bandeira na cidade.
- **Arquivo de conversas** (`searchArchive`, `arquivo.js`): lê também as sessões mais antigas do que `activeDays`, só quando se abre. `state.archive` = as recentes, por projeto (gavetas). `p.resumed` (`resumedAt`) = a última sessão recomeçou depois de ≥ 6 h parada. O comando `claude --resume` é só copiado, nunca executado.
- **`Host` local:** o servidor recusa pedidos cujo `Host` não seja localhost; com `HOST` definido aceita também esse nome, ou qualquer IP se for `0.0.0.0`, mas nunca um domínio (`knownHost`). É o que impede um site de ler as conversas por DNS.
- **Segurança** (auditoria de 2026-12-27): o texto das sessões, dos repositórios e dos chats é de desconhecidos.
  - Todo o texto que sai do servidor passa por `clip`, que chama `mask`. No cliente, tudo o que entra em `innerHTML` passa por `esc`, mesmo o que parece fixo (`status`).
  - `pagePolicy` (CSP): nada de scripts nem `on…=` escritos no HTML, nem pedidos para fora. Uma biblioteca nova pode precisar de uma exceção aí.
  - Expressões regulares sobre comandos ou respostas: nunca `--?\S+` dentro de `(...)*`, nem repetições sem limite; uma linha maliciosa parava o servidor em cada arranque.
  - Caminhos vindos de sessões ou do Git passam por `isLocal` (um caminho de rede entrega credenciais do Windows) e por `readSmall`.
  - `mask` esconde também a linha inteira a seguir a “password:” e as chaves sem rótulo que baralham letras e números (`random`). Uma senha sem rótulo que pareça uma palavra normal continua a ver-se.
  - Entrada pela rede (`enter`, `signedIn`, `public/entrar.html`): só com `HOST` definido e só para outros aparelhos. O código fica em `accessKey` no `office.json` (apagá-lo gera outro e termina as sessões) e nunca sai na API. A ligação não é cifrada.
- **Fila da frente** (`public/js/rooms.js`): receção, biblioteca, copa, sala de jogos, ginásio, ao longo de um corredor horizontal à frente do open space (que tem profundidade mínima igual à coluna da direita). Cada sala é construída em coordenadas locais pela classe `Kit` e devolve `{spots, tick(dt,t,occ,near), update(data)}`; `office.tickRooms` calcula a ocupação a partir de `office.actors()` e `office.updateRooms` passa chats, `today`, parados e verificações (ginásio). `frontSpots` (main.js) dá prioridade: reunião > ginásio > arquivo > biblioteca > receção > planeamento > terraço (noite) > jogos > pausas. Lugares com `mode:'act'` tocam uma animação em ciclo (`act = {clip, rest, period, on, sync, phase}`; `sync` usa o relógio para dois jogadores de pingue-pongue ficarem certos). A cozinha passou para a copa; os lugares da copa entram em `loungeSpots`. A receção tem porta para a rua (`isOutside`, `entranceOut/In`); um chat novo nasce lá fora (`w.spawn`).
- **Planeamento e terraço:** o planeamento (`side:'back'`) fica à direita da coluna da direita; o terraço (`open:true`) estica até ao fim do corredor. `frontSpots` manda para o planeamento quem tem prazo ≤ `PLAN_DAYS` (7) e, à noite, parte das pausas para o terraço.
- **Prazos:** contam-se sempre com `daysTo` (`prazos.js`), em dias de calendário. Na Agenda a data só grava ao sair do campo.
- **Desempenho:** objetos pequenos repetidos (lâmpadas, vasos, bandeirolas) usam `instances()` ou geometria fundida; não acrescentar uma malha por peça.
- **Lotes** (`lotes.js`): as malhas paradas da sala e da cidade são fundidas em ~15 malhas, com a cor, o brilho e o acabamento nos vértices; as originais ficam na cena, na camada `BATCHED`, e é nelas que se clica (um `Raycaster` novo precisa de `layers.enable(BATCHED)`). Quem se mexe, se esconde ou muda de forma sai do lote em `batches.tick`; mudar de cor ou de brilho só o repinta. Peças novas juntam-se em `append` (refazer tudo custa ~200 ms). Peças soltas com menos de 3 px no ecrã não se desenham. `scene.matrixWorldAutoUpdate` está desligado: quem desenhar a cena fora do ciclo chama antes `batches.tick(0, camara)`. Não voltar ao `BatchedMesh`: no Windows o browser desfaz-o em mil desenhos.
- **Folha** (`folha.js`): letreiros e quadros feitos em canvas partilham uma textura. As imagens que mudam muito (3 vezes em 8 s) saem durante um minuto.
- **Solavancos** (`fluidez.js`): `warmUp` desenha uma vez, durante o carregamento, tudo o que há, também o escondido; senão cada coisa era preparada ao aparecer e rodar a câmara parava a imagem. A resolução só se escolhe aí (`fitResolution`): mudá-la com a cena à vista custa ~400 ms. O número de luzes não pode mudar em andamento, porque obriga a recompilar todos os materiais. A sombra refaz-se imagem sim, imagem não. Os ecrãs em canvas passam por `pace`: só um é enviado à placa por imagem. `sortByProgram` ordena o desenho por programa. **O que limita é o número de desenhos e de materiais, não os píxeis**; medir num Chrome a sério e sempre intercalado com a versão anterior, porque outros programas (Blender) mudam tudo.
- **Câmara no passeio:** os voos (`camGoal`/`camPos`) são anulados enquanto se anda; o rato usa `unadjustedMovement` e ignora um salto isolado (`mouse` em `passeio.js`).
- **Época:** mudar de época reconstrói a sala (entra na chave de `office.build`).
- **Choque** (`markClashes` → `p.clash`): duas sessões mexeram no mesmo ficheiro nos últimos 30 min (`info.touches`, só edições com sucesso) **e** uma ainda estava ativa depois de a outra começar; passar o trabalho de uma para a outra não conta, nem as cópias de uma conversa retomada. O caminho completo só existe no servidor, como hash. É um aviso, não tem sala.
- **Energia** (`buildEnergy` → `state.energy`): tokens dos últimos 7 dias e, hoje, por projeto; `used` = entrada nova (com escrita na cache) + saída, `cacheRead` à parte. É a função do terraço. Os vasos por projeto saíram a 2026-12-23: o Gonçalo achou-os iguais à cidade. **Cada sala precisa de uma função que mais nenhuma tenha.** E **não acrescentar mais salas** (decisão do Gonçalo a 2026-12-23): já custa lembrar para que serve cada uma. As ideias novas entram no que já existe.
- **Perguntas por responder** (`closingQuestion`, `openQuestions` → `p.questions`): o último parágrafo da resposta com que o turno acabou, se terminar em “?”. Saem com um pedido novo nessa conversa ou ao fim de 3 dias (`QUESTION_MAX`); “Já tratei disto” guarda o id em `localStorage` (`perguntas`). São azuis: o vermelho continua a ser só para `permission`, cuja pergunta vai em `p.asking`.
- **Memória da conversa** (`memoryOf` → `p.memory`): tokens do último pedido da sessão face ao tamanho a que o Claude Code a costuma resumir, aprendido nos `compact_boundary` automáticos (mediana, do mesmo modelo se houver). Sem nenhum resumo guardado, `pct` é `null` e não há aviso. O aviso (≥ 80%) só aparece com a sessão ativa. Não é gasto de tokens: isso é o terraço.
- **Céu e luz** (`ceu.js`): o sol e a lua passam baixos por cima do rio, para se verem da câmara habitual. `mat(cor, opções, glow)`: com `glow`, o material fica iluminado à noite (monumentos e pontes). Os balões só voam de dia e com bom tempo.
- **Mundo** (`World`): a cidade usa só `MeshBasicMaterial` com sombreado nos vértices e malhas instanciadas; as cores mudam com a hora em `applyTint`. Materiais novos passam por `this.mat()`, senão não escurecem à noite. `layout` refaz o terreno quando a sala muda; `update` só refaz os edifícios cujo aspeto mudou. A neblina começa sempre depois do escritório.
- **Paisagem** (`cidade.js`): casas, pontes e monumentos vão para poucas malhas fundidas com o `Builder` (cores nos vértices, um só atlas de texturas; `CELL` diz onde está cada fachada). As janelas acesas do casario são só enfeite; o que tem significado são os edifícios dos projetos (`makeTower`). `hillY` é o relevo do miradouro e `groundY` o da cidade: quem põe coisas no chão usa-os. A encosta é um jardim em socalcos (`buildHill`): caminhos, quatro escadarias, alfazema, vinha e quiosque; `nearStairs` e `atGate` mantêm livres as escadas e o funicular.
- **Zona comum** (`comum.js`): a equipa anda só pelos corredores `z = 1,75 + 3n` e pela passagem `bounds.pass`, entre as secretárias e o estar; nenhum móvel pode lá ficar. Para mudar a cor de um móvel usa-se `recolor` (`assets.js`), porque as cópias partilham o material.
- **Largo** (`largo.js`, `office.square`, `office.front.largo`): canto atrás do planeamento, sem porta e fora de `office.rooms`. O telejornal (`telejornal.js`) é um só `draw(g, largura)` para o ecrã e para a janela; só desenha com o ecrã à vista (`onBeforeRender`) e a 5 imagens/s ao longe. Notícias sempre inventadas, sem pessoas nem marcas reais, com o aviso no ecrã. Cada notícia tem uma fotografia em `public/img/noticias/NN.webp`, pela ordem de `NEWS` (só domínio público, sem caras; `CREDITOS.md`). As reações boas chamam o pombo cantor (`pombo.webm`, VP9 com transparência); o som é `pombo-som.webm`, que está no `.gitignore` por ser um excerto de uma música de outra pessoa e o repositório ser público: nunca o meter no Git; “Que seca” tira a notícia até se recarregar. O pombo realista no banco do largo é de propósito.
- **Dirigível** (`readCommits` → `state.commits`, `dirigivel.js`): commits dos últimos 15 min lidos de `.git/logs/HEAD` (só leitura, nunca se corre `git`; o nome e o email do registo não saem do servidor). `--amend`, rebase e pull não contam. Cada commit voa uma só vez: os já vistos ficam em `localStorage` (`commits`, ver `unseen` em main.js), porque a página pode abrir antes da primeira leitura do servidor. O percurso calcula-se a partir da câmara no momento do lançamento.
- **PRs no dirigível** (`readMerges` → `state.merges`): fundidos nos últimos 15 min, só com leitura local: registo de `origin/<ramo principal>` + commits soltos em `.git/objects` (“Merge pull request #N”, ou “Título (#N)” com o GitHub como autor da fusão), e `gh pr merge N` bem sucedido nas sessões. Fusões para outros ramos só se veem pela segunda via; commits dentro de pacotes não se leem. Houve um navio com câmara própria para isto e o Gonçalo mandou tirar (2026-12-23): **nada de animações que tomem conta da câmara ou parem o resto**.
- **Mudou desde os testes** (`changedSince` → `p.checks.changed`): ficheiros editados com as ferramentas depois da última verificação, só se ela passou (sem `.md`, imagens e afins). Se falhou ou não se sabe o resultado, não se diz nada.
- **Em segundo plano** (`backgroundAlive` → `p.background`): `toolUseResult.backgroundTaskId` sem `<task-notification>` nem `TaskStop`. Só conta com a sessão aberta e se o comando for mais novo do que o processo dela (data de criação de `sessions/<pid>.json`). Fica âmbar nos bastidores; ao fim de 30 min aparece também no painel. Não é “a trabalhar”.
- **PRs por fechar** (`readOpenPrs` → `state.prs`): os de `gh pr create` nas sessões recentes, menos os de `gh pr merge/close N` e os que `mergedNumbers` encontra nos commits soltos de `origin/<ramo principal>`. Se não conseguir ler até à data do PR (ramo em `packed-refs`, commits em pacotes), o PR sai da lista: é melhor faltar um do que mostrar um já fundido. Nunca se pergunta ao GitHub.
- **Ramo trocado** (`branchMoved` → `p.branchMoved`): `checkout: moving` em `.git/logs/HEAD` feito por um comando de outra sessão (`info.switches`), enquanto a primeira estava nesse ramo (`info.branches`). Se foi o utilizador no terminal, não avisa. Sai quando o ramo volta, com um pedido novo nessa conversa ou ao fim de 30 min.
- **Arquivo por ficheiro:** procura nos ficheiros editados (`info.files`) e nos nomes que aparecem em comandos (`info.mentions`, que nunca sai do servidor: só se diz que “aparece num comando”).
- **Rua** (`rua.js`): a estátua só muda depois de ter sido vista e de estar 2 s fora do enquadramento. A sardinha hiper-realista (1 em 25) é de propósito. As cuecas ficam no estendal mesmo a chover. Os estendais usam uma contagem própria e não `rand()`, para não mudar o desenho da cidade. O modelo está em `estatua.js`: `Sculpt.loft` faz formas redondas a partir de secções ovais, com a luz e a pátina já nas cores dos vértices; uma pose nova é mais uma função em `POSES`.
- **Monumentos com função** (`monumentos.js`, `world.monu`): o edifício parado está em `cidade.js`; aqui só o que mexe ou se clica (`hits`, com `userData.monument`; em main.js, `MONUMENTS`). Não funcionam durante “Rever o dia”.
  - **Farol** (`rank` em `prioridade.js`): pedido de autorização (o mais antigo) > pergunta por responder > encalhado ou erro com a sessão parada > prazo a ≤ 3 dias com tarefas > pausa mais recente com tarefas. É diferente da roda, que sorteia. `Ceu.sweep` para o feixe uns 11 s em `monu.bearing`, dá uma volta e regressa; de dia aponta o cata-vento.
  - **Castelo** (`gateOf` → `info.gate`, `buildGuard` → `state.guard`): só o que as sessões têm escrito: `permissionDecision` (`source` a começar por `user` ou `reasonType: permissionPromptTool` = perguntou-te), `toolDenialKind` e as ferramentas `ASKS_USER`. O tempo só conta quando se sabe: até à resposta, ou até ao `call-started` se o comando depois correu. Uma recusa sem `permissionDecision` pode ter sido uma paragem a meio, por isso o título diz “Recusaste ou mandaste parar”. Repetidos de conversas retomadas saem pelo id da chamada. A bandeira telha e a grade em baixo só com alguém à espera.
  - **Igreja, o confessionário** (`confessions`, `openConfessions` → `p.confessions`; `confessionario.js`): frases das respostas finais (`end_turn`, sem subagentes) em que o Claude diz que não testou ou não confirmou alguma coisa, dentro de `activeDays`. O que está entre aspas ou em código não conta; um cabeçalho sem conteúdo dá lugar aos pontos da lista (até 4, com “Por verificar:”); repetições parecidas na mesma sessão ficam só com a mais recente. Só saem quando o utilizador as absolve (`localStorage`, `confissoes`: id e data; nunca limpar as que faltam no estado, porque a primeira leitura pode vir vazia). Até 8 velas à porta. Não é um aviso: sem toast, notificação ou contador na barra (o alarme do sino, que era isso, saiu a 2026-12-26 por repetir os avisos). É diferente do ginásio (resultado automático de testes e builds) e das perguntas por responder (o que o Claude te perguntou).
  - **Desenho** (`monumentos-modelo.js`): a classe `Obra` faz paredes em fiadas, cornijas, arcos e cúpulas com a luz nas cores dos vértices, tudo na malha dos monumentos (sem materiais nem desenhos a mais). Usa um acaso próprio, para não mudar o resto da cidade. O que mexe (cata-vento, grade, bandeira, sino, velas) está em `monumentos.js` e depende das medidas indicadas nos comentários do modelo.
- **Roda** (`wheelItems`): projetos que não estão a trabalhar com tarefas por fazer; a fatia desenhada é a probabilidade.
- **Computador** (`ecra.js` → `p.screen`, `/api/ecra/:id`): o estado só leva a ação que está no monitor (`brief`), e só de quem está a trabalhar; o resto pede-se ao abrir a janela. **Nada sai de `ecra.js` sem passar por `mask`/`clean`**, e os ficheiros de `PRIVATE_FILE` (`.env`, chaves, credenciais) e os comandos que lhes tocam ficam sem conteúdo. Uma ferramenta nova sem caso próprio mostra os campos que recebeu. Os projetos de chats não têm computador: o monitor mostra as tarefas. `WorkScreen` só desenha quando há algo diferente (`shown`).
- **Secretária** (`secretaria.js`): poucas malhas por secretária, com geometria partilhada; os pormenores (`small`) não fazem sombra. O tampo está a `DESK.top`, e o monitor tem as medidas de `SCREEN` (16:9, como o canvas).
- **Piza** (`marathon` no servidor, `pizza.js`): conta os pedidos escritos pelo utilizador, não a atividade do Claude; uma entrega por cada 90 min, guardada em `localStorage` para não repetir.
- **Rever o dia:** os estados repetidos levam `replay: true` e nunca passam por `reactTo` (sem avisos falsos). O estado verdadeiro fica em `liveState`; `select` não abre o painel durante a repetição, porque o painel grava. Projetos sem atividade nesse dia levam `away` e mantêm o lugar.
- **Passeio:** os obstáculos são as caixas das malhas com sombra à altura da cintura. Nada pode ficar em frente às portas (`doorIn`/`doorOut`). A pé, `office.setWalking` mostra a casca (`buildShell`): continua até ao teto as paredes baixas (tudo o que `buildRooms` faz com `lowMat`), com janelas nas que dão para a rua; de cima fica escondida. `shell.sees` esconde os balões de quem está atrás de uma parede. O dirigível espera pelo fim do passeio.
- **Telemóvel e tablet:** as regras estão no último bloco de `app.css` (têm de ficar no fim, para ganharem às de cima). `pointer: coarse` decide alvos de 44 px, campos de 16 px, o manípulo do passeio e as sombras mais leves. `setLens` (main.js) abre o ângulo ao alto e desvia o centro da lista da equipa; `overviewDist` faz caber o escritório. Com o dedo só se arrasta alguém depois de o segurar 350 ms, e `pointercancel` repõe tudo sem gravar.
- **Som ambiente:** `ambient.tick` só toca quem tem `w.typing`; o browser só deixa começar depois de um clique (`resume`). Objetos clicáveis da cena: `office.hotspots` (`{object, action}`), refeitos em cada `build`.
- **Aspeto (azulejo):** os tokens estão no `:root` de `app.css`: vidrado branco, cobalto (`--azul`) para ações e seleção, amarelo do elétrico para o passo em curso. O vermelho-telha (`--telha`) só quer dizer “precisa de ti”; não o usar para mais nada. As placas das salas imitam as de rua de Lisboa e são o único elemento vistoso; o resto fica discreto. Frases normais em vez de maiúsculas, sem cadeias de “·”; `--mono` só para código e caminhos; texto nunca abaixo de 11 px.
- **Etiquetas** (`etiquetas.js`): 4 vezes por segundo, as que se tocam ficam por ordem de importância (`RANK`) e as outras apagam-se (`.dodged`). Um tipo novo de etiqueta 3D tem de entrar em `RANK` e no seletor.
- Nomes por omissão dos trabalhadores são atribuídos por ordem de id (estáveis).
- `localStorage` é usado só para preferências de notificação/som/som ambiente, sempre dentro de try/catch.

## O que já está feito

- Escritório 3D low-poly com paredes, janelas, quadro da equipa (progresso + prazos), copa, sala de estar, plantas, estantes.
- Trabalhadores animados por estado; balões com tarefa atual/atividade e barra de progresso.
- Reações: ✋ precisa de ti, 💬 à tua espera, erro (abana a cabeça), celebração ao concluir, estagiários para subagentes, stress com prazos ≤ 3 dias.
- Notificações do browser + som (opt-in), ciclo dia/noite real, pausas variadas (café, plantas, janela, conversas a dois).
- Painel do projeto: tarefas, atividade recente, concluídas há pouco, linha temporal (14 dias), tokens, ficheiros mais editados, zona, prazo, abrir no VS Code (`vscode://`), modo foco.
- Divisões: corredor com arquivo de conversas, sala de reuniões (subagentes, TV) e sala de servidores (um bastidor por comando, vermelho se falhou); placas clicáveis e mini-mapa.
- Fila da frente (2026-12-21): receção (porta da rua, correio dos chats), biblioteca (ler/procurar/web), copa (contador de sessões de hoje), sala de jogos (parados há muitos dias) e ginásio, todas animadas. O ginásio era para pausas longas; desde 2026-12-23 é para testes, verificações e builds (o Gonçalo achou-o igual à sala de jogos).
- Jornal do dia (receção e barra), som ambiente, ecrãs com o trabalho real, “Retomar onde paraste”, ✋ com tempo de espera e alertas de encalhado (2026-12-23).
- Zonas/salas, arrastar trabalhadores entre secretárias (troca se ocupada), tirar/esconder projetos, sessões curtas escondidas.
- Personalização: 13 personagens, cores, acessórios (headphones, óculos, boné, caneca, gravata, capacete espacial, gorro, coroa), objeto da secretária (automático pelo tema: planeta, router, cartas, livros; troféu quando concluído).
- Planeamento, terraço, gata, épocas, Agenda, Ritmo, notas, pomodoro, pesquisa (Ctrl+K) e modo cinema (2026-12-23).
- Cidade dos projetos, tempo lá fora, rever o dia, passeio a pé, conversas, rádio e postal (2026-12-23, branch `feat/mundo`).
- Telejornal da Pombo TV, roda da sorte, piza e dirigível dos commits e PRs (2026-12-23, branch `feat/ideias`).
- Paisagem lisboeta (casario, duas pontes, praça, castelo, rio com barcos) e zona comum em azulejo e carvalho (2026-12-23, branch `feat/paisagem`).
- Paredes e teto no passeio, planta interativa e menu “Explorar” (2026-12-26, branch `feat/passeio-e-menus`).
- Aviso de choque entre sessões, gaivota e golfinhos (2026-12-23, branch `feat/surpresas`).
- Perguntas por responder, memória da conversa, céu, reflexos no rio, torre, moinhos e balões (2026-12-26, branch `feat/cidade-viva`).
- Fotografias e reações no telejornal, pombo cantor, foco da torre como luz, versão para telemóvel e subagentes em segundo plano (2026-12-26, branch `feat/pombo-e-telemovel`).
- Procura por ficheiro, mudou desde os testes, comandos em segundo plano, PRs por fechar, ramo trocado e vida de rua na cidade (2026-12-26, branch `feat/uteis-e-cidade`).
- Farol (por onde começo), guarda do castelo e confessionário da igreja (2026-12-26, branch `feat/monumentos`).
- Desempenho: lotes, luzes por alcance, preparação no arranque e câmara do passeio (2026-12-26, branch `feat/desempenho`).
- Secretárias realistas e computador com o trabalho verdadeiro (2026-12-27, branch `feat/secretaria`).
- Auditoria (2026-12-27, branch `fix/auditoria`): servidor que não cai com pedidos ou ficheiros estragados, mais segredos escondidos em `ecra.js`, painel que não apaga o que se está a escrever (`fillTab`), erros ao gravar sempre avisados (`save`), telemóvel deitado.
- Auditoria de segurança (2026-12-27, branches `fix/seguranca` e `fix/seguranca-2`).
- Modo demonstração, cena 3DGS opcional (Spark), importação de chats (pasta `inbox/`, arrastar `.json`, colar).

## Novas divisões (suspenso: a 2026-12-23 o Gonçalo pediu para não haver mais salas)

Ideia geral: deixar de ser uma sala única e passar a **corredor com portas e salas à volta**, navegação por clique no nome da sala (câmara voa até lá) e/ou mini-mapa. ~~Cada divisão só aparece se tiver alguém lá dentro~~ — mudou: as divisões existem sempre (2026-12-21). Ordem sugerida:

1. ~~Arquivo~~, ~~Sala de reuniões~~, ~~Sala de servidores~~ e navegação (placas + mini-mapa) — feitos a 2026-12-21.
4. ~~Biblioteca~~, 5. ~~Receção~~, 9. ~~Sala de jogos~~, 10. ~~Ginásio~~ e 11. ~~Copa maior~~ — feitos a 2026-12-21 (o Gonçalo pediu salas mais ricas e animadas do que as três primeiras).
O 8 (terraço) e os prazos do 6 foram feitos a 2026-12-23. O 7 e o resto do 6 ficam para depois.

6. **Sala de aula / zona do mestrado** — quadro de giz com prazos das cadeiras, calendário.
7. **Zona de entrevistas** — mesa a dois e quadro branco (preparação LeetCode / ofertas).
8. ~~Terraço / varanda~~ — feito.

Mobiliário disponível: o Kenney Furniture Kit completo (CC0) tem mais peças do que as copiadas; podem acrescentar-se GLB em `public/models/furniture/` (pacote npm usado: `cortico-world-coo-room-3d`, pasta `web/models`). Personagens extra: pacote `@netforge/asset-library-files` (`library/lowpoly`). Confirmar a licença CC0 de cada ficheiro novo e manter os créditos no README.

## Pendentes que precisam de aprovação explícita (ver docs/proximos-passos.md)

1. Integração com Git (branch, commits de hoje, alterações por fazer). O dirigível dos commits e PRs, pedido pelo Gonçalo, só lê o que o Git guarda; o resto continua por aprovar.
2. Botão para abrir a pasta no Explorador (o servidor lança um programa).
3. Hooks do Claude Code em `~/.claude/settings.json` para avisos instantâneos.
4. Arrancar com o Windows.
5. Publicar no GitHub com GIF no README (o modo demonstração serve para as capturas).
6. Captura 3DGS real (app gratuita Scaniverse) para usar como cena.

## Ideias menores em aberto

- "💬 À tua espera" desaparece ao fim de ~4 min sem atividade; o Gonçalo pode preferir que fique até ele responder (com limite de horas) — perguntar.

