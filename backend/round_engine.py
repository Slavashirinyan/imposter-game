import json, secrets, sys
R = secrets.SystemRandom()
from pathlib import Path
CATEGORIES = ['Еда', 'Животные', 'Места', 'Предметы', 'Профессии', 'Спорт']
def load_words():
    bundled = Path(__file__).resolve().with_name('dictionary.json')
    candidates = [Path(sys.executable).resolve().with_name('dictionary.json'), bundled] if getattr(sys, 'frozen', False) else [bundled]
    for path in candidates:
        try:
            if path.stat().st_size > 2_000_000: continue
            data = json.loads(path.read_text(encoding='utf-8'))
            if set(data) != set(CATEGORIES): continue
            if any(not isinstance(v,list) or not v or len(v)>10000 or any(not isinstance(w,str) or not w.strip() or len(w)>100 for w in v) for v in data.values()): continue
            return data
        except (OSError, ValueError, TypeError): pass
    raise ValueError('No valid dictionary')
state = {}
def dispatch(q):
    global state
    op=q['op']
    if op=='views':
        requests=q['requests']
        if not isinstance(requests,list) or len(requests)>12 or any(r.get('op')!='view' for r in requests): raise ValueError('Invalid views')
        return {'views':[dispatch(r) for r in requests]}
    if op=='start':
        WORDS=load_words()
        ids=q['ids']; assert 3<=len(ids)<=12 and len(set(ids))==len(ids)
        cat=R.choice(list(WORDS)) if q['cat']=='*' else q['cat']
        word=q.get('fixed') or R.choice(WORDS[cat]); mode=q.get('mode')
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
    for line in sys.stdin:
        print(request(line),flush=True)
