"""Integration tests for authenticated users, both policies, content versions and evaluation."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import datetime,timedelta,timezone
import pytest
from app import create_app
from app.services.learning_service import LearningService

@pytest.fixture
def app():
    return create_app({'TESTING':True,'APP_ENV':'preview','SECRET_KEY':'isolated-test-signing-key',
                       'INSTRUCTOR_SETUP_CODE':'isolated-test-setup-code','RATE_LIMIT_ENABLED':False})

def post(client,path,payload):
    token=client.get('/api/auth/session').json['csrf_token']
    return client.post('/api'+path,json=payload,headers={'X-CSRF-Token':token})

def enroll(client,mode='adaptive',email='learner@example.test'):
    r=post(client,'/auth/register',dict(name='Test Learner',email=email,password='a-test-password',learning_mode=mode))
    assert r.status_code==201,r.json
    return r.json['user']['student_id']

def instructor(app):
    c=app.test_client()
    r=post(c,'/auth/instructor-setup',dict(name='Instructor',email='teacher@example.test',password='test-teacher-password',setup_code='isolated-test-setup-code'))
    assert r.status_code==201,r.json
    return c

def start(client,sid,kind,topic_id=None):
    payload=dict(kind=kind)
    if topic_id:payload['topic_id']=topic_id
    r=post(client,f'/students/{sid}/assessments',payload)
    assert r.status_code==201,r.json
    return r.json

def submit(app,client,sid,kind,topic_id=None,correct=True,score_correct=None,request_id=None):
    assessment=start(client,sid,kind,topic_id)
    repo=app.extensions['repository']
    private=repo.get_assessment_session(assessment['session_id'])['questions']
    answers={}
    for n,q in enumerate(private):
        right=correct if score_correct is None else n<score_correct
        answers[str(q['question_id'])]=q['answer'] if right else next(k for k in q['options'] if k!=q['answer'])
    payload=dict(answers=answers,session_id=assessment['session_id'],request_id=request_id or assessment['session_id'])
    path=f'/students/{sid}/topics/{topic_id}/quiz' if kind=='quiz' else f'/students/{sid}/{kind}'
    return post(client,path,payload),payload,path

def test_registration_login_logout_and_ownership(app):
    a,b=app.test_client(),app.test_client()
    first=enroll(a);second=enroll(b,email='other@example.test')
    assert a.get(f'/api/students/{second}/dashboard').status_code==403
    assert app.test_client().get(f'/api/students/{first}/dashboard').status_code==401
    account=app.extensions['repository'].get_account('learner@example.test')
    assert account['password_hash']!='a-test-password'
    assert post(a,'/auth/logout',{}).status_code==200
    assert a.get(f'/api/students/{first}/dashboard').status_code==401
    assert post(a,'/auth/login',{'email':'learner@example.test','password':'wrong'}).status_code==401
    assert post(a,'/auth/login',{'email':'learner@example.test','password':'a-test-password'}).status_code==200
    assert a.get(f'/api/students/{first}/dashboard').status_code==200
    assert 'password' not in str(a.get('/api/auth/session').json)

@pytest.mark.parametrize('change',[{'email':'bad'},{'password':'tiny'},{'learning_mode':'superuser'},{'role':'instructor'},{'name':[]}])
def test_registration_validation(app,change):
    c=app.test_client();payload=dict(name='A',email='a@example.test',password='valid-password',learning_mode='adaptive');payload.update(change)
    assert post(c,'/auth/register',payload).status_code==400
    assert app.extensions['repository'].list_students()==[]

def test_csrf_and_instructor_gates(app):
    c=app.test_client()
    assert c.post('/api/auth/register',json={}).status_code==403
    sid=enroll(c)
    for url in ('/api/admin/curriculum','/api/admin/comparison','/api/admin/comparison.csv'):
        assert c.get(url).status_code==403
    assert post(c,'/admin/publish',{}).status_code==403
    assert post(c,'/auth/instructor-setup',dict(name='Bad',email='bad@example.test',password='good-password',setup_code='wrong')).status_code==403
    teacher=instructor(app)
    assert teacher.get(f'/api/students/{sid}/dashboard').status_code==200
    assert teacher.get('/api/admin/curriculum').status_code==200
    assert post(teacher,'/auth/instructor-setup',dict(name='Second',email='second@example.test',password='good-password',setup_code='isolated-test-setup-code')).status_code==409

def test_cookie_and_private_source_boundaries(app):
    c=app.test_client();sid=enroll(c)
    for url in ('/api/auth/session',f'/api/students/{sid}/dashboard'):
        assert c.get(url).headers['Cache-Control']=='no-store'
    assert 'HttpOnly' in c.get('/api/auth/session').headers.get('Set-Cookie','') or app.config['SESSION_COOKIE_HTTPONLY']
    for url in ('/js/data.js','/js/api.js','/js/adaptive.js','/backend/app/data/curriculum.json','/.env'):
        assert c.get(url).status_code==404
    for url in ('/api/topics','/api/diagnostic','/api/final','/api/topics/1/quiz'):
        data=c.get(url).data
        assert b'"answer"' not in data and b'"answers"' not in data


def test_adaptive_skips_placement_mastery(app):
    c=app.test_client();sid=enroll(c)
    r,_,_=submit(app,c,sid,'diagnostic',score_correct=2)
    assert r.status_code==200
    progress=r.json['progress']
    assert progress[0]['state']=='mastered' and progress[0]['skipped']
    assert r.json['recommendation']['topic_id']==2
    assert not progress[2]['unlocked']
    r,_,_=submit(app,c,sid,'quiz',2,score_correct=4)
    assert r.json['attempt']['score']==80
    assert r.json['progress'][1]['state']=='mastered'
    assert r.json['progress'][2]['unlocked']


def test_traditional_diagnostic_does_not_skip_and_failed_quiz_advances(app):
    c=app.test_client();sid=enroll(c,'traditional')
    r,_,_=submit(app,c,sid,'diagnostic')
    assert r.json['recommendation']['topic_id']==1
    assert all(p['state']=='not_started' and not p['skipped'] for p in r.json['progress'])
    assert post(c,f'/students/{sid}/assessments',{'kind':'quiz','topic_id':2}).status_code==403
    r,_,_=submit(app,c,sid,'quiz',1,correct=False)
    assert r.json['progress'][0]['completed'] and r.json['progress'][0]['state']=='in_progress'
    assert r.json['recommendation']['topic_id']==2
    assert r.json['progress'][1]['unlocked']


def test_failed_adaptive_quiz_does_not_unlock_and_feedback_targets_outcomes(app):
    c=app.test_client();sid=enroll(c)
    submit(app,c,sid,'diagnostic',correct=False)
    r,_,_=submit(app,c,sid,'quiz',1,score_correct=3)
    assert r.json['attempt']['score']==60
    assert not r.json['progress'][1]['unlocked']
    assert r.json['recommendation']['action']=='review'
    assert r.json['attempt']['feedback'][0]['review_outcomes']
    assert '"answer"' not in str(r.json)


def test_separate_pre_quiz_final_sets_and_nonmutating_final(app):
    c=app.test_client();sid=enroll(c)
    submit(app,c,sid,'diagnostic')
    before=c.get(f'/api/students/{sid}/dashboard').json['progress']
    r,_,_=submit(app,c,sid,'final',correct=False)
    assert r.status_code==200 and r.json['progress']==before
    sets=[{q['question_id'] for q in c.get(url).json['questions']} for url in ('/api/diagnostic','/api/final','/api/topics/1/quiz')]
    assert all(not sets[i]&sets[j] for i in range(3) for j in range(i))
    assert r.json['attempt']['score']==0


def test_submission_idempotency_and_session_ownership(app):
    c=app.test_client();sid=enroll(c)
    r,payload,path=submit(app,c,sid,'diagnostic')
    replay=post(c,path,payload)
    assert replay.json==r.json
    assert len(c.get(f'/api/students/{sid}/attempts').json['attempts'])==1
    changed=deepcopy(payload);changed['answers'][next(iter(changed['answers']))]='invalid'
    assert post(c,path,changed).status_code==409
    payload['request_id']='different-request'
    assert post(c,path,payload).status_code==409
    other=app.test_client();second=enroll(other,email='second@example.test')
    assert post(other,f'/students/{second}/diagnostic',payload).status_code==403


def test_missing_expired_assessment_and_no_side_effects(app):
    c=app.test_client();sid=enroll(c)
    assert post(c,f'/students/{sid}/diagnostic',{'answers':{}}).status_code==400
    assessment=start(c,sid,'diagnostic');repo=app.extensions['repository']
    record=repo.get_assessment_session(assessment['session_id'])
    record['created_at']=(datetime.now(timezone.utc)-timedelta(hours=3)).isoformat();repo.save_assessment_session(assessment['session_id'],record)
    r=post(c,f'/students/{sid}/diagnostic',dict(answers={},session_id=assessment['session_id'],request_id='expired-attempt'))
    assert r.status_code==409
    assert repo.get_attempts_for_student(sid)==[]


def test_curriculum_version_publish_preserves_existing_students(app):
    teacher=instructor(app);c=app.test_client();sid=enroll(c)
    draft=teacher.get('/api/admin/curriculum').json
    topic=deepcopy(draft['topics'][0]);topic.pop('topic_id');topic['title']='Revised title'
    assert post(teacher,'/admin/topics/1',topic).status_code==200
    assert c.get('/api/topics/1').json['topic']['title']=='Classes and Objects'
    published=post(teacher,'/admin/publish',{})
    assert published.status_code==200,published.json
    assert published.json['version']==2
    new=app.test_client();enroll(new,email='new@example.test')
    assert new.get('/api/topics/1').json['topic']['title']=='Revised title'
    assert c.get('/api/topics/1').json['topic']['title']=='Classes and Objects'
    assert c.get(f'/api/students/{sid}/dashboard').json['student']['curriculum_version']==1


def test_publish_rejects_cycle_and_bad_outcomes(app):
    teacher=instructor(app);draft=teacher.get('/api/admin/curriculum').json
    t=deepcopy(draft['topics'][0]);t.pop('topic_id');t['prerequisites']=[3]
    assert post(teacher,'/admin/topics/1',t).status_code==200
    assert post(teacher,'/admin/publish',{}).status_code==400
    assert app.extensions['repository'].current_version()==1
    t['prerequisites']=[];t['lesson']['outcomes']=['A newly renamed outcome']
    assert post(teacher,'/admin/topics/1',t).status_code==200
    assert post(teacher,'/admin/publish',{}).status_code==400


def test_edit_add_question_validation_and_restricted_answer_keys(app):
    teacher=instructor(app);draft=teacher.get('/api/admin/curriculum').json
    q=deepcopy(draft['questions'][0]);qid=q.pop('question_id');q['question']='Updated question'
    assert post(teacher,f'/admin/questions/{qid}',q).status_code==200
    q['answer']='Z';assert post(teacher,'/admin/questions',q).status_code==400
    q['answer']='A';q['outcome']='Not an outcome';assert post(teacher,'/admin/questions',q).status_code==400
    q['outcome']=draft['topics'][0]['lesson']['outcomes'][0]
    assert post(teacher,'/admin/questions',q).status_code==201
    assert app.test_client().get('/api/admin/curriculum').status_code==401


def test_comparison_pairs_first_assessments_keeps_nonfinishers_and_exports(app):
    teacher=instructor(app)
    a,b,c=app.test_client(),app.test_client(),app.test_client()
    first=enroll(a);second=enroll(b,'traditional','traditional@example.test');enroll(c,email='unfinished@example.test')
    submit(app,a,first,'diagnostic');submit(app,a,first,'final',correct=False);submit(app,a,first,'final')
    report=teacher.get('/api/admin/comparison').json
    adaptive=next(g for g in report['groups'] if g['learning_mode']=='adaptive')
    assert adaptive['enrolled']==2 and adaptive['paired']==1
    assert adaptive['completion_rate']==50 and adaptive['mean_gain']==-100
    assert len(report['students'])==3
    csv=teacher.get('/api/admin/comparison.csv')
    assert csv.status_code==200 and 'text/csv' in csv.content_type
    assert b'password' not in csv.data and b'email' not in csv.data and b'Test Learner' not in csv.data


def test_traditional_final_opens_after_all_quizzes_even_without_mastery(app):
    c=app.test_client();sid=enroll(c,'traditional')
    submit(app,c,sid,'diagnostic',correct=False)
    for topic in range(1,10):
        r,_,_=submit(app,c,sid,'quiz',topic,correct=False)
        assert r.status_code==200,r.json
    d=c.get(f'/api/students/{sid}/dashboard').json
    assert d['final_unlocked'] and d['recommendation']['action']=='completed'
    assert all(p['completed'] and p['state']!='mastered' for p in d['progress'])
    assert submit(app,c,sid,'final')[0].status_code==200


def test_activity_credits_only_bounded_visible_heartbeat_intervals(app):
    c=app.test_client();sid=enroll(c)
    submit(app,c,sid,'diagnostic',correct=False)
    path=f'/students/{sid}/topics/1/activity'
    assert post(c,path,{}).json['active_seconds']==0
    repo=app.extensions['repository'];repo.events[-1]['created_at']=(datetime.now(timezone.utc)-timedelta(seconds=16)).isoformat()
    assert 15<=post(c,path,{}).json['active_seconds']<=17
    repo.events[-1]['created_at']=(datetime.now(timezone.utc)-timedelta(minutes=5)).isoformat()
    assert post(c,path,{}).json['active_seconds']<=17


def test_attempt_failure_rolls_back_new_fields_and_sessions(app,monkeypatch):
    c=app.test_client();sid=enroll(c)
    assessment=start(c,sid,'diagnostic');repo=app.extensions['repository']
    record=repo.get_assessment_session(assessment['session_id'])
    answers={str(q['question_id']):q['answer'] for q in record['questions']}
    def fail(*args,**kwargs):raise RuntimeError('private SQL detail')
    monkeypatch.setattr(repo,'add_attempt',fail)
    r=post(c,f'/students/{sid}/diagnostic',dict(answers=answers,session_id=assessment['session_id'],request_id='rollback-test'))
    assert r.status_code==500 and 'SQL' not in str(r.json)
    assert not repo.get_student(sid)['diagnostic_completed']
    assert not repo.get_assessment_session(assessment['session_id'])['submitted']
    assert repo.get_receipt(sid,'rollback-test') is None


def test_rate_limit_and_production_guards():
    app=create_app({'TESTING':True,'RATE_LIMIT_ENABLED':True})
    c=app.test_client()
    for _ in range(20):post(c,'/auth/login',{'email':'bad','password':'wrong'})
    assert post(c,'/auth/login',{'email':'bad','password':'wrong'}).status_code==429
    with pytest.raises(RuntimeError):create_app({'APP_ENV':'production'})
    with pytest.raises(ValueError):create_app({'AUTH_REQUIRED':False})


def test_instructors_cannot_submit_as_students(app):
    teacher=instructor(app);c=app.test_client();sid=enroll(c)
    assert post(teacher,f'/students/{sid}/assessments',{'kind':'diagnostic'}).status_code==403
    assert teacher.get(f'/api/students/{sid}/attempts').status_code==200


def test_duplicate_submission_concurrency_records_once(app):
    c=app.test_client();sid=enroll(c)
    assessment=start(c,sid,'diagnostic')
    repo=app.extensions['repository'];record=repo.get_assessment_session(assessment['session_id'])
    payload=dict(answers={str(q['question_id']):q['answer'] for q in record['questions']},session_id=assessment['session_id'],request_id='concurrent-idempotency')
    def send(_):return LearningService(repo.for_version(1)).submit(sid,payload)['attempt']['attempt_id']
    with ThreadPoolExecutor(max_workers=4) as pool:ids=list(pool.map(send,range(6)))
    assert len(set(ids))==1 and len(repo.get_attempts_for_student(sid))==1


def test_lesson_readings_video_and_duration_survive_publish(app):
    """Resource-backed lessons cross the editor, snapshot and student API boundaries."""
    student=app.test_client();sid=enroll(student)
    original=student.get('/api/topics/1').json['topic']['lesson']
    teacher=instructor(app)
    topic=deepcopy(teacher.get('/api/admin/curriculum').json['topics'][0])
    topic.pop('topic_id')
    topic['lesson']['sources']=[{'title':'Assigned Java reading','url':'https://www.w3schools.com/java/java_classes.asp'}]
    topic['lesson']['video_url']='https://www.youtube.com/watch?v=abcdefghijk'
    topic['lesson']['minutes']=15
    practice=next(b['practice'] for b in topic['lesson']['blocks'] if 'practice' in b)
    practice['hint']='Trace the object on the left of each dot.'
    assert post(teacher,'/admin/topics/1',topic).status_code==200
    saved=teacher.get('/api/admin/curriculum').json['topics'][0]['lesson']
    assert saved==topic['lesson']
    assert post(teacher,'/admin/publish',{}).status_code==200
    fresh=app.test_client();enroll(fresh,email='resource-reader@example.test')
    lesson=fresh.get('/api/topics/1').json['topic']['lesson']
    assert lesson==saved
    # Existing enrollment is an immutable snapshot, including its resource links.
    assert student.get('/api/topics/1').json['topic']['lesson']==original


def test_guided_lessons_do_not_change_assessment_history(app):
    student=app.test_client();sid=enroll(student)
    teacher=instructor(app)
    draft=teacher.get('/api/admin/curriculum').json
    assert len(draft['topics'])==9
    assert len(draft['questions'])==126
    history=f'/api/students/{sid}/attempts'
    for topic in draft['topics']:
        lesson=student.get(f"/api/topics/{topic['topic_id']}").json['topic']['lesson']
        assert lesson['blocks']==topic['lesson']['blocks']
        blocks=lesson['blocks']
        assert blocks[-2]=={'h':'Takeaway'}
        assert any('output' in b for b in blocks)
        assert sum('practice' in b for b in blocks)>=(2 if topic['topic_id']==1 else 1)
        payload={k:v for k,v in topic.items() if k!='topic_id'}
        assert post(teacher,f"/admin/topics/{topic['topic_id']}",payload).status_code==200
    assert student.get(history).json['attempts']==[]
    assert all('answer' not in q for q in start(student,sid,'diagnostic')['questions'])


@pytest.mark.parametrize('update',[
    {'correct':True},{'correct':3},{'hint':''},{'answer':'A'},
    {'choices':[{'text':'Yes','feedback':'Because'}]},
    {'choices':[{'text':'Yes','feedback':'Why'},{'text':' Yes ','feedback':'Different'}]},
    {'choices':[{'text':'Yes','feedback':'Why','answer':'private'},{'text':'No','feedback':'Because'}]},
])
def test_invalid_practice_preserves_draft(app,update):
    teacher=instructor(app)
    before=teacher.get('/api/admin/curriculum').json
    topic=deepcopy(before['topics'][0]);topic.pop('topic_id')
    practice=next(b['practice'] for b in topic['lesson']['blocks'] if 'practice' in b)
    practice.update(update)
    response=post(teacher,'/admin/topics/1',topic)
    assert response.status_code==400 and response.json['error']['code']=='invalid_content'
    assert teacher.get('/api/admin/curriculum').json==before


@pytest.mark.parametrize('updates',[
    {'video_url':'javascript:alert(1)'},{'video_url':'http://example.test/video'},
    {'video_url':'https://[broken'},{'video_url':42},{'video_url':None},
    {'minutes':0},{'minutes':241},{'minutes':True},
    {'sources':[{'title':'Bad source','url':'https://[broken'}]},
])
def test_invalid_lesson_media_is_rejected_without_changing_draft(app,updates):
    teacher=instructor(app)
    before=teacher.get('/api/admin/curriculum').json
    topic=deepcopy(before['topics'][0]);topic.pop('topic_id')
    topic['lesson'].update(updates)
    response=post(teacher,'/admin/topics/1',topic)
    assert response.status_code==400
    assert teacher.get('/api/admin/curriculum').json==before


def test_module_rotation(app):
    c = app.test_client()
    sid = enroll(c, 'traditional')
    submit(app, c, sid, 'diagnostic')
    repo = app.extensions['repository']
    for topic in range(1, 10):
        bank = {q['question_id']: q for q in repo.get_questions(topic)}
        assert len(bank) == 10
        seen = set()
        for _ in range(2):
            quiz = start(c, sid, 'quiz', topic)
            assert len(quiz['questions']) == 5
            answers = {}
            for q in quiz['questions']:
                assert 'answer' not in q and q['question_id'] not in seen
                seen.add(q['question_id'])
                original = bank[q['question_id']]
                correct = original['options'][original['answer']]
                answers[str(q['question_id'])] = next(k for k,v in q['options'].items() if v == correct)
            token = quiz['session_id']
            result = post(c, f'/students/{sid}/topics/{topic}/quiz',
                          dict(answers=answers, session_id=token, request_id=token))
            assert result.json['attempt']['score'] == 100
        assert seen == set(bank)
