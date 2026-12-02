"""Only KB3 runs on VM2: isolated ACL integration check, no cryptographic keys."""
import tempfile
import uuid
from pathlib import Path
from flask import current_app
from .models import db, User, EncryptedFile, AuditLog


def isolated_probe():
    from . import create_app
    with tempfile.TemporaryDirectory(prefix='securevault-acl-') as directory:
        app = create_app({'TESTING': True, 'MODE': 'local', 'SECRET_KEY': uuid.uuid4().hex,
                          'SQLALCHEMY_DATABASE_URI': 'sqlite:///' + (Path(directory) / 'probe.db').as_posix(),
                          'STORAGE_DIR': str(Path(directory) / 'ciphertexts'), 'RATELIMIT_ENABLED': False})
        file_id = str(uuid.uuid4())
        with app.app_context():
            db.create_all()
            alice = User(username='fixture-alice', full_name='Fixture Alice', email='alice@fixture.test', password_hash='not-loginable')
            mallory = User(username='fixture-mallory', full_name='Fixture Mallory', email='mallory@fixture.test', password_hash='not-loginable')
            db.session.add_all([alice, mallory])
            db.session.flush()
            uid = mallory.id
            db.session.add(EncryptedFile(id=file_id, owner_id=alice.id, original_filename='fixture.bin', mime_type='application/octet-stream',
                                        original_size=1, encrypted_size=17, storage_path=file_id + '.bin', nonce='fixture', authentication_tag='fixture', aad='fixture', ciphertext_sha256='0' * 64))
            db.session.commit()
        client = app.test_client()
        with client.session_transaction() as sess:
            sess['_user_id'] = str(uid)
            sess['_fresh'] = True
            sess['sv'] = 1
        response = client.get('/api/files/' + file_id + '/download')
        with app.app_context():
            recorded = db.session.query(AuditLog).filter_by(action='file.access_denied', actor_id=uid).count() == 1
            db.session.remove()
            db.engine.dispose()
        return dict(http_status=response.status_code, response=response.get_json(), audit_recorded=recorded,
                    ciphertext_returned=b'ciphertext' in response.data, fixture='isolated SQLite; separate test-client session')


def unauthorized_access_probe():
    """A separate process prevents test app configuration from changing live extensions."""
    import json
    import subprocess
    import sys
    runner = Path(__file__).resolve().parents[1] / 'acl_probe.py'
    result = subprocess.run([sys.executable, str(runner)], capture_output=True, text=True, timeout=20, check=True)
    return json.loads(result.stdout)
