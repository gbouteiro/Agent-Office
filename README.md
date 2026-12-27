# Escritório Claude

Um escritório 3D low-poly que corre no teu computador. Cada projeto em que o Claude está a trabalhar ganha uma secretária e um trabalhador, que mostra o progresso, a tarefa atual e a lista de tarefas.

- **Projetos do Claude Code:** lidos automaticamente das sessões em `~/.claude` (a cada 30 s e sempre que carregas em *Sincronizar*).
- **Projetos de chats:** chegam como ficheiros `.json` criados pela skill *adicionar-ao-escritorio* (ver `docs/formato-importacao.md`).

## Arrancar

Precisas do [Node.js](https://nodejs.org) 18 ou mais recente. Não há nada para instalar com o npm.

- **Windows:** duplo clique em `iniciar.bat`
- **macOS / Linux:** `./iniciar.sh`
- ou, em qualquer sistema: `node server.js` e abre <http://localhost:4321>
- para o ver no telemóvel, na mesma rede: arranca com a variável `HOST=0.0.0.0`, abre no telemóvel o endereço que aparece na janela e escreve o código que está por baixo (só em redes de confiança, porque a ligação não é cifrada)

Sem `HOST`, o servidor só aceita ligações deste computador (`127.0.0.1`).

## O que os trabalhadores fazem

| Estado | Quando | No escritório |
|---|---|---|
| A trabalhar | sessão do Claude Code ativa nos últimos 4 min, ou tarefa em curso recente | sentado a escrever, ecrã com o trabalho verdadeiro |
| Em pausa | há tarefas por acabar mas nada a acontecer | vai para a zona do café/sofá |
| Concluído | todas as tarefas feitas | de pé ao lado da secretária a celebrar |
| Sem tarefas | sessão sem lista de tarefas | sentado, ecrã desligado |

As tarefas vêm das listas que o Claude Code cria durante uma sessão (a lista de tarefas da app desktop, TodoWrite ou TaskCreate). Para cada projeto (pasta de trabalho) é usada a sessão mais recente que tem lista de tarefas.

## Divisões

À direita do open space há um corredor com o arquivo, as reuniões, os servidores e o planeamento e, à frente, outro corredor com mais cinco salas e o terraço. Estão sempre visíveis (vazias quando não há nada a acontecer; crescem quando há mais gente). Carrega no nome por cima da porta, ou na sala na planta do canto inferior direito, e a câmara vai até lá. A planta cresce ao passar o rato: mostra quem está em cada sala, clicar numa pessoa abre o projeto dela e arrastar move a câmara. *Vista geral*, no menu *Explorar*, volta ao escritório inteiro.

Os projetos concluídos há mais de 3 dias (ajustável nas Definições; 0 desliga) deixam a secretária livre: ficam só na cidade, no edifício com a bandeira.

- **Arquivo:** todas as conversas com o Claude Code guardadas no computador, mesmo as antigas. Clica nas gavetas (ou Ctrl+K, “Arquivo”) e procura por palavras do que pediste; *Copiar comando* dá-te o `claude --resume` para continuares essa conversa no terminal. Cada gaveta com etiqueta é uma conversa recente, com a cor do projeto. Quem retoma uma conversa parada há mais de 6 horas passa por lá, e o robô arquivista arruma as pastas.
- **Sala de reuniões:** quando o Claude Code tem subagentes ativos, o trabalhador senta-se à mesa com os estagiários. O ecrã diz o que cada subagente está a fazer e há quanto tempo, e o holograma da mesa tem um satélite por subagente. A secretária fica guardada.
- **Sala de servidores:** cada comando ainda a correr (Bash/PowerShell) é um bastidor com luzes verdes e a etiqueta “projeto · comando”; o painel da consola diz há quanto tempo corre cada um. Um comando que falhou fica vermelho, com a luz de emergência a rodar, até o problema ser ultrapassado. Um comando à espera de autorização também aparece aqui.
- **Receção:** é a porta da rua. Um chat acabado de importar (ou atualizado) entra pelas portas de vidro, espera no balcão durante uns 45 s e um envelope voa para o cacifo do correio, onde fica um por chat. O painel tem um relógio e a contagem dos chats.
- **Biblioteca:** quando a maior parte do que o Claude fez nos últimos 2 minutos foi ler ficheiros, procurar ou ir à web, o trabalhador vai para lá (fica pelo menos 45 s). Ler: senta-se à mesa com um livro aberto ou no cadeirão. Procurar: vai às estantes. Web: usa o posto de pesquisa.
- **Copa:** substitui a cozinha da sala de estar. A máquina de café mostra as sessões de hoje e o quadro de giz resume o dia (sessões, projetos, hora do primeiro café). As pausas normais passam por aqui: café, água, frigorífico e mesas com canecas a fumegar.
- **Sala de jogos:** projetos em pausa há mais de 7 dias (ajustável nas Definições) vão jogar, como lembrete. Um sozinho joga na arcada; dois jogam pingue-pongue; há matraquilhos e TV com pufes. O quadro de cortiça diz quantos dias estão parados.
- **Ginásio:** onde o código treina. Quem está a correr testes, verificações (lint, tipos) ou builds vai para lá, e fica mais uns 45 s com o resultado no balão. O placar mostra os treinos de hoje por projeto: ✓ passaram, ✗ falharam e ? quando o comando não deixa saber (por exemplo, com `| tail`). Comandos em segundo plano não contam.
- **Planeamento:** quem tem um prazo a 7 dias ou menos (e não está a trabalhar) vem para aqui. Na parede, o calendário do mês com os prazos e o mapa das horas em que trabalhas; por cima, o próximo prazo. Clicar nos quadros abre a *Agenda* e o *Ritmo*.
- **Terraço:** a central de energia do escritório. O contador compara os tokens gastos hoje com o habitual da semana e mostra quem mais gastou; os painéis solares acesos são a parte da entrada que veio da cache; a turbina roda mais depressa com mais gente a trabalhar. Clicar no contador ou nos painéis abre os números todos, e o telescópio leva à cidade. À noite há estrelas, a lua na fase certa e parte das pausas passa-se cá fora.

## Avisos e reações

- **✋ Precisa de ti:** o Claude Code fez-te uma pergunta ou pediu uma autorização. Um comando demorado não conta: esse trabalhador continua a trabalhar. Quem espera por ti levanta a mão, o anel da secretária pisca e o ecrã fica laranja. O balão diz há quanto tempo espera, e quem espera há mais tempo fica no topo da lista “Equipa”.
- **⚠ Encalhado:** o projeto está a meio do trabalho mas não há atividade nova há 10 minutos (ajustável nas Definições; 0 desliga), ou o mesmo erro já apareceu 3 ou mais vezes em 20 minutos.
- **🔧 Duas sessões em …:** duas sessões do Claude Code estão a mexer no mesmo ficheiro ao mesmo tempo, e uma pode apagar o trabalho da outra. Deixa uma acabar primeiro.
- **💬 À tua espera:** a sessão acabou a resposta há pouco.
- **! Erro:** um comando falhou; o trabalhador abana a cabeça. O aviso (e o bastidor vermelho) sai quando o mesmo comando já corre bem, depois de 3 ações bem-sucedidas, quando o turno acaba ou quando envias outro pedido; no máximo, ao fim de 10 minutos.
- **Tarefa concluída:** o trabalhador levanta-se e celebra.
- **Subagentes:** quando o Claude Code delega trabalho, aparecem estagiários à volta da secretária.
- **Prazos:** a 3 dias ou menos, o balão avisa e o trabalhador escreve mais depressa. Os prazos também aparecem no quadro.
- **Bica, a gata:** passeia pelo escritório e dorme a sesta. Quando alguém precisa de ti, senta-se ao lado de quem espera há mais tempo; clicar nela faz-lhe uma festa e abre esse projeto. Desliga-se nas Definições.
- **Notificações e som:** botões 🔔 e 🔊 na barra de cima. As notificações do browser só aparecem quando a página não está à vista.

- **Som ambiente:** botão da chávena, separado do som dos avisos. Teclados de quem está a escrever, a máquina de café e a bola de pingue-pongue, mais altos quanto mais perto estiver a câmara. É tudo gerado no browser.

Os monitores mostram o que cada projeto está a fazer: o nome do ficheiro em edição, um terminal com o comando ou uma pesquisa. As linhas de “código” são inventadas; o conteúdo dos ficheiros nunca é lido.

Quando não há lista de tarefas, o balão mostra o que o Claude Code está a fazer (“A editar server.js”, “A correr npm test”). Dos comandos só aparecem as duas primeiras palavras, para não mostrar caminhos nem tokens.

**O computador de cada um** mostra o trabalho verdadeiro: as linhas que estão a mudar, o comando e a resposta, o ficheiro que está a ser lido. Clica no monitor, ou em “Ver o computador” no painel do projeto, para o ver em grande com as últimas 12 ações. As senhas e chaves conhecidas aparecem como •••, e os ficheiros `.env` e parecidos ficam escondidos. Tudo fica no teu computador, mas tem isto em conta ao partilhar o ecrã.

## Jornal e retomar

- **Jornal:** botão na barra de cima, ou clicar no expositor da receção. Mostra hoje e ontem: tarefas concluídas, projetos tocados, ficheiros mais mexidos e tokens.
- **Retomar onde paraste:** no painel de um projeto por acabar, copia um resumo (o que estava a meio, o que falta, os ficheiros mexidos e o teu último pedido) pronto a colar no Claude Code.

## Agenda, ritmo e foco

- **Agenda:** calendário do mês com os prazos de todos os projetos, que podes marcar ali mesmo.
- **Ritmo:** minutos ativos por hora e por projeto, dias seguidos e tarefas feitas. Conta blocos de 10 minutos com atividade nas sessões do Claude Code, até 14 dias.
- **Pomodoro:** 25/5 ou 50/10. Durante o foco só és interrompido por pedidos de autorização; o resto chega num resumo no fim.
- **Pesquisa (Ctrl+K):** salta para um projeto, uma sala ou uma ação.
- **Modo cinema:** a câmara passeia sozinha pelos projetos, bom para um segundo ecrã. Abre-se pela pesquisa; sai com Esc.
- **Nota:** no painel do projeto podes deixar um recado para ti. Fica um post-it no monitor da secretária.

## Nas conversas

- **Perguntas por responder:** quando o Claude acaba uma resposta com uma pergunta, ela aparece no balão, no painel do projeto e no botão azul da barra, que as junta todas. Sai quando escreves nessa conversa, quando carregas em “Já tratei disto” ou ao fim de 3 dias.
- **Memória da conversa:** aviso quando a sessão ativa passa de 80% do tamanho a que o Claude Code a costuma resumir. O valor aprende-se com os resumos que já houve; sem nenhum, não há aviso.

## O mundo à volta

- **Cidade dos projetos:** o escritório fica num miradouro e cada edifício alto lá em baixo é um projeto. A altura são as horas de trabalho dos últimos dias, as janelas acesas são as tarefas feitas, a grua aparece enquanto se trabalha, a bandeira quando está concluído, a luz laranja quando precisa de ti e o fumo quando há um erro por resolver. Clicar num edifício abre o projeto. Quando acaba uma tarefa há foguetes por cima do edifício.
- **Tempo lá fora:** céu limpo quando está tudo bem, nublado quando alguém espera por ti, nevoeiro quando um projeto parou a meio, chuva com um erro por resolver, trovoada quando o mesmo erro se repete e arco-íris quando deixa de haver erros. O motivo aparece na planta, ao passar o rato. Não usa meteorologia da internet.
- **Rever o dia:** repete hoje ou ontem em câmara rápida, com quem trabalhou a cada hora e as tarefas que acabaram. Se alguém precisar de ti a meio, volta sozinho ao presente.
- **Farol, “Por onde começo?”:** a torre à beira do rio aponta ao projeto que merece atenção a seguir, com a luz à noite e com o cata-vento de dia. Clicar nela diz qual é, porquê e mais duas alternativas. A ordem é: pedidos à tua espera, perguntas por responder, erros, prazos a 3 dias ou menos e, por fim, o que ficou em pausa há menos tempo.
- **Castelo, a guarda:** o que parou o Claude nos últimos 7 dias: o que esperou por ti e quanto tempo, o que recusaste e o que as regras barraram. Só conta o que o Claude Code deixou escrito. Com alguém à tua espera, a grade desce e sobe uma bandeira.
- **Igreja, o confessionário:** o que o Claude admitiu, no fim das respostas dos últimos dias, que não testou ou não conseguiu confirmar. Cada confissão acende uma vela à porta e fica lá até dizeres que verificaste. O ginásio mostra os testes que correram; aqui está o que ninguém correu.
- **Vida de rua:** a estátua da praça muda de pose quando não estás a olhar, os candeeiros acendem-se um a um ao anoitecer, a roupa dos estendais é recolhida quando chove (menos umas cuecas) e o pombo Correia vai para o trabalho no tejadilho do elétrico às 9h e às 19h. No cais há um pescador com azar: clica nele para puxar a cana. Para lá chegar: Ctrl+K, “Ir à beira-rio”.
- **Passear:** andar pelo escritório em primeira pessoa, com paredes, janelas para a cidade e teto (WASD, rato para olhar, E para falar com alguém, Esc para sair).
- **Conversas:** de vez em quando alguém diz uma frase com factos verdadeiros do seu projeto.
- **Rádio:** música calma composta na hora. Quanto mais gente a trabalhar, mais instrumentos. Também se liga clicando no rádio da sala de estar.
- **Gaivota e golfinhos:** só por graça. A gaivota pousa de vez em quando no escritório (clica nela para a assustar) e, se houver piza, leva uma fatia. Um grupo de golfinhos atravessa o rio aos saltos.
- **Céu e rio:** o sol põe-se por trás da ponte, a lua e as estrelas saem à noite e a luz brilha na água. Os monumentos e as pontes ficam iluminados, e o farol acende-se. De dia, com bom tempo, há balões de ar quente e andorinhas.
- **Postal do dia:** imagem para guardar com o escritório, a cidade e os números de hoje, sem nomes de projetos no resumo.
- **Telejornal:** no largo, atrás do planeamento, um ecrã gigante passa a Pombo TV. O pombo apresentador baralha os papéis e lê notícias inventadas, com diretos à chuva e uma faixa a correr em baixo. Clicar no ecrã abre a emissão em grande. Aí podes reagir: “Que riso” e “Adoro” chamam um pombo cantor numa nuvem de fumo, “Que seca” tira a notícia da emissão. É só para rir: nada ali é verdade.
- **Procurar por ficheiro:** no arquivo, escreve o nome de um ficheiro para veres que conversas lhe mexeram. No painel do projeto, em Detalhes, clicar num ficheiro faz o mesmo.
- **Avisos discretos no painel:** ficheiros que mudaram desde que os testes passaram, comandos esquecidos em segundo plano (também a âmbar na sala de servidores) e PRs por fechar (lista completa no Jornal).
- **Ramo trocado:** aviso quando outra sessão muda o ramo da pasta em que estavas a trabalhar.
- **Dirigível:** cada commit feito e cada PR fundido num projeto passa uma vez a voar em frente à câmara, com o pombo a festejar e a mensagem pintada de lado. Clicar nele abre o projeto. O escritório só lê o que o Git já guarda na pasta do projeto, por isso também conta os commits que fazes à mão; uma fusão feita no site do GitHub só aparece depois do `git pull` (ou `fetch`) seguinte.
- **Roda da sorte:** para quando não sabes por onde pegar. Sorteia um projeto parado e mostra a próxima tarefa dele; quanto mais perto o prazo, maior a fatia.
- **Piza:** ao fim de 90 minutos seguidos a fazer pedidos ao Claude (sem uma pausa de meia hora), um estafeta deixa uma piza à porta da receção para te lembrar de parar. Não aparece durante o foco do pomodoro e desliga-se nas Definições.

Os botões estão no menu *Explorar*, em baixo ao centro, e na pesquisa (Ctrl+K). A cidade e o tempo desligam-se nas Definições.

## Organizar

- **Zonas / salas:** em *Detalhes* dá uma zona ao projeto (ex.: “Mestrado”, “Pessoal”). Cada zona tem o seu grupo de secretárias.
- **Tirar projetos:** passa o rato por cima de um cartão da lista e carrega no ×. Projetos de chats são removidos. Os do Claude Code ficam só escondidos: as sessões não são apagadas, e voltas a mostrá-los em “mostrar escondidos”.
- **Sessões curtas:** projetos do Claude Code com menos de 10 minutos de atividade (ajustável nas Definições; 0 desliga) ficam fora do escritório, a não ser que tenham tarefas ou estejam ativos agora.
- **Arrastar:** agarra um trabalhador e larga-o noutra secretária (de qualquer zona). Se estiver ocupada, trocam.
- **Modo foco:** no painel do projeto; os outros ficam quase invisíveis e a câmara aproxima-se.
- **Abrir no VS Code:** botão no painel (o browser pede confirmação antes de abrir).
- **Linha temporal, tokens e ficheiros mais editados:** separador *Detalhes*. Os tokens são lidos das sessões que o Claude Code já guarda: não há pedidos extra nem custos.

## Personalizar

Clica num trabalhador (ou no cartão da lista) → separador **Personalizar**: nome, função, personagem (12 Kenney Mini Characters ou a personagem “Cores”, onde escolhes pele, cabelo, camisola e calças), acessório (headphones, óculos, boné, caneca, gravata) e cor de destaque. Fica guardado em `data/office.json`.

No separador **Personalizar** também escolhes o objeto da secretária (automático pelo tema do projeto: planeta, router, cartas, livros; troféu quando está tudo feito). Há ainda capacete espacial, gorro e coroa nos acessórios.

No separador **Detalhes** podes mudar o nome do projeto, a zona, o prazo, escondê-lo do escritório ou remover projetos de chats.

## Adicionar um chat

1. Num chat do Claude pede *“adiciona isto ao escritório”* (com a skill *adicionar-ao-escritorio* ativa).
2. Se a pasta do escritório estiver ligada ao Claude (app de desktop → **Adicionar pasta**), o ficheiro vai direto para `inbox/` e aparece sozinho.
3. Senão, o Claude envia-te o `.json`: larga-o em cima da página ou usa **Importar chat**.

Para atualizar, pede outra vez no mesmo chat: o mesmo `id` atualiza o projeto existente.

## Cena 3DGS (opcional)

Se tiveres uma captura Gaussian Splatting de um espaço real (`.spz`, `.ply`, `.splat`, `.ksplat`), copia-a para `public/scenes/` e indica-a em **Definições**. Podes ajustar escala, rotação, virá-la (muitas capturas vêm de pernas para o ar) e esconder o escritório low-poly. A renderização usa a biblioteca [Spark](https://sparkjs.dev).

## Definições

Modo demonstração (projetos fictícios, para mostrar o escritório sem expor as tuas sessões), ciclo dia/noite, pasta do Claude Code (se não estiver em `~/.claude`), janela de dias para considerar um projeto ativo (14 por omissão), intervalo de sincronização balões ligados/desligados, a gata e a decoração da época (Natal, 25 de Abril, Santos Populares e Halloween; automática pela data, fixa ou nenhuma).

## Diagnóstico

Se as tarefas não aparecerem, abre <http://localhost:4321/api/diagnostico>. Mostra só que tipos de entradas e ferramentas existem nas sessões (sem o conteúdo das conversas), para se perceber o formato.

## Estrutura

```
server.js            servidor local (sem dependências)
public/              página, código 3D, modelos, fontes, bibliotecas
inbox/               ficheiros .json de chats a importar
data/office.json     personalizações e projetos de chats (criado ao arrancar)
docs/                formato de importação e exemplo
```

## Créditos

- Mobiliário: [Kenney — Furniture Kit](https://kenney.nl/assets/furniture-kit), CC0
- Personagens: [Kenney — Mini Characters](https://kenney.nl/assets/mini-characters), CC0; personagem “Cores” de [Quaternius](https://quaternius.com), CC0
- Fotografias do telejornal: domínio público, lista em [CREDITOS.md](public/img/noticias/CREDITOS.md)
- Sardinha do pescador: fotografia CC0, em [CREDITOS.md](public/img/cidade/CREDITOS.md)
- Pombo cantor: recortado de um [vídeo de Memeye](https://www.youtube.com/watch?v=Oc3qPLJ12-Y), que o publicou como livre para edição; não é CC0
- [three.js](https://threejs.org) (MIT) e [Spark](https://sparkjs.dev) (MIT)
- Fontes Space Grotesk e JetBrains Mono (SIL OFL 1.1)
