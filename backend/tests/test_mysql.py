"""Opt in with the dedicated ephemeral MySQL service only."""
import os
import secrets
import pytest
from app import create_app
from tests.test_platform import enroll, post, submit, instructor
from tests import test_platform as platform, test_baseline_once as baseline

pytestmark = pytest.mark.skipif(os.getenv('RUN_MYSQL_TESTS') != '1', reason='requires testdb')


@pytest.fixture
def database(monkeypatch):
    import mysql.connector
    from app.repositories.sql_repository import migrate, SQLRepository
    assert os.environ['MYSQL_HOST'] == 'testdb'
    name = 'integration_' + secrets.token_hex(10)
    monkeypatch.setenv('MYSQL_DATABASE', name)
    with mysql.connector.connect(host='testdb', user='root', password=os.environ['MYSQL_PASSWORD']) as admin:
        with admin.cursor() as cursor:
            cursor.execute(f'CREATE DATABASE {name}')
            try:
                migrate()
                yield SQLRepository()
            finally:
                cursor.execute(f'DROP DATABASE {name}')


def build(repo):
    return create_app({'TESTING':True,'APP_ENV':'preview','SECRET_KEY':'isolated-test-signing-key',
                       'INSTRUCTOR_SETUP_CODE':'isolated-test-setup-code','RATE_LIMIT_ENABLED':False},
                      repository=repo)


@pytest.mark.parametrize('case', [
    platform.test_module_rotation,
    platform.test_registration_login_logout_and_ownership,
    platform.test_adaptive_skips_placement_mastery,
    platform.test_traditional_final_opens_after_all_quizzes_even_without_mastery,
    platform.test_comparison_pairs_first_assessments_keeps_nonfinishers_and_exports,
    platform.test_curriculum_version_publish_preserves_existing_students,
    platform.test_lesson_readings_video_and_duration_survive_publish,
    platform.test_duplicate_submission_concurrency_records_once,
    baseline.test_two_different_baseline_sessions_cannot_both_commit,
    baseline.test_quiz_first_masters_eligible_module_without_lesson_activity,
], ids=lambda case: case.__name__)
def test_flask_with_mysql(database, case):
    case(build(database))


def test_rollback(database, monkeypatch):
    platform.test_attempt_failure_rolls_back_new_fields_and_sessions(build(database), monkeypatch)


def test_restart(database):
    from app.repositories.sql_repository import migrate, SQLRepository
    app = build(database)
    client = app.test_client()
    sid = enroll(client)
    teacher = instructor(app)
    topic = teacher.get('/api/admin/curriculum').json['topics'][0]
    topic.pop('topic_id')
    topic['title'] = 'Saved lesson edit'
    assert post(teacher, '/admin/topics/1', topic).status_code == 200
    result, payload, path = submit(app, client, sid, 'diagnostic')
    assert result.status_code == 200
    assert client.get(f'/api/students/{sid}/dashboard').json['final_unlocked']
    # Start an independent Python process with a fresh application and connection.
    import subprocess
    import sys
    subprocess.run([sys.executable, '-c', '''
import os
os.environ['MYSQL_MIGRATE_ON_START'] = '1'
from run import app
from tests.test_platform import post
teacher = app.test_client()
assert post(teacher, '/auth/login', dict(email='teacher@example.test', password='test-teacher-password')).status_code == 200
assert teacher.get('/api/admin/curriculum').json['topics'][0]['title'] == 'Saved lesson edit'
assert post(teacher, '/admin/publish', {}).json['version'] == 2
student = app.test_client()
login = post(student, '/auth/login', dict(email='learner@example.test', password='a-test-password'))
sid = login.json['user']['student_id']
assert student.get(f'/api/students/{sid}/dashboard').json['final_unlocked']
assert student.get('/api/topics/1').json['topic']['title'] == 'Classes and Objects'
'''], check=True)
    migrate()
    reopened = SQLRepository()
    assert reopened.has_instructor()
    assert reopened.get_student(sid)['diagnostic_completed']
    assert reopened.get_progress(sid) == database.get_progress(sid)
    assert reopened.get_assessment_session(payload['session_id'])['submitted']
    assert len(reopened.get_question_bank()[1]) == 14
    assert all(sum(b.get('h')=='More examples and review' for b in t['lesson']['blocks'])==1
               for t in reopened.get_topics())
    client = build(reopened).test_client()
    assert post(client, '/auth/login', dict(email='learner@example.test',password='a-test-password')).status_code == 200
    assert post(client, path, payload).json == result.json
    assert len(reopened.get_attempts_for_student(sid)) == 1
    assert post(client, f'/students/{sid}/assessments', {'kind':'diagnostic'}).status_code == 409
