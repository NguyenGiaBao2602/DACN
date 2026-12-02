import copy
import hashlib
import os
import pytest
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives import serialization
from crypto_core import encrypt, decrypt, decode, encode, OAEP, encrypted_private_pem, fingerprint


def test_aes_256_key():
    assert len(AESGCM.generate_key(bit_length=256)) == 32


def test_aes_gcm_roundtrip():
    cipher, nonce, data = AESGCM(os.urandom(32)), os.urandom(12), os.urandom(1024)
    assert cipher.decrypt(nonce, cipher.encrypt(nonce, data, b'aad'), b'aad') == data


def test_rsa_oaep_wrap_unwrap(rsa_keys):
    key = os.urandom(32)
    assert rsa_keys[0].decrypt(rsa_keys[0].public_key().encrypt(key, OAEP), OAEP) == key


def test_wrong_rsa_key_rejected(rsa_keys):
    wrapped = rsa_keys[0].public_key().encrypt(os.urandom(32), OAEP)
    with pytest.raises(ValueError):
        rsa_keys[1].decrypt(wrapped, OAEP)


@pytest.mark.parametrize('field', ['ciphertext', 'authentication_tag', 'nonce'])
def test_modified_ciphertext_tag_nonce_rejected(rsa_keys, field):
    p = encrypt(b'fixture', 'fixture.txt', 'text/plain', [(1, 1, rsa_keys[0].public_key())])
    changed = bytearray(decode(p[field])); changed[0] ^= 1; p[field] = encode(changed)
    with pytest.raises(InvalidTag):
        decrypt(p, rsa_keys[0])


def test_aad_mismatch_rejected(rsa_keys):
    p = encrypt(b'fixture', 'fixture.txt', 'text/plain', [(1, 1, rsa_keys[0].public_key())])
    p['original_filename'] = 'changed.txt'
    with pytest.raises(ValueError):
        decrypt(p, rsa_keys[0])


def test_valid_file_exact_recovery_sha256(rsa_keys):
    data = os.urandom(5000)
    p = encrypt(data, 'dữ liệu.bin', 'application/octet-stream', [(1, 1, rsa_keys[0].public_key())])
    output = decrypt(p, rsa_keys[0])
    assert output == data
    assert hashlib.sha256(output).digest() == hashlib.sha256(data).digest()
    assert hashlib.sha256(data).hexdigest() not in str(p)


def test_unique_key_nonce_per_file(rsa_keys):
    p = encrypt(b'a', 'a.txt', 'text/plain', [(1, 1, rsa_keys[0].public_key())])
    q = encrypt(b'a', 'a.txt', 'text/plain', [(1, 1, rsa_keys[0].public_key())])
    assert (p['nonce'], p['wrapped_keys'][0]['wrapped_key']) != (q['nonce'], q['wrapped_keys'][0]['wrapped_key'])


def test_encrypted_pkcs8_and_wrong_passphrase(rsa_keys):
    pem = encrypted_private_pem(rsa_keys[0], 'SafePrivate!2026')
    assert pem.startswith(b'-----BEGIN ENCRYPTED PRIVATE KEY-----')
    restored = serialization.load_pem_private_key(pem, b'SafePrivate!2026')
    assert fingerprint(restored) == fingerprint(rsa_keys[0])
    with pytest.raises(ValueError):
        serialization.load_pem_private_key(pem, b'wrong')
