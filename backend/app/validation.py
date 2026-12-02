import base64
import json
import re
import uuid
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from hashlib import sha256

MAX_FILE = 50 * 1024 * 1024


def b64(value, size=None):
    if not isinstance(value, str):
        raise ValueError('Base64 không hợp lệ.')
    result = base64.b64decode(value, validate=True)
    if size is not None and len(result) != size:
        raise ValueError('Độ dài trường mã hóa không hợp lệ.')
    return result


def valid_uuid(value):
    try:
        parsed = uuid.UUID(value, version=4)
        return str(parsed) == value
    except (ValueError, TypeError, AttributeError):
        return False


def canonical_aad(meta):
    return json.dumps({k: meta[k] for k in ('file_id', 'package_version', 'original_filename', 'mime_type', 'original_size')},
                      separators=(',', ':'), ensure_ascii=False)


def validate_meta(meta):
    allowed = {'file_id', 'package_version', 'original_filename', 'mime_type', 'original_size', 'encrypted_size',
               'algorithm', 'nonce', 'authentication_tag', 'aad', 'wrapped_keys', 'encryption_time_ms'}
    if not isinstance(meta, dict) or set(meta) - allowed:
        raise ValueError('Metadata chứa trường không được phép.')
    if not valid_uuid(meta.get('file_id')) or meta.get('package_version') != 1:
        raise ValueError('File ID / phiên bản không hợp lệ.')
    name = meta.get('original_filename', '')
    if not isinstance(name, str) or not 1 <= len(name) <= 240 or re.search(r'[\x00-\x1f/\\]', name) or name in ('.', '..'):
        raise ValueError('Tên tệp không hợp lệ.')
    mime = meta.get('mime_type', '')
    if not isinstance(mime, str) or not re.fullmatch(r'[a-zA-Z0-9!#$&^_.+-]+/[a-zA-Z0-9!#$&^_.+-]+', mime) or len(mime) > 120:
        raise ValueError('MIME không hợp lệ.')
    size = meta.get('original_size')
    if type(size) is not int or not 0 <= size <= MAX_FILE:
        raise ValueError('Kích thước gốc phải từ 0 đến 50 MiB.')
    if type(meta.get('encrypted_size')) is not int or not size + 16 <= meta['encrypted_size'] <= size + 4096:
        raise ValueError('Kích thước bản mã không hợp lệ.')
    if meta.get('algorithm') != 'AES-256-GCM+RSA-OAEP-SHA256':
        raise ValueError('Thuật toán không được hỗ trợ.')
    b64(meta.get('nonce'), 12)
    b64(meta.get('authentication_tag'), 16)
    if meta.get('aad') != canonical_aad(meta):
        raise ValueError('AAD không đúng định dạng chuẩn hóa.')
    timing = meta.get('encryption_time_ms', 0)
    if type(timing) not in (int, float) or not 0 <= timing <= 3600000:
        raise ValueError('Thời gian không hợp lệ.')
    if not isinstance(meta.get('wrapped_keys'), list) or not 1 <= len(meta['wrapped_keys']) <= 20:
        raise ValueError('Cần 1–20 khóa người nhận.')
    return meta


def public_key(pem):
    if not isinstance(pem, str) or len(pem) > 3000 or not pem.startswith('-----BEGIN PUBLIC KEY-----'):
        raise ValueError('Chỉ chấp nhận SPKI public key PEM.')
    key = serialization.load_pem_public_key(pem.encode())
    if not isinstance(key, rsa.RSAPublicKey) or key.key_size != 3072 or key.public_numbers().e != 65537:
        raise ValueError('Yêu cầu RSA-3072, exponent 65537.')
    der = key.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    return sha256(der).hexdigest()
