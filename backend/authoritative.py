"""Transport-independent authoritative room. Never expose the Room object to clients."""
import secrets
from copy import deepcopy
from round_engine import load_words

PAIRS={'ru': {'Еда': ['пицца', 'лазанья', 'борщ', 'суп', 'арбуз', 'дыня', 'пельмени', 'манты', 'шоколад', 'конфета', 'мороженое', 'йогурт'], 'Животные': ['крокодил', 'ящерица', 'акула', 'дельфин', 'тигр', 'лев', 'хомяк', 'мышь', 'лошадь', 'зебра', 'орёл', 'ястреб'], 'Места': ['школа', 'университет', 'аэропорт', 'вокзал', 'пляж', 'бассейн', 'кинотеатр', 'театр', 'зоопарк', 'цирк', 'базар', 'магазин'], 'Предметы': ['зонт', 'дождевик', 'самолёт', 'вертолёт', 'гитара', 'скрипка', 'ножницы', 'нож', 'часы', 'будильник', 'свеча', 'фонарь'], 'Профессии': ['врач', 'стоматолог', 'учитель', 'тренер', 'пилот', 'космонавт', 'детектив', 'полицейский', 'повар', 'пекарь', 'актёр', 'режиссёр'], 'Спорт': ['футбол', 'футзал', 'бокс', 'борьба', 'шахматы', 'шашки', 'плавание', 'сёрфинг', 'теннис', 'бадминтон', 'бег', 'марафон']}, 'en': {'Еда': ['pizza', 'lasagna', 'borscht', 'soup', 'watermelon', 'melon', 'dumplings', 'manti', 'chocolate', 'candy', 'ice cream', 'yogurt'], 'Животные': ['crocodile', 'lizard', 'shark', 'dolphin', 'tiger', 'lion', 'hamster', 'mouse', 'horse', 'zebra', 'eagle', 'hawk'], 'Места': ['school', 'university', 'airport', 'train station', 'beach', 'pool', 'cinema', 'theatre', 'zoo', 'circus', 'market', 'shop'], 'Предметы': ['umbrella', 'raincoat', 'plane', 'helicopter', 'guitar', 'violin', 'scissors', 'knife', 'clock', 'alarm clock', 'candle', 'torch'], 'Профессии': ['doctor', 'dentist', 'teacher', 'coach', 'pilot', 'astronaut', 'detective', 'police officer', 'chef', 'baker', 'actor', 'director'], 'Спорт': ['football', 'futsal', 'boxing', 'wrestling', 'chess', 'checkers', 'swimming', 'surfing', 'tennis', 'badminton', 'running', 'marathon']}, 'uz': {'Еда': ['pitsa', 'lazanya', 'borsh', 'sho‘rva', 'tarvuz', 'qovun', 'chuchvara', 'manti', 'shokolad', 'konfet', 'muzqaymoq', 'yogurt'], 'Животные': ['timsoh', 'kaltakesak', 'akula', 'delfin', 'yo‘lbars', 'sher', 'og‘maxon', 'sichqon', 'ot', 'zebra', 'burgut', 'qirg‘iy'], 'Места': ['maktab', 'universitet', 'aeroport', 'vokzal', 'sohil', 'basseyn', 'kinoteatr', 'teatr', 'hayvonot bog‘i', 'sirk', 'bozor', 'do‘kon'], 'Предметы': ['soyabon', 'yomg‘irpo‘sh', 'samolyot', 'vertolyot', 'gitara', 'skripka', 'qaychi', 'pichoq', 'soat', 'budilnik', 'sham', 'fonar'], 'Профессии': ['shifokor', 'tish shifokori', 'o‘qituvchi', 'murabbiy', 'uchuvchi', 'kosmonavt', 'izquvar', 'politsiyachi', 'oshpaz', 'novvoy', 'aktyor', 'rejissyor'], 'Спорт': ['futbol', 'futzal', 'boks', 'kurash', 'shaxmat', 'shashka', 'suzish', 'syorfing', 'tennis', 'badminton', 'yugurish', 'marafon']}}

SPECIAL_ROLES = ('jester', 'twin')
MIN_PLAYERS = {'classic': 3, 'mix': 5, **{k: 5 for k in SPECIAL_ROLES}}

class Rejected(ValueError): pass

class Room:
    def __init__(self, code, test=False):
        self.extra=None; self.actor=None; self.twin=''; self.lang='ru'; self.ballot_order=[]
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
        # Never send a role or the other word to uninvolved players.
        v.update(role7='',final7=None,lang=self.lang)
        if self.phase not in ('lobby','end') and active and i==self.actor:
            if self.extra=='twin': v['word']=self.twin
            elif self.extra=='jester': v['role7']='jester'
        if end:
            v['final7']=self.protocol()
        return v
    def protocol(self):
        ballot={int(j):k for j,k in getattr(self,'last_ballot',{}).items()}
        counts={i:list(ballot.values()).count(i) for i in self.order}
        marks=[]
        def mark(kind,i): marks.append([kind,i])
        if not self.all:
            for i in sorted(self.imps):
                if not counts.get(i) and self.players[i]['on']: mark('bluff',i)
            found=[i for i,j in ballot.items() if j in self.imps and i not in self.imps]
            if len(found)==1: mark('sleuth',found[0])
            top=max(counts.values(),default=0)
            leaders=[j for j in counts if counts[j]==top]
            if top and len(leaders)==1:
                j=leaders[0]
                if j not in self.imps and (j!=self.actor or self.extra=='twin'): mark('suspect',j)
                if top>=2 and self.ballot_order and ballot.get(self.ballot_order[-1])==j: mark('follow',self.ballot_order[-1])
            if self.guesser!=None and self.winner_imp: mark('last',self.guesser)
            if self.extra=='twin' and self.actor in found: mark('twinVote',self.actor)
            if getattr(self,'jester_win',False): mark('show',self.actor)
        return dict(extra=self.extra,actor=self.actor,twin=self.twin,marks=marks)
    def action(self,token,m, *, dictionary=None, revision="base"):
        i=self.identity(token); p=self.players[i]; boss=i==self.host
        if not p['on'] or not isinstance(m,dict): raise Rejected('action')
        t=m.get('t'); ph=self.phase
        if t=='start' and boss and ph in ('lobby','end'):
            ids = [j for j, player in self.players.items() if player['on']]
            lang=m.get('lang','ru'); mode=m.get('special','classic'); chance=m.get('chance',25)
            if lang not in ('ru','en','uz') or not isinstance(mode,str) or mode not in MIN_PLAYERS or len(ids)<MIN_PLAYERS[mode] or type(chance)!=int or not 0<=chance<=100: raise Rejected('settings')
            words = dictionary if dictionary is not None else load_words()
            if lang!='ru' and (dictionary is None or revision=='base'): words=PAIRS[lang]
            cat, n, hint = m.get('cat','*'), m.get('n',1), m.get('hint',True)
            if len(ids)<3 or not isinstance(cat,str) or (cat!='*' and cat not in words) or type(n)!=int or n not in (1,2) or type(hint)!=bool: raise Rejected('settings')
            r = secrets.SystemRandom()
            self.extra=self.actor=None; self.twin=''; self.jester_win=False; self.lang=lang; self.ballot_order=[]
            if mode!='classic' and r.randrange(100)<chance:
                self.extra=r.choice(SPECIAL_ROLES) if mode=='mix' else mode
            self.cat = r.choice(list(words)) if cat == '*' else cat
            entry = r.choice(words[self.cat])
            self.word = entry if isinstance(entry, str) else entry['word']
            self.clue = '' if isinstance(entry, str) else entry['hint']
            self.dictionary_rev = revision
            self.all = not self.extra and r.randrange(100) < 12
            self.imps = set(ids if self.all else r.sample(ids, min(n,(len(ids)-1)//2)))
            self.last_ballot={}; self.winner_imp=None
            self.order = ids[:]
            r.shuffle(self.order)
            if self.test:
                if m.get('fixed'): self.word=str(m['fixed'])[:100]
                if m.get('mode') in ('all','normal'):
                    self.all=m['mode']=='all'; self.imps=set(ids if self.all else r.sample(ids,min(n,(len(ids)-1)//2)))
            if self.extra and not self.all:
                self.actor=r.choice([j for j in ids if j not in self.imps])
                if self.extra=='twin':
                    pairs=PAIRS[lang][self.cat]
                    idx=r.randrange(len(pairs))
                    self.word=pairs[idx]; self.twin=pairs[idx^1]; self.clue=''
            else: self.extra=None
            for j,q in self.players.items(): q['in']=j in ids
            self.turn=0; self.votes={}; self.log=[]; self.guesser=None; self.result=''; self.hint=hint; self.phase='play'
        elif t=='lobby' and boss and ph=='end':
            self.extra=self.actor=None; self.twin=''; self.phase='lobby'; self.word=self.cat=self.result=''; self.imps=set(); self.order=[]; self.votes={}; self.guesser=None; self.all=False
            for q in self.players.values(): q['in']=False
        elif t=='chat':
            x=self.message(m,200); self.ck+=1; self.chat.append(dict(k=self.ck,id=i,n=p['name'],x=x)); self.chat=self.chat[-100:]
        elif t=='say' and ph=='play' and p['in'] and self.current()==i:
            self.log.append(dict(n=p['name'],x=self.message(m,100),c=True)); self.advance()
        elif t=='skip' and ph=='play' and (boss or (p['in'] and self.current()==i)):
            self.log.append(dict(n=self.players[self.current()]['name'],x='сказано вслух' if self.current()==i else 'ход пропущен',c=True)); self.advance()
        elif t=='toVote' and boss and ph=='play': self.phase='vote'; self.votes={}; self.ballot_order=[]
        elif t=='vote' and ph=='vote' and p['in'] and i not in self.votes:
            j=m.get('id');
            if type(j)!=int or j==i or j not in self.players or not self.players[j]['in']: raise Rejected('vote')
            self.ballot_order.append(i); self.votes[i]=j; self.check()
        elif t=='force' and boss and ph=='vote': self.tally()
        elif t=='force' and boss and ph=='guess': self.finish(False,'Импостер не ответил.')
        elif t=='guess' and ph=='guess' and i==self.guesser:
            norm=lambda x:x.casefold().replace('ё','е').replace('‘',chr(39)).replace('’',chr(39)).replace('ʻ',chr(39)).strip(); ok=norm(self.message(m,100))==norm(self.word); self.finish(ok,'Он угадал слово.' if ok else 'Он пойман и не угадал слово.')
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
        self.last_ballot=dict(self.votes)
        self.votes={}
        if c and self.all: self.phase='end'; self.result='Все были импостерами!'; return
        w=[j for j,n in c.items() if n==max(c.values())]
        if len(w)!=1: self.phase='play'; self.log.append(dict(n='Голосование',x='ничья, играем дальше')); return
        j=w[0]
        if self.extra=='jester' and self.actor==j:
            possible=sum(1 for i,p in self.players.items() if i!=j and p['in'] and (p['on'] or i in self.last_ballot))
            self.jester_win=possible//2<c[j]<possible and self.players[j]['on']
            self.finish(True,'Шут выиграл лично.' if self.jester_win else 'Шут разоблачён.')
            return
        if j in self.imps: self.phase='guess'; self.guesser=j; self.log.append(dict(n='Голосование',x=self.players[j]['name']+' — импостер!'))
        else: self.finish(True,'Выгнали мирного: '+self.players[j]['name']+'.')
    def finish(self,win,why): self.winner_imp=bool(win); self.phase='end'; self.result=('Победа импостера! ' if win else 'Победа мирных! ')+why
