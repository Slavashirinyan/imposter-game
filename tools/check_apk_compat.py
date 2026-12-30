"""Compare release signing certificates. Never install or run downloaded APKs."""
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen
from shutil import copyfileobj
from http.client import HTTPException


# Android Build Tools 35/36 use "Signer #1", 37 also uses "V3.0 Signer:".
# This app uses one unrotated release certificate. Never substitute the
# source stamp, a public-key hash or a certificate from a signing lineage.
CERT = re.compile(
    r"(?:Signer #\d+:?|Signer:|V3\.0 Signer:)\s+"
    r"certificate SHA-256 digest:\s*([0-9a-fA-F]{64})"
)


def parse_signers(report):
    keys = set()
    for line in report.splitlines():
        line = line.strip()
        if line.startswith(("Source Stamp Signer:", "Source Stamp Signer ")):
            continue
        if "certificate SHA-256 digest:" not in line:
            continue
        match = CERT.fullmatch(line)
        if not match:
            raise RuntimeError("Unsupported APK signer format or key rotation. Review apksigner verify --print-certs.")
        keys.add(match.group(1).lower())
    if not keys:
        raise RuntimeError("No APK certificate digest. Review apksigner verify --print-certs.")
    return keys


def signers(tool, apk):
    report = subprocess.check_output([tool, "verify", "--print-certs", str(apk)], text=True)
    return parse_signers(report)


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
                except (OSError, HTTPException):
                    continue
                # An unavailable asset is different from an invalid or unreadable APK.
                previous = signers(tool, prior)
                if expected != previous:
                    raise SystemExit(f"::error::Android signing key differs from {tag}. Restore the previous release key.")
                print(f"Signing certificate matches {tag}.")
                break
            else:
                print(f"::warning::Could not verify the previous APK for {tag}. Check its certificate before publishing.")


if __name__ == "__main__":
    compare(*sys.argv[1:])

