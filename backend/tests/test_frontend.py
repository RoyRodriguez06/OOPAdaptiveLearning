from tests.legacy_fixture import create_app, MemoryRepository


def test_team_frontend_assets_and_private_source_boundaries():
    client = create_app({'APP_ENV': 'preview'}).test_client()
    home = client.get('/')
    assert home.status_code == 200
    assert home.data == client.get('/index.html').data
    for page in ('index', 'dashboard', 'diagnostic', 'lesson', 'quiz', 'results', 'progress', 'instructor'):
        response = client.get(f'/{page}.html')
        assert response.status_code == 200
        assert b'js/student-api.js' in response.data
        assert b'js/adaptive.js' not in response.data
        assert b'js/data.js' not in response.data
        script = 'login' if page == 'index' else page
        assert client.get(f'/js/pages/{script}.js').status_code == 200
    for path in ('/js/student-ui.js', '/js/student-api.js', '/js/assessment.js', '/css/styles.css'):
        assert client.get(path).status_code == 200
    for path in ('/admin.html', '/html/admin.html', '/html/index.html', '/js/data.js', '/js/api.js', '/js/pages/admin-questions.js',
                 '/backend/app/data/mock_data.py', '/.git/config', '/static/studio.js'):
        assert client.get(path).status_code == 404
    lesson = client.get('/api/topics/1').json['topic']['lesson']
    assert any(block.get('label') == 'Dog.java' for block in lesson['blocks'])


def test_final_is_scored_and_saved_without_rewriting_mastery():
    client = create_app({'APP_ENV': 'preview'}).test_client()
    student = client.post('/api/students', json={'name': 'Final test'}).json['student']
    root = f"/api/students/{student['student_id']}"
    correct = {'101': 'A', '102': 'B', '201': 'A', '202': 'B', '301': 'A', '302': 'A'}
    wrong = dict.fromkeys(correct, 'D')
    assert client.get(f'{root}/dashboard').json['final_unlocked'] is False
    assert client.post(f'{root}/final', json={'answers': correct}).status_code == 403
    assert client.post(f'{root}/diagnostic', json={'answers': wrong}).status_code == 200
    assert client.post(f'{root}/final', json={'answers': correct}).json['error']['code'] == 'final_locked'
    assert client.post(f'{root}/diagnostic', json={'answers': correct}).json['error']['code'] == 'diagnostic_already_completed'
    for topic_id in (1, 2, 3):
        topic_answers = {key: answer for key, answer in correct.items() if int(key) // 100 == topic_id}
        assert client.post(f'{root}/topics/{topic_id}/quiz', json={'answers': topic_answers}).status_code == 200
    dashboard = client.get(f'{root}/dashboard')
    assert dashboard.json['final_unlocked'] is True
    assert dashboard.headers['Cache-Control'] == 'no-store'
    progress = dashboard.json['progress']
    result = client.post(f'{root}/final', json={'answers': wrong})
    assert result.status_code == 200
    assert result.json['progress'] == progress
    attempt = result.json['attempt']
    assert (attempt['kind'], attempt['score'], attempt['topic_id']) == ('final', 0, None)
    assert all(result['passed'] is False and result['state'] == 'mastered' for result in attempt['topic_results'])
    history = client.get(f'{root}/attempts')
    assert [item['kind'] for item in history.json['attempts']] == ['diagnostic', 'quiz', 'quiz', 'quiz', 'final']
    assert history.json['attempts'][-1] == attempt
    assert b'"answer"' not in history.data and b'"answers"' not in history.data


def test_public_projection_excludes_repository_only_fields():
    repo = MemoryRepository()
    repo.topics[1]['lesson']['answer'] = 'repository-only'
    repo.topics[1]['lesson']['blocks'][0]['answers'] = 'repository-only'
    client = create_app(repository=repo).test_client()
    created = client.post('/api/students', json={'name': 'Projection test'}).json['student']
    student_id = created['student_id']
    repo.students[student_id]['private_note'] = 'repository-only'
    base = f'/api/students/{student_id}'
    answers = {'101': 'A', '102': 'B', '201': 'A', '202': 'B', '301': 'A', '302': 'A'}
    assert client.post(f'{base}/diagnostic', json={'answers': answers}).status_code == 200
    repo.attempts[0]['answers'] = 'repository-only'
    repo.attempts[0]['topic_results'][0]['answer'] = 'repository-only'
    for url in ('/api/topics', '/api/topics/1', f'{base}/dashboard', f'{base}/attempts'):
        response = client.get(url)
        assert response.status_code == 200
        assert b'repository-only' not in response.data
