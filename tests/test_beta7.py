"""Run against both bundled Python engines with unittest."""
from pathlib import Path
import sys, unittest
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'backend' if (root/'backend').is_dir() else root/'engine'/'src'))
from authoritative import Room, Rejected, PAIRS

class Tests7(unittest.TestCase):
    def start(self,mode,n=5,lang='ru',**opts):
        r=Room('8121')
        self.users=[r.join('P'+str(i)) for i in range(n)]
        r.action(self.users[0],dict(t='start',special=mode,chance=100,lang=lang,**opts))
        self.room=r
        return r
    def ballot(self,count):
        r=self.room
        r.action(self.users[0],dict(t='toVote'))
        ids=[i for i in r.players if i!=r.actor]
        for i,t in enumerate(self.users):
            j=r.actor if i in ids[:count] else next(j for j in ids if j!=i)
            r.action(t,dict(t='vote',id=j))
    def test_jester(self):
        for n,win in [(3,True),(4,False)]:
            r=self.start('jester')
            self.ballot(n)
            self.assertEqual((r.phase,r.jester_win),('end',win))
            self.assertEqual(['show',r.actor] in r.view(self.users[0])['final7']['marks'],win)
            r.action(self.users[0],{'t':'start'})
            self.assertIsNone(r.extra)
            self.assertFalse(r.view(self.users[0])['final7'])
    def test_limits(self):
        for mode,n in [('jester',4),('traitor',5),('twin',4),('mix',4),('unknown',6)]:
            with self.assertRaises(Rejected):self.start(mode,n)
        with self.assertRaises(Rejected):self.start('classic',3,'x')
    def test_retired_mode_rejected(self):
        for n in (6,12):
            with self.assertRaisesRegex(Rejected,'settings'): self.start('traitor',n)
    def test_mix(self):
        from authoritative import SPECIAL_ROLES
        self.assertEqual(set(SPECIAL_ROLES),{'jester','twin'})
        for n in range(5,13):
            r=self.start('mix',n)
            self.assertIn(r.extra,SPECIAL_ROLES)
            for t in self.users:
                v=r.view(t)
                self.assertFalse(v['imps'])
                self.assertNotIn('accomplices',v)
    def test_twin_vote(self):
        r=self.start('twin')
        imp=next(iter(r.imps))
        r.action(self.users[0],dict(t='toVote'))
        for i,t in enumerate(self.users):
            r.action(t,dict(t='vote',id=r.actor if i==imp else imp))
        r.action(self.users[imp],dict(t='guess',text='?'))
        self.assertIn(['twinVote',r.actor],r.view(self.users[0])['final7']['marks'])
    def test_twins(self):
        for lang,pack in PAIRS.items():
            for category,choices in pack.items():
                r=self.start('twin',5,lang,cat=category)
                self.assertNotEqual(r.twin,r.word)
                self.assertEqual(choices[choices.index(r.word)^1],r.twin)
                for i,t in enumerate(self.users):
                    v=r.view(t)
                    self.assertEqual(v['role7'],'')
                    self.assertIsNone(v['final7'])
                    self.assertEqual(v['word'],r.twin if r.actor==i else '' if i in r.imps else r.word)
    def test_legacy(self):
        r=Room('1234')
        users=[r.join(n) for n in 'ABC']
        r.action(users[0],{'t':'start'})
        self.assertIsNone(r.extra)
        self.assertEqual(r.lang,'ru')
        self.assertEqual(r.phase,'play')
