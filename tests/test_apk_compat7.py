import io
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import check_apk_compat as check


class AndroidSigning(unittest.TestCase):
    def setUp(self):
        network = patch.object(check, 'urlopen', side_effect=lambda *a, **kw: io.BytesIO(b'apk'))
        self.fetch = network.start()
        self.addCleanup(network.stop)
        output = patch('builtins.print')
        self.log = output.start()
        self.addCleanup(output.stop)

    def test_compare_both_releases(self):
        with patch.object(check, 'certificate', return_value=b'cert') as read:
            check.compare('apksigner', 'app.apk')
            self.assertEqual(read.call_count, 3)
            self.assertEqual(self.fetch.call_count, 2)
            for tag, call in zip(('v0.5.0-beta.6', 'v0.5.5-beta.6'), self.fetch.call_args_list):
                self.assertIn('/' + tag + '/', call.args[0].full_url)

    def test_different_certificate(self):
        with patch.object(check, 'certificate', side_effect=[b'a', b'a', b'b']):
            with self.assertRaisesRegex(SystemExit, 'differs from v0.5.5-beta.6'):
                check.compare('apksigner', 'app.apk')

    def test_no_network_before_current_apk_verifies(self):
        with patch.object(check, 'certificate', side_effect=RuntimeError('invalid')):
            with self.assertRaisesRegex(SystemExit, 'Could not verify Beta 7'):
                check.compare('apksigner', 'app.apk')
        self.fetch.assert_not_called()

    def test_invalid_legacy_apk_stops_the_release(self):
        error = check.subprocess.CalledProcessError(1, 'java')
        with patch.object(check, 'certificate', side_effect=[b'valid', error]):
            with self.assertRaisesRegex(SystemExit, 'Could not verify v0.5.0-beta.6'):
                check.compare('apksigner', 'app.apk')
        self.assertEqual(self.fetch.call_count, 1)

    def test_missing_legacy_download(self):
        self.fetch.side_effect = OSError
        with patch.object(check, 'certificate', return_value=b'cert'):
            check.compare('apksigner', 'app.apk')
        self.assertEqual(self.fetch.call_count, 4)
        self.assertEqual(sum('::warning::' in str(x) for x in self.log.call_args_list), 2)

    def test_certificate_ignores_console_text(self):
        with TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            jar = root / 'lib' / 'apksigner.jar'
            jar.parent.mkdir()
            tool = root / 'apksigner'
            apk = root / 'test app.apk'
            for f in (tool, apk, jar):
                f.touch()

            def java(cmd, **kwargs):
                self.assertTrue(kwargs['check'])
                self.assertEqual(cmd[:3], ['java', '-cp', str(jar)])
                self.assertEqual(cmd[-2], str(apk))
                self.assertIn('getSignerCertificates()', Path(cmd[3]).read_text())
                Path(cmd[-1]).write_bytes(b'binary certificate')
                return check.subprocess.CompletedProcess(cmd, 0, stdout='V2 Signer: unrelated text')

            with patch.object(check.subprocess, 'run', side_effect=java):
                self.assertEqual(check.certificate(tool, apk), b'binary certificate')
            with patch.object(check.subprocess, 'run'), self.assertRaisesRegex(RuntimeError, 'no signing certificate'):
                check.certificate(tool, apk)
            jar.unlink()
            with self.assertRaisesRegex(RuntimeError, 'missing'):
                check.certificate(tool, apk)

