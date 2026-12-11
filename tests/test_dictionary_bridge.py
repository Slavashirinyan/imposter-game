import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from round_engine import CATEGORIES, request


class DictionaryBridgeTests(unittest.TestCase):
    def call(self, op, **params):
        r = json.loads(request(json.dumps(dict(op=op, **params))))
        self.assertTrue(r["ok"])
        return r["data"]

    def setUp(self):
        self.call("room_create", code="1234", name="A")
        for name in ["B", "C"]:
            self.call("room_join", name=name)

    def test_updated_words_and_personal_clue(self):
        pack = {"rev":"a"*40, "words":{cat:[{"word":"панда","hint":"бамбук"}] for cat in CATEGORIES}}
        with patch("secrets.SystemRandom.randrange",return_value=12):
            self.call("room_action",id=0,message={"t":"start"},dictionary=pack)
        views = self.call("room_views")["views"]
        self.assertTrue(all(v["dictionaryRev"] == pack["rev"] for v in views))
        self.assertEqual([(v["word"],v["clue"]) for v in views if v["imp"]],[("", "бамбук")])
        self.assertTrue(all(v["word"] == "панда" and not v["clue"] for v in views if not v["imp"]))

    def test_bundled_round_without_download(self):
        self.call("room_action",id=0,message={"t":"start"},dictionary={"rev":"base","words":None})
        self.assertTrue(all(v["dictionaryRev"]=="base" for v in self.call("room_views")["views"]))
