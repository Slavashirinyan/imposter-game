"""Compare release signing certificates. Never install or run downloaded APKs."""
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen
from shutil import copyfileobj
from http.client import HTTPException


def signers(tool, apk):
    report = subprocess.check_output([tool, "verify", "--print-certs", str(apk)], text=True)
    keys = set(re.findall(r"(?m)^Signer #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})\s*$", report))
    if not keys:
        raise RuntimeError("No verified release signer")
    return keys


def compare(tool, apk):
    expected = signers(tool, apk)
    print("Beta 7 signer", *sorted(expected))
    with TemporaryDirectory() as cache:
        prior = Path(cache) / "previous.apk"
        for tag in ("v0.5.0-beta.6", "v0.5.5-beta.6"):
            for prefix in ("Imposter", "Bunkro"):
                url = f"https://github.com/Slavashirinyan/imposter-game/releases/download/{tag}/{prefix}-Android.apk"
                try:
                    with urlopen(Request(url, headers={"User-Agent": "Bunkro-Build"}), timeout=20) as response:
                        with prior.open("wb") as dest:
                            copyfileobj(response, dest)
                    previous = signers(tool, prior)
                except (OSError, HTTPException, subprocess.CalledProcessError, RuntimeError):
                    continue
                if expected != previous:
                    raise SystemExit(f"::error::Android signing key differs from {tag}. Restore the previous release key.")
                print(f"Signing certificate matches {tag}.")
                break
            else:
                print(f"::warning::Could not verify the previous APK for {tag}. Check its certificate before publishing.")


if __name__ == "__main__":
    compare(*sys.argv[1:])

