# OOP Adaptive Learning

An integrated Java OOP learning website for NYIT Senior Project II. The team frontend and Flask backend implement traditional and adaptive paths, competency assessments, instructor content management, and descriptive comparison reporting.

## Website
[learn.selinaki.com](https://learn.selinaki.com)

## Local Flask and MySQL

With Docker Desktop running, use the project root:

```sh
python3 setup-local.py
docker compose --env-file .env.mysql up -d --build web
```

Open http://127.0.0.1:5059. The first instructor uses INSTRUCTOR_SETUP_CODE from the private .env.mysql file. Students register normally. Keep that file private and retain it with the database volume. The setup command leaves an existing file intact.

Stop with `docker compose --env-file .env.mysql stop`. Restart with the same up command. The learning-data volume holds accounts, password hashes, edits and progress. Deleting that volume erases those records. Previous in-memory accounts do not transfer.

Run the backend suite in a separate disposable database:

```sh
docker compose --env-file .env.mysql -f compose.yaml -f compose.test.yaml run --rm --build checks
docker compose --env-file .env.mysql -f compose.yaml -f compose.test.yaml stop testdb
```

See [database details](backend/docs/DATABASE.md) for the schema and deployment settings.
