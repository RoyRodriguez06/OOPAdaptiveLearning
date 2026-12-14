# OOP Adaptive Learning

An integrated Java OOP learning website for NYIT Senior Project II. The team frontend and Flask backend implement traditional and adaptive paths, competency assessments, instructor content management, and descriptive comparison reporting.

## Run locally

You’ll need Git, Python 3.11 or newer, and access to this repo.

```sh
git clone https://github.com/RoyRodriguez06/OOPAdaptiveLearning.git
cd OOPAdaptiveLearning
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python backend/preview.py
```

If you already cloned the repo, open its folder and start at the `python3` command.

Open [localhost:5050](http://127.0.0.1:5050/) in your browser. Press `Ctrl+C` in Terminal to stop the server.

If port 5050 is busy, start the site with `PORT=5074 .venv/bin/python backend/preview.py` and open [localhost:5074](http://127.0.0.1:5074/).

Create a test account to try the student side. For the instructor side, choose **Instructor access**, then **First-time instructor setup**, and use the private code printed in Terminal. Restarting the preview clears local accounts and progress.
