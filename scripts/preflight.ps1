$ErrorActionPreference = 'Stop'
$api = 'http://localhost:8080/routemindai-backend/api'
$script:failed = $false
function Test-RouteMindCheck([string]$Label, [scriptblock]$Check) {
    try {
        if (-not (& $Check)) { throw 'unexpected response' }
        Write-Host "PASS  $Label" -ForegroundColor Green
    } catch {
        Write-Host "FAIL  $Label  $($_.Exception.Message)" -ForegroundColor Red
        $script:failed = $true
    }
}
function Test-RouteMindPort([int]$Port) {
    foreach ($address in [System.Net.Dns]::GetHostAddresses('localhost')) {
        $client = [System.Net.Sockets.TcpClient]::new($address.AddressFamily)
        try { if ($client.ConnectAsync($address, $Port).Wait(2000) -and $client.Connected) { return $true } }
        catch { continue }
        finally { $client.Dispose() }
    }
    return $false
}
Test-RouteMindCheck 'Tomcat port 8080' { Test-RouteMindPort 8080 }
Test-RouteMindCheck 'Backend health' { (Invoke-RestMethod "$api/health" -TimeoutSec 8).backend -eq 'UP' }
Test-RouteMindCheck 'PostgreSQL via JDBC' {
    $h = Invoke-RestMethod "$api/health" -TimeoutSec 8
    $h.database -eq 'CONNECTED' -and $h.databaseName -eq 'routemindai'
}
$script:locked = $false
Test-RouteMindCheck 'Session' {
    $role = (Invoke-RestMethod "$api/session" -TimeoutSec 8).role
    $script:locked = $role -eq 'GUEST'
    $role -in @('GUEST','LOCAL')
}
foreach ($name in 'ports','routes','shipments','inventory') {
    Test-RouteMindCheck "GET /$name" {
        try {
            $response = Invoke-WebRequest "$api/$name" -TimeoutSec 12 -UseBasicParsing
            $response.StatusCode -eq 200 -and $response.Content.TrimStart().StartsWith('[') -and ($name -in @('shipments','inventory') -or $response.Content.Trim() -ne '[]')
        } catch {
            if ($script:locked -and $name -in @('shipments','inventory') -and [int]$_.Exception.Response.StatusCode -eq 401) {
                Write-Host '      Login required. Authenticated data was not tested.'
                return $true
            }
            throw
        }
    }
}
Test-RouteMindCheck 'Vite port 5173' { Test-RouteMindPort 5173 }
Test-RouteMindCheck 'Vite API proxy' { (Invoke-RestMethod 'http://localhost:5173/api/health' -TimeoutSec 8).database -eq 'CONNECTED' }
if ($script:failed) { exit 1 }
