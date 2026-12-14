"""Create private local Docker configuration without printing credentials."""
from pathlib import Path
import secrets
import os

def create_env(path):
    if Path(path).exists():
        return
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
        for key in ("MYSQL_ROOT_PASSWORD","MYSQL_PASSWORD","SECRET_KEY"):
            print(key+"="+secrets.token_urlsafe(32),file=f)
        print("INSTRUCTOR_SETUP_CODE="+secrets.token_hex(3).upper(),file=f)

if __name__ == "__main__":
    create_env(".env.mysql")
