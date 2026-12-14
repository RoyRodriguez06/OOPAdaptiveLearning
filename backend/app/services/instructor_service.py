"""Instructor drafts, immutable published curricula, and descriptive evaluation."""
from copy import deepcopy
from statistics import mean
from datetime import datetime
from urllib.parse import urlparse
from app.services.learning_service import (LearningService, APIError, validate_curriculum,
                                           LESSON_BLOCK_KEYS, PRACTICE_KEYS, PRACTICE_CHOICE_KEYS)


def average(values):return round(mean(values),2) if values else None

class InstructorService:
    def __init__(self,repo):self.repo=repo

    def curriculum(self):
        draft=self.repo.get_draft()
        return dict(version=self.repo.current_version(),topics=[dict(t,topic_id=i) for i,t in sorted(draft['topics'].items())],
                    questions=[dict(q,topic_id=i) for i,items in draft['questions'].items() for q in items])

    @staticmethod
    def text(value,name,maximum=10000):
        if not isinstance(value,str) or not 1<=len(value.strip())<=maximum:
            raise APIError(400,'invalid_content',f'{name} must contain 1–{maximum} characters')
        return value.strip()

    def validate_practice(self, practice):
        if (not isinstance(practice,dict) or set(practice)-set(PRACTICE_KEYS)
                or set(PRACTICE_KEYS)-{'code'}-set(practice)):
            raise APIError(400,'invalid_content','Practice needs a prompt, choices, correct index, hint and solution')
        for key in ('prompt','hint','solution'):
            self.text(practice[key],f'Practice {key}',3000)
        if 'code' in practice:self.text(practice['code'],'Practice snippet',10000)
        choices=practice['choices'];correct=practice['correct']
        if not isinstance(choices,list) or not 2<=len(choices)<=5 or type(correct) is not int or not 0<=correct<len(choices):
            raise APIError(400,'invalid_content','Practice needs 2–5 choices and a valid zero-based correct index')
        labels=set()
        for choice in choices:
            if not isinstance(choice,dict) or set(choice)!=set(PRACTICE_CHOICE_KEYS):
                raise APIError(400,'invalid_content','Each practice choice needs text and feedback')
            labels.add(self.text(choice['text'],'Practice choice',1000))
            self.text(choice['feedback'],'Practice feedback',2000)
        if len(labels)!=len(choices):raise APIError(400,'invalid_content','Practice choices must be different')

    def save_topic(self,payload,topic_id=None):
        if not isinstance(payload,dict) or set(payload)-{'title','description','prerequisites','order','lesson'}:
            raise APIError(400,'invalid_content','Invalid topic fields')
        title=self.text(payload.get('title'),'Title',100);description=self.text(payload.get('description'),'Description',1000)
        pre=payload.get('prerequisites');order=payload.get('order');lesson=payload.get('lesson')
        if not isinstance(pre,list) or any(type(i) is not int for i in pre) or len(set(pre))!=len(pre):
            raise APIError(400,'invalid_content','Prerequisites must be unique topic IDs')
        if type(order) is not int or not 1<=order<=1000:raise APIError(400,'invalid_content','Order must be 1–1000')
        if not isinstance(lesson,dict) or set(lesson)-{'content','format','outcomes','blocks','sources','minutes','video_url'}:
            raise APIError(400,'invalid_content','Invalid lesson fields')
        outcomes=lesson.get('outcomes')
        if not isinstance(outcomes,list) or not 1<=len(outcomes)<=20:raise APIError(400,'invalid_content','Provide 1–20 learning outcomes')
        outcomes=[self.text(o,'Outcome',200) for o in outcomes]
        if len(set(outcomes))!=len(outcomes):raise APIError(400,'invalid_content','Learning outcomes must be unique')
        content=self.text(lesson.get('content'),'Lesson',20000)
        minutes=lesson.get('minutes',8)
        if type(minutes) is not int or not 1<=minutes<=240:
            raise APIError(400,'invalid_content','Lesson duration must be 1–240 minutes')
        video=lesson.get('video_url','')
        if video:
            video=self.text(video,'Video URL',1000)
            try:video_parts=urlparse(video);valid=video_parts.scheme=='https' and bool(video_parts.hostname)
            except ValueError:valid=False
            if not valid:
                raise APIError(400,'invalid_content','Video links must use HTTPS')
        elif video!='':
            raise APIError(400,'invalid_content','Video URL must be a string')
        blocks=lesson.get('blocks',[])
        if not isinstance(blocks,list) or len(blocks)>100:raise APIError(400,'invalid_content','Invalid lesson sections')
        for block in blocks:
            if not isinstance(block,dict) or not block or set(block)-set(LESSON_BLOCK_KEYS):
                raise APIError(400,'invalid_content','Invalid lesson section')
            if 'practice' in block and set(block)!={'practice'}:
                raise APIError(400,'invalid_content','Practice must be in its own block')
            for k,v in block.items():
                if k=='practice':self.validate_practice(v)
                elif k=='list':
                    if not isinstance(v,list) or len(v)>30:raise APIError(400,'invalid_content','Invalid bullet list')
                    for item in v:self.text(item,'Bullet',1000)
                else:self.text(v,'Section',20000)
        sources=lesson.get('sources',[])
        if not isinstance(sources,list) or len(sources)>10:raise APIError(400,'invalid_content','Invalid sources')
        for source in sources:
            if not isinstance(source,dict) or set(source)!={'title','url'}:raise APIError(400,'invalid_content','Invalid source')
            self.text(source['title'],'Source title',200)
            url_text=self.text(source['url'],'Source URL',1000)
            try:url=urlparse(url_text);valid=url.scheme=='https' and bool(url.hostname)
            except ValueError:valid=False
            if not valid:raise APIError(400,'invalid_content','Sources must use HTTPS')
        with self.repo.transaction():
            draft=self.repo.get_draft()
            if topic_id is None:topic_id=max(draft['topics'],default=0)+1
            elif topic_id not in draft['topics']:raise APIError(404,'topic_not_found','Draft topic not found')
            if topic_id in pre or any(p not in draft['topics'] for p in pre):raise APIError(400,'invalid_content','Unknown or self-referencing prerequisite')
            draft['topics'][topic_id]=dict(title=title,description=description,prerequisites=pre,order=order,
                 lesson=dict(content=content,format='plain_text',outcomes=outcomes,blocks=blocks,sources=sources,
                             minutes=minutes,**({'video_url':video} if video else {})))
            draft['questions'].setdefault(topic_id,[])
            self.repo.save_draft(draft)
            return dict(topic_id=topic_id,message='Draft saved. Publish when the curriculum is ready')

    def save_question(self,payload,question_id=None):
        if not isinstance(payload,dict) or set(payload)-{'topic_id','question','options','answer','assessment','outcome','code'}:
            raise APIError(400,'invalid_content','Invalid question fields')
        topic_id=payload.get('topic_id');kind=payload.get('assessment')
        if type(topic_id) is not int:raise APIError(400,'invalid_content','Select a topic')
        if kind not in ('quiz','diagnostic','final'):raise APIError(400,'invalid_content','Select an assessment')
        prompt=self.text(payload.get('question'),'Question',2000);options=payload.get('options');answer=payload.get('answer')
        if not isinstance(options,dict) or set(options)!=set('ABCD'):raise APIError(400,'invalid_content','Provide options A, B, C and D')
        options={k:self.text(v,'Option',1000) for k,v in options.items()}
        if len(set(options.values()))!=4:raise APIError(400,'invalid_content','Options must be different')
        if not isinstance(answer,str) or answer not in options:raise APIError(400,'invalid_content','Select the correct option')
        code=payload.get('code','')
        if not isinstance(code,str) or len(code)>10000:raise APIError(400,'invalid_content','Invalid code example')
        with self.repo.transaction():
            draft=self.repo.get_draft();topic=draft['topics'].get(topic_id)
            if not topic:raise APIError(404,'topic_not_found','Draft topic not found')
            outcome=payload.get('outcome')
            if outcome not in topic['lesson']['outcomes']:raise APIError(400,'invalid_content','Select one of the topic learning outcomes')
            all_q=[q for qs in draft['questions'].values() for q in qs]
            if question_id is None:question_id=max((q['question_id'] for q in all_q),default=0)+1
            elif not any(q['question_id']==question_id for q in all_q):raise APIError(404,'question_not_found','Draft question not found')
            for i in draft['questions']:draft['questions'][i]=[q for q in draft['questions'][i] if q['question_id']!=question_id]
            q=dict(question_id=question_id,question=prompt,options=options,answer=answer,assessment=kind,outcome=outcome)
            if code:q['code']=code
            draft['questions'].setdefault(topic_id,[]).append(q)
            self.repo.save_draft(draft)
            return dict(question_id=question_id,message='Question saved to draft')

    def publish(self):
        with self.repo.transaction():
            draft=self.repo.get_draft()
            orders=[t.get('order',i) for i,t in draft['topics'].items()]
            if len(set(orders))!=len(orders):raise APIError(400,'invalid_curriculum','Course order values must be unique')
            for i,t in draft['topics'].items():
                qs=draft['questions'].get(i,[])
                for kind,minimum in [('quiz',5),('diagnostic',2),('final',2)]:
                    if sum(q.get('assessment')==kind for q in qs)<minimum:
                        raise APIError(400,'invalid_curriculum',f"{t['title']} needs at least {minimum} {kind} questions")
                if any(q.get('outcome') not in t['lesson'].get('outcomes',[]) for q in qs):
                    raise APIError(400,'invalid_curriculum',f"Update question outcomes for {t['title']}")
            # Validate all invariants before publishing a new immutable version.
            class DraftView:
                def get_topics(self):
                    return [dict(t,topic_id=i) for i,t in sorted(draft['topics'].items(),key=lambda x:x[1]['order'])]
                def get_questions(self,i):return [q for q in draft['questions'][i] if q['assessment']=='quiz']
                def get_question_bank(self):return draft['questions']
            try:validate_curriculum(DraftView())
            except ValueError as error:raise APIError(400,'invalid_curriculum',str(error)) from error
            version=self.repo.publish_draft()
            return dict(version=version,message='Published for new enrollments. Existing students keep their original version')

    def comparison(self,version=None):
        rows=[]
        for student in self.repo.list_students():
            if version is not None and student['curriculum_version']!=version:continue
            service=LearningService(self.repo.for_version(student['curriculum_version']))
            progress=service._progress(student['student_id'])
            attempts=self.repo.get_attempts_for_student(student['student_id'])
            baseline=next((a for a in attempts if a['kind']=='diagnostic'),None)
            final=next((a for a in attempts if a['kind']=='final'),None)
            quizzes=[a for a in attempts if a['kind']=='quiz']
            events=self.repo.get_events(student['student_id'])
            elapsed=(datetime.fromisoformat(final['created_at'])-datetime.fromisoformat(baseline['created_at'])).total_seconds() if baseline and final else None
            rows.append(dict(student_id=student['student_id'],name=student['name'],learning_mode=student['learning_mode'],
                curriculum_version=student['curriculum_version'],baseline_score=baseline['score'] if baseline else None,
                final_score=final['score'] if final else None,gain=round(final['score']-baseline['score'],2) if final and baseline else None,
                quiz_attempts=len(quizzes),topic_count=len(progress),completed_topics=sum(p['completed'] for p in progress),
                mastered_topics=sum(p['state']=='mastered' for p in progress),skipped_topics=sum(p['skipped'] for p in progress),
                review_recommendations=sum(e['kind']=='recommendation' and e['recommendation']['action']=='review' for e in events),
                active_seconds=sum(p['active_seconds'] for p in progress),elapsed_seconds=round(elapsed,1) if elapsed is not None else None,
                finished=final is not None,progress=progress))
        groups=[]
        for v in sorted({s['curriculum_version'] for s in rows}):
            for mode in ('traditional','adaptive'):
                group=[s for s in rows if s['learning_mode']==mode and s['curriculum_version']==v]
                paired=[s for s in group if s['gain'] is not None]
                groups.append(dict(learning_mode=mode,curriculum_version=v,enrolled=len(group),paired=len(paired),
                    finished=sum(s['finished'] for s in group),completion_rate=round(100*sum(s['finished'] for s in group)/len(group),2) if group else None,
                    mean_gain=average([s['gain'] for s in paired]),mean_baseline=average([s['baseline_score'] for s in paired]),
                    mean_final=average([s['final_score'] for s in paired]),mean_quiz_attempts=average([s['quiz_attempts'] for s in group]),
                    mean_active_minutes=average([s['active_seconds']/60 for s in group]),
                    mean_elapsed_minutes=average([s['elapsed_seconds']/60 for s in paired]),
                    mean_mastered=average([s['mastered_topics'] for s in group]),mean_skipped=average([s['skipped_topics'] for s in group])))
        return dict(groups=groups,students=rows,versions=self.repo.list_versions(),
            methodology='Descriptive preview data; groups are self-selected, not randomized. Compare within one curriculum version. The first baseline and first final assessments form each pair. Non-finishers remain in completion denominators. Active time is a visibility/interaction estimate, not evidence of attention. Elapsed time includes breaks. No causal effectiveness claim is supported.')
