"""Outbound presentation link. No MySQL port is published."""
import json
import time
import http.client
import os
from urllib.parse import urlsplit

def exchange(data):
    conn = http.client.HTTPSConnection('adaptive-oop-learning-preview.onrender.com', timeout=65)
    try:
        conn.request('POST','/api/_bridge',json.dumps(data),{
            'Authorization':'Bearer '+os.environ['DEMO_RELAY_KEY'],'Content-Type':'application/json'})
        resp = conn.getresponse()
        raw = resp.read()
        if resp.status == 204:
            return None
        if resp.status != 200:
            raise RuntimeError(resp.status)
        return json.loads(raw)
    finally:
        conn.close()

def forward(job):
    path = job['path']
    if not path.startswith('/api/') or '..' in path or urlsplit(path).path in (
        '/api/_bridge','/api/auth/instructor-setup') or job['method'] not in ('GET','POST'):
        raise ValueError('Unexpected request')
    conn = http.client.HTTPConnection('web',8000,timeout=10)
    try:
        conn.request(job['method'],path,job['body'].encode(),{
            'Cookie':'session='+job['cookie'],'X-CSRF-Token':job['csrf'],'Content-Type':'application/json'})
        resp = conn.getresponse()
        return {'id':job['id'],'body':resp.read().decode(),'status':resp.status,
                **{k:resp.getheader(k) for k in ('Content-Type','Content-Disposition','Set-Cookie')}}
    finally:
        conn.close()

if __name__ == '__main__':
    while True:
        try:
            job = exchange({})
            if job and job['expires'] > time.time():
                exchange(forward(job))
        except Exception as error:
            print('Reconnecting:',type(error).__name__,flush=True)
            time.sleep(3)
