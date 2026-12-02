import argparse
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def pdf(title):
    stream = f'BT /F1 18 Tf 50 760 Td ({title}) Tj 0 -30 Td (SYNTHETIC DEMO - No personal data) Tj ET'.encode()
    objects = [b'<< /Type /Catalog /Pages 2 0 R >>', b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
               b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
               b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream']
    result, offsets = b'%PDF-1.4\n', [0]
    for i, obj in enumerate(objects, 1):
        offsets.append(len(result))
        result += str(i).encode() + b' 0 obj\n' + obj + b'\nendobj\n'
    start = len(result)
    result += b'xref\n0 6\n0000000000 65535 f \n' + b''.join(f'{o:010d} 00000 n \n'.encode() for o in offsets[1:])
    result += f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n'.encode()
    return result


def generate(directory=None, large=True):
    directory = Path(directory or ROOT / 'client-data' / 'originals')
    directory.mkdir(parents=True, exist_ok=True)
    contents = {'Confidential_Report.txt': b'SECUREVAULT SYNTHETIC CONFIDENTIAL REPORT\nProject Aurora security review. Classification: demo only.\n' * 80,
                'Internal_Contract.pdf': pdf('Internal Contract - DEMO'), 'Project_Proposal.pdf': pdf('Project Proposal - DEMO'),
                'Finance_Overview.csv': b'period,department,budget_demo\n2026-Q1,Research,120000\n2026-Q2,Security,155000\n',
                'Research_Data.bin': os.urandom(128 * 1024), 'Demo_1MB.bin': os.urandom(1024 * 1024)}
    for name, data in contents.items():
        (directory / name).write_bytes(data)
    if large:
        for size in (10, 50):
            with (directory / f'Demo_{size}MB.bin').open('wb') as stream:
                for _ in range(size):
                    stream.write(os.urandom(1024 * 1024))
    return directory


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--small', action='store_true')
    args = parser.parse_args()
    print(generate(large=not args.small))
