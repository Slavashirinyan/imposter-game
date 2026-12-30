"""Verify Android release certificates without parsing apksigner console text."""
import hashlib
import subprocess
import sys
from http.client import HTTPException
from pathlib import Path
from shutil import copyfileobj
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen


# Use the very same Android SDK library as the build. Java source-file mode
# keeps this check self-contained for the existing Beta 7 retry workflow.
READER = """\
import com.android.apksig.ApkVerifier;
import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;

class ReadApkCertificate {
    public static void main(String[] args) throws Exception {
        var result = new ApkVerifier.Builder(new File(args[0])).build().verify();
        if (!result.isVerified()) {
            throw new IllegalStateException("APK signature verification failed: " + result.getErrors());
        }
        var certs = result.getSignerCertificates();
        if (certs.size() != 1) {
            throw new IllegalStateException("Expected a single release signer, got " + certs.size());
        }
        var lineage = result.getSigningCertificateLineage();
        if (result.isVerifiedUsingV31Scheme() || (lineage != null && lineage.size() > 1)) {
            throw new IllegalStateException("Signing key rotation requires a manual compatibility review.");
        }
        Files.write(Path.of(args[1]), certs.get(0).getEncoded());
    }
}
"""


def certificate(tool, apk):
    jar = Path(tool).resolve(strict=True).parent / 'lib' / 'apksigner.jar'
    if not jar.is_file():
        raise RuntimeError(f"Android Build Tools missing {jar}")
    with TemporaryDirectory() as scratch:
        src = Path(scratch) / 'ReadApkCertificate.java'
        out = Path(scratch) / 'signer.der'
        src.write_text(READER, encoding='utf-8')
        # The APK is input data only and never appears on the classpath.
        subprocess.run(['java', '-cp', str(jar), str(src), str(Path(apk).resolve(strict=True)),
                        str(out)], check=True, timeout=120)
        if not out.exists() or out.stat().st_size == 0:
            raise RuntimeError('Android SDK returned no signing certificate')
        return out.read_bytes()


def checked(tool, apk, label):
    try:
        value = certificate(tool, apk)
    except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
        raise SystemExit(f"::error::Could not verify {label} with Android apksig. {exc}") from exc
    print(f"{label} certificate SHA-256 {hashlib.sha256(value).hexdigest()}", flush=True)
    return value


def compare(tool, apk):
    expected = checked(tool, apk, "Beta 7")
    with TemporaryDirectory() as cache:
        prior = Path(cache) / "previous.apk"
        for tag in ("v0.5.0-beta.6", "v0.5.5-beta.6"):
            for prefix in ("Imposter", "Bunkro"):
                url = f"https://github.com/Slavashirinyan/imposter-game/releases/download/{tag}/{prefix}-Android.apk"
                try:
                    with urlopen(Request(url, headers={"User-Agent": "Bunkro-Build"}), timeout=30) as response:
                        with prior.open("wb") as dest:
                            copyfileobj(response, dest)
                except (OSError, HTTPException):
                    continue
                # Never downgrade a verification error to a network warning.
                previous = checked(tool, prior, tag)
                if expected != previous:
                    raise SystemExit(f"::error::Android signing certificate differs from {tag}. Check release keys before publishing.")
                print(f"Signing certificate matches {tag}.")
                break
            else:
                print(f"::warning::Could not download the previous APK for {tag}. Verify manually before publishing.")


if __name__ == "__main__":
    compare(*sys.argv[1:])
