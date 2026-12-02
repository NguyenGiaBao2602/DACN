from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin
from sqlalchemy import UniqueConstraint

db = SQLAlchemy()


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(UserMixin, db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(254), unique=True, nullable=False)
    password_hash = db.Column(db.Text, nullable=False)
    role = db.Column(db.String(20), default='user', nullable=False)
    status = db.Column(db.String(20), default='active', nullable=False)
    session_version = db.Column(db.Integer, default=1, nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)
    last_login = db.Column(db.DateTime)

    def public(self):
        return dict(id=self.id, username=self.username, full_name=self.full_name,
                    email=self.email, role=self.role, created_at=self.created_at.isoformat() + 'Z')


class PublicKey(db.Model):
    __tablename__ = 'public_keys'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), index=True, nullable=False)
    key_version = db.Column(db.Integer, nullable=False)
    public_key_pem = db.Column(db.Text, nullable=False)
    fingerprint_sha256 = db.Column(db.String(64), nullable=False, index=True)
    status = db.Column(db.String(20), default='active', nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)
    revoked_at = db.Column(db.DateTime)
    __table_args__ = (UniqueConstraint('user_id', 'key_version'),)

    def public(self):
        return dict(id=self.id, user_id=self.user_id, key_version=self.key_version,
                    public_key_pem=self.public_key_pem, fingerprint_sha256=self.fingerprint_sha256,
                    status=self.status, created_at=self.created_at.isoformat() + 'Z')


class PrivateKeyVault(db.Model):
    __tablename__ = 'private_key_vaults'
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), primary_key=True)
    encrypted_private_key = db.Column(db.Text, nullable=False)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now, nullable=False)


class EncryptedFile(db.Model):
    __tablename__ = 'encrypted_files'
    id = db.Column(db.String(36), primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey('users.id'), index=True, nullable=False)
    original_filename = db.Column(db.String(240), nullable=False)
    mime_type = db.Column(db.String(120), nullable=False)
    original_size = db.Column(db.Integer, nullable=False)
    encrypted_size = db.Column(db.Integer, nullable=False)
    storage_path = db.Column(db.String(50), nullable=False)
    nonce = db.Column(db.String(24), nullable=False)
    authentication_tag = db.Column(db.String(32), nullable=False)
    aad = db.Column(db.Text, nullable=False)
    aad_version = db.Column(db.Integer, default=1, nullable=False)
    ciphertext_sha256 = db.Column(db.String(64), nullable=False)
    encryption_time_ms = db.Column(db.Float, default=0, nullable=False)
    created_at = db.Column(db.DateTime, default=now, index=True, nullable=False)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now, nullable=False)
    status = db.Column(db.String(20), default='active', nullable=False)
    __table_args__ = (db.CheckConstraint('original_size >= 0 AND original_size <= 52428800'),)


class FileRecipient(db.Model):
    __tablename__ = 'file_recipients'
    id = db.Column(db.Integer, primary_key=True)
    file_id = db.Column(db.String(36), db.ForeignKey('encrypted_files.id'), nullable=False, index=True)
    recipient_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    public_key_id = db.Column(db.Integer, db.ForeignKey('public_keys.id'), nullable=False)
    wrapped_aes_key = db.Column(db.Text, nullable=False)
    permission = db.Column(db.String(20), default='decrypt', nullable=False)
    granted_at = db.Column(db.DateTime, default=now, nullable=False)
    revoked_at = db.Column(db.DateTime)
    __table_args__ = (UniqueConstraint('file_id', 'recipient_id', 'public_key_id'),)


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'
    id = db.Column(db.Integer, primary_key=True)
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id'), index=True)
    action = db.Column(db.String(50), nullable=False, index=True)
    resource_type = db.Column(db.String(30), default='system', nullable=False)
    resource_id = db.Column(db.String(100))
    ip_address = db.Column(db.String(45))
    result = db.Column(db.String(20), default='success', nullable=False)
    event_time = db.Column(db.DateTime, default=now, index=True, nullable=False)
    details_json = db.Column(db.JSON, default=dict, nullable=False)


class BenchmarkRun(db.Model):
    __tablename__ = 'benchmark_runs'
    id = db.Column(db.Integer, primary_key=True)
    file_size = db.Column(db.Integer, nullable=False)
    file_type = db.Column(db.String(10), nullable=False)
    algorithm = db.Column(db.String(50), nullable=False)
    encryption_time_ms = db.Column(db.Float, nullable=False)
    decryption_time_ms = db.Column(db.Float, nullable=False)
    wrapping_time_ms = db.Column(db.Float, nullable=False)
    unwrapping_time_ms = db.Column(db.Float, nullable=False)
    total_time_ms = db.Column(db.Float, nullable=False)
    throughput_mbps = db.Column(db.Float, nullable=False)
    storage_overhead_bytes = db.Column(db.Integer, nullable=False)
    run_number = db.Column(db.Integer, nullable=False)
    environment_info = db.Column(db.JSON, nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)


class SecurityTestRun(db.Model):
    __tablename__ = 'security_test_runs'
    id = db.Column(db.Integer, primary_key=True)
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    scenario_code = db.Column(db.String(4), nullable=False)
    executed_at = db.Column(db.DateTime, default=now, nullable=False)
    expected_result = db.Column(db.Text, nullable=False)
    actual_result = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(10), nullable=False)
    evidence = db.Column(db.JSON, nullable=False)
