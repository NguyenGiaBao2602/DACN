import argparse
import getpass
import json
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from crypto_core import keypair, public_pem, encrypted_private_pem, encrypt, decrypt, fingerprint


def main():
    p=argparse.ArgumentParser(description='SecureVault reference client CLI; run on a trusted client only.')
    sub=p.add_subparsers(dest='action',required=True)
    k=sub.add_parser('keygen');k.add_argument('--directory',required=True)
    e=sub.add_parser('encrypt');e.add_argument('file');e.add_argument('--public-key',required=True);e.add_argument('--user-id',type=int,required=True);e.add_argument('--key-id',type=int,required=True);e.add_argument('--output',required=True)
    d=sub.add_parser('decrypt');d.add_argument('package');d.add_argument('--private-key',required=True);d.add_argument('--output',required=True)
    a=p.parse_args()
    if a.action=='keygen':
        passphrase=getpass.getpass('Private key passphrase (12+ chars): ')
        if passphrase!=getpass.getpass('Confirm passphrase: '):raise SystemExit('Passphrases do not match.')
        key=keypair();directory=Path(a.directory);directory.mkdir(parents=True,exist_ok=True)
        (directory/'private.encrypted.pem').write_bytes(encrypted_private_pem(key,passphrase));(directory/'public.pem').write_text(public_pem(key),encoding='utf-8')
        print('Public fingerprint:',fingerprint(key))
    elif a.action=='encrypt':
        public=serialization.load_pem_public_key(Path(a.public_key).read_bytes())
        package=encrypt(Path(a.file).read_bytes(),Path(a.file).name,'application/octet-stream',[(a.user_id,a.key_id,public)])
        Path(a.output).write_text(json.dumps(package),encoding='utf-8')
    else:
        private=serialization.load_pem_private_key(Path(a.private_key).read_bytes(),getpass.getpass('Private key passphrase: ').encode())
        restored=decrypt(json.loads(Path(a.package).read_text(encoding='utf-8')),private)
        # No output is opened before authentication and integrity checks finish.
        with Path(a.output).open('xb') as stream:stream.write(restored)
        print('Restored verified file:',a.output)


if __name__=='__main__':main()
