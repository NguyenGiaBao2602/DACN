param([Parameter(Mandatory=$true)][string]$LanIP, [string]$OpenSSL='')
$ErrorActionPreference = 'Stop'
$taskAddress = $null
if (-not [Net.IPAddress]::TryParse($LanIP, [ref]$taskAddress) -or
    $taskAddress.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork) {
    throw 'LanIP must be a valid IPv4 address.'
}
$LanIP = $taskAddress.ToString()
if (-not $OpenSSL) {
    $taskCommand = Get-Command openssl.exe -ErrorAction SilentlyContinue
    if ($taskCommand) { $OpenSSL = $taskCommand.Source }
    elseif (Test-Path -LiteralPath 'C:/Program Files/Git/usr/bin/openssl.exe') { $OpenSSL = 'C:/Program Files/Git/usr/bin/openssl.exe' }
    else { throw 'Install OpenSSL or supply -OpenSSL <absolute path>.' }
}
$taskOutput = Join-Path $PSScriptRoot 'generated'
$taskCA = Join-Path $taskOutput 'lab-ca.crt'
$taskCAKey = Join-Path $taskOutput 'lab-ca.key'
if (-not (Test-Path -LiteralPath $taskCA) -or -not (Test-Path -LiteralPath $taskCAKey)) {
    throw 'Create the lab CA first with deployment/tls/make_tls.ps1.'
}
$taskName = 'lan-' + ($LanIP -replace '\.', '-')
$taskKey = Join-Path $taskOutput ($taskName + '.key')
$taskCSR = Join-Path $taskOutput ($taskName + '.csr')
$taskCert = Join-Path $taskOutput ($taskName + '.crt')
$taskExt = Join-Path $taskOutput ($taskName + '.ext')
if ((Test-Path -LiteralPath $taskKey) -or (Test-Path -LiteralPath $taskCert)) {
    throw "LAN certificate files already exist for $LanIP. Preserve or remove them explicitly before reissuing."
}
$taskConfig = Join-Path $taskOutput 'openssl-lan.cnf'
[IO.File]::WriteAllText($taskConfig, "[req]`ndistinguished_name=req_dn`n[req_dn]`n")
$env:OPENSSL_CONF = $taskConfig
[IO.File]::WriteAllText(
    $taskExt,
    "subjectAltName=IP:$LanIP,IP:127.0.0.1,DNS:localhost`nbasicConstraints=critical,CA:FALSE`nkeyUsage=critical,digitalSignature`nextendedKeyUsage=serverAuth`n"
)
& $OpenSSL ecparam -name prime256v1 -genkey -noout -out $taskKey
if ($LASTEXITCODE -ne 0) { throw 'LAN TLS key generation failed.' }
& $OpenSSL req -new -sha256 -key $taskKey -out $taskCSR -subj "/CN=securevault-lan-$LanIP"
if ($LASTEXITCODE -ne 0) { throw 'LAN TLS CSR generation failed.' }
& $OpenSSL x509 -req -sha256 -days 90 -in $taskCSR -CA $taskCA -CAkey $taskCAKey -CAcreateserial -out $taskCert -extfile $taskExt
if ($LASTEXITCODE -ne 0) { throw 'LAN TLS certificate signing failed.' }
& $OpenSSL verify -CAfile $taskCA $taskCert
if ($LASTEXITCODE -ne 0) { throw 'LAN TLS certificate verification failed.' }
Write-Host "Created $taskCert for $LanIP. Keep the .key and CA private key on the host; distribute only lab-ca.crt."
