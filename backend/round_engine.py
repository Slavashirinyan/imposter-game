import json, secrets, sys
R = secrets.SystemRandom()
WORDS = {'Еда': ['пицца', 'суши', 'борщ', 'шоколад', 'арбуз', 'пельмени', 'мороженое', 'шаурма', 'блины', 'попкорн', 'сыр', 'манты'], 'Животные': ['пингвин', 'жираф', 'акула', 'ёжик', 'кенгуру', 'сова', 'крокодил', 'панда', 'верблюд', 'дельфин', 'хомяк', 'лев'], 'Места': ['школа', 'аэропорт', 'пляж', 'больница', 'кинотеатр', 'зоопарк', 'библиотека', 'спортзал', 'музей', 'метро', 'цирк', 'базар'], 'Предметы': ['зонт', 'холодильник', 'наушники', 'гитара', 'зеркало', 'рюкзак', 'будильник', 'ножницы', 'телескоп', 'свеча', 'пылесос', 'ковёр'], 'Профессии': ['пожарный', 'космонавт', 'повар', 'стоматолог', 'пилот', 'учитель', 'детектив', 'фермер', 'фокусник', 'блогер', 'таксист', 'судья'], 'Спорт': ['футбол', 'бокс', 'шахматы', 'сёрфинг', 'хоккей', 'теннис', 'бильярд', 'лыжи', 'плавание', 'боулинг', 'борьба', 'бег']}
state = {}
def dispatch(q):
    global state
    op=q['op']
    if op=='start':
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
