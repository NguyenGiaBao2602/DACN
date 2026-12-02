import hashlib
import json
import sys
import io
import tempfile
from pathlib import Path
from cryptography.exceptions import InvalidTag
from crypto_core import keypair, encrypt, decrypt, decode, encode, OAEP, fingerprint
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
from app import create_app
from app.models import db, User, EncryptedFile, SecurityTestRun
from app.api import hasher
from app.lab import unauthorized_access_probe
from datetime import datetime, timezone


def run_all(record=True):
    key,wrong=keypair(),keypair()
    data=b'SECUREVAULT ISOLATED SYNTHETIC BASELINE\n'*50
    p=encrypt(data,'fixture.txt','text/plain',[(1,1,key.public_key())])
    evidence=[]
    with tempfile.TemporaryDirectory(prefix='vault-scenarios-') as tmp:
        # Inspect actual bytes written to an isolated ciphertext storage fixture.
        stored=Path(tmp)/'ciphertext.bin';stored.write_bytes(decode(p['ciphertext']))
        restored=decrypt(p,key)
        hash1,hash2=hashlib.sha256(data).hexdigest(),hashlib.sha256(restored).hexdigest()
        checks={'not_plaintext':data not in stored.read_bytes(),'roundtrip_hash_match':hash1==hash2}
        evidence.append(dict(scenario_code='KB1',status='Pass' if all(checks.values()) else 'Fail',expected_result='Ciphertext only; authorized recovery matches SHA-256',
                             evidence=dict(checks=checks,expected_sha256=hash1,recovered_sha256=hash2,ciphertext_preview=stored.read_bytes()[:48].hex(),storage_fixture='isolated temporary directory')))
    checks={}
    for field in ('ciphertext','authentication_tag'):
        modified=bytearray(decode(p[field]));modified[0]^=1
        try:
            decrypt({**p,field:encode(modified)},key);checks[field+'_rejected']=False
        except InvalidTag:
            checks[field+'_rejected']=True
    evidence.append(dict(scenario_code='KB2',status='Pass' if all(checks.values()) else 'Fail',expected_result='GCM refuses changed ciphertext and tag',evidence=dict(checks=checks,byte_offset=0,no_plaintext_output=all(checks.values()),error_name='InvalidTag')))
    probe=unauthorized_access_probe()
    passed=probe['http_status']==403 and probe['audit_recorded'] and not probe['ciphertext_returned']
    evidence.append(dict(scenario_code='KB3',status='Pass' if passed else 'Fail',expected_result='HTTP 403 and denied audit record',evidence=probe))
    rejected=False
    try:
        wrong.decrypt(decode(p['wrapped_keys'][0]['wrapped_key']),OAEP)
    except ValueError:
        rejected=True
    evidence.append(dict(scenario_code='KB4',status='Pass' if rejected else 'Fail',expected_result='Wrong RSA-OAEP private key cannot unwrap',evidence=dict(fingerprint=fingerprint(key),wrong_fingerprint=fingerprint(wrong),no_plaintext_output=rejected,error_name='ValueError')))
    for row in evidence:
        row['evidence']['source']='independent-Python-CLI'
        row['executed_at']=datetime.now(timezone.utc).isoformat()
    output=ROOT/'artifacts'/'security';output.mkdir(parents=True,exist_ok=True)
    (output/'scenarios.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
    if record:
        app=create_app()
        with app.app_context():
            actor=db.session.query(User).filter_by(username='alice').first()
            if actor:
                for row in evidence:
                    db.session.add(SecurityTestRun(actor_id=actor.id,scenario_code=row['scenario_code'],expected_result=row['expected_result'],actual_result=json.dumps(row['evidence']),status=row['status'],evidence=row['evidence']))
                db.session.commit()
    for row in evidence:
        print(f"{row['scenario_code']}: {row['status']}")
    return all(row['status']=='Pass' for row in evidence)


if __name__=='__main__':
    raise SystemExit(0 if run_all() else 1)
