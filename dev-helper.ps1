# dev-helper.ps1 - gives the game page the CPU name. Listens on 127.0.0.1 only, writes nothing to disk.
# Run:  powershell -ExecutionPolicy Bypass -File dev-helper.ps1   (keep the window open while you play)
$port   = 47831
$origin = '*'   # optionally put your site origin here, e.g. 'https://user.github.io'
$cpu  = ((Get-CimInstance Win32_Processor | Select-Object -First 1).Name).Trim()
$json = [Text.Encoding]::UTF8.GetBytes((@{ cpu = $cpu } | ConvertTo-Json -Compress))
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://127.0.0.1:$port/")
$l.Start()
Write-Host "Helper started. CPU: $cpu"
try {
  while ($l.IsListening) {
    $c = $l.GetContext(); $r = $c.Response
    $r.Headers.Add('Access-Control-Allow-Origin', $origin)
    $r.Headers.Add('Access-Control-Allow-Private-Network', 'true')
    $r.Headers.Add('Access-Control-Allow-Methods', 'GET')
    if ($c.Request.HttpMethod -eq 'OPTIONS') { $r.StatusCode = 204 }
    else { $r.ContentType = 'application/json'; $r.OutputStream.Write($json, 0, $json.Length) }
    $r.Close()
  }
} finally { $l.Stop() }
