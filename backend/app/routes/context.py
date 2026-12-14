from flask import current_app,g,request

def service():
    root=current_app.extensions['learning_service']
    student_id=(request.view_args or {}).get('student_id')
    if student_id is None and g.account and g.account['role']=='student':student_id=g.account['student_id']
    if student_id is not None:return root.for_student(student_id)
    return root.__class__(root.repo.for_version(root.repo.current_version()),root.threshold)
