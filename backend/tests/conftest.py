import sys
from pathlib import Path
import pytest
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'backend'))
sys.path.insert(0, str(ROOT / 'tools'))
from app import create_app
from app.models import db, User
from app.api import hasher
from crypto_core import keypair, public_pem, encrypt

PASSWORD = 'TestAccount!2026Strong'


@pytest.fixture(scope='session')
def rsa_keys():
    return keypair(), keypair(), keypair()


@pytest.fixture
def app(tmp_path):
    app = create_app({'TESTING': True, 'MODE': 'local', 'SQLALCHEMY_DATABASE_URI': 'sqlite:///' + (tmp_path / 'vault.db').as_posix(),
                      'STORAGE_DIR': str(tmp_path / 'ciphertexts'), 'SECRET_KEY': 'test-only-random-independent-secret', 'RATELIMIT_ENABLED': False})
    with app.app_context():
        db.create_all()
        for name in ('alice', 'bob', 'mallory', 'admin'):
            db.session.add(User(username=name, full_name=name.title(), email=name + '@vault.test', password_hash=hasher.hash(PASSWORD), role='admin' if name == 'admin' else 'user'))
        db.session.commit()
    yield app
    with app.app_context():
        db.session.remove()
        db.engine.dispose()


def signin(client, name):
    token = client.get('/api/auth/csrf').json['csrf_token']
    response = client.post('/api/auth/login', json={'email': name+'@vault.test', 'password': PASSWORD}, headers={'X-CSRF-Token': token})
    assert response.status_code == 200, response.json
    return {'X-CSRF-Token': response.json['csrf_token']}


@pytest.fixture
def prepared(app, rsa_keys):
    alice, bob, mallory = [app.test_client() for _ in range(3)]
    headers = [signin(c, n) for c, n in zip((alice, bob, mallory), ('alice', 'bob', 'mallory'))]
    pubs = []
    for client, hdr, key in zip((alice, bob, mallory), headers, rsa_keys):
        response = client.post('/api/keys/public', json={'public_key_pem': public_pem(key)}, headers=hdr)
        assert response.status_code == 201, response.json
        pubs.append(response.json['key'])
    data = b'SENSITIVE ORIGINAL CONTENT FOR ROUNDTRIP TEST\n' * 100
    package = encrypt(data, 'Confidential_Report.txt', 'text/plain', [(1, pubs[0]['id'], rsa_keys[0].public_key()), (2, pubs[1]['id'], rsa_keys[1].public_key())])
    return dict(alice=alice, bob=bob, mallory=mallory, headers=headers, pubs=pubs, package=package, original=data)
