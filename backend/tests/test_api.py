import io
import json
import os
import uuid
import copy
import pytest
from pathlib import Path
from sqlalchemy import select
from app.models import db, PublicKey, AuditLog, BenchmarkRun, User
from app.validation import MAX_FILE, canonical_aad
from crypto_core import decode, decrypt, public_pem, fingerprint, OAEP, encode
from conftest import signin, PASSWORD


def upload(state, package=None):
    p = package or state['package']
    meta = {k: v for k, v in p.items() if k not in ('ciphertext', 'created_at')}
    return state['alice'].post('/api/files/upload', data={'metadata': json.dumps(meta, ensure_ascii=False),
                        'ciphertext': (io.BytesIO(decode(p['ciphertext'])), 'untrusted-name.bin')}, headers=state['headers'][0])


def test_unauthenticated_upload_rejected(app):
    assert app.test_client().post('/api/files/upload').status_code == 401


def test_recipient_lookup_resolves_username_to_active_public_key(prepared):
    response = prepared['alice'].get('/api/users/bob/recipient')
    assert response.status_code == 200
    assert response.json['recipient']['username'] == 'bob'
    assert response.json['recipient']['key']['user_id'] == 2
    assert response.json['recipient']['key']['status'] == 'active'
    assert prepared['alice'].get('/api/users/missing/recipient').status_code == 404


def test_recipient_lookup_hides_accounts_without_active_key(app, prepared):
    with app.app_context():
        db.session.scalar(select(PublicKey).where(PublicKey.user_id == 2)).status = 'retired'
        db.session.commit()
    assert prepared['alice'].get('/api/users/bob/recipient').status_code == 404


def test_user_directory_does_not_disclose_public_keys(prepared):
    response = prepared['alice'].get('/api/users')
    assert response.status_code == 200
    assert all('key' not in user for user in response.json['users'])


def test_alice_bob_full_workflow(prepared, rsa_keys):
    response = upload(prepared)
    assert response.status_code == 201, response.json
    fid = prepared['package']['file_id']
    received = prepared['bob'].get(f'/api/files/{fid}/download')
    assert received.status_code == 200
    assert len(received.json['wrapped_keys']) == 1
    assert set(received.json['wrapped_keys'][0]) == {'wrapped_key'}
    assert not {'user_id', 'public_key_id', 'fingerprint', 'created_at', 'encrypted_size'} & set(received.json)
    assert decrypt(received.json, rsa_keys[1]) == prepared['original']


def test_unauthorized_access_403_and_audit(app, prepared):
    assert upload(prepared).status_code == 201
    fid = prepared['package']['file_id']
    response = prepared['mallory'].get(f'/api/files/{fid}/download')
    assert response.status_code == 403
    assert 'ciphertext' not in response.json
    with app.app_context():
        assert db.session.scalar(select(AuditLog).where(AuditLog.action == 'file.access_denied', AuditLog.actor_id == 3))


def test_admin_has_no_decryption_backdoor(app, prepared):
    upload(prepared)
    admin = app.test_client(); signin(admin, 'admin')
    assert admin.get('/api/files/'+prepared['package']['file_id']+'/download').status_code == 403
    assert admin.get('/api/security/audit-logs').status_code == 200


@pytest.mark.parametrize('identifier,expected', [('not-a-uuid', 400), ('../../secrets', 404), (str(uuid.uuid4()), 404)])
def test_invalid_and_missing_file_ids(prepared, identifier, expected):
    assert prepared['alice'].get('/api/files/'+identifier+'/download').status_code == expected


def test_upload_metadata_over_50mib(prepared):
    p = copy.deepcopy(prepared['package']); p['original_size'] = MAX_FILE + 1
    assert upload(prepared, p).status_code == 400


def test_request_body_too_large(app, prepared):
    # A real oversized body, not only a declared content-length.
    response = prepared['alice'].post('/api/files/upload', data=b'x'*(51*1024*1024+1),
                                     content_type='application/octet-stream', headers=prepared['headers'][0])
    assert response.status_code == 413


@pytest.mark.parametrize('name', ['../secret.txt', 'a\\b.txt', '.', 'bad\x00.txt'])
def test_path_traversal_names_rejected(prepared, name):
    p = copy.deepcopy(prepared['package']); p['original_filename'] = name; p['aad'] = canonical_aad(p)
    assert upload(prepared, p).status_code == 400


def test_ciphertext_length_mismatch(prepared):
    p = copy.deepcopy(prepared['package']); p['encrypted_size'] += 1
    assert upload(prepared, p).status_code == 400


def test_no_plaintext_or_private_keys_on_storage(app, prepared):
    assert upload(prepared).status_code == 201
    storage = Path(app.config['STORAGE_DIR'])
    files = list(storage.iterdir())
    assert len(files) == 1 and files[0].suffix == '.bin'
    assert prepared['original'] not in files[0].read_bytes()
    assert b'PRIVATE KEY' not in files[0].read_bytes()
    with app.app_context():
        db_bytes = Path(db.engine.url.database).read_bytes()
        assert prepared['original'] not in db_bytes
        assert b'BEGIN PRIVATE KEY' not in db_bytes
        assert b'BEGIN ENCRYPTED PRIVATE KEY' not in db_bytes


def test_csrf_and_origin_enforced(prepared):
    assert prepared['alice'].post('/api/auth/logout').status_code == 403
    assert prepared['alice'].post('/api/auth/logout', headers={**prepared['headers'][0], 'Origin': 'https://evil.test'}).status_code == 403


def test_key_endpoint_rejects_private_material(prepared):
    assert prepared['alice'].post('/api/keys/public', json={'private_key': 'forbidden'}, headers=prepared['headers'][0]).status_code == 400


def test_private_key_vault_accepts_pin_encrypted_json_and_rejects_plaintext(prepared):
    vault_value = json.dumps({
        'v': 1,
        'salt': 'AAAAAAAAAAAAAAAAAAAAAA==',
        'iv': 'AAAAAAAAAAAAAAAA',
        'ciphertext': 'A' * 400,
    })
    response = prepared['alice'].put(
        '/api/keys/private-vault',
        json={'encrypted_private_key': vault_value},
        headers=prepared['headers'][0],
    )
    assert response.status_code == 200
    stored = prepared['alice'].get('/api/keys/private-vault', headers=prepared['headers'][0])
    assert stored.status_code == 200
    assert stored.json['encrypted_private_key'] == vault_value
    assert stored.json['recovery_enabled'] is False

    invalid = prepared['alice'].put(
        '/api/keys/private-vault',
        json={'encrypted_private_key': '-----BEGIN PRIVATE KEY-----plain-key'},
        headers=prepared['headers'][0],
    )
    assert invalid.status_code == 400


def test_private_key_vault_accepts_recovery_wrapped_key(prepared):
    encrypted_record = {
        'salt': 'AAAAAAAAAAAAAAAAAAAAAA==',
        'iv': 'AAAAAAAAAAAAAAAA',
        'ciphertext': 'A' * 400,
    }
    value = json.dumps({'v': 2, 'pin': encrypted_record, 'recovery': encrypted_record})
    response = prepared['alice'].put(
        '/api/keys/private-vault',
        json={'encrypted_private_key': value},
        headers=prepared['headers'][0],
    )
    assert response.status_code == 200
    stored = prepared['alice'].get('/api/keys/private-vault', headers=prepared['headers'][0])
    assert stored.status_code == 200
    assert stored.json['recovery_enabled'] is True
    assert stored.json['encrypted_private_key'] == value

    invalid = prepared['alice'].put(
        '/api/keys/private-vault',
        json={'encrypted_private_key': json.dumps({'v': 2, 'pin': encrypted_record})},
        headers=prepared['headers'][0],
    )
    assert invalid.status_code == 400


def test_register_login_password_hash_and_logout(app):
    client = app.test_client(); token = client.get('/api/auth/csrf').json['csrf_token']
    response = client.post('/api/auth/register', json={'email': 'new@vault.test', 'username': 'newuser', 'full_name': 'New User', 'password': PASSWORD}, headers={'X-CSRF-Token': token})
    assert response.status_code == 201
    login = client.post('/api/auth/login', json={'email': 'new@vault.test', 'password': PASSWORD}, headers={'X-CSRF-Token': token})
    assert login.status_code == 200
    cookie = login.headers.get('Set-Cookie')
    assert 'HttpOnly' in cookie and 'SameSite=Lax' in cookie
    assert client.post('/api/auth/logout', headers={'X-CSRF-Token': login.json['csrf_token']}).status_code == 200
    assert client.get('/api/auth/me').status_code == 401


def test_wrong_password_generic_failure(app):
    c = app.test_client(); token = c.get('/api/auth/csrf').json['csrf_token']
    assert c.post('/api/auth/login', json={'email': 'alice@vault.test', 'password': 'wrong'}, headers={'X-CSRF-Token': token}).status_code == 401


def test_password_change_invalidates_other_sessions(app):
    a,b = app.test_client(), app.test_client(); hdr = signin(a,'alice'); signin(b,'alice')
    r=a.put('/api/auth/password', json={'current_password':PASSWORD,'new_password':'DifferentSecure!2026'},headers=hdr)
    assert r.status_code==200
    assert a.get('/api/auth/me').status_code==200
    assert b.get('/api/auth/me').status_code==401


def test_rewrap_share_revoke_and_delete(prepared, rsa_keys):
    upload(prepared); fid=prepared['package']['file_id']; p=prepared['bob'].get(f'/api/files/{fid}/download').json
    raw = rsa_keys[1].decrypt(decode(p['wrapped_keys'][0]['wrapped_key']), OAEP)
    key=prepared['pubs'][2]
    grant=dict(user_id=3, public_key_id=key['id'], fingerprint=key['fingerprint_sha256'], wrapped_key=encode(rsa_keys[2].public_key().encrypt(raw,OAEP)))
    assert prepared['bob'].post(f'/api/files/{fid}/share',json={'wrapped_keys':[grant]},headers=prepared['headers'][1]).status_code==200
    cached=prepared['mallory'].get(f'/api/files/{fid}/download').json
    assert decrypt(cached,rsa_keys[2])==prepared['original']
    assert prepared['bob'].delete(f'/api/files/{fid}',headers=prepared['headers'][1]).status_code==403
    assert prepared['alice'].post(f'/api/files/{fid}/revoke',json={'recipient_id':3},headers=prepared['headers'][0]).status_code==200
    assert prepared['mallory'].get(f'/api/files/{fid}/download').status_code==403
    # Revocation cannot recall a cached package.
    assert decrypt(cached,rsa_keys[2])==prepared['original']
    assert prepared['alice'].delete(f'/api/files/{fid}',headers=prepared['headers'][0]).status_code==200
    assert prepared['bob'].get(f'/api/files/{fid}/download').status_code==404


def test_rotation_old_data_survives_and_stale_upload_rejected(prepared,rsa_keys):
    upload(prepared);fid=prepared['package']['file_id']
    response=prepared['bob'].post('/api/keys/rotate',json={'public_key_pem':public_pem(rsa_keys[2])},headers=prepared['headers'][1])
    assert response.status_code==201 and response.json['key']['key_version']==2
    old=prepared['bob'].get(f'/api/files/{fid}/download').json
    assert decrypt(old,rsa_keys[1])==prepared['original']
    with pytest.raises(ValueError, match='No wrapped key matches'):
        decrypt(old,rsa_keys[2])
    p=copy.deepcopy(prepared['package']);p['file_id']=str(uuid.uuid4());p['aad']=canonical_aad(p)
    assert upload(prepared,p).status_code==400


def test_audit_scope_and_exports(prepared,app):
    upload(prepared)
    assert all(l['actor_id']==2 for l in prepared['bob'].get('/api/security/audit-logs').json['logs'])
    assert 'file.upload' in [l['action'] for l in prepared['alice'].get('/api/security/audit-logs').json['logs']]
    assert prepared['alice'].get('/api/security/audit-logs?format=csv').mimetype=='text/csv'
    assert prepared['alice'].get('/api/security/audit-logs?format=json').mimetype=='application/json'
    assert prepared['alice'].get('/api/security/audit-logs?date=bad').status_code==400


def test_real_dashboard_aggregates(prepared):
    assert prepared['alice'].get('/api/dashboard/overview').json['total_files']==0
    upload(prepared)
    data=prepared['alice'].get('/api/dashboard/overview').json
    assert data['total_files']==1 and data['shared_files']==1
    assert data['storage_bytes']==prepared['package']['encrypted_size']
    assert sum(t['value'] for t in data['types'])==1


def test_lab_kb3_actual_403(prepared):
    response=prepared['alice'].post('/api/security/scenarios/KB3/run',json={},headers=prepared['headers'][0])
    assert response.status_code==200, response.json
    assert response.json['run']['status']=='Pass'
    assert response.json['run']['evidence']['http_status']==403


def test_benchmark_export_and_admin_only(app, prepared):
    assert prepared['alice'].post('/api/benchmarks/run',json={'runs':[]},headers=prepared['headers'][0]).status_code==403
    # These values are measured by an actual short crypto run rather than fixture performance constants.
    from benchmark import measure
    rows = measure(sizes=(1,),types=('bin',),repetitions=1)
    with app.app_context():
        db.session.add(BenchmarkRun(**rows[0]));db.session.commit()
    response=prepared['alice'].get('/api/benchmarks/export')
    assert response.status_code==200 and b'encryption_time_ms' in response.data and b'Python cryptography' in response.data


def test_duplicate_upload_rejected_without_overwrite(prepared):
    assert upload(prepared).status_code==201
    assert upload(prepared).status_code==409


def test_lab_mode_tls_and_secure_cookie(app):
    app.config.update(MODE='lab',SESSION_COOKIE_SECURE=True)
    client=app.test_client()
    assert client.get('/api/health').status_code==400
    r=client.get('/api/auth/csrf',base_url='https://localhost')
    assert r.status_code==200 and 'Secure;' in r.headers['Set-Cookie']


def test_rate_limit_survives_isolated_kb3_worker(app):
    from app import create_app
    from app.lab import unauthorized_access_probe
    config={**app.config,'TESTING':True,'RATELIMIT_ENABLED':True}
    rate_app=create_app(config)
    c=rate_app.test_client();token=c.get('/api/auth/csrf').json['csrf_token']
    assert unauthorized_access_probe()['http_status']==403
    for _ in range(10):
        assert c.post('/api/auth/login',json={'email':'rate-check@vault.test','password':'wrong'},headers={'X-CSRF-Token':token}).status_code==401
    assert c.post('/api/auth/login',json={'email':'rate-check@vault.test','password':'wrong'},headers={'X-CSRF-Token':token}).status_code==429
    with rate_app.app_context():
        db.session.remove();db.engine.dispose()


def test_malformed_login_json_returns_400(app):
    c=app.test_client();token=c.get('/api/auth/csrf').json['csrf_token']
    assert c.post('/api/auth/login',json=['invalid'],headers={'X-CSRF-Token':token}).status_code==400


@pytest.mark.parametrize('size',[0,50*1024*1024])
def test_upload_positive_size_boundaries(prepared,rsa_keys,size):
    from crypto_core import encrypt
    p=encrypt(b'Z'*size,'boundary.bin','application/octet-stream',[(2,prepared['pubs'][1]['id'],rsa_keys[1].public_key())])
    assert upload(prepared,p).status_code==201
