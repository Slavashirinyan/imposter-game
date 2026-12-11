import json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'backend'))
from round_engine import request
class BridgeTest(unittest.TestCase):
 def call(self,op,**kw):
  r=json.loads(request(json.dumps(dict(op=op,**kw)))); self.assertTrue(r['ok'],r); return r['data']
 def test_round(self):
  self.call('room_create',code='TEST',name='Host',test=True)
  for name in ('B','C'): self.call('room_join',name=name)
  self.call('room_action',id=0,message={'t':'start','mode':'all','fixed':'test'})
  views=self.call('room_views')['views']; self.assertEqual(len(views),3)
  self.assertTrue(all(v['imp'] and not v['word'] and not v['imps'] for v in views))
  self.call('room_action',id=0,message={'t':'toVote'})
  for i in range(3): self.call('room_action',id=i,message={'t':'vote','id':(i+1)%3})
  self.assertTrue(all(v['phase']=='end' and v['word']=='test' for v in self.call('room_views')['views']))
  self.call('room_action',id=0,message={'t':'lobby'})
  self.call('room_presence',id=1,on=False)
  self.assertEqual(self.call('room_join',name='D')['id'],3)
