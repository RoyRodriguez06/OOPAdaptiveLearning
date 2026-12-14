"""Development: python run.py. Production WSGI entry point: run:app."""
import os
from app import create_app

repository = None
if os.getenv('MYSQL_HOST'):
    from app.repositories.sql_repository import SQLRepository
    repository = SQLRepository()

app = create_app(repository=repository)
if __name__ == '__main__':
    app.run(host=os.getenv('HOST','127.0.0.1'),port=int(os.getenv('PORT','5000')),debug=False)
