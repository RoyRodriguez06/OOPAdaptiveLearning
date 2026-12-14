"""Flask assembly: HTTP concerns and authorization; learning rules live in services."""
import os
import secrets
import time
from datetime import timedelta
from pathlib import Path
from threading import Lock
from flask import Flask,abort,jsonify,request,send_from_directory,session,g
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from app.repositories.memory_repository import MemoryRepository
from app.services.learning_service import LearningService,APIError
from app.services.auth_service import AuthService

FRONTEND=Path(__file__).resolve().parents[2]
PAGES={'index','dashboard','diagnostic','lesson','quiz','results','progress','instructor'}
STUDENT_SCRIPTS={'student-api.js','student-ui.js','assessment.js'} | {f'pages/{p}.js' for p in PAGES-{'index'}} | {'pages/login.js'}

def create_app(config=None,repository=None):
    app=Flask(__name__,static_folder=None)
    app.config.from_mapping(APP_ENV=os.getenv('APP_ENV','development'),
        FRONTEND_ORIGINS=os.getenv('FRONTEND_ORIGINS','http://localhost:3000,http://127.0.0.1:3000'),
        SECRET_KEY=os.getenv('SECRET_KEY') or secrets.token_hex(32),INSTRUCTOR_SETUP_CODE=os.getenv('INSTRUCTOR_SETUP_CODE',''),
        MAX_CONTENT_LENGTH=128*1024,MASTERY_THRESHOLD=80,AUTH_REQUIRED=True,
        SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE='Lax',
        SESSION_COOKIE_SECURE=os.getenv('APP_ENV')=='production' or os.getenv('RENDER')=='true',
        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),RATE_LIMIT_ENABLED=True)
    if config:app.config.update(config)
    if app.config['APP_ENV'] not in {'development','preview','production'}:raise ValueError('APP_ENV must be development, preview, or production')
    if not app.config['AUTH_REQUIRED'] and not app.testing:raise ValueError('Authentication may only be bypassed in isolated tests')
    repo=repository if repository is not None else MemoryRepository()
    if app.config['APP_ENV']=='production':
        if not repo.persistent:raise RuntimeError('Production requires a persistent repository. Integrate SQLRepository first.')
        if not os.getenv('SECRET_KEY') and not (config or {}).get('SECRET_KEY'):raise RuntimeError('Production requires a stable SECRET_KEY')
    raw=app.config['FRONTEND_ORIGINS'];origins=[s.strip() for s in raw.split(',') if s.strip()] if isinstance(raw,str) else raw
    if '*' in origins:raise ValueError('FRONTEND_ORIGINS must list explicit origins')
    CORS(app,resources={r'/api/*':{'origins':origins}},methods=['GET','POST','OPTIONS'],
         allow_headers=['Content-Type','X-CSRF-Token'],supports_credentials=True)
    app.extensions['repository']=repo
    app.extensions['learning_service']=LearningService(repo)
    app.extensions['auth']=AuthService(repo,app.config['INSTRUCTOR_SETUP_CODE'])
    rate_buckets={};rate_lock=Lock()

    @app.before_request
    def protect():
        g.account=None
        account_id=session.get('account_id')
        if account_id:
            account=repo.get_account_by_id(account_id)
            if account and secrets.compare_digest(session.get('marker',''),account['session_marker']):g.account=account
            else:session.clear()
        if request.content_length and request.content_length>app.config['MAX_CONTENT_LENGTH']:abort(413)
        if not app.config['AUTH_REQUIRED'] or request.method=='OPTIONS':return
        if request.method=='POST' and request.path.startswith('/api/'):
            csrf=session.get('csrf');given=request.headers.get('X-CSRF-Token','')
            if not csrf or not secrets.compare_digest(csrf,given):raise APIError(403,'csrf_required','Refresh the page and try again')
            if app.config['RATE_LIMIT_ENABLED']:
                now=time.monotonic();key=(request.remote_addr,request.path.startswith('/api/auth/'))
                with rate_lock:
                    recent=[t for t in rate_buckets.get(key,[]) if now-t<60]
                    limit=20 if key[1] else 120
                    if len(recent)>=limit:raise APIError(429,'rate_limited','Too many requests. Wait a minute and try again')
                    rate_buckets[key]=recent+[now]
                    if len(rate_buckets)>2000:
                        for k in list(rate_buckets):
                            if not rate_buckets[k] or now-rate_buckets[k][-1]>60:rate_buckets.pop(k,None)
        path=request.path
        if path.startswith('/api/admin/'):
            if not g.account:raise APIError(401,'sign_in_required','Sign in to continue')
            if g.account['role']!='instructor':raise APIError(403,'instructor_required','Instructor access is required')
        elif path.startswith('/api/students'):
            if not g.account:raise APIError(401,'sign_in_required','Sign in to continue')
            student_id=(request.view_args or {}).get('student_id')
            if student_id is None:raise APIError(400,'use_registration','Create an account using registration')
            if g.account['role']=='instructor' and request.method=='POST':
                raise APIError(403,'student_session_required','Only the student can submit their own learning activity')
            if g.account['role']!='instructor' and g.account['student_id']!=student_id:
                raise APIError(403,'student_access_denied','You can only access your own learning records')
            if request.method=='POST' and path.endswith(('/quiz','/diagnostic','/final')):
                payload=request.get_json()
                if not isinstance(payload,dict) or not payload.get('session_id') or not payload.get('request_id'):
                    raise APIError(400,'assessment_session_required','Start an assessment before submitting')

    from app.routes import health,topics,students,auth,instructor
    for module in (health,topics,students,auth,instructor):app.register_blueprint(module.bp,url_prefix='/api')

    @app.get('/')
    @app.get('/<page>.html')
    def frontend_page(page='index'):
        if page not in PAGES:abort(404)
        return send_from_directory(FRONTEND/'html',f'{page}.html')

    @app.get('/js/<path:script>')
    def frontend_script(script):
        if script not in STUDENT_SCRIPTS:abort(404)
        return send_from_directory(FRONTEND/'js',script)

    @app.get('/favicon.ico')
    @app.get('/favicon.svg')
    def favicon():return send_from_directory(FRONTEND,'favicon.svg')

    @app.get('/css/styles.css')
    def frontend_styles():return send_from_directory(FRONTEND/'css','styles.css')

    @app.after_request
    def headers(response):
        response.headers['X-Content-Type-Options']='nosniff'
        response.headers['Referrer-Policy']='strict-origin-when-cross-origin'
        response.headers['Content-Security-Policy']="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; form-action 'self'; base-uri 'self'"
        if request.path.startswith(('/api/students','/api/auth','/api/admin')):response.headers['Cache-Control']='no-store'
        return response

    @app.errorhandler(APIError)
    def api_error(error):
        body=dict(code=error.code,message=error.message)
        if error.details is not None:body['details']=error.details
        response=jsonify(error=body);response.status_code=error.status
        if error.status==429:response.headers['Retry-After']='60'
        return response

    @app.errorhandler(HTTPException)
    def http_error(error):return jsonify(error=dict(code=error.name.lower().replace(' ','_'),message=error.description)),error.code

    @app.errorhandler(Exception)
    def unexpected(error):
        app.logger.error('Unhandled request error: %s',type(error).__name__)
        return jsonify(error=dict(code='internal_error',message='An internal server error occurred')),500
    return app
