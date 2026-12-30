# Runs the website on this computer only: http://localhost:5180
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8' }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# Downloads a calendar feed. Only Google Calendar and Canvas feed addresses are allowed.
function Get-Feed($address) {
  $u = $null
  if (-not [Uri]::TryCreate($address, 'Absolute', [ref]$u) -or $u.Scheme -ne 'https' -or -not $u.IsDefaultPort -or $u.UserInfo) { throw 'That is not a calendar link.' }
  $google = $u.Host -eq 'calendar.google.com' -and $u.AbsolutePath -match '^/calendar/ical/.+\.ics$'
  $canvas = $u.HostNameType -eq 'Dns' -and $u.Host.Contains('.') -and $u.AbsolutePath -match '^/feeds/calendars/[\w-]+\.ics$'
  if (-not ($google -or $canvas)) { throw 'That is not a Canvas or Google Calendar link. It should end in .ics' }
  try { $ips = [Net.Dns]::GetHostAddresses($u.Host) } catch { throw 'That address could not be found. Check the link and your internet connection.' }
  foreach ($ip in $ips) {
    if ([Net.IPAddress]::IsLoopback($ip) -or "$ip" -match '^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.' -or "$ip" -match '^(::|f[cd]|fe[89ab])') { throw 'That address is not allowed.' }
  }
  $q = [Net.HttpWebRequest]::Create($u); $q.Timeout = 15000; $q.ReadWriteTimeout = 15000; $q.AllowAutoRedirect = $false; $q.UserAgent = 'StudySync'
  try { $r = $q.GetResponse() } catch { throw 'That link did not open. Copy it again and check that nothing is missing.' }
  try {
    if ([int]$r.StatusCode -ne 200) { throw 'That link did not open. Copy it again and check that nothing is missing.' }
    $m = New-Object IO.MemoryStream; $buf = New-Object byte[] 65536; $s = $r.GetResponseStream()
    while (($n = $s.Read($buf, 0, $buf.Length)) -gt 0) { $m.Write($buf, 0, $n); if ($m.Length -gt 8MB) { throw 'That calendar is too big.' } }
    $b = $m.ToArray()
    if (-not [Text.Encoding]::UTF8.GetString($b, 0, [Math]::Min(200, $b.Length)).Contains('BEGIN:VCALENDAR')) { throw 'That link is not a calendar.' }
    return ,$b
  } finally { $r.Close() }
}

# Sends AI requests to Claude. The key stays in claude-key.txt, outside the website folder, and never reaches the page.
$keyFile = Join-Path (Split-Path $PSScriptRoot) 'claude-key.txt'
$api = 'https://api.anthropic.com'; if ($env:STUDY_SYNC_TEST_API -match '^http://localhost:\d+$') { $api = $env:STUDY_SYNC_TEST_API }
function Get-Key { if (Test-Path $keyFile) { foreach ($t in [IO.File]::ReadAllLines($keyFile)) { if ($t.Trim() -match '^sk-ant-[\w-]+$') { return $t.Trim() } } }; return '' }
[Net.ServicePointManager]::DefaultConnectionLimit = 16
$pool = [RunspaceFactory]::CreateRunspacePool(1, 8); $pool.Open(); $jobs = New-Object Collections.ArrayList
$askClaude = {
  param($c, $key, $api)
  try {
    $q = [Net.HttpWebRequest]::Create("$api/v1/messages"); $q.Method = 'POST'; $q.ContentType = 'application/json'; $q.Timeout = 180000; $q.ReadWriteTimeout = 180000; $q.AllowAutoRedirect = $false
    $q.Headers.Add('x-api-key', $key); $q.Headers.Add('anthropic-version', '2026-10-21')
    if ($c.Request.Headers['X-Fallback'] -eq '1') { $q.Headers.Add('anthropic-beta', 'server-side-fallback-2026-07-01') }
    $m = New-Object IO.MemoryStream; $c.Request.InputStream.CopyTo($m); $b = $m.ToArray(); $q.ContentLength = $b.Length
    $o = $q.GetRequestStream(); $o.Write($b, 0, $b.Length); $o.Close()
    try { $r = $q.GetResponse() } catch { $e = $_.Exception; while ($e -and -not ($e -is [Net.WebException])) { $e = $e.InnerException }; $r = if ($e) { $e.Response }; if (-not $r) { throw } }
    $c.Response.StatusCode = [int]$r.StatusCode; $c.Response.ContentType = $r.ContentType; $c.Response.SendChunked = $true; $c.Response.Headers.Add('Cache-Control', 'no-store')
    if ($r.Headers['retry-after']) { $c.Response.Headers.Add('X-Retry', $r.Headers['retry-after']) }
    $s = $r.GetResponseStream(); $buf = New-Object byte[] 16384
    while (($n = $s.Read($buf, 0, $buf.Length)) -gt 0) { $c.Response.OutputStream.Write($buf, 0, $n); $c.Response.OutputStream.Flush() }
  } catch { try { $c.Response.StatusCode = 502 } catch {} } finally { if ($q) { $q.Abort() }; if ($r) { $r.Close() }; try { $c.Response.Close() } catch {} }
}

$l = New-Object Net.HttpListener; $port = 5180; if ($env:STUDY_SYNC_TEST_PORT -match '^\d+$') { $port = [int]$env:STUDY_SYNC_TEST_PORT }; $self = "http://localhost:$port"; $l.Prefixes.Add("$self/"); try { $l.Start() } catch { Write-Error "Cannot start Study Sync at $self. Check whether another copy is open."; exit 1 }
Write-Host "Study Sync is running at $self (press Ctrl+C to stop)"
if ($env:STUDY_SYNC_LAUNCH -eq '1') {
  try { Start-Process $self -ErrorAction Stop } catch { Write-Host "Open $self in your browser." }
}
while ($l.IsListening) {
  $task = $l.GetContextAsync(); while (-not $task.Wait(300)) {}
  $c = $task.Result; $handed = $false
  foreach ($j in @($jobs)) { if ($j.State.IsCompleted) { $j.Shell.Dispose(); $jobs.Remove($j) } }
  try {
    $name = $c.Request.Url.AbsolutePath.TrimStart('/'); if (-not $name) { $name = 'index.html' }
    $file = Join-Path $PSScriptRoot $name; $b = $null
    if ($name -eq 'feed') {
      # Only the Study Sync page itself may ask for this.
      if ($c.Request.HttpMethod -ne 'POST' -or $c.Request.Headers['Origin'] -ne $self -or $c.Request.Headers['X-Study-Sync'] -ne '1' -or $c.Request.ContentLength64 -gt 4000) { $c.Response.StatusCode = 403 }
      else {
        $address = (New-Object IO.StreamReader($c.Request.InputStream)).ReadToEnd().Trim()
        try { $b = Get-Feed $address; $c.Response.ContentType = 'text/calendar; charset=utf-8' }
        catch { $c.Response.StatusCode = 400; $c.Response.ContentType = 'text/plain; charset=utf-8'; $b = [Text.Encoding]::UTF8.GetBytes($_.Exception.Message) }
      }
    }
    elseif ($name -eq 'ai-status') { $b = [Text.Encoding]::UTF8.GetBytes($(if (Get-Key) { 'ready' } else { 'none' })); $c.Response.ContentType = 'text/plain' }
    elseif ($name -eq 'claude') {
      $key = Get-Key
      if ($c.Request.HttpMethod -ne 'POST' -or $c.Request.Headers['Origin'] -ne $self -or $c.Request.Headers['X-Study-Sync'] -ne '1' -or $c.Request.ContentLength64 -le 0 -or $c.Request.ContentLength64 -gt 3000000) { $c.Response.StatusCode = 403 }
      elseif (-not $key) { $c.Response.StatusCode = 401 }
      else { $sh = [PowerShell]::Create(); $sh.RunspacePool = $pool; [void]$sh.AddScript($askClaude).AddArgument($c).AddArgument($key).AddArgument($api); $handed = $true; [void]$jobs.Add(@{ Shell = $sh; State = $sh.BeginInvoke() }); continue }
    }
    elseif ($name -match '^[\w-]+\.(html|css|js)$' -and (Test-Path $file)) { $b = [IO.File]::ReadAllBytes($file); $c.Response.ContentType = $types[[IO.Path]::GetExtension($file)] }
    else { $c.Response.StatusCode = 404 }
    $c.Response.Headers.Add('Cache-Control', 'no-store')
    if ($b) { $c.Response.OutputStream.Write($b, 0, $b.Length) }
  } catch {} finally { if (-not $handed) { try { $c.Response.Close() } catch {} } }
}
