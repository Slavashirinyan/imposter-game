import io
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import check_apk_compat as check

class AndroidSigning(unittest.TestCase):
    def test_release_comparison(self):
        stamp="Signer #1 certificate SHA-256 digest: "+"a"*64+"\n"
        with patch.object(check, "urlopen", side_effect=lambda *a,**kw:io.BytesIO(b'apk')), \
             patch.object(check.subprocess,"check_output",return_value=stamp) as run, \
             patch('builtins.print'):
            check.compare('apksigner','app.apk')
            self.assertEqual(run.call_count,3)
            run.side_effect=[stamp, stamp.replace("a"*64,"b"*64)]
            with self.assertRaises(SystemExit):
                check.compare('apksigner','app.apk')
    def test_missing_legacy_download(self):
        with patch.object(check, "urlopen", side_effect=OSError), \
             patch.object(check,"signers",return_value={'old'}),patch('builtins.print') as out:
            check.compare('apksigner','app.apk')
            self.assertEqual(sum('::warning::' in str(x) for x in out.call_args_list),2)
