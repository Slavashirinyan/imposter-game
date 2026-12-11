import json, secrets, sys
from base_dictionary import WORDS as BASE_WORDS
R = secrets.SystemRandom()
from pathlib import Path
CATEGORIES = ['Еда', 'Животные', 'Места', 'Предметы', 'Профессии', 'Спорт']
def valid_entry(entry):
    def valid_text(value):
        return isinstance(value, str) and bool(value.strip()) and len(value) <= 100
    if isinstance(entry, str):
        return valid_text(entry)
    return (isinstance(entry, dict) and set(entry) == {"word", "hint"}
            and valid_text(entry["word"]) and valid_text(entry["hint"]))

def load_words():
    bundled = Path(__file__).resolve().with_name('dictionary.json')
    candidates = [Path(sys.executable).resolve().with_name('dictionary.json'), bundled] if getattr(sys, 'frozen', False) else [bundled]
    for path in candidates:
        try:
            if path.stat().st_size > 2_000_000: continue
            data = json.loads(path.read_text(encoding='utf-8'))
            if set(data) != set(CATEGORIES): continue
            if any(not isinstance(v,list) or not v or len(v)>10000 or any(not valid_entry(w) for w in v) for v in data.values()): continue
            return data
        except (OSError, ValueError, TypeError): pass
    return BASE_WORDS
state = {}
local_room = None
local_tokens = {}
def local_dispatch(q):
    global local_room, local_tokens
    from authoritative import Room, Rejected
    op=q['op']
    if op=='room_create':
        local_room=Room(q['code'], test=q.get('test') is True); local_tokens={}
        token=local_room.join(q['name']); local_tokens[0]=token
        return {'id':0}
    if local_room is None: raise Rejected('no room')
    if op=='room_join':
        token=local_room.join(q['name']); i=local_room.identity(token); local_tokens[i]=token; return {'id':i}
    if op=='room_presence':
        i=q['id']; local_room.presence(local_tokens[i],q['on'])
        if not q['on'] and local_room.phase=='lobby' and i!=0:
            del local_room.players[i]; del local_room.tokens[local_tokens.pop(i)]
        return {}
    if op=='room_action':
        pack = q.get('dictionary') if q['id'] == local_room.host and q['message'].get('t') == 'start' else None
        local_room.action(local_tokens[q['id']],q['message'], dictionary=(pack['words'] or BASE_WORDS) if pack else None, revision=pack['rev'] if pack else 'base')
        if local_room.phase=='lobby':
            for i in list(local_room.players):
                if not local_room.players[i]['on'] and i!=0:
                    del local_room.players[i]; del local_room.tokens[local_tokens.pop(i)]
        return {}
    if op=='room_views':
        return {'views':[local_room.view(local_tokens[i]) for i in local_room.players if local_room.players[i]['on']]}
    raise Rejected('unknown room operation')

def dispatch(q):
    global state
    op=q['op']
    if op.startswith('room_'): return local_dispatch(q)
    if op=='views':
        requests=q['requests']
        if not isinstance(requests,list) or len(requests)>12 or any(r.get('op')!='view' for r in requests): raise ValueError('Invalid views')
        return {'views':[dispatch(r) for r in requests]}
    if op=='start':
        WORDS=load_words()
        ids=q['ids']; assert 3<=len(ids)<=12 and len(set(ids))==len(ids)
        cat=R.choice(list(WORDS)) if q['cat']=='*' else q['cat']
        entry=q.get('fixed') or R.choice(WORDS[cat]); mode=q.get('mode')
        word=entry if isinstance(entry,str) else entry['word']
        all_imps=mode=='all' or (mode!='normal' and R.randrange(100)<12)
        imps=ids[:] if all_imps else R.sample(ids,min(max(1,int(q['n'])),(len(ids)-1)//2))
        order=ids[:]; R.shuffle(order)
        state=dict(cat=cat,word=word,imps=imps,all=all_imps,ids=ids)
        return {'order':order}
    if op=='reset': state={}; return {}
    if not state: return {'imp':False,'word':'','cat':'','imps':[]}
    if op=='view':
        imp=q['id'] in state['imps']; end=q.get('end',False)
        return dict(imp=imp,word=state['word'] if end or (q.get('active') and not imp) else '',cat=state['cat'] if not imp or q.get('hint') or state['all'] else '',imps=state['imps'] if end else [])
    if op=='tally': return {'all':state['all'],'imp':q['id'] in state['imps']}
    if op=='guess': return {'ok':str(q['text']).lower().replace('ё','е').strip()==state['word'].lower().replace('ё','е').strip()}
    raise ValueError('Unknown operation')
def request(raw):
    try: return json.dumps({'ok':True,'data':dispatch(json.loads(raw))},ensure_ascii=False)
    except Exception: return json.dumps({'ok':False,'error':'Round engine rejected request'})
if __name__=='__main__':
    sys.stdin.reconfigure(encoding='utf-8')
    sys.stdout.reconfigure(encoding='utf-8')
    for line in sys.stdin:
        print(request(line),flush=True)
