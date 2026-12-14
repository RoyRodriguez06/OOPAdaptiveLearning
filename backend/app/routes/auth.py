from flask import Blueprint,current_app,jsonify,request,session,g
import secrets
from app.services.learning_service import APIError
bp=Blueprint('auth',__name__)

def establish(account):
    session.clear()
    session['account_id']=account['account_id']
    session['marker']=account['session_marker']
    session['csrf']=secrets.token_urlsafe(24)
    session.permanent=True
    return jsonify(user=current_app.extensions['auth'].public(account),csrf_token=session['csrf'])

@bp.get('/auth/session')
def identity():
    if 'csrf' not in session:session['csrf']=secrets.token_urlsafe(24)
    return jsonify(user=current_app.extensions['auth'].public(g.account) if g.account else None,
                   csrf_token=session['csrf'],preview=current_app.config['APP_ENV']!='production')

@bp.post('/auth/register')
def register():
    account=current_app.extensions['auth'].register(request.get_json())
    return establish(account),201

@bp.post('/auth/login')
def login():return establish(current_app.extensions['auth'].login(request.get_json()))

@bp.post('/auth/instructor-setup')
def setup():
    account=current_app.extensions['auth'].register(request.get_json(),instructor=True)
    return establish(account),201

@bp.post('/auth/logout')
def logout():
    session.clear()
    return jsonify(message='Signed out')
