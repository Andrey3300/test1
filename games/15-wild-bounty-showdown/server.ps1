param([switch]$NoOpen, [int]$Port = 8803)
# Self-contained local-only static server. No admin rights, Python or Internet required.
# This uses TcpListener rather than HTTP.sys to avoid URL reservation requirements.
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot).TrimEnd([char[]]@('\','/'))
$rootPrefix = $root + [System.IO.Path]::DirectorySeparatorChar
$listener = $null
$actualPort = 0
for ($p = $Port; $p -le ($Port + 20); $p++) {
    $tryListener = $null
    try {
        $tryListener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $p)
        $tryListener.Start()
        $listener = $tryListener
        $actualPort = $p
        break
    } catch {
        if ($tryListener) { try { $tryListener.Stop() } catch {} }
    }
}
if (-not $listener) {
    Write-Host 'Could not start a local server on ports 8803-8823.'
    exit 1
}
$url = 'http://127.0.0.1:' + $actualPort + '/'
Write-Host ''
Write-Host 'Wild Bounty Showdown: offline visual research server'
Write-Host ('Open this address in Chrome or Edge: ' + $url)
Write-Host 'No remote game server. Close this window to stop.'
Write-Host ''
if (-not $NoOpen) { try { Start-Process $url } catch { Write-Host 'Open the address above manually.' } }

$types = @{
    '.html'='text/html; charset=utf-8'; '.js'='application/javascript; charset=utf-8';
    '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.php'='application/json; charset=utf-8';
    '.woff'='font/woff'; '.opus'='audio/ogg'; '.gif'='image/gif'; '.wasm'='application/wasm'; '.webm'='video/webm'; '.mp4'='video/mp4'; '.ktx2'='image/ktx2'; '.woff2'='font/woff2'; '.fnt'='application/xml; charset=utf-8'; '.atlas'='text/plain; charset=utf-8'; '.txt'='text/plain; charset=utf-8';
    '.csv'='text/csv; charset=utf-8'; '.png'='image/png'; '.jpg'='image/jpeg';
    '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.svg'='image/svg+xml';
    '.mp3'='audio/mpeg'; '.m4a'='audio/mp4'; '.plist'='application/xml; charset=utf-8'; '.strings'='text/plain; charset=utf-8'; '.ogg'='video/ogg'; '.wav'='audio/wav';
    '.ttf'='font/ttf'; '.xml'='application/xml'; '.zip'='application/zip'
}
function Send-Headers($stream, [string]$status, [string]$type, [long]$length, [string]$extra) {
    $headers = "HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $length`r`nAccept-Ranges: bytes`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nContent-Security-Policy: default-src 'self' blob: data:; connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'`r`nConnection: close`r`n${extra}`r`n"
    [byte[]]$bytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
    $stream.Write($bytes, 0, $bytes.Length)
}
function Send-Short($stream, [string]$status, [string]$text, [bool]$head) {
    [byte[]]$body = [System.Text.Encoding]::UTF8.GetBytes($text)
    Send-Headers $stream $status 'text/plain; charset=utf-8' $body.Length ''
    if (-not $head) { $stream.Write($body, 0, $body.Length) }
}
try {
    while ($true) {
        $client = $null; $stream = $null; $reader = $null; $file = $null
        try {
            $client = $listener.AcceptTcpClient()
            $client.ReceiveTimeout = 5000
            $client.SendTimeout = 30000
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
            $line = $reader.ReadLine()
            if (-not $line -or $line.Length -gt 8192) { continue }
            $parts = $line.Split(' ')
            if ($parts.Length -lt 3) { Send-Short $stream '400 Bad Request' 'Bad request' $false; continue }
            $method = $parts[0].ToUpperInvariant()
            $head = ($method -eq 'HEAD')
            $range = ''
            $headerLength = 0
            while ($true) {
                $header = $reader.ReadLine()
                if ($null -eq $header -or $header -eq '') { break }
                $headerLength += $header.Length
                if ($headerLength -gt 32768) { throw 'Headers too long' }
                if ($header -match '^Range:\s*(.+)$') { $range = $Matches[1].Trim() }
            }
            if ($method -ne 'GET' -and $method -ne 'HEAD') { Send-Short $stream '405 Method Not Allowed' 'No game API' $head; continue }
            $target = ($parts[1] -split '[?#]', 2)[0]
            if (-not $target.StartsWith('/')) { Send-Short $stream '400 Bad Request' 'Bad request' $head; continue }
            $decoded = [System.Uri]::UnescapeDataString($target)
            $relative = $decoded.TrimStart([char]'/').Replace([char]'/', [System.IO.Path]::DirectorySeparatorChar)
            if (-not $relative) { $relative = 'index.html' }
            $full = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $relative))
            if (-not $full.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) { Send-Short $stream '403 Forbidden' 'Forbidden' $head; continue }
            if ([System.IO.Directory]::Exists($full)) { $full = [System.IO.Path]::Combine($full, 'index.html') }
            if (-not [System.IO.File]::Exists($full)) { Send-Short $stream '404 Not Found' 'Not found' $head; continue }
            $info = [System.IO.FileInfo]::new($full)
            [long]$total = $info.Length
            [long]$start = 0; [long]$end = $total - 1
            $status = '200 OK'; $extra = ''
            if ($range) {
                $rangeMatch = [System.Text.RegularExpressions.Regex]::Match($range, '^bytes=(\d*)-(\d*)$')
                if (-not $rangeMatch.Success -or ($rangeMatch.Groups[1].Value -eq '' -and $rangeMatch.Groups[2].Value -eq '')) {
                    Send-Headers $stream '416 Range Not Satisfiable' 'text/plain' 0 ("Content-Range: bytes */$total`r`n"); continue
                }
                $left = $rangeMatch.Groups[1].Value; $right = $rangeMatch.Groups[2].Value
                if ($left -ne '') { $start = [long]$left; if ($right -ne '') { $end = [Math]::Min([long]$right, $total - 1) } }
                else { $start = [Math]::Max(0, $total - [long]$right) }
                if ($start -gt $end -or $start -ge $total) {
                    Send-Headers $stream '416 Range Not Satisfiable' 'text/plain' 0 ("Content-Range: bytes */$total`r`n"); continue
                }
                $status = '206 Partial Content'; $extra = "Content-Range: bytes $start-$end/$total`r`n"
            }
            [long]$length = [Math]::Max(0, $end - $start + 1)
            $extension = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
            $type = $types[$extension]; if (-not $type) { $type = 'application/octet-stream' }
            if ($decoded -eq '/shared/service-worker/sw.js') { $extra += "Service-Worker-Allowed: /`r`n" }
            Send-Headers $stream $status $type $length $extra
            if (-not $head -and $length -gt 0) {
                $file = [System.IO.File]::OpenRead($full)
                [void]$file.Seek($start, [System.IO.SeekOrigin]::Begin)
                [byte[]]$buffer = New-Object byte[] 65536
                [long]$remaining = $length
                while ($remaining -gt 0) {
                    $count = [int][Math]::Min([long]$buffer.Length, $remaining)
                    $read = $file.Read($buffer, 0, $count)
                    if ($read -le 0) { break }
                    $stream.Write($buffer, 0, $read)
                    $remaining -= $read
                }
            }
        } catch {
            # A browser may cancel an in-flight request; keep the local server alive.
        } finally {
            if ($file) { try { $file.Dispose() } catch {} }
            if ($reader) { try { $reader.Dispose() } catch {} }
            if ($stream) { try { $stream.Dispose() } catch {} }
            if ($client) { try { $client.Close() } catch {} }
        }
    }
} finally {
    $listener.Stop()
}
