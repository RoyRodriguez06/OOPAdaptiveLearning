FROM python:3.13-slim
WORKDIR /course/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app app
COPY backend/run.py backend/migrate.py ./
COPY js /course/js
COPY html /course/html
COPY css /course/css
COPY favicon.svg /course/
