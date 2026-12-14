"""MySQL 8.4 persistence for the Flask course."""
from contextlib import contextmanager
from copy import copy, deepcopy
from functools import lru_cache
from pathlib import Path
from threading import local
import html
import json
import os
import re
import secrets

import mysql.connector

from app.data.mock_data import QUESTIONS, TOPICS
from app.models.clock import utc_now
from app.models.domain import Progress

ROOT = Path(__file__).parent


def connect():
    return mysql.connector.connect(
        host=os.environ['MYSQL_HOST'], port=int(os.getenv('MYSQL_PORT', '3306')),
        user=os.environ['MYSQL_USER'], password=os.environ['MYSQL_PASSWORD'],
        database=os.environ['MYSQL_DATABASE'], charset='utf8mb4', connection_timeout=8,
        **({'ssl_ca': os.environ['MYSQL_SSL_CA'], 'ssl_verify_cert': True,
            'ssl_verify_identity': True} if os.getenv('MYSQL_SSL_CA') else {}))


def curriculum(raw):
    return {key: {int(i): v for i, v in data.items()} for key, data in json.loads(raw).items()}


def initial_content(cursor):
    """Retain guided lessons and append the team's MySQL examples once."""
    topics = deepcopy(TOPICS)
    cursor.execute('''SELECT t.display_order,b.block_type,b.block_content,b.code_label
                      FROM topics t JOIN lessons l USING(topic_id)
                      JOIN lesson_blocks b USING(lesson_id)
                      ORDER BY t.display_order,b.block_order''')
    seen = set()
    for i, kind, value, label in cursor.fetchall():
        blocks = topics[i]['lesson']['blocks']
        if i not in seen:
            blocks.append({'h': 'More examples and review'})
            seen.add(i)
        def plain(s):
            return html.unescape(re.sub(r'</?(?:code|strong|em)>', '', s))
        if kind == 'code':
            blocks.append({'code': value, 'label': label or 'Java example'})
        elif kind == 'list':
            blocks.append({'list': [plain(item) for item in json.loads(value)]})
        else:
            blocks.append({{'paragraph':'p','heading':'h','tip':'tip'}[kind]: plain(value)})
    if seen != set(topics):
        raise RuntimeError('Missing topic in MySQL lesson seed')
    return json.dumps(dict(topics=topics, questions=QUESTIONS))


def add_module_questions(content):
    """Supplement original lessons without replacing instructor work."""
    used = {q['question_id'] for items in content['questions'].values() for q in items}
    for topic_id, items in QUESTIONS.items():
        topic = content['topics'].get(topic_id)
        if not topic:
            continue
        for q in items:
            if (10001 <= q['question_id'] <= 10045 and q['question_id'] not in used
                    and q['outcome'] in topic['lesson']['outcomes']):
                content['questions'][topic_id].append(deepcopy(q))
    return content


def migrate():
    """Install into a dedicated schema. Never overwrite an existing course."""
    with connect() as db, db.cursor() as cursor:
        cursor.execute("SELECT GET_LOCK(CONCAT('course:', DATABASE()), 30)")
        if cursor.fetchone()[0] != 1:
            raise RuntimeError('Another migration is running')
        cursor.execute("""SELECT COUNT(*) FROM information_schema.columns
                          WHERE table_schema=DATABASE() AND table_name='users'
                          AND column_name='username'""")
        if cursor.fetchone()[0]:
            raise RuntimeError('Use a fresh database, separate from the older FastAPI schema')
        seed = (ROOT/'lesson_seed.sql').read_text(encoding='utf-8')
        ddl, inserts = seed.split('INSERT INTO topics', 1)
        for statement in ((ROOT/'schema.sql').read_text() + '\n' + ddl).split(';'):
            if statement.strip():
                cursor.execute(statement)
        cursor.execute('SELECT COUNT(*) FROM curriculum_versions')
        if cursor.fetchone()[0]:
            cursor.execute('SELECT content FROM curriculum_draft WHERE id=1 FOR UPDATE')
            draft = curriculum(cursor.fetchone()[0])
            original = deepcopy(draft)
            add_module_questions(draft)
            if draft != original:
                cursor.execute('UPDATE curriculum_draft SET content=%s WHERE id=1', (json.dumps(draft),))
            db.commit()
            return
        # Split only between INSERTs. Java snippets contain semicolons.
        for statement in re.split(r'(?m)(?=^INSERT INTO )', 'INSERT INTO topics'+inserts):
            if statement.strip():
                cursor.execute(statement)
        content = initial_content(cursor)
        cursor.execute('INSERT INTO curriculum_versions(version,content) VALUES(1,%s)', (content,))
        cursor.execute('INSERT INTO curriculum_draft(id,content) VALUES(1,%s)', (content,))
        db.commit()


class SQLRepository:
    persistent = True

    def __init__(self):
        self._state = local()
        self.version = self.current_version()
        # Published versions are immutable. Scoped views share only this read cache.
        self._load = lru_cache(maxsize=16)(self._read_version)

    @contextmanager
    def transaction(self, student_id=None):
        if getattr(self._state, 'db', None) is not None:
            try:
                yield
            except Exception:
                self._state.failed = True
                raise
            return
        with connect() as db:
            self._state.db = db
            self._state.failed = False
            try:
                with db.cursor() as cursor:
                    if student_id is None:
                        cursor.execute('SELECT id FROM curriculum_draft WHERE id=1 FOR UPDATE')
                    else:
                        cursor.execute('SELECT student_id FROM students WHERE student_id=%s FOR UPDATE',
                                       (student_id,))
                    cursor.fetchone()
                yield
                if self._state.failed:
                    raise RuntimeError('Nested transaction failed')
                db.commit()
            except Exception:
                db.rollback()
                raise
            finally:
                self._state.db = None

    def _query(self, sql, *params):
        db = getattr(self._state, 'db', None)
        if db is None:
            with connect() as conn:
                conn.autocommit = True
                return self._execute(conn, sql, params)
        return self._execute(db, sql, params)

    @staticmethod
    def _execute(db, sql, params):
        with db.cursor(dictionary=True) as cursor:
            cursor.execute(sql, params)
            return cursor.fetchall() if cursor.with_rows else cursor.lastrowid

    def _one(self, sql, *params):
        return next(iter(self._query(sql, *params)), None)

    def current_version(self):
        return self._one('SELECT MAX(version) AS v FROM curriculum_versions')['v']

    def list_versions(self):
        return [r['version'] for r in self._query('SELECT version FROM curriculum_versions ORDER BY version')]

    def for_version(self, version):
        scoped = copy(self)
        scoped.version = version
        return scoped

    def _read_version(self, version):
        content = curriculum(self._one('SELECT content FROM curriculum_versions WHERE version=%s', version)['content'])
        # Older enrollments keep their original lessons, exams and saved sessions.
        return add_module_questions(content)

    def get_topics(self):
        topics = self._load(self.version)['topics']
        return [self.get_topic(i) for i in sorted(topics, key=lambda i: topics[i]['order'])]

    def get_topic(self, topic_id):
        t = self._load(self.version)['topics'].get(topic_id)
        return dict(deepcopy(t), topic_id=topic_id) if t else None

    def get_question_bank(self):
        return deepcopy(self._load(self.version)['questions'])

    def get_questions(self, topic_id, kind='quiz'):
        items = self._load(self.version)['questions'].get(topic_id, [])
        return [deepcopy(q) for q in items if q['assessment'] == kind]

    def get_diagnostic_questions(self):
        return self.get_assessment_questions('diagnostic')

    def get_assessment_questions(self, kind):
        return [dict(q, topic_id=t['topic_id']) for t in self.get_topics()
                for q in self.get_questions(t['topic_id'], kind)]

    def get_draft(self):
        return curriculum(self._one('SELECT content FROM curriculum_draft WHERE id=1')['content'])

    def save_draft(self, draft):
        self._query('UPDATE curriculum_draft SET content=%s WHERE id=1', json.dumps(draft))

    def publish_draft(self):
        with self.transaction():
            return self._query('INSERT INTO curriculum_versions(content) SELECT content FROM curriculum_draft WHERE id=1')

    def create_student(self, name, learning_mode='adaptive'):
        with self.transaction():
            sid = self._query('''INSERT INTO students(name,learning_mode,curriculum_version,created_at)
                                 VALUES(%s,%s,%s,%s)''', name, learning_mode, self.current_version(), utc_now())
            return self.get_student(sid)

    def list_students(self):
        rows = self._query('SELECT * FROM students ORDER BY student_id')
        for row in rows:
            row['diagnostic_completed'] = bool(row['diagnostic_completed'])
        return rows

    def get_student(self, student_id):
        row = self._one('SELECT * FROM students WHERE student_id=%s', student_id)
        if row:
            row['diagnostic_completed'] = bool(row['diagnostic_completed'])
        return row

    def mark_diagnostic_completed(self, student_id):
        self._query('UPDATE students SET diagnostic_completed=TRUE WHERE student_id=%s', student_id)

    def get_progress(self, student_id):
        rows = self._query('SELECT topic_id,progress FROM student_topic_progress WHERE student_id=%s', student_id)
        saved = {r['topic_id']: Progress(**json.loads(r['progress'])) for r in rows}
        return [saved.get(t['topic_id'], Progress(t['topic_id'])) for t in self.get_topics()]

    def update_progress(self, student_id, progress):
        raw = json.dumps(progress.to_dict())
        self._query('''INSERT INTO student_topic_progress(student_id,topic_id,progress)
                       VALUES(%s,%s,%s) ON DUPLICATE KEY UPDATE progress=%s''',
                    student_id, progress.topic_id, raw, raw)

    def add_attempt(self, student_id, attempt):
        now = utc_now()
        aid = self._query('INSERT INTO quiz_attempts(student_id,created_at,result) VALUES(%s,%s,%s)',
                          student_id, now, json.dumps(attempt))
        return dict(deepcopy(attempt), student_id=student_id, created_at=now, attempt_id=aid)

    def get_attempts_for_student(self, student_id):
        rows = self._query('SELECT * FROM quiz_attempts WHERE student_id=%s ORDER BY attempt_id', student_id)
        return [{**json.loads(row.pop('result')), **row} for row in rows]

    def add_event(self, student_id, kind, topic_id=None, **details):
        self._query('INSERT INTO activity_events(student_id,created_at,details) VALUES(%s,%s,%s)',
                    student_id, utc_now(), json.dumps(dict(kind=kind, topic_id=topic_id, **details)))

    def get_events(self, student_id):
        rows = self._query('SELECT * FROM activity_events WHERE student_id=%s ORDER BY event_id', student_id)
        return [{**json.loads(row.pop('details')), **row} for row in rows]

    def get_account(self, email):
        return self._one('SELECT * FROM users WHERE email=%s', email.lower())

    def get_account_by_id(self, account_id):
        return self._one('SELECT * FROM users WHERE account_id=%s', account_id)

    def create_account(self, email, password_hash, name, role, student_id=None):
        aid = self._query('''INSERT INTO users(email,password_hash,name,role,student_id,session_marker)
                             VALUES(%s,%s,%s,%s,%s,%s)''',
                          email.lower(), password_hash, name, role, student_id, secrets.token_urlsafe(24))
        return self.get_account_by_id(aid)

    def has_instructor(self):
        return bool(self._one("SELECT account_id FROM users WHERE role='instructor' LIMIT 1"))

    def get_assessment_session(self, token):
        if not isinstance(token, str):
            return None
        row = self._one('SELECT snapshot FROM assessment_sessions WHERE token=%s', token)
        return json.loads(row['snapshot']) if row else None

    def save_assessment_session(self, token, record):
        raw = json.dumps(record)
        self._query('''INSERT INTO assessment_sessions(token,student_id,snapshot) VALUES(%s,%s,%s)
                       ON DUPLICATE KEY UPDATE snapshot=%s''', token, record['student_id'], raw, raw)

    def get_receipt(self, student_id, key):
        row = self._one('SELECT receipt FROM submission_receipts WHERE student_id=%s AND request_id=%s',
                        student_id, key)
        return json.loads(row['receipt']) if row else None

    def save_receipt(self, student_id, key, record):
        self._query('INSERT INTO submission_receipts(student_id,request_id,receipt) VALUES(%s,%s,%s)',
                    student_id, key, json.dumps(record))
