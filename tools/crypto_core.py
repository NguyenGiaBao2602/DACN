"""Reference client-side/CLI crypto. Never imported by storage API."""
import base64
import hashlib
import json
import os
import struct
import uuid
from datetime import datetime, timezone
from cryptography.hazmat.primitives import hashes, serialization, padding as sympadding
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ALGORITHM = 'AES-256-GCM+RSA-OAEP-SHA256'
OAEP = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)


def encode(data):
    return base64.b64encode(data).decode()


def decode(data):
    return base64.b64decode(data, validate=True)


def keypair():
    return rsa.generate_private_key(public_exponent=65537, key_size=3072)


def public_pem(key):
    public = key.public_key() if hasattr(key, 'public_key') else key
    return public.public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo).decode()


def fingerprint(key):
    public = key.public_key() if hasattr(key, 'public_key') else key
    return hashlib.sha256(public.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).hexdigest()


def _der(tag, data):
    length = len(data)
    length_bytes = bytes([length]) if length < 128 else bytes([128 + (length.bit_length() + 7) // 8]) + length.to_bytes((length.bit_length() + 7) // 8, 'big')
    return bytes([tag]) + length_bytes + data


def encrypted_private_pem(key, passphrase):
    """Standard EncryptedPrivateKeyInfo PBES2, PBKDF2-HMAC-SHA256 600k, AES256-CBC."""
    if len(passphrase) < 12:
        raise ValueError('Passphrase requires 12 characters.')
    salt, iv = os.urandom(16), os.urandom(16)
    wrapping_key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=600000).derive(passphrase.encode())
    plain = key.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    padder = sympadding.PKCS7(128).padder()
    padded = padder.update(plain) + padder.finalize()
    enc = Cipher(algorithms.AES(wrapping_key), modes.CBC(iv)).encryptor()
    ciphertext = enc.update(padded) + enc.finalize()
    seq = lambda data: _der(0x30, data)
    oid = lambda hexvalue: _der(6, bytes.fromhex(hexvalue))
    integer = lambda val: _der(2, b'\0' + val.to_bytes((val.bit_length() + 7) // 8, 'big') if val.bit_length() % 8 == 0 else val.to_bytes((val.bit_length() + 7) // 8, 'big'))
    prf = seq(oid('2a864886f70d0209') + b'\x05\x00')
    kdf = seq(oid('2a864886f70d01050c') + seq(_der(4, salt) + integer(600000) + prf))
    cipher = seq(oid('60864801650304012a') + _der(4, iv))
    info = seq(seq(oid('2a864886f70d01050d') + seq(kdf + cipher)) + _der(4, ciphertext))
    encoded = encode(info)
    return ('-----BEGIN ENCRYPTED PRIVATE KEY-----\n' + '\n'.join(encoded[i:i+64] for i in range(0, len(encoded), 64)) + '\n-----END ENCRYPTED PRIVATE KEY-----\n').encode()


def aad(meta):
    return json.dumps({k: meta[k] for k in ('file_id', 'package_version', 'original_filename', 'mime_type', 'original_size')}, ensure_ascii=False, separators=(',', ':'))


def encrypt(data, name, mime, recipients, file_id=None):
    meta = dict(file_id=file_id or str(uuid.uuid4()), package_version=1, original_filename=name, mime_type=mime, original_size=len(data))
    meta['aad'] = aad(meta)
    manifest = json.dumps({'sha256': hashlib.sha256(data).hexdigest()}, separators=(',', ':')).encode()
    body = struct.pack('>I', len(manifest)) + manifest + data
    aes = AESGCM.generate_key(bit_length=256)
    nonce = os.urandom(12)
    encrypted = AESGCM(aes).encrypt(nonce, body, meta['aad'].encode())
    wrapped = []
    for user_id, key_id, public in recipients:
        wrapped.append(dict(user_id=user_id, public_key_id=key_id, fingerprint=fingerprint(public), wrapped_key=encode(public.encrypt(aes, OAEP))))
    return dict(**meta, algorithm=ALGORITHM, nonce=encode(nonce), authentication_tag=encode(encrypted[-16:]),
                ciphertext=encode(encrypted[:-16]), encrypted_size=len(encrypted), wrapped_keys=wrapped,
                created_at=datetime.now(timezone.utc).isoformat())


def decrypt(package, private):
    if package['package_version'] != 1 or package['algorithm'] != ALGORITHM or package['aad'] != aad(package):
        raise ValueError('Invalid protocol/AAD.')
    aes = None
    private_fingerprint = fingerprint(private)
    for grant in package['wrapped_keys']:
        if grant.get('fingerprint') and grant['fingerprint'] != private_fingerprint:
            continue
        try:
            aes = private.decrypt(decode(grant['wrapped_key']), OAEP)
            break
        except ValueError:
            continue
    if aes is None:
        raise ValueError('No wrapped key matches the private key.')
    body = AESGCM(aes).decrypt(decode(package['nonce']), decode(package['ciphertext']) + decode(package['authentication_tag']), package['aad'].encode())
    length = struct.unpack('>I', body[:4])[0]
    if length > 4096 or len(body) < length + 4:
        raise ValueError('Invalid manifest.')
    manifest = json.loads(body[4:4+length])
    plain = body[4+length:]
    if len(plain) != package['original_size'] or hashlib.sha256(plain).hexdigest() != manifest['sha256']:
        raise ValueError('Integrity mismatch.')
    return plain
