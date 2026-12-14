# OOP Adaptive Learning

An integrated Java OOP learning website for NYIT Senior Project II. The team frontend and Flask backend implement traditional and adaptive paths, competency assessments, instructor content management, and descriptive comparison reporting.

## Run locally
   │
   │ You’ll need Git, Python 3.11 or newer, and access to this GitHub repository.
   │
   │ Clone the repo and install the dependencies:
   │
   │ ```sh
   │ git clone --branch main https://github.com/RoyRodriguez06/OOPAdaptiveLearning.git
   │ cd OOPAdaptiveLearning
   │ python3 -m venv .venv
   │ .venv/bin/python -m pip install -r backend/requirements.txt
   │ ```
   │
   │ If you already cloned the repo, skip the `git clone` step and run the remaining commands from the project
   │  folder.
   │
   │ Start the site from the project folder:
   │
   │ ```sh
   │ .venv/bin/python backend/preview.py
   │ ```
   │
   │ Open [http://127.0.0.1:5050/](http://127.0.0.1:5050/) in your browser. Flask serves both the pages and
   │ the API, so there’s no separate frontend command. Press `Ctrl+C` in Terminal to stop the server.
   │
   │ If port `5050` is already in use, run `PORT=5074 .venv/bin/python backend/preview.py` and open
   │ [http://127.0.0.1:5074/](http://127.0.0.1:5074/).
   │
   │ Create a test account to try the student side. To try the instructor side, select **Instructor access**,
   │ then **First-time instructor setup**, and use the private setup code printed in Terminal. The local
   │ preview resets its accounts and progress when it restarts.
