"""Independent controlled Python benchmark. Keys never stored in the server directory."""
import argparse
import csv
import json
import os
import platform
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
import cryptography
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from crypto_core import keypair, OAEP
ROOT = Path(__file__).resolve().parents[1]


def measure(sizes=(1, 10, 50), types=('txt', 'pdf', 'bin'), repetitions=5):
    private = keypair()
    env = dict(runtime='Python cryptography', python=platform.python_version(), cryptography=cryptography.__version__,
               os=platform.platform(), processor=platform.processor(), machine=platform.machine(), cpu_count=os.cpu_count(),
               rsa_bits=3072, repetitions=repetitions, measurement='perf_counter_ns; AES enc/dec + OAEP wrap/unwrap; no network/disk/key generation',
               payload='txt=ASCII, pdf=PDF-prefixed synthetic bytes, bin=CSPRNG', source='independent-local-CLI')
    result = []
    for kind in types:
        for size in sizes:
            data = os.urandom(size * 1048576) if kind == 'bin' else b'A' * (size * 1048576)
            if kind == 'pdf':
                header = b'%PDF-1.4\n% synthetic byte-processing benchmark\n'
                data = header + data[len(header):]
            # Untimed warm-up for each workload.
            warm_key, warm_nonce = AESGCM.generate_key(bit_length=256), os.urandom(12)
            warm = AESGCM(warm_key).encrypt(warm_nonce, data, None)
            assert AESGCM(warm_key).decrypt(warm_nonce, warm, None) == data
            for run in range(1, repetitions+1):
                key, nonce = AESGCM.generate_key(bit_length=256), os.urandom(12)
                start = time.perf_counter_ns()
                encrypted = AESGCM(key).encrypt(nonce, data, None)
                t1 = time.perf_counter_ns()
                wrapped = private.public_key().encrypt(key, OAEP)
                t2 = time.perf_counter_ns()
                raw = private.decrypt(wrapped, OAEP)
                t3 = time.perf_counter_ns()
                recovered = AESGCM(raw).decrypt(nonce, encrypted, None)
                t4 = time.perf_counter_ns()
                assert recovered == data
                ms = lambda a,b: (a-b)/1e6
                result.append(dict(file_size=len(data), file_type=kind, algorithm='Python AES-GCM + RSA-OAEP',
                                   encryption_time_ms=ms(t1,start), wrapping_time_ms=ms(t2,t1), unwrapping_time_ms=ms(t3,t2),
                                   decryption_time_ms=ms(t4,t3), total_time_ms=ms(t4,start), throughput_mbps=size/((t1-start)/1e9),
                                   storage_overhead_bytes=len(encrypted)-len(data), run_number=run, environment_info=env,
                                   created_at=datetime.now(timezone.utc).replace(tzinfo=None)))
    return result


def main(repetitions=5, record=True):
    if repetitions < 5:
        raise SystemExit('At least 5 repetitions are required.')
    rows = measure(repetitions=repetitions)
    target = ROOT / 'artifacts' / 'benchmarks'
    target.mkdir(parents=True, exist_ok=True)
    (target/'python-runs.json').write_text(json.dumps(rows, indent=2, default=lambda value:value.isoformat()+'Z'),encoding='utf-8')
    with (target/'python-runs.csv').open('w',newline='',encoding='utf-8-sig') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader()
        for row in rows:
            writer.writerow({**row,'environment_info':json.dumps(row['environment_info'])})
    if record:
        sys.path.insert(0, str(ROOT/'backend'))
        from app import create_app
        from app.models import db, BenchmarkRun
        app=create_app()
        with app.app_context():
            for row in rows:
                db.session.add(BenchmarkRun(**row))
            db.session.commit()
    for size in (1,10,50):
        group=[r['encryption_time_ms'] for r in rows if r['file_size']==size*1048576 and r['file_type']=='bin']
        print(f'Binary {size:2} MiB: median AES encrypt {statistics.median(group):.3f} ms; n={len(group)}')
    print(f'{len(rows)} real measurements saved to {target}')


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--repetitions',type=int,default=5);parser.add_argument('--no-db',action='store_true')
    args=parser.parse_args();main(args.repetitions,not args.no_db)
