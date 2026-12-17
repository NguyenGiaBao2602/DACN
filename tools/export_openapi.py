import json
import re
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'backend'))
from app import create_app
from openapi_vi import localize_contract


def main():
    app=create_app();paths={}
    for rule in app.url_map.iter_rules():
        if not rule.rule.startswith('/api/'):continue
        path=re.sub(r'<(?:int:)?([^>]+)>',r'{\1}',rule.rule)
        for method in sorted(rule.methods-{'OPTIONS','HEAD'}):
            public=rule.rule in ('/api/auth/csrf','/api/auth/register','/api/auth/login','/api/health')
            operation=dict(summary=rule.endpoint.split('.')[-1].replace('_',' '),operationId=method.lower()+'_'+rule.endpoint.replace('.','_')+'_'+str(len(paths)),
                           tags=[path.split('/')[2]],security=[] if public else [{'sessionCookie':[]}],
                           responses={'200':{'description':'Successful JSON response'},'400':{'description':'Invalid request'},'401':{'description':'Authentication required'},'403':{'description':'Permission, CSRF or origin denied'},'404':{'description':'Not found'},'429':{'description':'Rate limited'}})
            parameters=[]
            for name in rule.arguments:
                parameters.append(dict(name=name,**{'in':'path'},required=True,schema={'type':'integer' if name in ('user_id','key_id','run_id') else 'string'}))
            if method in ('POST','PUT','DELETE'):
                parameters.append(dict(name='X-CSRF-Token',**{'in':'header'},required=True,schema={'type':'string'},description='Obtain from GET /api/auth/csrf; replaced on login.'))
            if parameters:operation['parameters']=parameters
            if method in ('POST','PUT'):
                operation['requestBody']={'required':True,'content':{'application/json':{'schema':{'type':'object'}}}}
            key=rule.rule
            request_fields={
              '/api/auth/login':{'email':{'type':'string','format':'email'},'password':{'type':'string','maxLength':128}},
              '/api/auth/register':{'email':{'type':'string','format':'email'},'username':{'type':'string','minLength':3},'full_name':{'type':'string'},'password':{'type':'string','minLength':12,'maxLength':128}},
              '/api/auth/password':{'current_password':{'type':'string'},'new_password':{'type':'string','minLength':12,'maxLength':128}},
              '/api/auth/profile':{'full_name':{'type':'string','minLength':1,'maxLength':100}},
              '/api/keys/public':{'public_key_pem':{'type':'string','description':'RSA3072 SPKI only. Never send a private key.'}},
              '/api/keys/rotate':{'public_key_pem':{'type':'string'}},
              '/api/files/<file_id>/share':{'wrapped_keys':{'type':'array','items':{'$ref':'#/components/schemas/Grant'},'minItems':1,'maxItems':20}},
              '/api/files/<file_id>/revoke':{'recipient_id':{'type':'integer'}},
              '/api/files/<file_id>/events':{'event':{'enum':['decrypt.success','decrypt.failure','integrity.failure']}},
              '/api/benchmarks/run':{'runs':{'type':'array','minItems':1,'maxItems':150,'items':{'type':'object'},'description':'Admin: measured client-reported WebCrypto results only.'}},
            }
            if method in ('POST','PUT') and key in request_fields:
                props=request_fields[key];operation['requestBody']['content']['application/json']['schema']={'type':'object','properties':props,'required':list(props)}
            if key=='/api/files/upload':
                operation['requestBody']={'required':True,'content':{'multipart/form-data':{'schema':{'type':'object','required':['metadata','ciphertext'],'properties':{'metadata':{'type':'string','description':'JSON UploadMetadata; no plaintext hash or private keys.'},'ciphertext':{'type':'string','format':'binary','description':'Ciphertext without trailing GCM tag. Original file limit 50 MiB.'}}}}}}
                operation['responses']['201']={'description':'Ciphertext stored; file metadata returned'}
                operation['responses']['413']={'description':'Original file exceeds 50 MiB or request body exceeds 51 MiB'}
            if method=='GET' and key=='/api/files/<file_id>/download':
                operation['responses']['200']={'description':'Encrypted package with current user wrapped keys only; grant identifiers and nonessential timestamps/sizes omitted','content':{'application/json':{'schema':{'$ref':'#/components/schemas/DownloadedVaultPackage'}}}}
            paths.setdefault(path,{})[method.lower()]=operation
    grant={'type':'object','additionalProperties':False,'properties':{'user_id':{'type':'integer'},'public_key_id':{'type':'integer'},'fingerprint':{'type':'string','pattern':'^[0-9a-f]{64}$'},'wrapped_key':{'type':'string','contentEncoding':'base64','description':'RSA OAEP 384 bytes'}},'required':['user_id','public_key_id','fingerprint','wrapped_key']}
    properties={'package_version':{'const':1},'file_id':{'type':'string','format':'uuid'},'original_filename':{'type':'string','maxLength':240},'mime_type':{'type':'string'},'original_size':{'type':'integer','minimum':0,'maximum':52428800},'encrypted_size':{'type':'integer'},'algorithm':{'const':'AES-256-GCM+RSA-OAEP-SHA256'},'nonce':{'type':'string','contentEncoding':'base64','description':'12 bytes'},'authentication_tag':{'type':'string','contentEncoding':'base64','description':'16 bytes, separate from ciphertext'},'aad':{'type':'string','description':'Canonical UTF8 JSON in exact field order; see architecture.md'},'ciphertext':{'type':'string','contentEncoding':'base64'},'wrapped_keys':{'type':'array','items':{'$ref':'#/components/schemas/Grant'}},'created_at':{'type':'string','format':'date-time'}}
    package={'type':'object','properties':properties,'required':[k for k in properties if k!='created_at']}
    download_properties={k:v for k,v in properties.items() if k not in ('encrypted_size','created_at')}
    download_properties['wrapped_keys']={'type':'array','items':{'$ref':'#/components/schemas/DownloadedGrant'}}
    download_package={'type':'object','properties':download_properties,'required':list(download_properties)}
    downloaded_grant={'type':'object','additionalProperties':False,'properties':{'wrapped_key':grant['properties']['wrapped_key']},'required':['wrapped_key']}
    contract={'openapi':'3.1.0','info':{'title':'SecureVault API','version':'1.0.0','description':'Ciphertext-only storage. Public metadata visible. Trusted client crypto, explicit ACL and CSRF.'},'servers':[{'url':'http://127.0.0.1:5000','description':'Loopback development only'},{'url':'https://api.securevault.test:5000','description':'Three-VM lab'}], 'paths':paths,'components':{'securitySchemes':{'sessionCookie':{'type':'apiKey','in':'cookie','name':'session'}},'schemas':{'Grant':grant,'DownloadedGrant':downloaded_grant,'VaultPackage':package,'DownloadedVaultPackage':download_package,'UploadMetadata':{'type':'object','properties':{k:v for k,v in properties.items() if k not in ('ciphertext','created_at')},'required':[k for k in properties if k not in ('ciphertext','created_at')]}}}}
    (ROOT/'docs'/'openapi.json').write_text(json.dumps(localize_contract(contract),indent=2,ensure_ascii=False),encoding='utf-8')
    print(f'Exported {len(paths)} API paths.')


if __name__=='__main__':main()
