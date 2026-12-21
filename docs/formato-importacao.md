# Formato de importação de projetos (chats → escritório)

Um projeto vindo de um chat é um ficheiro `.json`. Pode ser:

- guardado na pasta `inbox/` do escritório (é importado em segundos e depois movido para `inbox/processados/`);
- largado em cima da página do escritório;
- colado em **Importar chat**.

Se o `id` (ou, sem `id`, o `name`) já existir, o projeto é **atualizado** em vez de duplicado.

```json
{
  "id": "slug-estavel-do-projeto",
  "name": "Nome curto do projeto",
  "description": "Uma ou duas frases sobre o que é.",
  "nextStep": "O próximo passo concreto",
  "deadline": "12 jan 2027",
  "tasks": [
    { "title": "Tarefa feita", "status": "completed" },
    { "title": "Tarefa em curso", "status": "in_progress", "activeForm": "A fazer a tarefa" },
    { "title": "Tarefa por fazer", "status": "pending" }
  ],
  "notes": ["Decisões ou restrições importantes"],
  "links": [{ "label": "Repositório", "url": "https://github.com/..." }],
  "chatUrl": "https://claude.ai/chat/...",
  "updatedAt": "2026-12-20T23:00:00Z",
  "worker": { "name": "Ana", "role": "Assistente de chat", "accessory": "headphones" }
}
```

| Campo | Obrigatório | Notas |
|---|---|---|
| `name` | sim | até 80 caracteres |
| `id` | não | identificador estável; sem ele usa-se o nome |
| `tasks[].status` | não | `pending`, `in_progress` ou `completed` (aceita também `feito`, `done`, `doing`, `em curso`) |
| `activeForm` | não | o texto que aparece no balão enquanto a tarefa está em curso |
| `chatUrl` | não | só aceita endereços `https://claude.ai/…` |
| `links[].url` | não | só `http(s)://` |
| `worker` | não | aparência inicial do trabalhador (só é usada na primeira importação) |

Também se pode enviar uma lista `[ {...}, {...} ]` para importar vários projetos de uma vez.

Estado do trabalhador num projeto de chat:

- **A trabalhar** — há uma tarefa `in_progress` e o projeto foi atualizado nos últimos 3 dias
- **Concluído** — todas as tarefas `completed`
- **Em pausa** — há tarefas por acabar
- **Sem tarefas** — lista vazia
