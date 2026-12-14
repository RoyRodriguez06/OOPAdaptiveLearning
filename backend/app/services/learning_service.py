"""Assessment orchestration and learning policies; independent of HTTP and SQL."""
from datetime import datetime, timezone
from hashlib import sha256
import json
import secrets
from app.repositories.base import Repository
from app.models.clock import utc_now


class APIError(Exception):
    def __init__(self,status,code,message,details=None):
        self.status,self.code,self.message,self.details=status,code,message,details


LESSON_BLOCK_KEYS = ('h','p','list','code','label','tip','output','practice')
PRACTICE_KEYS = ('prompt','code','choices','correct','hint','solution')
PRACTICE_CHOICE_KEYS = ('text','feedback')


class LearningService:
    def __init__(self,repository:Repository,threshold=80):
        self.repo,self.threshold=repository,threshold
        self._validate_curriculum()

    def for_student(self,student_id):
        student=self.student(student_id)
        return LearningService(self.repo.for_version(student.get('curriculum_version',1)),self.threshold)

    def _validate_curriculum(self):
        validate_curriculum(self.repo)

    def student(self,student_id):
        student=self.repo.get_student(student_id)
        if student is None:raise APIError(404,'student_not_found','Student not found')
        return student

    def topic(self,topic_id):
        topic=self.repo.get_topic(topic_id)
        if topic is None:raise APIError(404,'topic_not_found','Topic not found')
        lesson=topic['lesson']
        public={k:lesson[k] for k in ('content','format','outcomes','video_url','sources','minutes') if k in lesson}
        if 'blocks' in lesson:
            public['blocks']=[]
            for block in lesson['blocks']:
                item={k:block[k] for k in LESSON_BLOCK_KEYS if k in block and k!='practice'}
                if 'practice' in block:
                    practice=block['practice']
                    item['practice']={k:practice[k] for k in PRACTICE_KEYS if k in practice and k!='choices'}
                    item['practice']['choices']=[{k:choice[k] for k in PRACTICE_CHOICE_KEYS}
                                                 for choice in practice['choices']]
                public['blocks'].append(item)
        return dict({k:topic[k] for k in ('topic_id','title','description','prerequisites')},lesson=public,
                    order=topic.get('order',topic_id))

    def topics(self):
        return dict(curriculum_version=self.repo.version,topics=[self.topic(t['topic_id']) for t in self.repo.get_topics()])

    @staticmethod
    def public_question(q):
        return {k:q[k] for k in ('question_id','question','options','topic_id','code','outcome') if k in q}

    def quiz(self,topic_id):
        topic=self.topic(topic_id)
        return dict(topic_id=topic_id,topic_title=topic['title'],questions=[self.public_question(q) for q in self.repo.get_questions(topic_id)])

    def diagnostic(self,final=False):
        questions=self.repo.get_assessment_questions('final') if final else self.repo.get_diagnostic_questions()
        return dict(curriculum_version=self.repo.version,questions=[self.public_question(q) for q in questions])

    def create_student(self,payload):
        if not isinstance(payload,dict) or set(payload) != {'name'}:
            raise APIError(400,'invalid_request','Provide only a name field')
        name=payload['name']
        if not isinstance(name,str) or not 1<=len(name.strip())<=100:
            raise APIError(400,'invalid_name','Name must contain 1–100 characters')
        return {'student':self.public_student(self.repo.create_student(name.strip()))}

    @staticmethod
    def public_student(student):
        return {k:student[k] for k in ('student_id','name','created_at','diagnostic_completed','learning_mode','curriculum_version') if k in student}

    @staticmethod
    def public_attempt(attempt):
        result={k:attempt[k] for k in ('attempt_id','student_id','kind','topic_id','correct_count','question_count',
                'score','created_at','curriculum_version','learning_mode') if k in attempt}
        result['topic_results']=[{k:t[k] for k in ('topic_id','state','passed','correct_count','question_count','score') if k in t} for t in attempt['topic_results']]
        result['feedback']=[dict(topic_id=f['topic_id'],review_outcomes=f['review_outcomes']) for f in attempt.get('feedback',[])]
        return result

    def _progress(self,student_id):
        records=self.repo.get_progress(student_id)
        traditional=self.student(student_id).get('learning_mode')=='traditional'
        mastered={p.topic_id for p in records if p.state=='mastered'}
        preceding_done=True
        result=[]
        for p in records:
            unlocked=preceding_done if traditional else all(i in mastered for i in self.topic(p.topic_id)['prerequisites'])
            result.append(dict(p.to_dict(),unlocked=unlocked))
            preceding_done=preceding_done and p.completed
        return result

    def _recommendation(self,student_id,progress):
        student=self.student(student_id)
        if not student['diagnostic_completed']:
            return dict(action='take_diagnostic',topic_id=None,reason='Complete the baseline assessment first')
        if student.get('learning_mode')=='traditional':
            candidates=[p for p in progress if p['unlocked'] and not p['completed']]
            if candidates:
                return dict(action='start_topic',topic_id=candidates[0]['topic_id'],reason='Continue the fixed course sequence; every lesson is included')
        else:
            candidates=[p for p in progress if p['unlocked'] and p['state']!='mastered']
            candidates.sort(key=lambda p:(p['state']!='in_progress',self.topic(p['topic_id'])['order']))
            if candidates:
                p=candidates[0]
                return dict(action='review' if p['state']=='in_progress' else 'start_topic',topic_id=p['topic_id'],
                            reason='Review and retry' if p['state']=='in_progress' else 'Prerequisites are mastered')
        return dict(action='completed',topic_id=None,reason='All required topics are completed' if student.get('learning_mode')=='traditional' else 'All topics are mastered')

    def _final_unlocked(self,student,progress):
        field='completed' if student.get('learning_mode')=='traditional' else 'state'
        return student['diagnostic_completed'] and all(p[field] is True if field=='completed' else p[field]=='mastered' for p in progress)

    def dashboard(self,student_id):
        with self.repo.transaction(student_id):
            student=self.student(student_id);progress=self._progress(student_id)
            rec=self._recommendation(student_id,progress)
            events=self.repo.get_events(student_id)
            previous=next((e for e in reversed(events) if e['kind']=='recommendation'),None)
            if previous is None or previous.get('recommendation') != rec:
                self.repo.add_event(student_id,'recommendation',rec['topic_id'],recommendation=rec)
            return dict(student=self.public_student(student),mastery_threshold=self.threshold,progress=progress,
                        recommendation=rec,final_unlocked=self._final_unlocked(student,progress))

    def progress(self,student_id):
        d=self.dashboard(student_id)
        return {k:d[k] for k in ('mastery_threshold','progress','recommendation')}

    def attempts(self,student_id):
        with self.repo.transaction(student_id):
            self.student(student_id)
            return {'attempts':[self.public_attempt(a) for a in self.repo.get_attempts_for_student(student_id)]}

    @staticmethod
    def validate_answers(payload,questions):
        if not isinstance(payload,dict) or not set(payload)<= {'answers','session_id','request_id'} or not isinstance(payload.get('answers'),dict):
            raise APIError(400,'invalid_request','Provide an answers object and assessment session')
        answers=payload['answers'];expected={str(q['question_id']) for q in questions}
        if set(answers)!=expected:
            raise APIError(400,'invalid_answers','Submit exactly one answer for every assessment question',
                           dict(missing=sorted(expected-set(answers)),unknown=sorted(set(answers)-expected)))
        for q in questions:
            answer=answers[str(q['question_id'])]
            if not isinstance(answer,str) or answer not in q['options']:
                raise APIError(400,'invalid_option','Answers must be valid option labels')
        return answers

    @staticmethod
    def score(questions,answers):
        correct=sum(answers[str(q['question_id'])]==q['answer'] for q in questions)
        return dict(correct_count=correct,question_count=len(questions),score=round(100*correct/len(questions),2))

    def _passed(self,result):return result['correct_count']*100 >= self.threshold*result['question_count']

    def _eligible(self,student_id,topic_id=None,final=False):
        student=self.student(student_id)
        if topic_id is not None:
            topic=self.topic(topic_id)
            if not student['diagnostic_completed']:raise APIError(403,'diagnostic_required','Complete the baseline assessment before topic quizzes')
            p=next(p for p in self._progress(student_id) if p['topic_id']==topic_id)
            if not p['unlocked']:
                raise APIError(403,'prerequisites_not_met','Complete the required earlier topics first',
                               {'missing_topic_ids':topic['prerequisites']})
        elif final and not self._final_unlocked(student,self._progress(student_id)):
            raise APIError(403,'final_locked','Complete your learning path before taking the final assessment')
        elif not final and student['diagnostic_completed']:
            raise APIError(409,'diagnostic_already_completed',
                           'Your baseline assessment is already recorded. Use module quizzes to demonstrate mastery.')

    def _module_quiz(self, student_id, topic_id):
        bank = self.repo.get_questions(topic_id)
        if len(bank) <= 5:
            return bank
        # Use the least recently seen questions first. Refreshing a page
        # doesn't count as completing an attempt.
        last_seen = {}
        for number, attempt in enumerate(self.repo.get_attempts_for_student(student_id)):
            if attempt['kind'] == 'quiz' and attempt['topic_id'] == topic_id:
                for qid in attempt.get('question_ids', []):
                    last_seen[qid] = number
        rng = secrets.SystemRandom()
        rng.shuffle(bank)
        bank.sort(key=lambda q: last_seen.get(q['question_id'], -1))
        chosen = bank[:5]
        rng.shuffle(chosen)
        for q in chosen:
            keys = list(q['options'])
            rng.shuffle(keys)
            labels = dict(zip(keys, 'ABCD'))
            q['options'] = {labels[k]: q['options'][k] for k in keys}
            q['answer'] = labels[q['answer']]
        return chosen

    def begin_assessment(self,student_id,payload):
        if not isinstance(payload,dict) or set(payload)-{'kind','topic_id'} or payload.get('kind') not in ('diagnostic','quiz','final'):
            raise APIError(400,'invalid_request','Choose diagnostic, quiz, or final')
        kind=payload['kind'];topic_id=payload.get('topic_id')
        if kind=='quiz' and (type(topic_id) is not int or topic_id<1):raise APIError(400,'invalid_topic','Choose a valid topic')
        if kind!='quiz' and topic_id is not None:raise APIError(400,'invalid_request','Only quizzes have a topic ID')
        with self.repo.transaction(student_id):
            self._eligible(student_id,topic_id,kind=='final')
            questions=self._module_quiz(student_id,topic_id) if kind=='quiz' else self.repo.get_assessment_questions(kind)
            token=secrets.token_urlsafe(24)
            self.repo.save_assessment_session(token,dict(student_id=student_id,kind=kind,topic_id=topic_id,
                        created_at=utc_now(),questions=questions,submitted=False))
            self.repo.add_event(student_id,'assessment_started',topic_id,assessment_kind=kind)
            return dict(session_id=token,questions=[self.public_question(q) for q in questions],expires_in_seconds=7200)

    def submit(self,student_id,payload,topic_id=None,*,final=False):
        with self.repo.transaction(student_id):
            student=self.student(student_id)
            if not isinstance(payload,dict):raise APIError(400,'invalid_request','Provide an answers object')
            kind='final' if final else 'diagnostic' if topic_id is None else 'quiz'
            request_id=payload.get('request_id')
            if request_id is not None and (not isinstance(request_id,str) or not 8<=len(request_id)<=100):
                raise APIError(400,'invalid_request','Invalid submission request ID')
            fingerprint=sha256(json.dumps(dict(payload=payload,kind=kind,topic_id=topic_id),sort_keys=True).encode()).hexdigest()
            if request_id:
                receipt=self.repo.get_receipt(student_id,request_id)
                if receipt:
                    if receipt['fingerprint']!=fingerprint:raise APIError(409,'request_conflict','This request ID was used for different answers')
                    return receipt['result']
            self._eligible(student_id,topic_id,final)
            questions=self.repo.get_questions(topic_id) if topic_id is not None else self.repo.get_assessment_questions(kind)
            token=payload.get('session_id');session_record=None
            if token is not None:
                if not isinstance(token,str):raise APIError(400,'invalid_session','Invalid assessment session')
                session_record=self.repo.get_assessment_session(token)
                if not session_record or any(session_record[k]!=v for k,v in dict(student_id=student_id,kind=kind,topic_id=topic_id).items()):
                    raise APIError(403,'invalid_session','Assessment session does not belong to this assessment')
                if session_record['submitted']:raise APIError(409,'already_submitted','This assessment has already been submitted; check history')
                if (datetime.now(timezone.utc)-datetime.fromisoformat(session_record['created_at'])).total_seconds()>7200:
                    raise APIError(409,'session_expired','Assessment expired. Start a new attempt')
                questions=session_record['questions']
            answers=self.validate_answers(payload,questions)
            result=self.score(questions,answers);topic_results=[];feedback=[]
            for i in sorted({q['topic_id'] for q in questions} if topic_id is None else {topic_id}):
                subset=[q for q in questions if q.get('topic_id',topic_id)==i]
                scored=self.score(subset,answers)
                p=next(p for p in self.repo.get_progress(student_id) if p.topic_id==i)
                if not final and (kind=='quiz' or student.get('learning_mode')!='traditional'):
                    p.latest_score=scored['score'];p.best_score=max(p.best_score or 0,scored['score'])
                    if self._passed(scored):p.state='mastered'
                    elif p.state!='mastered':p.state='in_progress'
                    if kind=='quiz' or p.state=='mastered':
                        if not p.completed_at:p.completed_at=utc_now()
                        p.completed=True
                    if kind=='diagnostic' and self._passed(scored):p.skipped=True
                    self.repo.update_progress(student_id,p)
                missed=list(dict.fromkeys(q.get('outcome','Review the lesson examples') for q in subset if answers[str(q['question_id'])]!=q['answer']))
                if missed:feedback.append(dict(topic_id=i,review_outcomes=missed))
                topic_results.append(dict(topic_id=i,state=p.state,passed=self._passed(scored),**scored))
            if kind=='diagnostic':self.repo.mark_diagnostic_completed(student_id)
            attempt=self.repo.add_attempt(student_id,dict(kind=kind,topic_id=topic_id,**result,topic_results=topic_results,
                feedback=feedback,question_ids=[q['question_id'] for q in questions],curriculum_version=student.get('curriculum_version',1),learning_mode=student.get('learning_mode','adaptive')))
            self.repo.add_event(student_id,'assessment_submitted',topic_id,attempt_id=attempt['attempt_id'])
            if session_record:
                session_record['submitted']=True
                self.repo.save_assessment_session(token,session_record)
            response=dict(attempt=self.public_attempt(attempt),**self.progress(student_id))
            if request_id:self.repo.save_receipt(student_id,request_id,dict(fingerprint=fingerprint,result=response))
            return response

    def activity(self,student_id,topic_id):
        with self.repo.transaction(student_id):
            self.topic(topic_id)
            self._eligible(student_id,topic_id)
            p=next(p for p in self.repo.get_progress(student_id) if p.topic_id==topic_id)
            events=self.repo.get_events(student_id)
            now=datetime.now(timezone.utc)
            last=next((e for e in reversed(events) if e['kind']=='activity'),None)
            credit=0
            if last and last['topic_id']==topic_id:
                gap=(now-datetime.fromisoformat(last['created_at'])).total_seconds()
                if gap<5:return dict(active_seconds=p.active_seconds)
                if gap<=35:credit=int(gap)
            p.active_seconds+=credit
            if not p.started_at:p.started_at=utc_now()
            self.repo.update_progress(student_id,p)
            self.repo.add_event(student_id,'activity',topic_id,credited_seconds=credit)
            return dict(active_seconds=p.active_seconds)


def validate_curriculum(repo):
    topics={t['topic_id']:t for t in repo.get_topics()}
    if not topics: raise ValueError('At least one topic is required')
    visited,visiting,ids=set(),set(),set()
    def visit(i):
        if i in visiting: raise ValueError('Curriculum contains a prerequisite cycle')
        if i in visited:return
        if i not in topics:raise ValueError('Unknown prerequisite topic')
        visiting.add(i)
        for p in topics[i]['prerequisites']:visit(p)
        visiting.remove(i);visited.add(i)
    for i in topics:
        visit(i)
        questions=repo.get_questions(i)
        if not questions:raise ValueError('Each topic needs quiz questions')
        for q in repo.get_question_bank().get(i,[]):
            if q['question_id'] in ids or q['answer'] not in q['options']:
                raise ValueError('Invalid or duplicate question')
            ids.add(q['question_id'])
    order=[t['topic_id'] for t in repo.get_topics()]
    for i,t in topics.items():
        if any(order.index(p)>=order.index(i) for p in t['prerequisites']):
            raise ValueError('Prerequisites must appear before dependent topics in course order')
