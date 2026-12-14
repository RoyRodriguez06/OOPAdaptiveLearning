"""Development: python run.py. Production WSGI entry point: run:app."""
import os
from app import create_app

repository = None
if os.getenv('MYSQL_HOST'):
    from app.repositories.sql_repository import SQLRepository, migrate
    if os.getenv('RENDER') == 'true' and not os.getenv('MYSQL_SSL_CA'):
        raise RuntimeError('Set MYSQL_SSL_CA to a trusted CA file for hosted MySQL')
    if os.getenv('MYSQL_MIGRATE_ON_START') == '1':
        migrate()
    repository = SQLRepository()

app = create_app(repository=repository)
if os.getenv('DEMO_RELAY_KEY') and repository is None:
    from demo_relay import install
    install(app)

if __name__ == '__main__':
    app.run(host=os.getenv('HOST','127.0.0.1'),port=int(os.getenv('PORT','5000')),debug=False)
