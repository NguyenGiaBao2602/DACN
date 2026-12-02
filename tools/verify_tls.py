"""Launch real HTTPS API + standalone client and verify certificates with a CA, never skip TLS checks."""
import json
import os
import ssl
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]


def main():
    tls=ROOT/'deployment'/'tls'/'generated';target=ROOT/'artifacts'/'tls';target.mkdir(parents=True,exist_ok=True)
    env={**os.environ,'VAULT_MODE':'lab','VAULT_HOST':'127.0.0.1','VAULT_PORT':'5001',
         'TLS_CERT':str(tls/'vm2.crt'),'TLS_KEY':str(tls/'vm2.key'),'CLIENT_ORIGINS':'https://localhost:5174','SESSION_SAMESITE':'Lax'}
    ctx=ssl.create_default_context(cafile=str(tls/'lab-ca.crt'))
    results=[]
    with (target/'api.log').open('w') as api_log,(target/'client.log').open('w') as client_log:
        api=subprocess.Popen([sys.executable,str(ROOT/'backend'/'run.py')],cwd=ROOT,env=env,stdout=api_log,stderr=api_log)
        client=subprocess.Popen([sys.executable,str(ROOT/'tools'/'serve_client.py'),'--host','127.0.0.1','--port','5174',
                                 '--cert',str(tls/'vm3.crt'),'--key',str(tls/'vm3.key'),'--api-origin','https://localhost:5001'],cwd=ROOT,stdout=client_log,stderr=client_log)
        try:
            for attempt in range(40):
                try:
                    with urllib.request.urlopen('https://localhost:5001/api/health',context=ctx,timeout=2) as r:
                        data=json.load(r)
                    break
                except OSError:
                    time.sleep(.15)
            else:raise RuntimeError('HTTPS API failed to start.')
            assert data['status']=='online' and data['mode']=='lab'
            results.append(dict(name='API HTTPS certificate chain and hostname verified',status='Pass'))
            with urllib.request.urlopen('https://localhost:5001/api/auth/csrf',context=ctx,timeout=3) as r:
                cookie=r.headers.get('Set-Cookie','');assert 'Secure;' in cookie and 'HttpOnly;' in cookie and 'SameSite=Lax' in cookie
                assert r.headers.get('Strict-Transport-Security')
            results.append(dict(name='Real HTTPS Secure HttpOnly SameSite cookie and HSTS',status='Pass'))
            request=urllib.request.Request('https://localhost:5001/api/auth/csrf',headers={'Origin':'https://localhost:5174'})
            with urllib.request.urlopen(request,context=ctx,timeout=3) as r:
                assert r.headers.get('Access-Control-Allow-Origin')=='https://localhost:5174'
                assert r.headers.get('Access-Control-Allow-Credentials')=='true'
            results.append(dict(name='Explicit credentialed CORS origin',status='Pass'))
            with urllib.request.urlopen('https://localhost:5174/app/keys',context=ctx,timeout=3) as r:
                assert r.status==200 and 'SecureVault' in r.read().decode()
                assert "script-src 'self'" in r.headers.get('Content-Security-Policy','')
            results.append(dict(name='Independent HTTPS trusted client, SPA fallback and CSP',status='Pass'))
        finally:
            api.terminate();client.terminate();api.wait(timeout=10);client.wait(timeout=10)
    (target/'results.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    for row in results:print('PASS',row['name'])


if __name__=='__main__':main()
