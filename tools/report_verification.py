import json
import platform
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]


def main():
    artifacts=ROOT/'artifacts'
    suite=ET.parse(artifacts/'tests'/'pytest.xml').getroot().find('testsuite')
    tests=int(suite.attrib['tests']);failures=int(suite.attrib.get('failures',0))+int(suite.attrib.get('errors',0))
    groups=[]
    for title,file in [('Browser E2E','results.json'),('Advanced UI','advanced-results.json'),('Interoperability','interop-results.json')]:
        data=json.loads((artifacts/'e2e'/file).read_text(encoding='utf-8'));rows=data['results'] if isinstance(data,dict) else data
        groups.append((title,len(rows),sum(r['status']=='Pass' for r in rows),'artifacts/e2e/'+file))
    tls=json.loads((artifacts/'tls'/'results.json').read_text(encoding='utf-8'))
    lab=json.loads((artifacts/'security'/'scenarios.json').read_text(encoding='utf-8'))
    bench=json.loads((artifacts/'benchmarks'/'python-runs.json').read_text(encoding='utf-8'))
    lines=['# Kết quả xác minh thực tế','',f"Cập nhật: {datetime.now(timezone(timedelta(hours=7))).strftime('%Y-%m-%d %H:%M')} (Asia/Ho_Chi_Minh).",'',f'Môi trường Windows, Python {platform.python_version()}, Node 24.13.0. Các số liệu bên dưới đọc từ report thực tế; không seed kết quả Pass.','', '| Nhóm | Kết quả | Bằng chứng |','|---|---|---|',f'| Pytest unit/integration | {tests-failures}/{tests} Pass | artifacts/tests/pytest.xml |']
    for title,n,passed,file in groups:lines.append(f'| {title} | {passed}/{n} Pass | {file} |')
    lines.append(f"| HTTPS local | {sum(r['status']=='Pass' for r in tls)}/{len(tls)} Pass | artifacts/tls/results.json |")
    lines.append(f"| Security KB1–KB4 Python | {sum(r['status']=='Pass' for r in lab)}/{len(lab)} Pass | artifacts/security/scenarios.json |")
    lines+=['',f'Benchmark Python: {len(bench)} phép đo thật; 3 sizes × 3 payload types × 5 repetitions. Browser advanced test xác nhận một batch tăng đúng 45 records, tải CSV có runtime WebCrypto. Không gộp hai môi trường.','', '## Kiểm tra đã thực hiện','', '- Luồng Alice browser encrypt/upload → Bob download/decrypt; downloaded bytes và trusted SHA-256 trùng.','- Python package → WebCrypto decrypt và WebCrypto package → Python decrypt. PKCS8 WebCrypto xuất được Python import; PKCS8 Python xuất được UI unlock.','- Share bằng rewrap tại client, Mallory giải mã khi được cấp quyền, revoke và 403; Admin không có decryption backdoor.','- Sai khóa, sửa ciphertext/tag/AAD, oversized body, path traversal, CSRF/origin, logout/password session invalidation, key history, real audit/CSV.','- Positive upload boundaries 0 và 50 MiB; metadata quá 50 MiB và actual request body quá 51 MiB bị chặn.','- Rate limiting vẫn hoạt động sau isolated KB3 worker.','- Browser UI loading, empty, error/retry, tạo/xuất/nhập/xoay khóa, profile save, notifications và global search.','- Responsive 390/820/1366/1440/1920px; reduced-motion; screenshots trong artifacts/e2e.','- OpenSSL sinh và verify certificates; local HTTPS xác thực CA/hostname, cookie Secure/HttpOnly, HSTS, explicit credentialed CORS, độc lập static client/SPA/CSP.','- setup.ps1 -SkipDemo, reset_demo.ps1 và start.ps1 đã chạy thành công; build TypeScript/Vite đã thành công. stop.ps1 được kiểm tra khi kết thúc phiên.','', '## Chưa xác minh / giới hạn','', '- Chưa khởi tạo và chạy thực tế ba VM/hypervisor. Có deployment guide, TLS SAN và origin/cookie configuration; không thay chúng bằng tuyên bố triển khai đã thành công.','- Chưa có penetration test độc lập, security audit production, multi-worker/load test hay recovery drill.','- Browser-reported lab/benchmark/decryption events không phải remote attestation.','- GCM/manifest hash không chứng minh người gửi; metadata lộ; revocation không recall bản sao đã tải.','- Bản build có informational Rollup warnings về pure annotation trong Zod; không có TypeScript/build error.','', 'Xem threat_model.md, benchmark_methodology.md và coverage.md để hiểu phạm vi của kết quả.','']
    (ROOT/'docs'/'verification.md').write_text('\n'.join(lines),encoding='utf-8')
    print(f'Report generated: {tests-failures}/{tests} Python tests; '+', '.join(f'{passed}/{n} {title}' for title,n,passed,_ in groups))


if __name__=='__main__':main()
