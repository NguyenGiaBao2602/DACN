"""Isolated worker for KB3. No file-encryption keys are generated or handled."""
import json
from app.lab import isolated_probe
if __name__ == '__main__':
    print(json.dumps(isolated_probe()))
