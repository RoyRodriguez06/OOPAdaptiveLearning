from app import create_app as actual_create_app
from app.repositories.memory_repository import MemoryRepository as ActualMemory
from app.data.starter_data import TOPICS,QUESTIONS

def MemoryRepository(topics=None,questions=None):
    return ActualMemory(TOPICS if topics is None else topics,QUESTIONS if questions is None else questions)

def create_app(config=None,repository=None):
    settings={'TESTING':True,'AUTH_REQUIRED':False,'MAX_CONTENT_LENGTH':64*1024}
    settings.update(config or {})
    return actual_create_app(settings,repository if repository is not None else MemoryRepository())
