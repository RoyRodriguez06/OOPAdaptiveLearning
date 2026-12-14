"""One baseline per enrollment, with safe retries and direct eligible topic quizzes."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import pytest
from app.services.learning_service import APIError, LearningService
from tests.test_platform import app, post, enroll, start, submit


def payload_for(app, assessment, request_id, correct=True):
    questions=app.extensions['repository'].get_assessment_session(assessment['session_id'])['questions']
    answers={str(q['question_id']):q['answer'] if correct else next(k for k in q['options'] if k!=q['answer']) for q in questions}
    return dict(answers=answers,session_id=assessment['session_id'],request_id=request_id)


@pytest.mark.parametrize('mode',['adaptive','traditional'])
def test_baseline_blocks_retake_and_stale_tabs_but_replays_receipts(app,mode):
    client=app.test_client();sid=enroll(client,mode)
    first=start(client,sid,'diagnostic');second=start(client,sid,'diagnostic')
    original_payload=payload_for(app,first,'first-baseline-request',correct=False)
    result=post(client,f'/students/{sid}/diagnostic',original_payload)
    assert result.status_code==200
    before=deepcopy(client.get(f'/api/students/{sid}/dashboard').json)
    history=client.get(f'/api/students/{sid}/attempts').json
    blocked_start=post(client,f'/students/{sid}/assessments',{'kind':'diagnostic'})
    assert blocked_start.status_code==409
    assert blocked_start.json['error']['code']=='diagnostic_already_completed'
    blocked_submit=post(client,f'/students/{sid}/diagnostic',payload_for(app,second,'stale-tab-request'))
    assert blocked_submit.status_code==409
    assert blocked_submit.json['error']['code']=='diagnostic_already_completed'
    assert client.get(f'/api/students/{sid}/attempts').json==history
    assert client.get(f'/api/students/{sid}/dashboard').json==before
    replay=post(client,f'/students/{sid}/diagnostic',original_payload)
    assert replay.status_code==200 and replay.json==result.json
    assert app.extensions['repository'].get_assessment_session(second['session_id'])['submitted'] is False


def test_two_different_baseline_sessions_cannot_both_commit(app):
    client=app.test_client();sid=enroll(client)
    repo=app.extensions['repository']
    assessments=[start(client,sid,'diagnostic') for _ in range(2)]
    payloads=[payload_for(app,a,f'concurrent-baseline-{n}') for n,a in enumerate(assessments)]
    def send(payload):
        try:
            LearningService(repo.for_version(1)).submit(sid,payload)
            return 'saved'
        except APIError as error:
            return error.code
    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes=list(pool.map(send,payloads))
    assert sorted(outcomes)==['diagnostic_already_completed','saved']
    assert len(repo.get_attempts_for_student(sid))==1
    assert sum(repo.get_assessment_session(a['session_id'])['submitted'] for a in assessments)==1


def test_unsubmitted_baseline_can_restart_without_spending_the_attempt(app):
    client=app.test_client();sid=enroll(client)
    first=start(client,sid,'diagnostic');second=start(client,sid,'diagnostic')
    assert first['session_id']!=second['session_id']
    assert not client.get(f'/api/students/{sid}/dashboard').json['student']['diagnostic_completed']
    assert client.get(f'/api/students/{sid}/attempts').json=={'attempts':[]}
    assert post(client,f'/students/{sid}/diagnostic',payload_for(app,second,'completed-second-session')).status_code==200


def test_quiz_first_masters_eligible_module_without_lesson_activity(app):
    client=app.test_client();sid=enroll(client)
    submit(app,client,sid,'diagnostic',correct=False)
    assert not any(e['kind']=='activity' for e in app.extensions['repository'].get_events(sid))
    assert post(client,f'/students/{sid}/assessments',{'kind':'quiz','topic_id':2}).status_code==403
    result,_,_=submit(app,client,sid,'quiz',1,score_correct=4)
    assert result.status_code==200
    assert result.json['attempt']['score']==80
    assert result.json['progress'][0]['state']=='mastered'
    assert result.json['progress'][1]['unlocked']
    assert start(client,sid,'quiz',2)['questions']
    assert not any(e['kind']=='activity' for e in app.extensions['repository'].get_events(sid))
