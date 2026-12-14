from flask import Blueprint, current_app, jsonify
bp=Blueprint('topics',__name__)
from app.routes.context import service
@bp.get('/topics')
def topics(): return jsonify(service().topics())
@bp.get('/topics/<int:topic_id>')
def topic(topic_id): return jsonify(topic=service().topic(topic_id))
@bp.get('/topics/<int:topic_id>/quiz')
def quiz(topic_id): return jsonify(service().quiz(topic_id))
@bp.get('/diagnostic')
def diagnostic(): return jsonify(service().diagnostic())

@bp.get('/final')
def final(): return jsonify(service().diagnostic(final=True))
