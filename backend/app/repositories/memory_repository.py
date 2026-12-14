"""Temporary shared-process storage. SQL adapters must implement the same contract."""
from contextlib import contextmanager
from copy import copy, deepcopy
from threading import RLock
import secrets
from app.data.mock_data import TOPICS, QUESTIONS
from app.models.domain import Progress

from app.models.clock import utc_now

class MemoryRepository:
    persistent = False

    def __init__(self, topics=None, questions=None):
        self.version = 1
        self.versions = {1: dict(topics=deepcopy(TOPICS if topics is None else topics),
                                 questions=deepcopy(QUESTIONS if questions is None else questions))}
        self.draft = deepcopy(self.versions[1])
        self.students, self.progress, self.attempts = {}, {}, []
        self.accounts, self.events, self.assessments, self.receipts = {}, [], {}, {}
        self.lock = RLock()

    @property
    def topics(self): return self.versions[self.version]['topics']
    @property
    def questions(self): return self.versions[self.version]['questions']

    def current_version(self): return max(self.versions)
    def list_versions(self): return sorted(self.versions)

    def for_version(self, version):
        scoped = copy(self)
        scoped.version = version
        return scoped

    @contextmanager
    def transaction(self, student_id=None):
        with self.lock:
            names = ('students','progress','attempts','accounts','events','assessments','receipts','versions','draft')
            snapshot = {n:deepcopy(getattr(self,n)) for n in names}
            try:
                yield
            except Exception:
                # Mutate shared containers in place, keeping version-scoped views valid.
                for n,value in snapshot.items():
                    target=getattr(self,n)
                    target.clear()
                    target.update(value) if isinstance(target,dict) else target.extend(value)
                raise

    def get_topics(self):
        return [dict(deepcopy(t),topic_id=i) for i,t in sorted(self.topics.items(),key=lambda x:(x[1].get('order',x[0]),x[0]))]

    def get_topic(self, topic_id):
        t=self.topics.get(topic_id)
        return dict(deepcopy(t),topic_id=topic_id) if t else None

    def get_questions(self, topic_id, kind='quiz'):
        return [deepcopy(q) for q in self.questions.get(topic_id,[]) if q.get('assessment','quiz')==kind]

    def get_question_bank(self): return deepcopy(self.questions)

    def get_diagnostic_questions(self):
        return self.get_assessment_questions('diagnostic')

    def get_assessment_questions(self,kind):
        all_questions=[dict(deepcopy(q),topic_id=t['topic_id']) for t in self.get_topics()
                       for q in self.questions.get(t['topic_id'],[])]
        selected=[q for q in all_questions if q.get('assessment')==kind]
        # Legacy fixtures use one shared set; published full curricula require all sets.
        return selected or [q for q in all_questions if 'assessment' not in q]

    def create_student(self,name,learning_mode='adaptive'):
        with self.transaction():
            student_id=max(self.students,default=0)+1
            record=dict(student_id=student_id,name=name,learning_mode=learning_mode,
                        curriculum_version=self.current_version(),created_at=utc_now(),diagnostic_completed=False)
            self.students[student_id]=record
            self.progress[student_id]={}
            return deepcopy(record)

    def get_student(self,student_id): return deepcopy(self.students.get(student_id))
    def list_students(self): return deepcopy(list(self.students.values()))
    def mark_diagnostic_completed(self,student_id): self.students[student_id]['diagnostic_completed']=True
    def get_progress(self,student_id):
        return [deepcopy(self.progress[student_id].get(t['topic_id'],Progress(t['topic_id']))) for t in self.get_topics()]
    def update_progress(self,student_id,progress): self.progress[student_id][progress.topic_id]=deepcopy(progress)
    def add_attempt(self,student_id,attempt):
        record=dict(deepcopy(attempt),attempt_id=len(self.attempts)+1,student_id=student_id,created_at=utc_now())
        self.attempts.append(record)
        return deepcopy(record)
    def get_attempts_for_student(self,student_id): return deepcopy([a for a in self.attempts if a['student_id']==student_id])
    def add_event(self,student_id,kind,topic_id=None,**details):
        self.events.append(dict(event_id=len(self.events)+1,student_id=student_id,kind=kind,
                               topic_id=topic_id,created_at=utc_now(),**deepcopy(details)))
    def get_events(self,student_id): return deepcopy([e for e in self.events if e['student_id']==student_id])
    def get_account(self,email): return deepcopy(self.accounts.get(email))
    def get_account_by_id(self,account_id):
        return next((deepcopy(a) for a in self.accounts.values() if a['account_id']==account_id),None)
    def create_account(self,email,password_hash,name,role,student_id=None):
        if email in self.accounts: raise ValueError('duplicate_account')
        record=dict(account_id=max((a['account_id'] for a in self.accounts.values()),default=0)+1,
                    email=email,password_hash=password_hash,name=name,role=role,student_id=student_id,
                    session_marker=secrets.token_urlsafe(24))
        self.accounts[email]=record
        return deepcopy(record)
    def has_instructor(self): return any(a['role']=='instructor' for a in self.accounts.values())
    def get_draft(self): return deepcopy(self.draft)
    def save_draft(self,draft):
        self.draft.clear();self.draft.update(deepcopy(draft))
    def publish_draft(self):
        version=self.current_version()+1
        self.versions[version]=deepcopy(self.draft)
        return version
    def get_assessment_session(self,token): return deepcopy(self.assessments.get(token))
    def save_assessment_session(self,token,record): self.assessments[token]=deepcopy(record)
    def get_receipt(self,student_id,key): return deepcopy(self.receipts.get((student_id,key)))
    def save_receipt(self,student_id,key,record): self.receipts[(student_id,key)]=deepcopy(record)
