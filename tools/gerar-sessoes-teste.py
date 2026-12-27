# Gera sessões falsas do Claude Code para testar o escritório.
# Uso: python tools/gerar-sessoes-teste.py <pasta>   e depois  CLAUDE_CONFIG_DIR=<pasta> node server.js
# Só apaga uma pasta que este programa tenha criado (tem lá dentro o ficheiro MARCA); qualquer outra com conteúdo é recusada.
import json, os, time, uuid, sys, shutil
from datetime import datetime, timezone, timedelta
MARCA = '.sessoes-de-teste'
root = os.path.abspath(sys.argv[1])
if '.claude' in os.path.realpath(root).lower().replace('\\', '/').split('/'):
    sys.exit('Recusado: isto parece a tua pasta .claude verdadeira.')
if os.path.exists(root) and (not os.path.isdir(root) or os.listdir(root)):
    if not os.path.isfile(os.path.join(root, MARCA)):
        sys.exit('Recusado: a pasta já existe, tem conteúdo e não foi criada por este programa. Escolhe outra.')
    shutil.rmtree(root)
os.makedirs(root, exist_ok=True); open(os.path.join(root, MARCA), 'w').close()
now = datetime.now(timezone.utc)
def ts(mins): return (now - timedelta(minutes=mins)).isoformat().replace('+00:00','Z')
def session(cwd, start_min, end_min, prompts, tools, title=None, branch='main', pending=None, error=False, tur=None, final_text=True):
    enc = cwd.replace(':','-').replace('\\','-').replace('/','-')
    d = os.path.join(root,'projects',enc); os.makedirs(d, exist_ok=True)
    sid = str(uuid.uuid4()); lines=[]; t=start_min
    step = (start_min-end_min)/max(1,len(prompts)+len(tools))
    def base(): return {"cwd":cwd,"sessionId":sid,"gitBranch":branch,"timestamp":ts(t),"uuid":str(uuid.uuid4())}
    for pr in prompts:
        o=base(); o.update(type="user", message={"role":"user","content":pr}); lines.append(o); t-=step
    n=0
    for name, inp in tools:
        n+=1; tid=f"toolu_{n}"
        o=base(); o.update(type="assistant", message={"id":"msg_"+tid+sid[:4],"role":"assistant","content":[{"type":"text","text":"ok"},{"type":"tool_use","id":tid,"name":name,"input":inp}],"usage":{"input_tokens":1200,"output_tokens":340,"cache_read_input_tokens":9000,"cache_creation_input_tokens":500}}); lines.append(o); t-=step
        res = "ok"
        if name=="TaskCreate": res=f"Task #{n} created successfully: {inp['subject']}"
        o=base(); o.update(type="user", message={"role":"user","content":[{"type":"tool_result","tool_use_id":tid,"content":res,"is_error": bool(error and n==len(tools))}]}); lines.append(o)
        if tur and name in tur: o["toolUseResult"]=tur[name]
    t=end_min
    if final_text:
        o=base(); o.update(type="assistant", message={"role":"assistant","content":[{"type":"text","text":"feito"}],"stop_reason":"end_turn"}); lines.append(o)
    for pn,(pname,pinp) in enumerate(pending or []):
        o=base(); o.update(type="assistant", message={"role":"assistant","content":[{"type":"tool_use","id":f"toolu_p{pn}","name":pname,"input":pinp}]}); lines.append(o)
    if title: lines.insert(0, {"type":"summary","summary":title,"leafUuid":"x"})
    f=os.path.join(d,sid+'.jsonl'); open(f,'w',encoding='utf-8').write('\n'.join(json.dumps(l, ensure_ascii=False) for l in lines))
    mt=(now-timedelta(minutes=end_min)).timestamp(); os.utime(f,(mt,mt))
    return sid
def creates(*subs): return [("TaskCreate",{"subject":s,"description":"","activeForm":a}) for s,a in subs]
# 1 sistema solar (ao vivo, tasks ids 1..)
tools = [("TaskCreate",{"subject":"Configurar cena A-Frame base","activeForm":"A configurar a cena A-Frame"}),
 ("TaskCreate",{"subject":"Gerar planetas por código","activeForm":"A gerar os planetas"}),
 ("TaskCreate",{"subject":"Ligar deteção de mãos pela webcam","activeForm":"A ligar a deteção de mãos (MediaPipe)"}),
 ("TaskCreate",{"subject":"Gesto de pinça para agarrar planeta","activeForm":"A programar o gesto de pinça"}),
 ("TaskCreate",{"subject":"Narração por voz sintetizada","activeForm":"A gravar a narração"}),
 ("TaskUpdate",{"taskId":"1","status":"completed"}),("TaskUpdate",{"taskId":"2","status":"completed"}),
 ("TaskUpdate",{"taskId":"3","status":"in_progress"}), ("Edit",{"file_path":"C:/x/planetas-vr/src/maos.js"}), ("Edit",{"file_path":"C:/x/src/maos.js"})]
session(r"C:\Users\teste\Projects\planetas-vr", 50, 1, ["Começa a fase 1 do PLANO.md","Agora liga a webcam"], tools, title="Fase 1 — cena e planetas", pending=[("Task",{"description":"rever"}),("Bash",{"command":"npm install mediapipe"})], final_text=False)
# 2 resumo-prs (pausa, TodoWrite)
session(r"C:\Users\teste\Projects\resumo-prs", 300, 140, ["Cria o esqueleto do resumo de PRs a partir do artifact"], [("TodoWrite",{"todos":[
 {"content":"Migrar o artifact para Vite + React","status":"completed","activeForm":"A migrar o artifact"},
 {"content":"Ligar à API do GitHub","status":"completed","activeForm":"A ligar à API do GitHub"},
 {"content":"Resumo automático de PRs","status":"in_progress","activeForm":"A gerar resumos de PRs"},
 {"content":"Testes e README","status":"pending","activeForm":"A escrever testes"}]})], branch="feat/resumos")
# 3 cartas (done)
session(r"C:\Users\teste\Projects\cartas-tabletop", 2000, 1500, ["Escreve os .md das fases e o AGENTS.md"], creates(("Fase 0 — visão e âmbito","A escrever a fase 0"),("Fase 1 — lobby e salas","A escrever a fase 1"),("AGENTS.md","A escrever o AGENTS.md")) + [("TaskUpdate",{"taskId":str(i),"status":"completed"}) for i in (1,2,3)], title="Planeamento da plataforma de cartas")
# 4 algoritmos (idle)
session(r"C:\Users\teste\Projects\treino-algoritmos", 3, 0.5, ["Explica-me sliding window com o problema 3"], [("Read",{"file_path":"C:/a/solucao.py"}),("Bash",{"command":"python solucao.py --token=abc"})], error=True, final_text=False)
# 5 leilões (paused, older session with tasks + newer w/o)
session(r"C:\Users\teste\Projects\leiloes-online", 6000, 5800, ["Implementa os leilões em tempo real"], creates(("Modelo de leilão em MongoDB","A modelar o leilão"),("Socket.io para licitações","A ligar o Socket.io"),("Deploy no Azure","A fazer deploy no Azure"))+[("TaskUpdate",{"taskId":"1","status":"completed"}),("TaskUpdate",{"taskId":"2","status":"in_progress"})])
# 6 api (ao vivo, a correr testes: vai para o ginásio)
session(r"C:\Users\teste\Projects\api-testes", 30, 0.05, ["Corrige os testes"], [("Bash",{"command":"npm run lint"}),("Edit",{"file_path":"C:/a/api.js"}),("Bash",{"command":"npm test"})], error=True, pending=[("Bash",{"command":"npm test"})], final_text=False)
print("ok")
