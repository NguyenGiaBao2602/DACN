import os
import secrets
import hmac
from pathlib import Path
from datetime import timedelta
from flask import Flask, jsonify, request, session
from flask_login import LoginManager, current_user
from flask_migrate import Migrate
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_cors import CORS
from sqlalchemy import event
from sqlalchemy.engine import Engine
from dotenv import load_dotenv
from werkzeug.exceptions import HTTPException
from .models import db, User

ROOT = Path(__file__).resolve().parents[2]
login = LoginManager()
limiter = Limiter(key_func=get_remote_address, default_limits=['600 per minute'])


@event.listens_for(Engine, 'connect')
def sqlite_fk(connection, _):
    if connection.__class__.__module__ == 'sqlite3':
        connection.execute('PRAGMA foreign_keys=ON')
        connection.execute('PRAGMA busy_timeout=10000')


def create_app(config=None):
    load_dotenv(ROOT / '.env')
    app = Flask(__name__)
    mode = os.getenv('VAULT_MODE', 'local')
    server_dir = ROOT / 'runtime' / 'server'
    server_dir.mkdir(parents=True, exist_ok=True)
    secret = os.getenv('SECRET_KEY')
    if not secret:
        secret_path = server_dir / '.session-secret'
        if not secret_path.exists():
            secret_path.write_text(secrets.token_hex(48), encoding='utf-8')
        secret = secret_path.read_text(encoding='utf-8').strip()
    app.config.update(
        SECRET_KEY=secret, SQLALCHEMY_DATABASE_URI=os.getenv('DATABASE_URL', 'sqlite:///' + (server_dir / 'vault.db').as_posix()),
        SQLALCHEMY_TRACK_MODIFICATIONS=False, STORAGE_DIR=str(server_dir / 'ciphertexts'),
        MAX_CONTENT_LENGTH=51 * 1024 * 1024, MAX_FORM_MEMORY_SIZE=256 * 1024,
        SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SECURE=mode != 'local', SESSION_COOKIE_SAMESITE=os.getenv('SESSION_SAMESITE', 'Lax'),
        PERMANENT_SESSION_LIFETIME=timedelta(hours=2), MODE=mode,
        CLIENT_ORIGINS=os.getenv('CLIENT_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173').split(','),
        RATELIMIT_STORAGE_URI='memory://',
    )
    if config:
        app.config.update(config)
    if app.config['SESSION_COOKIE_SAMESITE'] not in ('Lax', 'Strict', 'None'):
        raise ValueError('SESSION_SAMESITE must be Lax, Strict, or None.')
    if app.config['SESSION_COOKIE_SAMESITE'] == 'None' and not app.config['SESSION_COOKIE_SECURE']:
        raise ValueError('SameSite=None requires Secure cookies.')
    if '*' in app.config['CLIENT_ORIGINS']:
        raise ValueError('Wildcard origins are not allowed with credentials.')
    Path(app.config['STORAGE_DIR']).mkdir(parents=True, exist_ok=True)
    db.init_app(app)
    login.init_app(app)
    Migrate(app, db, directory=str(ROOT / 'backend' / 'migrations'), render_as_batch=True)
    limiter.init_app(app)
    CORS(app, origins=app.config['CLIENT_ORIGINS'], supports_credentials=True,
         allow_headers=['Content-Type', 'X-CSRF-Token'])

    @login.user_loader
    def user_loader(user_id):
        try:
            user = db.session.get(User, int(user_id))
            return user if user and user.status == 'active' and session.get('sv') == user.session_version else None
        except (ValueError, TypeError):
            return None

    @login.unauthorized_handler
    def unauthorized():
        return jsonify(error='Vui lòng đăng nhập.'), 401

    @app.before_request
    def protections():
        if app.config['MODE'] == 'local' and request.remote_addr not in ('127.0.0.1', '::1') and not app.testing:
            return jsonify(error='Chế độ cục bộ chỉ cho phép địa chỉ loopback. Khi chạy trên máy ảo, hãy dùng HTTPS ở chế độ thực nghiệm.'), 403
        if app.config['MODE'] != 'local' and not request.is_secure:
            return jsonify(error='Phải sử dụng kết nối HTTPS ở chế độ này.'), 400
        if request.method in ('POST', 'PUT', 'PATCH', 'DELETE'):
            # Authenticated endpoints return 401 before CSRF when there is no session.
            if request.path not in ('/api/auth/login', '/api/auth/register') and not current_user.is_authenticated:
                return jsonify(error='Vui lòng đăng nhập.'), 401
            origin = request.headers.get('Origin')
            if origin and origin not in app.config['CLIENT_ORIGINS']:
                return jsonify(error='Nguồn gửi yêu cầu không nằm trong danh sách được phép.'), 403
            token = request.headers.get('X-CSRF-Token', '')
            if not token or not hmac.compare_digest(token, session.get('csrf', '')):
                return jsonify(error='Mã chống CSRF không hợp lệ. Vui lòng tải lại trang và thử lại.'), 403

    @app.after_request
    def headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Cache-Control'] = 'no-store'
        response.headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'"
        if request.is_secure:
            response.headers['Strict-Transport-Security'] = 'max-age=31536000'
        return response

    @app.errorhandler(413)
    def oversized(_):
        return jsonify(error='Tệp vượt giới hạn 50 MiB hoặc gói gửi quá lớn.'), 413

    @app.errorhandler(429)
    def ratelimited(_):
        return jsonify(error='Quá nhiều yêu cầu. Vui lòng thử lại sau.'), 429

    @app.errorhandler(500)
    def internal(_):
        db.session.rollback()
        return jsonify(error='Không thể hoàn tất yêu cầu.'), 500

    @app.errorhandler(HTTPException)
    def http_exception(error):
        messages={400:'Yêu cầu không hợp lệ.',401:'Vui lòng đăng nhập.',403:'Bạn không có quyền thực hiện thao tác này.',404:'Không tìm thấy tài nguyên được yêu cầu.',405:'Phương thức yêu cầu không được hỗ trợ.',415:'Định dạng dữ liệu gửi lên không được hỗ trợ.'}
        return jsonify(error=messages.get(error.code,'Không thể xử lý yêu cầu.')), error.code

    @app.get('/api/health')
    def health():
        return jsonify(status='online', mode=app.config['MODE'], protocol='SecureVault/1')

    @app.get('/api/auth/csrf')
    def csrf():
        session.setdefault('csrf', secrets.token_urlsafe(32))
        return jsonify(csrf_token=session['csrf'])

    from .api import api
    app.register_blueprint(api, url_prefix='/api')
    return app
