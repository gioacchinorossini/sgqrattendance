param(
    [string]$Address,
    [ValidateRange(1, 65535)][int]$Port = 3443,
    [switch]$PrepareOnly
)

$ErrorActionPreference = 'Stop'
if (-not $Address) {
    $network = Get-NetIPConfiguration | Where-Object {
        $_.NetAdapter.HardwareInterface -and $_.IPv4DefaultGateway -and $_.IPv4Address
    } | Select-Object -First 1
    $Address = @($network.IPv4Address)[0].IPAddress
}
$ip = $null
if (-not [System.Net.IPAddress]::TryParse($Address, [ref]$ip) -or
    $ip.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
    throw 'Pass the computer''s LAN IPv4 address with -Address.'
}
$Address = $ip.ToString()

$openssl = (Get-Command openssl.exe -ErrorAction SilentlyContinue).Source
if (-not $openssl) {
    $openssl = @('C:\xampp1\apache\bin\openssl.exe', 'C:\xampp\apache\bin\openssl.exe') |
        Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (-not $openssl) { throw 'OpenSSL is required. Add it to PATH or use the copy bundled with XAMPP.' }

function Invoke-OpenSsl {
    & $openssl @args
    if ($LASTEXITCODE -ne 0) { throw 'OpenSSL could not prepare the local HTTPS certificate.' }
}

# Keep private keys outside the XAMPP document root and source tree.
$directory = Join-Path $env:LOCALAPPDATA 'CABECS-Attendance\https'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$rootKey = Join-Path $directory 'root-key.pem'
$rootPem = Join-Path $directory 'root.pem'
$publicCertificate = Join-Path $directory 'CABECS-LAN-Root.cer'
$serverKey = Join-Path $directory "server-$Address-key.pem"
$serverCert = Join-Path $directory "server-$Address.pem"
$requestConfig = Join-Path $directory 'openssl-req.cnf'
@"
[req]
distinguished_name=req_dn
[req_dn]
"@ | Set-Content -LiteralPath $requestConfig -Encoding Ascii

if (-not (Test-Path -LiteralPath $rootPem) -and -not (Test-Path -LiteralPath $rootKey)) {
    Invoke-OpenSsl req -config $requestConfig -x509 -newkey 'rsa:2048' -nodes -sha256 -days 1825 `
        -subj '/CN=CABECS Attendance LAN Development Root' `
        -keyout $rootKey -out $rootPem `
        -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' `
        -addext 'keyUsage=critical,keyCertSign,cRLSign'
}
if (-not (Test-Path -LiteralPath $rootPem) -or -not (Test-Path -LiteralPath $rootKey)) {
    throw "The local CA is incomplete. Restore the certificate and key in $directory."
}
Invoke-OpenSsl x509 -in $rootPem -outform DER -out $publicCertificate

if (-not (Test-Path -LiteralPath $serverCert) -or -not (Test-Path -LiteralPath $serverKey)) {
    $request = Join-Path $directory "server-$Address.csr"
    $extensions = Join-Path $directory "server-$Address.ext"
    @"
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=IP:$Address,IP:127.0.0.1,DNS:localhost
"@ | Set-Content -LiteralPath $extensions -Encoding Ascii
    Invoke-OpenSsl req -config $requestConfig -new -newkey 'rsa:2048' -nodes -sha256 -subj '/CN=CABECS Attendance LAN' `
        -keyout $serverKey -out $request
    Invoke-OpenSsl x509 -req -in $request -CA $rootPem -CAkey $rootKey -CAcreateserial `
        -sha256 -days 365 -extfile $extensions -out $serverCert
}

$origin = "https://${Address}:$Port"
Invoke-OpenSsl verify -CAfile $rootPem -verify_ip $Address $serverCert
Write-Output "LAN address: $origin"
Write-Output "Public certificate for test devices: $publicCertificate"
if ($PrepareOnly) { return }

$env:ATTENDANCE_QR_ORIGIN = $origin
$env:ATTENDANCE_HTTPS_DEV = '1'
$project = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $project
& node (Join-Path $project 'node_modules/next/dist/bin/next') dev --hostname '0.0.0.0' --port $Port `
    --experimental-https --experimental-https-key $serverKey --experimental-https-cert $serverCert
exit $LASTEXITCODE
