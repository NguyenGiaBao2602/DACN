import csv
import io
import json
import secrets
import re
import hashlib
from functools import wraps
from pathlib import Path
from datetime import datetime, timedelta
from collections import Counter, defaultdict
from flask import Blueprint, request, jsonify, session, current_app, abort, Response
from flask_login import login_required, login_user, logout_user, current_user
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError
from sqlalchemy import or_, select, func
from .models import db, User, PublicKey, PrivateKeyVault, EncryptedFile, FileRecipient, AuditLog, BenchmarkRun, SecurityTestRun, now
from .validation import validate_meta, public_key, b64, valid_uuid
from . import limiter

api = Blueprint('api', __name__)
hasher = PasswordHasher()
DUMMY_HASH = hasher.hash(secrets.token_urlsafe(32))


def payload():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, description='Dữ liệu gửi lên phải là một đối tượng JSON hợp lệ.')
    return data


@api.errorhandler(400)
@api.errorhandler(403)
@api.errorhandler(404)
@api.errorhandler(409)
def http_error(error):
    return jsonify(error=error.description), error.code


def audit(action, resource=None, result='success', details=None, actor=None):
    db.session.add(AuditLog(actor_id=actor if actor is not None else (current_user.id if current_user.is_authenticated else None),
                           action=action, resource_type='file' if resource else 'system', resource_id=resource,
                           ip_address=request.remote_addr, result=result, details_json=details or {}))


def admin_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        if current_user.role != 'admin':
            abort(403, description='Chỉ quản trị viên được thực hiện thao tác này.')
        return fn(*args, **kwargs)
    return wrapper


def valid_password(value):
    return isinstance(value, str) and 12 <= len(value) <= 128 and bool(re.search('[a-z]', value)) and bool(re.search('[A-Z]', value)) and bool(re.search('[0-9]', value))


def login_bucket():
    data = request.get_json(silent=True)
    email = str(data.get('email', '')).strip().lower()[:254] if isinstance(data, dict) else ''
    return str(request.remote_addr) + ':' + email


@api.post('/auth/register')
@limiter.limit('5 per minute')
def register():
    data = payload()
    email = str(data.get('email', '')).strip().lower()
    username = str(data.get('username', '')).strip().lower()
    full_name = str(data.get('full_name', '')).strip()
    if not re.fullmatch(r'[a-z0-9_.-]{3,40}', username) or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email) or len(email) > 254 or not 1 <= len(full_name) <= 100:
        abort(400, description='Họ tên, tên đăng nhập hoặc địa chỉ email không hợp lệ.')
    if not valid_password(data.get('password')):
        abort(400, description='Mật khẩu cần 12–128 ký tự, có chữ hoa, chữ thường và số.')
    if db.session.scalar(select(User).where(or_(User.email == email, User.username == username))):
        abort(409, description='Tên đăng nhập hoặc địa chỉ email đã được sử dụng.')
    user = User(username=username, full_name=full_name, email=email, password_hash=hasher.hash(data['password']))
    db.session.add(user)
    db.session.flush()
    audit('account.register', actor=user.id)
    db.session.commit()
    return jsonify(user=user.public()), 201


@api.post('/auth/login')
@limiter.limit('60 per minute')
@limiter.limit('10 per minute', key_func=login_bucket)
def signin():
    data = payload()
    email = str(data.get('email', '')).strip().lower()
    password = data.get('password', '')
    if not isinstance(password, str) or len(password) > 128:
        abort(400, description='Dữ liệu đăng nhập không hợp lệ.')
    user = db.session.scalar(select(User).where(User.email == email))
    try:
        hasher.verify(user.password_hash if user else DUMMY_HASH, password)
        valid = bool(user and user.status == 'active')
    except (VerifyMismatchError, InvalidHashError):
        valid = False
    if not valid:
        audit('auth.login', result='failure', actor=user.id if user else None)
        db.session.commit()
        return jsonify(error='Email hoặc mật khẩu không đúng.'), 401
    session.clear()
    login_user(user, remember=False, fresh=True)
    session['sv'] = user.session_version
    session['csrf'] = secrets.token_urlsafe(32)
    session.permanent = True
    user.last_login = now()
    audit('auth.login')
    db.session.commit()
    return jsonify(user=user.public(), csrf_token=session['csrf'])


@api.get('/auth/me')
@login_required
def me():
    return jsonify(user=current_user.public())


@api.post('/auth/logout')
@login_required
def signout():
    audit('auth.logout')
    current_user.session_version += 1
    db.session.commit()
    logout_user()
    session.clear()
    return jsonify(ok=True)


@api.put('/auth/password')
@login_required
@limiter.limit('5 per minute')
def password_change():
    data = payload()
    if not valid_password(data.get('new_password')) or not isinstance(data.get('current_password'), str) or len(data['current_password']) > 128:
        abort(400, description='Mật khẩu mới cần 12–128 ký tự, có chữ hoa, chữ thường và số.')
    try:
        hasher.verify(current_user.password_hash, data['current_password'])
    except VerifyMismatchError:
        abort(403, description='Mật khẩu hiện tại không đúng.')
    current_user.password_hash = hasher.hash(data['new_password'])
    current_user.session_version += 1
    session['sv'] = current_user.session_version
    audit('account.password_change')
    db.session.commit()
    return jsonify(ok=True)


@api.put('/auth/profile')
@login_required
def profile():
    name = payload().get('full_name')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
        abort(400, description='Tên không hợp lệ.')
    current_user.full_name = name.strip()
    audit('account.profile_update')
    db.session.commit()
    return jsonify(user=current_user.public())


@api.get('/users')
@login_required
def users():
    rows = db.session.scalars(select(User).where(User.status == 'active').order_by(User.full_name)).all()
    return jsonify(users=[u.public() for u in rows])


@api.get('/users/<username>/recipient')
@login_required
@limiter.limit('60 per minute')
def user_recipient(username):
    username = username.lower()
    if not re.fullmatch(r'[a-z0-9_.-]{3,40}', username):
        abort(404, description='Không tìm thấy người nhận đang hoạt động hoặc chưa đăng ký khóa công khai.')
    account = db.session.scalar(select(User).where(User.username == username, User.status == 'active'))
    key = db.session.scalar(select(PublicKey).where(
        PublicKey.user_id == account.id, PublicKey.status == 'active'
    )) if account else None
    if not account or not key:
        abort(404, description='Không tìm thấy người nhận đang hoạt động hoặc chưa đăng ký khóa công khai.')
    return jsonify(recipient=dict(**account.public(), key=key.public()))


@api.post('/keys/public')
@api.post('/keys/rotate')
@login_required
@limiter.limit('10 per hour')
def register_key():
    data = payload()
    if set(data) != {'public_key_pem'}:
        abort(400, description='Chỉ gửi khóa công khai trong trường public_key_pem; không được gửi khóa bí mật tới API.')
    try:
        fingerprint = public_key(data['public_key_pem'])
    except (ValueError, TypeError):
        abort(400, description='Khóa công khai cần đúng định dạng SPKI PEM và là khóa RSA-3072 hợp lệ.')
    existing = db.session.scalars(select(PublicKey).where(PublicKey.user_id == current_user.id)).all()
    if any(k.fingerprint_sha256 == fingerprint for k in existing):
        abort(409, description='Khóa này đã được đăng ký.')
    for old in existing:
        if old.status == 'active':
            old.status = 'retired'
            old.revoked_at = now()
    key = PublicKey(user_id=current_user.id, key_version=max([k.key_version for k in existing], default=0) + 1,
                    public_key_pem=data['public_key_pem'], fingerprint_sha256=fingerprint)
    db.session.add(key)
    audit('key.rotate' if existing else 'key.register')
    db.session.commit()
    return jsonify(key=key.public()), 201


@api.get('/keys/me')
@login_required
def my_keys():
    return jsonify(keys=[k.public() for k in db.session.scalars(select(PublicKey).where(PublicKey.user_id == current_user.id).order_by(PublicKey.key_version.desc()))])


@api.get('/keys/users/<int:user_id>')
@login_required
def user_keys(user_id):
    return jsonify(keys=[k.public() for k in db.session.scalars(select(PublicKey).where(PublicKey.user_id == user_id).order_by(PublicKey.key_version.desc()))])


@api.get('/keys/fingerprint/<int:key_id>')
@login_required
def key_fingerprint(key_id):
    key = db.session.get(PublicKey, key_id)
    if not key:
        abort(404, description='Không tìm thấy khóa.')
    return jsonify(key=key.public())


@api.get('/keys/private-vault')
@login_required
@limiter.limit('10 per minute')
def get_private_key_vault():
    vault = db.session.get(PrivateKeyVault, current_user.id)
    if not vault:
        abort(404, description='Tài khoản chưa đăng ký kho khóa bí mật.')
    try:
        record = json.loads(vault.encrypted_private_key)
    except json.JSONDecodeError:
        record = None
    return jsonify(encrypted_private_key=vault.encrypted_private_key,
                   recovery_enabled=isinstance(record, dict) and record.get('v') == 2 and 'recovery' in record)


@api.put('/keys/private-vault')
@login_required
@limiter.limit('5 per hour')
def put_private_key_vault():
    data = payload()
    ciphertext = data.get('encrypted_private_key')
    if set(data) != {'encrypted_private_key'} or not isinstance(ciphertext, str) or len(ciphertext) > 20000:
        abort(400, description='Bản khóa bí mật đã mã hóa không hợp lệ.')
    try:
        record = json.loads(ciphertext)
        def valid_cipher(value):
            if not isinstance(value, dict) or set(value) != {'salt', 'iv', 'ciphertext'}:
                return False
            if not all(isinstance(value[field], str) for field in ('salt', 'iv', 'ciphertext')):
                return False
            b64(value['salt'], 16)
            b64(value['iv'], 12)
            return len(b64(value['ciphertext'])) >= 16 + 100

        if not isinstance(record, dict):
            raise ValueError()
        if record.get('v') == 1:
            valid = set(record) == {'v', 'salt', 'iv', 'ciphertext'} and valid_cipher(
                {key: record[key] for key in ('salt', 'iv', 'ciphertext') if key in record}
            )
        elif record.get('v') == 2:
            valid = (
                set(record) == {'v', 'pin', 'recovery'}
                and valid_cipher(record.get('pin'))
                and valid_cipher(record.get('recovery'))
            )
        else:
            valid = False
        if not valid:
            raise ValueError()
    except (json.JSONDecodeError, ValueError, KeyError, TypeError):
        abort(400, description='Bản khóa bí mật đã mã hóa không hợp lệ.')
    vault = db.session.get(PrivateKeyVault, current_user.id)
    if vault:
        vault.encrypted_private_key = ciphertext
    else:
        db.session.add(PrivateKeyVault(user_id=current_user.id, encrypted_private_key=ciphertext))
    audit('key.private_vault_saved')
    db.session.commit()
    return jsonify(ok=True)


def visible_query():
    grants = select(FileRecipient.file_id).where(FileRecipient.recipient_id == current_user.id, FileRecipient.revoked_at.is_(None))
    return select(EncryptedFile).where(EncryptedFile.status == 'active', or_(EncryptedFile.owner_id == current_user.id, EncryptedFile.id.in_(grants)))


def access(file_id, owner=False):
    if not valid_uuid(file_id):
        abort(400, description='Mã định danh tệp không hợp lệ.')
    file = db.session.get(EncryptedFile, file_id)
    if not file or file.status != 'active':
        abort(404, description='Không tìm thấy tệp.')
    allowed = file.owner_id == current_user.id
    if not owner and not allowed:
        allowed = bool(db.session.scalar(select(FileRecipient.id).where(FileRecipient.file_id == file_id, FileRecipient.recipient_id == current_user.id, FileRecipient.revoked_at.is_(None))))
    if not allowed:
        audit('file.access_denied', file_id, 'failure')
        db.session.commit()
        abort(403, description='Bạn không có quyền truy cập tệp này.')
    return file


def describe(file):
    owner = db.session.get(User, file.owner_id)
    grants = db.session.scalars(select(FileRecipient).where(FileRecipient.file_id == file.id)).all()
    recipients = []
    for grant in grants:
        if file.owner_id != current_user.id and grant.recipient_id != current_user.id:
            continue
        user = db.session.get(User, grant.recipient_id)
        key = db.session.get(PublicKey, grant.public_key_id)
        recipients.append(dict(user_id=user.id, name=user.full_name, public_key_id=key.id, fingerprint=key.fingerprint_sha256,
                               revoked=grant.revoked_at is not None))
    return dict(id=file.id, owner_id=file.owner_id, owner_name=owner.full_name, original_filename=file.original_filename,
                original_size=file.original_size, encrypted_size=file.encrypted_size, mime_type=file.mime_type,
                created_at=file.created_at.isoformat() + 'Z', status=file.status, recipients=recipients,
                ciphertext_sha256=file.ciphertext_sha256, encryption_time_ms=file.encryption_time_ms,
                algorithm='AES-256-GCM+RSA-OAEP-SHA256', nonce=file.nonce, authentication_tag=file.authentication_tag)


def validate_grants(items):
    if not isinstance(items, list) or not 1 <= len(items) <= 20:
        raise ValueError('Danh sách người nhận không hợp lệ.')
    result, seen = [], set()
    for item in items:
        if not isinstance(item, dict) or set(item) != {'user_id', 'public_key_id', 'fingerprint', 'wrapped_key'}:
            raise ValueError('Wrapped key không đúng cấu trúc.')
        if type(item['public_key_id']) is not int or type(item['user_id']) is not int:
            raise ValueError('ID người nhận/khóa không hợp lệ.')
        key = db.session.get(PublicKey, item['public_key_id'])
        if not key or key.user_id != item['user_id'] or key.status != 'active' or key.fingerprint_sha256 != item['fingerprint']:
            raise ValueError('Khóa người nhận đã thay đổi. Hãy tra cứu lại username.')
        if key.user_id in seen:
            raise ValueError('Người nhận bị trùng.')
        b64(item['wrapped_key'], 384)
        seen.add(key.user_id)
        result.append(item)
    return result


@api.post('/files/upload')
@login_required
@limiter.limit('20 per minute')
def upload():
    if 'ciphertext' not in request.files:
        abort(400, description='Thiếu bản mã.')
    try:
        meta = validate_meta(json.loads(request.form.get('metadata', 'null')))
        grants = validate_grants(meta['wrapped_keys'])
    except (ValueError, TypeError, KeyError):
        abort(400, description='Siêu dữ liệu, kích thước, AAD hoặc khóa của người nhận không hợp lệ.')
    if db.session.get(EncryptedFile, meta['file_id']):
        abort(409, description='Mã định danh tệp đã tồn tại.')
    used = db.session.scalar(select(func.coalesce(func.sum(EncryptedFile.encrypted_size), 0)).where(EncryptedFile.owner_id == current_user.id, EncryptedFile.status == 'active'))
    if used + meta['encrypted_size'] > 500 * 1024 * 1024:
        abort(400, description='Vượt hạn mức 500 MiB/tài khoản.')
    ciphertext = request.files['ciphertext'].read(50 * 1024 * 1024 + 4097)
    if len(ciphertext) + 16 != meta['encrypted_size']:
        abort(400, description='Độ dài bản mã không khớp metadata.')
    path = Path(current_app.config['STORAGE_DIR']) / (meta['file_id'] + '.bin')
    try:
        with path.open('xb') as stream:
            stream.write(ciphertext)
    except FileExistsError:
        abort(409, description='Mã định danh tệp đã tồn tại trong kho lưu trữ.')
    file = EncryptedFile(id=meta['file_id'], owner_id=current_user.id, original_filename=meta['original_filename'],
                         mime_type=meta['mime_type'], original_size=meta['original_size'], encrypted_size=meta['encrypted_size'],
                         storage_path=path.name, nonce=meta['nonce'], authentication_tag=meta['authentication_tag'], aad=meta['aad'],
                         ciphertext_sha256=hashlib.sha256(ciphertext).hexdigest(), encryption_time_ms=meta.get('encryption_time_ms', 0))
    try:
        db.session.add(file)
        db.session.flush()
        for item in grants:
            db.session.add(FileRecipient(file_id=file.id, recipient_id=item['user_id'], public_key_id=item['public_key_id'], wrapped_aes_key=item['wrapped_key']))
        audit('file.upload', file.id, details={'encrypted_bytes': len(ciphertext), 'source': 'client'})
        db.session.commit()
    except Exception:
        db.session.rollback()
        path.unlink(missing_ok=True)
        raise
    return jsonify(file=describe(file)), 201


@api.get('/files')
@login_required
def files():
    query = visible_query()
    scope = request.args.get('scope', 'all')
    if scope == 'mine':
        query = query.where(EncryptedFile.owner_id == current_user.id)
    elif scope == 'received':
        query = query.where(EncryptedFile.owner_id != current_user.id)
    elif scope == 'sent':
        query = query.where(EncryptedFile.owner_id == current_user.id, EncryptedFile.id.in_(select(FileRecipient.file_id).where(FileRecipient.recipient_id != current_user.id, FileRecipient.revoked_at.is_(None))))
    if q := request.args.get('q', '').strip():
        query = query.where(EncryptedFile.original_filename.contains(q, autoescape=True))
    rows = db.session.scalars(query.order_by(EncryptedFile.created_at.desc())).all()
    return jsonify(files=[describe(f) for f in rows], total=len(rows))


@api.get('/files/<file_id>')
@login_required
def detail(file_id):
    return jsonify(file=describe(access(file_id)))


@api.get('/files/<file_id>/download')
@login_required
@limiter.limit('30 per minute')
def download(file_id):
    import base64
    file = access(file_id)
    grants = db.session.scalars(select(FileRecipient).where(FileRecipient.file_id == file_id, FileRecipient.recipient_id == current_user.id, FileRecipient.revoked_at.is_(None))).all()
    ciphertext = (Path(current_app.config['STORAGE_DIR']) / file.storage_path).read_bytes()
    wrapped = [dict(wrapped_key=g.wrapped_aes_key) for g in grants]
    audit('file.download', file_id)
    db.session.commit()
    return jsonify(package_version=1, file_id=file_id, original_filename=file.original_filename, mime_type=file.mime_type,
                   original_size=file.original_size, algorithm='AES-256-GCM+RSA-OAEP-SHA256',
                   nonce=file.nonce, authentication_tag=file.authentication_tag, aad=file.aad,
                   ciphertext=base64.b64encode(ciphertext).decode(), wrapped_keys=wrapped)


@api.delete('/files/<file_id>')
@login_required
def delete(file_id):
    file = access(file_id, owner=True)
    file.status = 'deleted'
    audit('file.delete', file_id)
    db.session.commit()
    (Path(current_app.config['STORAGE_DIR']) / file.storage_path).unlink(missing_ok=True)
    return jsonify(ok=True)


@api.post('/files/<file_id>/share')
@login_required
def share(file_id):
    access(file_id)
    # A grant holder may rewrap locally; an owner may do so only with their own local key.
    try:
        items = validate_grants(payload().get('wrapped_keys'))
    except (ValueError, KeyError, TypeError):
        abort(400, description='Người nhận hoặc khóa không hợp lệ. Hãy tra cứu lại username.')
    if any(item['user_id'] == current_user.id for item in items):
        abort(400, description='Không thể chia sẻ tệp cho chính tài khoản đang đăng nhập.')
    for item in items:
        existing = db.session.scalar(select(FileRecipient).where(FileRecipient.file_id == file_id, FileRecipient.recipient_id == item['user_id'], FileRecipient.public_key_id == item['public_key_id']))
        if existing:
            existing.wrapped_aes_key = item['wrapped_key']
            existing.revoked_at = None
            existing.granted_at = now()
        else:
            db.session.add(FileRecipient(file_id=file_id, recipient_id=item['user_id'], public_key_id=item['public_key_id'], wrapped_aes_key=item['wrapped_key']))
    audit('file.share', file_id, details={'recipient_ids': [i['user_id'] for i in items]})
    db.session.commit()
    return jsonify(ok=True)


@api.post('/files/<file_id>/revoke')
@login_required
def revoke(file_id):
    file = access(file_id, owner=True)
    recipient_id = payload().get('recipient_id')
    if type(recipient_id) is not int or recipient_id == file.owner_id:
        abort(400, description='Người nhận không hợp lệ.')
    grants = db.session.scalars(select(FileRecipient).where(FileRecipient.file_id == file_id, FileRecipient.recipient_id == recipient_id)).all()
    if not grants:
        abort(404, description='Không tìm thấy quyền chia sẻ.')
    for grant in grants:
        grant.revoked_at = now()
    audit('file.revoke', file_id, details={'recipient_id': recipient_id})
    db.session.commit()
    return jsonify(ok=True, limitation='Không thu hồi được bản mã hoặc khóa người nhận đã tải trước đó.')


def log_query():
    query = select(AuditLog)
    if current_user.role != 'admin':
        query = query.where(AuditLog.actor_id == current_user.id)
    for field, attr in [('action', AuditLog.action), ('result', AuditLog.result)]:
        if value := request.args.get(field):
            query = query.where(attr == value)
    if value := request.args.get('actor_id'):
        try:
            query = query.where(AuditLog.actor_id == int(value))
        except ValueError:
            abort(400, description='Mã định danh người thực hiện không hợp lệ.')
    if date := request.args.get('date'):
        try:
            start = datetime.strptime(date, '%Y-%m-%d')
            query = query.where(AuditLog.event_time >= start, AuditLog.event_time < start + timedelta(days=1))
        except ValueError:
            abort(400, description='Ngày không hợp lệ.')
    return query


def log_dict(log):
    actor = db.session.get(User, log.actor_id) if log.actor_id else None
    return dict(id=log.id, actor_id=log.actor_id, user=actor.full_name if actor else 'Anonymous', action=log.action,
                resource=log.resource_id, ip=log.ip_address, result=log.result,
                timestamp=log.event_time.isoformat() + 'Z', details=log.details_json)


@api.get('/files/<file_id>/activity')
@login_required
def file_activity(file_id):
    access(file_id)
    return jsonify(logs=[log_dict(l) for l in db.session.scalars(select(AuditLog).where(AuditLog.resource_id == file_id).order_by(AuditLog.id.desc()))])


@api.post('/files/<file_id>/events')
@login_required
def file_event(file_id):
    access(file_id)
    event = payload().get('event')
    if event not in ('decrypt.success', 'decrypt.failure', 'integrity.failure'):
        abort(400, description='Sự kiện không hợp lệ.')
    audit(event, file_id, result='success' if event == 'decrypt.success' else 'failure', details={'source': 'client-reported'})
    db.session.commit()
    return jsonify(ok=True)


@api.get('/security/audit-logs')
@api.get('/security/events')
@login_required
def logs():
    rows = [log_dict(l) for l in db.session.scalars(log_query().order_by(AuditLog.id.desc()).limit(2000))]
    format = request.args.get('format')
    if format == 'csv':
        return csv_response(rows, 'audit.csv')
    if format == 'json':
        return Response(json.dumps(rows, ensure_ascii=False), mimetype='application/json', headers={'Content-Disposition': 'attachment; filename=audit.json'})
    return jsonify(logs=rows)


@api.get('/dashboard/overview')
@api.get('/dashboard/activity')
@api.get('/dashboard/storage')
@api.get('/dashboard/charts')
@login_required
def dashboard():
    rows = db.session.scalars(visible_query().order_by(EncryptedFile.created_at.desc())).all()
    activity = db.session.scalars(log_query().order_by(AuditLog.id.desc()).limit(20)).all()
    all_logs = db.session.scalars(log_query()).all()
    days = [(now() - timedelta(days=i)).strftime('%Y-%m-%d') for i in range(6, -1, -1)]
    counts = Counter(f.created_at.strftime('%Y-%m-%d') for f in rows)
    types = Counter(f.mime_type.split('/')[-1] for f in rows)
    events = Counter(l.action for l in all_logs)
    return jsonify(total_files=len(rows), storage_bytes=sum(f.encrypted_size for f in rows),
                   shared_files=sum(any(g.recipient_id != f.owner_id for g in db.session.scalars(select(FileRecipient).where(FileRecipient.file_id == f.id, FileRecipient.revoked_at.is_(None)))) for f in rows),
                   received_files=sum(f.owner_id != current_user.id for f in rows),
                   security_events=sum(l.result == 'failure' for l in all_logs),
                   recent_files=[describe(f) for f in rows[:5]], activity=[log_dict(l) for l in activity],
                   trends=[dict(date=d, uploads=counts[d]) for d in days], types=[dict(name=k, value=v) for k, v in types.items()],
                   events=[dict(name=k, value=v) for k, v in events.items()],
                   successful_decryptions=events['decrypt.success'], failed_access=events['file.access_denied'])


@api.post('/security/scenarios/<code>/run')
@login_required
@limiter.limit('30 per minute')
def scenario_record(code):
    if code not in ('KB1', 'KB2', 'KB3', 'KB4'):
        abort(404, description='Không có kịch bản này.')
    if code == 'KB3':
        # The test runner constructs a separate file-backed DB and exercises the actual API.
        from .lab import unauthorized_access_probe
        evidence = unauthorized_access_probe()
        status = 'Pass' if evidence['http_status'] == 403 and evidence['audit_recorded'] and not evidence['ciphertext_returned'] else 'Fail'
        source = 'server-isolated-integration-test'
    else:
        data = payload()
        evidence = data.get('evidence')
        status = data.get('status')
        if not isinstance(evidence, dict) or len(json.dumps(evidence)) > 12000 or status not in ('Pass', 'Fail'):
            abort(400, description='Bằng chứng không hợp lệ.')
        # Never accept arbitrary secrets / payloads in the evidence log.
        allowed = {'ciphertext_preview', 'ciphertext_sha256', 'recovered_sha256', 'expected_sha256', 'byte_offset', 'error_name', 'fingerprint', 'wrong_fingerprint', 'no_plaintext_output', 'duration_ms', 'checks'}
        if set(evidence) - allowed:
            abort(400, description='Trường bằng chứng không được phép.')
        source = 'client-reported-WebCrypto'
    evidence['source'] = source
    expected = {'KB1': 'Dữ liệu lưu là bản mã; giải mã hợp lệ khôi phục đúng SHA-256 gốc.', 'KB2': 'GCM từ chối bản mã và thẻ xác thực đã bị sửa.', 'KB3': 'HTTP 403, không trả bản mã và ghi nhật ký từ chối.', 'KB4': 'RSA-OAEP từ chối khóa bí mật không phù hợp.'}[code]
    run = SecurityTestRun(actor_id=current_user.id, scenario_code=code, expected_result=expected,
                          actual_result=json.dumps(evidence, ensure_ascii=False), status=status, evidence=evidence)
    db.session.add(run)
    audit('lab.' + code, result='success' if status == 'Pass' else 'failure', details={'source': source})
    db.session.commit()
    return jsonify(run=run_dict(run))


def run_dict(run):
    return dict(id=run.id, scenario_code=run.scenario_code, executed_at=run.executed_at.isoformat() + 'Z',
                expected_result=run.expected_result, status=run.status, evidence=run.evidence)


@api.get('/security/scenarios/<code>/results')
@login_required
def scenario_results(code):
    query = select(SecurityTestRun).where(SecurityTestRun.scenario_code == code)
    if current_user.role != 'admin':
        query = query.where(SecurityTestRun.actor_id == current_user.id)
    return jsonify(runs=[run_dict(r) for r in db.session.scalars(query.order_by(SecurityTestRun.id.desc()))])


def benchmark_dict(run):
    return {column.name: (getattr(run, column.name).isoformat() + 'Z' if column.name == 'created_at' else getattr(run, column.name)) for column in BenchmarkRun.__table__.columns}


@api.get('/benchmarks')
@login_required
def benchmarks():
    return jsonify(runs=[benchmark_dict(r) for r in db.session.scalars(select(BenchmarkRun).order_by(BenchmarkRun.id.desc()).limit(1000))])


@api.get('/benchmarks/<int:run_id>')
@login_required
def benchmark_detail(run_id):
    run = db.session.get(BenchmarkRun, run_id)
    if not run:
        abort(404, description='Không tìm thấy phép đo.')
    return jsonify(run=benchmark_dict(run))


@api.post('/benchmarks/run')
@admin_required
@limiter.limit('10 per hour')
def benchmark_record():
    import math
    rows = payload().get('runs')
    if not isinstance(rows, list) or not 1 <= len(rows) <= 150:
        abort(400, description='Danh sách phép đo không hợp lệ.')
    for row in rows:
        if not isinstance(row, dict):
            abort(400, description='Phép đo không hợp lệ.')
        floats = ('encryption_time_ms', 'decryption_time_ms', 'wrapping_time_ms', 'unwrapping_time_ms', 'total_time_ms', 'throughput_mbps')
        if any(type(row.get(k)) not in (float, int) or not math.isfinite(row[k]) or not 0 <= row[k] <= 1e9 for k in floats):
            abort(400, description='Số đo không hợp lệ.')
        if row.get('file_size') not in (1048576, 10485760, 52428800) or row.get('file_type') not in ('txt', 'pdf', 'bin') or row.get('algorithm') != 'WebCrypto AES-GCM + RSA-OAEP' or type(row.get('run_number')) is not int or not 1 <= row['run_number'] <= 100:
            abort(400, description='Cấu hình phép đo không hợp lệ.')
        env = row.get('environment_info')
        if not isinstance(env, dict) or len(json.dumps(env)) > 3000:
            abort(400, description='Thiếu thông tin môi trường.')
        db.session.add(BenchmarkRun(**{k: row[k] for k in (*floats, 'file_size', 'file_type', 'algorithm', 'run_number', 'environment_info')}, storage_overhead_bytes=16))
    audit('benchmark.import', details={'runs': len(rows), 'source': 'client-reported'})
    db.session.commit()
    return jsonify(ok=True, count=len(rows)), 201


def csv_response(rows, filename):
    stream = io.StringIO()
    if rows:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        for row in rows:
            # Neutralize spreadsheet formula execution in untrusted text cells.
            writer.writerow({k: ("'" + str(v) if isinstance(v, str) and v.startswith(('=', '+', '-', '@', '\t', '\r')) else json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v) for k, v in row.items()})
    return Response('\ufeff' + stream.getvalue(), mimetype='text/csv; charset=utf-8', headers={'Content-Disposition': f'attachment; filename="{filename}"'})


@api.get('/benchmarks/export')
@login_required
def benchmark_export():
    return csv_response([benchmark_dict(r) for r in db.session.scalars(select(BenchmarkRun))], 'benchmarks.csv')
