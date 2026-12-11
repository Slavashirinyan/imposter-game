"""Transport-independent authoritative room. Never expose the Room object to clients."""
import secrets
from copy import deepcopy
from round_engine import load_words

class Rejected(ValueError): pass

class Room:
    def __init__(self, code, test=False):
        self.test=test; self.code=code; self.players={}; self.tokens={}; self.host=None; self.next_id=0; self.phase='lobby'
        self.order=[]; self.turn=0; self.votes={}; self.chat=[]; self.log=[]; self.ck=0
        self.word=''; self.cat=''; self.imps=set(); self.all=False; self.guesser=None; self.result=''; self.hint=True
    def join(self,name):
        if not isinstance(name,str) or not name.strip() or len(name)>16 or len(self.players)>=12: raise Rejected('join')
        i=self.next_id; self.next_id+=1; token=secrets.token_urlsafe(32)
        self.players[i]={'id':i,'name':name.strip(),'on':True,'in':False}; self.tokens[token]=i
        if self.host is None: self.host=i
        return token
    def identity(self,token):
        if not isinstance(token,str) or token not in self.tokens: raise Rejected('identity')
        return self.tokens[token]
    def current(self): return self.order[self.turn%len(self.order)] if self.order else None
    def advance(self):
        for _ in self.order:
            self.turn+=1
            if self.players[self.current()]['on']: break
    def presence(self,token,on):
        i=self.identity(token); self.players[i]['on']=bool(on)
        if not on and self.phase=='play' and self.current()==i: self.advance()
        if self.phase=='vote': self.check()
    def view(self,token):
        i=self.identity(token); p=self.players[i]; end=self.phase=='end'; active=p['in']; imp=active and i in self.imps
        v=deepcopy(dict(code=self.code,phase=self.phase,you=i,in_=active,imp=imp,word=self.word if end or (active and not imp) else '',cat=self.cat if end or (active and (not imp or self.hint or self.all)) else '',players=list(self.players.values()),turn=self.current(),log=self.log[-40:],chat=self.chat[-60:],voted=list(self.votes),guesser=self.guesser,result=self.result,imps=sorted(self.imps) if end else [],isHost=i==self.host))
        v['in']=v.pop('in_')
        v['clue'] = getattr(self,'clue','') if imp and (self.hint or self.all) else ''
        v['dictionaryRev'] = getattr(self,'dictionary_rev','base')
        return v
    def action(self,token,m, *, dictionary=None, revision="base"):
        i=self.identity(token); p=self.players[i]; boss=i==self.host
        if not p['on'] or not isinstance(m,dict): raise Rejected('action')
        t=m.get('t'); ph=self.phase
        if t=='start' and boss and ph=='lobby':
            ids = [j for j, player in self.players.items() if player['on']]
            words = dictionary if dictionary is not None else load_words()
            cat, n, hint = m.get('cat','*'), m.get('n',1), m.get('hint',True)
            if len(ids)<3 or not isinstance(cat,str) or (cat!='*' and cat not in words) or type(n)!=int or n not in (1,2) or type(hint)!=bool: raise Rejected('settings')
            r = secrets.SystemRandom()
            self.cat = r.choice(list(words)) if cat == '*' else cat
            entry = r.choice(words[self.cat])
            self.word = entry if isinstance(entry, str) else entry['word']
            self.clue = '' if isinstance(entry, str) else entry['hint']
            self.dictionary_rev = revision
            self.all = r.randrange(100) < 12
            self.imps = set(ids if self.all else r.sample(ids, min(n,(len(ids)-1)//2)))
            self.order = ids[:]
            r.shuffle(self.order)
            if self.test:
                if m.get('fixed'): self.word=str(m['fixed'])[:100]
                if m.get('mode') in ('all','normal'):
                    self.all=m['mode']=='all'; self.imps=set(ids if self.all else r.sample(ids,min(n,(len(ids)-1)//2)))
            for j,q in self.players.items(): q['in']=j in ids
            self.turn=0; self.votes={}; self.log=[]; self.guesser=None; self.result=''; self.hint=hint; self.phase='play'
        elif t=='lobby' and boss and ph=='end':
            self.phase='lobby'; self.word=self.cat=self.result=''; self.imps=set(); self.order=[]; self.votes={}; self.guesser=None; self.all=False
            for q in self.players.values(): q['in']=False
        elif t=='chat':
            x=self.message(m,200); self.ck+=1; self.chat.append(dict(k=self.ck,id=i,n=p['name'],x=x)); self.chat=self.chat[-100:]
        elif t=='say' and ph=='play' and p['in'] and self.current()==i:
            self.log.append(dict(n=p['name'],x=self.message(m,100),c=True)); self.advance()
        elif t=='skip' and ph=='play' and (boss or (p['in'] and self.current()==i)):
            self.log.append(dict(n=self.players[self.current()]['name'],x='сказано вслух' if self.current()==i else 'ход пропущен',c=True)); self.advance()
        elif t=='toVote' and boss and ph=='play': self.phase='vote'; self.votes={}
        elif t=='vote' and ph=='vote' and p['in'] and i not in self.votes:
            j=m.get('id');
            if type(j)!=int or j==i or j not in self.players or not self.players[j]['in']: raise Rejected('vote')
            self.votes[i]=j; self.check()
        elif t=='force' and boss and ph=='vote': self.tally()
        elif t=='force' and boss and ph=='guess': self.finish(False,'Импостер не ответил.')
        elif t=='guess' and ph=='guess' and i==self.guesser:
            norm=lambda x:x.casefold().replace('ё','е').strip(); ok=norm(self.message(m,100))==norm(self.word); self.finish(ok,'Он угадал слово.' if ok else 'Он пойман и не угадал слово.')
        else: raise Rejected('action not allowed')
        self.log=self.log[-100:]
    @staticmethod
    def message(m,limit):
        x=m.get('text');
        if not isinstance(x,str) or not x.strip() or len(x)>limit: raise Rejected('text')
        return x.strip()
    def check(self):
        if self.votes and all(not p['in'] or not p['on'] or i in self.votes for i,p in self.players.items()): self.tally()
    def tally(self):
        c={}
        for j in self.votes.values(): c[j]=c.get(j,0)+1
        self.votes={}
        if c and self.all: self.phase='end'; self.result='Все были импостерами!'; return
        w=[j for j,n in c.items() if n==max(c.values())]
        if len(w)!=1: self.phase='play'; self.log.append(dict(n='Голосование',x='ничья, играем дальше')); return
        j=w[0]
        if j in self.imps: self.phase='guess'; self.guesser=j; self.log.append(dict(n='Голосование',x=self.players[j]['name']+' — импостер!'))
        else: self.finish(True,'Выгнали мирного: '+self.players[j]['name']+'.')
    def finish(self,win,why): self.phase='end'; self.result=('Победа импостера! ' if win else 'Победа мирных! ')+why
