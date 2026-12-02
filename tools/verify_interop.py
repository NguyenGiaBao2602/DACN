"""Verify browser-produced artifacts with independent Python cryptography."""
import json
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from crypto_core import decrypt, fingerprint
ROOT=Path(__file__).resolve().parents[1]


def main():
    target=ROOT/'artifacts'/'e2e';results=[]
    private=serialization.load_pem_private_key((ROOT/'client-data'/'alice'/'private.encrypted.pem').read_bytes(),b'ClientKey!2026Demo')
    package=json.loads((target/'browser-created.svault').read_text(encoding='utf-8'))
    output=decrypt(package,private)
    expected='SecureVault browser E2E — synthetic data only.\nExact file recovery must match SHA-256.\n'.encode()
    assert output==expected
    results.append(dict(name='WebCrypto hybrid package -> Python decrypt',status='Pass',bytes=len(output)))
    for filename,passphrase in [('browser-private.encrypted.pem','InteropClient!2026Strong'),('ui-generated-private.encrypted.pem','ExportedClient!2026Safe'),('ui-rotated-private.encrypted.pem','RotatedClient!2026Safe')]:
        private=serialization.load_pem_private_key((target/filename).read_bytes(),passphrase.encode())
        assert private.key_size==3072
        results.append(dict(name=filename+' -> Python PKCS8 import',status='Pass',fingerprint=fingerprint(private)))
    (target/'interop-results.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    for row in results:print('PASS',row['name'])


if __name__=='__main__':main()
