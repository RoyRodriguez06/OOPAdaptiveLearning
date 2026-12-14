import csv
import io
from flask import Blueprint,current_app,jsonify,request,Response
from app.services.instructor_service import InstructorService
from app.services.learning_service import APIError
bp=Blueprint('instructor',__name__)
def service():return InstructorService(current_app.extensions['repository'])
@bp.get('/admin/curriculum')
def curriculum():return jsonify(service().curriculum())
@bp.post('/admin/topics')
def add_topic():return jsonify(service().save_topic(request.get_json())),201
@bp.post('/admin/topics/<int:topic_id>')
def save_topic(topic_id):return jsonify(service().save_topic(request.get_json(),topic_id))
@bp.post('/admin/questions')
def add_question():return jsonify(service().save_question(request.get_json())),201
@bp.post('/admin/questions/<int:question_id>')
def save_question(question_id):return jsonify(service().save_question(request.get_json(),question_id))
@bp.post('/admin/publish')
def publish():return jsonify(service().publish())
@bp.get('/admin/comparison')
def comparison():return jsonify(service().comparison())
@bp.get('/admin/comparison.csv')
def export():
    data=service().comparison()['students']
    fields=['student_id','learning_mode','curriculum_version','baseline_score','final_score','gain','quiz_attempts',
            'topic_count','completed_topics','mastered_topics','skipped_topics','review_recommendations','active_seconds','elapsed_seconds','finished']
    out=io.StringIO();writer=csv.DictWriter(out,fieldnames=fields,extrasaction='ignore');writer.writeheader();writer.writerows(data)
    return Response(out.getvalue(),mimetype='text/csv',headers={'Content-Disposition':'attachment; filename="learning-comparison.csv"','Cache-Control':'no-store'})
