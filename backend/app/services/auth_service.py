"""Session identities backed by the repository, never by a browser profile ID."""
import re
import secrets
from werkzeug.security import generate_password_hash, check_password_hash
from app.services.learning_service import APIError

class AuthService:
    def __init__(self,repository,setup_code=''):
        self.repo,self.setup_code=repository,setup_code

    @staticmethod
    def public(account):
        return {k:account[k] for k in ('account_id','name','email','role','student_id')}

    def register(self,payload,instructor=False):
        allowed={'name','email','password','setup_code'} if instructor else {'name','email','password','learning_mode'}
        if not isinstance(payload,dict) or set(payload)-allowed:
            raise APIError(400,'invalid_request','Provide the registration fields only')
        name,email,password=(payload.get(k) for k in ('name','email','password'))
        if not isinstance(name,str) or not 1<=len(name.strip())<=100:
            raise APIError(400,'invalid_name','Name must contain 1–100 characters')
        if not isinstance(email,str) or len(email)>254 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email):
            raise APIError(400,'invalid_email','Enter a valid email address')
        if not isinstance(password,str) or not 10<=len(password)<=128:
            raise APIError(400,'invalid_password','Use a password of 10–128 characters')
        mode=payload.get('learning_mode','adaptive')
        if mode not in ('adaptive','traditional'):
            raise APIError(400,'invalid_mode','Choose adaptive or traditional')
        email=email.strip().lower()
        with self.repo.transaction():
            if instructor:
                code=payload.get('setup_code','')
                if not self.setup_code or not isinstance(code,str) or not secrets.compare_digest(code,self.setup_code):
                    raise APIError(403,'setup_denied','Instructor setup code is incorrect or not configured')
                if self.repo.has_instructor():raise APIError(409,'setup_complete','An instructor already exists; sign in instead')
            if self.repo.get_account(email):raise APIError(409,'account_exists','An account with that email already exists')
            student=None if instructor else self.repo.create_student(name.strip(),mode)
            account=self.repo.create_account(email,generate_password_hash(password),name.strip(),
                       'instructor' if instructor else 'student',None if instructor else student['student_id'])
            return account

    def login(self,payload):
        if not isinstance(payload,dict) or set(payload)!={'email','password'} or not all(isinstance(payload[k],str) for k in payload):
            raise APIError(400,'invalid_request','Provide email and password')
        if len(payload['password'])>128:raise APIError(400,'invalid_request','Invalid sign-in fields')
        account=self.repo.get_account(payload['email'].strip().lower())
        # One fixed valid hash avoids a fast path exposing unknown email addresses.
        hashed=account['password_hash'] if account else self.dummy_hash
        valid=check_password_hash(hashed,payload['password'])
        if not account or not valid:raise APIError(401,'invalid_credentials','Email or password is incorrect')
        return account

    @property
    def dummy_hash(self):
        if not hasattr(self,'_dummy_hash'):self._dummy_hash=generate_password_hash(secrets.token_urlsafe(24))
        return self._dummy_hash
