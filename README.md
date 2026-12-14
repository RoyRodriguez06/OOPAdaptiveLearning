# OOP Adaptive Learning

An integrated Java OOP learning website for NYIT Senior Project II. The team frontend and Flask backend implement traditional and adaptive paths, competency assessments, instructor content management, and descriptive comparison reporting.

## Run locally in PyCharm or Terminal

Use Python 3.11+ (verified with the project's Python 3.13 environment). From the project root:

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
export APP_ENV=preview
export FRONTEND_ORIGINS=
export HOST=127.0.0.1
export PORT=5050
# Generate these locally. Do not copy a real value into GitHub or chat.
export SECRET_KEY="$(.venv/bin/python -c 'import secrets; print(secrets.token_hex(32))')"
export INSTRUCTOR_SETUP_CODE="$(.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(24))')"
.venv/bin/python run.py
```

