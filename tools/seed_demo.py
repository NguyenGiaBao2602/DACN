"""Development-only fixture provisioning. Private keys remain in client-data/, never runtime/server/."""
import argparse
import json
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from app import create_app
from app.models import db, User
from app.api import hasher
from crypto_core import keypair, public_pem, fingerprint, encrypted_private_pem, encrypt, decode
from generate_test_files import generate

PASSWORD = 'VaultDemo!2026Strong'
PASSPHRASE = 'ClientKey!2026Demo'


def main(reset=False):
    app = create_app()
    if app.config['MODE'] != 'local':
        raise SystemExit('Seed/reset is limited to local development mode.')
    client_dir = ROOT / 'client-data'
    client_dir.mkdir(exist_ok=True)
    with app.app_context():
        if reset:
            # Target checked against the configured local workspace storage root.
            storage = Path(app.config['STORAGE_DIR']).resolve()
            intended = (ROOT / 'runtime' / 'server' / 'ciphertexts').resolve()
            if storage != intended:
                raise SystemExit('Refusing reset of non-default storage directory.')
            db.drop_all()
            for item in storage.glob('*.bin'):
                item.unlink()
        db.create_all()
        if db.session.query(User).count():
            print('Database already contains users; use --reset for development demo reset.')
            return
        for username, name, role in [('alice', 'Alice Nguyen', 'user'), ('bob', 'Bob Tran', 'user'), ('mallory', 'Mallory Le', 'user'), ('admin', 'Demo Admin', 'admin')]:
            db.session.add(User(username=username, full_name=name, email=username + '@securevault.test', password_hash=hasher.hash(PASSWORD), role=role))
        db.session.commit()
    original_dir = generate()
    keys, users = {}, {}
    client = app.test_client()

    def login(name):
        token = client.get('/api/auth/csrf').json['csrf_token']
        response = client.post('/api/auth/login', json={'email': name + '@securevault.test', 'password': PASSWORD}, headers={'X-CSRF-Token': token})
        if response.status_code != 200:
            raise RuntimeError(response.json)
        return response.json['csrf_token'], response.json['user']

    for name in ('alice', 'bob', 'mallory'):
        private = keypair()
        target = client_dir / name
        target.mkdir(exist_ok=True)
        (target / 'private.encrypted.pem').write_bytes(encrypted_private_pem(private, PASSPHRASE))
        (target / 'public.pem').write_text(public_pem(private), encoding='utf-8')
        (target / 'fingerprint.txt').write_text(fingerprint(private), encoding='utf-8')
        token, user = login(name)
        response = client.post('/api/keys/public', json={'public_key_pem': public_pem(private)}, headers={'X-CSRF-Token': token})
        if response.status_code != 201:
            raise RuntimeError(response.json)
        keys[name] = (private, response.json['key'])
        users[name] = user
        client.post('/api/auth/logout', headers={'X-CSRF-Token': token})
    wrong = keypair()
    (client_dir / 'bob' / 'wrong-private.encrypted.pem').write_bytes(encrypted_private_pem(wrong, PASSPHRASE))
    token, alice = login('alice')
    packages = client_dir / 'packages'
    packages.mkdir(exist_ok=True)
    manifest = {}
    for path in sorted(original_dir.iterdir()):
        if path.name in ('Demo_10MB.bin', 'Demo_50MB.bin'):
            continue
        mime = {'txt': 'text/plain', 'pdf': 'application/pdf', 'csv': 'text/csv'}.get(path.suffix[1:], 'application/octet-stream')
        recipients = [(users[n]['id'], keys[n][1]['id'], keys[n][0].public_key()) for n in ('alice', 'bob')]
        package = encrypt(path.read_bytes(), path.name, mime, recipients)
        meta = {k: v for k, v in package.items() if k not in ('ciphertext', 'created_at')}
        import io
        response = client.post('/api/files/upload', data={'metadata': json.dumps(meta, ensure_ascii=False), 'ciphertext': (io.BytesIO(decode(package['ciphertext'])), 'ciphertext.bin')}, headers={'X-CSRF-Token': token})
        if response.status_code != 201:
            raise RuntimeError(response.json)
        (packages / (path.name + '.svault')).write_text(json.dumps(package), encoding='utf-8')
        manifest[path.name] = package['file_id']
    (client_dir / 'demo-files.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    print(f'Seeded 4 users, {len(manifest)} encrypted files. Client private keys: client-data/. No benchmark results seeded.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--reset', action='store_true')
    main(parser.parse_args().reset)
