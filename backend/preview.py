"""Local-only demo launcher. Not a production WSGI server."""
import os
import secrets
from app import create_app

if __name__ == '__main__':
    setup_code=os.getenv('INSTRUCTOR_SETUP_CODE') or secrets.token_urlsafe(24)
    port=int(os.getenv('PORT','5050'))
    app=create_app({'APP_ENV':'preview','FRONTEND_ORIGINS':'','INSTRUCTOR_SETUP_CODE':setup_code})
    print(f'\nLocal website: http://127.0.0.1:{port}/',flush=True)
    print('Use test accounts only. All memory records reset on restart.',flush=True)
    print('First instructor setup: open /index.html?instructor=1',flush=True)
    print(f'Private local setup code: {setup_code}\n',flush=True)
    app.run(host='127.0.0.1',port=port,debug=False)
