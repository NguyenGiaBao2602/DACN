import os
import sys
from dotenv import load_dotenv
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
load_dotenv(Path(__file__).resolve().parents[1] / '.env')
from app import create_app

app = create_app()
if __name__ == '__main__':
    cert, key = os.getenv('TLS_CERT'), os.getenv('TLS_KEY')
    mode = app.config['MODE']
    if mode != 'local' and (not cert or not key):
        raise SystemExit('TLS_CERT and TLS_KEY are required outside local mode.')
    app.run(host=os.getenv('VAULT_HOST', '127.0.0.1'), port=int(os.getenv('VAULT_PORT', '5000')),
            ssl_context=(cert, key) if cert and key else None, debug=False, threaded=True)
