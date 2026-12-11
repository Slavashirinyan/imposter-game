$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:USERPROFILE 'ImposterSigning'
$file = Join-Path $dir 'imposter-release.p12'
if (Test-Path $file) { throw "Existing key found at $file. Keep using it." }
$tool = Get-Command keytool.exe -ErrorAction SilentlyContinue
if (!$tool -and $env:JAVA_HOME) {
    $tool = Get-Command (Join-Path $env:JAVA_HOME 'bin/keytool.exe') -ErrorAction SilentlyContinue
}
if (!$tool) { throw 'Install JDK 17, reopen PowerShell, then run again.' }
New-Item -ItemType Directory -Force $dir | Out-Null
& $tool.Source -genkeypair -keystore $file -storetype PKCS12 -alias imposter -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Imposter Game'
if ($LASTEXITCODE -ne 0) { throw 'Key generation failed.' }
Write-Host "Created $file. Back it up on another private drive and keep its password."
