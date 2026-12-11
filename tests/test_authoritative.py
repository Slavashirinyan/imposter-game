import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'backend'))
from authoritative import Room,Rejected
class TestRoom(unittest.TestCase):
 def setUp(self):
  self.r=Room('1234'); self.a,self.b,self.c=[self.r.join(n) for n in ('A','B','C')]
 def test_security(self):
  r=self.r
  with self.assertRaises(Rejected): r.action(self.b,{'t':'start'})
  r.action(self.a,{'t':'start','fixed':'injected','mode':'all'})
  for t in (self.a,self.b,self.c):
   v=r.view(t); self.assertEqual(v['imps'],[]); self.assertEqual(v['word'],'' if v['imp'] else r.word)
  with self.assertRaises(Rejected): r.view('fake')
  with self.assertRaises(Rejected): r.action(self.b,{'t':'force'})
  r.action(self.a,{'t':'toVote'}); r.action(self.b,{'t':'vote','id':0})
  with self.assertRaises(Rejected): r.action(self.b,{'t':'vote','id':2})
  with self.assertRaises(Rejected): r.action(self.c,{'t':'vote','id':2})
  r.action(self.a,{'t':'vote','id':1}); r.action(self.c,{'t':'vote','id':0}); self.assertIn(r.phase,('end','guess'))
 def test_isolation(self):
  self.r.action(self.a,{'t':'start'}); other=Room('1235'); t=other.join('D'); self.assertEqual(other.view(t)['word'],''); v=self.r.view(self.a); v['players'].clear(); self.assertEqual(len(self.r.players),3)
 def test_reconnect(self):
  self.r.action(self.a,{'t':'start'}); before=self.r.view(self.b); self.r.presence(self.b,False); self.r.presence(self.b,True); self.assertEqual(before['imp'],self.r.view(self.b)['imp']); self.assertEqual(before['word'],self.r.view(self.b)['word'])
if __name__=='__main__': unittest.main()
