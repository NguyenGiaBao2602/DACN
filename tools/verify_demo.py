"""Verify all six generated packages, server ACL download, and ciphertext-only storage."""
import hashlib
import json
import sys
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from crypto_core import decrypt
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'backend'))
from app import create_app


def main():
    app=create_app();client=app.test_client();token=client.get('/api/auth/csrf').json['csrf_token']
    response=client.post('/api/auth/login',json={'email':'bob@securevault.test','password':'VaultDemo!2026Strong'},headers={'X-CSRF-Token':token})
    assert response.status_code==200
    key=serialization.load_pem_private_key((ROOT/'client-data'/'bob'/'private.encrypted.pem').read_bytes(),b'ClientKey!2026Demo')
    manifest=json.loads((ROOT/'client-data'/'demo-files.json').read_text(encoding='utf-8'));results=[]
    server=ROOT/'runtime'/'server';stored=[p.read_bytes() for p in (server/'ciphertexts').glob('*.bin')]
    db_bytes=(server/'vault.db').read_bytes()
    assert b'BEGIN PRIVATE KEY' not in db_bytes and b'BEGIN ENCRYPTED PRIVATE KEY' not in db_bytes
    assert not list(server.rglob('*.pem'))
    for name,fid in manifest.items():
        response=client.get('/api/files/'+fid+'/download');assert response.status_code==200
        original=(ROOT/'client-data'/'originals'/name).read_bytes();restored=decrypt(response.json,key)
        assert original==restored and original not in db_bytes
        assert all(original not in value for value in stored)
        results.append(dict(file=name,status='Pass',sha256=hashlib.sha256(restored).hexdigest(),original_bytes=len(original)))
    assert len(results)==6
    target=ROOT/'artifacts'/'demo';target.mkdir(parents=True,exist_ok=True)
    (target/'results.json').write_text(json.dumps({'packages':results,'server_plaintext_private_key_scan':'Pass'},indent=2),encoding='utf-8')
    for row in results:print('PASS',row['file'])
    print('PASS server ciphertext/database scan; no private PEM on storage server.')


if __name__=='__main__':main()
