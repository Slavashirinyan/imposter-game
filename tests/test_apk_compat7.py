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

    def test_build_tools_35_36_37(self):
        for label in ('Signer #1', 'Signer:', 'V3.0 Signer:', 'Signer #1:'):
            report = f'{label} certificate SHA-256 digest: ' + 'A1'*32 + '\r\n'
            self.assertEqual(check.parse_signers(report), {'a1'*32})

    def test_stamp_is_not_signer(self):
        for stamp in ('Source Stamp Signer:', 'Source Stamp Signer'):
            noise = (stamp + ' certificate SHA-256 digest: ' + 'a'*64 + '\n'
                     + 'Signer #1 public key SHA-256 digest: ' + 'c'*64 + '\n')
            with self.assertRaises(RuntimeError):
                check.parse_signers(noise)
            report = noise + 'V3.0 Signer: certificate SHA-256 digest: ' + 'b'*64
            self.assertEqual(check.parse_signers(report), {'b'*64})

    def test_unreadable_or_rotated_signer_stops_release(self):
        digest = ' certificate SHA-256 digest: ' + 'a'*64
        ok = 'V3.0 Signer:' + digest + '\n'
        for report in ('', ok[:-2], ok + 'V3.1 Signer:' + digest):
            with self.assertRaises(RuntimeError):
                check.parse_signers(report)
        with patch.object(check, 'urlopen', return_value=io.BytesIO(b'apk')), \
             patch.object(check.subprocess, 'check_output', side_effect=[ok, '???']), \
             patch('builtins.print'), self.assertRaises(RuntimeError):
            check.compare('apksigner', 'app.apk')

    def test_invalid_signature_stops_release(self):
        err = check.subprocess.CalledProcessError(1, 'apksigner')
        with patch.object(check.subprocess, 'check_output', side_effect=err), \
             self.assertRaises(check.subprocess.CalledProcessError):
            check.signers('apksigner', 'bad.apk')
