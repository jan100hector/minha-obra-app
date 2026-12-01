# Simula a API do Gemini e o PostgREST do Supabase para testes locais
import json, re, sys, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from datetime import datetime, timezone
DB={'zp_conversations':[], 'zp_messages':[]}; seq=[0]; CALLS=[]
def now(): return datetime.now(timezone.utc).isoformat()
def filt(rows, q):
    for k,v in q.items():
        if k in ('select','order','limit'): continue
        op,val=v.split('.',1)
        if op=='eq': rows=[r for r in rows if str(r.get(k)).lower()==val.lower()]
        elif op=='gte': rows=[r for r in rows if r.get(k,'')>=val]
    return rows
class H(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def _send(self,code,obj,headers=None):
        b=json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type','application/json')
        for k,v in (headers or {}).items(): self.send_header(k,v)
        self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def parse(self):
        u=urllib.parse.urlparse(self.path); q={k:v[0] for k,v in urllib.parse.parse_qs(u.query).items()}
        return u.path,q
    def body(self):
        n=int(self.headers.get('Content-Length') or 0); return json.loads(self.rfile.read(n) or b'null')
    def do_POST(self):
        path,q=self.parse()
        if 'generateContent' in path:
            b=self.body(); CALLS.append(b)
            if self.headers.get('x-goog-api-key')!='test-key': return self._send(403,{'error':{'message':'bad key'}})
            last=b['contents'][-1]['parts']; img=any('inline_data' in p for p in last)
            txt=[p.get('text','') for p in last if 'text' in p][0]
            reply=f"**Resposta de teste.** Recebi: _{txt[:40]}_\n\n- Histórico com {len(b['contents'])-1} mensagens anteriores\n- Foto: {'sim' if img else 'não'}\n1. Passo um\n2. Passo dois"
            return self._send(200,{'candidates':[{'content':{'parts':[{'text':reply}]}}]})
        t=path.split('/')[-1]; b=self.body()
        if t=='zp_conversations': b.setdefault('created_at',now()); b.setdefault('updated_at',now()); DB[t].append(b)
        else: seq[0]+=1; b['id']=seq[0]; b['created_at']=now(); b.setdefault('has_image',False); DB[t].append(b)
        return self._send(201,{})
    def do_GET(self):
        path,q=self.parse()
        if path=='/__calls': return self._send(200,{'calls':CALLS,'db':DB})
        t=path.split('/')[-1]; rows=filt(DB[t],q)
        if q.get('order','').startswith('updated_at.desc'): rows=sorted(rows,key=lambda r:r['updated_at'],reverse=True)
        if self.headers.get('Prefer')=='count=exact': return self._send(200,rows[:1],{'Content-Range':f'0-0/{len(rows)}'})
        sel=q.get('select','*').split(',')
        if sel!=['*']: rows=[{k:r.get(k) for k in sel} for r in rows]
        return self._send(200,rows)
    def do_PATCH(self):
        path,q=self.parse(); t=path.split('/')[-1]; b=self.body()
        for r in filt(DB[t],q): r.update(b)
        return self._send(204,{})
    def do_DELETE(self):
        path,q=self.parse(); t=path.split('/')[-1]; rm=filt(DB[t],q)
        DB[t]=[r for r in DB[t] if r not in rm]
        if t=='zp_conversations':
            ids={r['id'] for r in rm}; DB['zp_messages']=[m for m in DB['zp_messages'] if m['conversation_id'] not in ids]
        return self._send(204,{})
ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),H).serve_forever()
