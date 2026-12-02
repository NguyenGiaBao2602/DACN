param([string]$OpenSSL='', [switch]$ReuseCA)
$ErrorActionPreference = 'Stop'
if (-not $OpenSSL) {
    $taskCommand=Get-Command openssl.exe -ErrorAction SilentlyContinue
    if ($taskCommand) { $OpenSSL=$taskCommand.Source }
    elseif (Test-Path -LiteralPath 'C:/Program Files/Git/usr/bin/openssl.exe') { $OpenSSL='C:/Program Files/Git/usr/bin/openssl.exe' }
    else { throw 'Install OpenSSL or supply -OpenSSL <absolute path>.' }
}
$taskOutput = Join-Path $PSScriptRoot 'generated'
if ((Test-Path -LiteralPath (Join-Path $taskOutput 'lab-ca.key')) -and -not $ReuseCA) { throw 'CA already exists. Use -ReuseCA to reissue lab leaf certificates with the same CA.' }
New-Item -ItemType Directory -Force -Path $taskOutput | Out-Null
$taskConfig = Join-Path $taskOutput 'openssl-lab.cnf'
[IO.File]::WriteAllText($taskConfig,"[req]`ndistinguished_name=req_dn`n[req_dn]`n")
$env:OPENSSL_CONF = $taskConfig
if (-not $ReuseCA) {
& $OpenSSL ecparam -name prime256v1 -genkey -noout -out (Join-Path $taskOutput 'lab-ca.key')
if ($LASTEXITCODE -ne 0) { throw 'CA key generation failed.' }
& $OpenSSL req -x509 -new -sha256 -days 365 -key (Join-Path $taskOutput 'lab-ca.key') -out (Join-Path $taskOutput 'lab-ca.crt') -subj '/CN=SecureVault Lab CA' -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign'
if ($LASTEXITCODE -ne 0) { throw 'CA certificate generation failed.' }
} elseif (-not (Test-Path -LiteralPath (Join-Path $taskOutput 'lab-ca.crt'))) { throw 'Missing CA certificate for reuse.' }
foreach ($taskRole in @('vm1','vm2','vm3')) {
    $taskIP = @{vm1='192.168.56.11';vm2='192.168.56.12';vm3='192.168.56.13'}[$taskRole]
    $taskDNS = @{vm1='sender.securevault.test';vm2='api.securevault.test';vm3='receiver.securevault.test'}[$taskRole]
    $taskKey=Join-Path $taskOutput "$taskRole.key"
    $taskCSR=Join-Path $taskOutput "$taskRole.csr"
    $taskCert=Join-Path $taskOutput "$taskRole.crt"
    $taskExt=Join-Path $taskOutput "$taskRole.ext"
    [IO.File]::WriteAllText($taskExt,"subjectAltName=IP:$taskIP,IP:127.0.0.1,DNS:localhost,DNS:$taskDNS`nbasicConstraints=critical,CA:FALSE`nkeyUsage=critical,digitalSignature`nextendedKeyUsage=serverAuth`n")
    & $OpenSSL ecparam -name prime256v1 -genkey -noout -out $taskKey
    if ($LASTEXITCODE -ne 0) { throw 'TLS key generation failed.' }
    & $OpenSSL req -new -sha256 -key $taskKey -out $taskCSR -subj "/CN=$taskRole.securevault.lab"
    if ($LASTEXITCODE -ne 0) { throw 'TLS CSR generation failed.' }
    & $OpenSSL x509 -req -sha256 -days 90 -in $taskCSR -CA (Join-Path $taskOutput 'lab-ca.crt') -CAkey (Join-Path $taskOutput 'lab-ca.key') -CAcreateserial -out $taskCert -extfile $taskExt
    if ($LASTEXITCODE -ne 0) { throw 'TLS certificate signing failed.' }
    & $OpenSSL verify -CAfile (Join-Path $taskOutput 'lab-ca.crt') $taskCert
    if ($LASTEXITCODE -ne 0) { throw 'Certificate verification failed.' }
}
Write-Host 'Lab certificates generated. Keep CA private key off VM2. Copy only each machine own TLS key/certificate and the public CA certificate.'
