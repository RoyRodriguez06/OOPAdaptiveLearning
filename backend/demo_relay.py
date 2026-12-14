"""Temporary single-worker HTTPS relay for the presentation."""
import hmac
import os
import secrets
import time
from queue import Queue, Empty, Full
from threading import Lock
from flask import request, jsonify, Response, abort

def install(app):
    key = os.environ['DEMO_RELAY_KEY']
    if len(key) < 40:
        raise ValueError('Missing relay secret')
    inbox = Queue(maxsize=20)
    pending = {}
    lock = Lock()
    last_seen = [0]

    @app.before_request
    def relay():
        if request.path == '/api/health':
            return jsonify(status='ok', service='adaptive-oop-learning',
                           database_link=time.monotonic()-last_seen[0] < 20)
        if not request.path.startswith('/api/'):
            return
        if request.path == '/api/_bridge':
            if request.method != 'POST' or not hmac.compare_digest(
                    request.headers.get('Authorization','').encode(), ('Bearer '+key).encode()):
                abort(404)
            last_seen[0] = time.monotonic()
            request.max_content_length = 4*1024*1024
            data = request.get_json()
            if 'id' in data:
                with lock:
                    target = pending.pop(data['id'], None)
                if target:
                    target.put(data)
                return '', 204
            try:
                return jsonify(inbox.get(timeout=8))
            except Empty:
                return '', 204
        if request.method not in ('GET','POST'):
            abort(405)
        if request.path == '/api/auth/instructor-setup':
            return jsonify(error={'message':'Set up the first instructor on the local website.'}),403
        if request.content_length and request.content_length > 131072:
            abort(413)
        if time.monotonic()-last_seen[0] < 20:
            token = secrets.token_hex(16)
            response = Queue(maxsize=1)
            with lock:
                pending[token] = response
            try:
                inbox.put_nowait(dict(id=token,method=request.method,path=request.full_path,
                    body=request.get_data(as_text=True),cookie=request.cookies.get('session',''),
                    csrf=request.headers.get('X-CSRF-Token',''),expires=time.time()+12))
                reply = response.get(timeout=15)
                result = Response(reply['body'],status=reply['status'])
                for name in ('Content-Type','Content-Disposition','Set-Cookie'):
                    if reply.get(name):
                        result.headers[name] = reply[name] + ('; Secure' if name=='Set-Cookie' else '')
                result.headers['Cache-Control']='no-store'
                return result
            except (Empty,Full):
                pass
            finally:
                with lock:
                    pending.pop(token,None)
        return jsonify(error={'message':'The course is temporarily offline. Please try again shortly.'}),503

    app.before_request_funcs[None].insert(0,app.before_request_funcs[None].pop())
